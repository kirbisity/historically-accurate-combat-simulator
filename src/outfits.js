// Outfits: what a fighter wears, what it does to him, and how it looks.
//
// The traits are physics and harm, kept apart. Movement scales footwork and
// how fast the limbs can swing; balance scales how hard he is to knock over;
// gear weight is real mass, so a man in armour is knocked back as a heavier
// man is (and his muscles must move it); kick strength is weight behind the
// foot. Protection only reduces harm — damage, concussion, knockouts, broken
// bones, cuts — never the impulse or the knockback. It is given per kind of
// harm (blunt now; cut and pierce for blades and points to come), and
// `damageDealt` is the same for what a fighter's own strikes do.
//
// Each outfit has its chosen design (three were drawn; one was picked):
// garment pieces the body is built from (a top, a bottom, boots, a helmet,
// armour, tattoos, things that swing). `designs` stays a list, so more can
// be added and picked between again.
// Colours may be hex or 'corner' (red or blue by side).

import { ARM_NAMES, HELM_NAMES, OUTFIT_BLURBS, OUTFIT_SETS } from './outfitsets.js';
import { cutOfEdgeProof, edgeProofOf, pierceOfPuncture, punctureOf } from './weapons.js';
import { KIT_ARMS, resolveArms } from './loadout.js';
import { ARMOR_KINDS } from './armourkinds.js';
import { ARMOUR_COVER, COVERED_STUFF, coverageOf, coveredShare } from './coverage.js';

export const DAMAGE_TYPES = ['blunt', 'cut', 'pierce'];

/** Movement classes: footwork speed, its acceleration, and limb swing speed. */
export const MOVEMENT = {
  excellent: { foot: 1, accel: 1, swing: 1 },
  good: { foot: 0.92, accel: 0.88, swing: 0.97 },
  // Heavy kit (plate, SWAT, a suit): slower, but not far behind (it was 0.72 / 0.62 / 0.88).
  limited: { foot: 0.82, accel: 0.75, swing: 0.92 },
  // A harness made for the lists, not the field (the Stechzeug): its wearer
  // walks, he does not skip; he turns his whole body to look round.
  slow: { foot: 0.66, accel: 0.55, swing: 0.84 },
};

// `bullet`: share of a pistol round's harm stopped, by region (see GUN).
const NO_PROTECTION = { blunt: 0, cut: 0, pierce: 0, bullet: { head: 0, torso: 0, limb: 0 } };

// What the armour's metal is (a kit's `metal`), and how much harder an edge or a point must come to go through it than through
// the same piece in plain wrought iron, the stuff the kits' figures are set for (`proof`: the energy to cut or pierce it, as a
// share of iron's). A plate's resistance to an edge or a point goes with its hardness and strength: Williams measured the
// medieval and Renaissance plate he sectioned at ~100 VPH for slag-laden bloomery iron, ~150 for wrought iron, ~200-250 for an
// air-cooled medium-carbon steel and ~350-450 for one quenched and tempered, the energy to defeat a plate of a given thickness
// rising with it (Williams, The Knight and the Blast Furnace, 2003; Williams, The Sword and the Crucible, 2012). A blow is
// spread by the plate's stiffness and what is under it, not its hardness: `blunt` is the same in any metal.
// - poorIron: bloomery iron full of slag, unevenly carburised: the lorica segmentata's sheet (Williams's and Sim's samples of
//   Corbridge and Carlisle plates), munition armour made by the thousand (the ashigaru's okegawa-dō).
// - iron: wrought or low-carbon iron, most armour of every age here (the reference: the kits' figures).
// - steel: a medium-carbon steel left as it cooled: the better munition and the European breastplates traded east (the
//   nanban dō's, sold proofed).
// - hardenedSteel: quenched and tempered steel, the best Milanese and German harness of the 15th-16th c.
// - bronze: work-hardened tin bronze, the arena's helmets and greaves: about wrought iron's hardness, less tough.
export const ARMOUR_METALS = {
  poorIron: { proof: 0.8, vph: 100 },
  iron: { proof: 1, vph: 150 },
  steel: { proof: 1.35, vph: 230 },
  hardenedSteel: { proof: 1.8, vph: 400 },
  bronze: { proof: 0.9, vph: 140 },
};

/**
 * A kit's figures in its own metal (ARMOUR_METALS): the edge proof and the puncture energy of each metal figure scaled from iron's;
 * only the parts in `to` where its metal is only some of it (`metalTo`: 'torso' the kit's own figures, else region keys).
 */
function tempered(protection, metal, to = null) {
  if ((ARMOUR_METALS[metal]?.proof ?? 1) === 1) return protection;
  const within = (key) => !to || to.includes(key);
  const regions = protection.regions ? Object.fromEntries(Object.entries(protection.regions).map(([key, value]) => [key, within(key) ? temperFigures(value, metal) : value])) : undefined;
  return { ...(within('torso') ? temperFigures(protection, metal) : protection), ...(regions ? { regions } : {}) };
}

/** One set of figures (blunt, cut, pierce) in a metal (ARMOUR_METALS): its edge proof and puncture energy scaled from iron's. */
function temperFigures(figures, metal) {
  const proof = ARMOUR_METALS[metal]?.proof ?? 1;
  if (proof === 1 || !figures || (figures.worn && metal !== 'bronze')) return figures;
  const out = { ...figures };
  // (A better metal never lowers a figure, nor a worse one raises it: the conversions stop short of proof.)
  const toward = (was, now) => (proof > 1 ? Math.max(was, now) : Math.min(was, now));
  if (out.cut > 0) out.cut = toward(out.cut, Math.round(cutOfEdgeProof(edgeProofOf(out.cut) * proof) * 1000) / 1000);
  if (out.pierce > 0) out.pierce = toward(out.pierce, Math.round(pierceOfPuncture(punctureOf(out.pierce) * proof) * 1000) / 1000);
  return out;
}

// What covers the hands (a kit's `hands`; physics.js protectionAt for a hand): a gauntlet of plate or mail carries the harness
// on over the hand (`gauntlet`: the kit's limb figures, as for the forearm); the samurai's kote ends in the tekkō, a small iron
// plate over the back of the hand on a cloth glove, the fingers and palm in cloth (Bottomley and Hopson 1988): some of a cut
// turned, little of a point or a blow; and most armies' men went bare-handed (`bare`): the Ming and Qing coats of plates and
// their arm guards stopped at the wrist (the Wubei zhi's and the Qing armouries' pieces have no gauntlets), as did the
// breastplate men of Europe, the steppe's riders, the Jin's heavy horse and the cataphracts: of the armies here only the
// knights (and the Templar's mail mittens) and the samurai covered the hand. A kit with `fists: 'gauntlet'` wears gauntlets; any other is bare unless it says.
export const HAND_COVERS = {
  bare: { blunt: 0, cut: 0, pierce: 0 },
  tekko: { blunt: 0.2, cut: 0.55, pierce: 0.2 },
  gauntlet: null,
};

// What covers the feet (a design's `feet.kind`; physics.js protectionAt for a foot, the far end of the shank past
// coverage.js ARMOUR_COVER.footFrom), as HAND_COVERS for the hands. A sabaton carries the harness on over the foot (`sabaton`:
// null, the kit's own figures there, as before). The rest is what the shoe itself stops, and it only ever adds: the foot
// meets the better of this and whatever the kit already had over it (a greave's figures, a kit that keeps its figures
// everywhere), figure by figure.
// - `kogake`: the samurai's armoured tabi, small lacquered iron plates over the instep and toes joined by mail on a cloth
//   backing, the sole open and the whole tied on over tabi and straw sandals (Stone, A Glossary of the Construction,
//   Decoration and Use of Arms and Armor, 1934, s.v. kogake; Bottomley and Hopson, Arms and Armor of the Samurai, 1988).
//   The same make as the tekkō on the back of the hand, and argued as it is: some of a cut turned on the plates, little of a
//   point (the mail between them is butted, and opens to one) or of a blow (thin plate on cloth on the bones of the foot);
//   a shade under the tekkō's 0.2 / 0.55 / 0.2, more plates and more joins over a part that bends at every step.
// - `lamellarBoot`: the Chinese boot with iron lames over the instep, set in or sewn on its leather (the plated boots of Song
//   and Ming armoured guards in painting and tomb sculpture; none is known to survive to measure, so the figure is the
//   kōgake's by likeness of make, not a measurement). The lames as the kōgake's plates without the mail, on a stout boot
//   and not on cloth: the two proofs summed as layers are (layeredProtection), ~13 J of edge for the lames and ~4 J for
//   the leather, cut 0.5; the leather holds a point a little better than cloth does, pierce 0.25.
//   On both the sole, the heel and the sides are leather or straw: the figures are for the foot as a blow from above finds it.
// - Stout leather (`STOUT_LEATHER`: a riding or steppe boot, a modern work or combat boot, 2.5-3.5 mm of vegetable-tanned
//   upper): a little against an edge, next to nothing against a point or a blow. Williams (The Knight and the Blast
//   Furnace, 2003) cut 5 mm of hardened leather with a blade at ~50 J and buff leather at ~70 J, against ~80 J for a
//   16-fold linen jack and ~30 J for a point through the leather; boot upper is half as thick and not hardened, a third or
//   less of the jack's proof. On this game's scale (EDGE_PROOF: a jack's cut 0.6 is ~25 J) that is 4-8 J: cut 0.2 (4 J),
//   the low end, the same order as the conquistador's breeches and riding boots (0.25, his `worn` Shank); pierce 0.05
//   (~16 J at a bodkin, PUNCTURE), blunt 0.05.
// - Light leather (`LIGHT_LEATHER`: a turnshoe, an Ottoman soft boot, a dress shoe, a boxing boot, a plain ankle boot, 1-1.5 mm
//   of upper): by the same reckoning under 2 J of edge: cut 0.1, a slash's last joules and no more; nothing against a point.
// - Cloth, felt, straw, rubber foam and the bare foot: nothing. (A cloth boot's thick sole is under the foot, where no blow
//   lands; a sandal's straps and a felt boot's felt part for an edge.)
// A kind not listed here is as the bare foot.
const STOUT_LEATHER = { blunt: 0.05, cut: 0.2, pierce: 0.05 };
const LIGHT_LEATHER = { blunt: 0, cut: 0.1, pierce: 0 };
const NO_FOOT_COVER = { blunt: 0, cut: 0, pierce: 0 };
export const FOOT_COVERS = {
  bare: NO_FOOT_COVER, sandal: NO_FOOT_COVER, footRags: NO_FOOT_COVER, tabi: NO_FOOT_COVER, clothBoot: NO_FOOT_COVER, feltBoot: NO_FOOT_COVER, trainer: NO_FOOT_COVER,
  turnshoe: LIGHT_LEATHER, ottomanBoot: LIGHT_LEATHER, compactBoot: LIGHT_LEATHER, dressShoe: LIGHT_LEATHER, boxingBoot: LIGHT_LEATHER, heelAnkleBoot: LIGHT_LEATHER, platformShoe: LIGHT_LEATHER,
  ridingBoot: STOUT_LEATHER, jinBoot: STOUT_LEATHER, hikingBoot: STOUT_LEATHER, tacticalBoot: STOUT_LEATHER, lugBoot: STOUT_LEATHER, proximityBoot: STOUT_LEATHER,
  kogake: { blunt: 0.15, cut: 0.5, pierce: 0.2 },
  lamellarBoot: { blunt: 0.15, cut: 0.5, pierce: 0.25 },
  sabaton: null,
};

/** What a kind of shoe (a design's `feet.kind`, or none) stops over the foot (FOOT_COVERS): its figures, or null for a sabaton (the harness's own). */
export function footCoverOf(kind) {
  return kind in FOOT_COVERS ? FOOT_COVERS[kind] : NO_FOOT_COVER;
}

/** Cloth colours by name, for designs' palettes and the builder's pickers. */
export const CLOTH_COLORS = {
  navy: '#24324a', maroon: '#7a2230', black: '#1c1c20', charcoal: '#26262b', grey: '#6b6e74', white: '#e4e4e6',
  olive: '#4a5233', denim: '#2b3550', sand: '#b39a73', red: '#b8302c', blue: '#2a59c4', sky: '#2f7fd8',
  green: '#2aa86a', forest: '#2f5a3a', yellow: '#e0b030', ochre: '#b8902f', orange: '#d4612a', rust: '#9a4a2a',
  brown: '#6a4a30', wine: '#5a1a2a', purple: '#5a3a6a', slate: '#4a5560', linen: '#d8cfb8', undyed: '#c8bc9e', cream: '#ece4d0',
};

// ---- The metal's finish and its decoration, chosen over any design of a kit that offers them ----
// (outfits' `finishes`: the steels and decorations offered, and which pieces they go on; the builder's Steel and Decoration
// pickers; outfitOf puts them on the design's look, so everything drawn from it, the horse's bard too, wears them.)

/** The finishes of the metal itself: its colour (the steel's, the lacquer's), over any design. */
export const STEEL_FINISHES = {
  // Polished bright ("white") steel, as the Gothic and the Maximilian harnesses were left.
  bright: { label: 'Bright steel', color: '#c4c9d0' },
  white: { label: 'Mirror-polished', color: '#d4d8de' },
  // Heat-blued, and blackened (the Greenwich harnesses' dark ground for their gilt), and russeted (rusted on purpose and
  // oiled, brown).
  blued: { label: 'Blued steel', color: '#4f5a68' },
  blackened: { label: 'Blackened steel', color: '#34363c' },
  russet: { label: 'Russeted', color: '#6a4a3a' },
  // Black lacquer over iron (the Ming officers' black and gold helmets).
  blackLacquer: { label: 'Black lacquer', color: '#17171b' },
};

/**
 * The decoration over the metal (`kind`: how render.js and helmmaps.js draw it: detailtex.js armourDecorMaterial), its gilt
 * (`gold`). The Ming helmets' own are drawn as pieces (wardrobe.js MING_DECOR).
 */
export const ARMOUR_DECOR = {
  // Broad bands of gilt etching down every plate, its borders gilt (the Greenwich harnesses of Henry VIII's armourers and
  // the Earl of Pembroke's, c. 1550-60: Royal Armouries II.78, the Met's 32.130.6).
  etched: { label: 'Gilt etched bands', kind: 'etched', gold: '#d6ab45' },
  // Embossed in relief and gilt all over (Filippo Negroli's parade armours, Milan c. 1530-45).
  embossed: { label: 'Gilt embossed', kind: 'embossed', gold: '#c9a04a' },
  // The bright steel left plain, the borders brass (the Gothic harnesses of c. 1480: the Met's 29.150.9a-r).
  brass: { label: 'Brass borders', kind: 'brass', gold: '#c9a23a' },
  // The Ming helmets': the gilt lion-face (tunshou) on the brow, wings at the sides, a red-tasselled finial and pennons; and
  // the black and gold of the parade helmets, gilt bands down the seams, guardian figures, a cloud-scrolled brim.
  tunshou: { label: 'Lion face and wings', kind: 'tunshou', gold: '#d4a640' },
  guardians: { label: 'Gilt bands and guardians', kind: 'guardians', gold: '#dcb048' },
};

// What the plate harnesses offer: every steel but the lacquer, and the three gilt and brass decorations.
// A piece made with the brass borders (as finishedLook lays a chosen decoration on).
const GOTHIC_BRASS = { decor: { kind: ARMOUR_DECOR.brass.kind, gold: ARMOUR_DECOR.brass.gold }, gold: ARMOUR_DECOR.brass.gold };
const PLATE_FINISHES = { steels: ['bright', 'white', 'blued', 'blackened', 'russet'], decors: ['etched', 'embossed', 'brass'], pieces: ['armor', 'head', 'feet'] };
// The Ming helmets: bright or black lacquer, and their two decorations (on the helmet alone).
const MING_FINISHES = { steels: ['bright', 'blackLacquer'], decors: ['tunshou', 'guardians'], pieces: ['head'] };

/**
 * A design's look in the steel and decoration the wearer chose (`outfit.steel`, `outfit.decor`), where its kit offers them
 * (`finishes`): the pieces named take the steel's colour and the decoration (`decor`: { kind, gold }, and its gilt as the
 * piece's `gold`). Anything else: the design as drawn.
 */
function finishedLook(kind, outfit, look) {
  const finishes = OUTFITS[kind].finishes;
  if (!finishes || !outfit) return look;
  const steel = finishes.steels.includes(outfit.steel) ? STEEL_FINISHES[outfit.steel].color : null;
  const chosen = finishes.decors.includes(outfit.decor) ? ARMOUR_DECOR[outfit.decor] : null;
  if (!steel && !chosen) return look;
  const decor = chosen ? { kind: chosen.kind, gold: chosen.gold } : null;
  // (A foot only when it is steel: a sabaton, not a boot.)
  const finished = (piece, slot) => (piece && finishes.pieces.includes(slot) && (slot !== 'feet' || piece.kind === 'sabaton')
    ? { ...piece, ...(steel ? { color: steel } : {}), ...(decor ? { decor, gold: decor.gold } : {}) }
    : piece);
  return { ...look, armor: finished(look.armor, 'armor'), head: finished(look.head, 'head'), feet: finished(look.feet, 'feet') };
}

/**
 * The steel and decoration pickers' choices for a kit (`finishes`), each [value, label], the first the design's own; null
 * for a kit that offers none (the builder hides the picker).
 */
export function finishOptions(kind) {
  const finishes = OUTFITS[kind]?.finishes;
  if (!finishes) return { steel: null, decor: null };
  return {
    steel: [['own', "The finish's own"], ...finishes.steels.map((key) => [key, STEEL_FINISHES[key].label])],
    decor: [['none', 'None'], ...finishes.decors.map((key) => [key, ARMOUR_DECOR[key].label])],
  };
}

/** The outfit with its steel or decoration (`field`: 'steel' or 'decor') chosen: the design's own ('own', 'none') removes it. */
export function withFinish(outfit, field, value) {
  const { [field]: _dropped, ...rest } = outfit ?? {};
  return value === 'own' || value === 'none' ? rest : { ...rest, [field]: value };
}

// ---- Armour designs, five of each type (three are kept; the game shuffles them) ----

// A powered exoskeleton's kit (after Sarcos's Guardian XO: a full-body frame
// round its operator, ~70-160 kg with its battery, rated to lift ~90 kg, its
// motors carrying its own weight and the load so the man feels ~1/20 of it).
// `frameKg`: the frame, its battery and what armour is bolted on, against
// the soldier inside (~83 kg: body.js PRESETS.exoArmoured) as `extraMass`. The
// motors are one set in every cover (`assist`, multiples of the man's own
// force): the legs ~2.4 times his (a 100 kg frame and 83 kg man moved with
// the man's own force per kilogram, ~1.3 times his body weight in the
// frame's), the arms ~4 times (a man holds ~20-25 kg out at arm's length;
// the frame, the XO's 90 kg), the trunk's shoulders and hips 2.4 times as
// the legs. More armour is more mass for the same motors: slower to start
// and turn, never more force. Its joints are rate-limited servos, not fast
// fibres (`slow`: a walk, not a skip; its limbs' top speed under a man's).
// The frame's steel limbs are bolted to his and swing with them, so their
// mass is behind his blows as a gauntlet's is not (`limbsCarry`). It stands
// on broad footplates under a balance controller (`balance`). A man inside:
// he fears and bleeds; a blow its cover does not stop is his to take.
function exoKit(label, frameKg, kit) {
  return {
    faction: 'machines', skill: 0.55, courage: 0.6,
    label, movement: 'slow', fists: 'gauntlet', balance: 1.6,
    extraMass: frameKg / 83,
    assist: { arm: 4, leg: 2.4, trunk: 2.4 },
    limbsCarry: 1,
    // Its fists are the frame's steel, built for the force its arm motors drive them with (~4 times his): his hand inside
    // only grips.
    fistBones: 4,
    ...kit,
  };
}

// A harness's sabatons by its helmet's period (wardrobe.js buildFootwear; none named: the plain 15th-century point,
// WARDROBE.sabatonPoint): the Gothic harness of the 1470s-80s, worn with the sallet, has them à la poulaine, the toe drawn
// out ~17 cm past the foot in a thin point over six lames riveted in brass (the Met's 29.150.9a,b; the Wallace's A 21).
const SABATONS = { sallet: { point: 0.17, lames: 6, rivets: true } };

// A harness's gauntlets by its date, told by its helmet (wardrobe.js buildHand, handform.js HAND_WEAR, where the pieces each
// is drawn after are named; a design may name its own, `gauntlet`): mail mittens with the great helm's hauberk (the Morgan
// Picture Bible's knights, c. 1250: the sleeve run on over the hand); the hourglass gauntlet with the hounskull bascinet
// (Tannenberg, c. 1380); the Gothic gauntlet, long-cuffed, pointed and fluted, fingered, with the sallet (c. 1480-90); the mitten
// gauntlet with the close helmet and the fluted harness (Nuremberg, c. 1535) and on the Stechzeug; any other plate harness
// the Italian mitten of c. 1450.
const GAUNTLETS = { greatHelm: 'mailMitten', hounskull: 'hourglass', sallet: 'gothic', closeHelmet: 'mitten', stechhelm: 'mitten' };

/** The gauntlet a design's harness has (a HAND_WEAR name). */
export function gauntletOf(look) {
  if (look.gauntlet) return look.gauntlet;
  const helm = look.head?.design ?? look.head?.kind;
  return GAUNTLETS[helm] ?? (look.armor?.kind === 'mail' ? 'mailMitten' : 'mitten');
}

/**
 * Knight plate in another finish, and its helmet (`helm`, knighthelms.js: the hounskull bascinet of the early harness, the
 * German sallet and bevor of the Gothic, the close helmet of the fluted Maximilian harness).
 */
function plateDesign(label, steel, fluted, pointed, under, helm) {
  return { label, top: { kind: 'longsleeve', color: under }, bottom: { kind: 'tights', color: under }, armor: { kind: 'plate', color: steel, fluted }, head: { kind: 'bascinet', color: steel, pointed, design: helm }, feet: { kind: 'sabaton', color: steel, ...SABATONS[helm] } };
}

/**
 * A jousting harness (Stechzeug) in its finish: the steel, the arming
 * clothes under it, the leather of the tilting targe, and the knight's two
 * colours for the mantling (lambrequin) down the back of his helm.
 */
function tournamentDesign(label, { steel, under, leather, colour, colour2, plume = '#f2efe6', style, gold = '#c9a23a' }) {
  return {
    label,
    top: { kind: 'longsleeve', color: under },
    bottom: { kind: 'tights', color: under },
    armor: { kind: 'plate', color: steel, joust: true, mail: '#8d9097', leather, gold, cloth: colour, cloth2: colour2 },
    // `style`: the helm's shape (STECHHELM_STYLES in stechzeug.js); none, the first drawing of it.
    head: { kind: 'stechhelm', color: steel, plume, mantling: [colour, colour2], gold, ...(style ? { style } : {}) },
    feet: { kind: 'sabaton', color: steel },
  };
}

/**
 * A foot soldier's body armour (brigandine, mail shirt or breastplate) in its cloth, over a quilted coat, and his helmet: a kettle
 * hat in one of its designs (`hat.design`, helmforms.js HELM_DESIGNS.kettleHat: a the ridged kettle hat, b the Burgundian war
 * hat, c the German sallet and bevor).
 */
function footmanDesign(label, kind, cloth, quilt, hat) {
  return { label, top: { kind: 'longsleeve', color: quilt }, bottom: { kind: 'tights', color: '#3a3326' }, armor: { kind, color: '#9aa0a8', cloth, gold: '#c9a85a', mail: '#8d9097' }, head: { kind: 'kettleHat', color: '#9aa0a8', ...hat }, feet: { kind: 'turnshoe', color: '#3a2a1c' } };
}

/**
 * A Landsknecht's kit in its colours: the slashed cloth's ground (`ground`) and the colour slashed through it (`slash`), the
 * hose's stripes (`hoseA`, `hoseB`); the breastplate polished, the beret in the ground colour with a white plume and knots of
 * the slash colour (loftbody.js LOFT kits `landsknecht`; wardrobe.js the `barett`).
 */
function landsknechtDesign(label, ground, slash, hoseA, hoseB) {
  return {
    label,
    top: { kind: 'longsleeve', color: ground },
    bottom: { kind: 'tights', color: ground },
    armor: { kind: 'landsknecht', color: '#c3c8cf', cloth: ground, cloth2: slash, lace: hoseA, charge: { color: hoseB }, leather: '#3a2416', gold: slash },
    head: { kind: 'barett', color: ground, trim: slash, plume: '#f2efe6' },
    feet: { kind: 'turnshoe', color: '#a8865c' },
  };
}

/** Tōsei gusoku in a finish, with its crest and war mask. */
/**
 * An ō-yoroi design: the lacquer of the plates, the silk lacing, gilt
 * fittings, the stencilled leather breast (`leather`, `stencil`), the robe
 * (hitatare: its sleeves; `sleeve` a brocade one on the bow arm) and hakama,
 * and the kabuto's crest.
 */
function oyoroiDesign(label, { lacquer, lace, gold, leather, stencil, robe, hakama, sleeve = robe, crest }) {
  return {
    label,
    top: { kind: 'longsleeve', color: robe },
    bottom: { kind: 'hakama', color: hakama },
    armor: { kind: 'oyoroi', color: lacquer, lace, gold, leather, stencil, cloth2: sleeve, mail: '#34343a' },
    // The great fukigaeshi faced with the breast's stencilled leather (`leather`), gilt-edged.
    head: { kind: 'kabuto', color: lacquer, crest, lace, gold, flare: 0.16, tiers: 5, fukigaeshi: 1.5, leather, greatWings: true },
    feet: { kind: 'tabi', color: '#2a1d14' },
  };
}

/**
 * A Templar's design: the surcoat and mantle's cloth, the second colour (the
 * other half of the Beauséant), and how the field is laid out (`pale`:
 * halved down the middle; null: plain); on every one the red cross pattée
 * on the chest (`charge`: drawn sharp-edged over the field).
 */
function templarDesign(label, cloth, cloth2, heraldry) {
  return {
    label,
    top: { kind: 'longsleeve', color: '#4a4238' },
    bottom: { kind: 'tights', color: '#3a342c' },
    armor: { kind: 'templar', color: '#8d9097', mail: '#8d9097', cloth, cloth2, heraldry, charge: { kind: 'pattee', color: '#b0181a' }, leather: '#5a3a22' },
    head: { kind: 'greatHelm', color: '#b8bec6', breaths: true, crossCut: true, coif: '#4e5157' },
    feet: { kind: 'turnshoe', color: '#4a2e1a' },
    // The mantle in the surcoat's cloth (white for a knight, black for a sergeant), the red cross on its left shoulder.
    extras: [
      { kind: 'mantle', color: cloth, cross: '#b0181a', length: 1.32 },
    ],
  };
}

/**
 * Saladin's design: the kazaghand's silk (`silk`) and its second colour
 * (`trim`: the hem, the front edge and the sash), the gold of the tiraz bands
 * and the plaque belt, the robe (qaba) that shows at the wrists.
 */
function saladinDesign(label, { silk, trim, gold = '#c9a23a', robe }) {
  return {
    label,
    top: { kind: 'longsleeve', color: robe },
    // Wide trousers (sarawil) of undyed cotton, tucked into the boots.
    bottom: { kind: 'pants', color: '#cfc4a8' },
    armor: { kind: 'kazaghand', color: '#8d9097', mail: '#8d9097', cloth: silk, cloth2: trim, gold, leather: '#3a2618' },
    // The tall pointed Turkman turban helmet of the sipahi (ottomanHeavy's first design), in his steel and gold.
    head: { kind: 'chichak', design: 'turban', color: '#9ea4ac', gold },
    feet: { kind: 'ridingBoot', color: '#5a3a22' },
  };
}

// The kabuto's crests a samurai may put on in place of his design's own (HEADGEAR's `maedate` entries, drawn by wardrobe.js
// kabutoCrest): the gilt kuwagata horns, a flame, antlers, and the kawari kabuto's shapes of the late 16th century (a sun halo
// round a tall eboshi, a hare's ears, an eagle's wings, gilt fans, buffalo horns).
const KABUTO_CRESTS = ['crestKuwagata', 'crestFlame', 'crestAntlers', 'crestHalo', 'crestRabbit', 'crestWings', 'crestFan', 'crestBuffalo'];

/**
 * A tōsei gusoku in its kabuto's construction (`bowl`: wardrobe.js KABUTO_BOWLS; none, the riveted suji-bachi): the Nanban
 * kabuto raised in one piece from a European cabasset, or the zunari of three plain plates; each with its menpo.
 */
function toseiBowlDesign(label, bowl, steel, lace, crest, under, more = {}) {
  const design = toseiDesign(label, steel, lace, crest, 'red', under);
  // `chosen`: worn when picked in the builders (a set of its own), never dealt to a samurai at random.
  return { ...design, chosen: true, head: { ...design.head, design: bowl, ...more } };
}

// The demon samurai's blacks (samuraiTosei's last design): `lacquer` black urushi over the iron, as near black as lacquer goes
// (it shines: its highlights, not its colour, show it in the dark); `lace` black silk cord; `fittings` shakudō, the copper
// and gold alloy pickled blue-black, the period's black metal for a helmet's fittings; `cloth` the black robe and hakama
// under it; `eyes` the glow's red (helmstyle.js `eyes`).
const DEMON_LACQUER = { lacquer: '#0c0c0e', lace: '#131316', fittings: '#1b1c21', cloth: '#141416', eyes: '#ff2a14' };

// The Pyongyang civilians' hanbok (OUTFITS.joseonCivilian), greyed: undyed and white cotton (the white the Koreans were known
// by, the yangban's dopo with it) and the girl's dyed skirt, worn for months and sooted by the burning town, the outer layers
// darkest; the skirt's hem band darker still; the white strip along the collars and the cotton socks (beoseon) in the straw
// shoes the palest left.
const JOSEON_SOOT = { jacket: '#67645d', trousers: '#57534c', robe: '#5d5a53', collar: '#7f7b72', band: '#3d3b37', blouse: '#6c665c', skirt: '#47433d', socks: '#77736a' };

function toseiDesign(label, steel, lace, crest, mask, under) {
  return { label, top: { kind: 'longsleeve', color: under }, bottom: { kind: 'pants', color: under }, armor: { kind: 'toseiDo', color: steel, lace, gold: '#d6a743' }, head: { kind: 'kabuto', color: steel, crest, mask, lace, gold: '#d6a743' }, feet: { kind: 'kogake', color: '#1a1b22' } };
}

/** An ashigaru's lacquered do and jingasa, the mon in gold or white. */
function ashigaruDesign(label, lacquer, lace, mon, cloth) {
  return { label, top: { kind: 'longsleeve', color: cloth }, bottom: { kind: 'pants', color: cloth }, armor: { kind: 'okegawa', color: lacquer, lace, gold: mon }, head: { kind: 'jingasa', color: lacquer, gold: mon }, feet: { kind: 'tabi', color: '#1a1b22' } };
}

// Ming soldiers. Garrison: the weisuo levy as he was, unpaid and unarmoured: a sleeveless hemp vest over bare arms, a cloth sash,
// loose dark trousers, a cloth wound round the head under the hair cap's knob.
function mingGarrisonDesign(label, vest, sash, wrap) {
  return { label, top: { kind: 'tank', color: vest }, bottom: { kind: 'pants', color: '#1c1b1d' }, armor: { kind: 'mingVest', color: vest, cloth: vest, cloth2: sash, leather: shade(vest, 0.7) }, head: { kind: 'clothWrap', color: wrap, topknot: '#cdb894' }, feet: { kind: 'clothBoot', color: '#17171c' } };
}
// Brigandine: the coat's cloth, gilt rivets, the iron hat.
// `look`: the same protection drawn as lamellar (`kind: 'mingLamellar'`, its `lace`).
// `helm`: the hat's design and finish (chinahelms.js MING_HELMS, CHINA_FINISHES).
// The vest's (no `look.kind`) arms in the quilted cotton sleeves of the coat under it, undyed; the lamellar's and the scale's under their arm guards in the coat's cloth.
// The vest's man wears a head cloth of the same undyed cotton under the iron hat, round the head and the neck (wardrobe.js mingHat `hood`).
function mingBrigandineDesign(label, cloth, iron, look = {}, helm = {}, extra = {}) {
  return { label, ...extra, top: { kind: 'longsleeve', color: look.kind ? shade(cloth, 0.7) : '#d6cbb2' }, bottom: { kind: 'pants', color: '#22201e' }, armor: { kind: 'mingBrigandine', color: iron, cloth, cloth2: shade(cloth, 0.35), gold: '#c9a24a', leather: '#2a1d14', ...look }, head: { kind: 'mingHat', color: iron, tassel: '#b3161b', ...(look.kind ? null : { hood: '#d6cbb2' }), ...helm }, feet: { kind: 'clothBoot', color: '#17171c' } };
}
// Qi Jiguang's elite infantry: the coat's cloth (its binding a shade of it, or `bind`), brass studs, the bright riveted kettle
// hat over a cream cloth hood (chinahelms.js MING_HELMS rivetedTube; wardrobe.js mingHat `hood`). The sleeves are the coat's
// (loftbody.js ARMOR_KINDS.mingEliteInfantry), so the padded coat under it shows only at the neck and the joints: the coat's cloth, darker.
function mingEliteInfantryDesign(label, cloth, bind = shade(cloth, 0.35), extra = {}) {
  return { label, ...extra, top: { kind: 'longsleeve', color: shade(cloth, 0.7) }, bottom: { kind: 'pants', color: '#22201e' }, armor: { kind: 'mingEliteInfantry', color: '#b9bec5', cloth, cloth2: bind, gold: '#c9a24a', leather: '#2a1d14' }, head: { kind: 'mingHat', color: '#8f949b', tassel: '#b3161b', design: 'rivetedTube', finish: 'steel', hood: '#a3977a' }, feet: { kind: 'clothBoot', color: '#17171c' } };
}
// Elite: the coat, the coif's cloth, the steel.
// `helm`: a steel neck guard (`neck: 'steel'`) in place of the padded coif, and a steel face mask.
// `look`: the same protection drawn as scale armour (`kind: 'mingScale'`), or as lamellar (`kind: 'mingEliteLamellar'`).
// The helm's hood (`aventail`) is of the coat's armour: the brigandine's own cloth and gilt rivets ('brigandine'), lamellae
// laced in the coat's lacing where the coat is scale or lamellar ('lamellar': a scale coat under a lamellar hood, the user's
// first photograph), or mail ('mail', `helm.aventail`: the surviving helmet of the third), in the coat's steel.
/**
 * One of Koxinga's iron men: the broad iron scale coat and the Japanese limb pieces (loftbody.js ironManScale) in `steel`,
 * laced in `lace`, over the coat beneath (`cloth`); the Ming elite's helmet in the same iron, its lamellar neck guard, and
 * the full iron face (menpo.js somen) under it, only the eyes showing.
 */
function ironManDesign(label, steel, cloth, lace) {
  return {
    label, top: { kind: 'longsleeve', color: shade(cloth, 0.6) }, bottom: { kind: 'pants', color: '#1c1a18' },
    armor: { kind: 'ironManScale', color: steel, cloth, cloth2: shade(cloth, 0.35), gold: '#c9a24a', leather: '#2a1d14', lace },
    head: { kind: 'mingHelm', color: steel, gold: '#c9a24a', coif: steel, aventail: 'lamellar', lace, tassel: '#b3161b', mask: true, maskDesign: 'somen' },
    // The armoured boot (footwear.js lamellarBoot), as the Iron Pagoda's, in the coat's dark leather (the user's call,
    // 2026-11-24). The record is split: the Taiwan waiji has them in iron face and iron armour (戴鐵面，被鐵甲) and Xing Hang
    // (dissertation, 2010, as quoted) armoured all over but for openings at the eyes and mouth; a list with iron boots
    // (鐵靴) is a modern secondary one with no source given (the Great Ming Military blog, "Tie Ren", 2015), unverified;
    // against it a Dutch diary quoted second-hand has them in iron scale all but the arms and feet, and the same blog has
    // them shedding leg armour and footwear to fight from boats. Drawn as they went into a land battle fully armed.
    feet: { kind: 'lamellarBoot', color: '#2a1d14' },
  };
}

function mingEliteDesign(label, cloth, coif, steel, helm = {}, look = {}) {
  const aventail = helm.aventail ?? (look.kind === 'mingScale' || look.kind === 'mingEliteLamellar' ? 'lamellar' : 'brigandine');
  return { label, top: { kind: 'longsleeve', color: shade(cloth, 0.6) }, bottom: { kind: 'pants', color: '#1c1a18' }, armor: { kind: 'mingElite', color: steel, cloth, cloth2: shade(cloth, 0.35), gold: '#c9a24a', leather: '#2a1d14', ...look }, head: { kind: 'mingHelm', color: steel, gold: '#c9a24a', coif: aventail === 'brigandine' ? cloth : steel, aventail, lace: look.lace ?? '#3a2016', tassel: '#b3161b', ...helm }, feet: { kind: 'clothBoot', color: '#141416' } };
}
// The Eight Banners (the Later Jin's, 1615 on; the Qing's): the banner's coat in its colour (`cloth`), bound in its
// border (`trim`: red, or white on the red banner; a plain banner's bound in its own colour, a shade darker), the
// sleeves of the same studded cloth, the dark red robe beneath showing at the hem; the black helmet and its hood of
// the coat's cloth (`hoodStuff` its stuff, the coat's cotton), studded as the coat is, the hood's edges bound in the
// border too (chinahelms.js QING_HELMS bannerBowl and QING_HOOD, wardrobe.js qingHelm).
function bannerDesign(label, cloth, trim = null) {
  return {
    label, top: { kind: 'longsleeve', color: shade(cloth, 0.85) }, bottom: { kind: 'pants', color: '#4a1418' },
    armor: { kind: 'bannerCoat', color: '#8f949b', cloth, cloth2: trim ?? shade(cloth, 0.82), gold: '#a88a3c', leather: '#2a1d14' },
    head: { kind: 'qingHelm', design: 'bannerBowl', color: '#17171b', gold: '#a88a3c', coif: cloth, hoodStuff: 'cotton', ...(trim ? { trim } : {}) },
    feet: { kind: 'clothBoot', color: '#141416' },
  };
}
// The Bayara's: the same coat in a banner's brocade (`cloth`), bound in a darker silk (`trim`), gilt rivets, the steel
// mirror, gilt shoulder plates and steel arm guards (loftbody.js bayaraCoat); the steel and gilt helmet, its hood of the coat's
// brocade (its cloud silk, `hoodStuff`).
function bayaraDesign(label, cloth, trim, helm = {}) {
  return {
    label, top: { kind: 'longsleeve', color: shade(cloth, 0.8) }, bottom: { kind: 'pants', color: '#4a1418' },
    armor: { kind: 'bayaraCoat', color: '#b4bac3', cloth, cloth2: trim, gold: '#d2aa4c', leather: '#2a1d14' },
    head: { kind: 'qingHelm', design: 'bayaraBowl', color: '#c3c8cf', gold: '#d2aa4c', coif: cloth, hoodStuff: 'cloudSilk', trim, ...helm },
    feet: { kind: 'clothBoot', color: '#141416' },
  };
}
// The steppe man's kit: his deel (the robe over all) and the robe under it
// at the hem (`trim`), his hat or helmet, the tall black felt boots (gutal).
function steppeDesign(label, armor, deel, trim, head, feet = '#141210') {
  return { label, top: { kind: 'longsleeve', color: deel }, bottom: { kind: 'pants', color: '#2a2622' }, armor: { cloth: deel, cloth2: trim, leather: '#4a2e1a', ...armor }, head, feet: { kind: 'feltBoot', color: feet } };
}
// The Cuman's kit (OUTFITS.cumanHeavy): his coat under the mail showing at the elbow (`coat`), the mail shirt with its
// plates in rows (loftbody.js cumanMail) in his `steel`, the sash (`sash`) under the leather belt (`belt`, drawn in the
// `lace` role), the brown leather of the straps, brass buckles (`gold`); the pointed helmet (wardrobe.js chichak) in the same steel with its mail aventail, the face mask (`mask`:
// menpo.js's kipchak or horde) hinged on it; the tall boots.
function cumanDesign(label, { steel, coat, sash, belt, mask, gold = '#a8873e' }) {
  return {
    label, top: { kind: 'longsleeve', color: coat }, bottom: { kind: 'pants', color: '#2a2a30' },
    armor: { kind: 'cumanMail', color: steel, mail: shade(steel, 0.55), cloth: coat, cloth2: sash, lace: belt, leather: '#6a3f22', gold },
    head: { kind: 'chichak', bowl: 'kipchak', color: steel, gold: mask === 'horde' ? gold : steel, hinge: gold, mail: shade(steel, 0.55), mask: true, maskDesign: mask },
    feet: { kind: 'jinBoot', color: '#2a1c14' },
  };
}
// A sōhei, a warrior monk of the great temples (Enryakuji, Kōfukuji): the
// white katō-zukin hood wrapped over the head and across the face to the
// eyes, a dark monk's robe over a laced dō-maru with its shoulder boards,
// the hakama, straw sandals, and the prayer beads (juzu) round the neck.
function soheiDesign(label, { hood, robe, hakama, lacquer, lace, beads }) {
  return {
    label, top: { kind: 'kosode', color: robe }, bottom: { kind: 'hakama', color: hakama },
    armor: { kind: 'lamellar', color: lacquer, lace, gold: '#8a7a5a', leather: '#3a2a1c', trim: false, sode: 0.9 },
    head: { kind: 'katozukin', color: hood },
    feet: { kind: 'sandal', color: '#6a4a2a' },
    extras: [{ kind: 'mantle', color: robe, length: 1.05 }, { kind: 'juzu', color: beads }],
  };
}
// A rōnin's dress, and a duellist's (the sword saint's): a kosode cut close, its under-collar showing at the neck, the hakama
// tied over it and falling to the ankle, the pair of scabbards thrust through the sash at the left hip; straw sandals. No
// armour under it (the user's call, 2026-11-21): his sugegasa is worn loose (HEADGEAR kasa).
function roninDesign(label, { kosode, hakama, under, cord }) {
  return {
    label, top: { kind: 'kosode', color: kosode, under }, bottom: { kind: 'hakama', color: hakama, long: true },
    feet: { kind: 'sandal', color: '#5a3a22' },
    extras: [{ kind: 'daisho', color: '#15151a', cord }],
  };
}
// A hex colour darker (or lighter) by a share.
function shade(hex, share) {
  const value = parseInt(hex.slice(1), 16);
  const channel = (offset) => Math.max(0, Math.min(255, Math.round(((value >> offset) & 255) * share)));
  return `#${[16, 8, 0].map((offset) => channel(offset).toString(16).padStart(2, '0')).join('')}`;
}

// Conquistadors: the doublet, the breeches, the helmet (morion, cabasset, pot helmet).
// The conquistadors' cabasset is drawn in its measured design (helmforms.js DESIGN_FORMS.cabassetSpanish); the comb morion by its own measures (wardrobe.js MORION).
const helmDesign = (helmet) => (helmet === 'cabasset' ? { design: 'spanish' } : {});
// The line infantryman: the coatee in the coat's colour, its facings down the front, at the collar and the cuffs; the
// crossbelts over it; trousers or breeches; the shako with the company's pompom.
function lineDesign(label, coat, facing, trousers, pompom) {
  return {
    label,
    top: { kind: 'longsleeve', color: coat },
    bottom: { kind: 'pants', color: trousers, fallFront: true },
    armor: { kind: 'crossbelts', color: coat, cloth: coat, cloth2: facing, leather: '#ece8dc', gold: '#c9a24a' },
    head: { kind: 'shako', color: '#141414', gold: '#c9a24a', plume: pompom },
    feet: { kind: 'dressShoe', color: '#141414' },
  };
}
// The cuirassier: the coat's sleeves under the cuirass, white breeches, the great boots; the cuirass and helmet in their
// metal (bright iron, the carabinier's brass-faced, the Russian black-lacquered), the mane's colour.
function cuirassierDesign(label, coat, cuirass, helmet, mane) {
  return {
    label,
    top: { kind: 'longsleeve', color: coat },
    bottom: { kind: 'pants', color: '#e8e4d8' },
    armor: { kind: 'cuirass', color: cuirass, leather: '#1c1a18', gold: '#c9a24a' },
    head: { kind: 'cuirassierHelm', color: helmet, gold: '#c9a24a', mane, plume: '#a8161a' },
    feet: { kind: 'ridingBoot', color: '#141414' },
  };
}
// The Green Standard soldier: the jacket in his corps' colour, bound in another, the white disc on its breast; the robe's
// sleeves undyed; the summer hat with its red fringe; black cloth boots.
function greenStandardDesign(label, jacket, border) {
  return {
    label,
    top: { kind: 'longsleeve', color: '#d6cbb2' },
    bottom: { kind: 'pants', color: '#1c1b1d' },
    armor: { kind: 'qingHaoyi', color: jacket, cloth: jacket, cloth2: border, lace: '#ece8dc' },
    head: { kind: 'qingHat', color: '#c8a868', fringe: '#a8161a' },
    feet: { kind: 'clothBoot', color: '#141414' },
  };
}
// The hunter: the tunic of hide edged in fur, hide leggings, moccasins.
function hidesDesign(label, hide, fur) {
  return {
    label,
    bottom: { kind: 'pants', color: hide, stuff: 'hide' },
    armor: { kind: 'hides', color: hide, cloth: hide, cloth2: fur, leather: shade(hide, 0.6) },
    feet: { kind: 'turnshoe', color: shade(hide, 0.7) },
  };
}
function conquistadorDesign(label, doublet, breeches, helmet, sash = null) {
  return { label, top: { kind: 'longsleeve', color: doublet }, bottom: { kind: 'pants', color: breeches }, armor: { kind: 'conquistador', color: '#a7adb6', mail: '#8d9097', cloth: doublet, cloth2: sash ?? doublet }, head: { kind: helmet, color: '#a7adb6', ...helmDesign(helmet) }, feet: { kind: 'compactBoot', color: '#2a1d14' } };
}
function escaupilDesign(label, quilt, sleeves, helmet) {
  return { label, top: { kind: 'longsleeve', color: sleeves }, bottom: { kind: 'pants', color: '#3a2a22' }, armor: { kind: 'escaupil', color: quilt, cloth: quilt, cloth2: shade(quilt, 0.82) }, head: { kind: helmet, color: '#9aa0a8', ...helmDesign(helmet) }, feet: { kind: 'compactBoot', color: '#2a1d14' } };
}
// The Mexica warrior: the cotton armour, the loincloth, a feathered band (none if `band` is null).
function mexicaDesign(label, cotton, band) {
  return { label, bottom: { kind: 'loincloth', color: '#ece4d0' }, armor: { kind: 'ichcahuipilli', color: cotton, cloth: cotton, cloth2: shade(cotton, 0.85) }, head: band ? { kind: 'featherBand', color: band } : null, feet: { kind: 'sandal', color: '#5a3a22' } };
}

// An Inca man (Cajamarca, 1532): the uncu tunic (`weave`: plain, a tocapu band,
// the checkerboard, the royal tocapu all over: loftbody.js ARMOR_KINDS) in its
// colours, the loincloth beneath, usuta sandals of hide, the llautu wound round
// the head in two colours; a lord's gold earspools, the Sapa Inca's mascapaicha.
function incaDesign(label, weave, field, second, { cord = '#1c1c20', cord2 = '#b3161b', earspools = null, fringe = null, cloak = null, special = false } = {}) {
  return {
    label, ...(special ? { special: true } : {}),
    bottom: { kind: 'loincloth', color: '#d8cfb8' },
    armor: { kind: weave, color: field, cloth: field, cloth2: second, lace: '#1c1c20', gold: '#d6a743', leather: '#2f6a4a' },
    head: { kind: 'llautu', color: cord, lace: cord2, ...(earspools ? { earspools } : {}), ...(fringe ? { fringe } : {}) },
    feet: { kind: 'sandal', color: '#6a4a2a' },
    ...(cloak ? { extras: [{ kind: 'mantle', color: cloak, length: 0.9 }] } : {}),
  };
}

// PIERCE_SCALE: an armour's `pierce` is the armour itself, what its material keeps out of a point where it is worn: the joules it
// stops a point at (its puncture, weapons.js PUNCTURE: an arrow, a thrust, a lance) and what it still holds of one past it. What it does not cover is its own region (`regions`: a vest's bare
// arms) and where it opens is its gaps (`gaps`: the armpit, the lacing; physics/gaps.js), never a lower figure for the whole.
// Only plate (`deflects`) turns a point or an arrow aside.
// - a padded coat, quilted cotton (gambeson, jack, the Mexica ichcahuipilli): 0.3;
// - mail over its padding: 0.65 (Bahā' al-Dīn saw the Frankish foot march on to Arsuf, 1191, with arrows standing in it);
//   two layers (the kazaghand) 0.75; with plates over the vitals (mirrors, the krug) 0.7-0.85;
// - lamellae of iron and rawhide (Japanese, laced): 0.8;
// - iron lamellar or scale, lapped two or three deep over a padded coat (Han, Ming, steppe): 0.85; two layers, 0.9;
// - a brigandine (1-2 mm plates riveted inside cloth, lapped; Ming and European alike): 0.85 (was 0.9; the user's call,
//   2026-11-09: proof against a cut, a hand's thrust and a war arrow, not a charge: its thin plates and their rivets give
//   under a couched spear past ~500 J of a 3 cm head, where a jousting harness holds ~1.4 kJ; lower, 0.8, let one heavy
//   war arrow in three through; a coat two plates deep 0.87);
// - a solid munition shell (the okegawa-dō 0.85), solid lames (the tōsei dō): 0.9;
// - solid plate, a breastplate or a harness: 0.95.
// (The user's figures, 2026-11-09, for mail, the padded coat, quilted cotton, the Hun's mail, the brigandine and the
// breastplate, the ashigaru's shell; the rest set to them.)

// A gladiator's five looks: his metal, his loincloth, his plume.
// The arena's armour, part by part: gladiators fought with the chest bare
// and the limbs most exposed in their stance covered, each kind differently
// (`regions` in an outfit's protection). Plate turns a blade (`deflects`).
// (Each `worn`: drawn by arenaview.js, not the armour table: physics.js protectionAt keeps them where they are.)
const ARENA = {
  // A bronze helmet with a grilled visor over the whole head and face.
  helm: { blunt: 0.65, cut: 0.95, pierce: 0.85, deflects: true, worn: true },
  // The secutor's and scissor's smooth egg: nothing to catch a trident's prong or an edge.
  smoothHelm: { blunt: 0.7, cut: 0.97, pierce: 0.9, deflects: true, worn: true },
  // The manica: overlapping metal or hardened leather lames over padding.
  manica: { blunt: 0.45, cut: 0.85, pierce: 0.7, deflects: true, worn: true },
  // A quilted manica or legging: thick linen, no metal.
  quilt: { blunt: 0.35, cut: 0.55, pierce: 0.3, worn: true },
  // A bronze greave (ocrea) from instep to knee.
  greave: { blunt: 0.55, cut: 0.95, pierce: 0.85, deflects: true, worn: true },
  // The thraex's greaves run up over the quilted thigh.
  highGreave: { blunt: 0.45, cut: 0.8, pierce: 0.6, deflects: true, worn: true },
  // The retiarius's galerus: a bronze plate standing up off the shoulder, guarding neck and arm.
  galerus: { blunt: 0.6, cut: 0.95, pierce: 0.85, deflects: true, worn: true },
  // Wrappings (fasciae) round a shin: little.
  wrap: { blunt: 0.15, cut: 0.25, pierce: 0.15, worn: true },
  // The scissor's scale shirt over the trunk, and the steel tube over his left arm.
  scale: { blunt: 0.4, cut: 0.85, pierce: 0.85 },
  tube: { blunt: 0.7, cut: 1, pierce: 0.95, deflects: true, worn: true },
  bare: { blunt: 0, cut: 0, pierce: 0 },
};

const GLADIATOR_LOOKS = [
  { label: 'Bronze, cream', metal: '#b98a3e', cloth: '#ece4d0', plume: '#b81d22', strap: '#6a4526' },
  { label: 'Brass, red', metal: '#c9a25a', cloth: '#8a1f22', plume: '#f0ece4', strap: '#4a2e1a' },
  { label: 'Steel, blue', metal: '#a7adb6', cloth: '#2a3a6a', plume: '#1a1a1d', strap: '#3a2a1c' },
  { label: 'Dark bronze, white', metal: '#8a6a3a', cloth: '#f2eee4', plume: '#d6a743', strap: '#5a3a22' },
  { label: 'Gilt, ochre', metal: '#d6b45a', cloth: '#b8862e', plume: '#2a4a9a', strap: '#6a4526' },
];

/** A gladiator of a kind in one of the looks; `helmet` null for none. */
function gladiatorDesign(kind, look, helmet, { barefoot = false } = {}) {
  return {
    label: look.label, bottom: { kind: 'loincloth', color: look.cloth }, top: { kind: 'sportsBra', color: look.cloth, female: true },
    armor: { kind, color: look.metal, lace: look.strap, gold: '#d6b45a' }, feet: barefoot ? { kind: 'bare' } : { kind: 'sandal', color: look.strap },
    ...(helmet ? { head: { ...helmet, color: look.metal } } : {}),
  };
}

// Who wears what on his feet (`feet.kind`: footwear.js FOOTWEAR draws each), where the plain ankle boot (`compactBoot`)
// once stood for all of them. Where the record is thin the plain boot stays (the Romans' closed boots, the Goths, the
// Parthians, the Han, the conquistadors' welted shoes).
// - `turnshoe`: medieval Europe's soldiers and commoners (footmen, archers, the levy, the Order's brothers): the ankle shoe
//   sewn inside out and turned, one thin sole, no heel (Grew & de Neergaard, Shoes and Pattens, Museum of London 1988;
//   Goubitz, Stepping through Time, 2001).
// - `clothBoot`: the Ming's and the Qing's men, and the kung fu, monk and wuxia designs: black cloth boots (皂靴) on white
//   soles of layered cloth, the trousers tucked in (the Ming court's Departure Herald and Return Clearing scrolls, 出警入跸图;
//   the Qing's 大阅图 for the bannermen's black satin boots).
// - `lamellarBoot`: the Jin Iron Pagoda: Song writers have the 铁浮屠 armoured whole, man and horse (重铠全装; Yue Ke's
//   Jintuo cuibian); lames over the instep are drawn on Song and Jin armoured figures. And Koxinga's iron men, armoured
//   head to foot in iron (ironManDesign, where the thin record is set out; the user's call, 2026-11-24). No other Ming or
//   Qing unit wears it: their armour stopped at the skirt, over an ordinary boot.
// - `kogake`: armoured samurai of the tōsei age and after (the `samurai` and `samuraiTosei` kits): the armoured tabi worn
//   under the suneate (Bottomley & Hopson, Arms and Armour of the Samurai, 1988). The ō-yoroi's age knew fur boots and plain
//   tabi, and the ashigaru, ronin and monks go in tabi or bare feet with waraji: all keep theirs.
// - `feltBoot`: the steppe's (Mongols, Xiongnu, Huns: steppeDesign): felt boots with leather soles and turned-up toes
//   (William of Rubruck, 1253-55, on the Mongols' felt boots and stockings; the Noin-Ula felt and leather boots for the
//   Xiongnu). The Cumans keep the leather boot (`jinBoot`: their stone figures show tall leather ones).
// - `ottomanBoot`: janissaries, azaps, sipahis and the gazi alps: the soft boot (çizme), yellow for a janissary and red for
//   his officers (Nicolle, Armies of the Ottoman Turks 1300-1774, 1983).
// - `lugBoot`: the gothic designs' laced boot on a thick cleated sole, in place of their platform Mary Janes (the user's
//   call, 2026-11-24); it stands on the same PLATFORM_HEELS, so her height and footing are as they were.
// Heels: how far the boot is pitched up (radians, toe on the floor) and how
// long its pointed toe is (a share of the foot). Footing is lost with the
// pitch: the weight rides on the ball of the foot and a stiletto's tip, and
// the ankle, pointed, has little range left to catch a sway.
const BUSINESS_HEELS = { pitch: 0.32, point: 0.42 };
// The lady's boot: a Louis heel, higher and more pointed than the business
// heel, so she goes over more easily, but not so high she cannot fight in it.
const LADY_HEELS = { pitch: 0.36, point: 0.56 };
// Gothic platforms: a thick sole under the whole foot (`platform`, m) and a
// chunky block heel, so the foot is pitched far less for the height it
// gains: steadier than the Louis heel. A round toe and Mary Jane straps
// with buckles (`round`, `block`, `straps`: how a `platformShoe` is drawn; the
// gothic lug boot stands on the same sole and heel, laced, without the straps).
const PLATFORM_HEELS = { pitch: 0.24, point: 0.28, platform: 0.045, round: true, block: true, straps: 3 };
export const HEEL_FOOTING_PER_RADIAN = 1.1;

// What the gothic designs share: the corset, the platform boots, the face.
const GOTHIC = {
  // A small dark-red flower on one side of the head, over whatever her hair is.
  head: { kind: 'flower', color: '#5c0b16', lace: '#0d0c0f', side: 1 },
  armor: { kind: 'overbust', color: '#0f0f12', cloth: '#1b1b20', cloth2: '#26262d', lace: '#34343c', gold: '#c9ccd2' },
  feet: { kind: 'lugBoot', color: '#0b0b0d', heels: PLATFORM_HEELS },
  face: { skinTone: 'porcelain', makeup: { eyes: 'smoky', liner: 'winged', lowerLash: 'heavy', lips: '#0b090b' } },
};
const GOTHIC_CHOKER = { kind: 'choker', color: '#111114', beads: '#24242b' };

// The heeled boot's sole lies this far below the ankle, and the foot (with
// its boot) is this long per metre of height; with the toe's point they set
// how far a heel lifts the body (see heelLift).
const HEEL_SOLE_BELOW_ANKLE = 0.0565;
const FOOT_PER_METRE = 0.25 / 1.8;

/**
 * How far heels lift the body (m): the boot pitched up about the tip of its
 * pointed toe, which stays on the floor, carrying the ankle up with it.
 */
export function heelLift(heels, heightM) {
  if (!heels) return 0;
  const toeTip = FOOT_PER_METRE * heightM * (0.65 + heels.point);
  // A platform sole lifts the whole foot by its thickness as well.
  return toeTip * Math.sin(heels.pitch) - HEEL_SOLE_BELOW_ANKLE * (1 - Math.cos(heels.pitch)) + (heels.platform ?? 0);
}

/** Footing (1 = flat shoes) in heels pitched this far. */
export function heelFooting(heels) {
  return heels ? Math.max(0.3, 1 - HEEL_FOOTING_PER_RADIAN * heels.pitch) : 1;
}

// What his kit's men are trained to (`skill`, 0..1; body.js normaliseInputs: a man's own, else his kit's, else 0.5): it places his
// blows (WORLD.skill) and reads the blows at him (WORLD.guardRead: under 0.3 a block is never brought onto a blow's line). The
// tiers: civilians and peasants 0.1 (never trained); levies, garrisons, raiders 0.2-0.3 (weeks of drill: they try to block and
// cannot); regulars 0.35-0.6 (drilled: they read a blow, late); elites 0.6-0.8 (trained from boyhood, or picked and drilled for
// years: samurai, knights, the Khan's guard, the Iron Pagoda, gladiators); masters and legends 0.85-1 (ronin, sohei; a preset's
// `hero`: 1). A kit without one is 0.5, the sports' (boxing, MMA, kung fu: trained, not soldiers).
/**
 * The Ming elite's and the Ming horseman's arm guards (笼手): solid tubes and lames of polished plain steel (素白精铁) from
 * the shoulder to the wrist. The Japanese who fought them in Korea wrote that their arrows could not pierce the Ming iron
 * arm guards (《天野源右卫门觉书》, as quoted secondhand); the guard as the Wubei yaolue (《武备要略》) describes it, a
 * spaulder, a rerebrace of three pieces, a couter and a vambrace of three (as quoted in the Great Ming Military's 'Plate
 * Armour of the Ming Dynasty', 2015). Solid plate, not plates in a coat: no seams for a point to find, an edge turned
 * aside as off a knight's vambrace (the knight's harness: cut 1, pierce 0.95), a little short of the European harness's
 * hardened steel (pierce 0.93, under plate's 0.95: PIERCE_SCALE); a blow spread as plate spreads it, over the quilted sleeve under it.
 */
const MING_ARM_GUARD = { blunt: 0.55, cut: 0.98, pierce: 0.93, deflects: true };

/**
 * What a brigandine is by its make (`BRIGANDINE_MAKES`): small plates riveted inside cloth, near plate against an edge
 * either way (an edge meets iron behind every rivet), but two constructions, each costing or gaining a few points on the
 * coat's own figures and opening where its cut leaves it open (`gaps`, physics/gaps.js). Only the brigandines: a knight's
 * harness and lamellar keep their figures. Slight on purpose (the user's calls, 2026-11-11).
 * - `ming`: the bumianjia (布面甲) and the Qing coat made as it was: thin iron plates (~1-2 mm, a few centimetres across, on
 *   surviving Ming and Qing coats; Great Ming Military, 2015-16) lapped inside many layers of quilted cotton, a long loose
 *   coat to below the knee. The quilting takes a blow (blunt as the coat's own: the cotton is what spreads it); an edge
 *   near plate's (cut -1 point); a point finds the thin plates' edges and seams (pierce -3). The long coat leaves no great
 *   opening over the trunk and thighs: its skirt closes the groin (`closed`), the armholes a little wider than a harness's
 *   (`thrust` 0.44, `swing` 0.11; a harness's 0.4 / 0.1); between the plates a point may part the cloth (`lacing` 0.13: rivets through cloth hold the plates'
 *   edges less close than laced rows).
 * - `european`: the 15th-century brigandine: fewer, larger plates, some of steel and hardened (Williams, *The Knight and
 *   the Blast Furnace*, 2003, finds brigandine plates of steel as well as iron), tailored close to the trunk, over a thinner
 *   arming coat. A point is kept out as the coat's own figure has it (pierce +0), and a slanting one turned: its hard plates
 *   skid a point that meets them more than ~45° off square (`bites` 0.71, the cosine; bare polished plate's ~35°, 0.82,
 *   BLADES.bite: the cloth face catches a point sooner; an estimate). A blow is not spread by thin padding and small plates
 *   (blunt -4). Cut close to the body, it opens at the armpits, the elbows and the groin, where a fully armed man wore mail
 *   gussets or plate to close them (a kit's `gaps.mail`); a kit without them is opened a little more there than a harness
 *   (`thrust` 0.46, `swing` 0.12), its plates closely lapped and riveted (`lacing` 0.1).
 */
// Both makes a little less against a point than they were (pierce a further -0.05) and a blow (blunt -0.02), the edge as
// it was: small plates leave seams and thin iron, so a strong war arrow (110-140 J) now and then goes through a coat close
// to (the Ming coat's puncture for a bodkin ~150 J at pierce 0.82, now ~125 J ± 30%: weapons.js PUNCTURE) and does a
// little harm, and a couched lance goes through more of the time; an edge is still turned.
const BRIGANDINE_MAKES = {
  ming: { guard: { blunt: -0.02, cut: -0.01, pierce: -0.08 }, gaps: { thrust: 0.44, swing: 0.11, lacing: 0.13, closed: ['groin'] } },
  european: { guard: { blunt: -0.06, cut: 0, pierce: -0.05 }, bites: 0.71, gaps: { thrust: 0.46, swing: 0.12, lacing: 0.1 } },
};
/** A brigandine's figures: the coat's own (`guard`: blunt, cut, pierce), with what its `make` (BRIGANDINE_MAKES) gains or costs it. */
const brigandineOf = (guard, make) => {
  const { guard: shift, bites } = BRIGANDINE_MAKES[make];
  const figures = Object.fromEntries(Object.entries(guard).map(([kind, value]) => [kind, Math.round((value + (shift[kind] ?? 0)) * 100) / 100]));
  return bites ? { ...figures, bites } : figures;
};

/**
 * A coat of plates (the Ming and the Later Jin's mianjia, 棉甲): iron plates riveted inside a long coat of thick quilted cotton,
 * many layers deep, under a cloth or brocade face, its studs the rivets' heads. The Ming elite's, the banner man's and the
 * Bayara's are the same make (the Bayara were guarded as the Ming elite's household men were, no better: the same coat of plates
 * under silk), so the same figures wherever it is worn: the trunk, the skirt over the thighs and shins, the sleeves where no steel
 * guard is over them. The quilting spreads a blow (blunt 0.72); the plates turn an edge (cut 0.93); a point as a brigandine's
 * (pierce 0.85, PIERCE_SCALE). What sets the kits apart is what else they wear: steel arm guards (MING_ARM_GUARD), mail under it
 * (UNDER_ARMOUR.mail), a mask. (Each kit had its own figures for the coat: the Ming elite's 0.7 / 0.95 / 0.87, the coat itself
 * credited with what its arm guards and lapping give; the user's call, 2026-11-10.)
 * Its make the Ming's (BRIGANDINE_MAKES.ming): blunt 0.58, cut 0.91, pierce 0.74 (were 0.70, 0.92, 0.77). Against a solid
 * breastplate (one shell that takes a blow over the whole chest, and a point with nothing between its plates to bite on):
 * a coat of small plates each driven in alone, the quilting under them spreading only some of it, below the breastplate
 * against a blow and a point, as a European brigandine is; still above the European one for its thicker quilting. And so
 * the Bayara in it, his mail under, short of a knight's harness (2026-11-19).
 */
const PLATE_COAT = brigandineOf({ blunt: 0.6, cut: 0.92, pierce: 0.82 }, 'ming');

/**
 * The Ming soldier's brigandine (a vest of plates, no sleeves): the same plates inside a thinner padded coat, one plate deep
 * where the coat of plates laps: a blow spread a little less, an edge a little less turned; a point as any brigandine's.
 * Its make the Ming's (BRIGANDINE_MAKES.ming): blunt 0.48, cut 0.87, pierce 0.72 (were 0.64, 0.89, 0.77): under a European
 * breastplate's 0.5 / 1 / 0.95 against a blow, an edge and a point, as the coat of plates is (PLATE_COAT), and thinner
 * padded than it (2026-11-19).
 */
const PLATE_VEST = brigandineOf({ blunt: 0.5, cut: 0.88, pierce: 0.8 }, 'ming');


/**
 * Japanese limb armour: the kote's sleeves, the haidate's apron over the thighs, the suneate's shin guards. Iron splints
 * (ikada) and small plates sewn or laced onto cloth, joined by fine butted mail (kusari), with no padding under them
 * (Bottomley and Hopson, Arms and Armour of the Samurai, 1988; Bryant, The Samurai, 1989). Made to stop an edge drawn
 * across the arm: each kit's cut kept as it was. A blow meets thin iron on a sleeve with nothing to spread it (blunt
 * × 0.7); a point slips between the splints and opens the butted rings, as it would not riveted mail over its padding
 * (pierce × 0.6, was × 0.7, which left the tōsei's sleeve at 0.63, riveted mail's figure; × 0.4 and × 0.5 cut too deep).
 * Each kit keeps its own figures, scaled (`kote`): mostly against a cut, little against a point or a blow.
 */
const KOTE = { blunt: 0.7, pierce: 0.6 };
const kote = ({ blunt, cut, pierce }) => ({ blunt: Math.round(blunt * KOTE.blunt * 100) / 100, cut, pierce: Math.round(pierce * KOTE.pierce * 100) / 100 });

export const OUTFITS = {
  boxing: {
    faction: 'ring',
    label: 'Boxing', movement: 'excellent', fists: 'gloved',
    // A padded glove spreads the blow: 10% less harm from punches.
    damageDealt: { hand: 0.9 },
    designs: [
      // A pro's satin trunks (Title's and Ringside's pro trunks): cut high, a broad 3.5-4 in. elastic waistband of a contrasting
      // colour with its top over the navel (`rise`, `band`), roomy legs to mid-thigh (`reach`, `loose`), a stripe down each
      // side in the band's colour; high boxing boots laced up the calf (`high`).
      { label: 'Pro trunks', bottom: { kind: 'trunks', color: 'corner', trim: '#efece4', stripe: '#efece4', rise: 0.34, band: 0.15, reach: 0.5, loose: 1.16 }, top: { kind: 'sportsBra', color: 'corner', female: true }, feet: { kind: 'boxingBoot', color: '#17171c', high: true } },
      // Muay Thai shorts (8 WEAPONS Mongkol, Yokkao): satin, short, the legs cut very wide for the knee and the kick, worn at
      // the navel on a narrow band of a second colour; prajioud tied round both arms (the mongkol is taken off before the
      // first round, so it is not worn to fight). Barefoot, the shins bare (no shin guards under Lumpinee and Rajadamnern
      // rules), and the thin elastic ankle supports most wear (`ankles`: drawn only, they stop nothing).
      { label: 'Muay Thai shorts', bottom: { kind: 'trunks', color: 'corner', trim: '#f1d36a', rise: 0.27, band: 0.07, reach: 0.3, loose: 1.42 }, top: { kind: 'sportsBra', color: 'corner', female: true }, feet: { kind: 'bare', ankles: '#17171c' }, prajioud: true, rope: '#b8302c' },
      // Kickboxing trunks (K-1, Glory): satin, shorter and closer than a boxer's, a contrasting band at the waist; barefoot,
      // no shin guards (K-1 and Glory rules).
      { label: 'Kickboxing trunks', bottom: { kind: 'trunks', color: 'corner', trim: '#16161a', rise: 0.26, band: 0.08, reach: 0.34, loose: 1.16 }, top: { kind: 'sportsBra', color: 'corner', female: true }, feet: { kind: 'bare' } },
    ],
  },
  // Mixed martial arts: fight trunks, barefoot, bare fists (or the thin open
  // gloves, which spread a blow no more than a fist).
  mma: {
    faction: 'ring',
    label: 'MMA', movement: 'excellent', fists: 'bare',
    palette: [[null, 'black'], [null, 'navy'], [null, 'red'], [null, 'white'], [null, 'charcoal']],
    designs: [
      // Fight shorts (UFC Fight Night and Hayabusa fight shorts): board-short cut, loose, to just above the knee, a low narrow
      // waistband, a contrasting panel down each side over the slits.
      { label: 'Fight trunks', bottom: { kind: 'trunks', color: '#16161a', trim: '#5a5d66', stripe: '#5a5d66', rise: 0.22, band: 0.06, reach: 0.74, loose: 1.2 }, top: { kind: 'sportsBra', color: '#16161a', female: true }, feet: { kind: 'bare' }, drawnGloves: 'mma', gloves: '#141416' },
    ],
  },
  sports: {
    faction: 'ring',
    label: 'Sports', movement: 'excellent', fists: 'bare',
    headgear: ['cap'],
    palette: [['sky', 'black'], ['red', 'black'], ['green', 'charcoal'], ['yellow', 'navy'], ['white', 'black'], ['black', 'grey']],
    designs: [
      { label: 'Running', top: { kind: 'tank', color: '#2f7fd8' }, bottom: { kind: 'splitShorts', color: '#1c1c22' }, feet: { kind: 'trainer', color: '#f4f4f6', accent: '#ff6a2a' } },
    ],
  },
  sumo: {
    faction: 'ring',
    label: 'Sumo', movement: 'excellent', fists: 'bare',
    palette: [[null, 'black'], [null, 'purple'], [null, 'wine'], [null, 'navy'], [null, 'brown']],
    designs: [
      // A sekitori's silk shimekomi, with its sagari: an odd number (13 to 25), stiffened with glue so they hang straight.
      { label: 'Black mawashi', bottom: { kind: 'mawashi', color: '#1a1a1d' }, extras: [{ kind: 'sagari', color: '#1a1a1d', count: 17, sag: 0.3 }], feet: { kind: 'bare' } },
    ],
  },
  hiking: {
    // Trained: a civilian: never trained to fight (`skill`: OUTFITS' tiers).
    skill: 0.1,
    faction: 'street',
    label: 'Hiking', movement: 'good', fists: 'bare',
    headgear: ['boonie'],
    palette: [['orange', 'olive'], ['forest', 'brown'], ['sky', 'slate'], ['red', 'charcoal'], ['yellow', 'olive']],
    // A heavy-soled boot puts weight behind a kick.
    kick: 1.1,
    designs: [
      // A hard shell (LOFT.tailoring.shell: its zip under a storm flap, a stand collar, pit zips, articulated sleeves).
      { label: 'Shell jacket', top: { kind: 'jacket', color: '#d4612a', zip: true, hood: false, cut: 'shell' }, bottom: { kind: 'cargo', color: '#4a4f45' }, feet: { kind: 'hikingBoot', color: '#5a3d24' } },
      // A ski shell: bright above and slate below (`block`), its helmet hood rolled down behind the collar; shell trousers with
      // thigh vents, a knitted beanie, leather gloves. Drawn plain: no maker's name or mark on any of it.
      { label: 'Ski shell', top: { kind: 'jacket', color: '#1f6fd6', block: '#4b5462', zip: true, hood: true, cut: 'shell', stuff: 'hardshell' }, bottom: { kind: 'pants', color: '#4b5462', stuff: 'hardshell', vents: true }, head: { kind: 'beanie', color: '#1b1d23' }, feet: { kind: 'hikingBoot', color: '#2a2a2e' }, gloves: '#3a2618' },
    ],
  },
  casual: {
    // Trained: a civilian: never trained to fight (`skill`: OUTFITS' tiers).
    skill: 0.1,
    faction: 'street',
    label: 'Casual', movement: 'good', fists: 'bare',
    palette: [['maroon', 'sand'], ['navy', 'denim'], ['forest', 'sand'], ['purple', 'charcoal'], ['rust', 'denim'], ['grey', 'black']],
    designs: [
      { label: 'Flannel & chinos', top: { kind: 'flannel', color: '#8a2a24', check: '#2a1a1a', under: '#e4e4e6' }, bottom: { kind: 'pants', color: '#b39a73' }, feet: { kind: 'trainer', color: '#3a2a20' } },
      // Worn in the subway level (as the brief there asked): not offered elsewhere.
      { label: 'T-shirt & jeans', levelOnly: true, top: { kind: 'tee', color: '#24324a' }, bottom: { kind: 'jeans', color: '#2b3550' }, feet: { kind: 'trainer', color: '#e9e9ec' } },
      { label: 'Hoodie & joggers', levelOnly: true, top: { kind: 'hoodie', color: '#7a2230' }, bottom: { kind: 'joggers', color: '#26262b' }, feet: { kind: 'trainer', color: '#e9e9ec' } },
    ],
  },
  // A street thug: a zipped track jacket, joggers, trainers, a beanie.
  thug: {
    // Trained: street fights, no teacher (`skill`: OUTFITS' tiers).
    skill: 0.25,
    faction: 'street',
    label: 'Street thug', movement: 'good', fists: 'bare',
    palette: [['black', 'black'], ['navy', 'charcoal'], ['maroon', 'black']],
    designs: [
      // A tracksuit top of polyester tricot: zipped, ribbed cuffs and hem, piping down the outside of each sleeve; joggers
      // piped to match down the outside of each leg.
      { label: 'Black track jacket', top: { kind: 'jacket', color: '#16171b', zip: true, trim: '#e9e9ec', stripe: '#e9e9ec' }, bottom: { kind: 'joggers', color: '#1c1c20', stripe: '#e9e9ec' }, head: { kind: 'beanie', color: '#26262b' }, feet: { kind: 'trainer', color: '#e9e9ec' } },
      { label: 'Red track jacket', top: { kind: 'jacket', color: '#7a1a20', zip: true, trim: '#e9e9ec', stripe: '#e9e9ec' }, bottom: { kind: 'joggers', color: '#26262b', stripe: '#7a1a20' }, head: { kind: 'beanie', color: '#16171b' }, feet: { kind: 'trainer', color: '#16171b' } },
    ],
  },
  business: {
    // Trained: a civilian: never trained to fight (`skill`: OUTFITS' tiers).
    skill: 0.1,
    faction: 'street',
    label: 'Business', movement: 'limited', fists: 'bare',
    palette: [['black', 'black'], ['charcoal', 'charcoal'], ['navy', 'navy'], ['slate', 'slate']],
    // Heels (see heelFooting): a woman in them goes over more easily, and kicks with the heel.
    female: { kick: 1.2 },
    designs: [
      // A black suit (a lounge suit cut as tailors cut it: LOFT.tailoring.lounge); for a woman the skirt suit, in black
      // high-heeled ankle boots with pointed toes. (Its tie is drawn on the shirt under the buttoned jacket, not swung.)
      { label: 'Black suit', top: { kind: 'suit', color: '#16171b', shirt: '#f2f2f4', tie: '#8a1f2a', cut: 'lounge', square: false }, bottom: { kind: 'slacks', color: '#16171b', skirt: true, crease: true }, feet: { kind: 'dressShoe', color: '#0e0d0c' }, femaleFeet: { kind: 'heelAnkleBoot', color: '#0b0b0d', heels: BUSINESS_HEELS } },
      // A black three-piece: peak lapels, a waistcoat, a black knitted silk tie and a white pocket square, the trousers cut
      // straight and full with a crease and a break over the shoe.
      { label: 'Black three-piece', top: { kind: 'suit', color: '#121316', shirt: '#f4f4f6', tie: '#0c0c0e', cut: 'lounge', lapel: 'peak', vest: true, square: '#f6f6f8', stuffs: { tie: 'knitSilk' } }, bottom: { kind: 'slacks', color: '#121316', crease: true, break: true }, feet: { kind: 'dressShoe', color: '#0b0a0a' }, femaleFeet: { kind: 'heelAnkleBoot', color: '#0b0b0d', heels: BUSINESS_HEELS } },
      // A woman's black trouser suit: a long blazer with padded shoulders and peak lapels, its V deep to a belt of its own
      // cloth wrapped and knotted at the waist, the hem cut aslant; a camisole in the V; high-waisted trousers flared to the
      // floor (`sex`: dealt to women).
      { label: 'Belted trouser suit', sex: 'female', top: { kind: 'suit', color: '#111114', shirt: '#0d0d10', cut: 'belted', stuff: 'crepe', square: false }, bottom: { kind: 'slacks', color: '#111114', flare: true, crease: true, stuff: 'crepe' }, feet: { kind: 'heelAnkleBoot', color: '#0b0b0d', heels: BUSINESS_HEELS } },
    ],
  },
  yakuza: {
    // Trained: a gang's enforcer: fights often, untaught (`skill`: OUTFITS' tiers).
    skill: 0.3,
    faction: 'street',
    label: 'Yakuza', movement: 'good', fists: 'bare', kick: 1.1,
    headgear: ['hat'],
    palette: [[null, 'black'], [null, 'charcoal'], [null, 'white'], [null, 'navy']],
    designs: [
      { label: 'Bare back', tattoo: 'full', bottom: { kind: 'slacks', color: '#16161a' }, feet: { kind: 'compactBoot', color: '#0e0e10' }, top: { kind: 'sportsBra', color: '#16161a', female: true } },
    ],
  },
  swat: {
    // Trained: a tactical team's training (`skill`: OUTFITS' tiers).
    skill: 0.55,
    faction: 'law', bulletRating: 1500, plated: true,
    label: 'SWAT', movement: 'limited', fists: 'gloved-tactical',
    palette: [['charcoal', 'charcoal'], ['olive', 'olive'], ['slate', 'slate']],
    // Armour at 0.55 of its old weight (was 0.2): vest with plates, helmet and riot pads ~16 kg → ~9.5 kg on an 86 kg man (a real heavy SWAT kit is ~12–15 kg).
    balance: 1.5, extraMass: 0.11,
    // A flashbang on the vest (the M84 a tactical team throws into a room before it goes in: weapons.js THROWABLES).
    throwable: 'flashbang',
    // The ballistic vest guards the torso: against rounds; against a blade
    // its fabric turns some of a slash and little of a point. The helmet
    // takes blows; riot pads on the limbs spread a blow but not an edge.
    protection: {
      blunt: 0.5, cut: 0.5, pierce: 0.3, bullet: { head: 0.6, torso: 0.9, limb: 0.1 },
      regions: { head: { blunt: 0.7, cut: 0.8, pierce: 0.7 }, limb: { blunt: 0.6, cut: 0.3, pierce: 0.1 } },
    },
    designs: [
      { label: 'Heavy riot', top: { kind: 'longsleeve', color: '#202226' }, bottom: { kind: 'cargo', color: '#202226' }, armor: { kind: 'heavyRiot', color: '#121316', backPrint: 'SWAT' }, head: { kind: 'riotHelmet', color: '#121316', neck: true }, feet: { kind: 'tacticalBoot', color: '#0e0e10' } },
    ],
  },
  // A patrol officer: the uniform, a soft vest (NIJ IIIA) in its carrier
  // over the shirt, the duty belt, the peaked cap. The vest stops handgun
  // rounds over the torso and little of a blade; nothing else is covered.
  police: {
    // Trained: academy defensive tactics (`skill`: OUTFITS' tiers).
    skill: 0.4,
    faction: 'law', bulletRating: 500,
    label: 'Police — patrol uniform', movement: 'good', fists: 'bare',
    sidearm: 'baton',
    protection: {
      blunt: 0.1, cut: 0.1, pierce: 0, bullet: { head: 0, torso: 0.5, limb: 0 },
      regions: { head: { blunt: 0, cut: 0, pierce: 0 }, limb: { blunt: 0, cut: 0, pierce: 0 } },
    },
    designs: [
      { label: 'Navy uniform', top: { kind: 'longsleeve', color: '#1c2438' }, bottom: { kind: 'slacks', color: '#161c2c' }, armor: { kind: 'patrolVest', color: '#141a28', cloth: '#141a28', gold: '#d6a743' }, head: { kind: 'policeCap', color: '#141a28', gold: '#d6a743' }, feet: { kind: 'tacticalBoot', color: '#0e0e10' } },
      { label: 'Black uniform', top: { kind: 'longsleeve', color: '#1a1a1d' }, bottom: { kind: 'slacks', color: '#141416' }, armor: { kind: 'patrolVest', color: '#101012', cloth: '#101012', gold: '#c0c4cc' }, head: { kind: 'policeCap', color: '#101012', gold: '#c0c4cc' }, feet: { kind: 'tacticalBoot', color: '#0e0e10' } },
    ],
  },
  // A riot officer: a helmet with a clear visor and a neck guard, a padded
  // riot suit over a stab vest (torso, shoulders, forearms and shins padded
  // hard), heavy boots. It spreads a blow and turns an edge; not a round.
  riot: {
    // Trained: drilled to the shield line (`skill`: OUTFITS' tiers).
    skill: 0.45,
    faction: 'law', bulletRating: 300,
    label: 'Riot officer', movement: 'limited', fists: 'gloved-tactical',
    sidearm: 'baton',
    // Armour at 0.55 of its old weight (was 0.18): riot suit, stab vest and helmet ~16 kg → ~9 kg on a 90 kg man (a real riot suit is ~10–12 kg).
    extraMass: 0.1,
    protection: {
      blunt: 0.55, cut: 0.6, pierce: 0.4, bullet: { head: 0.2, torso: 0.3, limb: 0 },
      regions: { head: { blunt: 0.7, cut: 0.85, pierce: 0.7 }, limb: { blunt: 0.55, cut: 0.35, pierce: 0.15 } },
    },
    courage: 0.4,
    designs: [
      { label: 'Black riot suit', top: { kind: 'longsleeve', color: '#1a1b1f' }, bottom: { kind: 'cargo', color: '#1a1b1f' }, armor: { kind: 'riot', color: '#121316', backPrint: 'POLICE' }, head: { kind: 'riotHelmet', color: '#121316', neck: true }, feet: { kind: 'tacticalBoot', color: '#0e0e10' } },
      { label: 'Navy riot suit', top: { kind: 'longsleeve', color: '#1c2438' }, bottom: { kind: 'cargo', color: '#161c2c' }, armor: { kind: 'riot', color: '#141a28', backPrint: 'POLICE' }, head: { kind: 'riotHelmet', color: '#141a28', neck: true }, feet: { kind: 'tacticalBoot', color: '#0e0e10' } },
    ],
  },
  // Modern special forces: combat uniform, a plate carrier (level IV rifle
  // plates front and back, soft armour round the sides), a high-cut
  // ballistic helmet, and the load — magazines, water, radio, aid kit: some
  // 25–30 kg. Very well protected against bullets over the torso and head;
  // the limbs bare to a round and nearly so to a blade. Slow under the load.
  specialForces: {
    // Trained: selected and trained for years (`skill`: OUTFITS' tiers).
    skill: 0.7,
    faction: 'law', bulletRating: 4000, plated: true,
    label: 'Special forces — plate carrier', movement: 'limited', fists: 'gloved-tactical',
    sidearm: 'dagger',
    // Armour at 0.55 of its old weight (was 0.35): carrier, plates and helmet ~12 kg cut to 0.55 (~6.6 kg; a real plate carrier is ~10–14 kg), the ~16 kg load kept: ~23 kg on an 81 kg man.
    // The load is not armour: its poise counts it as a load (`carriedShare`: ~16 kg of an 81 kg man).
    extraMass: 0.28, carriedShare: 0.2,
    courage: 0.5,
    protection: {
      blunt: 0.4, cut: 0.55, pierce: 0.2, bullet: { head: 0.6, torso: 0.97, limb: 0 },
      regions: { head: { blunt: 0.55, cut: 0.6, pierce: 0.4 }, limb: { blunt: 0.05, cut: 0.1, pierce: 0.05 } },
    },
    designs: [
      { label: 'Coyote carrier, green uniform', top: { kind: 'longsleeve', color: '#5a5e44' }, bottom: { kind: 'cargo', color: '#4e523c' }, armor: { kind: 'plateCarrier', color: '#7a6a4a', cloth: '#7a6a4a', cloth2: '#4a3e2a' }, head: { kind: 'opsHelmet', color: '#6a5e44' }, feet: { kind: 'tacticalBoot', color: '#5a4a32' } },
      { label: 'Black carrier, grey uniform', top: { kind: 'longsleeve', color: '#4a4c50' }, bottom: { kind: 'cargo', color: '#3a3c40' }, armor: { kind: 'plateCarrier', color: '#1c1d20', cloth: '#1c1d20', cloth2: '#2c2d31' }, head: { kind: 'opsHelmet', color: '#1c1d20' }, feet: { kind: 'tacticalBoot', color: '#141416' } },
    ],
  },
  // A modern infantry rifleman (a US soldier of the 2010s-20s): the combat uniform in its camouflage, the combat helmet
  // (aramid, rated against pistol rounds and fragments), a plate carrier with rifle plates front and back and soft armour
  // round the sides, and the fighting load (magazines, water, aid kit, one frag grenade: `throwable`, weapons.js
  // THROWABLES): ~25 kg. A soldier's training is shorter than special forces' and broader than a police team's; his
  // helmet and plates are as good as theirs, his limbs as bare (a fragment or a round there is stopped by nothing).
  infantry: {
    // Trained: basic and unit training (`skill`: OUTFITS' tiers).
    skill: 0.55,
    faction: 'law', bulletRating: 4000, plated: true,
    label: 'Infantry — combat uniform', movement: 'limited', fists: 'gloved-tactical',
    sidearm: 'dagger',
    throwable: 'frag',
    // Armour at 0.55 of its old weight (was 0.32): carrier, plates and helmet ~12 kg cut to 0.55 (~6.6 kg; a real plate carrier is ~10–14 kg), the ~11 kg load kept: ~18 kg on a 73 kg man.
    // The load is not armour: its poise counts it as a load (`carriedShare`: ~11 kg of a 73 kg man).
    extraMass: 0.25, carriedShare: 0.155,
    courage: 0.45,
    protection: {
      blunt: 0.4, cut: 0.5, pierce: 0.2, bullet: { head: 0.55, torso: 0.95, limb: 0 },
      regions: { head: { blunt: 0.55, cut: 0.6, pierce: 0.4 }, limb: { blunt: 0.05, cut: 0.1, pierce: 0.05 } },
    },
    designs: [
      { label: 'Camouflage, coyote carrier', top: { kind: 'longsleeve', color: '#7a765a' }, bottom: { kind: 'cargo', color: '#706c52' }, armor: { kind: 'plateCarrier', color: '#7a6a4a', cloth: '#7a6a4a', cloth2: '#5e5238' }, head: { kind: 'opsHelmet', color: '#6e6650' }, feet: { kind: 'tacticalBoot', color: '#9a8462' } },
      { label: 'Woodland, green carrier', top: { kind: 'longsleeve', color: '#4f5640' }, bottom: { kind: 'cargo', color: '#474d3a' }, armor: { kind: 'plateCarrier', color: '#4a5038', cloth: '#4a5038', cloth2: '#3a3f2c' }, head: { kind: 'opsHelmet', color: '#4a5038' }, feet: { kind: 'tacticalBoot', color: '#3a3226' } },
    ],
  },
  // A firefighter in an aluminized proximity suit (NFPA 1971's proximity ensemble, an airport crash crew's): coat and trousers
  // of aramid under an aluminium film that turns >90% of a fire's radiant heat, a hood with a gold-coated visor over his helmet
  // and mask, aluminized gloves and boots, a breathing set on his back. It is for working near a fire, not in it: rated
  // TPP >= 35 cal/cm² (17.5 s to a second-degree burn at 84 kW/m²), ~40 for a good one (`fireproof`, physics/flame.js FLAME.suit).
  // Against a blade it is cloth: a few layers of aramid turn a little of a slash; his helmet under the hood takes a blow.
  proximity: {
    // Trained: fit and drilled to his trade, never to fight (`skill`: OUTFITS' tiers).
    skill: 0.2,
    faction: 'law',
    label: 'Firefighter — proximity suit', movement: 'limited', fists: 'gloved-proximity',
    // Coat, trousers, hood, gloves and boots ~8-11 kg (Newtex X30/X40: 7.8-11.3 kg, https://www.newtex.com/nxp/proximity-suits/x30-attack-fire-fighting)
    // and a helmet ~1.5 kg: ~11 kg, at 0.55 of its weight as all armour is (~6 kg); the breathing set (~11 kg: a 6.8 L carbon
    // cylinder, its backplate and regulator) a load kept whole (`carriedShare`): ~17 kg on an ~85 kg man.
    extraMass: 0.2, carriedShare: 0.13,
    // TPP 40 cal/cm², the film's radiant reflectance 0.9 (FLAME.suit).
    fireproof: { tpp: 40, reflect: 0.9, leak: 0.02, breach: 0.5 },
    // The visor is a window in the hood: he sees ~45° either side of ahead, not the ~60° of a bare head (physics.js sightAngle).
    sight: Math.PI / 4,
    protection: {
      blunt: 0.15, cut: 0.3, pierce: 0.15,
      regions: { head: { blunt: 0.55, cut: 0.6, pierce: 0.4 }, limb: { blunt: 0.12, cut: 0.25, pierce: 0.12 } },
    },
    designs: [
      { label: 'Aluminized, gold visor', top: { kind: 'turnout', color: '#c9ccd1', trim: '#9da1a8' }, bottom: { kind: 'bunker', color: '#c4c7cc' }, head: { kind: 'proximityHood', color: '#c9ccd1' }, feet: { kind: 'proximityBoot', color: '#bfc2c7' }, airPack: { color: '#2a2c30', band: '#d8b030' } },
    ],
  },
  // A fire-entry suit: the aluminized film over a shell of glass cloth and two quilted batts of insulation, worn over the
  // breathing set (the hump on his back), for walking into the flames themselves: makers rate them for brief total flame
  // to ~1100 °C (2000 °F) and long radiant to ~815 °C, no time given (FireRescue1; Lakeland 700 series), a NASA note ~20 s at
  // 2000 °F before the suit is destroyed. Its budget (`fireproof`) set for ~30-40 s in the flamethrower's fire. Stiff and heavy:
  // he walks in it, he does not skip (`slow`).
  fireEntry: {
    skill: 0.2,
    faction: 'law',
    label: 'Firefighter — fire-entry suit', movement: 'slow', fists: 'gloved-proximity',
    // The suit ~17 kg (jacket and trousers) to ~25 kg (the whole ensemble: Newtex X60,
    // https://newtex.com/assets/pdf/safety/x60_advanced_fire_entry_suit.pdf) at 0.55 (~14 kg) and the breathing set kept whole
    // (~11 kg): ~25 kg on an ~85 kg man.
    extraMass: 0.29, carriedShare: 0.13,
    // TPP-equivalent 90 cal/cm² (the standard reports anything past 60 as ">60"), reflectance 0.95 (Newtex: 95%).
    fireproof: { tpp: 90, reflect: 0.95, leak: 0.02, breach: 0.5 },
    sight: Math.PI / 4,
    protection: {
      blunt: 0.25, cut: 0.4, pierce: 0.2,
      regions: { head: { blunt: 0.55, cut: 0.6, pierce: 0.4 }, limb: { blunt: 0.2, cut: 0.35, pierce: 0.18 } },
    },
    designs: [
      { label: 'Quilted aluminized, gold visor', top: { kind: 'turnout', color: '#c6c9ce', trim: '#9da1a8' }, bottom: { kind: 'bunker', color: '#c2c5ca' }, head: { kind: 'proximityHood', color: '#c6c9ce', quilted: true }, feet: { kind: 'proximityBoot', color: '#bfc2c7' }, airPack: { covered: true } },
    ],
  },
  knight: {
    // Quenched and tempered steel, the best Milanese and German harness (ARMOUR_METALS).
    metal: 'hardenedSteel',
    // Trained: a knight: trained in arms from a page (`skill`: OUTFITS' tiers).
    skill: 0.75,
    // Rides (full plate: the great horse in a steel bard).
    horse: 'destrier', barding: 'plate',
    faction: 'knights', bulletRating: 650, plated: true,
    label: 'Knight — full plate',
    // The breastplate is curved (the globose breast of the 15th c., the peascod of the 16th): a blow or an arrow not square on it glances.
    breastplate: 0.8,
    // Arrows glance off it.
    sidearm: 'dagger',
    defaultHeadgear: 'plume', movement: 'limited', fists: 'gauntlet',
    headgear: ['plume', 'ostrich', 'harpy'],
    finishes: PLATE_FINISHES,
    palette: [['brown', 'brown'], ['wine', 'black'], ['navy', 'charcoal'], ['forest', 'brown']],
    // Armour at 0.55 of its old weight (was 0.5): ~23 kg on an 85 kg man, against a field harness's 25–30 kg.
    extraMass: 0.275,
    // Plate against blunt force spreads it; against an edge it is proof,
    // against a point nearly so, and a blade that meets it glances off.
    // pierce 0.95 (was 0.9): a full harness's plates overlap; a point finds less to bite on.
    // blunt 0.8 (was 0.6, under every quilted coat of plates in the game): steel over the arming doublet's quilting and its
    // mail, as the Bayara's coat is steel over quilting and a mail shirt (0.72, 0.8 over the mail); what the rigid shell adds
    // is its own (WORLD.shell). A hammer's or a club's head still drives its blow through (`crush`).
    protection: { blunt: 0.8, cut: 1, pierce: 0.95, bullet: { head: 0.4, torso: 0.7, limb: 0.3 } },
    // A full harness leaves no gap an edge can find (its gaps are for a point: BLADES.gaps).
    cutProof: true,
    // Under the gaps of a full harness (BLADES.gaps.zones), mail: the arming doublet's gussets of mail under the arms and at
    // the bend of the arms, the mail skirt (or breeches) at the groin, the standard of mail at the throat under the bevor
    // ("How a Man Shall Be Armed", Hastings MS, c. 1450; the voiders and standards worn with the Milanese and German
    // harnesses). The back of the knee has the arming hose alone.
    gaps: { mail: ['armpit', 'elbow', 'groin', 'neck'] },
    courage: 0.4,
    deflects: true,
    family: 'knight',
    // The designs in play (picked from the five); the game shuffles among them.
    picked: [0, 1, 2, 3],
    designs: [
      // The gothic shape — smooth plate with sprays of flutes (`fluted: 'sprays'`, not the close fluting of the 1510s-20s), a
      // sharp keel and a narrow waist, the German sallet and bevor — in bright polished steel.
      // Its borders of applied gilt brass (ARMOUR_DECOR.brass), the arming doublet under it a dull purple.
      { label: 'Gothic plate', top: { kind: 'longsleeve', color: '#4a2f4f' }, bottom: { kind: 'tights', color: '#1e1b18' }, armor: { kind: 'plate', color: '#b7bcc4', fluted: 'sprays', ...GOTHIC_BRASS }, head: { kind: 'bascinet', color: '#b7bcc4', pointed: true, design: 'sallet', ...GOTHIC_BRASS }, feet: { kind: 'sabaton', color: '#b7bcc4', ...SABATONS.sallet, ...GOTHIC_BRASS } },
      // Italian plate of about 1400 under the visored (hounskull) bascinet and its mail.
      plateDesign('Milanese', '#a7adb6', false, false, '#3a2a22', 'hounskull'),
      plateDesign('Blackened', '#3a3d42', 'sprays', true, '#1c1a18', 'sallet'),
      // The fluted harness of the 1510s-20s and its close helmet.
      plateDesign('Bright, wine arming coat', '#c4c9d0', true, false, '#5a1a22', 'closeHelmet'),
      plateDesign('Russeted', '#7a5a42', false, true, '#2a2622', 'hounskull'),
      // Kirbisity's proof harnesses (factions.js optimal, held by the Order of the Plumb Line; OUTFIT_SETS knight `proof`,
      // `proofGilt`), after the user's concept art (2026-12-03). Only its men wear them (`chosen`).
      // The whole army's accent (the user's call, 2026-12-03): dark steel, gold edging and etching, burgundy cloth beside.
      // - The brother-knight's (alpha): blued black plate, the breast laminated and fluted, the close helmet, mail at the gussets,
      //   its borders gilt.
      (() => {
        const design = { ...plateDesign('Kirbisity proof harness, blued black', '#262a32', 'sprays', false, '#141416', 'closeHelmet'), fit: 'tight' };
        const edged = { decor: { kind: 'brass', gold: '#d4a640' }, gold: '#d4a640' };
        // Its helmet the Plumb Line burgonet (knighthelms.js KNIGHT_DRESSED; the user's art of 2026-12-03) in blackened steel,
        // its skull drawn up to a point, one great sculpted wing each side in its dark steel, its feathers' rims gilt (the art's
        // dark wing, kept in the army's gold trim: the user's call of 2026-12-03 for gold wings).
        const burgonet = { design: 'burgonet', comb: 'peaked', wings: 'great', wingColor: '#4a505c', wingTrim: '#d4a640' };
        return { ...design, chosen: true, armor: { ...design.armor, ...edged }, head: { ...design.head, ...edged, ...burgonet }, feet: { ...design.feet, ...edged } };
      })(),
      // - The brother on foot's (beta): darkened steel etched and gilt in broad bands of scrolls (the art's gold arabesque
      //   breast; the game lays one decoration on a whole piece, so the pauldrons and tassets share it), the helmet and sabatons
      //   etched in gilt bands, a burgundy arming coat.
      (() => {
        const design = { ...plateDesign('Kirbisity proof harness, gilt arabesque', '#5c6068', false, false, '#141416', 'closeHelmet'), fit: 'tight' };
        const gilt = (kind) => ({ decor: { kind, gold: '#d4a640' }, gold: '#d4a640' });
        // Its helmet the Plumb Line burgonet in bright steel, etched and gilt, a tall rounded comb and a small pair of gilt wings.
        const burgonet = { design: 'burgonet', comb: 'crescent', wings: 'small', wingColor: '#d4a640' };
        return { ...design, chosen: true, armor: { ...design.armor, ...gilt('etched') }, head: { ...design.head, ...gilt('etched'), ...burgonet }, feet: { ...design.feet, ...gilt('etched') } };
      })(),
      // - Severin Kirbis's own (roster.js kirbis, the shadow king; OUTFIT_SETS knight `lord`): the army's richest, black plate
      //   fluted in sprays, embossed and gilt all over, the arming coat burgundy.
      (() => {
        const design = { ...plateDesign('Kirbisity lord\'s harness, black and gold', '#1c1e24', 'sprays', false, '#141416', 'closeHelmet'), fit: 'tight' };
        const gilt = (kind) => ({ decor: { kind, gold: '#d8ac48' }, gold: '#d8ac48' });
        // The burgonet in black and gold: the peaked comb, the great wings gilt.
        const burgonet = { design: 'burgonet', comb: 'peaked', wings: 'great', wingColor: '#d8ac48' };
        return { ...design, chosen: true, armor: { ...design.armor, ...gilt('etched') }, head: { ...design.head, ...gilt('embossed'), ...burgonet }, feet: { ...design.feet, ...gilt('etched') } };
      })(),
    ],
  },
  // Joan of Arc: a full white harness (polished, unpainted plate: "armure
  // blanche", made for her at Tours in 1429), bareheaded as she is painted,
  // and over the plate the huque of crimson cloth the Duke of Orléans gave
  // her. The plate's protection, the head bare.
  joan: {
    // A harness of the best Milanese steel, hardened (ARMOUR_METALS).
    metal: 'hardenedSteel',
    // Trained: in plate among knights (`skill`: OUTFITS' tiers).
    skill: 0.75,
    // Rides (full plate: the great horse in a steel bard).
    horse: 'destrier', barding: 'plate',
    faction: 'knights', bulletRating: 650, plated: true,
    label: 'Joan of Arc — white harness', sidearm: 'dagger', movement: 'limited', fists: 'gauntlet',
    finishes: PLATE_FINISHES,
    // The breastplate is curved (the globose breast of the 15th c., the peascod of the 16th): a blow or an arrow not square on it glances.
    breastplate: 0.8,
    cutProof: true,
    // Armour at 0.55 of its old weight (was 0.45): ~14 kg on her 55 kg, against a made-to-measure harness's ~20–25 kg.
    extraMass: 0.25,
    // pierce 0.95 (was 0.9): as a knight's harness.
    // (The knight's harness, blunt 0.8 over its arming doublet.)
    protection: { blunt: 0.8, cut: 1, pierce: 0.95, bullet: { head: 0, torso: 0.7, limb: 0.3 }, regions: { head: ARENA.bare } },
    // A knight's harness and its arming doublet: mail at the armpits, the elbows, the groin and the throat (as `knight`).
    gaps: { mail: ['armpit', 'elbow', 'groin', 'neck'] },
    courage: 0.6,
    deflects: true,
    designs: [
      { label: 'White harness, crimson huque', special: true, top: { kind: 'longsleeve', color: '#4a1a1e' }, bottom: { kind: 'tights', color: '#2e2420' }, armor: { kind: 'plate', color: '#d4d8de', fluted: false, over: 'huque', cloth: '#8c1c26', cloth2: '#c9a24a' }, feet: { kind: 'sabaton', color: '#d4d8de' } },
    ],
  },
  // The German jousting harness of the 1480s–1500s (Stechzeug, for the
  // Gestech with crowned or sharp lances): the frog-mouthed helm (stechhelm)
  // bolted to the breastplate front and back, a thick reinforced breastplate
  // with the lance rest and the queue on the right, the tilting targe tied
  // to the left breast, laminated pauldrons over mail at the armpits, long
  // laminated tassets. Built to take a lance square on the helm and breast:
  // ~40–45 kg (the Vienna harnesses), against ~25 kg for field plate. So:
  // - the head: the helm alone weighs ~9 kg, stands well off the skull over
  //   a thick padded cap laced to it, and its smooth steel sweeps a point
  //   off; a blow there does about a third of what it does to a knight in his
  //   bascinet (measured in test/tournament.test.js);
  // - completely proof against an edge, a point finds fewer gaps (the plates
  //   overlap and are bolted) and the steel is thicker: pierce 0.97;
  // - the helm bolted to the cuirass (`headLocked`): the head cannot turn,
  //   nod or duck apart from the body, and he sees only through the slit;
  //   he fights by feel more than sight (`skillFactor`: three quarters of his skill);
  // - the weight and the one rigid shell of helm and breast stand him
  //   against a blow (`poise`), and he moves slowly (`movement: 'slow'`).
  // Not dealt at random (no `family`); in no level.
  tournament: {
    // The jousting harness: hardened steel, made to take the lance (ARMOUR_METALS).
    metal: 'hardenedSteel',
    // Trained: a knight: trained in arms from a page (`skill`: OUTFITS' tiers).
    skill: 0.75,
    // Rides (full plate: the great horse in a steel bard).
    horse: 'destrier', barding: 'plate',
    faction: 'knights', bulletRating: 1000, plated: true,
    label: 'Stechzeug — jousting harness',
    // Any helm in any steel: the bright steel of the first designs, blued, blackened, the russet of the Gothic helm's.
    finishes: PLATE_FINISHES,
    breastplate: 0.85,
    sidearm: 'longsword',
    movement: 'slow', fists: 'gauntlet',
    // A knight's field plate is ~0.275 of his weight; the Stechzeug is ~1.6 times as heavy.
    // Armour at 0.55 of its old weight (was 0.8): ~37 kg on an 84 kg man, against the Vienna Stechzeugs' ~40–45 kg.
    extraMass: 0.44,
    // The helm and the reinforced breast bolted into one rigid shell: a blow anywhere on it is taken by the whole man.
    // 1.9 (was 1): armour's poise near doubled with the rest (physics/config.js WORLD.poise).
    poise: 1.9,
    headLocked: true,
    skillFactor: 0.75,
    // The frog-mouth helm: another man's head stays well outside it in a clinch.
    headBulk: 1.5,
    // Overlapping plates bolted together: half the chance a point finds a gap that field plate gives (BLADES.gaps `thrust`);
    // under them the thick quilted jousting doublet (field plate's arming coat 0.25/0.3/0.2), and mail at the armpits (under
    // the laminated pauldrons) and the groin; the helm bolted to the breast leaves no throat between them (`closed`).
    gaps: { thrust: 0.2, under: { blunt: 0.35, cut: 0.5, pierce: 0.4 }, mail: ['armpit', 'groin'], closed: ['neck'] },
    // Blunt 0.82 (was 0.75, 0.65 before; over field plate's 0.8: the heavier harness): the thick reinforced breast over the quilted doublet spreads a blow; pierce 0.985 (was 0.97):
    // the jousting breast and helm 3-5 mm of steel against a field harness's 1.5-2 mm, a lance at the full gallop short of
    // its puncture (weapons.js PUNCTURE: ~2300 J), the blow landing as the jolt that unhorses; the helm the same.
    protection: {
      blunt: 0.82, cut: 1, pierce: 0.985, bullet: { head: 0.75, torso: 0.85, limb: 0.35 },
      regions: { head: { blunt: 0.81, cut: 1, pierce: 0.985, deflects: true } },
    },
    cutProof: true,
    courage: 0.55,
    deflects: true,
    designs: [
      tournamentDesign('Bright steel, red and white', { steel: '#c2c7ce', under: '#2a2622', leather: '#6b4528', colour: '#a8201e', colour2: '#ece6d8' }),
      tournamentDesign('Blued steel, black and gold', { steel: '#5d6672', under: '#1c1a18', leather: '#4a3020', colour: '#1c1c20', colour2: '#d4a83a' }),
      tournamentDesign('Bright steel, blue and white', { steel: '#c9ced5', under: '#26283a', leather: '#7a5434', colour: '#23408a', colour2: '#ece6d8' }),
      // The helm in three shapes nearer the surviving ones (the waisted, concave profile; ridged), to choose between.
      tournamentDesign('Augsburg helm: fluted, brass, red and white', { style: 'augsburg', steel: '#c2c7ce', under: '#2a2622', leather: '#6b4528', colour: '#a8201e', colour2: '#ece6d8' }),
      tournamentDesign('Frog helm: plain steel, green and white', { style: 'frog', steel: '#cfd3d9', under: '#26302a', leather: '#6b4528', colour: '#2f6a3a', colour2: '#ece6d8' }),
      tournamentDesign('Gothic helm: russet and brass, black and gold', { style: 'gothic', steel: '#6a4a3a', under: '#1c1a18', leather: '#4a3020', colour: '#1c1c20', colour2: '#d4a83a', gold: '#d0a640' }),
    ],
  },
  // A brother-knight of the Temple (c. 1180–1300): a full mail hauberk with
  // its coif and mittens over a quilted gambeson, mail chausses with plain
  // steel greaves and knee cops, under the Order's long surcoat with its red
  // cross and the great mantle; on the head a padded arming cap, the coif,
  // and over all the flat-topped great helm. So: the head guarded against
  // everything (a steel box over padding and mail); the body and limbs well
  // against an edge (mail turns a cut), less against a point (rings part to
  // it), poorly against a blow (mail moves with it: only the gambeson takes
  // a little); the legs a little better for the greaves.
  templar: {
    // Trained: a brother-knight: a life of arms under a Rule (`skill`: OUTFITS' tiers).
    skill: 0.8,
    // Rides (a knight of the Temple: the great horse, unarmoured (the Rule kept the brothers plain)).
    horse: 'destrier',
    faction: 'knights',
    // No `family`: never dealt at random (the flagship's own, too detailed for a crowd).
    label: 'Knights Templar — mail, surcoat and great helm', movement: 'limited', fists: 'gauntlet',
    sidearm: 'dagger',
    // Armour at 0.55 of its old weight (was 0.4): hauberk, chausses, gambeson and great helm: ~19 kg on an 85 kg man (real ~20–25 kg).
    extraMass: 0.22,
    // The great helm: another man's head stays outside it in a clinch.
    headBulk: 1.45,
    protection: {
      // Blunt 0.34 (was 0.3, under the Roman mail's 0.35-0.4): the hauberk over a quilted gambeson, which is what takes the blow;
      // still under the sultan's two layers (saladin 0.35).
      blunt: 0.34, cut: 0.88, pierce: 0.65, bullet: { head: 0.35, torso: 0.05, limb: 0 },
      regions: {
        head: { blunt: 0.7, cut: 0.97, pierce: 0.85, deflects: true },
        Shank: { blunt: 0.45, cut: 0.95, pierce: 0.7 },
      },
    },
    // Mail everywhere the great helm and the greaves leave: the hauberk, its coif and the chausses (a gap meets mail).
    gaps: { mail: 'all' },
    courage: 0.55,
    designs: [
      templarDesign('Knight brother (white)', '#ece8dc', '#a2201e', null),
      templarDesign('Sergeant brother (black)', '#1c1a1c', '#a2201e', null),
      templarDesign('Beauséant (black and white)', '#ece8dc', '#1c1a1c', 'pale'),
      // A secular knight of the 1240s in the same harness (Béla IV's Hungarian nobles at Mohi, scenarios.js MOHI): the
      // hauberk and great helm of his day under a plain surcoat in his kindred's colour, no cross and no Order's mantle.
      (() => {
        const { armor: { charge, ...armor }, extras, ...rest } = templarDesign('Secular knight (red surcoat)', '#a3221e', '#6a1612', null);
        return { ...rest, armor };
      })(),
    ],
  },
  // A foot soldier: whatever he could get — a brigandine (plates riveted
  // inside cloth), a mail shirt, or a breastplate — over a quilted coat,
  // and a kettle hat. Never full cover; light enough to march in.
  footman: {
    // Trained: a drilled foot soldier, a little above a garrison's regular (`skill` 0.4, was 0.35; OUTFITS' tiers): the
    // companies of the Hundred Years' War and after were paid men under indenture who served season after season (the
    // user's call, 2026-11-12).
    skill: 0.4,
    faction: 'knights',
    label: 'Foot soldier', family: 'knight', movement: 'good', fists: 'bare',
    sidearm: 'shortSword',
    // Armour at 0.55 of its old weight (was 0.22): ~9 kg on a 75 kg man, against a brigandine's 8–15 kg or a mail shirt's ~10 kg.
    extraMass: 0.12,
    // The torso in a brigandine: cut 0.85 (was 0.75), blunt 0.45 (was 0.4); pierce 0.85, a brigandine's (PIERCE_SCALE; the breastplate set's 0.95);
    // its make the European's (BRIGANDINE_MAKES.european: 0.92 / 0.39 / 0.80, was 0.41 / 0.85, a slanting point turned; its gaps). Cut 0.92 as the
    // Ming coat's (was 0.85): either brigandine is near proof against an edge, rivets and plates behind every inch of cloth (the
    // user's call, 2026-11-11).
    // The kettle hat, steel over an arming cap: better against an edge and a blow (was as the body: 0.4/0.75/0.6).
    // The arms in mail sleeves with plate or splinted guards over them, as the kit draws them (the 15th-century footman's
    // vambraces and couters: Embleton, Soldiers of the Hundred Years War; the Beauchamp Pageant's archers): blunt 0.3, cut
    // 0.7, pierce 0.45 (were 0.25 / 0.6 / 0.35). The legs in hose, often with splinted or quilted defences over the thigh
    // and knee: 0.2 / 0.45 / 0.25 (were 0.15 / 0.35 / 0.2). A little up, on the user's call, 2026-11-12.
    protection: {
      ...brigandineOf({ blunt: 0.45, cut: 0.92, pierce: 0.85 }, 'european'), bullet: { head: 0.35, torso: 0.35, limb: 0 },
      regions: {
        head: { blunt: 0.55, cut: 0.92, pierce: 0.65 },
        UpperArm: { blunt: 0.3, cut: 0.7, pierce: 0.45 },
        Forearm: { blunt: 0.3, cut: 0.7, pierce: 0.45 },
        Thigh: { blunt: 0.2, cut: 0.45, pierce: 0.25 },
        Shank: { blunt: 0.2, cut: 0.45, pierce: 0.25 },
      },
    },
    // A fitted brigandine's openings (BRIGANDINE_MAKES.european): no mail gussets in this kit to close them.
    gaps: BRIGANDINE_MAKES.european.gaps,
    // A little steadier than a levy (0.3, was 0.25): paid companies that knew one another and their captain (the user's call,
    // 2026-11-12).
    courage: 0.3,
    designs: [
      footmanDesign('Brigandine, red velvet', 'brigandine', '#7a1a22', '#c8b48a', { design: 'a', brim: 1.9 }),
      footmanDesign('Brigandine, blue', 'brigandine', '#1f2f5a', '#b8a888', { design: 'c', brim: 1.75, tall: true }),
      footmanDesign('Mail shirt', 'haubergeon', '#5a4a30', '#b8a888', { design: 'a', brim: 2.0, coif: true }),
      footmanDesign('Breastplate', 'breastplate', '#6a1e22', '#a89070', { design: 'c', brim: 1.8, tall: true }),
      footmanDesign('Brigandine, black', 'brigandine', '#1c1c20', '#8a7a60', { design: 'b', brim: 1.85, tall: true, coif: true }),
      // Kirbisity's arquebusier (factions.js optimal; OUTFIT_SETS footman `order`): a black brigandine, its rivets gilt, over
      // close black sleeves, skin-tight black leather leggings and ankle boots, the polished morion with its black plume (the
      // faction's look: the user's concept art and calls of 2026-12-03, black and gold, everything cut close: `fit: 'tight'`).
      (() => {
        const design = footmanDesign('Kirbisity brigandine, black', 'brigandine', '#16161a', '#141416', {});
        return { ...design, chosen: true, fit: 'tight', armor: { ...design.armor, color: '#454a53', gold: '#d4a640' }, bottom: { kind: 'tights', color: '#101012', stuff: 'leather' }, head: { kind: 'morion', color: '#3a3f48', plume: '#121214' }, feet: { kind: 'compactBoot', color: '#101012' } };
      })(),
    ],
  },
  // A Landsknecht Doppelsöldner of the 1520s-40s, as the reenactor's clips show him: a polished munition breastplate with a
  // short fauld and tassets over the belly and the top of the thighs (no backplate drawn, no arm or leg harness), over the
  // slashed and puffed clothes his company was licensed to wear (Maximilian's word that their lives were too short and
  // brutish to be held to the sumptuary laws): black sleeves slashed over yellow, one arm the other way round, slashed and
  // paned Pluderhosen of black and yellow (one leg in hanging panes, the other in diamonds) puffed out to below the knee,
  // the hose of one leg striped red and blue, a great black slashed beret with a white ostrich plume and yellow knots, and
  // broad cow-mouth shoes (the clips' turned shoes here).
  landsknecht: {
    // Trained: the Doppelsöldner had to show his fencing school's letter to be taken on at double pay (the Joanneum's armoury
    // in Graz on the two-hand sword's men); trained for years, an elite's skill (`skill` 0.65: OUTFITS' tiers).
    skill: 0.65,
    faction: 'knights', plated: true,
    label: 'Landsknecht — breastplate', family: 'knight', movement: 'good', fists: 'bare',
    // The breastplate is curved (the 16th c.'s globose breast): a blow or an arrow not square on it glances.
    breastplate: 0.8,
    // His Katzbalger: the short broad sword at the belt (the short sword's figures, weapons.js shortSword).
    sidearm: 'shortSword',
    spare: 'dagger',
    // A munition breastplate with its fauld and tassets, ~7 kg (the Graz armoury's munition breasts run 5-8 kg): about half
    // the conquistador's breastplate, mail sleeves and morion (0.165 for ~13 kg).
    extraMass: 0.09,
    // The trunk under plate, as the conquistador's breastplate (blunt 0.55, cut 1, pierce 0.95, turning a blade). The rest is
    // cloth: the puffed and slashed sleeves and the Pluderhosen are layers of wool over a linen or silk lining, lots of it, so
    // a little against an edge (cut 0.15 on the arms, 0.2 on the thighs under the great puffs; hose alone below them), next to
    // nothing against a point or a blow. The beret is felt and cloth.
    protection: {
      blunt: 0.55, cut: 1, pierce: 0.95, bullet: { head: 0, torso: 0.55, limb: 0 },
      regions: {
        head: { blunt: 0.05, cut: 0.1, pierce: 0 },
        torso: { blunt: 0.55, cut: 1, pierce: 0.95, deflects: true },
        UpperArm: { blunt: 0.1, cut: 0.15, pierce: 0.05, worn: true },
        Forearm: { blunt: 0.08, cut: 0.12, pierce: 0.04, worn: true },
        Thigh: { blunt: 0.1, cut: 0.2, pierce: 0.05, worn: true },
        Shank: { blunt: 0.03, cut: 0.05, pierce: 0, worn: true },
      },
    },
    // No mail under it: the breastplate's gaps (the armpits, the back, below the tassets) are open to a point.
    // Paid double for standing in the front rank (Doppelsold), the men of a company who chose the pikes' first shock: a little
    // steadier than a conquistador's veterans (0.45 against 0.35).
    courage: 0.45,
    designs: [
      landsknechtDesign('Black and yellow', '#141416', '#d9a21c', '#b2242a', '#27407e'),
      landsknechtDesign('Red and white', '#8a1a1e', '#ece6d6', '#1c1c20', '#d9a21c'),
      landsknechtDesign('Blue and yellow', '#22356e', '#d9a21c', '#8a1a1e', '#ece6d6'),
    ],
  },
  // Lamellar: small lacquered steel scales laced in rows, in red. Proof
  // against most cuts, good against points; lighter than plate.
  samurai: {
    // The kote's tekkō over the back of each hand (HAND_COVERS).
    hands: 'tekko',
    // Trained: a warrior born, trained in arms from childhood (`skill`: OUTFITS' tiers).
    skill: 0.75,
    // Rides (the samurai fought from the saddle, the bow first).
    horse: 'japanese',
    // Every man in it wears the sakayaki (body.js normaliseInputs): the crown shaved under the helmet, the queue folded on it.
    hairStyle: 'sakayaki',
    faction: 'japanese', plated: true,
    label: 'Samurai — ō-yoroi', family: 'samurai', movement: 'good', fists: 'bare',
    // Arrows glance off it.
    sidearm: 'wakizashi',
    picked: [0, 1, 2, 3],
    headgear: ['crest', ...KABUTO_CRESTS],
    defaultHeadgear: 'crest',
    palette: [['black', 'black'], ['wine', 'wine'], ['navy', 'charcoal'], ['forest', 'black']],
    // Armour at 0.55 of its old weight (was 0.4): ~17 kg on a 77 kg man, against an ō-yoroi's ~20–25 kg.
    extraMass: 0.22,
    // Blunt 0.65 (was 0.7): laced lamellae give with a blow more than a solid shell.
    // Pierce 0.8, lamellae of iron and rawhide (PIERCE_SCALE).
    // The limbs in kote, haidate and suneate (`kote`: were the dō's own figures): against a cut, not a blow or a point.
    protection: { blunt: 0.65, cut: 0.9, pierce: 0.8, bullet: { head: 0.3, torso: 0.4, limb: 0 }, regions: { limb: kote({ blunt: 0.65, cut: 0.9, pierce: 0.8 }) } },
    // Laced armour (BLADES.gaps `lacing`): a point parts the lacing between the lamellae a little anywhere but the solid plates.
    // More of each zone open than in a European harness (`thrust` 0.5, was the default 0.4): no plate closes the armpit
    // (the sode hang beside it), the skirt's panels part at the thigh, the kote leave the inside of the elbow in cloth.
    gaps: { thrust: 0.5, lacing: 0.1 },
    // Courage 0.85 (was 0.4): a samurai seldom turned from the man who answered his challenge
    // (nanori), whoever he was, and to run was the shame the war tales punish (Heike monogatari; Kōyō gunkan; Friday,
    // Samurai, Warfare and the State, 2004): less afraid everywhere (ai.js: fear × 1 − courage; nerve + courage). The user's call, 2026-11-08.
    courage: 0.85,
    designs: [
      { label: 'Crescent', top: { kind: 'longsleeve', color: '#1c1d26' }, bottom: { kind: 'pants', color: '#23202b' }, armor: { kind: 'lamellar', color: '#b3161b', lace: '#1d2a4f', gold: '#d6a743', panel: true, leather: '#5a3a22', trim: true }, head: { kind: 'kabuto', flare: 0.07, tiers: 5, fukigaeshi: 1.5, color: '#b3161b', crest: 'crescent', lace: '#1d2a4f', gold: '#d6a743' }, feet: { kind: 'kogake', color: '#1a1b22' } },
      { label: 'Golden horns', top: { kind: 'longsleeve', color: '#141416' }, bottom: { kind: 'pants', color: '#1a1a1d' }, armor: { kind: 'lamellar', color: '#b3161b', lace: '#121214', gold: '#d6a743', sode: 1.25, panel: true, leather: '#3a2a3a', trim: true }, head: { kind: 'kabuto', flare: 0.07, tiers: 5, fukigaeshi: 1.5, color: '#b3161b', crest: 'kuwagata', mask: 'iron', lace: '#121214', gold: '#d6a743' }, feet: { kind: 'kogake', color: '#141416' } },
      { label: 'Sun disc', top: { kind: 'longsleeve', color: '#2a2a30' }, bottom: { kind: 'pants', color: '#2a2a30' }, armor: { kind: 'lamellar', color: '#b3161b', lace: '#e8e4da', gold: '#d6a743', panel: true, leather: '#6a4a2a', trim: true }, head: { kind: 'kabuto', flare: 0.07, tiers: 5, fukigaeshi: 1.5, color: '#17171a', crest: 'sun', lace: '#e8e4da', gold: '#d6a743' }, feet: { kind: 'kogake', color: '#e8e4da' } },
      { label: 'Daimyo', top: { kind: 'longsleeve', color: '#3a1012' }, bottom: { kind: 'pants', color: '#2a0c0e' }, armor: { kind: 'lamellar', color: '#b3161b', lace: '#d6a743', gold: '#d6a743', sode: 1.3, panel: true, leather: '#2a3a5a', trim: true }, head: { kind: 'kabuto', flare: 0.07, tiers: 5, fukigaeshi: 1.5, color: '#b3161b', crest: 'tall', mask: 'vermilion', maskHair: '#e6dfcf', lace: '#d6a743', gold: '#d6a743' }, feet: { kind: 'kogake', color: '#1a1b22' } },
      { label: 'Antlers', top: { kind: 'longsleeve', color: '#16201a' }, bottom: { kind: 'pants', color: '#1a221c' }, armor: { kind: 'lamellar', color: '#b3161b', lace: '#2f5a3a', gold: '#d6a743', panel: true, leather: '#4a3a1a', trim: true }, head: { kind: 'kabuto', flare: 0.07, tiers: 5, fukigaeshi: 1.5, color: '#b3161b', crest: 'antlers', mask: 'black', lace: '#2f5a3a', gold: '#d6a743' }, feet: { kind: 'kogake', color: '#16201a' } },
    ],
  },
  // Ō-yoroi, the great armour of the Heian and Kamakura mounted archer: a
  // box of lacquered lamellae laced in silk (odoshi) round the trunk, its
  // right side a separate plate (waidate); four great square skirt panels
  // (kusazuri); two broad flat shoulder boards (sode) hung from the shoulder
  // straps to shield the arms when the bow is drawn; a kabuto with a wide
  // flaring neck guard and its turnbacks. Made to turn arrows on a horse, not
  // to close every opening: the sword arm is in its robe sleeve alone, the
  // bow arm in a mailed sleeve (kote), the thighs bare under the skirt
  // (no haidate yet), only shin guards (suneate) below. So: the box and the
  // helmet proof against most cuts, the limbs open (`regions`), and a blade
  // finds the openings of the box (armpits, the waidate's seam, under the
  // skirt) more often than in later armour (`gaps`).
  oyoroi: {
    // The box armour, its kusazuri and the great sode, drawn by oyoroi.js (coverage.js `coverAlso`).
    coverAlso: { trunk: [[-0.06, 0.98, 'kozane']], skirt: [[0.55, 'kozane']], upperArm: [[-0.2, 0.62, 'kozane']] },
    // The kote's tekkō over the back of each hand (HAND_COVERS).
    hands: 'tekko',
    // Trained: a warrior born, trained in arms from childhood (`skill`: OUTFITS' tiers).
    skill: 0.75,
    // Rides (the o-yoroi was made to be worn on horseback).
    horse: 'japanese',
    // Every man in it wears the sakayaki (body.js normaliseInputs): the crown shaved under the helmet, the queue folded on it.
    hairStyle: 'sakayaki',
    faction: 'japanese', plated: true,
    // No `family`: never dealt to a samurai at random (it is the flagship's own, too detailed for a crowd).
    label: 'Ō-yoroi (great armour)', movement: 'good', fists: 'bare',
    sidearm: 'wakizashi',
    headgear: ['crest', ...KABUTO_CRESTS],
    defaultHeadgear: 'crest',
    // Armour at 0.55 of its old weight (was 0.42): ~17 kg on a 74 kg man, against an ō-yoroi's ~20–25 kg.
    extraMass: 0.23,
    // Blunt 0.65 (was 0.7): laced lamellae give with a blow more than a solid shell; every part's blunt by the same ratio.
    protection: {
      blunt: 0.65, cut: 0.9, pierce: 0.8, bullet: { head: 0.3, torso: 0.4, limb: 0 },
      regions: {
        head: { blunt: 0.58, cut: 0.88, pierce: 0.55 },
        // The sode over the upper arms: a board hung beside the arm, not round it. The bow arm's kote and the suneate.
        UpperArm: kote({ blunt: 0.28, cut: 0.45, pierce: 0.25 }),
        lForearm: kote({ blunt: 0.19, cut: 0.6, pierce: 0.3 }),
        rForearm: { blunt: 0.05, cut: 0.08, pierce: 0.04 },
        Thigh: { blunt: 0.05, cut: 0.08, pierce: 0.04 },
        Shank: kote({ blunt: 0.37, cut: 0.75, pierce: 0.4 }),
      },
    },
    // More openings than later armour (BLADES.gaps: `thrust` 0.6, `swing` 0.18, were 0.5 and 0.15): a box made for the
    // saddle, the armpits under hanging plates (the sendan and kyūbi no ita) not closed, the right side a separate plate
    // tied on (the waidate), the thighs open under four broad skirt panels; and the laced box parts at its lacing and the
    // waidate's seam more than most laced armour (`lacing` 0.2, was 0.15).
    gaps: {
      thrust: 0.6, swing: 0.18, lacing: 0.2,
      // The sode hang on cords from the shoulder straps, beside the arm, not round it (BLADES.gaps.exposure `hung`): an arm
      // raised to strike leaves them, and under them is the bow arm's mailed sleeve (the left forearm's kote) and the
      // sword arm's robe (the right forearm's figures).
      hung: { lUpperArm: kote({ blunt: 0.19, cut: 0.6, pierce: 0.3 }), rUpperArm: { blunt: 0.05, cut: 0.08, pierce: 0.04 } },
    },
    // Courage 0.85 (was 0.45): a samurai seldom turned from the man who answered his challenge
    // (nanori), whoever he was, and to run was the shame the war tales punish (Heike monogatari; Kōyō gunkan; Friday,
    // Samurai, Warfare and the State, 2004): less afraid everywhere (ai.js: fear × 1 − courage; nerve + courage). The user's call, 2026-11-08.
    courage: 0.85,
    designs: [
      oyoroiDesign('Scarlet laced (aka-ito)', { lacquer: '#16141a', lace: '#c0281e', gold: '#d6a743', leather: '#5a4430', stencil: '#d8c08a', robe: '#b83a1c', hakama: '#8e2a16', crest: 'kuwagataTall' }),
      oyoroiDesign('Gold and orange', { lacquer: '#3a2210', lace: '#d9822b', gold: '#e3b34c', leather: '#7a5636', stencil: '#e8c890', robe: '#5a2414', hakama: '#4a1c10', crest: 'kuwagataTall' }),
      oyoroiDesign('Red with a white breast', { lacquer: '#8e1c16', lace: '#c42a20', gold: '#d6a743', leather: '#f0ece0', stencil: '#7088b0', robe: '#d0562a', hakama: '#c4502a', crest: 'kuwagataTall' }),
    ],
  },
  // Tōsei gusoku: the later armour, a solid riveted cuirass of horizontal
  // steel lames, laced skirt and sleeves, and the menpo war mask. Better
  // than ō-yoroi against points and bullets, and heavier.
  samuraiTosei: {
    // The kote's tekkō over the back of each hand (HAND_COVERS).
    hands: 'tekko',
    // Trained: a warrior born, trained in arms from childhood (`skill`: OUTFITS' tiers).
    skill: 0.7,
    // Rides (mounted samurai of the Sengoku).
    horse: 'japanese',
    // Proof (`bulletRating`, its dō and kabuto: weapons.js bulletRatingAt) to 900 J: the teppō's ~13 g ball (~1 kJ at the
    // muzzle, Krenn, Kalaus and Hall 1995) has that ~8 m out (its flight, physics/ballistics.js), so the tameshi-dō, a dō
    // proved by a shot and sold with the dent as its mark (Bottomley and Hopson 1988), turns a ball from beyond a few
    // paces, and one fired closer, or a heavier ball (a 6-monme gun's 23 g, near twice the energy), goes through, its
    // share of it held as the plate's ~2 mm against the ball's energy (bulletProof). The kote, haidate and suneate
    // (`bullet.limb` 0.15: cloth, small splints and mail) were never proved and turn no ball.
    // Every man in it wears the sakayaki (body.js normaliseInputs): the crown shaved under the helmet, the queue folded on it.
    hairStyle: 'sakayaki',
    faction: 'japanese', bulletRating: 900, plated: true,
    label: 'Samurai — tōsei gusoku', family: 'samurai', movement: 'good', fists: 'bare',
    // Arrows glance off it.
    sidearm: 'wakizashi',
    headgear: ['crest', ...KABUTO_CRESTS],
    defaultHeadgear: 'crest',
    palette: [['black', 'black'], ['wine', 'wine'], ['navy', 'charcoal'], ['forest', 'black']],
    // Armour at 0.55 of its old weight (was 0.45): ~19 kg on a 77 kg man, against a tōsei gusoku's ~15–20 kg.
    extraMass: 0.25,
    // Blunt 0.7 (was 0.75): Japanese armour, lacquered lames and laced sleeves, takes a blow a little less than a European shell.
    // Pierce 0.9, solid lames (PIERCE_SCALE).
    // The limbs in kote, haidate and suneate (`kote`: were the dō's own figures): against a cut, not a blow or a point.
    protection: { blunt: 0.7, cut: 0.95, pierce: 0.9, bullet: { head: 0.4, torso: 0.55, limb: 0.15 }, regions: { limb: kote({ blunt: 0.7, cut: 0.95, pierce: 0.9 }) } },
    // Under its gaps, kusari only where it is part of the harness itself: the kote's mail sleeve over the bend of the elbow.
    // The pieces that would close the other gaps were extras, worn by few: the wakibiki under the arms, a mail-lined haidate
    // over the groin (most hung as an apron over the front of the thighs), the nodowa at the throat (Bottomley and Hopson,
    // Arms and Armour of the Samurai, 1988; Bryant, The Samurai, 1989); so the armpit, the groin and the throat are cloth
    // (was mail at all four, riveted mail's figures). And the kusari is butted (`mailMake`, BLADES.gaps.layers.butted):
    // a point opens it. The cuirass is solid lames, but the dō opens on its hinged side seam, and the skirt (kusazuri),
    // sode and the kabuto's neck guard are laced lames that part (`thrust` 0.5, was the default 0.4; `lacing` 0.1).
    gaps: { mail: ['elbow'], mailMake: 'butted', thrust: 0.5, lacing: 0.1 },
    // Courage 0.85 (was 0.4): a samurai seldom turned from the man who answered his challenge
    // (nanori), whoever he was, and to run was the shame the war tales punish (Heike monogatari; Kōyō gunkan; Friday,
    // Samurai, Warfare and the State, 2004): less afraid everywhere (ai.js: fear × 1 − courage; nerve + courage). The user's call, 2026-11-08.
    courage: 0.85,
    designs: [
      toseiDesign('Iron', '#3b3e44', '#1d2a4f', 'crescent', 'black', '#1c1d26'),
      // Russet iron under a shiinari bowl dressed in white yak hair, laced dark blue.
      { ...toseiDesign('Russet', '#6b4a32', '#1d2a4f', null, 'red', '#2a1f18'), head: { kind: 'kabuto', design: 'shiinari', color: '#6b4a32', mask: 'red', plume: '#e9e3d2', lace: '#1d2a4f', gold: '#d6a743' } },
      { ...toseiDesign('Black lacquer', '#17171a', '#b3161b', 'tall', 'black', '#141416'), head: { kind: 'kabuto', color: '#17171a', crest: 'crescent', mask: 'black', plume: '#e9e3d2', lace: '#b3161b', gold: '#d6a743' } },
      // A black menpō with a white horsehair moustache and chin tuft.
      { ...toseiDesign('Silver', '#9aa0a8', '#1d2a4f', 'sun', 'black', '#23202b'), head: { kind: 'kabuto', color: '#9aa0a8', crest: 'sun', mask: 'black', maskHair: '#e9e3d6', lace: '#1d2a4f', gold: '#d6a743' } },
      toseiDesign('Blued steel', '#2c3a4a', '#d6a743', 'antlers', 'red', '#16201a'),
      // Kojima's own (`special`: his alone, never dealt at random; the same
      // tōsei gusoku, the same protection): red lacquer laced black, the
      // kabuto dressed all round in grey yak hair (shaguma, as Edo-period
      // helmets were), and a black-lacquered menpō.
      { ...toseiDesign('Oni', '#8e1c16', '#141416', null, 'black', '#2a0c0e'), special: true, head: { kind: 'kabuto', color: '#8e1c16', mask: 'black', maskHair: '#8a857c', hair: '#7a766f', lace: '#141416', gold: '#c9a24a' } },
      // The kabuto in other constructions (sets of their own: outfitsets.js): the Nanban kabuto, a European cabasset's skull
      // raised in one piece, its narrow brim and rivets (the British Museum's, c. 1600); the zunari,
      // the plain head-shaped bowl of three plates, its brow embossed in a scowl (the Met's, 17th c.).
      toseiBowlDesign('Nanban kabuto: russet iron', 'nanban', '#5e3e2c', '#1d2a4f', null, '#1c1d26'),
      toseiBowlDesign('Zunari kabuto: russet iron', 'zunari', '#5a3a28', '#1d2a3a', 'crescent', '#23202b'),
      // The nanban dō gusoku (a set of its own): a European peascod breastplate, bought off the Portuguese ships or forged in
      // copy of one, lacquered russet and worn with the Japanese kote, kusazuri and suneate; under the Nanban kabuto dressed
      // in white yak hair, a black menpo (the Tokyo National Museum's and Kunōzan Tōshōgū's, c. 1600).
      { ...toseiBowlDesign('Nanban dō: russet iron', 'nanban', '#5b3b2a', '#1d2a4f', null, '#1c1d26', { mask: 'black', plume: '#e9e3d2' }), armor: { kind: 'nanbanDo', color: '#5b3b2a', lace: '#1d2a4f', mail: '#2a2a2e', gold: '#d6a743' } },
      // The night patrols of occupied Pyongyang, the last night before the Ming came (levelmode/presets.js demonOdachi): the
      // same tōsei gusoku, the same protection, all of it black. The dō and kabuto in black lacquer (DEMON_LACQUER), laced
      // black (kuro-ito odoshi) with blackened fittings for the gilt, the clothes under it black; on the bowl's sides a pair of
      // black-lacquered water buffalo horns (wakidate: KAWARI_CRESTS.buffalo in the fittings' colour), as on the black
      // momonari kabuto with great buffalo horns held as Kuroda Nagamasa's (Fukuoka City Museum), whose Third Division held
      // Hwanghae, the next province south, that winter; the menpō in the helmet's own lacquer (`mask: 'red'`, the bowl's
      // colour). `eyeGlow`: the red eyes of the owner's reference picture, drawn only when the switch asks
      // (helmstyle.js `eyes`, dark by default). Level Mode's own (`levelOnly`): no builder offers it and no deal gives it.
      { label: 'Black lacquer, buffalo horns', levelOnly: true, top: { kind: 'longsleeve', color: DEMON_LACQUER.cloth }, bottom: { kind: 'pants', color: DEMON_LACQUER.cloth }, armor: { kind: 'toseiDo', color: DEMON_LACQUER.lacquer, lace: DEMON_LACQUER.lace, gold: DEMON_LACQUER.fittings }, head: { kind: 'kabuto', color: DEMON_LACQUER.lacquer, crest: 'buffalo', mask: 'red', lace: DEMON_LACQUER.lace, gold: DEMON_LACQUER.fittings, eyeGlow: DEMON_LACQUER.eyes }, feet: { kind: 'kogake', color: DEMON_LACQUER.cloth } },
    ],
  },
  // Ashigaru: a foot soldier's plain lacquered okegawa-do, short skirt,
  // cloth sleeves, the jingasa hat; less protection, lighter, quicker.
  ashigaru: {
    // Munition iron, made by the thousand (ARMOUR_METALS).
    metal: 'poorIron',
    // Trained: a drilled foot soldier, a season's training (`skill`: OUTFITS' tiers).
    skill: 0.35,
    faction: 'japanese',
    label: 'Ashigaru', family: 'samurai', movement: 'good', fists: 'bare',
    sidearm: 'wakizashi',
    picked: [0, 1, 2],
    // Armour at 0.55 of its old weight (was 0.2): ~8 kg on a 70 kg man, against an okegawa-dō and jingasa's ~8–10 kg.
    extraMass: 0.11,
    // The okegawa-dō, a solid riveted shell of munition iron: the torso cut 0.86 (was 0.8, 0.7 before: an edge cannot cut through solid iron that a point cannot, so cut is not under pierce; under the ō-yoroi's 0.9, the lightest samurai kit) and pierce 0.85 (PIERCE_SCALE); its blunt kept at 0.5
    // (Japanese armour a little down, a solid dō a little up). The jingasa a lighter hat than a helmet: a little weaker
    // (was as the body). Cloth sleeves with light kote, shin guards: the limbs less than the trunk (were all as the body).
    protection: {
      blunt: 0.5, cut: 0.86, pierce: 0.85, bullet: { head: 0.2, torso: 0.25, limb: 0.05 },
      regions: {
        head: { blunt: 0.42, cut: 0.6, pierce: 0.42 },
        // Light kote and suneate, fewer splints than a samurai's (`kote`).
        limb: kote({ blunt: 0.2, cut: 0.45, pierce: 0.25 }),
      },
    },
    courage: 0.2,
    designs: [
      ashigaruDesign('Black', '#16161a', '#3a2a1c', '#d6a743', '#2a2a30'),
      ashigaruDesign('Vermilion', '#a8261c', '#1a1a1d', '#e8e2d2', '#2a2420'),
      ashigaruDesign('Brown', '#4a3020', '#1a1a1d', '#d6a743', '#3a3326'),
      ashigaruDesign('Indigo', '#1f2a4a', '#d8d0c0', '#e8e2d2', '#1f2430'),
      ashigaruDesign('Green', '#22382a', '#1a1a1d', '#d6a743', '#2a3026'),
    ],
  },
  // A gladiator armed as a Greek hoplite: little armour over a bare body.
  hoplomachus: {
    // Bronze helmet, manica plates and greaves (ARMOUR_METALS).
    metal: 'bronze',
    // Trained: a gladiator: a professional, trained daily in the ludus (`skill`: OUTFITS' tiers).
    skill: 0.7,
    faction: 'gladiators',
    label: 'Gladiator — hoplomachus', movement: 'good', fists: 'bare',
    palette: [[null, 'cream'], [null, 'undyed'], [null, 'wine'], [null, 'rust']],
    // Armour at 0.55 of its old weight (was 0.3): helmet, manica, greaves: ~15 kg on a 94 kg man (the helmet alone ~3–4 kg).
    extraMass: 0.165,
    // A quilted manica on the spear arm, quilted leggings and two high greaves; the chest bare.
    protection: { blunt: 0, cut: 0, pierce: 0, bullet: { head: 0.3, torso: 0, limb: 0.15 }, regions: { head: ARENA.helm, rUpperArm: ARENA.quilt, rForearm: ARENA.quilt, Thigh: ARENA.quilt, Shank: ARENA.greave } },
    courage: 0.25,
    family: 'gladiator',
    designs: GLADIATOR_LOOKS.map((look) => gladiatorDesign('hoplomachus', look, { kind: 'arenaHelm', style: 'hoplomachus', plume: look.plume, feather: '#f0ece4' }, { barefoot: true })),
  },
  // Murmillo: the big fish-crested helmet with its grille, a manica on the
  // sword arm, a short greave: the head well kept, the body bare.
  murmillo: {
    // Bronze helmet, manica plates and greaves (ARMOUR_METALS).
    metal: 'bronze',
    // Trained: a gladiator: a professional, trained daily in the ludus (`skill`: OUTFITS' tiers).
    skill: 0.7,
    faction: 'gladiators',
    label: 'Gladiator — murmillo', family: 'gladiator', movement: 'good', fists: 'bare',
    palette: [[null, 'cream'], [null, 'undyed'], [null, 'wine'], [null, 'rust']],
    // Armour at 0.55 of its old weight (was 0.32): helmet, manica, greave: ~18 kg on a 100 kg man (the helmet alone ~3–4 kg).
    extraMass: 0.176,
    // The great helmet, the manica on the sword arm, one greave on the forward (left) leg; the rest bare.
    protection: { blunt: 0, cut: 0, pierce: 0, bullet: { head: 0.35, torso: 0, limb: 0.1 }, regions: { head: ARENA.helm, rUpperArm: ARENA.manica, rForearm: ARENA.manica, lShank: ARENA.greave, lThigh: ARENA.quilt, rShank: ARENA.wrap } },
    courage: 0.25,
    designs: GLADIATOR_LOOKS.map((look) => gladiatorDesign('murmillo', look, { kind: 'arenaHelm', style: 'murmillo', plume: look.plume })),
  },
  // Secutor: the smooth egg helmet that nothing catches on, manica, high greave.
  secutor: {
    // Bronze helmet, manica plates and greaves (ARMOUR_METALS).
    metal: 'bronze',
    // Trained: a gladiator: a professional, trained daily in the ludus (`skill`: OUTFITS' tiers).
    skill: 0.7,
    faction: 'gladiators',
    label: 'Gladiator — secutor', family: 'gladiator', movement: 'good', fists: 'bare',
    palette: [[null, 'cream'], [null, 'undyed'], [null, 'wine'], [null, 'rust']],
    // Armour at 0.55 of its old weight (was 0.32): helmet, manica, greave: ~17 kg on a 96 kg man.
    extraMass: 0.176,
    // The smooth helmet, the manica, one greave higher up the forward leg; the rest bare.
    protection: { blunt: 0, cut: 0, pierce: 0, bullet: { head: 0.4, torso: 0, limb: 0.1 }, regions: { head: ARENA.smoothHelm, rUpperArm: ARENA.manica, rForearm: ARENA.manica, lShank: ARENA.greave, lThigh: ARENA.quilt, rShank: ARENA.wrap } },
    courage: 0.25,
    designs: GLADIATOR_LOOKS.map((look) => gladiatorDesign('secutor', look, { kind: 'arenaHelm', style: 'secutor' })),
  },
  // Retiarius: the net-fighter, almost naked: no helmet, the galerus on the
  // left shoulder and a manica on that arm. Fast, and easily hurt.
  retiarius: {
    // Bronze helmet, manica plates and greaves (ARMOUR_METALS).
    metal: 'bronze',
    // Trained: a gladiator: a professional, trained daily in the ludus (`skill`: OUTFITS' tiers).
    skill: 0.7,
    faction: 'gladiators',
    label: 'Gladiator — retiarius', family: 'gladiator', movement: 'excellent', fists: 'bare',
    palette: [[null, 'cream'], [null, 'undyed'], [null, 'wine'], [null, 'rust']],
    // Armour at 0.55 of its old weight (was 0.08): galerus and manica: ~4 kg on an 84 kg man.
    extraMass: 0.044,
    // No helmet: the galerus standing up from the left shoulder, a manica on that arm, wrapped shins; nothing else.
    protection: { blunt: 0, cut: 0, pierce: 0, bullet: { head: 0, torso: 0, limb: 0.05 }, regions: { lUpperArm: ARENA.galerus, lForearm: ARENA.manica, Shank: ARENA.wrap } },
    courage: 0.15,
    designs: GLADIATOR_LOOKS.map((look) => gladiatorDesign('retiarius', look, null, { barefoot: true })),
  },
  // Thraex: the griffin-crested brimmed helmet, quilted wraps and high
  // greaves on both legs, manica: the legs best kept of any.
  thraex: {
    // Bronze helmet, manica plates and greaves (ARMOUR_METALS).
    metal: 'bronze',
    // Trained: a gladiator: a professional, trained daily in the ludus (`skill`: OUTFITS' tiers).
    skill: 0.7,
    faction: 'gladiators',
    label: 'Gladiator — thraex', family: 'gladiator', movement: 'good', fists: 'bare',
    palette: [[null, 'cream'], [null, 'undyed'], [null, 'wine'], [null, 'rust']],
    // Armour at 0.55 of its old weight (was 0.3): helmet, manica, two high greaves: ~15 kg on a 90 kg man.
    extraMass: 0.165,
    // The griffin helmet, the manica, quilted thighs under two high greaves; the chest bare.
    protection: { blunt: 0, cut: 0, pierce: 0, bullet: { head: 0.3, torso: 0, limb: 0.2 }, regions: { head: ARENA.helm, rUpperArm: ARENA.manica, rForearm: ARENA.manica, Thigh: ARENA.highGreave, Shank: ARENA.greave } },
    courage: 0.25,
    designs: GLADIATOR_LOOKS.map((look) => gladiatorDesign('thraex', look, { kind: 'arenaHelm', style: 'thraex', plume: look.plume, feather: look.plume }, { barefoot: true })),
  },
  // Maximus: a cuirass of dark leather, layered and strapped, buckled at
  // the shoulders and across the chest; a leather guard on the left
  // shoulder; three straps for a belt over studded hanging strips
  // (pteruges); a blue-grey tunic to the thigh; leather bracers. Leather
  // turns a cut, less a point, and a blow hardly at all; the head bare.
  maximus: {
    // Trained: a general made gladiator (`skill`: OUTFITS' tiers).
    skill: 0.85,
    faction: 'gladiators',
    label: 'Gladiator — the general', movement: 'good', fists: 'bare',
    // Armour at 0.55 of its old weight (was 0.12): leather cuirass and bracers: ~6 kg on a 90 kg man.
    extraMass: 0.066,
    protection: { blunt: 0.3, cut: 0.6, pierce: 0.42, bullet: { head: 0, torso: 0.1, limb: 0 }, regions: { head: ARENA.bare, limb: ARENA.bare, lUpperArm: { blunt: 0.35, cut: 0.65, pierce: 0.45 }, Forearm: { blunt: 0.25, cut: 0.5, pierce: 0.3 }, Thigh: { blunt: 0.1, cut: 0.25, pierce: 0.1 } } },
    courage: 0.45,
    designs: [
      { label: 'Leather and blue-grey', special: true, top: { kind: 'tunic', color: '#6c7a87' }, bottom: { kind: 'loincloth', color: '#8e9aa6' }, armor: { kind: 'maximus', color: '#2b2420', lace: '#3d3127', gold: '#b98a3e' }, feet: { kind: 'sandal', color: '#2e2016' } },
    ],
  },
  // Commodus as Hercules Romanus, as his bust on the Capitoline shows him:
  // the lion's scalp over his head, its upper jaw on his brow, the pelt down
  // his back and its forelegs knotted on his chest; a white loincloth edged
  // in gold, gilt sandals. The pelt turns a little; the rest is bare.
  commodus: {
    // Trained: an emperor who trained with the gladiators (`skill`: OUTFITS' tiers).
    skill: 0.6,
    faction: 'gladiators',
    label: 'Commodus — as Hercules', movement: 'good', fists: 'bare',
    // Armour at 0.55 of its old weight (was 0.06): the lion pelt: ~3 kg on an 84 kg man.
    extraMass: 0.033,
    protection: { blunt: 0.08, cut: 0.15, pierce: 0.08, bullet: { head: 0, torso: 0, limb: 0 }, regions: { head: { blunt: 0.2, cut: 0.4, pierce: 0.25 }, limb: ARENA.bare } },
    courage: 0.5,
    designs: [
      { label: 'Lion skin and club', special: true, bottom: { kind: 'loincloth', color: '#efe9dc', trim: '#c9a24a' }, armor: { kind: 'commodus', color: '#b8894a', lace: '#6e4a24', gold: '#c9a24a' }, head: { kind: 'lionHead', color: '#b8894a', mane: '#6e4a24' }, feet: { kind: 'sandal', color: '#8a6a32' } },
    ],
  },
  // A lorarius: one of the arena's attendants who drove reluctant fighters
  // on with the lash; a plain belted tunic, sandals, no armour.
  lorarius: {
    // Trained: an arena hand, not a fighter (`skill`: OUTFITS' tiers).
    skill: 0.35,
    faction: 'gladiators',
    label: 'Lorarius — the arena\'s whip-man', movement: 'good', fists: 'bare',
    sidearm: 'dagger',
    protection: { blunt: 0.02, cut: 0.04, pierce: 0, bullet: { head: 0, torso: 0, limb: 0 } },
    courage: 0.2,
    designs: [
      { label: 'Undyed tunic', special: true, top: { kind: 'tunic', color: '#b9a57e' }, bottom: { kind: 'loincloth', color: '#a8936c' }, feet: { kind: 'sandal', color: '#3a2416' } },
    ],
  },
  // The scissor: a coat of bronze scales to the hips, the smooth helmet, the
  // left arm cased in the steel tube of the scissores, a manica on the sword
  // arm, greaves on both shins; the thighs bare.
  scissor: {
    // Trained: a gladiator: a professional, trained daily in the ludus (`skill`: OUTFITS' tiers).
    skill: 0.7,
    faction: 'gladiators',
    label: 'Gladiator — scissor', family: 'gladiator', movement: 'good', fists: 'bare',
    palette: [[null, 'cream'], [null, 'undyed'], [null, 'wine'], [null, 'rust']],
    // Armour at 0.55 of its old weight (was 0.38): scale shirt, helmet, tube, manica, greaves: ~21 kg on a 99 kg man.
    extraMass: 0.21,
    protection: { ...ARENA.scale, bullet: { head: 0.4, torso: 0.3, limb: 0.1 }, regions: { head: ARENA.smoothHelm, limb: ARENA.bare, rUpperArm: ARENA.manica, rForearm: ARENA.manica, lForearm: ARENA.tube, lUpperArm: ARENA.manica, Shank: ARENA.greave } },
    courage: 0.3,
    designs: GLADIATOR_LOOKS.map((look) => gladiatorDesign('scissor', look, { kind: 'arenaHelm', style: 'scissor' })),
  },
  // The line infantryman of the Napoleonic wars and after (Britain's to the 1840s, the Opium War's): a wool coat cut high in
  // front with tails behind, the regiment's facings at the collar, two pipeclayed crossbelts, a felt shako; no armour at all.
  // A drilled soldier (`skill` a little above a regular's, 0.45: the drill was the musket's, the bayonet exercise a few weeks of it) and a
  // steady one (`courage` 0.45: the line stood under fire in close order, the square held against horse).
  lineInfantry: {
    skill: 0.45,
    faction: 'napoleonic',
    label: 'Line infantry', movement: 'good', fists: 'bare',
    // Coat, crossbelts, cartridge box, shako: ~4 kg on a 68 kg man (his pack left in the rear for the fight).
    extraMass: 0.06,
    // Wool broadcloth: a little of a blow spread, an edge slowed; the shako's felt over the crown, little more.
    protection: { blunt: 0.12, cut: 0.15, pierce: 0.06, regions: { head: { blunt: 0.2, cut: 0.25, pierce: 0.08 } } },
    courage: 0.45,
    designs: [
      lineDesign('British line, buff facings', '#a8201e', '#d8c08a', '#4a4a50', '#e8e4da'),
      lineDesign('British line, blue facings', '#a8201e', '#1f2f6a', '#4a4a50', '#e8e4da'),
      lineDesign('French line, 1812', '#1f2f6a', '#a8201e', '#e8e4da', '#a8161a'),
      lineDesign('Prussian musketeer', '#1c2440', '#a8201e', '#3a3a40', '#e8e4da'),
      lineDesign('Russian line', '#1f3a2a', '#a8201e', '#e8e4da', '#1c1c20'),
      // The Madras Native Infantry (the 37th at Canton, 1841): the red coat with its facings, white trousers, the sepoy's black cap.
      lineDesign('Madras native infantry', '#a8201e', '#e8d48a', '#e8e4da', '#141414'),
    ],
  },
  // The Imperial Japanese Army of 1877 (the Satsuma Rebellion): conscripts under the law of 1873, in the French-cut tunic
  // and trousers of dark blue wool (or the summer's white linen) with the kepi, a waist belt and its cartridge boxes; the
  // Snider-Enfield breech-loader and its bayonet (weapons.js SNIDER: the flintlock's style, this kit's make of the gun).
  // Drilled a year or two to the line by French and then German instructors, not a lifetime (`skill` 0.4); peasants'
  // sons set against the sword of the class that had ruled them, and afraid of it (the police swordsmen, the Battōtai, were
  // raised in 1877 because the line would not close with Satsuma's blades; `courage` 0.4).
  imperialArmy: {
    skill: 0.4,
    faction: 'japanese',
    label: 'Imperial Japanese Army', movement: 'good', fists: 'bare',
    // Tunic, belt and cartridge boxes, the kepi: ~3 kg on a 60 kg man (the pack left in the rear for the fight).
    extraMass: 0.05,
    // Wool (or linen) only: as the line's coat.
    protection: { blunt: 0.1, cut: 0.12, pierce: 0.05, regions: { head: { blunt: 0.12, cut: 0.15, pierce: 0.05 } } },
    courage: 0.4,
    designs: [
      { label: 'Dark blue, 1877', top: { kind: 'longsleeve', color: '#1b1e2c' }, bottom: { kind: 'pants', color: '#1b1e2c', fallFront: true }, head: { kind: 'policeCap', color: '#1b1e2c', gold: '#c9a24a' }, feet: { kind: 'dressShoe', color: '#141414' } },
      { label: 'Summer whites, 1877', top: { kind: 'longsleeve', color: '#e4e0d4' }, bottom: { kind: 'pants', color: '#e4e0d4', fallFront: true }, head: { kind: 'policeCap', color: '#1b1e2c', gold: '#c9a24a' }, feet: { kind: 'dressShoe', color: '#141414' } },
    ],
  },
  // The cuirassier (the French heavy horse of 1804-1815, the Russian and the Saxon after them): a cuirass of breast and back
  // to the waist, a steel helmet with a crest and mane, a wool coat, breeches and the great boots; the straight heavy sword.
  // Big men on big horses (the French took recruits of 1.76 m and over), picked and drilled for the charge (`skill` 0.55).
  cuirassier: {
    skill: 0.55,
    // Rides (the heavy horse's big remounts: Norman and German horses of ~1.6 m).
    horse: 'warhorse',
    faction: 'napoleonic', plated: true,
    label: 'Cuirassier', movement: 'good', fists: 'bare',
    // The cuirass's breast is rounded: a blow or a ball not square on it glances.
    breastplate: 0.85,
    // Proof (`bulletRating`, the breast and the helmet: weapons.js bulletRatingAt) to ~1 kJ: the an XI breast was proved
    // against a musket ball at long range (its front ~3 mm of iron, the back ~2 mm), and one fired close went through
    // (the carabinier's cuirass of Waterloo in the Musée de l'Armée, holed by a cannonball, and the many holed by balls).
    bulletRating: 1000,
    // Cuirass ~7 kg, helmet ~1.5 kg, the boots ~2.5 kg: ~11 kg on an 80 kg man.
    extraMass: 0.14,
    protection: {
      blunt: 0.55, cut: 1, pierce: 0.95, bullet: { head: 0.4, torso: 0.6, limb: 0 },
      regions: {
        head: { blunt: 0.5, cut: 0.9, pierce: 0.8 },
        torso: { blunt: 0.55, cut: 1, pierce: 0.95, deflects: true },
        // (The coat's sleeves; the breeches and the boots' thick leather: worn, not armour pieces in the table.)
        UpperArm: { blunt: 0.12, cut: 0.15, pierce: 0.06, worn: true },
        Forearm: { blunt: 0.12, cut: 0.15, pierce: 0.06, worn: true },
        Thigh: { blunt: 0.12, cut: 0.2, pierce: 0.08, worn: true },
        Shank: { blunt: 0.2, cut: 0.4, pierce: 0.2, worn: true },
      },
    },
    courage: 0.5,
    designs: [
      cuirassierDesign('French cuirassier, 1812', '#1f2f6a', '#c8ccd2', '#c8ccd2', '#0e0c0b'),
      cuirassierDesign('French carabinier, 1812', '#e8e4da', '#c9a24a', '#c9a24a', '#a8161a'),
      cuirassierDesign('Russian cuirassier, 1812', '#e8e4da', '#26262a', '#26262a', '#0e0c0b'),
    ],
  },
  // A Cantonese villager of 1841 (Sanyuanli): the farmer's hemp jacket and trousers, undyed or indigo, a cloth round the
  // head, bare feet for the paddies; what he fights with is what he farms with, or a blade from the village's hall. No
  // drill (`skill` 0.15); but his own fields, his family's graves, his village behind him (`courage` 0.6).
  cantonVillager: {
    skill: 0.15,
    faction: 'manchu',
    label: 'Cantonese villager', movement: 'excellent', fists: 'bare',
    protection: { blunt: 0.04, cut: 0.04, pierce: 0, bullet: { head: 0, torso: 0, limb: 0 } },
    courage: 0.6,
    designs: [
      { label: 'Undyed hemp', top: { kind: 'flannel', color: '#b8ad94' }, bottom: { kind: 'pants', color: '#4a4034' }, head: { kind: 'clothWrap', color: '#3a3326' }, feet: { kind: 'bare' } },
      { label: 'Indigo hemp', top: { kind: 'flannel', color: '#3e4a5c' }, bottom: { kind: 'pants', color: '#2f2c28' }, feet: { kind: 'bare' } },
      { label: 'Brown jacket', top: { kind: 'tunic', color: '#5e5648' }, bottom: { kind: 'pants', color: '#3a3326' }, head: { kind: 'clothWrap', color: '#ece6d6' }, feet: { kind: 'bare' } },
      { label: 'Stripped to the waist', bottom: { kind: 'pants', color: '#4a4034' }, head: { kind: 'clothWrap', color: '#3a3326' }, feet: { kind: 'bare' } },
    ],
  },
  // The Green Standard (绿营): the Qing's standing army of Han Chinese, garrisons over every province, the most of the men who
  // fought the British in 1840-42: a cotton jacket over the robe, the corps' character on a white disc on its breast, the
  // summer hat; the matchlock (鸟枪) and the waist sabre. Ill-paid and seldom drilled by the 1830s (`skill` 0.3, `courage`
  // 0.25: the British accounts of Chuenpi and Amoy, the Qing memorials).
  greenStandard: {
    skill: 0.3,
    faction: 'manchu',
    label: 'Green Standard', movement: 'good', fists: 'bare',
    sidearm: 'dao',
    // The jacket and the hat: ~2 kg on a 60 kg man.
    extraMass: 0.033,
    protection: { blunt: 0.1, cut: 0.12, pierce: 0.05 },
    courage: 0.25,
    designs: [
      greenStandardDesign('Blue jacket, red border', '#22356a', '#9a1f1a'),
      greenStandardDesign('Red jacket, black border', '#9a1f1a', '#1c1c20'),
      greenStandardDesign('Yellow jacket, red border', '#b8922e', '#9a1f1a'),
      greenStandardDesign('Black jacket, red border', '#1c1c20', '#9a1f1a'),
      // Feng Zicai's Guangxi braves (萃军, 1885): its own set (outfitsets.js), fed, paid and drilled by their general.
      greenStandardDesign('Guangxi brave', '#2a2a2e', '#c9a23a'),
    ],
  },
  // The hunter of the Upper Palaeolithic (Europe, ~30,000-15,000 years ago): tailored hides and furs, the spear-thrower and
  // its darts, the stone-tipped spear. A hunter's lifelong skill with the spear but no drill for war (`skill` 0.45); he has
  // closed with mammoth, bison and bear (`courage` 0.5).
  hides: {
    skill: 0.45,
    faction: 'primates',
    label: 'Hunter — hides', movement: 'excellent', fists: 'bare',
    // Tunic, leggings and moccasins of hide: ~3 kg on a 70 kg man.
    extraMass: 0.045,
    // Hide is tougher than wool against an edge: a little of a cut stopped, little of a blow or a point.
    protection: { blunt: 0.1, cut: 0.2, pierce: 0.08 },
    courage: 0.5,
    designs: [
      hidesDesign('Deer hide', '#8a6a48', '#4a3a2a'),
      hidesDesign('Reindeer hide', '#a08a6a', '#e0d8c8'),
      hidesDesign('Dark hide', '#5a4030', '#2a2420'),
    ],
  },
  // Ming garrison: a hemp vest and a cloth head wrap, no armour (the weisuo
  // levy of the 16th century, unpaid and ill-kept); quick on his feet.
  mingGarrison: {
    skill: 0.3,
    faction: 'chinese',
    label: 'Ming — garrison', family: 'chinese', movement: 'good', fists: 'bare',
    // No sidearm: a garrison man who loses his weapon fights with his hands.
    // Armour at 0.55 of its old weight (was 0.06): a hemp vest: ~2 kg on a 63 kg man.
    extraMass: 0.033,
    protection: { blunt: 0.1, cut: 0.1, pierce: 0.05 },
    courage: 0,
    designs: [
      mingGarrisonDesign('Hemp vest, rose sash', '#7a6450', '#b77f86', '#6b5240'),
      mingGarrisonDesign('Dark hemp, red sash', '#5e4a3a', '#9a3a34', '#7a6046'),
      mingGarrisonDesign('Pale hemp, rose sash', '#8f7a62', '#c08a8e', '#5a4636'),
      mingGarrisonDesign('Hemp vest, faded blue sash', '#73604d', '#5d6f86', '#6b5240'),
      mingGarrisonDesign('Brown vest, ochre sash', '#6a4f3a', '#b08a4a', '#8a7052'),
    ],
  },
  // Ming brigandine: plates riveted inside a long coat, steel bracers, an
  // iron helmet with a wide brim; a regular army's kit, better than a
  // levy's, never full cover.
  mingBrigandine: {
    skill: 0.4,
    faction: 'chinese',
    label: 'Ming — brigandine', family: 'chinese', movement: 'good', fists: 'bare',
    sidearm: 'dao',
    spare: 'dagger',
    // ~10 kg on an 81 kg man: the vest without the shoulder guards and bracers (a brigandine's 8–15 kg).
    extraMass: 0.125,
    // Cut 0.8 and blunt 0.63 (were 0.7 and 0.6; under the elite's 0.65): plates riveted inside a padded coat turn an edge and spread a blow; pierce
    // 0.9, a brigandine's (PIERCE_SCALE; was 0.47, lowered for the arms it leaves bare, which are their own region). Over the trunk and the skirt; the vest has no sleeves, so the arms have only the quilted
    // cotton of the coat under it (a padded jack's sleeve: some of a blow spread, an edge slowed, a point little). The lamellar and the scale
    // (outfitsets.js) keep their arm guards and their arms' protection.
    // The vest's plates as the coat of plates' but thinner padded (PLATE_VEST; was 0.63 / 0.8 / 0.85, the user's call, 2026-11-10:
    // a good guard over the trunk, only the arms bare).
    protection: {
      ...PLATE_VEST, bullet: { head: 0.3, torso: 0.5, limb: 0 },
      // (The quilted coat's sleeves under the sleeveless vest: worn, drawn as the coat, not an armour piece.)
      regions: { UpperArm: { blunt: 0.25, cut: 0.3, pierce: 0.15, worn: true }, Forearm: { blunt: 0.25, cut: 0.3, pierce: 0.15, worn: true } },
    },
    // The long coat's openings (BRIGANDINE_MAKES.ming): the armholes, the seams between its plates; its skirt closes the groin.
    gaps: BRIGANDINE_MAKES.ming.gaps,
    courage: 0.2,
    designs: [
      mingBrigandineDesign('Red', '#9a1f1a', '#8f949b', {}, { design: 'yongBell', finish: 'red' }),
      mingBrigandineDesign('Blue', '#22356a', '#8f949b', {}, { design: 'rivetedTube', finish: 'steel' }),
      mingBrigandineDesign('Black', '#1c1c20', '#6f747c', {}, { design: 'cloudBell', finish: 'dark' }),
      // The lamellar and the scale: units of their own, with arm guards (outfitsets.js), never dealt at random to a
      // brigandine man (`chosen`): Koxinga's army at Zeelandia brings its lamellar men (scenarios.js ZEELANDIA).
      mingBrigandineDesign('Iron lamellar, red lacing', '#2a2622', '#8f949b', { kind: 'mingLamellar', lace: '#9a1f1a' }, { design: 'plainPoint', finish: 'steel' }, { chosen: true }),
      mingBrigandineDesign('Black lamellar, blue lacing', '#1c1c20', '#3a3c42', { kind: 'mingLamellar', lace: '#22356a', cord: '#22356a' }, { design: 'plainPoint', finish: 'steel' }, { chosen: true }),
      mingBrigandineDesign('Iron scale, red coat', '#9a1f1a', '#8f949b', { kind: 'mingScaleCoat', lace: '#3a1410' }, { design: 'yongBell', finish: 'steel' }, { chosen: true }),
    ],
  },
  // Ming elite infantry: Qi Jiguang's Zhejiang men (the Taizhou campaign, 1561; Korea, 1593), raised from the Yiwu miners
  // and farmers and drilled as squads for years. The long studded brigandine to below the knee with sleeves of the same
  // studded cloth to the wrist, a solid steel tube over the front forearm, the bright riveted kettle hat over a cloth hood
  // (the user's reference photograph, 2026-11-10).
  mingEliteInfantry: {
    // Drilled daily, squad by squad, for years, under the Jixiao xinshu's law (its drill: the squad's men practised their
    // weapons and the array until they moved as one, and were examined on them): an elite's training (the tiers above:
    // 0.6-0.8), below its foot (0.54, was 0.56, 0.6 and 0.65 before; lowered a little each time, 2026-11-12 to 2026-11-16): picked
    // farmers and miners made soldiers, not men trained to arms from boyhood. Still over the general's household men
    // (mingElite 0.5): the squad's drill was the better.
    skill: 0.6,
    faction: 'chinese',
    label: 'Ming — elite infantry', family: 'chinese', movement: 'good', fists: 'bare',
    // His sidearm the Qi family's long sabre (WEAPONS changdao): what the gunners draw when the raiders are on them.
    sidearm: 'changdao',
    spare: 'dagger',
    // ~13 kg on an 81 kg man: the regular's vest (0.125, ~10 kg), its plates carried on down the sleeves (~2.5 kg: the
    // arm's share of a coat's plates) and the steel tube over the front forearm (~0.6 kg, half a pair of MING_ARM_GUARD's ~1.5 kg, less its lames).
    extraMass: 0.16,
    // The coat's plates the regular's (PLATE_VEST: the same issued plates, one deep, not the retainer's lapped PLATE_COAT),
    // over the trunk, the skirt and both arms, its sleeves of the same studded cloth over plates. On the front (left)
    // forearm, the one held out before him (the gun's fore-end, the brush, the shield), a solid steel tube (MING_ARM_GUARD;
    // physics.js protectionAt: `lForearm` before the sideless `Forearm`). The riveted kettle hat as the regular's riveted
    // helmet (OUTFIT_SETS mingBrigandine `tube`). The ball as the regular's (the user's call): the sleeves' plates as thin
    // as the vest's.
    protection: {
      ...PLATE_VEST, bullet: { head: 0.3, torso: 0.5, limb: 0 },
      regions: { head: { blunt: 0.58, cut: 0.87, pierce: 0.78, deflects: true }, lForearm: MING_ARM_GUARD },
    },
    helmet: { mass: 1.6, padding: 0.35, curve: 0.75 },
    // Plates in cloth: a point catches in the cloth and the rivet heads and bites (BLADES.bite), as on the retainer's coat;
    // the steel tube (its region) and the helmet turn it.
    deflects: false,
    // The long coat's openings (BRIGANDINE_MAKES.ming): the armholes, the seams between its plates; its skirt closes the groin.
    // A little wider than the retainer's coat (thrust 0.47, swing 0.12, lacing 0.14, against 0.44 / 0.11 / 0.13): a soldier's coat
    // issued by the army, its sleeves of studded cloth and its plates fewer than a general's household man's, worn loose for
    // the squad's drill (the user's call, 2026-11-11: "slightly").
    gaps: { ...BRIGANDINE_MAKES.ming.gaps, thrust: 0.47, swing: 0.12, lacing: 0.14 },
    // Higher than the general's retainer's (mingElite 0.35) and every Chinese kit's: Qi's law (a squad that let its leader
    // fall, or ran, was put to death: Jixiao xinshu, the 'law of joint responsibility', 连坐法), the squad fighting as one
    // and his army's nine victories in a month in Taizhou, 1561. Steady, very disciplined, slow to scare.
    courage: 0.6,
    designs: [
      // The photograph's olive cloth, dark binding.
      mingEliteInfantryDesign('Olive', '#8a7d55', '#2b2a22'),
      mingEliteInfantryDesign('Red', '#9a1f1a'),
      mingEliteInfantryDesign('Blue', '#22356a'),
      // Qi's squads at Taizhou (scenarios.js QI): the dark coat bound in red, the colour the squads wore in the iron lamellar
      // laced red before (OUTFITS mingBrigandine's), one colour to the army.
      mingEliteInfantryDesign('Dark, red binding', '#2e2a24', '#9a1f1a'),
    ],
  },
  // Ming elite: the long brigandine coat to the knee reinforced with plates,
  // a mirror plate on the chest, a throat collar, segmented arm guards, a
  // steel bowl helmet with a padded coif — or a steel neck guard and a steel
  // face mask. Covered from head to knee: a blade glances off it as off a
  // knight's plate, and so do arrows.
  // Koxinga's iron men (鐵人, Zheng Chenggong's 1650s-60s; the Taiwan waiwen and the Dutch accounts of Zeelandia, 1661-62:
  // men "in iron from head to foot, only the eyes showing"): his own shock troops, picked for strength (a man had to lift a
  // stone lion of ~300 jin to be taken), in a Sino-Japanese harness made for them. The Zheng house was half Japanese (he was
  // born at Hirado) and kept Japanese armourers and men: the full iron face (sōmen), the kote, haidate and suneate on the
  // legs (and the Ming elite's steel guards on the arms), lacquer against the sea air; over that a coat of broad iron scales heavier than a tōsei dō, against the Manchu
  // bows and the Dutch muskets. They fought shoulder to shoulder at the front, the long zhanmadao or the dao behind a big
  // rattan shield, to walk through arrows and volleys and cut down horse (Taiwan waiji, 臺灣外記: 戴鐵面，被鐵甲，執斬馬刀).
  // The cost: ~23 kg of iron and a closed face in a Fujian or Taiwan summer (physics/heat.js, the place's climate), and slow
  // feet (`movement`). Only Koxinga's army fields them (no `family`: never dealt at random).
  ironMan: {
    // Trained and drilled as a body; picked men, not a caste.
    skill: 0.65,
    faction: 'chinese', bulletRating: 1000, plated: true,
    label: 'Iron man — Koxinga\'s scale and iron face', movement: 'limited', fists: 'bare',
    sidearm: 'dao',
    spare: 'dagger',
    // Bare iron scales and plates: a point skids off them (as off the Ming elite's helmet and the tōsei's plates).
    deflects: true,
    // ~23 kg of iron on a 73 kg man: over the tōsei gusoku's ~18 kg (0.25) and the Ming elite's ~20 (0.27): the scales lapped
    // two deep and thicker against the Manchu bows' heavy heads, the iron face, the Japanese limb pieces.
    extraMass: 0.32,
    // The coat proof against a ball as the Ming elite's and better (thicker iron, two scales deep: `bulletRating` 1000, the
    // trunk's share 0.6); the face behind its iron (the head's figures: the sōmen as the steppe's iron faces); the arms in the
    // Ming elite's steel arm guards (MING_ARM_GUARD), the legs in the haidate's and suneate's plates, as the tōsei's (kote).
    // The thighs as the coat (`Thigh`): the scale skirt is over them, plates under it, a Chinese harness, not the haidate's
    // figures alone (the user's call, 2026-11-23: they were the kote's, pierce 0.54, under the banner man's cloth skirt).
    protection: { blunt: 0.72, cut: 0.96, pierce: 0.91, bullet: { head: 0.5, torso: 0.6, limb: 0.2 }, regions: { head: { blunt: 0.68, cut: 0.97, pierce: 0.82, deflects: true }, limb: kote({ blunt: 0.7, cut: 0.95, pierce: 0.9 }), Thigh: { blunt: 0.72, cut: 0.96, pierce: 0.91, deflects: true }, UpperArm: MING_ARM_GUARD, Forearm: MING_ARM_GUARD } },
    // Its gaps as the tōsei's (the harness the limb pieces are), the scales' coat closed but at the armholes.
    gaps: { mail: ['elbow'], mailMake: 'butted', thrust: 0.5, lacing: 0.1 },
    courage: 0.7,
    designs: [
      ironManDesign('Bright iron scale', '#a7adb6', '#1c1c20', '#1a1c24'),
      ironManDesign('Dark iron, red cord', '#5a5d64', '#5a1a14', '#8a1418'),
      ironManDesign('Black-lacquered iron', '#25262a', '#2a2a30', '#b3161b'),
    ],
  },
  mingElite: {
    // Rides (Ming elite cavalry: the generals' household men on the pick of the border army's bought horses, horses.js mingBorder),
    // armoured in front only (horses.js BARDING.mingFront: the face plate, the collar, the chest apron; the flanks bare).
    horse: 'mingBorder', barding: 'mingFront',
    // Trained: a general's household men (jiading), picked and kept by him, the best the Ming fielded, but drilled to a
    // regular's level more than an elite's: the Ming army of the 1610s was a byword for neglected drill (`skill`; 0.5, was 0.55).
    skill: 0.55,
    faction: 'chinese', bulletRating: 900, plated: true,
    label: 'Ming — elite brigandine', family: 'chinese', movement: 'good', fists: 'bare',
    // The officer's helmet bright or black-lacquered, plain, with the lion face and wings, or gilt with guardians.
    finishes: MING_FINISHES,
    sidearm: 'dao',
    spare: 'dagger',
    // Its plates riveted inside a cloth face: a point catches in the cloth and the rivet heads and bites, not skids as off a
    // bare polished plate (BLADES.bite); only the steel helmet turns it (`regions` head). The user's call, 2026-11-09.
    deflects: false,
    // Long reinforced brigandine, arm guards, helmet: ~20 kg on a 73 kg man (real ~15–20 kg; the Wubei yaolue's ideal full
    // iron armour 30 jin, ~18 kg, as quoted in the Great Ming Military, 2015): its plates heavier than a Japanese armour's
    // (was 0.25, ~18 kg, the tōsei gusoku's own share), ~1.5 kg more iron in the coat.
    extraMass: 0.27,
    // The coat's plates thicker than the Japanese armour's lames and lapped (each plate over its neighbour by at least half a
    // cun, the Wubei yaolue: much of the coat two plates deep): the Japanese in Korea saw armour of polished plain iron
    // (素白精铁, 《天野源右卫门觉书》, as quoted secondhand), a sword turned off a Ming soldier's armour three times (《户川记》),
    // armour of steel reaching the feet on horseback (Frois). So proof against a ball at least as the bullet-tested tōsei dō
    // is (`bulletRating` 900, was 650; the trunk's share 0.55, was 0.5, as the tōsei's), and a blow spread at least as its
    // solid lames spread it (blunt 0.7, was 0.65). Pierce 0.87, over a soldier's brigandine's 0.85 (PIERCE_SCALE) for the coat two plates deep; its seams are its lacing (`gaps`). The arms in the steel arm guards (MING_ARM_GUARD).
    // The coat as the banners' (PLATE_COAT); the arms in the steel arm guards.
    protection: { ...PLATE_COAT, bullet: { head: 0.4, torso: 0.55, limb: 0.2 }, regions: { head: { deflects: true }, UpperArm: MING_ARM_GUARD, Forearm: MING_ARM_GUARD } },
    // The long coat's openings (BRIGANDINE_MAKES.ming): the armholes, the seams between its plates; its skirt closes the groin.
    // (No mail under its gaps: a Ming elite's voiders are not documented as the European ones are; the coat's padding.)
    gaps: BRIGANDINE_MAKES.ming.gaps,
    courage: 0.35,
    designs: [
      mingEliteDesign('Crimson', '#8a1418', '#1f2a4a', '#a7adb6'),
      mingEliteDesign('Imperial blue', '#1f2f6a', '#e8e0cc', '#a7adb6'),
      mingEliteDesign('Black and gold', '#18181c', '#5a1a14', '#8f949b', { aventail: 'mail' }),
      mingEliteDesign('Gilt scale', '#5a1a14', '#7a1418', '#b8a066', {}, { kind: 'mingScale', lace: '#3a2016' }),
      mingEliteDesign('Steel scale', '#1c1c20', '#e8e0cc', '#a7adb6', {}, { kind: 'mingScale', lace: '#1a1c24' }),
      // Qi Jiguang's and his household guards' (Qi Jiguang's level): the elite's protection drawn as
      // iron lamellar laced in crimson over the crimson coat. A level's, not dealt at random.
      { ...mingEliteDesign('Iron lamellar, crimson lacing', '#8a1418', '#8a1418', '#8f949b', {}, { kind: 'mingEliteLamellar', lace: '#8a1418' }), levelOnly: true },
    ],
  },
  // The Eight Banners of the Later Jin (Nurhaci's, the Jurchen state of 1616 that took the name Qing in 1636): the
  // four plain banners of 1601 and the four bordered of 1615, yellow, white, red and blue, every company (niru) of
  // them in its banner's colour. Their armour (mianjia, cloth armour) is the Ming brigandine's make, iron plates
  // riveted inside a long studded coat with its apron and shoulder guards, under a black helmet with its studded
  // hood; but heavier made than the Ming regular's issue, its plates thicker and closer, often worn two coats deep
  // in the front ranks, and known for it: guarded about as the Ming elite's coat is. And the men in it
  // (peoples.js PEOPLES jurchen): hunters fed on meat, drilled in their companies from boyhood, and steady
  // (`courage`, above the Ming regular's and as high as their elite's), the front ranks at Sarhu in two coats.
  bannerArmour: {
    // Trained: a banner man was a soldier for life, his company's hunts its drill (`skill`: OUTFITS' tiers, the
    // Ming regular's 0.35 and their elite's 0.5): a regular's, hardened by the hunt more than drilled to a weapon.
    skill: 0.5,
    faction: 'manchu', bulletRating: 600, plated: true,
    label: 'Eight Banners (Later Jin) — banner armour', family: 'manchu', movement: 'good', fists: 'bare',
    // The Manchu saber at his belt (drawn as the dao: a single-edged sabre a little more curved); a knife.
    sidearm: 'dao',
    spare: 'dagger',
    // Its plates riveted inside a cloth face: a point catches in the cloth and the rivet heads and bites, not skids as off a
    // bare polished plate (BLADES.bite); only the steel helmet turns it (`regions` head). The user's call, 2026-11-09.
    deflects: false,
    // Near the Ming elite's weight and guard (~17 kg on a 79 kg man), the limbs a little less covered (studded
    // cloth sleeves, not the elite's steel arm guards).
    extraMass: 0.22,
    // Blunt above the Ming elite's: mianjia is cotton armour, the plates set in thick quilted cotton many layers deep
    // that spreads a club's or a mace's blow over the body as a thin coat of plates does not.
    // Pierce 0.82, a brigandine's (PIERCE_SCALE, less its make: BRIGANDINE_MAKES.ming).
    // The coat of plates (PLATE_COAT), its sleeves too.
    protection: { ...PLATE_COAT, bullet: { head: 0.4, torso: 0.5, limb: 0.15 }, regions: { head: { deflects: true } } },
    gaps: BRIGANDINE_MAKES.ming.gaps,
    courage: 0.4,
    designs: [
      bannerDesign('Plain Yellow', '#e0a51e'),
      bannerDesign('Bordered Yellow', '#e6b02a', '#b3161b'),
      bannerDesign('Plain White', '#e6e2d6'),
      bannerDesign('Bordered White', '#e6e2d6', '#b3161b'),
      bannerDesign('Plain Red', '#b0262a'),
      bannerDesign('Bordered Red', '#b0262a', '#ece8dc'),
      bannerDesign('Plain Blue', '#1f2f6a'),
      bannerDesign('Bordered Blue', '#1f2f6a', '#b3161b'),
    ],
  },
  // The Bayara (巴牙喇, the banners' guard, the Qing's hujun): picked men of each banner, mounted, the first into the
  // gap, in the heaviest coat the banners had: brocade over plates, a steel mirror over the heart, gilt shoulder
  // plates, steel arm guards, steel bands on the skirt, the steel and gilt helmet. Guarded as the Ming elite's
  // household men (jiading) were, no better: the same coat of plates under silk.
  bayara: {
    // Rides (a Manchurian horse, horses.js manchu: the guard's picked steppe horses), the horse clad in brigandine as he is, in his coat's colours with its
    // gilt studs (horses.js BARDING.brigandine, mountOf `finish`).
    horse: 'manchu', barding: 'brigandine',
    // Trained: Nurhaci's guard, picked from the banners' best, a step above the banner man (`skill`; 0.53, was 0.55).
    skill: 0.53,
    faction: 'manchu', bulletRating: 650, plated: true,
    label: 'Eight Banners (Later Jin) — Bayara guard', family: 'manchu', movement: 'good', fists: 'bare',
    sidearm: 'dao',
    spare: 'dagger',
    // Its plates riveted inside a cloth face: a point catches in the cloth and the rivet heads and bites, not skids as off a
    // bare polished plate (BLADES.bite); only the steel helmet turns it (`regions` head). The user's call, 2026-11-09.
    deflects: false,
    // The Ming elite's coat (~17 kg on an 89 kg man) and a mail shirt under it (the 'three coats' of the Qing accounts: what
    // is true of it is the mail under the brigandine; `under`, UNDER_ARMOUR.mail, its ~9 kg added): ~26 kg in all.
    extraMass: 0.19,
    under: 'mail',
    // The Ming elite's guard, the throat a little less (a padded hood and collar, not the elite's steel neck guard).
    // (Blunt above it: the same thick quilted cotton under the brocade as the banner coat's.)
    // Pierce 0.82, a brigandine's (PIERCE_SCALE, less its make: BRIGANDINE_MAKES.ming).
    // The coat of plates (PLATE_COAT: was cut 0.95), the steel arm guards over its sleeves as the Ming elite's (MING_ARM_GUARD:
    // were the coat's, the user's call, 2026-11-10).
    protection: { ...PLATE_COAT, bullet: { head: 0.4, torso: 0.5, limb: 0.2 }, regions: { head: { deflects: true }, UpperArm: MING_ARM_GUARD, Forearm: MING_ARM_GUARD } },
    // The coat's lacing parts as the banner coat's does; between the plates and wherever they part, the mail under it (UNDER_ARMOUR.mail `zones`).
    gaps: BRIGANDINE_MAKES.ming.gaps,
    courage: 0.45,
    designs: [
      bayaraDesign('Blue brocade', '#5a78a6', '#1f2f5a'),
      bayaraDesign('Yellow brocade', '#d9a524', '#7a1418'),
      bayaraDesign('White brocade', '#e2ddcf', '#7a1418'),
      bayaraDesign('Red brocade', '#a8242a', '#2a1a14'),
    ],
  },
  // The Iron Pagoda (tiefutu): the Jurchen Jin's armoured heavy horse of the
  // 1120s–40s, a legend of an earlier age (not in the Ming levels). As the
  // reconstructions show it: lamellar of small dotted iron plates from the
  // shoulders to below the knee over a red robe, a tall pointed helmet with
  // a plume, and an aventail rolled up round the face so only the eyes show.
  // Fought with the heavy spear, the wolf-tooth mace its sidearm. The flagship of its faction, drawn in full.
  ironPagoda: {
    // Rides (the Jurchen iron pagoda: men and horses in iron lamellar).
    horse: 'manchu', barding: 'lamellar',
    skill: 0.7,
    faction: 'chinese', plated: true,
    // Bare-handed (HAND_COVERS: was gauntleted): the Jin's lamellar stopped at the wrist, as Chinese armour did; in Asia and the steppe only the knight and the samurai covered the hand.
    label: 'Iron Pagoda — Jin heavy armour', movement: 'limited', fists: 'bare',
    // The wolf-tooth mace (langya bang) at the saddle, drawn once the spear is lost (STYLES.langya; was the dao): the
    // horseman's spear first, the mace for the press, where it crushes what a point and an edge glance off (the user's
    // call, 2026-11-08).
    sidearm: 'langya',
    spare: 'dagger',
    deflects: true,
    // Armour at 0.55 of its old weight (was 0.6): iron lamellar to below the knee: ~33 kg on a 100 kg man (real heavy lamellar ~25–30 kg).
    extraMass: 0.33,
    // A little better than it was (blunt 0.69, was 0.66; cut 0.96, was 0.95; pierce 0.88, was 0.85; the user's call,
    // 2026-11-08): the Song records of the 铁浮屠 and 拐子马 have the Jin heavy horse "all in heavy armour" (皆重铠: the
    // Song shi's life of Yue Fei, of Yancheng, 1140) and, at Shunchang the same year, under "a double iron helmet, long
    // lames hung all round it" (被两重铁兜鍪，周匝皆缀长檐: Yang Ruyi's account of the victory there), layered iron the Song
    // bows could not get through; the second layer takes a little more of a blow's spread and a point's bite.
    // Pierce 0.9: two layers of iron lamellar (PIERCE_SCALE: one 0.85), under plate's; the lacing is its gaps.
    protection: { blunt: 0.69, cut: 0.96, pierce: 0.9, bullet: { head: 0.3, torso: 0.2, limb: 0.1 } },
    // Laced armour (BLADES.gaps `lacing`): a point parts the lacing between the lamellae a little anywhere but the solid
    // plates; 0.08, was 0.1: the double layer's rows overlap the lacing of the one beneath.
    gaps: { lacing: 0.08 },
    courage: 0.4,
    designs: [
      // Lamellar of dotted iron plates over a red robe, brown riding boots; the helmet a tall bowl with a plume or a horsehair tassel.
      { label: 'Polished steel, black plume', top: { kind: 'longsleeve', color: '#6a1418' }, bottom: { kind: 'pants', color: '#2a1a14' }, armor: { kind: 'ironPagoda', color: '#c3c8d0', lace: '#121214', leather: '#5a3a22', cloth: '#6a1418', cloth2: '#d8c89a', gold: '#9ea4ad' }, head: { kind: 'pagodaHelm', color: '#c3c8d0', gold: '#9ea4ad', plume: 'feathers', plumeColor: '#16161a', lace: '#111114' }, feet: { kind: 'lamellarBoot', color: '#4a2e1c' } },
      { label: 'Blued steel, brass edging', top: { kind: 'longsleeve', color: '#5a1014' }, bottom: { kind: 'pants', color: '#1c1a18' }, armor: { kind: 'ironPagoda', color: '#2f3846', lace: '#0e0e12', leather: '#3a2416', cloth: '#5a1014', cloth2: '#c9b27a', gold: '#c9a23a' }, head: { kind: 'pagodaHelm', color: '#2f3846', gold: '#c9a23a', plume: 'feathers', plumeColor: '#141416', lace: '#0e0e12' }, feet: { kind: 'lamellarBoot', color: '#3a2416' } },
      { label: 'Red horsehair tassel', top: { kind: 'longsleeve', color: '#7a1418' }, bottom: { kind: 'pants', color: '#2a1a14' }, armor: { kind: 'ironPagoda', color: '#b4bac3', lace: '#141416', leather: '#4a2e1c', cloth: '#7a1418', cloth2: '#d8c89a', gold: '#c9a23a' }, head: { kind: 'pagodaHelm', color: '#b4bac3', gold: '#c9a23a', plume: 'tassel', plumeColor: '#b3161b', lace: '#141416' }, feet: { kind: 'lamellarBoot', color: '#4a2e1c' } },
    ],
  },
  // Guan Yu, as the temples and the opera show him: the green robe
  // (zhanpao) over gilt scale armour, the scale at the shoulders and arms, a green soft cap tied at the
  // back, black boots. The scale is a general's; the head is in cloth.
  guanYu: {
    // The gilt scale under the green robe, its skirt below the knee (drawn: the robe; coverage.js `coverAlso`).
    coverAlso: { trunk: [[-0.08, 1, 'scales']], skirt: [[1.2, 'scales']] },
    // Trained: a legend (`skill`: OUTFITS' tiers).
    skill: 0.9,
    // Rides (Red Hare).
    horse: 'warhorse',
    faction: 'chinese', plated: true,
    label: 'Guan Yu — green robe over gilt scale', movement: 'good', fists: 'bare',
    sidearm: 'dao',
    deflects: true,
    // Armour at 0.55 of its old weight (was 0.42): gilt scale: ~20 kg on an 86 kg man.
    extraMass: 0.23,
    // Pierce 0.85, iron scale (PIERCE_SCALE); the cloth cap as it was.
    protection: { blunt: 0.62, cut: 0.92, pierce: 0.85, bullet: { head: 0.05, torso: 0.4, limb: 0.15 }, regions: { head: { blunt: 0.08, cut: 0.15, pierce: 0.05 } } },
    courage: 0.6,
    designs: [
      { label: 'Green robe, gilt scale', special: true, top: { kind: 'longsleeve', color: '#2a5636' }, bottom: { kind: 'pants', color: '#1c1a18' }, armor: { kind: 'guanYu', color: '#a8853e', cloth: '#2f6a3e', cloth2: '#1f4a2c', lace: '#4a3418', gold: '#d6a743' }, head: { kind: 'guanYuCap', color: '#2f6a3e', gold: '#d6a743' }, feet: { kind: 'clothBoot', color: '#141416' } },
    ],
  },
  // A Han soldier (2nd–1st century BC), as the Yangjiawan figures and the
  // tomb finds show him: a vest of small iron lamellae over a red robe to
  // the knee, a black cloth cap over the topknot, trousers and shoes. The
  // lamellae turn cuts and most points over the trunk; the rest is cloth.
  hanSoldier: {
    skill: 0.3,
    faction: 'chinese',
    label: 'Han soldier — iron lamellar', movement: 'good', fists: 'bare',
    // Han crossbowmen stood in ranks and shot, the ranks relieving each other; they held their ground.
    drill: { advance: false },
    sidearm: 'jian',
    // Chao Cuo's memorial (169 BC) has the Xiongnu's leather and their arrows no match for Han iron. The arms and legs, cloth.
    // Armour at 0.55 of its old weight (was 0.18): iron lamellar vest and helmet: ~8 kg on an 80 kg man (Han lamellar finds ~8–10 kg).
    extraMass: 0.1,
    // The head: an iron lamellar helmet over a padded cap (the Linzi helmet):
    // iron plates turn an edge almost as the coat does; a point finds the
    // lacing a little more often, and a blow is felt through the small
    // plates more than through a one-piece bowl. The face is open.
    // Pierce 0.85, iron lamellar (PIERCE_SCALE); the helmet's small plates 0.8, its lacing found a little more often.
    protection: { blunt: 0.4, cut: 0.88, pierce: 0.85, bullet: { head: 0, torso: 0.15, limb: 0 }, regions: { head: { blunt: 0.3, cut: 0.75, pierce: 0.8 }, limb: { blunt: 0.04, cut: 0.08, pierce: 0.03 } } },
    // Laced armour (BLADES.gaps `lacing`): a point parts the lacing between the lamellae a little anywhere but the solid plates.
    gaps: { lacing: 0.1 },
    courage: 0.3,
    designs: [
      { label: 'Red robe, iron lamellar', top: { kind: 'longsleeve', color: '#8a2a20' }, bottom: { kind: 'pants', color: '#2a2420' }, armor: { kind: 'hanLamellar', color: '#5d6066', cloth: '#8a2a20', cloth2: '#5a1a14', lace: '#3a2a20' }, head: { kind: 'hanHelm', color: '#5d6066', lace: '#3a2a20' }, feet: { kind: 'compactBoot', color: '#1a1614' } },
    ],
  },
  // A Han horseman: the same iron lamellar coat and helmet as the crossbowmen
  // (Han cavalry wore the infantry's lamellar), but not in their ranks: the
  // Ferghana-bred horse of the frontier armies (HORSES.warhorse).
  hanCavalry: {
    // Rides (the Han army's horse: the "heavenly horses" bought from Ferghana, Wu Di's reign).
    horse: 'warhorse',
    skill: 0.3,
    faction: 'chinese',
    label: 'Han cavalry — iron lamellar', movement: 'good', fists: 'bare',
    sidearm: 'jian',
    // Armour at 0.55 of its old weight (was 0.18): iron lamellar vest and helmet: ~8 kg on an 80 kg man (Han lamellar finds ~8–10 kg).
    extraMass: 0.1,
    // Pierce 0.85, iron lamellar (PIERCE_SCALE); the helmet's small plates 0.8, its lacing found a little more often.
    protection: { blunt: 0.4, cut: 0.88, pierce: 0.85, bullet: { head: 0, torso: 0.15, limb: 0 }, regions: { head: { blunt: 0.3, cut: 0.75, pierce: 0.8 }, limb: { blunt: 0.04, cut: 0.08, pierce: 0.03 } } },
    // Laced armour (BLADES.gaps `lacing`): a point parts the lacing between the lamellae a little anywhere but the solid plates.
    gaps: { lacing: 0.1 },
    courage: 0.3,
    designs: [
      { label: 'Red robe, iron lamellar', top: { kind: 'longsleeve', color: '#8a2a20' }, bottom: { kind: 'pants', color: '#2a2420' }, armor: { kind: 'hanLamellar', color: '#5d6066', cloth: '#8a2a20', cloth2: '#5a1a14', lace: '#3a2a20' }, head: { kind: 'hanHelm', color: '#5d6066', lace: '#3a2a20' }, feet: { kind: 'compactBoot', color: '#1a1614' } },
    ],
  },
  // The wuxia swordsman's dress: a light robe crossed over the breast and
  // open below the waist for the legs, a sash, cloth shoes; no armour.
  wuxia: {
    skill: 0.85,
    faction: 'chinese',
    label: 'Wuxia — robe and sash', movement: 'good', fists: 'bare',
    protection: { blunt: 0, cut: 0.05, pierce: 0, bullet: { head: 0, torso: 0, limb: 0 } },
    courage: 0.6,
    designs: [
      { label: 'White robe, blue sash', special: true, top: { kind: 'longsleeve', color: '#e9e4d8' }, bottom: { kind: 'pants', color: '#d9d3c4' }, armor: { kind: 'wuxiaRobe', color: '#e9e4d8', cloth: '#ebe6da', cloth2: '#3f5f82' }, feet: { kind: 'clothBoot', color: '#1a1614' } },
    ],
  },
  // The sword saint's dress (Miyamoto Musashi's, as his self-portrait and the Edo prints show a duellist): a kosode and the
  // wide hakama, a sash with the pair of swords through it at the left hip, straw sandals; no armour, no helmet. A master of
  // the sword (`skill` 0.95, the wuxia hero's tier and above the rōnin's), and a man who answered every challenge.
  kensei: {
    skill: 0.95,
    faction: 'japanese',
    label: 'Sword saint — kosode and hakama', movement: 'excellent', fists: 'bare',
    sidearm: 'wakizashi',
    hairStyle: 'sakayaki',
    protection: { blunt: 0, cut: 0.05, pierce: 0, bullet: { head: 0, torso: 0, limb: 0 } },
    courage: 0.9,
    designs: [
      // A duellist's on the road: a grey-brown kosode over a dark under-robe, black hakama.
      { label: 'Grey-brown kosode, black hakama', top: { kind: 'kosode', color: '#6b6557', under: '#26262b' }, bottom: { kind: 'hakama', color: '#1e1e22', long: true }, feet: { kind: 'sandal', color: '#5a3a22' }, extras: [{ kind: 'daisho', color: '#15151a', cord: '#3a2a1c' }] },
      // Kamishimo, the formal dress he would wear to fight before a lord: the stiff-shouldered kataginu and hakama of one pale
      // hemp cloth over a kosode (`top.kataginu`: loftbody.js kataginuOn).
      { label: 'Kamishimo', top: { kind: 'kosode', color: '#8a8794', trim: '#7b7886', under: '#d8d1c0', kataginu: true }, bottom: { kind: 'hakama', color: '#b3b8bd', long: true }, feet: { kind: 'sandal', color: '#5a3a22' }, extras: [{ kind: 'daisho', color: '#15151a', cord: '#3a2a1c' }] },
    ],
  },
  // ---- Rome: the legions of the early Empire (1st century AD) ----
  // A legionary: the segmented iron cuirass (lorica segmentata) over a red
  // tunic, the Imperial Gallic helmet with its cheek pieces and deep neck
  // guard, the belt and its studded apron, hobnailed caligae. Iron over the
  // trunk and shoulders, the head in iron; the arms and legs bare.
  legionary: {
    // Bloomery sheet, slag-laden and soft (Corbridge and Carlisle samples: ARMOUR_METALS).
    metal: 'poorIron',
    // Trained: a professional of 25 years' service, drilled at the post daily (`skill`: OUTFITS' tiers).
    skill: 0.55,
    faction: 'romans', plated: true,
    label: 'Legionary — lorica segmentata', movement: 'good', fists: 'bare',
    // The legion walked up in its ranks (under missiles, in the testudo: shields locked in front and overhead) and went in at a run for the last stretch (Caesar, Gallic War I.52; Cassius Dio 49.30).
    drill: { advance: true, charge: 8, testudo: true },
    sidearm: 'dagger',
    deflects: true,
    // Armour at 0.55 of its old weight (was 0.28): segmentata and helmet: ~12 kg on a 75 kg man (real ~9 kg and ~2 kg).
    extraMass: 0.154,
    // Pierce 0.9: the segmentata's iron bands, thinner than a harness's plate (PIERCE_SCALE: plate 0.95).
    protection: { blunt: 0.55, cut: 0.95, pierce: 0.9, bullet: { head: 0.3, torso: 0.3, limb: 0 }, regions: { head: { blunt: 0.6, cut: 0.95, pierce: 0.8, deflects: true }, limb: { blunt: 0, cut: 0, pierce: 0 }, UpperArm: { blunt: 0.45, cut: 0.85, pierce: 0.6 } } },
    courage: 0.4,
    designs: [
      { label: 'Segmentata, red tunic', top: { kind: 'tunic', color: '#8a2a22' }, bottom: { kind: 'loincloth', color: '#8a2a22' }, armor: { kind: 'segmentata', color: '#a7adb6', gold: '#b98a3e', lace: '#3a2416' }, head: { kind: 'galea', color: '#a7adb6', gold: '#b98a3e' }, feet: { kind: 'sandal', color: '#3a2416' } },
    ],
  },
  // A centurion, as Marcus Caelius's tombstone shows one: a mail shirt
  // (lorica hamata) to the thigh, on his harness the phalerae (his medals)
  // and torcs, greaves, the helmet with its crest worn side to side.
  centurion: {
    // Trained: a centurion: risen through the ranks (`skill`: OUTFITS' tiers).
    skill: 0.75,
    faction: 'romans', plated: true,
    label: 'Centurion — mail and phalerae', movement: 'good', fists: 'bare',
    drill: { advance: true, charge: 8, testudo: true },
    sidearm: 'dagger',
    // Armour at 0.55 of its old weight (was 0.3): mail, greaves, helmet: ~13 kg on a 78 kg man (a mail shirt ~10 kg).
    extraMass: 0.165,
    // Pierce 0.65, mail over its padding (PIERCE_SCALE).
    protection: { blunt: 0.4, cut: 0.92, pierce: 0.65, bullet: { head: 0.3, torso: 0.2, limb: 0 }, regions: { head: { blunt: 0.6, cut: 0.95, pierce: 0.8, deflects: true }, limb: { blunt: 0, cut: 0, pierce: 0 }, UpperArm: { blunt: 0.3, cut: 0.85, pierce: 0.45 }, Shank: { blunt: 0.5, cut: 0.95, pierce: 0.8, deflects: true } } },
    courage: 0.55,
    designs: [
      { label: 'Mail, phalerae, transverse crest', top: { kind: 'tunic', color: '#7a1a1e' }, bottom: { kind: 'loincloth', color: '#7a1a1e' }, armor: { kind: 'centurion', color: '#a7adb6', mail: '#8d9097', gold: '#c9a24a', lace: '#3a2416' }, head: { kind: 'galea', color: '#b8bec6', gold: '#c9a24a', crest: 'transverse', plume: '#b3161b' }, feet: { kind: 'sandal', color: '#3a2416' } },
    ],
  },
  // A trooper of an auxiliary cavalry wing (ala) of the early Empire: a mail
  // shirt (lorica hamata) to mid-thigh over a tunic, the Gallic trousers
  // (bracae) of the horse, a cavalry galea, and the spatha at his hip; the
  // alae were raised from Gauls, Thracians, Batavians and Spaniards, who
  // brought their own horses (HORSES.warhorse: the light Iberian and Gallic
  // riding horse).
  romanAuxiliary: {
    // Trained: a long-service auxiliary (`skill`: OUTFITS' tiers).
    skill: 0.5,
    // Rides (auxiliary cavalry).
    horse: 'warhorse',
    faction: 'romans',
    label: 'Auxiliary cavalry — mail and spatha', movement: 'good', fists: 'bare',
    sidearm: 'dagger',
    // Armour at 0.55 of its old weight (was 0.26): mail and helmet: ~11 kg on a 78 kg man (a mail shirt ~10 kg).
    extraMass: 0.143,
    // Pierce 0.65, mail over its padding (PIERCE_SCALE).
    protection: { blunt: 0.35, cut: 0.9, pierce: 0.65, bullet: { head: 0.25, torso: 0.15, limb: 0 }, regions: { head: { blunt: 0.55, cut: 0.95, pierce: 0.75, deflects: true }, limb: { blunt: 0.03, cut: 0.1, pierce: 0.03 } } },
    courage: 0.45,
    // Mail alone: it rises with the arm and opens no gap (BLADES.gaps `opens`).
    gaps: { opens: false },
    designs: [
      { label: 'Mail, red tunic, bracae', top: { kind: 'tunic', color: '#7a2a22' }, bottom: { kind: 'pants', color: '#5a4c36' }, armor: { kind: 'hauberk', color: '#8d9097' }, head: { kind: 'galea', color: '#b8bec6', gold: '#9a7a3a' }, feet: { kind: 'compactBoot', color: '#3a2416' } },
      { label: 'Mail, blue tunic, bracae', top: { kind: 'tunic', color: '#2f4468' }, bottom: { kind: 'pants', color: '#4a4030' }, armor: { kind: 'hauberk', color: '#8d9097' }, head: { kind: 'galea', color: '#b8bec6', gold: '#9a7a3a' }, feet: { kind: 'compactBoot', color: '#3a2416' } },
    ],
  },
  // ---- The steppe, 14th–17th centuries: Mongol, Oirat and Timurid warriors,
  // the archer in his deel, the man in leather lamellar; and the Khan's own
  // guard in gilt iron scale. Fought on foot here. ----
  steppeLight: {
    // Trained: raised in the saddle and the hunt (`skill`: OUTFITS' tiers).
    skill: 0.45,
    // Rides (every steppe warrior rode).
    horse: 'steppe',
    faction: 'steppe',
    label: 'Steppe — deel and fur hat', movement: 'good', fists: 'bare',
    sidearm: 'saber',
    designs: [
      steppeDesign('Maroon deel', { kind: 'mongolDeel' }, '#6a1f2a', '#c41e22', { kind: 'loovuuz', color: '#b3161b' }),
      steppeDesign('Blue deel', { kind: 'mongolDeel' }, '#2f4a7a', '#d6a743', { kind: 'loovuuz', color: '#b3161b', fur: 0x4a3420 }),
      steppeDesign('Ochre deel', { kind: 'mongolDeel' }, '#a8742a', '#6a1f2a', { kind: 'loovuuz', color: '#1c1a18', fur: 0x5a3e24, plume: 0x1c1a18 }),
    ],
  },
  // Hardened leather lamellar over the deel, a fur stole, the fur hat: the
  // body proof against a glancing cut; the hat's thick fur and felt take the
  // edge off a blow but no more (`regions`).
  steppeMedium: {
    // Trained: a seasoned steppe warrior (`skill`: OUTFITS' tiers).
    skill: 0.5,
    // Rides (every steppe warrior rode).
    horse: 'steppe',
    faction: 'steppe',
    label: 'Steppe — leather lamellar, fur hat', movement: 'good', fists: 'bare',
    sidearm: 'saber',
    // Armour at 0.55 of its old weight (was 0.14): leather lamellar: ~7 kg on a 95 kg man.
    extraMass: 0.077,
    // Blunt 0.36 (was 0.3): hardened leather over the quilted deel takes more of a blow; the fur hat by the same ratio (0.15 → 0.18).
    protection: { blunt: 0.36, cut: 0.6, pierce: 0.45, bullet: { head: 0, torso: 0.15, limb: 0.05 }, regions: { head: { blunt: 0.18, cut: 0.25, pierce: 0.1 } } },
    courage: 0.2,
    designs: [
      steppeDesign('Gilt leather, maroon deel', { kind: 'mongolLamellar', matte: true, color: '#8a5a2a', lace: '#2a1a12', fur: '#8a6438' }, '#6a1f2a', '#c41e22', { kind: 'loovuuz', color: '#b3161b' }),
      steppeDesign('Brown leather, blue deel', { kind: 'mongolLamellar', matte: true, color: '#6a4a2a', lace: '#1c1410', fur: '#5a4030' }, '#2f4a7a', '#7a2418', { kind: 'loovuuz', color: '#b3161b', fur: 0x4a3420 }),
      steppeDesign('Black leather, red deel', { kind: 'mongolLamellar', matte: true, color: '#2a2420', lace: '#8a1418', fur: '#3a3028' }, '#8a1418', '#24201c', { kind: 'loovuuz', color: '#d6a743' }),
    ],
  },
  // Ming heavy cavalry of the north (14th–16th centuries), armed and cut as
  // their steppe enemies were: iron lamellar to the knees over the robe, a fur
  // stole, iron bracers, a tall helmet with a lamellar aventail.
  mingIronLamellar: {
    // Rides (Ming northern heavy cavalry).
    horse: 'steppe',
    skill: 0.45,
    faction: 'chinese',
    label: 'Ming — iron lamellar cavalry', movement: 'good', fists: 'bare',
    sidearm: 'saber',
    // Iron lamellar to the knee and helmet: ~14 kg on an 80 kg man; and the steel arm guards (MING_ARM_GUARD, a pair ~1.5 kg:
    // the Ming horseman's, was 0.176 without them).
    extraMass: 0.195,
    // Pierce 0.85, iron lamellar (PIERCE_SCALE; the lacing is its gaps); heavy enough that a lance is stopped dead on it and breaks (physics/wear.js stopIn, driveShaft).
    // The arms in polished steel guards (MING_ARM_GUARD: the Ming horse at Byeokjegwan; the limbs' share of a ball 0.2, was 0.15, as the elite's).
    protection: { blunt: 0.5, cut: 0.88, pierce: 0.85, bullet: { head: 0.3, torso: 0.35, limb: 0.2 }, regions: { UpperArm: MING_ARM_GUARD, Forearm: MING_ARM_GUARD } },
    // Laced armour (BLADES.gaps `lacing`): a point parts the lacing between the lamellae a little anywhere but the solid plates.
    gaps: { lacing: 0.1 },
    courage: 0.3,
    designs: [
      steppeDesign('Iron, maroon deel', { kind: 'mongolIron', color: '#7d8088', lace: '#2a1a12', fur: '#7a5634' }, '#6a1f2a', '#c41e22', { kind: 'steppeHelm', color: '#7d8088', coif: '#5a5d63', tassel: '#b3161b' }),
      steppeDesign('Iron, blue deel', { kind: 'mongolIron', color: '#6a6d73', lace: '#8a1418', fur: '#4a3a2a' }, '#2f4a7a', '#8a1418', { kind: 'steppeHelm', color: '#6a6d73', coif: '#4a4d52', tassel: '#b3161b' }),
      steppeDesign('Blackened iron, red deel', { kind: 'mongolIron', color: '#34363a', lace: '#a8742a', fur: '#2a2420' }, '#8a1418', '#24201c', { kind: 'steppeHelm', color: '#34363a', coif: '#2a2c30', tassel: '#b3161b' }),
    ],
  },
  // The kheshig: the Khan's own guard, from Chinggis Khan's day on through
  // the Northern Yuan khans (Mandukhai's, Ganbold's): gilt-edged iron
  // scale with broad shoulder guards and a gilt boss, the masked helmet.
  kheshig: {
    // Trained: the Khan's picked guard (`skill`: OUTFITS' tiers).
    skill: 0.75,
    // Rides (the khan's guard: the heaviest steppe kit, its horses in lamellar).
    horse: 'steppe', barding: 'lamellar',
    faction: 'steppe',
    label: 'Kheshig — the Khan\'s guard', movement: 'good', fists: 'bare',
    sidearm: 'mace',
    // Armour at 0.55 of its old weight (was 0.38): iron scale and masked helmet: ~15–19 kg on a 70–90 kg man.
    extraMass: 0.21,
    // Blunt 0.65 (was 0.55): iron scale on a padded coat over the thick deel spreads a blow.
    // Pierce 0.85, iron scale (PIERCE_SCALE).
    protection: { blunt: 0.65, cut: 0.92, pierce: 0.85, bullet: { head: 0.4, torso: 0.4, limb: 0.2 } },
    // Laced armour (BLADES.gaps `lacing`): a point parts the lacing between the scales a little anywhere but the solid plates.
    gaps: { lacing: 0.1 },
    courage: 0.4,
    designs: [
      steppeDesign('Gilt scale, black deel', { kind: 'kheshig', color: '#8f949b', lace: '#1c1a18' }, '#1c1a18', '#d6a743', { kind: 'steppeHelm', color: '#8f949b', coif: '#6a6d73', plume: '#1c1a18', mask: true, maskDesign: 'kipchak', gold: '#d6a743' }),
      steppeDesign('Black scale, red deel', { kind: 'kheshig', color: '#34363a', lace: '#8a1418' }, '#7a1418', '#d6a743', { kind: 'steppeHelm', color: '#34363a', coif: '#2a2c30', plume: '#b3161b', mask: true, maskDesign: 'kipchak', gold: '#d6a743' }),
    ],
  },
  // A Cuman (Kipchak, the Rus' Polovtsy) of a khan's retinue, 12th-13th centuries, the Turkic steppe the Mongols rode over
  // at the Kalka (1223) and drove west into Hungary under Köten (1239): what the rich kurgans of the Dnieper and Don
  // steppe hold and the Rus' chronicles tell of a Polovtsian lord. A mail shirt to mid-thigh with rows of narrow
  // steel plates laced over the breast, back and belly, the front split and buckled shut with leather straps (`cumanMail`);
  // mail sleeves with lames over the upper arm, hinged steel vambraces, mail mittens; a tall pointed helmet with a
  // spike, its mail aventail closed round the throat, and the steel face mask hinged at the brow and the temples: the man's
  // own face with joined brows and a long moustache (the Lipovets mask, Hermitage), or the gilt half-mask over the eyes
  // and nose (Kyiv, АЗС-3607). A red leather belt over a coloured sash; the composite bow and its quiver, the sabre.
  // The plates are the bekhter's make three centuries early (narrow steel laced on mail, the mail between): guarded as
  // the Ottoman sipahi's bekhter is, a point stopped on the plates over the vitals and finding a ring between them,
  // an edge turned by both, a blow spread poorly; the shins only in boot leather (Saladin's).
  cumanHeavy: {
    // Trained: a khan's retainer, raised to the bow in the saddle, at war or raiding every season (`skill`: OUTFITS'
    // tiers; the Ottoman sipahi's).
    skill: 0.6,
    // Rides (the Cumans' small hardy steppe horse; no barding in the graves).
    horse: 'steppe',
    faction: 'steppe',
    // Bare-handed (HAND_COVERS: was gauntleted): the steppe's mail and plates stopped at the wrist; in Asia and the steppe only the knight and the samurai covered the hand.
    label: 'Cuman — mail and plates, masked helmet', movement: 'good', fists: 'bare',
    // The long, deep-curved sabre of the Kipchak kurgans (WEAPONS.kilij: the kılıç's forerunner), not the Mongol's gentler one.
    sidearm: 'kilij',
    // Mail-and-plate shirt ~11 kg, vambraces ~1 kg, mail mittens ~0.5 kg, helmet, aventail and mask ~2.5 kg: ~15 kg on a
    // 75 kg man.
    extraMass: 0.24,
    // Better than the bekhter's (ottomanHeavy's, OUTFIT_SETS `bekhter`: 0.42 / 0.98 / 0.72): a khan's retainer's harness,
    // the plates heavier and closer, the mail over a thick quilted coat (the Cuman kurgans' finds are of the best armour
    // of the steppe), so a blow is spread far better and a point meets plate, mail and padding: blunt 0.58, pierce 0.85 (PIERCE_SCALE: mail and plate).
    // The head: the chichak's bowl over a quilted cap, the steel mask closing the face (a point meets plate there, not
    // mail). The shins only in boot leather (Saladin's).
    protection: {
      blunt: 0.58, cut: 0.98, pierce: 0.85, bullet: { head: 0.4, torso: 0.5, limb: 0.25 },
      regions: {
        head: { blunt: 0.6, cut: 0.97, pierce: 0.75, deflects: true },
        Shank: { blunt: 0.09, cut: 0.37, pierce: 0.15 },
      },
    },
    // Mail and plates: between the plates and wherever they part, the mail they are laced on.
    gaps: { mail: 'all' },
    // The pointed bowl (~1.8 kg) and its mask (~0.6 kg) over a quilted cap; the mask closes the face (helmFaceOf).
    helmet: { mass: 2.4, padding: 0.5, curve: 0.85 },
    courage: 0.35,
    designs: [
      cumanDesign('Steel, iron face, crimson coat', { steel: '#a4a9b2', coat: '#7a1a22', sash: '#d0802a', belt: '#7a1a22', mask: 'kipchak' }),
      cumanDesign('Dark steel, iron face, blue coat', { steel: '#6f737a', coat: '#24365a', sash: '#a83a1e', belt: '#3a2216', mask: 'kipchak' }),
      // A lord's: the gilt half-mask (horde) and a gilt band, brass on his straps.
      cumanDesign('Steel and gilt half-mask, green coat', { steel: '#a4a9b2', coat: '#2f4a32', sash: '#c9a23a', belt: '#5a1a14', mask: 'horde', gold: '#c9a23a' }),
      // The common Cuman rider (OUTFIT_SETS cumanHeavy `mail`): the mail shirt alone over his quilted coat, no plates; the
      // pointed bowl and its aventail, his face bare.
      {
        label: 'Mail shirt, open helmet, brown coat', top: { kind: 'longsleeve', color: '#5a3a24' }, bottom: { kind: 'pants', color: '#2a2a30' },
        armor: { kind: 'hauberk', color: '#8d9097', cloth: '#5a3a24', cloth2: '#a83a1e', leather: '#6a3f22' },
        head: { kind: 'chichak', bowl: 'kipchak', color: '#8d9097', gold: '#8d9097', hinge: '#a8873e', mail: shade('#8d9097', 0.55) },
        feet: { kind: 'jinBoot', color: '#2a1c14' },
      },
    ],
  },
  // ---- The horse peoples and the armies that met them (the Battle Mode levels of
  // Mobei, the Catalaunian Plains and Carrhae): the Xiongnu and the Huns, horse
  // archers in felt and leather; the late Roman foot and the Visigoths of 451;
  // the Roman legion of the Republic (53 BC); the Parthians' cataphracts and
  // horse archers. ----
  // A Xiongnu horseman of the 2nd century BC (the Noin-Ula and Ivolga graves,
  // Sima Qian's account): a felt or leather coat belted over trousers, soft
  // boots, a fur hat; the composite bow and its quiver at the hip, a short iron
  // sword. No armour to speak of for most: what the felt and leather keep off
  // a glancing cut, little against a point. Raised to the bow in the saddle from
  // boyhood (the Shiji: 'the boys ride sheep and shoot birds and rats'): a
  // better shot than a levied crossbowman (`skill`).
  xiongnu: {
    // Rides (every Xiongnu man rode; the small hardy steppe horse).
    horse: 'steppe',
    skill: 0.55,
    faction: 'steppe',
    label: 'Xiongnu — felt coat, fur hat', movement: 'good', fists: 'bare',
    // A horse archer's quiver: thirty to forty arrows (the Strategikon's; a Mongol carried two such), and no more until he is resupplied.
    quiver: 36,
    sidearm: 'shortSword',
    // Armour at 0.55 of its old weight (was 0.06): a felt coat: ~3 kg on an 80 kg man.
    extraMass: 0.033,
    // Blunt 0.18 (was 0.15): thick felt takes a blow; the fur hat by the same ratio (0.12 → 0.14).
    protection: { blunt: 0.18, cut: 0.25, pierce: 0.12, bullet: { head: 0, torso: 0, limb: 0 }, regions: { head: { blunt: 0.14, cut: 0.18, pierce: 0.06 } } },
    courage: 0.25,
    designs: [
      steppeDesign('Undyed felt, fox hat', { kind: 'mongolDeel' }, '#9a8a6a', '#5a4030', { kind: 'furHat', color: '#6a5a44', fur: 0x8a5a2a }),
      steppeDesign('Brown leather, wolf hat', { kind: 'mongolDeel' }, '#6a4a2e', '#2a2018', { kind: 'furHat', color: '#4a3a2a', fur: 0x6a6258 }),
      steppeDesign('Dark felt, sable hat', { kind: 'mongolDeel' }, '#3a3430', '#8a2a1e', { kind: 'furHat', color: '#2a2420', fur: 0x2a2018 }),
    ],
  },
  // A Hun horseman of Attila's day (451): the same horse-people's dress, a
  // caftan of felt or leather over trousers, a cap; the composite bow (the
  // asymmetric Hunnic bow with its bone laths), and the long straight sword the
  // Huns carried, a spatha. Most unarmoured.
  hun: {
    horse: 'steppe',
    skill: 0.55,
    faction: 'steppe',
    label: 'Hun — caftan and cap', movement: 'good', fists: 'bare',
    quiver: 36,
    sidearm: 'spatha',
    // Armour at 0.55 of its old weight (was 0.06): a caftan: ~3 kg on an 80 kg man.
    extraMass: 0.033,
    // Blunt 0.18 (was 0.15): thick felt takes a blow; the fur hat by the same ratio (0.12 → 0.14).
    protection: { blunt: 0.18, cut: 0.25, pierce: 0.12, bullet: { head: 0, torso: 0, limb: 0 }, regions: { head: { blunt: 0.14, cut: 0.18, pierce: 0.06 } } },
    courage: 0.25,
    designs: [
      steppeDesign('Grey felt, fur cap', { kind: 'mongolDeel' }, '#7a7468', '#3a2a1e', { kind: 'furHat', color: '#5a5044', fur: 0x5a4a38 }),
      steppeDesign('Red-brown caftan, fur cap', { kind: 'mongolDeel' }, '#7a3a24', '#d6a743', { kind: 'furHat', color: '#3a2a1e', fur: 0x3a2e24 }),
      steppeDesign('Ochre leather, felt cap', { kind: 'mongolDeel' }, '#9a7440', '#2a2420', { kind: 'bashlyk', color: '#6a5a44' }),
    ],
  },
  // A Hunnic noble, one of Attila's own (logades): what a lord of the
  // horse-peoples could buy or take: a mail shirt or leather lamellar, a
  // segmented iron helmet (the spangenhelm the Huns and Germans shared).
  hunNoble: {
    horse: 'steppe',
    skill: 0.6,
    faction: 'steppe',
    label: 'Hun noble — mail and spangenhelm', movement: 'good', fists: 'bare',
    quiver: 36,
    sidearm: 'spatha',
    // Armour at 0.55 of its old weight (was 0.2): mail and spangenhelm: ~9 kg on an 80 kg man (a mail shirt ~10 kg).
    extraMass: 0.11,
    // Blunt 0.42 (was 0.35): the steppe's thick padding under the mail; helmet and limbs by the same ratio (0.5 → 0.6, 0.04 → 0.05).
    // Pierce 0.7: mail over the steppe's thick padding, a little over mail's 0.65 (PIERCE_SCALE).
    protection: { blunt: 0.42, cut: 0.85, pierce: 0.7, bullet: { head: 0.2, torso: 0.15, limb: 0 }, regions: { head: { blunt: 0.6, cut: 0.92, pierce: 0.7, deflects: true }, limb: { blunt: 0.05, cut: 0.1, pierce: 0.04 } } },
    courage: 0.4,
    designs: [
      steppeDesign('Mail, red caftan', { kind: 'hauberk', color: '#8d9097' }, '#7a2a1e', '#d6a743', { kind: 'spangenhelm', color: '#7d8088', gold: '#b98a3e' }),
      steppeDesign('Leather lamellar, blue caftan', { kind: 'mongolLamellar', matte: true, color: '#5a3e24', lace: '#1c1410', fur: '#5a4030' }, '#2f4468', '#8a1418', { kind: 'spangenhelm', color: '#6a6d73', gold: '#9a7a3a' }),
    ],
  },
  // A soldier of the late Roman field army (comitatenses) in Aetius's Gaul,
  // 451: a mail shirt (lorica hamata) over the long-sleeved tunic, trousers
  // and closed boots (the army's dress by then), the ridge helmet (two iron
  // halves joined by a ridge, cheek pieces, a neck guard: the Berkasovo and
  // Intercisa type), and the big oval shield painted with his unit's device;
  // the spear (hasta) and the spatha. Mail turns a cut; a point or an arrow
  // goes through it more often than through plate (`pierce`).
  lateRoman: {
    faction: 'romans',
    skill: 0.4,
    label: 'Late Roman — mail and ridge helmet', movement: 'good', fists: 'bare',
    // The late Roman line received a charge standing, shields locked (the foulkon), and held.
    drill: { advance: false, testudo: true },
    sidearm: 'spatha',
    // Armour at 0.55 of its old weight (was 0.24): mail and ridge helmet: ~10 kg on a 78 kg man (a mail shirt ~10 kg).
    extraMass: 0.132,
    // Pierce 0.65, mail over its padding (PIERCE_SCALE).
    protection: { blunt: 0.35, cut: 0.88, pierce: 0.65, bullet: { head: 0.25, torso: 0.15, limb: 0 }, regions: { head: { blunt: 0.55, cut: 0.95, pierce: 0.75, deflects: true }, limb: { blunt: 0.03, cut: 0.08, pierce: 0.03 }, UpperArm: { blunt: 0.3, cut: 0.82, pierce: 0.45 } } },
    courage: 0.4,
    designs: [
      { label: 'Mail, white tunic, red shield', top: { kind: 'longsleeve', color: '#d8cfb8' }, bottom: { kind: 'pants', color: '#4a4036' }, armor: { kind: 'haubergeon', color: '#8d9097', cloth: '#b3161b' }, head: { kind: 'ridgeHelm', color: '#8d9097', gold: '#b98a3e' }, feet: { kind: 'compactBoot', color: '#2a1e16' } },
      { label: 'Mail, red tunic, blue shield', top: { kind: 'longsleeve', color: '#8a2a22' }, bottom: { kind: 'pants', color: '#3a342c' }, armor: { kind: 'haubergeon', color: '#8d9097', cloth: '#2a4a8a' }, head: { kind: 'ridgeHelm', color: '#7d8088', gold: '#9a7a3a' }, feet: { kind: 'compactBoot', color: '#2a1e16' } },
    ],
  },
  // A Visigoth warrior of Theoderic's army: a tunic and trousers, a cloak,
  // the round shield of planks with its iron boss, the spear or the spatha;
  // a helmet and mail only for the well-off (`gothNoble`).
  goth: {
    faction: 'goths',
    skill: 0.35,
    label: 'Visigoth — tunic and round shield', movement: 'good', fists: 'bare',
    sidearm: 'spatha',
    // Armour at 0.55 of its old weight (was 0.04): a tunic and belt: ~2 kg.
    extraMass: 0.022,
    protection: { blunt: 0.08, cut: 0.12, pierce: 0.06, bullet: { head: 0, torso: 0, limb: 0 } },
    courage: 0.35,
    designs: [
      { label: 'Undyed tunic, green trousers', top: { kind: 'tunic', color: '#c8bc9e' }, bottom: { kind: 'pants', color: '#3f5a3a' }, armor: { kind: 'girdle', color: '#c8bc9e', cloth: '#3f5a3a' }, feet: { kind: 'compactBoot', color: '#3a2a1e' } },
      { label: 'Blue tunic, brown trousers', top: { kind: 'tunic', color: '#3a5276' }, bottom: { kind: 'pants', color: '#5a4430' }, armor: { kind: 'girdle', color: '#3a5276', cloth: '#9a2a1e' }, feet: { kind: 'compactBoot', color: '#3a2a1e' } },
      { label: 'Red tunic, grey trousers', top: { kind: 'tunic', color: '#8a3424' }, bottom: { kind: 'pants', color: '#6b6e74' }, armor: { kind: 'girdle', color: '#8a3424', cloth: '#d6a743' }, feet: { kind: 'compactBoot', color: '#3a2a1e' } },
    ],
  },
  // A Visigoth noble and his household men: mail, the spangenhelm, a riding
  // horse of his own (Thorismund's horse came down off the ridge on the Huns).
  gothNoble: {
    horse: 'warhorse',
    faction: 'goths',
    skill: 0.5,
    label: 'Visigoth noble — mail and spangenhelm', movement: 'good', fists: 'bare',
    sidearm: 'spatha',
    // Armour at 0.55 of its old weight (was 0.22): mail and spangenhelm: ~10 kg on an 80 kg man (a mail shirt ~10 kg).
    extraMass: 0.121,
    // Pierce 0.65, mail over its padding (PIERCE_SCALE).
    protection: { blunt: 0.35, cut: 0.88, pierce: 0.65, bullet: { head: 0.2, torso: 0.15, limb: 0 }, regions: { head: { blunt: 0.5, cut: 0.92, pierce: 0.7, deflects: true }, limb: { blunt: 0.04, cut: 0.1, pierce: 0.04 } } },
    courage: 0.5,
    designs: [
      { label: 'Mail, red cloak', top: { kind: 'longsleeve', color: '#8a2a22' }, bottom: { kind: 'pants', color: '#4a3e30' }, armor: { kind: 'hauberk', color: '#8d9097', cloth: '#8a2a22' }, head: { kind: 'spangenhelm', color: '#8d9097', gold: '#b98a3e' }, feet: { kind: 'compactBoot', color: '#2a1e16' } },
      { label: 'Mail, blue cloak', top: { kind: 'longsleeve', color: '#2f4468' }, bottom: { kind: 'pants', color: '#3a342c' }, armor: { kind: 'hauberk', color: '#8d9097', cloth: '#2f4468' }, head: { kind: 'spangenhelm', color: '#7d8088', gold: '#c9a24a' }, feet: { kind: 'compactBoot', color: '#2a1e16' } },
    ],
  },
  // A legionary of the late Republic (Crassus's legions, 53 BC): the mail
  // shirt (lorica hamata) to the hip with doubled shoulders, the bronze
  // Montefortino helmet with its knob and horsehair plume, the oval curved
  // scutum, the gladius (and the pilum, thrown before the charge: not here).
  // Mail over the trunk and shoulders, the arms and legs bare: at Carrhae the
  // arrows that came round and over the shields nailed hands to shields and feet
  // to the ground (Plutarch, Crassus 25).
  republicanLegionary: {
    // Trained: a professional, drilled at the post (`skill`: OUTFITS' tiers).
    skill: 0.55,
    faction: 'romans', plated: true,
    label: 'Legionary of the Republic — mail and Montefortino', movement: 'good', fists: 'bare',
    drill: { advance: true, charge: 8, testudo: true },
    sidearm: 'dagger',
    // Armour at 0.55 of its old weight (was 0.25): mail and Montefortino: ~11 kg on a 78 kg man (a mail shirt ~10 kg).
    extraMass: 0.138,
    // Pierce 0.65, mail over its padding (PIERCE_SCALE).
    protection: { blunt: 0.35, cut: 0.9, pierce: 0.65, bullet: { head: 0.25, torso: 0.15, limb: 0 }, regions: { head: { blunt: 0.55, cut: 0.92, pierce: 0.72, deflects: true }, limb: { blunt: 0, cut: 0, pierce: 0 }, UpperArm: { blunt: 0.3, cut: 0.85, pierce: 0.45 } } },
    courage: 0.4,
    // Mail alone: it rises with the arm and opens no gap (BLADES.gaps `opens`).
    gaps: { opens: false },
    designs: [
      { label: 'Mail, red tunic, bronze helmet', top: { kind: 'tunic', color: '#8a2a22' }, bottom: { kind: 'loincloth', color: '#8a2a22' }, armor: { kind: 'hamata', color: '#8d9097', gold: '#b98a3e', lace: '#3a2416' }, head: { kind: 'montefortino', color: '#b98a3e', plume: '#1a1a1d' }, feet: { kind: 'sandal', color: '#3a2416' } },
    ],
  },
  // A Parthian cataphract (Surena's, at Carrhae): man and horse in armour,
  // the man in a coat of iron scales to the knee over a tunic, laminated
  // defences of iron hoops on arms and legs (as the Dura-Europos and Khalchayan
  // finds and the Tang-i Sarvak relief show), a conical helmet with a mail
  // hood over the face; the horse in a trapper of scales (drawn, and met, as
  // lamellar barding). The kontos in both hands. Plutarch has the Romans
  // dismayed by the glitter of the 'helmets and breastplates of Margianian
  // steel' when the Parthians threw off their coverings.
  cataphract: {
    // (The Nisaean horse of Media, the Turkoman kind: horses.js turkoman.)
    horse: 'turkoman', barding: 'lamellar',
    faction: 'parthians',
    skill: 0.65,
    // Bare-handed (HAND_COVERS: was gauntleted): the hands left free for the kontos and the reins; in Asia and the steppe only the knight and the samurai covered the hand.
    label: 'Parthian cataphract — scale and kontos', movement: 'limited', fists: 'bare',
    sidearm: 'spatha',
    // Armour at 0.55 of its old weight (was 0.4): iron scale and laminated limbs: ~18 kg on an 80 kg man (real ~20–30 kg).
    extraMass: 0.22,
    // Pierce 0.85, iron scale (PIERCE_SCALE).
    protection: { blunt: 0.55, cut: 0.94, pierce: 0.85, bullet: { head: 0.4, torso: 0.4, limb: 0.3 } },
    // Laced armour (BLADES.gaps `lacing`): a point parts the lacing between the scales a little anywhere but the solid plates.
    // The mail hood over the face and neck: behind the helmet's sights and at the throat, mail.
    gaps: { lacing: 0.1, mail: ['visor', 'neck'] },
    courage: 0.55,
    designs: [
      { label: 'Iron scale, red tunic', top: { kind: 'longsleeve', color: '#7a1e1e' }, bottom: { kind: 'pants', color: '#4a2a22' }, armor: { kind: 'cataphract', color: '#7d8088', lace: '#2a1a12', cloth: '#7a1e1e' }, head: { kind: 'steppeHelm', color: '#7d8088', coif: '#5a5d63', mask: true, plume: '#b3161b' }, feet: { kind: 'compactBoot', color: '#1a1614' } },
      { label: 'Bright scale, dark tunic', top: { kind: 'longsleeve', color: '#2a2a30' }, bottom: { kind: 'pants', color: '#2a2622' }, armor: { kind: 'cataphract', color: '#a7adb6', lace: '#3a2416', cloth: '#2a2a30' }, head: { kind: 'steppeHelm', color: '#a7adb6', coif: '#7d8088', mask: true, gold: '#c9a24a' }, feet: { kind: 'compactBoot', color: '#1a1614' } },
    ],
  },
  // A Parthian horse archer: the belted tunic and baggy trousers of the
  // Iranian horseman, a soft felt cap (bashlyk) or bare-headed; no armour;
  // the composite bow and a full quiver, a dagger or short sword. The bulk of
  // Surena's ten thousand.
  parthianArcher: {
    // (The Parthians' Turkoman horses: horses.js turkoman.)
    horse: 'turkoman',
    faction: 'parthians',
    skill: 0.55,
    label: 'Parthian horse archer — tunic and bashlyk', movement: 'good', fists: 'bare',
    // The same quiver; at Carrhae Surena's camel train brought them fresh arrows (Plutarch, Crassus 25): a level's `train`.
    quiver: 36,
    sidearm: 'shortSword',
    // Armour at 0.55 of its old weight (was 0.03): a tunic: ~1 kg.
    extraMass: 0.0165,
    protection: { blunt: 0.06, cut: 0.1, pierce: 0.05, bullet: { head: 0, torso: 0, limb: 0 } },
    courage: 0.3,
    designs: [
      { label: 'Ochre tunic, felt cap', top: { kind: 'longsleeve', color: '#b8862e' }, bottom: { kind: 'pants', color: '#6a3a24' }, armor: { kind: 'deel', color: '#b8862e', cloth: '#b8862e', cloth2: '#7a1e1e' }, head: { kind: 'bashlyk', color: '#c8bc9e' }, feet: { kind: 'compactBoot', color: '#3a2416' } },
      { label: 'Red tunic, felt cap', top: { kind: 'longsleeve', color: '#8a2a22' }, bottom: { kind: 'pants', color: '#d8cfb8' }, armor: { kind: 'deel', color: '#8a2a22', cloth: '#8a2a22', cloth2: '#d6a743' }, head: { kind: 'bashlyk', color: '#8a2a22' }, feet: { kind: 'compactBoot', color: '#3a2416' } },
      { label: 'Blue tunic, bare head', top: { kind: 'longsleeve', color: '#2f4a7a' }, bottom: { kind: 'pants', color: '#6a5a44' }, armor: { kind: 'deel', color: '#2f4a7a', cloth: '#2f4a7a', cloth2: '#d6a743' }, feet: { kind: 'compactBoot', color: '#3a2416' } },
    ],
  },
  // ---- The Ottomans, 15th–17th centuries: the azap (light infantry, bow
  // and spear), the Janissary (the Sultan's household infantry, its yatagan
  // and its guns), the heavy man in mail-and-plate; and the legend of the
  // 1300s, an alp of Osman's frontier warriors. ----
  azap: {
    skill: 0.25,
    faction: 'ottomans',
    label: 'Ottoman — azap', movement: 'good', fists: 'bare',
    // The kılıç (WEAPONS.kilij), as every Ottoman soldier carried one who could.
    sidearm: 'kilij',
    // An army's azaps wear the iron cap (the first three: OUTFIT_SETS.azap `chichak`); the turbans are the builder's choice.
    picked: [0, 1, 2],
    designs: [
      // The plain iron chichak of the infantry (no gilt): a pointed bowl, the nasal, a short mail aventail.
      { label: 'Red tunic, iron chichak', top: { kind: 'tunic', color: '#8a2a22' }, bottom: { kind: 'pants', color: '#3a2a22' }, head: { kind: 'chichak', color: '#7d8188', gold: '#7d8188', mail: '#7a7d84' }, feet: { kind: 'ottomanBoot', color: '#5a3a22' } },
      { label: 'Green tunic, iron chichak', top: { kind: 'tunic', color: '#3a5a32' }, bottom: { kind: 'pants', color: '#2a2622' }, head: { kind: 'chichak', color: '#7d8188', gold: '#a08a52', mail: '#7a7d84' }, feet: { kind: 'ottomanBoot', color: '#5a3a22' } },
      { label: 'Undyed tunic, iron chichak and turban', top: { kind: 'tunic', color: '#c8bc9e' }, bottom: { kind: 'pants', color: '#3a2a22' }, head: { kind: 'chichak', color: '#7d8188', gold: '#7d8188', mail: '#7a7d84', turban: '#ece4d0' }, feet: { kind: 'ottomanBoot', color: '#3a2416' } },
      { label: 'Red tunic, white turban', top: { kind: 'tunic', color: '#8a2a22' }, bottom: { kind: 'pants', color: '#3a2a22' }, head: { kind: 'turban', color: '#ece4d0', cap: '#8a2a22' }, feet: { kind: 'ottomanBoot', color: '#5a3a22' } },
      { label: 'Green tunic', top: { kind: 'tunic', color: '#3a5a32' }, bottom: { kind: 'pants', color: '#2a2622' }, head: { kind: 'turban', color: '#ece4d0', cap: '#3a5a32' }, feet: { kind: 'ottomanBoot', color: '#5a3a22' } },
      { label: 'Undyed tunic, red cap', top: { kind: 'tunic', color: '#c8bc9e' }, bottom: { kind: 'pants', color: '#3a2a22' }, head: { kind: 'turban', color: '#b3161b', cap: '#b3161b' }, feet: { kind: 'ottomanBoot', color: '#3a2416' } },
    ],
  },
  janissary: {
    skill: 0.5,
    faction: 'ottomans',
    label: 'Ottoman — Janissary', movement: 'good', fists: 'bare',
    // The kılıç (WEAPONS.kilij), the regiments' sword in the field: the gunner's when he has fired, the yatagan man's when his is lost.
    sidearm: 'kilij',
    spare: 'dagger',
    courage: 0.15,
    // An army's Janissaries in the chichak (the first three: OUTFIT_SETS.janissary `chichak`); the börk is the builder's choice.
    picked: [0, 1, 2],
    designs: [
      // The pointed chichak over the dolama: its gilt band and finial, the nasal and a mail aventail (issued from the
      // regiments' armouries for a siege or a field battle).
      { label: 'Blue dolama, chichak', top: { kind: 'longsleeve', color: '#2a3a6a' }, bottom: { kind: 'pants', color: '#8a1418' }, armor: { kind: 'dolama', color: '#2a3a6a', cloth: '#2a3a6a', cloth2: '#1c2850', lace: '#b3161b' }, head: { kind: 'chichak', color: '#9aa0a8', gold: '#d6a743' }, feet: { kind: 'ottomanBoot', color: '#b08a2a' } },
      { label: 'Red dolama, chichak', top: { kind: 'longsleeve', color: '#8a1418' }, bottom: { kind: 'pants', color: '#2a3a6a' }, armor: { kind: 'dolama', color: '#8a1418', cloth: '#8a1418', cloth2: '#5a0e10', lace: '#2a3a6a' }, head: { kind: 'chichak', color: '#9aa0a8', gold: '#d6a743' }, feet: { kind: 'ottomanBoot', color: '#b08a2a' } },
      { label: 'Green dolama, chichak', top: { kind: 'longsleeve', color: '#2f5a3a' }, bottom: { kind: 'pants', color: '#e4dcc8' }, armor: { kind: 'dolama', color: '#2f5a3a', cloth: '#2f5a3a', cloth2: '#1c3a24', lace: '#8a1418' }, head: { kind: 'chichak', color: '#9aa0a8', gold: '#d6a743' }, feet: { kind: 'ottomanBoot', color: '#8a1418' } },
      { label: 'Blue dolama', top: { kind: 'longsleeve', color: '#2a3a6a' }, bottom: { kind: 'pants', color: '#8a1418' }, armor: { kind: 'dolama', color: '#2a3a6a', cloth: '#2a3a6a', cloth2: '#1c2850', lace: '#b3161b' }, head: { kind: 'bork', color: '#f0ece4', gold: '#d6a743' }, feet: { kind: 'ottomanBoot', color: '#b08a2a' } },
      { label: 'Red dolama', top: { kind: 'longsleeve', color: '#8a1418' }, bottom: { kind: 'pants', color: '#2a3a6a' }, armor: { kind: 'dolama', color: '#8a1418', cloth: '#8a1418', cloth2: '#5a0e10', lace: '#2a3a6a' }, head: { kind: 'bork', color: '#f0ece4', gold: '#d6a743' }, feet: { kind: 'ottomanBoot', color: '#b08a2a' } },
      { label: 'Green dolama', top: { kind: 'longsleeve', color: '#2f5a3a' }, bottom: { kind: 'pants', color: '#e4dcc8' }, armor: { kind: 'dolama', color: '#2f5a3a', cloth: '#2f5a3a', cloth2: '#1c3a24', lace: '#8a1418' }, head: { kind: 'bork', color: '#f0ece4', gold: '#d6a743' }, feet: { kind: 'ottomanBoot', color: '#8a1418' } },
    ],
  },
  // Mail-and-plate (krug): rows of small plates riveted into a mail shirt,
  // mail to the thighs, iron vambraces, and the turban helmet (chichak); or
  // the great plates of the 16th century linked by bands of mail: the krug
  // of a round domed plate over the belly with plates at the breast, back and
  // sides (`krugDisc`), or the bekhter's rows of narrow plates down the chest
  // buckled shut, laminated shoulders (`bekhter`).
  ottomanHeavy: {
    // Rides (the sipahi: the Sultan's horsemen, on Turkoman horses: horses.js turkoman).
    horse: 'turkoman',
    skill: 0.6,
    faction: 'ottomans',
    label: 'Ottoman — mail and plate', movement: 'good', fists: 'bare',
    // The sipahi's kılıç at the saddle (WEAPONS.kilij), drawn when the mace is lost.
    sidearm: 'kilij',
    // Armour at 0.55 of its old weight (was 0.3): krug and chichak: ~12 kg on a 74 kg man (a mail-and-plate shirt ~10–12 kg).
    extraMass: 0.165,
    // Mail-and-plate: cut 0.98, the rings and plates proof against most edges; pierce 0.8 (PIERCE_SCALE: mail and plate, the
    // rings between the plates wider than the Cuman's): the plates over the vitals stop a point and the mail between them holds it as mail does; blunt 0.42
    // (was 0.5): mail and its padding spread a blow poorly, the mail moving with it. The chichak (uniform) the same.
    protection: { blunt: 0.42, cut: 0.98, pierce: 0.8, bullet: { head: 0.3, torso: 0.4, limb: 0.2 } },
    // Mail-and-plate (krug): between the plates and wherever they part, the mail they are set in.
    gaps: { mail: 'all' },
    courage: 0.3,
    designs: [
      { label: 'Steel, red kaftan', top: { kind: 'longsleeve', color: '#8a1418' }, bottom: { kind: 'pants', color: '#3a1012' }, armor: { kind: 'krug', color: '#a7adb6' }, head: { kind: 'chichak', design: 'turban', color: '#a7adb6', gold: '#d6a743' }, feet: { kind: 'ottomanBoot', color: '#b08a2a' } },
      { label: 'Gilt, blue kaftan', top: { kind: 'longsleeve', color: '#2a3a6a' }, bottom: { kind: 'pants', color: '#1c2238' }, armor: { kind: 'krug', color: '#b8a066' }, head: { kind: 'chichak', color: '#b8a066', gold: '#d6a743' }, feet: { kind: 'ottomanBoot', color: '#5a3a22' } },
      { label: 'Dark steel, green kaftan', top: { kind: 'longsleeve', color: '#2f5a3a' }, bottom: { kind: 'pants', color: '#1c2a20' }, armor: { kind: 'krug', color: '#6a6d73' }, head: { kind: 'chichak', color: '#6a6d73', gold: '#b8a066', design: 'turban' }, feet: { kind: 'ottomanBoot', color: '#3a2416' } },
      // The krug of great plates (Askeri Müze; the Met's 'Shirt of Mail and Plate' of the 16th century): the round domed
      // plate over the belly with its boss, plates at the breast, back and sides, all joined by bands of heavy rings; a
      // long mail skirt, plate shoulder pieces; gilt inscriptions (`gold`) round the plates' borders.
      { label: 'Krug: round plate in mail, crimson kaftan', top: { kind: 'longsleeve', color: '#7a1418' }, bottom: { kind: 'pants', color: '#2a1012' }, armor: { kind: 'krugDisc', color: '#9a9ea6', mail: '#55585e', gold: '#c9a23a' }, head: { kind: 'chichak', color: '#9a9ea6', gold: '#c9a23a', mail: '#55585e' }, feet: { kind: 'ottomanBoot', color: '#b08a2a' } },
      // The bekhter (the Ottoman and Persian kind): rows of narrow plates down the chest and back, inscribed in gilt, joined
      // by mail and buckled shut down the front with leather straps; laminated shoulder plates; a round boss on the belt.
      { label: 'Bekhter: plates in rows, blue kaftan', top: { kind: 'longsleeve', color: '#1c2a4a' }, bottom: { kind: 'pants', color: '#1a1a22' }, armor: { kind: 'bekhter', color: '#a4a9b2', mail: '#5a5d63', gold: '#c9a23a', leather: '#2a1c14' }, head: { kind: 'chichak', color: '#a4a9b2', gold: '#c9a23a', mail: '#5a5d63' }, feet: { kind: 'ottomanBoot', color: '#2a1c14' } },
    ],
  },
  // An alp of Osman's gazi band, c. 1300, a legend of an earlier age (not in
  // the levels): a mail hauberk with round mirror plates laced over the
  // breast and back, a conical helmet with a mail aventail and a turban
  // wound round it.
  gaziAlp: {
    // Trained: a frontier raider of a warrior band (`skill`: OUTFITS' tiers).
    skill: 0.7,
    // Frenzied (gearTraits `frenzy`, ai.js AI.hesitation, AI.rage): a man of the holy war goes in without the pause at the
    // edge of reach that holds most men, and a comrade cut down beside him can send him at the killer.
    frenzy: true,
    // Rides (the gazi raiders rode Turkoman horses).
    horse: 'turkoman',
    faction: 'ottomans',
    label: 'Alp — Osman\'s gazi', movement: 'good', fists: 'bare',
    // The kılıç at his belt, the gazi's long curved sword (WEAPONS.kilij).
    sidearm: 'kilij',
    // Armour at 0.55 of its old weight (was 0.28): hauberk and helmet: ~11 kg on a 74 kg man (a mail hauberk ~10–12 kg).
    extraMass: 0.154,
    // A mail hauberk with mirror plates over the breast and back (`mailMirror`): cut 0.94 (was 0.9) and pierce 0.7 (PIERCE_SCALE: mail 0.65, the mirrors a little over it):
    // the plates over the vitals stop a point, the mail between and round them turns an edge; blunt 0.38 (was 0.45): mail and
    // its padding spread a blow poorly, moving with it. The helmet (uniform) the same.
    protection: { blunt: 0.38, cut: 0.94, pierce: 0.7, bullet: { head: 0.3, torso: 0.25, limb: 0.2 } },
    // A mail hauberk and aventail: a gap meets mail.
    gaps: { mail: 'all' },
    courage: 0.35,
    designs: [
      { label: 'Mail, green coat', top: { kind: 'longsleeve', color: '#2f5a3a' }, bottom: { kind: 'pants', color: '#3a2a22' }, armor: { kind: 'mailMirror', color: '#8d9097', mail: '#6a6d73', gold: '#b8a066' }, head: { kind: 'chichak', color: '#8d9097', gold: '#b8a066', turban: '#ece4d0', mail: '#6a6d73' }, feet: { kind: 'ottomanBoot', color: '#5a3a22' } },
      { label: 'Mail, red coat', top: { kind: 'longsleeve', color: '#7a1418' }, bottom: { kind: 'pants', color: '#2a2622' }, armor: { kind: 'mailMirror', color: '#8d9097', mail: '#6a6d73', gold: '#b8a066' }, head: { kind: 'chichak', color: '#8d9097', gold: '#b8a066', turban: '#e8dcc0', mail: '#6a6d73' }, feet: { kind: 'ottomanBoot', color: '#3a2416' } },
      // The order's light horse (factions.js optimal; OUTFIT_SETS gaziAlp `order`): the same mail and open helmet, no turban, a black coat.
      { label: 'Order light horse, black coat', chosen: true, top: { kind: 'longsleeve', color: '#1c1c20' }, bottom: { kind: 'pants', color: '#2a2622' }, armor: { kind: 'mailMirror', color: '#8d9097', mail: '#6a6d73', gold: '#d8d2c4' }, head: { kind: 'chichak', color: '#8d9097', gold: '#d8d2c4', mail: '#6a6d73' }, feet: { kind: 'compactBoot', color: '#1c1c20' } },
    ],
  },
  // Salah ad-Din Yusuf ibn Ayyub (1137–1193), as the Ayyubid and Syrian
  // pictures of his century show a sultan armed: a mail hauberk (zardiyya)
  // to the knee, over it the kazaghand (a coat of mail sewn between padded
  // layers, faced with silk, its sleeves to the elbow with tiraz bands of
  // gold), the emir's belt of gilt plaques (mintaqa) and a silk sash; a
  // pointed iron helmet of riveted segments on a quilted cap, a mail
  // aventail over the neck, a turban wound round its foot; riding boots. A
  // legend of an earlier age (not in the levels): the faction's flagship.
  // So: two layers of mail and the padding between them turn an edge well
  // and a point fairly (rings part to it, the quilting holds it), and take
  // more of a blow than bare mail, not much (it moves with the body); the
  // head guarded by steel over quilting and the turban's wraps, the face
  // open; the shins only in boot leather.
  saladin: {
    // Trained: a sultan's mamluk household (`skill`: OUTFITS' tiers).
    skill: 0.8,
    // Rides (Saladin's Arab horses).
    horse: 'arabian',
    faction: 'ottomans',
    // No `family`: never dealt at random (the flagship's own, too detailed for a crowd).
    label: 'Saladin — kazaghand over mail, turban helmet', movement: 'good', fists: 'bare',
    // The horseman's mace (dabbus) at the saddle, the Ayyubid emir's second weapon.
    sidearm: 'mace',
    // Hauberk ~10 kg, kazaghand ~7 kg, helmet and aventail ~2.5 kg: ~0.3 of a 67 kg man.
    // Armour at 0.55 of its old weight (was 0.3): hauberk ~10 kg, kazaghand ~7 kg, helmet and aventail ~2.5 kg were ~0.3 of a 67 kg man; at 0.55, ~11 kg.
    extraMass: 0.165,
    // The turban wound round the helmet: another man's head stays outside it in a clinch.
    headBulk: 1.25,
    // Two layers of mail: cut 0.94 (was 0.9), blunt 0.35 (was 0.4); pierce 0.75 on the trunk (PIERCE_SCALE: one mail 0.65): the second layer of
    // rings and the quilting between them hold a point the first parts to, though mail and padding spread a blow poorly.
    // The steel helmet is not mail: only the sultanates' cut up and blunt down (0.6 → 0.53, 0.92 → 0.95); the boots'
    // leather by the same.
    protection: {
      blunt: 0.35, cut: 0.94, pierce: 0.75, bullet: { head: 0.3, torso: 0.3, limb: 0.15 },
      regions: {
        head: { blunt: 0.53, cut: 0.95, pierce: 0.75, deflects: true },
        Shank: { blunt: 0.09, cut: 0.37, pierce: 0.15 },
      },
    },
    // Two layers of mail and the aventail: a gap meets mail.
    gaps: { mail: 'all' },
    // The sipahi's Turkman turban helmet (ottomanHeavy's): a tall pointed bowl, the turban wound round it, a mail veil over the face.
    helmet: { mass: 2.4, padding: 0.65, curve: 0.88, face: 'closed', hold: 'half' },
    courage: 0.4,
    designs: [
      // Saladin's own colour: the yellow of the Ayyubid banners.
      saladinDesign('Ayyubid yellow', { silk: '#c8a23a', trim: '#8a1e1a', robe: '#e8dcc0' }),
      // Black, the Abbasid caliph's colour, in which the caliph's robes of honour came to him.
      saladinDesign('Abbasid black', { silk: '#1e1c1e', trim: '#c9a23a', robe: '#e8dcc0' }),
      saladinDesign('Crimson and green', { silk: '#7e1a1e', trim: '#2f5a3a', robe: '#d8cfb8' }),
    ],
  },
  // A Chinese martial artist's silk suit (tai chi, kung fu): loose jacket and
  // trousers, cloth shoes. No protection; it moves.
  kungfu: {
    faction: 'chinese',
    label: 'Kung fu suit', movement: 'excellent', fists: 'bare',
    palette: [['white', 'white'], ['black', 'black'], ['navy', 'black'], ['wine', 'black']],
    designs: [
      { label: 'Silk suit', top: { kind: 'flannel', color: '#e8e4d8' }, bottom: { kind: 'pants', color: '#e8e4d8' }, feet: { kind: 'clothBoot', color: '#161616' } },
      // The black high-collared student's tunic of the 1910s, as the films of the 1970s dressed their fighters.
      { label: 'Student tunic', top: { kind: 'flannel', color: '#121214' }, bottom: { kind: 'pants', color: '#121214' }, feet: { kind: 'clothBoot', color: '#0c0c0c' } },
    ],
  },
  // A Shaolin monk: the robe, leggings bound at the shin, the head shaven.
  monk: {
    faction: 'chinese',
    label: 'Shaolin monk', movement: 'excellent', fists: 'bare',
    palette: [['ochre', 'brown'], ['grey', 'grey'], ['rust', 'brown']],
    designs: [
      { label: 'Robe', top: { kind: 'tunic', color: '#c47a1e' }, bottom: { kind: 'pants', color: '#6a4428' }, feet: { kind: 'clothBoot', color: '#2a2622' }, hair: 'bald' },
    ],
  },
  // A taekwondo dobok: the white uniform, a black belt, bare feet.
  dobok: {
    faction: 'ring',
    label: 'Taekwondo dobok', movement: 'excellent', fists: 'bare',
    designs: [
      // World Taekwondo's dobok: a white V-neck jacket to the hip, its collar black for a dan holder, white trousers; the
      // black belt wrapped twice and knotted square in front, its ends hanging.
      { label: 'Dobok', top: { kind: 'dobok', color: '#f2f2f0', trim: '#141416' }, bottom: { kind: 'pants', color: '#f2f2f0', trim: '#141416' }, feet: { kind: 'bare' }, belt: '#141416', extras: [{ kind: 'sashEnds', color: '#141416', middle: true }] },
    ],
  },
  // A judogi: the heavy double-woven jacket made to be gripped and thrown in, white or blue, bare feet.
  judogi: {
    faction: 'ring',
    label: 'Judogi', movement: 'excellent', fists: 'bare',
    designs: [
      // (IJF rules: the jacket covers the buttocks, the sleeves the wrist bone, the lapel up to 1 cm thick and 4 cm wide, crossed
      // left over right; the trousers clear the ankle bone; a black belt knotted square in front.)
      { label: 'White', top: { kind: 'gi', color: '#f0efe8', trim: '#e2e0d6' }, bottom: { kind: 'pants', color: '#f0efe8', trim: '#141416' }, feet: { kind: 'bare' }, belt: '#141416', extras: [{ kind: 'sashEnds', color: '#141416', middle: true }] },
      { label: 'Blue', top: { kind: 'gi', color: '#1f3f8a', trim: '#1a3576' }, bottom: { kind: 'pants', color: '#1f3f8a', trim: '#141416' }, feet: { kind: 'bare' }, belt: '#141416', extras: [{ kind: 'sashEnds', color: '#141416', middle: true }] },
    ],
  },
  // A conquistador of the 1510s–20s: a steel breastplate with mail sleeves
  // and collar under a morion; a doublet and breeches. Proof against most
  // cuts and points; a gun's ball goes through it unless it is proofed.
  conquistadorPlate: {
    // Trained: veterans of the Italian wars (`skill`: OUTFITS' tiers).
    skill: 0.6,
    // Rides (the conquistadors' Andalusian horses).
    horse: 'warhorse',
    faction: 'knights', plated: true,
    label: 'Conquistador — breastplate', family: 'conquistador', movement: 'good', fists: 'bare',
    // The breastplate is curved (the globose breast of the 15th c., the peascod of the 16th): a blow or an arrow not square on it glances.
    breastplate: 0.8,
    sidearm: 'espada',
    spare: 'dagger',
    // Armour at 0.55 of its old weight (was 0.3): breastplate, mail sleeves and morion: ~13 kg on a 78–90 kg man (real ~10–14 kg).
    extraMass: 0.165,
    // A breastplate over the torso: blunt 0.55, cut 1 (was 0.92: solid plate is proof against an edge, as the harness's), pierce 0.95 and turning a blade or an arrow
    // (`deflects`), plate's (PIERCE_SCALE); the morion as it was; the arms in mail sleeves (pierce 0.65, mail's), the legs in breeches and boots, less than the trunk (were all as the body).
    protection: {
      blunt: 0.55, cut: 1, pierce: 0.95, bullet: { head: 0.4, torso: 0.55, limb: 0 },
      regions: {
        head: { blunt: 0.5, cut: 0.9, pierce: 0.8 },
        torso: { blunt: 0.55, cut: 1, pierce: 0.95, deflects: true },
        UpperArm: { blunt: 0.25, cut: 0.8, pierce: 0.65 },
        Forearm: { blunt: 0.25, cut: 0.8, pierce: 0.65 },
        // (Breeches and riding boots, worn: not armour pieces in the table.)
        Thigh: { blunt: 0.1, cut: 0.25, pierce: 0.1, worn: true },
        Shank: { blunt: 0.1, cut: 0.25, pierce: 0.1, worn: true },
      },
    },
    // Mail under the breastplate's gaps where the kit has it: the mail sleeves at the armpits and the elbows, the mail collar
    // at the throat (as its description: the breeches at the groin are cloth).
    gaps: { mail: ['armpit', 'elbow', 'neck'] },
    courage: 0.35,
    designs: [
      conquistadorDesign('Black doublet', '#1c1c20', '#3a2a22', 'morion'),
      conquistadorDesign('Crimson doublet', '#7a1a22', '#2a2622', 'morion'),
      conquistadorDesign('Yellow doublet', '#b8922e', '#3a2a22', 'cabasset'),
      // The Dutch East India Company's pikemen of the 1660s: breastplate and a pot helmet.
      conquistadorDesign('VOC pikeman', '#3a3a40', '#2a2622', 'potHelmet', '#d06a1a'),
      conquistadorDesign('Russet doublet', '#6a3a22', '#2a2622', 'cabasset'),
      // Kirbisity's (factions.js optimal; the user's concept art and calls, 2026-12-03: black cloth and black leather, polished
      // and etched steel, gold trim; every garment cut close, `fit: 'tight'`, nothing that flutters). Only its men wear them
      // (`chosen`).
      // - The pikeman (delta; OUTFIT_SETS conquistadorPlate `order`): the proof breastplate and tassets over mail sleeves and a
      //   black doublet, skin-tight black leather leggings and ankle boots, the etched morion and its black plume.
      (() => {
        const design = conquistadorDesign('Kirbisity pikeman, black', '#16161a', '#101012', 'morion', '#16161a');
        return { ...design, chosen: true, fit: 'tight', bottom: { kind: 'tights', color: '#101012', stuff: 'leather' }, armor: { ...design.armor, color: '#454a53', gold: '#d4a640' }, head: { ...design.head, color: '#3a3f48', plume: '#121214' }, feet: { kind: 'compactBoot', color: '#101012' } };
      })(),
      // - The light horseman (gamma; `orderLight`): mail coif, sleeves and chausses; the black studded brigandine over it, its
      //   rivets gilt; the small proof breastplate over that; laminated spaulders, plate knees and greaves over skin-tight
      //   black leather leggings and ankle boots; the sallet and bevor.
      { label: 'Kirbisity light horse, mail, brigandine and breast', chosen: true, fit: 'tight', top: { kind: 'longsleeve', color: '#16161a' }, bottom: { kind: 'tights', color: '#101012', stuff: 'leather' }, armor: { kind: 'orderLight', color: '#454a53', mail: '#8d9097', cloth: '#16161a', cloth2: '#16161a', steel: '#454a53', leather: '#141416', gold: '#d4a640' }, head: { kind: 'kettleHat', design: 'c', color: '#3a3f48', brim: 1.8, coif: true }, feet: { kind: 'compactBoot', color: '#101012' } },
      // - The lay brother (epsilon; `orderVest`): the small etched breastplate on black leather straps over a fitted black
      //   wool doublet and the close linen shirt (off-white, as the art has it), skin-tight black leather leggings and ankle
      //   boots, the polished morion with a black plume.
      { label: 'Kirbisity lay brother, small breast and morion', chosen: true, fit: 'tight', top: { kind: 'longsleeve', color: '#e6dfcf' }, bottom: { kind: 'tights', color: '#101012', stuff: 'leather' }, armor: { kind: 'orderVest', color: '#454a53', cloth: '#16161a', cloth2: '#16161a', leather: '#141416', gold: '#d4a640' }, head: { kind: 'morion', color: '#3a3f48', plume: '#121214' }, feet: { kind: 'compactBoot', color: '#101012' } },
    ],
  },
  // A conquistador in escaupil: the quilted cotton armour taken from the
  // Mexica, good against obsidian and arrows, under a morion or cabasset.
  conquistadorQuilted: {
    // Trained: veterans of the Caribbean and Mexico (`skill`: OUTFITS' tiers).
    skill: 0.5,
    faction: 'knights',
    label: 'Conquistador — escaupil', family: 'conquistador', movement: 'good', fists: 'bare',
    sidearm: 'espada',
    spare: 'dagger',
    // Armour at 0.55 of its old weight (was 0.14): escaupil and helmet: ~6.5 kg on an 85 kg man.
    extraMass: 0.077,
    protection: { blunt: 0.3, cut: 0.6, pierce: 0.5, bullet: { head: 0.35, torso: 0.15, limb: 0.05 } },
    courage: 0.3,
    designs: [
      escaupilDesign('Undyed escaupil', '#d8cfb8', '#3a2a22', 'morion'),
      escaupilDesign('Escaupil, red sleeves', '#d8cfb8', '#7a1a22', 'cabasset'),
      escaupilDesign('Grey escaupil', '#a8a49a', '#2a2622', 'morion'),
      // A VOC musketeer of the 1660s: a buff coat, an orange sash, a broad felt hat.
      { label: 'VOC musketeer', top: { kind: 'longsleeve', color: '#b08a5a' }, bottom: { kind: 'pants', color: '#2a2622' }, armor: { kind: 'escaupil', color: '#b08a5a', cloth: '#b08a5a', cloth2: '#d06a1a' }, head: { kind: 'feltHat', color: '#1c1c20', plume: '#d06a1a' }, feet: { kind: 'compactBoot', color: '#2a1d14' } },
      escaupilDesign('Escaupil, blue sleeves', '#d8cfb8', '#22356a', 'cabasset'),
    ],
  },
  // ---- The battle maps of 1415: Agincourt ----
  // An English or Welsh archer of Henry V's army: a padded jack (linen or fustian stuffed and quilted, a dozen
  // layers or more: proof against a spent arrow and a glancing cut, not against a blow), in the livery colours a
  // company was clothed in, hose, and a kettle hat or a sallet, or nothing (many fought bareheaded, and some barefoot
  // in the mud). Light and free: the archers ran in among the French men-at-arms. At his belt a falchion or a
  // short sword (`sidearm`); a lead mallet for the stakes, and a dagger.
  archer: {
    // Trained: trained to the bow, not to the hand-stroke (`skill`: OUTFITS' tiers).
    skill: 0.35,
    faction: 'knights',
    label: 'Archer — padded jack', movement: 'excellent', fists: 'bare',
    sidearm: 'shortSword',
    // Armour at 0.55 of its old weight (was 0.08): a padded jack: ~3.5 kg.
    extraMass: 0.044,
    protection: { blunt: 0.2, cut: 0.45, pierce: 0.3, bullet: { head: 0.1, torso: 0.08, limb: 0 } },
    courage: 0.3,
    designs: [
      { label: 'White jack, kettle hat', top: { kind: 'longsleeve', color: '#d8d0bc' }, bottom: { kind: 'tights', color: '#5a2a22' }, armor: { kind: 'escaupil', color: '#d2c8b0', cloth: '#d2c8b0', cloth2: '#b8ad94' }, head: { kind: 'kettleHat', design: 'a', color: '#8a8e95', brim: 1.7 }, feet: { kind: 'turnshoe', color: '#2a1d14' } },
      { label: 'Russet jack, bare head', top: { kind: 'longsleeve', color: '#7a4a2a' }, bottom: { kind: 'tights', color: '#3a3326' }, armor: { kind: 'escaupil', color: '#8a5a36', cloth: '#8a5a36', cloth2: '#6e4628' }, head: null, feet: { kind: 'turnshoe', color: '#2a1d14' } },
      { label: 'Green-and-white livery', top: { kind: 'longsleeve', color: '#2f5a32' }, bottom: { kind: 'tights', color: '#d8d0bc' }, armor: { kind: 'escaupil', color: '#d2c8b0', cloth: '#d2c8b0', cloth2: '#2f5a32' }, head: { kind: 'kettleHat', design: 'a', color: '#7d8087', brim: 1.85 }, feet: { kind: 'turnshoe', color: '#2a1d14' } },
      { label: 'Red jack, sallet', top: { kind: 'longsleeve', color: '#8a2a22' }, bottom: { kind: 'tights', color: '#2a2622' }, armor: { kind: 'escaupil', color: '#9a3a2c', cloth: '#9a3a2c', cloth2: '#7a2a20' }, head: { kind: 'kettleHat', design: 'c', bevor: false, color: '#9aa0a8', brim: 1.55, tall: true }, feet: { kind: 'turnshoe', color: '#2a1d14' } },
      // The order's lay brothers (factions.js optimal; OUTFIT_SETS archer `order`): an undyed jack and an iron cap.
      { label: 'Order jack, iron cap', chosen: true, top: { kind: 'longsleeve', color: '#1c1c20' }, bottom: { kind: 'tights', color: '#2a2622' }, armor: { kind: 'escaupil', color: '#d2ccbc', cloth: '#d2ccbc', cloth2: '#1c1c20' }, head: { kind: 'kettleHat', design: 'a', color: '#7d8087', brim: 1.6 }, feet: { kind: 'turnshoe', color: '#2a1d14' } },
    ],
  },
  // ---- Level Mode (Dunnottar): kits no random deal and no picker offers (`levelOnly`) ----
  // The Forgers' operative: a padded gambeson over a dark arming doublet, hose and boots, the head bare.
  // Light and quiet: some cut and point protection from the quilting, none against a blow.
  forger: {
    levelOnly: true,
    faction: 'knights',
    label: 'Forger — gambeson', movement: 'excellent', fists: 'bare',
    sidearm: 'dagger',
    // Armour at 0.55 of its old weight (was 0.1): a gambeson: ~4 kg.
    extraMass: 0.055,
    // Pierce 0.3, a padded coat's (PIERCE_SCALE).
    protection: { blunt: 0.2, cut: 0.4, pierce: 0.3, bullet: { head: 0, torso: 0.05, limb: 0 } },
    courage: 0.4,
    designs: [
      { label: 'Storm-grey gambeson', top: { kind: 'longsleeve', color: '#2f3438' }, bottom: { kind: 'pants', color: '#26282a' }, armor: { kind: 'escaupil', color: '#6a6446', cloth: '#6a6446', cloth2: '#4a452f' }, head: null, feet: { kind: 'turnshoe', color: '#2a1d14' } },
    ],
  },
  // The garrison's levy: a quilted jack and a kettle hat, the cheapest kit a lord could issue.
  levy: {
    // Trained: a few weeks' drill (`skill`: OUTFITS' tiers).
    skill: 0.2,
    levelOnly: true,
    faction: 'knights',
    label: 'Levy — quilted jack', movement: 'good', fists: 'bare',
    sidearm: 'dagger',
    // Armour at 0.55 of its old weight (was 0.06): a quilted jack and kettle hat: ~2.5 kg.
    extraMass: 0.033,
    // A garrison's quilted jack: blunt 0.16 (was 0.12), the padding takes a blow; cut 0.22 and pierce 0.1 (were 0.25 and
    // 0.12), cheap thin quilting. The kettle hat, steel: better against an edge and a blow (was as the jack).
    protection: { blunt: 0.16, cut: 0.22, pierce: 0.1, bullet: { head: 0.1, torso: 0.05, limb: 0 }, regions: { head: { blunt: 0.45, cut: 0.85, pierce: 0.55 } } },
    courage: 0.05,
    designs: [
      { label: 'Faded jack', top: { kind: 'longsleeve', color: '#6a5a46' }, bottom: { kind: 'pants', color: '#3a3326' }, armor: { kind: 'escaupil', color: '#8a7b62', cloth: '#8a7b62', cloth2: '#6b5e49' }, head: { kind: 'kettleHat', design: 'a', color: '#7d8087', brim: 1.7 }, feet: { kind: 'turnshoe', color: '#2a1d14' } },
      { label: 'Wool-stained jack', top: { kind: 'longsleeve', color: '#4a4a52' }, bottom: { kind: 'pants', color: '#2a2622' }, armor: { kind: 'escaupil', color: '#6e6a5a', cloth: '#6e6a5a', cloth2: '#524f43' }, head: { kind: 'kettleHat', design: 'b', color: '#6a6d74', brim: 1.8 }, feet: { kind: 'turnshoe', color: '#2a1d14' } },
    ],
  },
  // A Mexica warrior: the ichcahuipilli (quilted cotton armour, soaked in
  // brine), a loincloth, sandals, a feathered band. Little against steel.
  mexicaWarrior: {
    // Trained: schooled for war from boyhood (the telpochcalli), a commoner's (`skill`: OUTFITS' tiers).
    skill: 0.4,
    faction: 'mexica',
    label: 'Mexica — warrior', family: 'mexica', movement: 'excellent', fists: 'bare',
    sidearm: 'macuahuitl',
    // Armour at 0.55 of its old weight (was 0.08): the ichcahuipilli: ~3 kg on a 75 kg man.
    extraMass: 0.044,
    // Pierce 0.3, quilted cotton (PIERCE_SCALE).
    protection: { blunt: 0.2, cut: 0.2, pierce: 0.3, bullet: { head: 0, torso: 0.05, limb: 0 } },
    courage: 0.3,
    designs: [
      mexicaDesign('Ichcahuipilli, quetzal band', '#ece4d0', '#1f8a5a'),
      mexicaDesign('Ichcahuipilli, red band', '#ece4d0', '#b3161b'),
      mexicaDesign('Ichcahuipilli, blue band', '#e0d8c4', '#2a5aa8'),
      mexicaDesign('Ichcahuipilli, yellow band', '#e8e0cc', '#d6a743'),
      mexicaDesign('Ichcahuipilli, plain', '#d8cfb8', null),
    ],
  },
  // The Mexica's elite orders: the tlahuiztli suit over the cotton armour,
  // jaguar skin or eagle feathers, and a carved wooden helmet: a jaguar's
  // open jaws, an eagle's beak. A little better kept; prized captives.
  mexicaElite: {
    // Trained: the jaguar and eagle orders: proven in captures (`skill`: OUTFITS' tiers).
    skill: 0.75,
    faction: 'mexica',
    label: 'Mexica — jaguar and eagle', family: 'mexica', movement: 'excellent', fists: 'bare',
    sidearm: 'macuahuitl',
    // Armour at 0.55 of its old weight (was 0.12): the tlahuiztli, cotton armour and wooden helmet: ~4.5 kg on a 69 kg man.
    extraMass: 0.066,
    // Pierce 0.3, quilted cotton (PIERCE_SCALE).
    protection: { blunt: 0.2, cut: 0.2, pierce: 0.3, bullet: { head: 0.1, torso: 0.05, limb: 0 } },
    courage: 0.45,
    designs: [
      { label: 'Jaguar warrior', top: { kind: 'longsleeve', color: '#c8902e' }, bottom: { kind: 'pants', color: '#c8902e' }, armor: { kind: 'jaguarSuit', color: '#c8902e', cloth: '#c8902e', cloth2: '#2a1d14' }, head: { kind: 'jaguarHelm', color: '#c8902e' }, feet: { kind: 'sandal', color: '#5a3a22' } },
      { label: 'Eagle warrior', top: { kind: 'longsleeve', color: '#ece4d0' }, bottom: { kind: 'pants', color: '#6a4428' }, armor: { kind: 'featherSuit', color: '#ece4d0', cloth: '#ece4d0', cloth2: '#6a4428' }, head: { kind: 'eagleHelm', color: '#ece4d0' }, feet: { kind: 'sandal', color: '#5a3a22' } },
      { label: 'Black jaguar', top: { kind: 'longsleeve', color: '#2a2622' }, bottom: { kind: 'pants', color: '#2a2622' }, armor: { kind: 'jaguarSuit', color: '#2a2622', cloth: '#2a2622', cloth2: '#0f0f0f' }, head: { kind: 'jaguarHelm', color: '#2a2622' }, feet: { kind: 'sandal', color: '#5a3a22' } },
      { label: 'Brown eagle', top: { kind: 'longsleeve', color: '#8a5a32' }, bottom: { kind: 'pants', color: '#4a3020' }, armor: { kind: 'featherSuit', color: '#8a5a32', cloth: '#8a5a32', cloth2: '#ece4d0' }, head: { kind: 'eagleHelm', color: '#8a5a32' }, feet: { kind: 'sandal', color: '#5a3a22' } },
      { label: 'Red jaguar', top: { kind: 'longsleeve', color: '#a8401e' }, bottom: { kind: 'pants', color: '#a8401e' }, armor: { kind: 'jaguarSuit', color: '#a8401e', cloth: '#d08a2e', cloth2: '#2a1d14' }, head: { kind: 'jaguarHelm', color: '#d08a2e' }, feet: { kind: 'sandal', color: '#5a3a22' } },
    ],
  },
  // Atahualpa's people at Cajamarca, 16 November 1532: by his order they came
  // into the square without their arms (the chroniclers have some with slings
  // and small maces under their tunics), in their finest, singing, sweeping
  // the way before the litter. No armour of any kind: cloth over the body.
  // The commons (`incaUncu`): bearers, sweepers, attendants, in the plain uncu
  // or the checkerboard the Inca gave his guards; the lords (`incaNoble`):
  // the orejones of the Inca's own lineage, in the tocapu-banded uncu with the
  // gold earspools, the Sapa Inca alone in the royal tocapu (a design of its
  // own, `special`: not dealt to another). They never saw a horse or a gun
  // before that year (FACTIONS inca `strangers`).
  incaUncu: {
    // Trained: bearers and attendants, come unarmed (`skill`: OUTFITS' tiers).
    skill: 0.1,
    faction: 'inca',
    label: 'Inca — uncu', family: 'inca', movement: 'excellent', fists: 'bare',
    // Armour at 0.55 of its old weight (was 0.02): a tunic: ~1 kg.
    extraMass: 0.011,
    protection: { blunt: 0.04, cut: 0.05, pierce: 0.03, bullet: { head: 0, torso: 0, limb: 0 } },
    courage: 0.05,
    designs: [
      incaDesign('Undyed uncu', 'uncu', '#c8b89a', '#6a4428'),
      incaDesign('Brown uncu', 'uncu', '#6a4a32', '#d8cfb8', { cord: '#d8cfb8' }),
      incaDesign('Checkerboard uncu', 'uncuChecks', '#1c1c20', '#ece4d0', { cord2: '#d6a743' }),
      incaDesign('Red uncu', 'uncu', '#9a2a1e', '#ece4d0', { cord: '#d6a743' }),
      incaDesign('Checkerboard, gold cord', 'uncuChecks', '#1c1c20', '#ece4d0', { cord: '#b3161b', cord2: '#d6a743' }),
    ],
  },
  incaNoble: {
    // Trained: lords at a ceremony, not a war band (`skill`: OUTFITS' tiers).
    skill: 0.2,
    faction: 'inca',
    label: 'Inca — lord', family: 'inca', movement: 'excellent', fists: 'bare',
    // Armour at 0.55 of its old weight (was 0.03): a tunic and earspools: ~1 kg.
    extraMass: 0.0165,
    protection: { blunt: 0.04, cut: 0.05, pierce: 0.03, bullet: { head: 0, torso: 0, limb: 0 } },
    // The lords of the Inca's lineage held up the litter while their arms were cut from them (Xerez, Pedro Pizarro): bound to him, not to the fight.
    courage: 0.2,
    designs: [
      incaDesign('Red uncu, tocapu band', 'uncuTocapu', '#9a2a1e', '#ece4d0', { cord: '#d6a743', earspools: '#d6a743' }),
      incaDesign('Blue uncu, tocapu band', 'uncuTocapu', '#2a3f7a', '#ece4d0', { cord: '#b3161b', cord2: '#d6a743', earspools: '#d6a743' }),
      incaDesign('Checkerboard, red yoke', 'uncuChecks', '#1c1c20', '#ece4d0', { cord2: '#d6a743', earspools: '#d6a743' }),
      incaDesign('Brown uncu, tocapu band', 'uncuTocapu', '#6a4a32', '#d6a743', { cord: '#ece4d0', earspools: '#d6a743' }),
      // The Sapa Inca: the royal tocapu, the mascapaicha's red fringe, a cloak of fine vicuña.
      incaDesign('Sapa Inca', 'uncuRoyal', '#9a2a1e', '#ece4d0', { cord: '#b3161b', cord2: '#d6a743', earspools: '#d6a743', fringe: '#c41a1a', cloak: '#3a2a5a', special: true }),
    ],
  },
  // A rōnin: no lord, no armour; the kimono and hakama of the road, the kasa for a helmet.
  ronin: {
    skill: 0.85,
    faction: 'japanese',
    label: 'Rōnin', movement: 'excellent', fists: 'bare',
    sidearm: 'wakizashi',
    headgear: ['kasa'],
    defaultHeadgear: 'kasa',
    // A rōnin on the road: a black or dark indigo kosode cut close, the hakama, the straw sugegasa (the kasa), his two
    // swords through the sash. Unarmoured (the user's call, 2026-11-21; he wore a tatami-dō, a manchira, a hachi-gane and
    // kusari-kote hidden under the robe from 2026-11-09 till then): cloth alone, as the sword saint's (`kensei`).
    protection: { blunt: 0, cut: 0.05, pierce: 0, bullet: { head: 0, torso: 0, limb: 0 } },
    // Courage 0.85 (was 0.4): a samurai seldom turned from the man who answered his challenge
    // (nanori), whoever he was, and to run was the shame the war tales punish (Heike monogatari; Kōyō gunkan; Friday,
    // Samurai, Warfare and the State, 2004): less afraid everywhere (ai.js: fear × 1 − courage; nerve + courage). The user's call, 2026-11-08.
    courage: 0.85,
    designs: [
      roninDesign('Black kosode', { kosode: '#1d1d21', hakama: '#17171b', under: '#2e2e33', cord: '#3a3a40' }),
      roninDesign('Charcoal kosode', { kosode: '#34343a', hakama: '#222024', under: '#1a1a1e', cord: '#5a5650' }),
      roninDesign('Dark indigo kosode', { kosode: '#222a40', hakama: '#1f1f25', under: '#c9c2b0', cord: '#3e4a62' }),
      // The Akō rōnin's on the night of the raid (OUTFIT_SETS.ronin `raid`: the kikkō under it), not dealt to a rōnin at random.
      { ...roninDesign('Black raid coat', { kosode: '#141417', hakama: '#141417', under: '#2a2a30', cord: '#d8d2c2' }), chosen: true },
    ],
  },
  // Sōhei, the warrior monks: armoured as a samurai but for the helmet (the
  // hood is cloth: a cut through it is a cut), the naginata their weapon
  // and the katana at the hip; trained all their lives in the temple yards
  // (`skill`), and steadied by their faith (`courage`).
  sohei: {
    skill: 0.95,
    faction: 'japanese', plated: true,
    label: 'Sōhei — warrior monk', movement: 'good', fists: 'bare',
    sidearm: 'katana',
    // Armour at 0.55 of its old weight (was 0.3): a dō, sleeves and greaves: ~17 kg on a 100 kg man.
    extraMass: 0.165,
    protection: {
      // Blunt 0.6 (was 0.65), Japanese armour; the cloth hood and light sleeves and greaves as they were.
      // Pierce 0.8, a lamellar dō (PIERCE_SCALE).
      blunt: 0.6, cut: 0.88, pierce: 0.8, bullet: { head: 0, torso: 0.4, limb: 0.05 },
      // The light sleeves and greaves as Japanese limb armour (`kote`).
      regions: { head: { blunt: 0.08, cut: 0.12, pierce: 0.02 }, Forearm: kote({ blunt: 0.1, cut: 0.2, pierce: 0.05 }), Shank: kote({ blunt: 0.1, cut: 0.15, pierce: 0.05 }) },
    },
    courage: 0.5,
    designs: [
      soheiDesign('White hood, black robe', { hood: '#ece7da', robe: '#1e1c22', hakama: '#3a3630', lacquer: '#1a1a1e', lace: '#2a2e3a', beads: '#6a3a2a' }),
      soheiDesign('White hood, ochre kesa', { hood: '#e4ddcc', robe: '#7a5a22', hakama: '#2a2620', lacquer: '#2a1e14', lace: '#4a3a22', beads: '#7a3e2c' }),
      soheiDesign('Grey hood, indigo robe', { hood: '#b8b4aa', robe: '#1f2a44', hakama: '#e8e2d2', lacquer: '#16161a', lace: '#5a1c1c', beads: '#4a2a20' }),
    ],
  },
  // A Chinese sea raider (wokou): a loose jacket, rolled trousers, a cloth
  // round the head, bare feet. Nothing to stop a blade.
  // A raider in a piece of samurai armour: a laced dō-maru (and some, the
  // great shoulder plates) over a tucked-up robe, arms and legs bare, the
  // feet bare. The armour covers the trunk alone (`regions`): head and limbs
  // as a raider's.
  wokouArmoured: {
    skill: 0.3,
    faction: 'chinese',
    label: 'Wokou in a dō-maru', movement: 'good', fists: 'bare',
    sidearm: 'dao',
    spare: 'dagger',
    // Armour at 0.55 of its old weight (was 0.13): a laced dō-maru: ~5 kg on a 63 kg man.
    extraMass: 0.072,
    protection: {
      // Blunt 0.42 (was 0.45): a Japanese dō-maru, laced lamellae.
      // Pierce 0.8, laced lamellae (PIERCE_SCALE). Cut 0.82 (was 0.7, under its pierce): lacquered lamellae turn an edge at least as
      // well as they keep out a point, a little under the ō-yoroi's 0.9 for a raider's cheaper, thinner dō-maru.
      blunt: 0.42, cut: 0.82, pierce: 0.8, bullet: { head: 0, torso: 0.25, limb: 0 },
      regions: { head: { blunt: 0.05, cut: 0.05, pierce: 0 }, limb: { blunt: 0.05, cut: 0.05, pierce: 0 } },
    },
    courage: 0.3,
    designs: [
      { label: 'Black dō, red robe', top: { kind: 'tunic', color: '#a8402a' }, bottom: { kind: 'loincloth', color: '#e8e2d0' }, armor: { kind: 'doMaru', color: '#1c1c20', lace: '#a3241e' }, head: { kind: 'hachimaki', color: '#ece6d6' }, feet: { kind: 'bare' } },
      { label: 'Striped dō', top: { kind: 'tunic', color: '#2a3a5a' }, bottom: { kind: 'loincloth', color: '#e8e2d0' }, armor: { kind: 'doMaruSode', color: '#5a6a3a', lace: '#c9a23a' }, head: { kind: 'hachimaki', color: '#a3241e' }, feet: { kind: 'bare' } },
      { label: 'Russet dō, iron hat', top: { kind: 'tunic', color: '#6a4a30' }, bottom: { kind: 'loincloth', color: '#d8cfb8' }, armor: { kind: 'doMaru', color: '#6b4a32', lace: '#1d2a4f' }, head: { kind: 'jingasa', color: '#2a2622', gold: '#c9a23a' }, feet: { kind: 'bare' } },
      { label: 'Red dō, sode', top: { kind: 'tank', color: '#c9a23a' }, bottom: { kind: 'loincloth', color: '#e8e2d0' }, armor: { kind: 'doMaruSode', color: '#a8261c', lace: '#1a1a1d' }, head: { kind: 'clothWrap', color: '#1c1c20' }, feet: { kind: 'bare' } },
    ],
  },
  wokou: {
    skill: 0.25,
    faction: 'chinese',
    label: 'Wokou raider', movement: 'excellent', fists: 'bare',
    sidearm: 'dao',
    spare: 'dagger',
    protection: { blunt: 0.05, cut: 0.05, pierce: 0, bullet: { head: 0, torso: 0, limb: 0 } },
    courage: 0.25,
    designs: [
      // Mostly barefoot and bare-legged: a short robe tucked up over a
      // loincloth, a sleeveless shirt, a hide, or nothing above the waist;
      // a headband (hachimaki) or a cloth round the head. A few keep the
      // Chinese sailor's jacket and trousers.
      { label: 'Red robe', top: { kind: 'tunic', color: '#a8402a' }, bottom: { kind: 'loincloth', color: '#e8e2d0' }, head: { kind: 'hachimaki', color: '#ece6d6' }, feet: { kind: 'bare' } },
      { label: 'Yellow robe', top: { kind: 'tunic', color: '#c9a23a' }, bottom: { kind: 'loincloth', color: '#e8e2d0' }, feet: { kind: 'bare' }, hair: 'topknot' },
      { label: 'Indigo robe', top: { kind: 'tunic', color: '#2a3a5a' }, bottom: { kind: 'loincloth', color: '#e8e2d0' }, head: { kind: 'hachimaki', color: '#a3241e' }, feet: { kind: 'bare' } },
      { label: 'Hide', top: { kind: 'tunic', color: '#6a4a30' }, bottom: { kind: 'loincloth', color: '#5a4a38' }, feet: { kind: 'bare' } },
      { label: 'Bare chest', bottom: { kind: 'loincloth', color: '#e8e2d0' }, head: { kind: 'hachimaki', color: '#ece6d6' }, feet: { kind: 'bare' } },
      { label: 'Sleeveless', top: { kind: 'tank', color: '#8a3a2a' }, bottom: { kind: 'loincloth', color: '#d8cfb8' }, head: { kind: 'clothWrap', color: '#3a3326' }, feet: { kind: 'bare' } },
      { label: 'Sailor', top: { kind: 'flannel', color: '#1c1c20' }, bottom: { kind: 'pants', color: '#3a3326' }, head: { kind: 'clothWrap', color: '#3a3326' }, feet: { kind: 'bare' } },
    ],
  },
  // A Victorian lady: a corset under the bodice, a long gown, high-heeled
  // pointed boots (their heel sets her footing, see heelFooting). The
  // corset's boning turns a little of a cut (30%), nothing of a blow or a
  // point. The game shuffles her three silhouettes of the reign: the crinoline of the 1860s, the bustle of the 1880s, the
  // leg-of-mutton sleeves and bell skirt of the 1890s.
  victorianLady: {
    // Trained: a civilian: never trained to fight (`skill`: OUTFITS' tiers).
    skill: 0.1,
    faction: 'street',
    label: 'Victorian — corset and gown', movement: 'limited', fists: 'bare',
    // Her hair decoration (the gothic flower, the tilted hat's plume, the widow's cap) is hers to wear or leave off: the headgear choice; on to begin with.
    optionalHead: 'hairDecor', headgear: ['hairDecor'], defaultHeadgear: 'hairDecor',
    protection: { blunt: 0, cut: 0.3, pierce: 0, bullet: { head: 0, torso: 0, limb: 0 } },
    // Dealt: the three silhouettes of the reign, and the gothic high-low (design 4, chosen 2026-10-08).
    picked: [0, 1, 2, 4],
    designs: [
      { label: 'Ball gown (1860s)', top: { kind: 'bodice', color: '#e6eef2', trim: '#f4f1e8' }, bottom: { kind: 'gown', shape: 'ball', color: '#9ab8d0', trim: '#f4f1e8' }, armor: { kind: 'corset', color: '#5a7ea6', cloth: '#5a7ea6', cloth2: '#e6eef2', lace: '#e6eef2', gold: '#c9ccd2' }, feet: { kind: 'heelAnkleBoot', high: true, laced: true, color: '#e6e0d4', heels: LADY_HEELS } },
      { label: 'Bustle dress (1880s)', top: { kind: 'basque', color: '#5a1a2a', trim: '#d6c7a3' }, bottom: { kind: 'gown', shape: 'bustle', color: '#6a2234', trim: '#4a1420' }, armor: { kind: 'corset', color: '#16161a', cloth: '#16161a', cloth2: '#6a2234', lace: '#d6c7a3', gold: '#c9ccd2' }, head: { kind: 'tiltHat', color: '#2a0a12', plume: '#e8e0cc' }, feet: { kind: 'heelAnkleBoot', high: true, laced: true, color: '#141416', heels: LADY_HEELS } },
      // The 1890s walking dress, all in black (was the widow's mourning black; the user's call, 2026-11-21): leg-of-mutton
      // sleeves, a high lace collar and jabot, the bodice hard to the corseted waist, a draped overskirt edged with lace,
      // kid gloves, a hat with ostrich plumes.
      { label: 'Walking dress (1890s)', top: { kind: 'gigot', color: '#1d1d22', trim: '#2c2c33' }, bottom: { kind: 'gown', shape: 'walking', color: '#1a1a1f', trim: '#2c2c33', stuff: 'satin' }, armor: { kind: 'corset', color: '#1b1b20', cloth: '#1b1b20', cloth2: '#141418', lace: '#34343c', gold: '#c9ccd2' }, head: { kind: 'plumeHat', color: '#151518', plume: '#1b1b20' }, feet: { kind: 'heelAnkleBoot', high: true, laced: true, color: '#141416', heels: LADY_HEELS }, gloves: '#121215' },
      // Victorian Gothic, all in black: a strapless overbust corset (brocade,
      // a steel busk's clasps, laced behind), laced platform boots, a beaded
      // lace choker; porcelain powder, smoky eyes, black lips (`face`, laid
      // over her own look: her hair stays her own), a small dark-red flower in
      // the hair. Three takes were drawn; B (the high-low) was chosen and is dealt, A and C are kept.
      { label: 'Gothic A — bubble bloomers', ...GOTHIC, bottom: { kind: 'bloomers', gown: 'bubble', color: '#141417', trim: '#2c2c33' }, extras: [GOTHIC_CHOKER, { kind: 'ribbons', color: '#0e0e11', count: 10, length: 0.55 }] },
      { label: 'Gothic B — high-low train', ...GOTHIC, bottom: { kind: 'bloomers', gown: 'drape', color: '#131316', trim: '#2a2a31' }, extras: [GOTHIC_CHOKER, { kind: 'train', color: '#121215', length: 0.62 }, { kind: 'ribbons', color: '#0e0e11', count: 4, length: 0.4 }] },
      { label: 'Gothic C — lace sleeves, tiered skirt', ...GOTHIC, armor: { ...GOTHIC.armor, kind: 'overbustSleeved' }, bottom: { kind: 'bloomers', gown: 'tiered', color: '#141417', trim: '#33333b' }, extras: [GOTHIC_CHOKER] },
    ],
  },
  // A Victorian gentleman: a frock coat to the knee, a top hat, polished shoes.
  victorianGent: {
    // Trained: a gentleman's fencing lessons (`skill`: OUTFITS' tiers).
    skill: 0.4,
    faction: 'street',
    label: 'Victorian — frock coat and top hat', movement: 'good', fists: 'bare',
    designs: [
      // Frock coats to the knee, double-breasted (LOFT.tailoring.frock), of melton, a cravat at the throat in the tie's colour.
      { label: 'Black frock coat', top: { kind: 'suit', color: '#1c1c20', shirt: '#f2f2f0', tie: '#1c1c20', cut: 'frock', cravat: true, square: false, stuff: 'melton' }, bottom: { kind: 'pants', color: '#4a4a50', crease: true }, head: { kind: 'topHat', color: '#141416' }, feet: { kind: 'dressShoe', color: '#141416' } },
      { label: 'Grey frock coat', top: { kind: 'suit', color: '#5a5a62', shirt: '#f2f2f0', tie: '#7a1a22', cut: 'frock', cravat: true, square: false, stuff: 'melton' }, bottom: { kind: 'pants', color: '#2a2a30', crease: true }, head: { kind: 'topHat', color: '#2a2a30' }, feet: { kind: 'dressShoe', color: '#141416' } },
      { label: 'Bottle-green frock coat', top: { kind: 'suit', color: '#24402c', shirt: '#f2f2f0', tie: '#d6a743', cut: 'frock', cravat: true, square: false, stuff: 'melton' }, bottom: { kind: 'pants', color: '#3a3326', crease: true }, head: { kind: 'topHat', color: '#141416' }, feet: { kind: 'dressShoe', color: '#2a1d14' } },
      // The Regency coat: navy, double-breasted with brass buttons, a black velvet collar, cuffs turned back over the shirt's
      // frills; a waistcoat of brown paisley brocade with covered buttons, a cream cravat tied full; pale buff fall-front
      // trousers.
      { label: 'Navy coat and brocade', top: { kind: 'suit', color: '#1d2742', shirt: '#efe9da', tie: '#ece4cf', cut: 'regency', cravat: true, square: false, vest: '#6a4428', brocade: true, collar: '#121214', velvet: true, brass: true, stuff: 'broadcloth' }, bottom: { kind: 'pants', color: '#cdb995', fallFront: true }, head: { kind: 'topHat', color: '#141416' }, feet: { kind: 'dressShoe', color: '#141416' } },
    ],
  },
  // A medieval common man: a belted tunic, hose, bare feet. No traits.
  commoner: {
    // Trained: a peasant: never drilled (`skill`: OUTFITS' tiers).
    skill: 0.1,
    faction: 'knights',
    label: 'Commoner', movement: 'good', fists: 'bare',
    headgear: ['headWrap'],
    palette: [['undyed', 'brown'], ['linen', 'slate'], ['rust', 'brown'], ['forest', 'undyed'], ['ochre', 'brown'], ['slate', 'undyed'], ['brown', 'grey']],
    designs: [
      { label: 'Tunic and hose', top: { kind: 'tunic', color: '#c8bc9e' }, bottom: { kind: 'pants', color: '#6a4a30', skirt: true }, feet: { kind: 'bare' } },
    ],
  },
  // A starving rebel's rags: a linen shirt worn to tatters, torn open over the ribs at the front and under the arms, one
  // sleeve gone (how, each man's own: `outfit.tear`, see RAGS), strips of it hanging; breeches cut off below the knee and
  // held up with a rope; bare feet or feet wrapped in rags. No traits: cloth turns nothing.
  rags: {
    // Trained: a starving peasant: never drilled (`skill`: OUTFITS' tiers).
    skill: 0.1,
    faction: 'knights',
    label: 'Rags', movement: 'good', fists: 'bare',
    headgear: ['headWrap'],
    // Washed out and dirty: undyed and faded linen over earth-brown or grey breeches.
    palette: [['undyed', 'brown'], ['linen', 'brown'], ['sand', 'brown'], ['undyed', 'slate'], ['linen', 'olive']],
    designs: [
      { label: 'Torn shirt, bare feet', top: { kind: 'rags', color: '#b9ad8e' }, bottom: { kind: 'ragTrousers', color: '#5a4a36' }, feet: { kind: 'bare' }, extras: [{ kind: 'tatters' }] },
      { label: 'Torn shirt, wrapped feet', top: { kind: 'rags', color: '#b9ad8e' }, bottom: { kind: 'ragTrousers', color: '#5a4a36' }, feet: { kind: 'footRags', color: '#8a7f66' }, extras: [{ kind: 'tatters' }] },
    ],
  },
  // The people of occupied Pyongyang, the last night of the occupation (February 1593; levelmode/presets.js pyFather,
  // pyDaughter): the hanbok of the late sixteenth century, everything they had on in a winter of hunger, worn for months,
  // slept in, and greyed with the soot of the burnt town (JOSEON_SOOT). Straw shoes (footwear.js jipsin) over cotton socks.
  // No traits: cloth worn thin turns nothing. Level Mode's own (`levelOnly`): no builder offers it and no deal gives it.
  // - The man (a yangban): the dopo, the scholar's long outer robe crossed over the breast to the shins, wide-sleeved and
  //   tied with a cord (loftbody.js TOPS.dopo), the jacket's collar showing in its opening (`shirt`), the baji (the
  //   trousers) under it; the collar bands (`trim`) the palest of it, the white strip once sewn along them.
  // - The girl: the jeogori, wrapped as the dopo (TOPS.jeogori), and the chima, the wrap skirt gathered in pleats to a band
  //   at the waist and falling to the ankle (LOFT.gowns.chima), its band at the hem darker. (Her jeogori is drawn inside the
  //   skirt's band, as the later Joseon wore it: in this century it was long and worn over the band, which the lofts cannot
  //   lay one over the other.)
  joseonCivilian: {
    // Trained: civilians: never trained to fight (`skill`: OUTFITS' tiers).
    skill: 0.1,
    levelOnly: true,
    faction: 'street',
    label: 'Joseon civilian — hanbok', movement: 'good', fists: 'bare',
    designs: [
      { label: 'Dopo, soot-grey', sex: 'male', top: { kind: 'dopo', color: JOSEON_SOOT.robe, trim: JOSEON_SOOT.collar, shirt: JOSEON_SOOT.jacket }, bottom: { kind: 'pants', color: JOSEON_SOOT.trousers }, feet: { kind: 'jipsin', color: JOSEON_SOOT.socks } },
      { label: 'Jeogori and chima, soot-grey', sex: 'female', top: { kind: 'jeogori', color: JOSEON_SOOT.blouse, trim: JOSEON_SOOT.collar, shirt: JOSEON_SOOT.socks }, bottom: { kind: 'gown', shape: 'chima', color: JOSEON_SOOT.skirt, trim: JOSEON_SOOT.band, stuff: 'cotton' }, feet: { kind: 'jipsin', color: JOSEON_SOOT.socks } },
    ],
  },
  // Beasts and machines. A silverback: nothing worn; his black fur is his
  // skin's colour, the grey saddle over his back and hips, the ape's head.
  // A gorilla's hide is thick, but it turns nothing an armour would.
  silverback: {
    faction: 'primates',
    label: 'Silverback', movement: 'excellent', fists: 'bare', courage: 0.6, unarmed: true,
    protection: { blunt: 0.05, cut: 0.05, pierce: 0, bullet: { head: 0, torso: 0, limb: 0 } },
    designs: [
      { label: 'Silverback', armor: { kind: 'silverback', color: '#636366', cloth: '#232226', matte: true }, head: { kind: 'gorillaHead', color: '#232226' }, feet: { kind: 'bare' } },
    ],
  },
  // The monkeys' and the chimpanzee's coats (body.js PRESETS), drawn as
  // the silverback's (loftbody.js `silverback`: the coat, `cloth`, and a region over the back and hips,
  // `color`): a rhesus's grey-brown coat over its orange rump, a chacma's olive-grey with its darker cape,
  // a chimpanzee's black. Nothing turns a blow or an edge. Each its own head (wardrobe.js). The monkeys give
  // ground sooner than a silverback (`courage`): a hurt monkey runs.
  monkeyFur: {
    faction: 'primates',
    label: 'Primate', movement: 'excellent', fists: 'bare', courage: 0.45, unarmed: true,
    protection: { blunt: 0.03, cut: 0.03, pierce: 0, bullet: { head: 0, torso: 0, limb: 0 } },
    designs: [
      { label: 'Rhesus macaque', armor: { kind: 'silverback', color: '#b5733c', cloth: '#8a7656', matte: true }, head: { kind: 'macaqueHead', color: '#8a7656', face: '#d99a8a' }, feet: { kind: 'bare' } },
      { label: 'Chacma baboon', armor: { kind: 'silverback', color: '#4e4637', cloth: '#6e6248', matte: true }, head: { kind: 'baboonHead', color: '#6e6248', face: '#2e2826' }, feet: { kind: 'bare' } },
      { label: 'Chimpanzee', armor: { kind: 'silverback', color: '#1c1918', cloth: '#1c1918', matte: true }, head: { kind: 'chimpHead', color: '#1c1918', face: '#6a5547' }, feet: { kind: 'bare' } },
    ],
  },
  // The robot dogs (src/robotdogs.js). The fighter is what each carries on its back
  // (the "rider" physics/mounted.js seats, `bolted` there: never thrown, out when the robot is down), its mount the robot
  // dog (`horse`: robotdogs.js, its shell `barding`). Machines: no fear, no blood. The core's own protection is its
  // housing (thin aluminium, as the humanoid's). Drawn by robotdogview.js, not as a man.
  go2Dog: {
    faction: 'machines', machine: true, bolted: true, unarmed: true, horse: 'go2', barding: 'robotShell',
    label: 'Robot dog — Go2', movement: 'good', fists: 'bare', courage: 1,
    // A machine's metal housing: cut 0.8 (was 0.7) and pierce 0.85 (was 0.5): a point skids off or stops in the shell, no flesh behind it.
    protection: { blunt: 0.3, cut: 0.8, pierce: 0.85, bullet: { head: 0.1, torso: 0.15, limb: 0.1 } },
    designs: [{ label: 'Unitree grey', armor: { kind: 'robot', color: '#c8ccd2', mail: '#2a2b2f', robot: { metal: true, led: '#46b4ff' } }, head: { kind: 'robotHead', color: '#2a2b2f', visor: '#0d0e11', trim: '#c8ccd2', led: '#46b4ff' }, feet: { kind: 'bare' } }],
  },
  spotDog: {
    faction: 'machines', machine: true, bolted: true, unarmed: true, horse: 'spot', barding: 'robotShell',
    label: 'Robot dog — Spot with arm', movement: 'good', fists: 'bare', courage: 1,
    // A machine's metal housing: cut 0.8 (was 0.7) and pierce 0.85 (was 0.5): a point skids off or stops in the shell, no flesh behind it.
    protection: { blunt: 0.3, cut: 0.8, pierce: 0.85, bullet: { head: 0.1, torso: 0.15, limb: 0.1 } },
    designs: [{ label: 'Spot yellow', armor: { kind: 'robot', color: '#f2c21b', mail: '#1d1e22', robot: { metal: true, led: '#ffffff' } }, head: { kind: 'robotHead', color: '#1d1e22', visor: '#0d0e11', trim: '#f2c21b', led: '#ffffff' }, feet: { kind: 'bare' } }],
  },
  vision60Dog: {
    faction: 'machines', machine: true, bolted: true, unarmed: true, horse: 'vision60', barding: 'robotShell',
    label: 'Robot dog — Vision 60', movement: 'good', fists: 'bare', courage: 1,
    mounted: { r: 'turretRifle' },
    // A machine's metal housing: cut 0.85 (was 0.75) and pierce 0.87 (was 0.55): a point skids off or stops in the shell.
    protection: { blunt: 0.35, cut: 0.85, pierce: 0.87, bullet: { head: 0.15, torso: 0.2, limb: 0.1 } },
    designs: [{ label: 'Olive drab', armor: { kind: 'robot', color: '#4d5446', mail: '#1d1e22', robot: { metal: true, led: '#ff5a3c' } }, head: { kind: 'robotHead', color: '#2b2f28', visor: '#0d0e11', trim: '#4d5446', led: '#ff5a3c' }, feet: { kind: 'bare' } }],
  },
  // A humanoid robot (Unitree's G1 and H1): rigid shells of brushed
  // aluminium over each part, white panels on the chest and thighs, dark
  // actuators bare at every joint and the waist, black hands and shoes; a
  // dark helmet with a ring of blue light for a face (`armor.robot`, drawn
  // by robotview.js). Thin aluminium (a few mm) and plastic: it turns some
  // of an edge and a little of a blow, almost nothing of a round. But it is
  // hard and smooth as plate is, and rounded: an edge that meets it skids
  // off (`deflects`), a blow or an arrow not square on the domed chest
  // shell or the round head shell glances (`breastplate`, `helmet`: a light
  // shell, little padding behind it). Its joints are bare actuators: an
  // edge finds them as it finds plate's gaps. No fear, and no blood
  // (`machine`: no morale at all, nothing to bleed; ai.js, physics.js).
  humanoid: {
    faction: 'machines', bulletRating: 500, machine: true,
    label: 'Humanoid robot', movement: 'good', fists: 'gloved-tactical', courage: 1,
    breastplate: 0.6,
    helmet: { mass: 0.8, padding: 0.25, curve: 0.8, face: 'sealed' },
    deflects: true,
    // Robots: very nearly proof against a point (a thrust skids off or stops in the shell, no flesh behind it), good
    // against an edge: the trunk cut 0.8 and pierce 0.85 (were 0.7 and 0.5); head and limbs by the same ratios.
    protection: {
      blunt: 0.3, cut: 0.8, pierce: 0.85, bullet: { head: 0.1, torso: 0.15, limb: 0.1 },
      regions: { head: { blunt: 0.35, cut: 0.86, pierce: 0.93 }, limb: { blunt: 0.25, cut: 0.69, pierce: 0.68 } },
    },
    designs: [
      { label: 'Silver and white', armor: { kind: 'robot', color: '#c3c8cf', mail: '#eef0f3', robot: { metal: true, led: '#46b4ff' } }, head: { kind: 'robotHead', color: '#4a4d54', visor: '#0d0e11', trim: '#c3c8cf', led: '#46b4ff' }, feet: { kind: 'compactBoot', color: '#17181b' } },
    ],
  },
  // The combat bot: the humanoid built thick, its shells steel and ceramic
  // composite plate, thicker than before (rated well past the AR-15's own
  // round: it holds nearly all of one over the trunk, most at the head and
  // limbs), a great battery box on its back, ~55 kg of kit on a 115 kg
  // frame. As a knight's harness: a blade glances off (`deflects`), and
  // there is no gap for an edge, its joints shrouded (`cutProof`; a point
  // may still find one); the chest a curved plate and the helmet a domed
  // steel shell on a padded mount, so a blow or an arrow not square on
  // either skids off (`breastplate`, `helmet`); the steel spreads a blow
  // as plate does (`blunt`). Its forearms are its guns (`mounted`: an
  // AR-15 on the right, a shotgun on the left; never dropped). Dark grey,
  // picked out in #D97757.
  combatBot: {
    // Its neck in an armoured collar (`gaps.closed`: the throat covered as the trunk).
    // A machine (`machine`): no morale, no blood, as the humanoid.
    faction: 'machines', bulletRating: 3500, plated: true, machine: true,
    label: 'Combat bot — armoured', movement: 'limited', fists: 'gauntlet', courage: 1,
    // Armour at 0.55 of its old weight: of the ~55 kg kit, ~40 kg of plate cut to ~22 kg, the ~15 kg battery box kept: ~37 kg on its
    // 115 kg frame (`carriedShare`: the battery is a load, not armour, to its poise).
    extraMass: 37 / 115, carriedShare: 15 / 115, balance: 1.5,
    mounted: { r: 'armRifle', l: 'armShotgun' },
    breastplate: 0.8,
    helmet: { mass: 2.5, padding: 0.55, curve: 0.85, face: 'sealed' },
    cutProof: true,
    protection: {
      // Pierce 0.97 (was 0.9), robots very nearly proof against a point; the limbs by the same ratio (0.85 → 0.92).
      blunt: 0.6, cut: 1, pierce: 0.97, bullet: { head: 0.85, torso: 0.95, limb: 0.75 },
      regions: { head: { blunt: 0.65, cut: 1, pierce: 0.97 }, limb: { blunt: 0.55, cut: 0.95, pierce: 0.92 } },
    },
    deflects: true,
    gaps: { closed: ['neck'] },
    designs: [
      { label: 'Dark grey', armor: { kind: 'robot', color: '#43464c', mail: '#2a2b2f', cloth: '#d97757', backBox: true, robot: { bulk: 1.3, led: '#ff8a5c' } }, head: { kind: 'robotHead', color: '#383b40', visor: '#0b0c0e', trim: '#d97757', led: '#ff8a5c' }, feet: { kind: 'tacticalBoot', color: '#2a2b2f' } },
    ],
  },
  // The mini humanoid, after Unitree's G1 (1.32 m, ~35 kg): the H-1's kit at
  // its scale. Its shells are thinner still (the G1's are moulded plastic over
  // an aluminium frame), so it turns a little less than the H-1's; as hard
  // and round, so an edge skids (`deflects`) and a blow not square on the
  // chest or the head glances. Its head shell is lighter (0.5 kg). A machine:
  // no morale, no blood. Bare, as it ships: the actuators standing out of
  // slim gunmetal links.
  miniHumanoid: {
    faction: 'machines', bulletRating: 300, machine: true,
    label: 'Mini humanoid robot', movement: 'excellent', fists: 'gloved-tactical', courage: 1,
    breastplate: 0.5,
    helmet: { mass: 0.5, padding: 0.2, curve: 0.85, face: 'sealed' },
    deflects: true,
    // Robots: very nearly proof against a point, good against an edge: the trunk cut 0.7 and pierce 0.8 (were 0.6 and
    // 0.4; thinner shells than the H-1's); head and limbs by the same ratios.
    protection: {
      blunt: 0.25, cut: 0.7, pierce: 0.8, bullet: { head: 0.05, torso: 0.1, limb: 0.05 },
      regions: { head: { blunt: 0.3, cut: 0.76, pierce: 0.9 }, limb: { blunt: 0.2, cut: 0.58, pierce: 0.6 } },
    },
    designs: [
      { label: 'Bare frame, gunmetal', armor: { kind: 'robot', color: '#6a6e75', mail: '#2b2d31', robot: { metal: true, bare: true, led: '#dfe8ff' } }, head: { kind: 'robotHead', color: '#26282c', visor: '#08090b', trim: '#6a6e75', led: '#dfe8ff' }, feet: { kind: 'compactBoot', color: '#17181b' } },
    ],
  },
  // A powered exoskeleton after Sarcos's Guardian XO, round a soldier (body.js
  // PRESETS.exoArmoured), its armoured cover: the frame (~100 kg) and 35 kg
  // of panels bolted on, cut with all armour to 0.55 of their weight (~19 kg):
  // 119 kg in all (was 135). The frame is a load to its poise (`carriedShare`).
  exoArmoured: exoKit('Powered exoframe — armoured', 100 + 35 * 0.55, {
    // The exoframe's plates over every limb, drawn by exoview.js (coverage.js `coverAlso`).
    coverAlso: 'whole',
    carriedShare: 100 / 83,
    // ~19 kg of composite panels (0.55 of the 35 kg they were) over his chest, belly, shoulders and limbs' fronts (rifle plates front, as a carrier's);
    // a helmet with a visor. His sides, the backs of his arms and his neck are still the man's.
    // Its limb panels are the same composite plates as its chest (rated as one): proof over the limbs too (bulletRatingAt).
    plated: true, bulletRating: 3000, breastplate: 0.5, limbsProved: true,
    protection: {
      blunt: 0.45, cut: 0.75, pierce: 0.55, bullet: { head: 0.6, torso: 0.85, limb: 0.4 },
      regions: { head: { blunt: 0.65, cut: 0.8, pierce: 0.65 }, limb: { blunt: 0.35, cut: 0.55, pierce: 0.35 } },
    },
    designs: [
      { label: 'Military olive, visor', top: { kind: 'longsleeve', color: '#4e523c' }, bottom: { kind: 'cargo', color: '#45493a' }, armor: { kind: 'plateCarrier', color: '#5a5e44', cloth: '#5a5e44', cloth2: '#3e4230' }, head: { kind: 'riotHelmet', color: '#4a4f36', neck: true }, feet: { kind: 'tacticalBoot', color: '#3a3326' }, exo: { cover: 'armoured', frame: '#3f4246', joint: '#17181b', accent: '#6b6f52', plate: '#5c6243', led: '#ff5a3a' } },
    ],
  }),
};

export const OUTFIT_KEYS = Object.keys(OUTFITS);
/** The outfits the builders offer: not Level Mode's own (`levelOnly`), nor a robot dog's chassis (`bolted`: a character, not worn). */
export const PICKABLE_OUTFIT_KEYS = OUTFIT_KEYS.filter((key) => !OUTFITS[key].levelOnly && !OUTFITS[key].bolted);

/**
 * Headgear and head decoration, one at a time, knocked off by a blow that
 * moves the head at least `knock` m/s (a headset by any clean shot; a crest
 * or plume fixed to a helmet only by a heavy one); `falls`: it comes off
 * when he goes down.
 */
export const HEADGEAR = {
  headset: { label: 'Headset', knock: 0, falls: true, icon: 'headset' },
  cap: { label: "Runner's cap", knock: 0.3, falls: true, icon: 'cap' },
  boonie: { label: 'Boonie hat', knock: 0.25, falls: true, icon: 'hat' },
  hat: { label: 'Hat', knock: 0.25, falls: true, icon: 'hat' },
  // (`hidesHair`: it encloses the hair, wound round it; what hangs below it at the back still shows.)
  headWrap: { label: 'Head wrap', knock: 0.4, falls: true, icon: 'hat', hidesHair: true },
  plume: { label: 'Plume', knock: 0.45, falls: true, icon: 'plume' },
  // A knight's parade crests (wardrobe.js HELM_CRESTS): the gilt winged harpy of the Negroli burgonets, and a spray of
  // ostrich plumes from a small crown. Cast or wired on a bracket: a hard blow takes them off as it does a plume.
  harpy: { label: 'Winged harpy crest', knock: 0.45, falls: true, icon: 'plume' },
  ostrich: { label: 'Ostrich plumes and crown', knock: 0.45, falls: true, icon: 'plume' },
  // A straw hat tied loosely under the chin: a hard blow or a fall takes it off.
  kasa: { label: 'Kasa', knock: 0.3, falls: true, icon: 'hat' },
  // A cut on the helmet carrying at least `cutFrom` J of edge takes the crest off with it.
  // A lady's hair decoration (the design's own head piece, shown or not: OUTFITS optionalHead); never knocked off.
  hairDecor: { label: 'Hair decoration', knock: 0, falls: false, icon: 'plume' },
  crest: { label: 'Crest', knock: 0.5, falls: true, icon: 'crest', cutFrom: 6 },
  // A kabuto's crest chosen in place of the design's own (`maedate`: wardrobe.js kabutoCrest's shapes), knocked and cut off as it.
  crestKuwagata: { label: 'Crest: gilt kuwagata horns', knock: 0.5, falls: true, icon: 'crest', cutFrom: 6, maedate: 'kuwagataTall' },
  crestFlame: { label: 'Crest: gilt flame', knock: 0.5, falls: true, icon: 'crest', cutFrom: 6, maedate: 'flame' },
  crestAntlers: { label: 'Crest: stag antlers', knock: 0.5, falls: true, icon: 'crest', cutFrom: 6, maedate: 'antlers' },
  crestHalo: { label: 'Crest: tall eboshi, gilt sun halo', knock: 0.5, falls: true, icon: 'crest', cutFrom: 6, maedate: 'halo' },
  crestRabbit: { label: "Crest: hare's ears", knock: 0.5, falls: true, icon: 'crest', cutFrom: 6, maedate: 'rabbit' },
  crestWings: { label: "Crest: eagle's wings", knock: 0.5, falls: true, icon: 'crest', cutFrom: 6, maedate: 'wings' },
  crestFan: { label: 'Crest: gilt fans', knock: 0.5, falls: true, icon: 'crest', cutFrom: 6, maedate: 'fan' },
  crestBuffalo: { label: 'Crest: buffalo horns', knock: 0.5, falls: true, icon: 'crest', cutFrom: 6, maedate: 'buffalo' },
};

/** What can be worn on the head with this outfit: a headset unless there is a helmet, and its own. */
export function headgearOptions(kind) {
  const outfit = OUTFITS[kind] ?? OUTFITS.boxing;
  const helmet = outfit.designs.some((design) => design.head);
  return ['none', ...(helmet ? [] : ['headset']), ...(outfit.headgear ?? [])];
}

/** What a fighter in this outfit wears on his head to begin with. */
export function defaultHeadgear(kind) {
  const first = OUTFITS[kind]?.defaultHeadgear;
  return first ? [first] : [];
}

/**
 * Colours for a fighter in this outfit, drawn from the outfit's palette:
 * combinations that suit it (a suit's jacket and trousers alike, a
 * peasant's undyed and earth tones). Boxing keeps its corner colours.
 */
export function randomColors(kind, random = Math.random) {
  const palette = OUTFITS[kind]?.palette;
  if (!palette?.length) return {};
  const [top, bottom] = palette[Math.floor(random() * palette.length)];
  return { ...(top ? { top: CLOTH_COLORS[top] } : {}), ...(bottom ? { bottom: CLOTH_COLORS[bottom] } : {}) };
}

/**
 * A design for a fighter in an armour of this kind, at random among those
 * picked for the game (`picked`, design indices), else among them all.
 */
export function randomDesign(kind, random = Math.random, sex = null) {
  const spec = OUTFITS[kind];
  if (!spec) return 0;
  // (Not a design of Level Mode's, a character's own, or one only chosen in the builders: `chosen`.)
  const dealt = spec.picked ?? spec.designs.map((design, index) => (design.levelOnly || design.special || design.chosen ? null : index)).filter((index) => index !== null);
  // (Nor, for a man or a woman, one cut for the other: a design's `sex`.)
  const pool = sex ? dealt.filter((index) => !spec.designs[index]?.sex || spec.designs[index].sex === sex) : dealt;
  return pool[Math.floor(random() * pool.length)] ?? 0;
}

/** The kinds of armour in a family (samurai, knight, gladiator). */
export function familyKinds(family) {
  return OUTFIT_KEYS.filter((key) => OUTFITS[key].family === family);
}

/** A look with a theme's paint on it (`paint`: a path into the look and its colour); only fields the look has. */
function paintedLook(look, paint) {
  if (!paint || !look) return look;
  const painted = { ...look };
  for (const [path, colour] of Object.entries(paint)) {
    const [piece, ...rest] = path.split('.');
    if (!rest.length || !painted[piece] || typeof painted[piece] !== 'object') continue;
    // (A piece copied once, then its field set: a design's own objects are shared by every man in it.)
    const copy = (painted[piece] = painted[piece] === look[piece] ? { ...look[piece] } : painted[piece]);
    let at = copy;
    for (let index = 0; index < rest.length - 1; index += 1) {
      if (!at[rest[index]] || typeof at[rest[index]] !== 'object') { at = null; break; }
      at[rest[index]] = { ...at[rest[index]] };
      at = at[rest[index]];
    }
    if (at && typeof at[rest[rest.length - 1]] === 'string') at[rest[rest.length - 1]] = colour;
  }
  return painted;
}

/** The outfit a fighter wears: kind and design, defaulting to boxing's first. */
// ---- Factions -----------------------------------------------------------------

/**
 * The peoples the kits belong to, by culture and era (keyed `faction`, as saves and kits name it): who made a kit, what
 * its people laced with, carried as a standard and had never met. The builders group kits, helms and styles under them.
 * They are not the pickers' factions: those are factions.js REGIONS and POLITIES, a country in a period each, and an old
 * key here stands for one of them there (factions.js FACTION_ALIASES: `knights` for England...). In the fight a people
 * is only its standard and its strangers (below).
 */
// A faction's `strangers`: what its people had never met before the
// Spaniards brought it ('horse', 'gun'): the Americas had no horse and no
// powder. A man of it feels the shock of such a thing the more (ai.js AI.shock
// `strange`): a general rule, the faction only says who.
// A faction's `standard`: what its leader carries in a group fight (a
// weapon in WEAPONS with a `flag`), in his hands, or `worn` on his back
// (a samurai commander's great sashimono) leaving his hands to his weapon;
// `colour`, its field's usual colour (where both sides' would differ).
// `lamellarCord`: the colour its laced lamellar is laced in where a kit's design does not say (an armour's own `cord`): the
// steppe's white or off-white thongs, the Chinese red cords (detailtex.js draws them; Japanese kits keep their `lace`).
export const FACTIONS = {
  knights: { label: 'European', glyph: 'castle', standard: { weapon: 'banner', colour: '#b3161b' }, blurb: { en: 'Medieval Europe: knights in plate and mail, foot soldiers, the commons.', zh: '中世纪欧洲：板甲锁甲的骑士，跟在后头的步卒，还有种地的百姓。' } },
  japanese: { label: 'Japanese', glyph: 'torii', standard: { weapon: 'nobori', worn: true }, blurb: { en: 'Samurai and ashigaru: katana, naginata, yari, bows and teppō.', zh: '武士与足轻：打刀、薙刀、长枪、和弓，还有铁炮。' } },
  mexica: { label: 'Mexica', glyph: 'pyramid', standard: { weapon: 'pamitl', worn: true }, strangers: ['horse', 'gun'], blurb: { en: 'The Aztec army: warriors in quilted cotton, jaguar and eagle knights, obsidian blades.', zh: '阿兹特克大军：穿棉甲的战士，美洲豹与雄鹰武士，黑曜石的刃。' } },
  inca: { label: 'Inca', glyph: 'sun', strangers: ['horse', 'gun'], blurb: { en: 'Atahualpa\'s people at Cajamarca: lords and attendants in the woven uncu, the llautu round the head, the champi star mace.', zh: '阿塔瓦尔帕在卡哈马卡的人：贵族和随从穿织纹长衫，头缠彩绳，手里是星锤。' } },
  chinese: { label: 'Chinese', glyph: 'pagoda', standard: { weapon: 'lingQi', colour: '#c0392b' }, lamellarCord: '#9e1a1c', blurb: { en: 'Ming soldiers: garrison spearmen, brigandine sword-and-shield men and gunners, elite guandao; the Iron Pagoda of legend.', zh: '明军：卫所枪兵，穿布面甲的刀盾手与铳手，使关刀的精锐；还有传说里的铁浮屠。' } },
  // The Later Jin's Eight Banners (the Qing's after 1636): led under the plain yellow banner, Nurhaci's own.
  manchu: { label: 'Eight Banners', glyph: 'pennon', standard: { weapon: 'banner', colour: '#d9a524' }, lamellarCord: '#9e1a1c', blurb: { en: 'The Later Jin of Nurhaci: banner men in studded coats of plates under the black helmet, with the heavy Manchu bow, saber, spear and guandao; the Bayara guard on horse. Two centuries on, the Qing\'s Green Standard of the Opium War, with the matchlock and the sabre.', zh: '努尔哈赤的后金：旗兵戴黑盔，披钉甲，使满洲大弓、马刀、长枪、大刀；马上是巴牙喇护军。两百年后，鸦片战争里清朝的绿营兵，使鸟枪和腰刀。' } },
  steppe: { label: 'Steppe', glyph: 'horse', standard: { weapon: 'tug' }, lamellarCord: '#e9e2d0', blurb: { en: 'Mongol, Oirat and Timurid warriors: archers in the deel, hardened leather lamellar, sabre, mace and composite bow; the Khan\'s kheshig in gilt scale; the Cumans of the Kipchak steppe in plated mail and the masked helmet.', zh: '蒙古、瓦剌与帖木儿的战士：穿蒙古袍的弓手，硬皮札甲，马刀、骨朵、复合弓；大汗的怯薛披鎏金鳞甲；钦察草原的库曼人，甲片缀锁甲，戴铁面盔。' } },
  // Keyed `ottomans` (saves and levels name it); it holds the Turkish and Kurdish sultanates both, Saladin's Ayyubids of the 1100s and the Ottomans after them.
  ottomans: { label: 'Sultanates', glyph: 'moon', standard: { weapon: 'sancak', colour: '#2e6b3a' }, blurb: { en: 'Saladin\'s Ayyubids and the Ottoman Turks: Saladin in kazaghand and turbaned helmet; the Sultan\'s azaps, Janissaries with yatagan and gun, heavy men in mail-and-plate; an alp of Osman\'s gazis of legend.', zh: '萨拉丁的阿尤布王朝与奥斯曼土耳其：萨拉丁锁甲外罩棉甲，头戴缠头盔；苏丹的阿扎普，挎弯刀扛火枪的耶尼切里，锁甲缀板的重骑；还有传说中奥斯曼麾下的一名加齐勇士。' } },
  gladiators: { label: 'Gladiators', glyph: 'column', blurb: { en: 'The arena of Rome: hoplomachus, murmillo, secutor, thraex, retiarius.', zh: '罗马的竞技场：重装斗士、鱼盔斗士、追击斗士、色雷斯斗士、网斗士。' } },
  ring: { label: 'Ring', glyph: 'glove', blurb: { en: 'Fighting sports: boxing, kickboxing, Muay Thai, MMA, sumo.', zh: '格斗运动：拳击、踢拳、泰拳、综合格斗、相扑。' } },
  street: { label: 'Street', glyph: 'city', blurb: { en: 'Ordinary people and the underworld: brawlers, yakuza, office workers.', zh: '寻常百姓与地下世界：打架的、混极道的、坐办公室的。' } },
  // The Goths of the migrations (the Visigoths of Toulouse, the Ostrogoths and Gepids under Attila).
  goths: { label: 'Goths', glyph: 'axe', standard: { weapon: 'banner', colour: '#2f4468' }, blurb: { en: 'The Visigoths of 451 and the Germanic peoples under Attila: tunic and round shield, spear and spatha; their nobles in mail and spangenhelm, on horse.', zh: '四五一年的西哥特人，和阿提拉麾下的日耳曼诸部：短袍圆盾，长枪长剑；贵族披锁甲、戴分片盔，骑在马上。' } },
  // Parthia (Surena's army at Carrhae, 53 BC): Iranian horsemen.
  parthians: { label: 'Parthia', glyph: 'bow', standard: { weapon: 'tug' }, blurb: { en: 'The Parthian horse of Carrhae: cataphracts, man and horse in iron scale, with the kontos; horse archers in tunic and felt cap with the composite bow.', zh: '卡莱之战的帕提亚骑兵：人马俱披铁鳞的重骑兵，持长骑枪；穿短袍戴毡帽的骑射手，拿复合弓。' } },
  romans: { label: 'Rome', glyph: 'shield', standard: { weapon: 'vexillum', colour: '#9a1a1a' }, blurb: { en: 'The legions of the early Empire: legionaries in segmented iron with scutum and gladius, their centurions in mail and medals; the red vexillum.', zh: '帝国初年的军团：军团兵披环片甲，持大方盾短剑；百夫长披锁甲挂勋章；一面红色军旗。' } },
  law: { label: 'Law', glyph: 'beacon', blurb: { en: 'Police, SWAT, special forces and the infantry: the baton, the service pistol, the shotgun, the AR-15 and the grenade; firefighters in aluminized proximity and fire-entry suits.', zh: '警察、特警、特种部队和步兵：警棍、配枪、霰弹枪、AR-15、手雷；还有穿镀铝隔热服、进火服的消防员。' } },
  // The armies of the Napoleonic wars and the decades after (to the Opium War): the line's musket and bayonet, the cuirassier.
  napoleonic: { label: 'Napoleonic', glyph: 'crown', standard: { weapon: 'banner', colour: '#1f2f6a' }, blurb: { en: 'The armies of 1800-1845: line infantry in coats and shakos with the flintlock musket and bayonet; the cuirassier in breast and back, on a big horse, with the heavy straight sword.', zh: '1800至1845年的军队：穿军服、戴高筒军帽的线列步兵，使燧发枪和刺刀；披胸背甲、骑高头大马、使重型直剑的胸甲骑兵。' } },
  // The primates: the apes and monkeys, and the hunter of the Upper Palaeolithic who opens the human timeline beside them.
  primates: { label: 'Primates', glyph: 'ape', blurb: { en: 'Apes, monkeys and the first hunters: a silverback gorilla, a chimpanzee, a chacma baboon and a rhesus macaque, fighting as their kinds fight (the charge, the grab, the clubbing arm and the bite), and an Ice Age hunter with the spear-thrower and the stone-tipped spear.', zh: '猿猴与最早的猎人：一头银背大猩猩、一只黑猩猩、一只豚尾狒狒、一只猕猴，各按各的本性打（冲撞、抓扯、抡胳膊、下嘴咬），还有一个冰河时代的猎人，使投矛器和石尖矛。' } },
  machines: { label: 'Machines', glyph: 'robot', blurb: { en: 'Machines, and a man in one: a full-size and a mini humanoid robot, a combat bot whose forearms are an AR-15 and a shotgun, three robot dogs (a Go2, Spot with its arm, a Vision 60 with a rifle turret), and a soldier in a powered exoskeleton.', zh: '机器，和机器里的一个人：全尺寸与迷你两种人形机器人，前臂是AR-15和霰弹枪的战斗机器人，三条机器狗（Go2、带机械臂的Spot、背步枪炮塔的Vision 60），还有一个穿动力外骨骼的兵。' } },
};
export const FACTION_KEYS = Object.keys(FACTIONS);


/** A character's faction: as set (`inputs.faction`), else by what he wears. */
export function factionOf(inputs) {
  if (FACTIONS[inputs.faction]) return inputs.faction;
  return outfitOf(inputs).spec.faction ?? 'ring';
}

// ---- Sets (outfitsets.js): the kits picked to wear, designs grouped by what guards the man, each with its own stats ----

const setsByKind = new Map();
/** The sets an outfit is worn in: those listed for it (OUTFIT_SETS), else one, its own, of all its designs. */
export function outfitSets(kind) {
  if (!setsByKind.has(kind)) {
    const spec = OUTFITS[kind];
    const listed = OUTFIT_SETS[kind];
    // A listed set with no blurb of its own (`blurb: null`) takes the outfit's (OUTFIT_BLURBS).
    setsByKind.set(kind, listed?.map((set) => ({ ...set, blurb: set.blurb ?? OUTFIT_BLURBS[kind] ?? '' })) ?? [{ key: 'own', name: spec.label, blurb: OUTFIT_BLURBS[kind] ?? '', designs: spec.designs.map((_, index) => index), patch: {} }]);
  }
  return setsByKind.get(kind);
}

/** The set a design of this outfit belongs to (the first, for a design no set lists). */
export function setOfDesign(kind, design) {
  const sets = outfitSets(kind);
  return sets.find((set) => set.designs.includes(design)) ?? sets[0];
}

/** Protection with a set's over it: each region it names merged into the outfit's own (or the kit's whole, where it had none). */
function patchedProtection(base = {}, patch) {
  if (!patch) return base;
  const regions = { ...base.regions };
  for (const [region, own] of Object.entries(patch.regions ?? {})) regions[region] = { ...base.regions?.[region], ...own };
  return { ...base, ...patch, bullet: { ...base.bullet, ...patch.bullet }, ...(base.regions || patch.regions ? { regions } : {}) };
}

const setSpecs = new Map();
/** An outfit as worn in one of its sets: the outfit's traits with the set's patch over them (kept, so it is the same object each time). */
export function setSpec(kind, key) {
  const id = `${kind}/${key}`;
  if (!setSpecs.has(id)) {
    const spec = OUTFITS[kind];
    const set = outfitSets(kind).find((each) => each.key === key);
    const patch = set?.patch ?? {};
    setSpecs.set(id, !set || !Object.keys(patch).length && outfitSets(kind).length === 1 ? spec : { ...spec, ...patch, label: set.name, protection: patchedProtection(spec.protection, patch.protection) });
  }
  return setSpecs.get(id);
}

/** Every set the builders offer, grouped by faction in FACTION_KEYS order: { kind, key, name, faction }; a set of Level Mode's designs only is left out. */
export function pickableSets() {
  const sets = PICKABLE_OUTFIT_KEYS.flatMap((kind) => outfitSets(kind)
    .filter((set) => set.designs.some((design) => !OUTFITS[kind].designs[design]?.levelOnly))
    .map((set) => ({ kind, key: set.key, name: set.name, faction: OUTFITS[kind].faction ?? 'ring' })));
  return FACTION_KEYS.flatMap((faction) => sets.filter((set) => set.faction === faction));
}

/** The first design of a set a builder may put on (not Level Mode's own). */
export function firstDesignOf(kind, key) {
  const set = outfitSets(kind).find((each) => each.key === key) ?? outfitSets(kind)[0];
  return set.designs.find((design) => !OUTFITS[kind].designs[design]?.levelOnly) ?? set.designs[0];
}

/**
 * A set's card: its name, description and what it does, for a man of `bodyKg`: the kit's weight, how he moves, the share of
 * blunt, cut and pierce harm stopped on the trunk, the head and the arms, the helmet's mass and how it keeps the face.
 */
export function setCard(kind, key, bodyKg = 75) {
  const set = outfitSets(kind).find((each) => each.key === key) ?? outfitSets(kind)[0];
  const spec = setSpec(kind, set.key);
  const under = UNDER_ARMOUR[spec.under] ?? null;
  const protection = layeredProtection({ ...NO_PROTECTION, ...spec.protection }, under);
  const at = (...names) => {
    const own = names.map((name) => protection.regions?.[name]).find(Boolean);
    return { blunt: own?.blunt ?? protection.blunt, cut: own?.cut ?? protection.cut, pierce: own?.pierce ?? protection.pierce };
  };
  const look = OUTFITS[kind].designs[set.designs[0]];
  const helmet = spec.helmet ?? HELMETS[look.head?.kind] ?? null;
  return {
    kind, key: set.key, name: set.name, blurb: set.blurb, faction: spec.faction ?? 'ring',
    kg: ((spec.extraMass ?? 0) + (under?.extraMass ?? 0)) * bodyKg, movement: spec.movement ?? 'excellent',
    torso: at('torso'), head: at('head'), arm: at('UpperArm', 'limb'),
    helmetKg: helmet?.mass ?? 0, face: helmet && helmet.mass > 0.5 ? helmet.face ?? (look.head?.mask ? 'closed' : 'open') : 'bare',
    finishes: set.designs.filter((design) => !OUTFITS[kind].designs[design]?.levelOnly).length,
  };
}

export function outfitOf(inputs) {
  const kind = OUTFITS[inputs.outfit?.kind] ? inputs.outfit.kind : 'boxing';
  const design = Math.max(0, Math.min(OUTFITS[kind].designs.length - 1, inputs.outfit?.design ?? 0));
  const set = setOfDesign(kind, design);
  // Level mode (a boss's second phase): `outfit.bareHead`, the helm taken off; the rest of the kit as it was.
  // (And `outfit.helm` { kind, design }: another kit's helm put on over this one, a dead man's taken up: levelmode/ending.js.)
  const helm = wornHelm(inputs);
  const drawn = inputs.outfit?.bareHead ? { ...OUTFITS[kind].designs[design], head: null } : helm ? { ...OUTFITS[kind].designs[design], head: helm.head } : OUTFITS[kind].designs[design];
  // (An army's colours over it: armythemes.js, colour only.)
  // (And the arm slot's piece, drawn from its own kit's table in place of the kit's sleeves of armour: `armor.arms`.)
  const arms = armsChanged(inputs, kind, design);
  const armed = arms ? { ...drawn, armor: { ...drawn.armor, arms: arms.table } } : drawn;
  return { kind, design, set: set.key, spec: setSpec(kind, set.key), look: paintedLook(finishedLook(kind, inputs.outfit, armed), inputs.outfit?.paint) };
}

/** The helm of another kit worn over this one (`outfit.helm`: { kind, design }: the helmet slot, or a dead man's taken up), or null. */
function wornHelm(inputs) {
  const from = inputs.outfit?.helm;
  return from && OUTFITS[from.kind] ? helmPiece(from.kind, from.design ?? 0) : null;
}

/**
 * A kit's helm as a piece worn on its own: its look (`head`), the set it comes from (`spec`: its gaps, its sight), how it meets
 * a blow (`helmet`: HELMETS), and how it guards the head (`guard`: the set's head region, else the kit's whole; `bullet`).
 */
function helmPiece(kind, design) {
  const designs = OUTFITS[kind].designs;
  const at = Math.max(0, Math.min(designs.length - 1, design));
  const head = designs[at].head;
  if (!head) return null;
  const spec = setSpec(kind, setOfDesign(kind, at).key);
  // (In its own kit's metal, wherever it is worn: ARMOUR_METALS.)
  const protection = tempered({ ...NO_PROTECTION, ...spec.protection }, spec.metal ?? 'iron', spec.metalTo ?? null);
  // The head as its own kit guards it (physics.js kitGuardAt): the kit's whole and its `deflects`, under what its head region
  // names; so a region of `deflects` only carries the kit's figures with it, not the wearer's.
  const region = protection.regions?.head;
  const guard = { blunt: protection.blunt, cut: protection.cut, pierce: protection.pierce, deflects: Boolean(spec.deflects), ...(region ?? (protection.bites === undefined ? {} : { bites: protection.bites })) };
  return { kind, design: at, head, spec, helmet: spec.helmet ?? HELMETS[head.kind] ?? NO_HELMET, guard, bullet: protection.bullet?.head ?? 0 };
}

/** A head piece's key in HELM_NAMES: its kind, its design or style, and '+mask' with a face mask. */
function helmKey(head) {
  const variant = head.design ?? head.style;
  return `${head.kind}${variant ? `:${variant}` : ''}${head.mask ? '+mask' : ''}`;
}

// The lightest piece the helmet slot offers (kg): a helmet, not a cap or a cloth turban.
const HELM_SLOT_MIN_KG = 0.8;
/** A helm's tier (ARMOUR_TIERS) by its guard, a figure it leaves unnamed (a head region of `deflects` only) its kit's whole. */
function helmTier(piece) {
  const whole = { ...NO_PROTECTION, ...piece.spec.protection };
  const figure = (kind) => (Number.isFinite(piece.guard[kind]) ? piece.guard[kind] : whole[kind]);
  return armourTier({ blunt: figure('blunt'), cut: figure('cut'), pierce: figure('pierce'), deflects: piece.guard.deflects });
}
let helmChoiceList = null;
/**
 * The helms the helmet slot offers, one of each (sets that share a helm give it once), under the factions:
 * { kind, design, key, name, faction, kg }. Not a helm bolted to its breastplate (`headLocked`), nor a machine's head.
 */
export function helmChoices() {
  if (helmChoiceList) return helmChoiceList;
  const seen = new Set();
  helmChoiceList = [];
  for (const each of pickableSets()) {
    const spec = setSpec(each.kind, each.key);
    if (spec.headLocked || spec.machine) continue;
    const piece = helmPiece(each.kind, firstDesignOf(each.kind, each.key));
    if (!piece || piece.helmet.mass < HELM_SLOT_MIN_KG) continue;
    const key = helmKey(piece.head);
    if (seen.has(key)) continue;
    seen.add(key);
    helmChoiceList.push({ kind: each.kind, design: piece.design, key, name: HELM_NAMES[key] ?? each.name, faction: each.faction, kg: piece.helmet.mass, tier: helmTier(piece) });
  }
  return helmChoiceList;
}

/** The helmet slot as it stands: 'own' (the set's), 'none' (bare-headed), or the key of the helm worn (helmChoices). */
export function helmSlotOf(inputs) {
  if (inputs.outfit?.bareHead) return 'none';
  const helm = wornHelm(inputs);
  return helm ? helmKey(helm.head) : 'own';
}

/** The helmet slot set: 'own', 'none' or a helmChoices key; writes `outfit.helm` and `outfit.bareHead`. */
export function setHelmSlot(inputs, key) {
  const outfit = (inputs.outfit ??= { kind: 'boxing', design: 0 });
  delete outfit.helm;
  delete outfit.bareHead;
  if (key === 'none') outfit.bareHead = true;
  const choice = helmChoices().find((each) => each.key === key);
  if (choice) outfit.helm = { kind: choice.kind, design: choice.design };
}

/** The helm a fighter has on as a card shows it: { name, kg, face, head (blunt, cut, pierce) }, or null for his set's own. */
export function helmCardOf(inputs) {
  if (inputs.outfit?.bareHead) return { name: 'No helmet', kg: 0, face: 'bare', head: { blunt: 0, cut: 0, pierce: 0 } };
  const helm = wornHelm(inputs);
  if (!helm) return null;
  return { name: HELM_NAMES[helmKey(helm.head)] ?? helm.spec.label, kg: helm.helmet.mass, face: helm.helmet.face ?? (helm.head.mask ? 'closed' : 'open'), head: helm.guard };
}

/** The card of the kit a fighter has on (setCard), with the helm in his helmet slot in place of the set's own. */
export function wornCard(inputs, bodyKg = 75) {
  const { kind, design, set } = outfitOf(inputs);
  const setOwn = setCard(kind, set, bodyKg);
  // (The arm slot's piece: its figures on the arms, its weight in place of the kit's own arm guard's.)
  const arms = armsChanged(inputs, kind, design);
  const card = arms ? armedCard(setOwn, arms, armPieceOf(kind, design), inputs, bodyKg) : setOwn;
  const helm = helmCardOf(inputs);
  if (!helm) return card;
  return { ...card, helm: helm.name, head: helm.head, helmetKg: helm.kg, face: helm.face, kg: Math.max(0, card.kg + helm.kg - card.helmetKg) };
}

/** A set's card with the arm slot's piece (`arms`) in place of its own (`own`): the arms' figures, its name, the weight changed. */
function armedCard(card, arms, own, inputs, bodyKg) {
  const guard = arms.regions.UpperArm ?? arms.regions.rUpperArm ?? arms.regions.lUpperArm;
  const name = arms === NO_ARMS ? 'No arm guard' : outfitSets(arms.kind).find((each) => each.designs.includes(arms.design))?.name ?? arms.spec.label;
  return { ...card, arms: name, armsSlot: armSlotOf(inputs), arm: { blunt: guard.blunt ?? 0, cut: guard.cut ?? 0, pierce: guard.pierce ?? 0 }, kg: Math.max(0, card.kg + (arms.extraMass - own.extraMass) * bodyKg) };
}

// ---- The arm slot: a kit's arm guard worn as a piece of its own, as the helm is ----
// Most armour's arm defences were their own pieces, put on and laced or strapped to the arm apart from the body armour: the
// Ming elite's spaulder and lames, the samurai's sode and kote, the European soldier's spaulders and vambraces, the
// gladiator's manica. So a man in the character builder may wear one kit's body with another kit's arm guard, or none. Not
// where the arms are of a piece with the body: a mail hauberk's sleeves woven on to it, a harness drawn whole (the knight's
// plate), a machine's shell, a frame's armour, a kit whose arms its own module draws.
//
// A piece is read off its kit as that kit has it (nothing typed per kit): what its upperArm and forearm pieces of the armour
// table cover (coverage.js) and are made of, its figures at each arm part (the kit's region there, else its limbs', else its
// whole), what is on the hands, the gaps of the arm's own joint (the elbow: closed, or mail under it), and its weight. Where
// the pieces worn leave a place bare (a sleeveless cuirass with vambraces: the upper arm; spaulders that stop short of a
// vambrace: the elbow), coverage.js finds it bare along the arm, and the armpit stays the body armour's gap.
export const ARM_SLOT = {
  // An arm guard's weight as a share of the kit's armour, both arms covered from shoulder to wrist: a pair of arm harnesses
  // ~4.5 kg of a ~27 kg harness (Gothic harnesses), a samurai's kote and sode ~3-4 kg of a ~20 kg gusoku. Scaled by how much
  // of the arms the piece covers.
  share: 0.17,
  // The arm parts the slot holds (region keys, with a side before them), and the zone of their own joint (BLADES.gaps.zones).
  parts: ['UpperArm', 'Forearm', 'Hand'],
  zones: ['elbow'],
};
const ARM_REGION = /^[lr]?(UpperArm|Forearm|Hand)$/;
const ARM_SIDES = ['l', 'r'];

/** The pieces of slot `slot` of an armour kind on `side`, as the table holds them (a list, or null). */
function tableSide(kind, slot, side) {
  const value = kind?.[slot];
  if (!value) return null;
  const forSide = Array.isArray(value) ? value : value[side];
  if (!forSide) return null;
  return Array.isArray(forSide[0]) ? forSide : [forSide];
}

/** Whether a kit's arms are of a piece with its body (not a piece of their own): see ARM_SLOT. */
function armsIntegral(spec, look) {
  const kind = look.armor?.kind ?? null;
  if (spec.machine || spec.coverAlso === 'whole' || spec.headLocked) return true;
  // Arms the table does not draw: a harness drawn whole (coverage.js FULL), a kit whose own module draws them (`coverAlso`'s arms).
  if (kind && !ARMOR_KINDS[kind]) return true;
  if (spec.coverAlso && (spec.coverAlso.upperArm || spec.coverAlso.forearm)) return true;
  // Mail sleeves on a mail body: one garment, the hauberk's sleeves woven on.
  const cover = coverageOf(kind, { fists: spec.fists, hands: spec.hands });
  const mailArms = [...cover.upperArm, ...cover.forearm].some((piece) => piece.material === 'mail');
  return mailArms && cover.trunk.some((piece) => piece.material === 'mail');
}

const armPieces = new Map();
/**
 * A kit's arm guard as a piece (memoised): `table` (its upperArm and forearm pieces by side, for coverage.js and the drawing),
 * `regions` (its figures at each arm part by side, in its own metal), `handCover`, `fists`, `hands`, `gaps` (its elbow's),
 * `extraMass` (its share of a body's mass), `armour` (any armour on the arms), `integral` (of a piece with the body), `tier`.
 */
export function armPieceOf(kind, design) {
  const id = `${kind}/${design}`;
  if (armPieces.has(id)) return armPieces.get(id);
  const designs = OUTFITS[kind].designs;
  const at = Math.max(0, Math.min(designs.length - 1, design));
  const look = designs[at];
  const spec = setSpec(kind, setOfDesign(kind, at).key);
  const armorKind = look.armor?.kind ?? null;
  const table = { upperArm: {}, forearm: {} };
  for (const slot of ['upperArm', 'forearm']) for (const side of ARM_SIDES) table[slot][side] = tableSide(ARMOR_KINDS[armorKind], slot, side);
  const known = Boolean(ARMOR_KINDS[armorKind]);
  const cover = Object.fromEntries(ARM_SIDES.map((side) => [side, coverageOf(armorKind, { fists: spec.fists, hands: spec.hands, side, arms: table })]));
  const protection = tempered({ ...NO_PROTECTION, ...spec.protection }, spec.metal ?? 'iron', spec.metalTo ?? null);
  const whole = { blunt: protection.blunt, cut: protection.cut, pierce: protection.pierce, deflects: Boolean(protection.deflects ?? spec.deflects) };
  const own = protection.regions ?? {};
  const trunkArmour = cover.l.trunk.filter((piece) => ARMOUR_COVER.armour.includes(piece.material));
  const main = trunkArmour.length ? trunkArmour[trunkArmour.length - 1].material : 'cloth';
  const regions = {};
  const stuffs = new Set();
  let covered = 0;
  for (const side of ARM_SIDES) {
    for (const part of ['UpperArm', 'Forearm']) {
      const name = part === 'UpperArm' ? 'upperArm' : 'forearm';
      const named = own[`${side}${part}`] ?? own[part];
      const armour = cover[side][name].filter((piece) => ARMOUR_COVER.armour.includes(piece.material));
      for (const piece of armour) stuffs.add(piece.material);
      // (Unnamed, its figures are the kit's limbs', else its whole; a piece of another stuff than the kit's own, that stuff's.)
      const stuff = !named && armour.length && armour.every((piece) => piece.material === armour[0].material) && armour[0].material !== main ? COVERED_STUFF[armour[0].material] : null;
      regions[`${side}${part}`] = { ...(named ?? (stuff ? { ...stuff, deflects: false } : own.limb ?? whole)) };
      // (Armour the table draws as cloth but the kit names as worn armour, proof against an edge: the gladiator's manica.)
      covered += named?.worn && (named.cut ?? 0) >= 0.5 ? coveredShare(cover[side], name, { any: true }) : coveredShare(cover[side], name);
    }
    const hand = own[`${side}Hand`] ?? own.Hand;
    if (hand) regions[`${side}Hand`] = hand;
    else if (spec.fists === 'gauntlet') regions[`${side}Hand`] = { ...whole };
  }
  // (The same both sides: one sideless region, as kits name them, so a layer under the kit, layeredProtection, lies under it.)
  for (const part of ARM_SLOT.parts) {
    const [l, r] = ARM_SIDES.map((side) => regions[`${side}${part}`]);
    if (l && r && JSON.stringify(l) === JSON.stringify(r)) {
      regions[part] = l;
      delete regions[`l${part}`];
      delete regions[`r${part}`];
    }
  }
  const handCover = HAND_COVERS[spec.hands ?? (spec.fists === 'gauntlet' ? 'gauntlet' : 'bare')] ?? null;
  const pick = (list) => (list === 'all' ? ARM_SLOT.zones : (list ?? []).filter((zone) => ARM_SLOT.zones.includes(zone)));
  const best = ARM_SIDES.flatMap((side) => [regions[`${side}UpperArm`] ?? regions.UpperArm, regions[`${side}Forearm`] ?? regions.Forearm]).reduce((a, b) => ((b.cut ?? 0) > (a.cut ?? 0) ? b : a));
  const piece = {
    kind, design: at, spec, table, regions, handCover, fists: spec.fists ?? null, hands: spec.hands ?? null,
    gaps: { closed: pick(spec.gaps?.closed), mail: pick(spec.gaps?.mail), hung: spec.gaps?.hung ?? null },
    extraMass: (spec.extraMass ?? 0) * ARM_SLOT.share * (covered / 4),
    armour: known && covered > 0,
    integral: armsIntegral(spec, look),
    coverKnown: known,
    tier: covered > 0 ? armourTier(best, { stuff: stuffs.size === 1 ? [...stuffs][0] : null }) : 'none',
  };
  armPieces.set(id, piece);
  return piece;
}

/** The arm piece in a man's arm slot (`outfit.arms`: { kind, design } of the kit it comes from), or null for his kit's own. */
function wornArms(inputs) {
  const from = inputs.outfit?.arms;
  return from && OUTFITS[from.kind] ? armPieceOf(from.kind, from.design ?? 0) : null;
}

// No arm guard: the arms bare but for what is under the kit.
const NO_ARMS = {
  table: { upperArm: { l: null, r: null }, forearm: { l: null, r: null } },
  regions: Object.fromEntries(ARM_SIDES.flatMap((side) => ARM_SLOT.parts.map((part) => [`${side}${part}`, { blunt: 0, cut: 0, pierce: 0, deflects: false }]))),
  handCover: HAND_COVERS.bare, fists: null, hands: null, gaps: { closed: [], mail: [], hung: null }, extraMass: 0, armour: false, tier: 'none',
};

/** Whether a kit's body may take another arm guard: its armour drawn from the table and its arms not of a piece with it. */
export function armSlotOpen(kind, design) {
  const piece = armPieceOf(kind, design);
  return piece.coverKnown && !piece.integral;
}

/** The arm piece in his slot as it bears on him: the piece, NO_ARMS (`bareArms`), or null for his kit's own (or a closed slot). */
function armsChanged(inputs, kind, design) {
  if (!inputs.outfit?.bareArms && !inputs.outfit?.arms) return null;
  if (!armSlotOpen(kind, design)) return null;
  return inputs.outfit.bareArms ? NO_ARMS : wornArms(inputs);
}

/** The arm slot as it bears on his kit: { worn (the piece, or NO_ARMS), own (the kit's own arm guard) }, or null for the kit's own. */
export function armSlotPieces(inputs) {
  const { kind, design } = outfitOf(inputs);
  const worn = armsChanged(inputs, kind, design);
  return worn ? { worn, own: armPieceOf(kind, design) } : null;
}

/** A kit's protection with the arm slot's piece on the arms: its arm regions the piece's (before the layer under the kit). */
function armedBy(protection, arms) {
  const regions = Object.fromEntries(Object.entries(protection.regions ?? {}).filter(([key]) => !ARM_REGION.test(key)));
  for (const [key, value] of Object.entries(arms.regions)) regions[key] = value;
  // (A hand the piece covers with a cover of its own, HAND_COVERS, is left to it; a hand it leaves bare, bare.)
  if (!arms.handCover && !arms.regions.lHand && !arms.regions.Hand) for (const side of ARM_SIDES) regions[`${side}Hand`] = { blunt: 0, cut: 0, pierce: 0, deflects: false };
  return { ...protection, regions };
}

/** The kit's gaps with the arm slot's piece: the elbow's (closed, mail under it) and what hangs off the arm go with the piece. */
function gapsWithArms(gaps, arms) {
  const strip = (zones) => (zones ?? []).filter((zone) => !ARM_SLOT.zones.includes(zone));
  const zones = (list) => (gaps?.[list] === 'all' ? 'all' : [...strip(gaps?.[list]), ...arms.gaps[list]]);
  const out = { ...gaps, closed: zones('closed'), mail: zones('mail') };
  if (arms.gaps.hung) out.hung = arms.gaps.hung;
  else delete out.hung;
  return out;
}

let armChoiceList = null;
/**
 * The arm guards the arm slot offers, one of each drawn alike: { kind, design, key, name, faction, kg, tier }; not a kit's whose
 * arms are of a piece with its body, nor one with no armour on the arms.
 */
export function armChoices() {
  if (armChoiceList) return armChoiceList;
  const seen = new Set();
  armChoiceList = [];
  for (const each of pickableSets()) {
    const design = firstDesignOf(each.kind, each.key);
    const piece = armPieceOf(each.kind, design);
    if (piece.integral || !piece.armour) continue;
    const key = armKey(each.kind, design);
    // (Two kits with the same arm guard, drawn and guarding alike, offer it once: the Han foot and horse.)
    const same = `${OUTFITS[each.kind].designs[design].armor?.kind}|${JSON.stringify(piece.regions)}|${piece.extraMass.toFixed(4)}`;
    // (And one choice a key: the same kit's sets that differ only in their helm draw the same arms.)
    if (seen.has(same) || seen.has(key)) continue;
    seen.add(same);
    seen.add(key);
    armChoiceList.push({ kind: each.kind, design, key, name: ARM_NAMES[OUTFITS[each.kind].designs[design].armor?.kind] ?? each.name, faction: each.faction, kg: piece.extraMass * HELM_SLOT_BODY_KG, tier: piece.tier });
  }
  return armChoiceList;
}

/** An arm piece's key: the armour kind it is drawn from, and its kit where two kits draw the same arms with other figures. */
function armKey(kind, design) {
  return `${OUTFITS[kind].designs[design]?.armor?.kind}:${kind}`;
}

/** The helms by tier, lightest first (ARMOUR_TIERS): [[tier, choices], ...], tiers with none left out. */
export function helmChoicesByTier() {
  return ARMOUR_TIERS.map((tier) => [tier, helmChoices().filter((choice) => choice.tier === tier)]).filter(([, list]) => list.length);
}

/** The arm guards by tier, lightest first (ARMOUR_TIERS): [[tier, choices], ...], tiers with none left out. */
export function armChoicesByTier() {
  return ARMOUR_TIERS.map((tier) => [tier, armChoices().filter((choice) => choice.tier === tier)]).filter(([, list]) => list.length);
}

/** The arm slot as it stands: 'own', 'none', or the key of the arm guard worn (armChoices). */
export function armSlotOf(inputs) {
  if (inputs.outfit?.bareArms) return 'none';
  const from = inputs.outfit?.arms;
  return from && OUTFITS[from.kind] ? armKey(from.kind, from.design ?? 0) : 'own';
}

/** The arm slot set: 'own', 'none' or an armChoices key; writes `outfit.arms` and `outfit.bareArms`. */
export function setArmSlot(inputs, key) {
  const outfit = (inputs.outfit ??= { kind: 'boxing', design: 0 });
  delete outfit.arms;
  delete outfit.bareArms;
  if (key === 'none') outfit.bareArms = true;
  const choice = armChoices().find((each) => each.key === key);
  if (choice) outfit.arms = { kind: choice.kind, design: choice.design };
}

// The tiers armour is chosen by (the builder's armour picker), lightest first.
export const ARMOUR_TIERS = ['none', 'cloth', 'light', 'mail', 'heavy', 'plate'];
/**
 * The tier of armour with figures `guard` (blunt, cut, pierce) and its `stuff`: by what an edge must do to get through it
 * (cut: the share of an edge's harm it stops), mail by its stuff, plate where it is near proof and turns blows.
 */
export function armourTier(guard, { stuff = null } = {}) {
  const cut = guard?.cut ?? 0;
  if (cut <= 0.05) return 'none';
  if (stuff === 'mail') return 'mail';
  if (cut < 0.5) return 'cloth';
  if (cut < 0.8) return 'light';
  if (guard.deflects && cut >= 0.95) return 'plate';
  return 'heavy';
}

// What a kit's own helm weighs is counted in its `extraMass` (a share of the body); a helm changed in the slot moves it by the
// difference, reckoned on a man of this weight (kg) as the set cards are.
const HELM_SLOT_BODY_KG = 75;

/** The kit's own helm (its set's `helmet`, else HELMETS by its head), as a blow meets it. */
function ownHelmet(spec, kind, design) {
  return spec.helmet ?? HELMETS[OUTFITS[kind].designs[design]?.head?.kind] ?? NO_HELMET;
}

/** The kit's gaps with the head's changed: whether the throat is mail or closed goes with the helm worn (`helm`, or none). */
function gapsWithHelm(gaps, helm) {
  // (A kit's `mail: 'all'`, mail under every gap, the throat with them, is kept as it is.)
  const strip = (zones) => (zones ?? []).filter((zone) => zone !== 'neck');
  const adds = (list) => (helm?.spec.gaps?.[list]?.includes?.('neck') ? ['neck'] : []);
  const zones = (list) => (gaps?.[list] === 'all' ? 'all' : [...strip(gaps?.[list]), ...adds(list)]);
  const closed = zones('closed');
  const mail = zones('mail');
  if (!gaps && !closed.length && !mail.length) return null;
  return { ...gaps, closed, mail };
}

/**
 * The outfit's effect on the fighter, resolved for his sex: movement,
 * balance, kick strength, gear weight (share of body weight), protection
 * from harm by kind, and his own strikes' harm by limb.
 */
/**
 * What a fighter wears on his head does three things to a blow there:
 * - `mass` (kg): a fitted helmet moves with the head, so a blow's impulse
 *   must speed up head and helmet together (Δv = J / (head + helmet)): a
 *   2.5 kg helm on a ~5 kg head takes a third off the head's speed change.
 * - `padding` (0–1): the arming cap, lining, quilting or suspension under it
 *   draws the blow out over a longer contact (WORLD.helmet.paddingStretch):
 *   the same momentum, a lower peak, and peak acceleration is what strains
 *   the brain (head-injury criteria are peak-acceleration measures).
 * - `curve` (0–1): how much of it is smooth, rounded steel: a blow that is
 *   not square to it skids off (only its part along the surface normal goes
 *   in) and the slide does not wrench the head round, where skin would grip.
 *   A domed or pointed bowl is high; a flat-sided can or a soft cap low.
 * - `hold`: how it is kept on the head against a blow that would knock it off (physics.js knockHelmetOff, WORLD.helmetOff):
 *   'open' sits on the head with a chin strap at most (kettle hat, morion, jingasa, the Ming iron hat); 'half' is deep or
 *   tied on (the kabuto's cords and neck guard, the Ming elite helm's hood, a sallet and its bevor; any helm with a mask
 *   strapped to it); 'enclosed' closes round the whole head, riveted or laced to a gorget or bevor, or held in a harness
 *   (the bascinet and close helmet, the great helm, the gladiators' helms, the riot and combat helmets).
 * Masses from surviving pieces and reconstructions; kinds not listed are no helmet.
 */
export const HELMETS = {
  // Boxing headgear: foam, light, thick.
  // `face`: how the face is kept (physics/gaps.js, BLADES.gaps.zones): 'closed' behind a visor, a grille or a mask, a point
  // finding only the sights; 'sealed' behind a whole clear visor; else open (the face itself a gap in the helmet). A mask
  // worn with an open helmet (`mask` on its look: a menpo, a Ming or a Kipchak face) closes it.
  // `faceOpen`: of an open helmet's face (BLADES.gaps.zones.face), the share left bare: by default `open` there (0.8, the
  // brim and the bowl's edge the rest); less behind broad cheek pieces (0.5) or a nasal bar (0.65).
  headguard: { mass: 0.45, padding: 0.9, curve: 0.3 },
  // Modern: a riot helmet (thick liner, smooth shell); a combat helmet (pads, rounded aramid shell).
  riotHelmet: { mass: 1.5, padding: 0.85, curve: 0.75, face: 'sealed', hold: 'enclosed' },
  // A firefighter's helmet (~1.4 kg, its suspension and liner) under the aluminized hood.
  proximityHood: { mass: 1.9, padding: 0.8, curve: 0.6, face: 'sealed', hold: 'enclosed' },
  opsHelmet: { mass: 1.4, padding: 0.85, curve: 0.85, hold: 'enclosed' },
  // The great helm (2–3 kg) over a mail coif and a padded arming cap: the best padded of all; flat sides, a low crown.
  greatHelm: { mass: 2.6, padding: 0.85, curve: 0.35, face: 'closed', hold: 'enclosed' },
  // The bascinet: a pointed globular bowl on a padded lining and a mail aventail (in play visored: the hounskull, the sallet
  // and its bevor, the close helmet: all closed but for the sights).
  bascinet: { mass: 2.3, padding: 0.65, curve: 0.85, face: 'closed', hold: 'enclosed' },
  // A kabuto: a riveted bowl (2.5–3 kg with its neck guard) on a cloth lining and a hachimaki.
  kabuto: { mass: 2.8, padding: 0.55, curve: 0.7, hold: 'half' },
  jingasa: { mass: 1.0, padding: 0.3, curve: 0.85, hold: 'open' },
  // Gladiators' helmets were heavy (3–4 kg, Pompeii finds), brimmed and grilled; the secutor's smooth egg made to turn the trident.
  arenaHelm: { mass: 3.0, padding: 0.5, curve: 0.55, face: 'closed', hold: 'enclosed' },
  gladiatorHelm: { mass: 3.0, padding: 0.5, curve: 0.55, face: 'closed', hold: 'enclosed' },
  secutorHelm: { mass: 3.2, padding: 0.5, curve: 0.95, face: 'closed', hold: 'enclosed' },
  galea: { mass: 1.6, padding: 0.4, curve: 0.7, hold: 'open', faceOpen: 0.5 },
  // Sixteenth-century infantry: the combed morion, the almond cabasset, the pot helmet, the kettle hat.
  morion: { mass: 2.0, padding: 0.4, curve: 0.75, hold: 'open' },
  cabasset: { mass: 1.8, padding: 0.4, curve: 0.8, hold: 'open' },
  potHelmet: { mass: 2.2, padding: 0.4, curve: 0.7, hold: 'open' },
  kettleHat: { mass: 2.0, padding: 0.45, curve: 0.6, hold: 'open' },
  // The stechhelm (frog-mouthed jousting helm): ~9 kg of thick steel (the
  // Vienna and Nuremberg examples run 8–10 kg) standing well off the head on
  // a thick padded cap laced into it; its smooth, sweeping planes turn a
  // point aside.
  stechhelm: { mass: 9, padding: 0.95, curve: 0.8, face: 'closed', hold: 'enclosed' },
  // The Iron Pagoda: a tall bowl and its rolled lamellar aventail (~4 kg together) over a padded cap.
  // (Its aventail rolled up round the face, only the eyes showing: closed.)
  pagodaHelm: { mass: 4.0, padding: 0.6, curve: 0.8, face: 'closed', hold: 'enclosed' },
  // Steppe and Ottoman pointed bowls (the chichak with its brim and nasal).
  steppeHelm: { mass: 1.8, padding: 0.45, curve: 0.85, hold: 'open' },
  chichak: { mass: 2.0, padding: 0.45, curve: 0.85, hold: 'open', faceOpen: 0.65 },
  // The Ayyubid helmet: a pointed bowl of riveted segments (~1.6 kg) and its mail aventail (~0.8 kg) on a
  // quilted cap, the turban's wraps round its foot padding it further; steel above the turban, cloth over the rest.
  ayyubidHelm: { mass: 2.6, padding: 0.65, curve: 0.75, hold: 'half' },
  // Ming: the brimmed iron hat of the brigandine man; the elite's tall bowl. Han: an iron lamellar cap (Linzi), lightly lined.
  mingHat: { mass: 1.4, padding: 0.35, curve: 0.7, hold: 'open' },
  mingHelm: { mass: 2.0, padding: 0.45, curve: 0.85, hold: 'half' },
  // The banners' helmet: a bowl of iron (~1.4 kg with its tube) and its padded, studded hood over the ears and neck.
  qingHelm: { mass: 1.9, padding: 0.5, curve: 0.85, hold: 'open' },
  hanHelm: { mass: 1.5, padding: 0.3, curve: 0.6, hold: 'open' },
  // The Republic's bronze Montefortino (1–1.5 kg, a cast knob, a short brim) on a felt cap; the late Roman
  // ridge helmet (two iron halves on a ridge, broad cheek pieces, ~1.5 kg) on a padded lining; the Germanic and
  // Hunnic spangenhelm, a pointed bowl of riveted plates.
  montefortino: { mass: 1.3, padding: 0.35, curve: 0.85, hold: 'open', faceOpen: 0.5 },
  ridgeHelm: { mass: 1.5, padding: 0.4, curve: 0.75, hold: 'open', faceOpen: 0.5 },
  spangenhelm: { mass: 1.6, padding: 0.4, curve: 0.85, hold: 'open', faceOpen: 0.65 },
  // Mexica war helmets: carved wood and quilted cotton, animal-headed (flat planes, little curve).
  jaguarHelm: { mass: 1.0, padding: 0.45, curve: 0.35, hold: 'open' },
  eagleHelm: { mass: 1.0, padding: 0.45, curve: 0.35, hold: 'open' },
  // Soft headwear: little mass; a turban's many wraps and a fur hat pad a little.
  lionHead: { mass: 0.6, padding: 0.3, curve: 0.15 },
  turban: { mass: 0.6, padding: 0.45, curve: 0.2 },
  furHat: { mass: 0.4, padding: 0.4, curve: 0 },
  bork: { mass: 0.4, padding: 0.3, curve: 0 },
  guanYuCap: { mass: 0.2, padding: 0.15, curve: 0 },
  beanie: { mass: 0.1, padding: 0.1, curve: 0 },
  clothWrap: { mass: 0.1, padding: 0.1, curve: 0 },
  hachimaki: { mass: 0.05, padding: 0.05, curve: 0 },
  // The llautu: a few turns of braided wool cord round the head.
  llautu: { mass: 0.08, padding: 0.06, curve: 0 },
  policeCap: { mass: 0.2, padding: 0.1, curve: 0 },
  topHat: { mass: 0.15, padding: 0.1, curve: 0 },
  feltHat: { mass: 0.15, padding: 0.1, curve: 0 },
};
const NO_HELMET = { mass: 0, padding: 0, curve: 0 };

/**
 * How what is on his head is held there against a blow (HELMETS `hold`): 'open', 'half' or 'enclosed'; null for nothing that
 * could be knocked off (no helmet, a cap or a cloth under HELM_SLOT_MIN_KG, a helm bolted to the cuirass, a machine's head).
 * The helmet's own `hold` (a set's), else its kind's, else from its face (closed or sealed: enclosed); a mask strapped to an
 * open helmet ties it on as a half-enclosed one is.
 */
function helmetHoldOf(spec, helmet, head) {
  if (!head || spec.headLocked || spec.machine || !(helmet.mass >= HELM_SLOT_MIN_KG)) return null;
  const hold = helmet.hold ?? HELMETS[head.kind]?.hold ?? (helmet.face ? 'enclosed' : 'open');
  return hold === 'open' && head.mask ? 'half' : hold;
}

/** The name of the helmet on his head (HELM_NAMES, as the helmet slot calls it), else his kit's; null with none. */
export function helmetNameOf(inputs) {
  const { spec, look } = outfitOf(inputs);
  if (!look.head) return null;
  return HELM_NAMES[helmKey(look.head)] ?? wornHelm(inputs)?.spec.label ?? spec.label ?? 'helmet';
}

/** How his helmet keeps his face (HELMETS `face`): 'closed', 'sealed' or 'open'; 'bare' with nothing on his head. A mask closes an open helmet. */
function helmFaceOf(inputs, spec, look) {
  if (inputs.outfit?.bareHead) return 'bare';
  const worn = wornHelm(inputs);
  const helm = worn ? worn.helmet : spec.helmet ?? HELMETS[look.head?.kind];
  if (!helm || helm.mass === 0) return 'bare';
  if (helm.face) return helm.face;
  return look.head?.mask ? 'closed' : 'open';
}

/** A kit's protection with nothing over the head (its helm off): a bare head takes a blow, a cut and a ball as skin does. */
/**
 * Armour worn under a kit's own: a man two coats deep (double armour). The Later Jin's front ranks went so: the Korean
 * envoy Jeong Chung-sin (1621) saw long armour on their horsemen, short armour on the foot, and men in two coats; Xiong
 * Tingbi wrote of the heavily armoured "death troops" (死兵) put in front; the Manchu annals (《满文老档》) count heavy,
 * light and cotton armour, the cotton worn over the heavy to storm a wall (all as quoted secondhand). A kit's own `under`
 * (the Bayara's), or a man's (`outfit.under`: the front-rank banner men, cast.js bannerman), names one of these.
 * Each layer stops what its material stops, in order: a blow on the coat meets the coat, and what the coat lets through
 * meets the layer under it (each kind of harm kept out 1 − (1 − outer)(1 − under), where the layer `covers`); a blow
 * into a gap of the coat (physics/gaps.js) meets the layer where it lies under that gap (`zones`). Its weight adds to the
 * kit's (`extraMass`, a share of the body), and it keeps heat in as another garment does (`skin`: the share of the
 * trunk's and the limbs' skin it lies over, physics/heat.js kitHeat).
 * - mail: a riveted mail shirt to mid-thigh with sleeves to the elbow, the 'light armour' under the coat (the Qing
 *   accounts' mail under the brigandine). Guarded as the gaps' mail (weapons.js BLADES.gaps.layers: an edge turned, a
 *   point less, a blow little spread); a ball it slows only a little (mail is no proof against shot: Williams, *The
 *   Knight and the Blast Furnace*, 2003). ~8 kg (surviving mail shirts 6–10 kg) on an 80 kg man.
 */
export const UNDER_ARMOUR = {
  mail: {
    label: 'Mail shirt', extraMass: 0.1,
    // (Pierce 0.65, mail on its padding: PIERCE_SCALE.)
    guard: { blunt: 0.3, cut: 0.85, pierce: 0.65 }, bullet: 0.1,
    covers: ['torso', 'UpperArm', 'Thigh'], zones: ['armpit', 'groin', 'neck', 'elbow', 'lacing'],
    skin: { trunk: 1, limb: 0.35 },
  },
  // The kikkō manchira the Akō rōnin wore hidden under their clothes on the night of the raid (Ōishi's account and the
  // Bakufu's inquiry: mail and plated undergarments, iron hoods): small hexagonal iron plates (kikkō, "tortoise shell"),
  // each sewn into a pocket of cloth on a padded lining, side by side and not overlapping, small gaps between them; a vest
  // over the chest, back and shoulders, light, supple and silent (~3 kg: `extraMass`). The plates turn an edge well (`cut`
  // 0.8, under mail's 0.85: plates as good as rings to a cut, the gaps between them a little worse); a point finds the
  // seams between the plates more often than not (`pierce` 0.4, between the padded coat's 0.3 and mail's 0.65); a blow is
  // the padded lining's, a gambeson's (`blunt` 0.3). With it the kote of kusari mail over the forearms (`regions`: mail on
  // cloth, no padding to speak of) and the hachigane, an iron plate over the brow on the headband (`regions.head`: only
  // the forehead's share of the head, so a little of everything).
  kikko: {
    label: 'Kikkō manchira, kote and hachigane', extraMass: 0.06,
    guard: { blunt: 0.3, cut: 0.8, pierce: 0.4 }, bullet: 0.05,
    covers: ['torso', 'UpperArm', 'Forearm', 'head'], zones: ['armpit', 'neck', 'lacing'],
    regions: { Forearm: { blunt: 0.1, cut: 0.75, pierce: 0.45 }, head: { blunt: 0.12, cut: 0.3, pierce: 0.15 } },
    skin: { trunk: 0.8, limb: 0.3 },
  },
};

/** What the kit keeps out at `region` (torso, or a part: UpperArm, Thigh), as protectionAt would find it there. */
function protectionIn(protection, region) {
  const regions = protection.regions ?? {};
  return regions[region] ?? (region === 'torso' ? null : regions.limb) ?? protection;
}

/**
 * A kit's protection with a layer under it (UNDER_ARMOUR): each region it covers guarded by the two in order. An edge or a point
 * must break through each layer in turn, so their proofs add (the coat's edge proof and the mail's, weapons.js EDGE_PROOF; their
 * punctures, PUNCTURE), and the region is the one cut and pierce with that summed proof. A blow is spread by each in turn (the share
 * through each multiplied). (Was the shares through multiplied for the edge and the point too: near 1, the odds of two layers
 * multiplied far past either: the Bayara's coat over mail came to 0.9925 cut, an edge proof of ~2 kJ, no edge ever through it. The
 * user's call, 2026-11-10.)
 */
export function layeredProtection(protection, layer) {
  if (!layer) return protection;
  const through = (outer, under) => 1 - (1 - (outer ?? 0)) * (1 - under);
  const cutBoth = (outer, under) => cutOfEdgeProof(edgeProofOf(outer ?? 0) + edgeProofOf(under));
  const pierceBoth = (outer, under) => pierceOfPuncture(punctureOf(outer ?? 0) + punctureOf(under));
  const regions = { ...protection.regions };
  for (const region of layer.covers) {
    const outer = protectionIn(protection, region);
    // (A layer may guard a region with a piece of its own: `regions`, the kikkō vest's mail kote.)
    const guard = layer.regions?.[region] ?? layer.guard;
    regions[region] = { ...protection.regions?.[region], blunt: through(outer.blunt, guard.blunt), cut: cutBoth(outer.cut, guard.cut), pierce: pierceBoth(outer.pierce, guard.pierce) };
  }
  return { ...protection, bullet: { ...protection.bullet, torso: through(protection.bullet?.torso, layer.bullet) }, regions };
}

/** The layer he wears under his kit (UNDER_ARMOUR), his own before the kit's, or null. */
export function underArmourOf(inputs, spec = outfitOf(inputs).spec) {
  return UNDER_ARMOUR[inputs.outfit?.under ?? spec.under] ?? null;
}

function bareHeaded(protection) {
  return { ...protection, bullet: { ...protection.bullet, head: 0 }, regions: { ...protection.regions, head: { blunt: 0, cut: 0, pierce: 0, deflects: false } } };
}

/** A kit's protection with another kit's helm over the head (`outfit.helm`): the head as that helm guards it; the rest as it was. */
function helmedBy(protection, helm) {
  if (!helm) return protection;
  return { ...protection, bullet: { ...protection.bullet, head: helm.bullet }, regions: { ...protection.regions, head: helm.guard } };
}

export function gearTraits(inputs) {
  const { kind, design, spec, look } = outfitOf(inputs);
  // The helmet slot: another kit's helm (wornHelm) or none (`bareHead`) in place of the kit's own; its weight, its gaps.
  const helm = wornHelm(inputs);
  const bare = Boolean(inputs.outfit?.bareHead);
  const headChanged = bare || Boolean(helm);
  const helmShift = headChanged ? ((bare ? 0 : helm.helmet.mass) - ownHelmet(spec, kind, design).mass) / HELM_SLOT_BODY_KG : 0;
  // The arm slot: another kit's arm guard (armPieceOf) or none (`bareArms`) in place of the kit's own; its weight, figures, gaps.
  const arms = armsChanged(inputs, kind, design);
  const armShift = arms ? arms.extraMass - armPieceOf(kind, design).extraMass : 0;
  const female = inputs.sex === 'female';
  // His weapons by slot (loadout.js).
  const weapons = resolveArms({ ...inputs, outfit: { ...inputs.outfit, kind } });
  const bySex = female ? spec.female ?? {} : {};
  const feet = (female && look.femaleFeet) || look.feet;
  const under = underArmourOf(inputs, spec);
  return {
    ...MOVEMENT[spec.movement],
    // (A man's own `outfit.balance` before the kit's: a giant who swings a poleaxe and keeps his feet.)
    balance: (inputs.outfit?.balance ?? bySex.balance ?? spec.balance ?? 1) * heelFooting(feet?.heels),
    // Heels stand the body higher by this much (m).
    heelLift: heelLift(feet?.heels, (inputs.heightCm ?? 175) / 100),
    kick: bySex.kick ?? spec.kick ?? 1,
    // The kit's weight as a share of the body's; a man's own (`outfit.extraMass`) before the kit's (a giant in a harness that weighs what a harness weighs).
    // (And a layer under the kit, UNDER_ARMOUR: its weight added.)
    extraMass: inputs.outfit?.extraMass ?? Math.max(0, (spec.extraMass ?? 0) + (under?.extraMass ?? 0) + helmShift + armShift),
    // The part of that weight that is not armour (an exoframe's frame, a robot's battery): poise counts it as a load (physics poiseOf).
    carriedShare: inputs.outfit?.carriedShare ?? spec.carriedShare ?? 0,
    // (In the kit's own metal: ARMOUR_METALS.)
    protection: layeredProtection((() => {
      const own = tempered({ ...NO_PROTECTION, ...spec.protection }, spec.metal ?? 'iron', spec.metalTo ?? null);
      const headed = inputs.outfit?.bareHead ? bareHeaded(own) : helmedBy(own, wornHelm(inputs));
      return arms ? armedBy(headed, arms) : headed;
    })(), under),
    metal: spec.metal ?? 'iron',
    // The layer under his kit (UNDER_ARMOUR), or null: under its gaps (physics/gaps.js gapUnder), and its heat (physics/heat.js).
    under,
    deflects: Boolean(spec.deflects),
    // What covers his hands (HAND_COVERS): null, a gauntlet (the harness carries on over them); else its figures.
    handCover: arms ? arms.handCover : HAND_COVERS[spec.hands ?? (spec.fists === 'gauntlet' ? 'gauntlet' : 'bare')] ?? null,
    // What covers his feet (FOOT_COVERS): null, a sabaton (the harness carries on over them); else the shoe's own figures.
    footCover: footCoverOf(feet?.kind ?? 'bare'),
    // What his armour is drawn as, and what is on his hands and feet: what covers each place on him (coverage.js, read by
    // physics.js protectionAt where a blow lands).
    cover: { armor: look.armor?.kind ?? null, fists: arms ? arms.fists : spec.fists ?? null, hands: arms ? arms.hands : spec.hands ?? null, feet: feet?.kind ?? null, also: spec.coverAlso ?? null,
      // (The arm slot's piece: its upperArm and forearm pieces in place of the kit's, coverage.js.)
      ...(arms ? { arms: arms.table } : {}),
      // (And the helmet he wears and its aventail: its neck guard wears as laced, mail or cloth, physics/armourwear.js.)
      head: bare ? null : (helm ? helm.head : look.head)?.kind ?? null, aventail: bare ? null : (helm ? helm.head : look.head)?.aventail ?? null },
    // The helm bolted to the cuirass: the head moves only with the trunk (physics lockHead, pose, rig), and he sees only ahead.
    headLocked: Boolean(spec.headLocked) && !headChanged,
    // His skill in this kit, as a share of his own (a man who cannot turn his head fights by feel).
    skillFactor: spec.skillFactor ?? 1,
    // Poise beyond the armour's weight and shell (physics poiseOf): one rigid shell bolted together; or a man's own (`outfit.poise`: a fighter who
    // stands low and wide and leans into his man, braced behind every part he is struck on, a boss who is not driven back).
    poise: inputs.outfit?.poise ?? spec.poise ?? 0,
    // Courage from good armour: less fear, readier to close (0 to 1); a man's own (`outfit.courage`: one who never breaks) before the kit's.
    courage: inputs.outfit?.courage ?? spec.courage ?? 0,
    // Frenzied (a berserker, a gazi, a man charging in a rage): no hesitating short of contact, and rage beside a comrade
    // cut down (ai.js AI.hesitation, AI.rage); a man's own (`outfit.frenzy`) before the kit's.
    frenzy: Boolean(inputs.outfit?.frenzy ?? spec.frenzy),
    // A machine (a robot): no morale (never afraid, never runs; ai.js feelFear) and no blood (never bleeds, nothing spilt; physics.js, weaponview.js).
    machine: Boolean(spec.machine),
    // Trained to fight in ranks (formation.js): { advance, charge, testudo } — the line moves up to the enemy (closed under its shields if `testudo`; the last `charge` m at a run), or holds.
    drill: spec.drill ?? null,
    // A full plate harness: no gap for an edge (a point may still find one).
    cutProof: Boolean(spec.cutProof),
    // A fireproof suit (physics/flame.js FLAME.suit): { tpp, reflect, leak, breach }, or null.
    fireproof: spec.fireproof ?? null,
    // How far off his facing he sees (rad), where the kit narrows it (a hood's visor), unless his head is locked (headLocked's slit).
    sight: bare ? null : (helm ? helm.spec.sight : spec.sight) ?? null,
    // The kit's own say of the gaps in its rigid armour (BLADES.gaps): their chances, what is under them (`under`, `mail`), its
    // `lacing`, the zones it has none of (`closed`).
    gaps: arms ? gapsWithArms(headChanged ? gapsWithHelm(spec.gaps, helm) : spec.gaps, arms) : headChanged ? gapsWithHelm(spec.gaps, helm) : spec.gaps ?? null,
    // How much wider than the head what is worn on it is, where heads and bodies meet (not where blows land).
    headBulk: (helm ? helm.spec.headBulk : bare ? 1 : spec.headBulk) ?? 1,
    // What is on his head, as a blow there meets it (HELMETS): its mass, padding and curve; or the kit's own (`helmet`: a machine's head shell).
    helmet: bare ? NO_HELMET : helm ? helm.helmet : spec.helmet ?? HELMETS[look.head?.kind] ?? NO_HELMET,
    // How that helmet is held on (HELMETS `hold`: 'open', 'half', 'enclosed'), or null for nothing a blow could knock off.
    helmetHold: bare ? null : helm ? helmetHoldOf(helm.spec, helm.helmet, helm.head) : helmetHoldOf(spec, spec.helmet ?? HELMETS[look.head?.kind] ?? NO_HELMET, look.head),
    // A plate breastplate's curve (0 none, 1 a full globose breast): a blow or an arrow not square on it skids off, as off a helmet.
    breastplate: spec.breastplate ?? 0,
    // How the helmet keeps the face (HELMETS `face`; a mask closes an open one): 'closed', 'sealed', 'open'; 'bare' with none.
    helmFace: helmFaceOf(inputs, spec, look),
    // His second weapon (loadout.js: slot 2, a weapon kind at his belt, by his kit and his first, or his own choice), drawn when the
    // first is lost or put by; a kit loadout.js does not list keeps its own (`sidearm`, a style key) or the man's.
    sidearm: KIT_ARMS[kind] ? weapons.second : inputs.sidearm ?? spec.sidearm ?? null,
    // His third (slot 3: a weapon at the saddle, for a man who rides), drawn from the saddle when the first two are gone.
    saddle: weapons.third,
    // A hand grenade carried with this kit (weapons.js THROWABLES: 'frag', 'flashbang'), thrown once (physics/throwable.js); a man's own (`inputs.throwable`, null for none) before the kit's.
    throwable: inputs.throwable !== undefined ? inputs.throwable : spec.throwable ?? null,
    // A pistol carried at the belt (a weapon with `belt`: weapons.js wheellockPistol), drawn and fired once at a heavily armoured man
    // before the blow, then let fall (physics/beltpistol.js); a man's own (`inputs.pistol`, null for none) before the kit's.
    pistol: inputs.pistol !== undefined ? inputs.pistol : spec.pistol ?? null,
    // Weapons built into the forearms, by side (`mounted`: { r, l }, weapon kinds): one in use at a time, the other drawn on its arm.
    mounted: spec.mounted ?? null,
    // Never takes up a weapon off the floor (a beast).
    unarmed: Boolean(spec.unarmed),
    // Bolted to its mount, never thrown (a robot dog's turret or arm: physics/mounted.js keepSeat).
    bolted: Boolean(spec.bolted),
    spare: spec.spare ?? null,
    // The arrows he carries for his bow (a kit's `quiver`), or none counted (a foot archer's sheaves are brought up to him in the line).
    quiver: spec.quiver ?? null,
    // His missiles never run out (`inputs.endlessAmmo`: a mode's say, a man holding his own gate with its stores behind
    // him and hands to bring them up): his bow or gun is never spent for want of them (physics/ranged.js ammoCarried).
    endlessAmmo: Boolean(inputs.endlessAmmo),
    damageDealt: { hand: 1, foot: 1, ...spec.damageDealt },
    // A powered frame's motors: multiples of the wearer's own force, by part ({ arm, leg, trunk }; body.js ASSISTED); and the
    // share of the kit's mass bolted rigidly to his limbs, behind his blows (`limbsCarry`).
    assist: spec.assist ?? null,
    limbsCarry: spec.limbsCarry ?? 0,
    // A fist that is a frame's steel, not the man's hand: multiples of a hand's breaking force.
    fistBones: spec.fistBones ?? 1,
  };
}

/** Whether the fighter's fists are padded: an explicit choice, or the outfit's. */
export function glovedFists(inputs) {
  if (inputs.gloves !== undefined) return inputs.gloves !== false;
  return outfitOf(inputs).spec.fists === 'gloved';
}

/**
 * The colours of a design, for one fighter: 'corner' becomes his side's
 * colour, and any colours he has chosen override the design's own.
 */
export function resolveColor(value, cornerHex) {
  if (value === 'corner') return cornerHex;
  return value;
}

// ---- Rags: where a torn shirt is gone (the `rags` kit) ------------------------------------------------

/**
 * Where the rags are torn away, in the loft's own coordinates (loftbody.js): u up the trunk (0 the hips, 1 the base of the
 * neck), t along a limb (0 its root, 1 its far joint), the angle round it 0 at the front. Each man's tear is his own
 * (`outfit.tear`): `seed` (where the edges jag and the rips wander), `amount` (0..1, how much of the front is gone) and `sleeve`
 * (the side whose sleeve is torn off: 'l', 'r', 'both' or 'none'). The ribs show where the shirt is gone: the skin there is
 * drawn bare (nothing counts it covered), the V7 skin's ribs and all.
 */
export const RAGS = {
  // The hem (u) and how far it jags up and down.
  hem: 0.12, hemJag: 0.05,
  // The front torn away over the belly and the cage, from the hem up to `top` (u; lower towards its sides by `topFall`):
  // `width` rad either side of a middle that wanders `wander` rad, `widen` more per unit of u below the top, times the man's
  // `amount`; its edges jagged by `jag` rad.
  front: { top: 0.83, topFall: 0.12, width: 0.78, widen: 0.5, wander: 0.16, jag: 0.2 },
  // Under each arm a hole over the side of the cage: centred `at` rad off the front, `half` rad and `span` (u) across, jagged by `jag` of its size.
  side: { at: 1.9, half: 0.55, span: [0.38, 0.7], jag: 0.15 },
  // A hole worn through the back (at most `count`), its size (rad, u).
  back: { count: 1, half: 0.3, tall: 0.1 },
  // Sleeves: the one torn off leaves a stub to `stub` of the upper arm; the other ends ragged at `end` (± `jag`).
  sleeve: { stub: 0.12, end: 0.7, jag: 0.12 },
  // The breeches cut off down the shin (a share of it), ± `jag`.
  trousers: { hem: 0.4, jag: 0.08 },
  // Strips of the shirt left hanging from the torn edges: length (m, for a 1.8 m man) at most and at least.
  strips: { longest: 0.24, shortest: 0.1 },
  // A man's tear when none is given.
  plain: { seed: 1, amount: 0.8, sleeve: 'l' },
};

/** A seeded share 0..1 of a number (the same seed, salt and index give the same share). */
const ragHash = (seed, salt, index = 0) => {
  const x = Math.sin(seed * 12.9898 + salt * 78.233 + index * 37.719) * 43758.5453;
  return x - Math.floor(x);
};
/** A ragged wave round a circle (periodic in 2π), about −1..1: sines of whole frequencies `from`..`to` in seeded phases. */
function ragWave(x, seed, salt, from = 2, to = 7) {
  let sum = 0;
  let norm = 0;
  for (let k = from; k <= to; k += 1) {
    sum += Math.sin(k * x + ragHash(seed, salt, k) * Math.PI * 2) / k;
    norm += 1 / k;
  }
  return (sum / norm) * 1.6;
}

/** A man's tear, completed. */
export const ragTear = (outfit) => ({ ...RAGS.plain, ...outfit?.tear });

/** Whether the shirt is torn away at (u, angle) on the trunk. */
export function ragTorn(tear, u, angle) {
  const { seed, amount } = tear;
  const a = Math.atan2(Math.sin(angle), Math.cos(angle));
  if (u < RAGS.hem + RAGS.hemJag * ragWave(angle * 3, seed, 1, 2, 9)) return true;
  // The front: open from the hem up over the belly and the cage, its top rounded.
  const f = RAGS.front;
  const middle = f.wander * ragWave(u * 5, seed, 2, 1, 4);
  const half = amount * (f.width + f.widen * Math.max(0, f.top - u)) + f.jag * ragWave(u * 16, seed, 3, 2, 8);
  const off = Math.abs(a - middle);
  if (off < half && u < f.top - f.topFall * (off / Math.max(0.1, half)) ** 2 + 0.03 * ragWave(a * 4, seed, 4)) return true;
  // Under the arms.
  const s = RAGS.side;
  for (const sign of [1, -1]) {
    const across = (a * sign - s.at) / (s.half * (0.6 + 0.4 * amount));
    const up = (u - (s.span[0] + s.span[1]) / 2) / ((s.span[1] - s.span[0]) / 2);
    if (across * across + up * up < 1 + s.jag * ragWave(Math.atan2(up, across), seed, sign > 0 ? 5 : 6, 2, 7)) return true;
  }
  // Worn through at the back: the more torn the man's shirt, the more holes.
  const b = RAGS.back;
  for (let hole = 0; hole < Math.round(b.count * amount); hole += 1) {
    const at = Math.PI + (ragHash(seed, 9, hole) - 0.5) * 1.6;
    const high = 0.3 + ragHash(seed, 10, hole) * 0.45;
    const across = Math.atan2(Math.sin(angle - at), Math.cos(angle - at)) / b.half;
    const up = (u - high) / b.tall;
    if (across * across + up * up < 1 + 0.4 * ragWave(Math.atan2(up, across), seed, 11 + hole, 2, 6)) return true;
  }
  return false;
}

/** Whether a sleeve (side 'l' or 'r') is torn away at (t, angle) down the upper arm. */
export function ragSleeveTorn(tear, side, t, angle) {
  const gone = tear.sleeve === side || tear.sleeve === 'both';
  const end = gone ? RAGS.sleeve.stub : RAGS.sleeve.end;
  return t > end + RAGS.sleeve.jag * ragWave(angle, tear.seed, side === 'l' ? 7 : 8, 2, 8);
}

/** Whether the breeches are torn away at (t, angle) down the shin. */
export function ragHemTorn(tear, side, t, angle) {
  return t > RAGS.trousers.hem + RAGS.trousers.jag * ragWave(angle, tear.seed, side === 'l' ? 12 : 13, 2, 8);
}

/**
 * The strips of the shirt left hanging, each { u, angle, length (share of `strips.longest`) }: from the hem at the torn
 * front's edges, and behind; how many by how torn the shirt is.
 */
export function ragStrips(tear) {
  const { seed, amount } = tear;
  const f = RAGS.front;
  const half = amount * (f.width + f.widen * (f.top - RAGS.hem));
  const strips = [
    { u: RAGS.hem + 0.02, angle: half + 0.05, length: 0.55 + 0.45 * ragHash(seed, 20) },
    { u: RAGS.hem + 0.02, angle: -half - 0.05, length: 0.45 + 0.5 * ragHash(seed, 21) },
    { u: RAGS.hem + 0.01, angle: Math.PI + (ragHash(seed, 22) - 0.5) * 1.2, length: 0.4 + 0.5 * ragHash(seed, 23) },
  ];
  if (amount > 0.6) strips.push({ u: RAGS.hem + 0.01, angle: (ragHash(seed, 24) < 0.5 ? 1 : -1) * (2.3 + ragHash(seed, 25) * 0.5), length: 0.4 + 0.4 * ragHash(seed, 26) });
  return strips;
}
