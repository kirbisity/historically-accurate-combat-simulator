// Who is cast with which photo face (photoface.js): which face set (facecatalog.js: a people of today, or one of three
// historical peoples, four men and four women each) each culture or faction of the game draws its faces from, and where
// each set's people are from on the map. Plain data, to be edited: a fighter or an outfit may name its own (`faceRegion`:
// a set or a list), which wins over these tables.
//
// The "regions" of the names below are the face sets (an origin is a set): the code that reads them (the creators, the
// casting, the head's shape) is the same whatever a region is made from. A fighter's face is one face of his origin's set,
// dealt at random (photoface.js photoFaceFor).
//
// Before the sets the faces were regional average-face composites (England, Taiwan, Samoa ...): a fighter, a save or a
// story that still names one of those regions is given the set most like it (LEGACY_REGION_SETS), not merely the nearest
// on the map (an origin with no set falls back to a similar one: the user's call, 2026-11-28).

import { SKIN_LADDER, shadeTone, toneShade } from './skintones.js';
import { FACE_GROUPS, FACE_SETS, placeDistance } from './facecatalog.js';

/** Each set's place (latitude, longitude, degrees), for the nearest-set fallback. */
export const REGION_PLACES = Object.fromEntries(Object.entries(FACE_SETS).map(([id, set]) => [id, set.place]));

/**
 * The average-face regions the game named before the face sets, each with the set most like its people (what a fighter or a
 * save naming one is cast from). Where a region has no set of its own, the choice is by the people's look, not the map:
 * north India and the Afghan set share the Indo-Iranian north-west; South India's faces too (no set is nearer in look; the
 * skin is taken darker by the fighter's tone, toneShift); the Turks, Arabs and Levantines the Iranian set; the Balkans' and
 * the West Slavs' peoples the Russian; Austria, Czechia and Hungary the German; Italy the Graeco-Roman (the one Italian
 * face set, Mediterranean); Brazil the Puerto Rican (a mixed people of the same three ancestries); Argentina the Spanish;
 * Peru the pre-colonial Andean; Burma, Cambodia and Vietnam the Thai; Samoa the Filipino (the one Pacific face set);
 * Tibet the Mongolian; Taiwan the Chinese; Chad and Cameroon the West African.
 */
export const LEGACY_REGION_SETS = {
  england: 'british', ireland: 'irish', france: 'french', germany: 'german', netherlands: 'dutch', switzerland: 'swiss', austria: 'german',
  sweden: 'swedish', poland: 'russian', czechRepublic: 'german', hungary: 'german', romania: 'russian', serbia: 'russian', ukraine: 'russian', russia: 'russian',
  italy: 'graecoRoman', spain: 'spanish', greece: 'graecoRoman', turkey: 'iranian', israel: 'iranian', lebanon: 'iranian', iraq: 'iranian', iran: 'iranian',
  saudiArabia: 'iranian', afghanistan: 'afghan', uzbekistan: 'uzbek', mongolia: 'mongolian', tibet: 'mongolian', china: 'chinese', taiwan: 'chinese',
  korea: 'korean', japan: 'japanese', india: 'afghan', southIndia: 'afghan', burma: 'thai', thailand: 'thai', cambodia: 'thai',
  vietnam: 'thai', philippines: 'filipino', samoa: 'filipino', ethiopia: 'ethiopian', chadCameroon: 'westAfrican', westAfrica: 'westAfrican', southAfrica: 'blackSouthAfrican',
  africanAmerican: 'africanAmerican', whiteAmerican: 'whiteAmerican', mexico: 'mexican', puertoRico: 'puertoRican', peru: 'preColonialAndean', brazil: 'puertoRican', argentina: 'spanish',
};

/** An origin as a set: a set's id as it is, an old region's its set (LEGACY_REGION_SETS), anything else null. */
export const toOrigin = (id) => (FACE_SETS[id] ? id : LEGACY_REGION_SETS[id] ?? null);

/**
 * The sets each outfit kind (outfits.js) draws faces from: a fighter gets one of them at random, then a face of that set.
 * The Later Jin's bannermen and the Jin's iron pagoda are the Jurchen; Rome's soldiers and its arena's men the
 * Graeco-Roman (with the provinces' peoples where a kind was raised among them); the Ottomans and the Seljuk ghazis the
 * Iranian (no Turkish set: the nearest in look), the steppe's peoples the Mongolian and the Uzbek; the Mexica and the Inca
 * the pre-colonial Andean (the one indigenous American set), the Mexica the Mexican too.
 */
export const KIT_REGIONS = {
  // Japan
  samurai: ['japanese'], ashigaru: ['japanese'], samuraiTosei: ['japanese'], oyoroi: ['japanese'], ronin: ['japanese'], kensei: ['japanese'], yakuza: ['japanese'], sohei: ['japanese'], sumo: ['japanese'],
  wokou: ['japanese', 'chinese'], wokouArmoured: ['japanese', 'chinese'],
  // China
  mingGarrison: ['chinese'], mingBrigandine: ['chinese'], mingEliteInfantry: ['chinese'], mingElite: ['chinese'], mingIronLamellar: ['chinese'],
  hanSoldier: ['chinese'], hanCavalry: ['chinese', 'mongolian'], kungfu: ['chinese'], wuxia: ['chinese'], guanYu: ['chinese'], monk: ['chinese'],
  // The Jurchen: the Jin's iron pagoda, the Later Jin's banners.
  ironPagoda: ['jurchen'], bannerArmour: ['jurchen'], bayara: ['jurchen'],
  // Korea
  dobok: ['korean'],
  judogi: ['japanese'],
  // The steppe
  steppeLight: ['mongolian', 'uzbek'], steppeMedium: ['mongolian', 'uzbek'], kheshig: ['mongolian'],
  xiongnu: ['mongolian', 'uzbek'], hun: ['uzbek', 'mongolian'], hunNoble: ['uzbek', 'mongolian'],
  // The Cumans (Kipchaks) of the Pontic steppe, west Eurasian and east mixed: the Uzbek (a people of Kipchak descent among
  // others) and the Rus' they lived among and married into.
  cumanHeavy: ['uzbek', 'russian'],
  // Rome and the arena
  legionary: ['graecoRoman'], republicanLegionary: ['graecoRoman'], centurion: ['graecoRoman'], romanAuxiliary: ['graecoRoman', 'spanish', 'french'], lateRoman: ['graecoRoman', 'german'],
  maximus: ['spanish', 'graecoRoman'], commodus: ['graecoRoman'], secutor: ['graecoRoman'], murmillo: ['graecoRoman', 'french'], thraex: ['graecoRoman', 'russian'],
  hoplomachus: ['graecoRoman'], retiarius: ['graecoRoman'], lorarius: ['graecoRoman'], scissor: ['graecoRoman'],
  goth: ['german', 'swedish'], gothNoble: ['german', 'swedish'],
  cataphract: ['iranian'], parthianArcher: ['iranian'],
  // Medieval and early modern Europe
  knight: ['british', 'french', 'german'], templar: ['french', 'british'], tournament: ['german', 'swiss'], joan: ['french'],
  footman: ['british', 'french', 'german'], archer: ['british', 'irish'], commoner: ['british', 'french', 'german'], levy: ['british', 'french'],
  forger: ['german'], rags: ['british', 'irish'],
  conquistadorPlate: ['spanish'], conquistadorQuilted: ['spanish'],
  // The Islamic world
  azap: ['iranian'], janissary: ['iranian', 'graecoRoman'], ottomanHeavy: ['iranian'], gaziAlp: ['iranian', 'uzbek'], saladin: ['iranian'],
  // The Americas
  mexicaWarrior: ['preColonialAndean', 'mexican'], mexicaElite: ['preColonialAndean', 'mexican'], incaUncu: ['preColonialAndean'], incaNoble: ['preColonialAndean'],
  // Victorian London
  victorianLady: ['british'], victorianGent: ['british'],
};

/** Everyone else (modern kits, boxers) by skin tone (skintones.js). */
export const TONE_REGIONS = {
  porcelain: ['swedish', 'finnish', 'british', 'russian'],
  light: ['whiteAmerican', 'british', 'german', 'irish', 'dutch'],
  lightTan: ['spanish', 'french', 'iranian'],
  medium: ['mexican', 'puertoRican', 'filipino'],
  tan: ['afghan', 'puertoRican', 'mexican', 'thai'],
  deep: ['africanAmerican', 'westAfrican', 'blackSouthAfrican', 'ethiopian'],
};

/** Great-circle distance between two origins (radians). */
export function regionDistance(a, b) {
  return placeDistance(REGION_PLACES[toOrigin(a)] ?? [0, 0], REGION_PLACES[toOrigin(b)] ?? [0, 0]);
}

/** The origin nearest `region` among `available` (itself, or an old region's set, if it is there). */
export function nearestRegion(region, available) {
  const origin = toOrigin(region) ?? region;
  if (available.includes(origin)) return origin;
  let best = null;
  for (const candidate of available) if (best === null || regionDistance(origin, candidate) < regionDistance(origin, best)) best = candidate;
  return best;
}

/**
 * The kits worn by no human (an animal's coat, a machine's shell): such a fighter has no people and no origin, and no
 * photo face (photoface.js). Never cast by skin tone: a gorilla's dark coat is not a people's skin, and to give an ape a
 * human origin from it would repeat the racist likening of Black people to apes.
 */
export const NON_HUMAN_KITS = new Set(['silverback', 'humanoid', 'miniHumanoid', 'combatBot', 'monkeyFur', 'go2Dog', 'spotDog', 'vision60Dog']);
/** Whether a fighter is a person, with a people and an origin (not an animal or a machine). */
export const hasOrigin = (inputs) => !NON_HUMAN_KITS.has(inputs?.outfit?.kind) && !inputs?.build?.rigid;

/** The sets a fighter's face is drawn from: his own `faceRegion` (sets, or old regions as their sets), his outfit's, his kit's, or his skin tone's (none for an animal or a machine). */
export function regionsFor(inputs, outfitRegion = null) {
  if (!hasOrigin(inputs)) return [];
  const own = inputs.faceRegion ?? inputs.look?.faceRegion ?? outfitRegion;
  const named = own ? [own].flat().map(toOrigin).filter(Boolean) : [];
  return named.length ? named : kitRegions(inputs);
}

/** The regions his kit (or, without a kit of a people, his skin tone) gives him: everything but a `faceRegion` of his own. */
const kitRegions = (inputs) => KIT_REGIONS[inputs.outfit?.kind] ?? TONE_REGIONS[inputs.look?.skinTone ?? 'medium'] ?? TONE_REGIONS.medium;

// ---- Choosing an origin: the character creator -------------------------------------------------------------------------
//
// In the character creators (menu.js's wizard; main.js's builder form, the sandbox's corners and the level's character) the player may say where a fighter is from: one of the face sets, for his sex,
// whatever he wears and whatever he fights with (a Korean in a knight's harness, an Englishman in a samurai's). It is kept as
// `look.faceRegion`, which wins over his kit's (regionsFor). Left alone, he is cast as before, from his kit: the creator shows
// that kit's commonest region (originOf) as the one chosen, and writes nothing until the player changes it.
//
// The skin is the origin's, within reason. Each set has a tone of the game's ladder (SKIN_TONES, lightest to deepest) that
// its faces stand for, and the player may slide it, smoothly, up to a step or so either way (TONE_REACH; the shade,
// `look.skinShade`, skintones.js): lighter or darker men of the same people, not a different people (that is what the origin
// is for). The photo face's own skin (its photo's, photoface.js) is made lighter or darker by the ratio of the chosen
// shade's brightness to the set's tone's, its hue kept, so the set's own tone leaves the face's skin exactly as it was. Only a fighter with an origin of his own is shifted: everyone else's `skinTone` (the presets', the dealt men's) never
// touched the photo skin, and still does not.

/** The origins offered, grouped as the sets are (facecatalog.js FACE_GROUPS), each labelled as its set is (a people). */
export const REGION_ORIGINS = Object.entries(FACE_GROUPS).map(([group, { label }]) => ({
  label,
  regions: Object.fromEntries(Object.entries(FACE_SETS).filter(([, set]) => set.group === group).map(([id, set]) => [id, set.label])),
}));

/** An origin's name, as the creator shows it (an old region's, its set's). */
export const regionName = (region) => FACE_SETS[toOrigin(region)]?.label ?? region;

/**
 * The tone of the game's ladder (SKIN_TONES) each set stands for: the middle of the range the player may pick from: the tone
 * a player would call its people's skin. The faces' measured skins (manifest.json `skin`; tools/photofaces/ft_tones.mjs
 * prints each set's median against the ladder) keep this order but sit about a step under the ladder's colours (the photos'
 * exposure), so they check the order and do not set the tone. Light for northern and central Europe and White Americans;
 * light tan round the Mediterranean, in Iran and Central and East Asia; medium for Afghans, Southeast Asia, Mexico, Puerto
 * Rico and the Andes; deep for Africa and African Americans.
 */
export const REGION_TONES = {
  british: 'light', dutch: 'light', finnish: 'light', french: 'light', german: 'light', irish: 'light', russian: 'light', swedish: 'light', swiss: 'light', whiteAmerican: 'light',
  spanish: 'lightTan', graecoRoman: 'lightTan', iranian: 'lightTan', uzbek: 'lightTan', chinese: 'lightTan', japanese: 'lightTan', korean: 'lightTan', mongolian: 'lightTan', jurchen: 'lightTan',
  afghan: 'medium', filipino: 'medium', thai: 'medium', mexican: 'medium', puertoRican: 'medium', preColonialAndean: 'medium',
  blackSouthAfrican: 'deep', ethiopian: 'deep', westAfrican: 'deep', africanAmerican: 'deep',
};

/**
 * How far from its set's tone the player may move a fighter's skin, in steps of the ladder: one either way for most, the
 * ladder's ends cutting it short (a West African may be tan or deep). Two for the peoples whose faces span a wide spread of
 * skins: a mixed population (Puerto Ricans, African Americans) or South Africa's.
 */
export const TONE_REACH = { steps: 1, wide: { puertoRican: 2, africanAmerican: 2, blackSouthAfrican: 2 } };

const TONE_LADDER = SKIN_LADDER;

/** The tone an origin's set stands for (REGION_TONES; an old region's, its set's), medium for one not listed. */
export const regionTone = (region) => REGION_TONES[toOrigin(region)] ?? 'medium';

/** The tones a fighter of `region` may have, lightest first: the region's own, and TONE_REACH steps either way. */
export function toneRange(region) {
  const middle = TONE_LADDER.indexOf(regionTone(region));
  const reach = TONE_REACH.wide[toOrigin(region)] ?? TONE_REACH.steps;
  return TONE_LADDER.slice(Math.max(0, middle - reach), middle + reach + 1);
}

/** `tone` kept within `region`'s range: itself if it is in it, else the nearer end; the region's own tone for none. */
export function clampTone(region, tone) {
  const range = toneRange(region);
  if (range.includes(tone)) return tone;
  if (!TONE_LADDER.includes(tone)) return regionTone(region);
  return TONE_LADDER.indexOf(tone) < TONE_LADDER.indexOf(range[0]) ? range[0] : range[range.length - 1];
}

/**
 * Where a fighter is from, as the creator shows it, among the `available` origins (the sets with faces of his sex): his own
 * `faceRegion` (the first, if a list), else his kit's commonest (KIT_REGIONS' first, or his skin tone's), each the nearest of
 * those there are.
 */
export function originOf(inputs, available, outfitRegion = null) {
  if (!hasOrigin(inputs)) return null;
  const own = inputs.faceRegion ?? inputs.look?.faceRegion ?? outfitRegion;
  const regions = own ? (Array.isArray(own) ? own : [own]) : kitRegions(inputs);
  return nearestRegion(regions[0], available);
}

/**
 * The shades (skintones.js: places on the ladder, fractional between two tones) a fighter of `region` may have, [lightest,
 * deepest]: the ends of his toneRange. With no region (drawn faces), the whole ladder.
 */
export function toneSpan(region) {
  if (!region) return [0, TONE_LADDER.length - 1];
  const range = toneRange(region);
  return [TONE_LADDER.indexOf(range[0]), TONE_LADDER.indexOf(range[range.length - 1])];
}

/**
 * A look's shade, kept within `region`'s span: its own `skinShade` if it has one, else its named tone's (clampTone), so a
 * fighter made before the slider (or given only a tone) keeps the shade he had.
 */
export function skinShadeOf(region, look) {
  const [low, high] = toneSpan(region);
  if (Number.isFinite(look?.skinShade)) return Math.min(high, Math.max(low, look.skinShade));
  return region ? TONE_LADDER.indexOf(clampTone(region, look?.skinTone)) : toneShade(look?.skinTone);
}

/** Set a look's shade (rounded to a hundredth of a step) and, with it, the nearest named tone, for whatever reads the name. */
export function setShade(look, shade) {
  look.skinShade = Math.round(shade * 100) / 100;
  look.skinTone = shadeTone(look.skinShade);
  return look;
}

/**
 * A look's origin and shade after his sex is changed (or a save names an old region): an origin with no faces among
 * `available` becomes the nearest that has some (an old region its set), and the shade is kept within its span. Nothing for a look with
 * no origin of its own.
 */
export function settleOrigin(look, available) {
  if (!look?.faceRegion || !available?.length) return look;
  const own = Array.isArray(look.faceRegion) ? look.faceRegion[0] : look.faceRegion;
  const origin = nearestRegion(own, available);
  if (origin === own && !Array.isArray(look.faceRegion) && (!Number.isFinite(look.skinShade) || look.skinShade === skinShadeOf(origin, look))) return look;
  look.faceRegion = origin;
  return setShade(look, skinShadeOf(origin, look));
}

/**
 * The shades a photo face's skin is moved from and to, or null to leave it as its photo's: only a fighter with an origin of
 * his own (`look.faceRegion`), whose shade (kept within the origin's span) is not the origin's own tone.
 */
export function toneShift(inputs) {
  const own = inputs.look?.faceRegion;
  const origin = toOrigin(Array.isArray(own) ? own[0] : own);
  if (!origin || (!inputs.look?.skinTone && !Number.isFinite(inputs.look?.skinShade))) return null;
  const from = TONE_LADDER.indexOf(regionTone(origin));
  const to = skinShadeOf(origin, inputs.look);
  return Math.abs(to - from) < 0.005 ? null : { from, to };
}

// ---- The head's shape by region ----------------------------------------------------------------------------------------
//
// Average tendencies of each people's face and skull, as gentle offsets (-1 .. 1, 0 the middle of all of them) that
// photohead.js applies over the body-driven head: a fighter gets his set's, a little jitter, and his face's own measured nose
// width (tools/photofaces/ft_build.py, from the landmarks). Moderate on purpose: tendencies, not types. Coarse readings of the anthropometric
// literature (README, "Photo faces"): Farkas et al. 2005 (facial measurements across ethnic groups), Zhuang et al. 2010 (US
// workers by ethnicity), Le et al. 2002 (Asian and North American Caucasian proportions), and the classic cephalic-index
// surveys summarised in Martin & Saller.
//   noseBridge  height of the bridge          noseWidth  width at the wings          brow   depth of the brow ridge
//   cheekbone   prominence of the cheekbones  cheekWidth how far apart they sit      socket depth of the eye sockets
//   lidFold     fullness of the upper lid (the epicanthic region: a flatter mid-face)   lips   fullness of the lips
//   jaw         width of the jaw              chin       projection of the chin        faceLength  long (+) or broad (-) face
//   cephalic    breadth of the skull for its length (+ broad, - long)

const SHAPE_GROUPS = {
  northEurope: { noseBridge: 0.6, noseWidth: -0.4, brow: 0.5, cheekbone: 0, cheekWidth: -0.2, socket: 0.4, lidFold: -0.5, lips: -0.4, jaw: 0, chin: 0.3, faceLength: 0.3, cephalic: -0.1 },
  centralEurope: { noseBridge: 0.5, noseWidth: -0.3, brow: 0.4, cheekbone: 0.1, cheekWidth: 0, socket: 0.3, lidFold: -0.4, lips: -0.3, jaw: 0.2, chin: 0.2, faceLength: 0.1, cephalic: 0.5 },
  mediterranean: { noseBridge: 0.7, noseWidth: -0.1, brow: 0.5, cheekbone: 0, cheekWidth: -0.1, socket: 0.4, lidFold: -0.3, lips: 0, jaw: 0, chin: 0.1, faceLength: 0.4, cephalic: -0.2 },
  westAsia: { noseBridge: 0.8, noseWidth: 0, brow: 0.6, cheekbone: 0, cheekWidth: -0.1, socket: 0.5, lidFold: -0.3, lips: 0, jaw: 0, chin: 0, faceLength: 0.4, cephalic: 0.1 },
  southAsia: { noseBridge: 0.3, noseWidth: 0.2, brow: 0.2, cheekbone: 0, cheekWidth: -0.2, socket: 0.3, lidFold: -0.2, lips: 0.3, jaw: -0.1, chin: 0, faceLength: 0.2, cephalic: -0.4 },
  centralAsia: { noseBridge: 0, noseWidth: 0.1, brow: 0.1, cheekbone: 0.4, cheekWidth: 0.4, socket: 0, lidFold: 0.3, lips: 0, jaw: 0.3, chin: 0, faceLength: -0.2, cephalic: 0.6 },
  eastAsia: { noseBridge: -0.7, noseWidth: 0.3, brow: -0.4, cheekbone: 0.6, cheekWidth: 0.6, socket: -0.6, lidFold: 0.8, lips: 0.1, jaw: 0.3, chin: -0.3, faceLength: -0.2, cephalic: 0.6 },
  southeastAsia: { noseBridge: -0.6, noseWidth: 0.6, brow: -0.2, cheekbone: 0.3, cheekWidth: 0.3, socket: -0.4, lidFold: 0.5, lips: 0.4, jaw: 0.1, chin: -0.2, faceLength: -0.3, cephalic: 0.4 },
  westAfrica: { noseBridge: -0.3, noseWidth: 0.9, brow: 0.2, cheekbone: 0.2, cheekWidth: 0, socket: 0, lidFold: -0.2, lips: 0.9, jaw: 0.2, chin: -0.1, faceLength: 0, cephalic: -0.6 },
  eastAfrica: { noseBridge: 0.3, noseWidth: 0.3, brow: 0.2, cheekbone: 0.2, cheekWidth: -0.2, socket: 0.1, lidFold: -0.2, lips: 0.5, jaw: -0.2, chin: 0, faceLength: 0.5, cephalic: -0.5 },
  andes: { noseBridge: 0.2, noseWidth: 0.3, brow: 0.1, cheekbone: 0.5, cheekWidth: 0.4, socket: 0, lidFold: 0.2, lips: 0.2, jaw: 0.3, chin: 0, faceLength: 0, cephalic: 0.4 },
  caribbeanBrazil: { noseBridge: 0, noseWidth: 0.5, brow: 0.2, cheekbone: 0.1, cheekWidth: 0, socket: 0.1, lidFold: -0.2, lips: 0.5, jaw: 0.1, chin: 0, faceLength: 0, cephalic: -0.2 },
  polynesia: { noseBridge: 0, noseWidth: 0.6, brow: 0.3, cheekbone: 0.3, cheekWidth: 0.3, socket: 0, lidFold: 0, lips: 0.5, jaw: 0.6, chin: 0.2, faceLength: 0.1, cephalic: 0.4 },
};

/** Each set's group of shape tendencies. (South Asia and Polynesia have no set of their own: their groups stay for the shapes' sake.) */
const REGION_GROUP = {
  british: 'northEurope', irish: 'northEurope', dutch: 'northEurope', swedish: 'northEurope', finnish: 'northEurope', french: 'northEurope', whiteAmerican: 'northEurope',
  german: 'centralEurope', swiss: 'centralEurope', russian: 'centralEurope',
  spanish: 'mediterranean', graecoRoman: 'mediterranean',
  iranian: 'westAsia', afghan: 'westAsia',
  uzbek: 'centralAsia', mongolian: 'eastAsia', chinese: 'eastAsia', korean: 'eastAsia', japanese: 'eastAsia', jurchen: 'eastAsia',
  thai: 'southeastAsia', filipino: 'southeastAsia',
  westAfrican: 'westAfrica', blackSouthAfrican: 'westAfrica', africanAmerican: 'westAfrica', ethiopian: 'eastAfrica',
  mexican: 'andes', preColonialAndean: 'andes', puertoRican: 'caribbeanBrazil',
};

/** A few sets' own departures from their group (the Jurchen's broad, high cheekbones as the Mongols'). */
const REGION_TWEAKS = {
  mongolian: { faceLength: -0.4, cheekWidth: 0.8, cheekbone: 0.8 },
  jurchen: { cheekWidth: 0.7, cheekbone: 0.7 },
  korean: { cephalic: 0.8 },
  japanese: { faceLength: 0, cephalic: 0.4 },
  africanAmerican: { noseBridge: -0.1, noseWidth: 0.7, lips: 0.7 },
  swedish: { faceLength: 0.4 },
  finnish: { cheekWidth: 0.1, faceLength: 0.1 },
  irish: { faceLength: 0.2, chin: 0.2 },
};

/** The shape offsets of an origin (its set's group's, and its own tweaks; an old region's, its set's). */
export function regionShape(region) {
  const origin = toOrigin(region);
  return { ...(SHAPE_GROUPS[REGION_GROUP[origin]] ?? {}), ...(REGION_TWEAKS[origin] ?? {}) };
}

/** The origin's group (SHAPE_GROUPS), or null. */
export const regionGroup = (region) => REGION_GROUP[toOrigin(region)] ?? null;

/**
 * The groups with a head of their own (headgrid-data.js, tools/headbases.mjs): the four whose faces' measures are published by
 * group (North American White, Turkish, Chinese, African American: the tool's sources). Every other head is a mix of these.
 */
export const HEAD_BASE_GROUPS = ['northEurope', 'westAsia', 'eastAsia', 'westAfrica'];

/** A group's shape offsets (SHAPE_GROUPS). */
export const groupShape = (group) => ({ ...(SHAPE_GROUPS[group] ?? {}) });

/** Detail the photo shader paints, 0..1: freckle-prone peoples (by set), and how heavy a man's beard shadow is by group. */
export const REGION_DETAIL = {
  freckles: { irish: 1, british: 0.7, swedish: 0.6, finnish: 0.6, dutch: 0.5, whiteAmerican: 0.5, german: 0.4, russian: 0.4, french: 0.3, swiss: 0.3 },
  beard: { westAsia: 1, mediterranean: 0.85, southAsia: 0.8, centralEurope: 0.75, northEurope: 0.7, latin: 0.6, andes: 0.35, caribbeanBrazil: 0.5, westAfrica: 0.5, eastAfrica: 0.5, centralAsia: 0.45, polynesia: 0.5, eastAsia: 0.3, southeastAsia: 0.25 },
};
