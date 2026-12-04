// Surface detail drawn by maps instead of geometry: the fine relief of the armours (mail's rings, laced lamellae in the steppe's
// and the Japanese manner, plate's hammered face) and of the places' surfaces (masonry, paving, earth, grass, sand...) baked in
// Blender from modelled geometry into tiling maps (tools/blender/*.py), and the pieces that carry them drawn as smooth shells with
// texture coordinates in the tile's own units. This file is the plain part (no Three.js: the skin worker builds the shells too);
// detailtex.js makes the textures and the materials.
//
// `#maps=off` in the page's address draws everything as before (the mail painted ring by ring, each lamella its own plate, the
// castle's own painted stone, the painted grounds), for comparing the two in one build; `boxer.detailMaps()` says which is in force.

// (pieceMaterial lives with the armour's table, armourkinds.js, where the simulation reads it; named here for the drawing.)
export { pieceMaterial } from './armourkinds.js';

/** Whether an address's hash asks for the detail maps (anything but `maps=off` does). */
export function detailMapsWanted(hash = '') {
  return !/(^|[#&])maps=off\b/.test(hash);
}

/** Whether the detail maps are drawn (read once from the address). */
// `polish`: what a metal tile's baked roughness is multiplied by. The tiles were baked near 0.45, a satin finish, on
// which the sun's highlight spreads over every plate turned toward it: a harness in sunlight was white all over and
// showed nothing of the place. Kept armour is brighter than that (white harness was burnished, and scoured with
// sand and oil): at 0.55 of the baked figure a plate shows the sky where it is turned up, the ground's colour
// where it is turned down and the walls or the wood on its sides, and the sun as a highlight. By eye in the arena.
// `sideShare`: the share of each picture's side the card is given (detailtex.js detailSized; main.js sets it from the device's
// class, deviceclass.js `detailSide`): 1, the pictures as packed; 0.5, each drawn down to half its side before it is uploaded,
// a quarter of its memory (the cloth atlas, 2048 a side, is 22 MB with its mipmaps, each armour tile at 1024 is 5.6).
// `folds`: the octaves of the cloth's folds drawn (CLOTH_FOLDS; deviceclass.js `clothFolds`): 2 the drape's ripples and a finer
// set within them, 1 the ripples alone (a phone), 0 none.
export const DETAIL_MAPS = { on: detailMapsWanted(typeof location !== 'undefined' ? location.hash ?? '' : ''), polish: 0.55, sideShare: 1, folds: 2 };

/**
 * The armour tiles. `band`: each kind's texture coordinates are offset by its band in u (a whole number of tiles, so the picture
 * is the same), which is how the view tells the kinds apart (`detailKindOf`) without a vertex attribute of its own; the skin's
 * own coordinates are all below 1. `tile` (m): a tile's side, or [round, up] for an oblong one. The laced tiles count plates:
 * `columns` plates across at `pitch` (m) each, `rows` rows up at `row` (m) each (`hangs`: scales, each row's foot over the next
 * row's heads, not lamellae's heads over the feet above). `strip`: a band along an edge, not a field (v 0 at the edge, 1 inward).
 * `masks`: what a tile's masks are drawn in (render.js): 'gold' the kit's gilt (rivet heads, fittings), 'lace' its lacing.
 * The hard tiles are baked by tools/blender/hardtiles.py; beside each, what it was measured from.
 */
export const DETAIL_ARMOUR = {
  mail: { band: 100, tile: 0.048 },
  // Steppe and Chinese lamellar (Met 788894: 70 x 19 mm plates), its tile six plates across and two rows up.
  lamellae: { band: 200, columns: 6, pitch: 0.015, rows: 2, row: 0.05, masks: 'lace' },
  plate: { band: 300, tile: 0.2 },
  // Japanese kebiki-odoshi kozane, four plates across and two rows up.
  kozane: { band: 400, columns: 4, pitch: 0.025, rows: 2, row: 0.06, masks: 'lace' },
  // Lorica segmentata (Corbridge and Kalkriese types: https://lorseg.mcbishop.co.uk/the-kalkriese-type; Bishop, Lorica
  // Segmentata I, 2002): 52 mm girth hoops, each over the one below, copper-alloy rivets with washers 90 mm apart.
  segmentata: { band: 500, tile: [0.18, 0.156], masks: 'gold' },
  // Scale (squamata; the Parthian cataphract's; Guan Yu's gilt): 35 x 22 mm scales with a medial rib, rows 24 mm apart, each
  // half a scale off the last (the Dura-Europos horse trappers, Yale University Art Gallery,
  // https://www.yalealumnimagazine.com/articles/3919-heavy-metal-from-the-ancient-romans; Roman scale sizes,
  // https://www.romanarmytalk.com/rat/showthread.php?tid=12652).
  scale: { band: 600, columns: 6, pitch: 0.02, rows: 2, row: 0.024, hangs: true },
  // Koxinga's iron men's scale: tongue-shaped iron scales, 32 mm across, a row every 29 mm, each half a scale off the last
  // (hardtiles.py iron_scale; smaller, the user's call, 2026-11-20: were 50 mm, a row every 46).
  ironScale: { band: 1900, columns: 6, pitch: 0.032, rows: 2, row: 0.029, hangs: true },
  // The European brigandine (15th century, Italian and English): velvet over 64 x 50 mm tinned plates in rows overlapping
  // upward, each held by a triangle of three star-headed rivets with a fourth above (the Worcester Art Museum's Italian
  // fragment, c. 1450, https://worcester.emuseum.com/objects/49120; Royal Armouries III.1664; https://en.wikipedia.org/wiki/Brigandine).
  euroBrigandine: { band: 700, tile: [0.128, 0.1], masks: 'gold' },
  // The Ming brigandine: cloth over 48 x 24 mm plates, two domed copper rivets to a plate on a 24 mm staggered grid (Ming bumian jia,
  // https://greatmingmilitary.blogspot.com/2024/09/brigandine-armours-of-ming-dynasty.html; the Hangzhou Arts and Crafts
  // Museum's, doi:10.1080/17416124.2024.2316985; the Met's dingjia, https://www.metmuseum.org/art/collection/search/24010).
  brigandine: { band: 800, tile: 0.096, masks: 'gold' },
  // A plate harness's edges: the roll turned over a wire and roped, a file line, lining rivets every 50 mm (the Met's
  // Helmschmid backplate with its roped turned edge, https://www.metmuseum.org/art/collection/search/22875; the Met's German
  // Gothic gauntlet, https://www.metmuseum.org/art/collection/search/22347). A strip 25 mm deep from the edge.
  harnessEdge: { band: 900, tile: [0.05, 0.025], strip: true, masks: 'gold' },
  // Ottoman mail and plate: 30 x 55 mm plates set in 6 mm mail (the Met's Shirt of Mail and Plate, Turkish,
  // https://www.metmuseum.org/art/collection/search/24193).
  krug: { band: 1000, tile: [0.072, 0.063] },
  // Tosei gusoku's solid do of horizontal lames (yokohagi okegawa-do: MFAH https://emuseum.mfah.org/objects/139649; the Penn
  // Museum's nine-plate front, https://collections.penn.museum/collections/object/151683): 40 mm lames riveted flush and
  // lacquered over, each lame's foot a ridge over the next; no studs.
  yokohagi: { band: 1100, tile: [0.12, 0.08] },
  // Sugake odoshi: pairs of braids every 50 mm down kiritsuke itazane (Bonhams 17816 lot 61,
  // https://www.bonhams.com/auction/17816/lot/61/an-okegawa-do-tosei-gusoku-armour-late-edo-period-19th-century).
  sugake: { band: 1200, columns: 2, pitch: 0.05, rows: 2, row: 0.05, masks: 'lace' },
  // Etched bands, foliage bright on a blackened ground (Milanese and Brescian 'Spanish' morions: the Met's 14.25.629,
  // https://www.metmuseum.org/art/collection/search/26437; https://col.rct.uk/collection/67373/spanish-morion).
  etched: { band: 1300, tile: 0.12 },
  // Moulded and coated shells (riot armour's plates, a ballistic helmet's painted shell): a matte orange-peel stipple.
  polymer: { band: 1400, tile: 0.1 },
  // A machine's panels: seams, countersunk hex screws, vents, brushed grain (https://www.unitree.com/g1,
  // https://www.sarcos.com/products/guardian-xo/).
  panels: { band: 1500, tile: 0.16 },
  // Munition plate (the foot soldier's spaulders, vambraces, knee cops, breast- and backplate; the Ming elite's lamed arms): raised
  // and left from the hammer, its facets 7-16 mm across and a few tenths of a millimetre deep over a slow waviness, the polish
  // blotchy with scale in the dents, not ground bright as a knight's harness (the Met's Italian munition breastplate 14.25.716,
  // https://www.metmuseum.org/art/collection/search/22939; the Chalcis armour, https://en.wikipedia.org/wiki/Chalcis_armour).
  munitionPlate: { band: 1600, tile: 0.16 },
  // The Ming arm guard (bi fu): iron lames lapping down the forearm, riveted to a leather backing with domed copper-alloy heads
  // (https://greatmingmilitary.blogspot.com/2016/06/bi-fu.html; the Departure Herald's segmented guards,
  // https://greatmingmilitary.blogspot.com/2016/08/ming-qing-japanese-armour-comparison.html): 37.5 mm of each lame showing,
  // two rivets to 80 mm round, the iron hammered and blackened. No Ming guard survives with published measures: these are the
  // brigandine's plates' and rivets' (brigandine above).
  bifu: { band: 1700, tile: [0.08, 0.15], masks: 'gold' },
  // 'Maximilian' fluting (German, c. 1510-1535): parallel flutes 12 mm apart raised in the plate and ground bright (the Met's
  // fluted shaffron, https://www.metmuseum.org/art/collection/search/27175; the KHM Vienna's fluted bards). The fluted bard's
  // field (horsebard.js); the flutes run up the tile.
  fluted: { band: 1800, tile: 0.06 },
  // Fabric drawn in code (drawntiles.js; `drawn`), not metal (`fabric`: render.js draws it as cloth, its fittings alone metal).
  // A corset's satin over its bones: the whole piece unrolled in one picture (`whole`: once round, foot to top; wholeUv),
  // its eyelets in the kit's gilt and its lace in the kit's lace (`masks`). Lace: a repeating tile.
  corsetSatin: { band: 2000, tile: [0.74, 0.33], drawn: true, fabric: true, whole: true, masks: 'fittings' },
  lace: { band: 2100, tile: 0.06, drawn: true, fabric: true },
  // A tailor's figured and piled cloths, repeating tiles drawn in code: a waistcoat's silk brocade woven with paisley (boteh)
  // in its own colour, the figure in satin floats over a twill ground (the Paisley shawls' and the 1830s-50s waistcoats'
  // pine-cone, https://www.vam.ac.uk/articles/the-history-of-paisley); a coat collar's silk velvet, its cut pile laid one way.
  paisley: { band: 2200, tile: 0.05, drawn: true, fabric: true },
  velvet: { band: 2300, tile: 0.03, drawn: true, fabric: true },
  // A turned edge's rope (drawntiles.js ROPE_TILE: one twist along, once round), worn by a roll drawn as a plain tube
  // (wardrobe.js ropedEdge), not a field.
  rope: { band: 2400, tile: [0.009, 0.0264], drawn: true },
};
const DETAIL_BANDS = Object.fromEntries(Object.entries(DETAIL_ARMOUR).map(([kind, spec]) => [spec.band, kind]));

/** The kind of detail map a vertex's u says it carries ('mail', 'lamellae', 'plate', 'kozane', 'scale', ...), or null. */
export function detailKindOf(u) {
  return u >= 50 ? DETAIL_BANDS[Math.round(u / 100) * 100] ?? null : null;
}

/** A tile's size (m): [round, up] (a laced tile's: its plates across by its rows up). */
export function tileSize(kind) {
  const { tile, columns, pitch, rows, row } = DETAIL_ARMOUR[kind];
  if (columns) return [columns * pitch, rows * row];
  return Array.isArray(tile) ? tile : [tile, tile];
}

/** Whether a tile counts laced plates (drawn as a shell in rows: loftbody.js lacedShell), not a field. */
export const isLacedTile = (kind) => Boolean(DETAIL_ARMOUR[kind]?.columns);

// What each armour kind's hard pieces wear, by what the piece is (pieceMaterial): `steel` a piece all of metal, `armor` a
// moulded shell in the kit's colour, `pad` a modern kit's hard pad, `scales` scales (or plates hung point down), `lamellae`
// laced plates, `kozane` Japanese laced rows, `studded` cloth over riveted plates, `mail`. A key `slot.material`
// (`trunk.steel`) is that piece only. Anything not listed: DEFAULT_TILES. Helmets and machines: HELMET_TILES, MACHINE_TILES.
const DEFAULT_TILES = { steel: 'plate', mail: 'mail', lamellae: 'lamellae', kozane: 'kozane', scales: 'scale', studded: 'brigandine', boned: 'corsetSatin' };
export const ARMOUR_TILES = {
  segmentata: { steel: 'segmentata' },
  // Han lamellar (the small laced plates of the Han tomb figures), painted as rows of scales: lamellae.
  hanLamellar: { scales: 'lamellae' },
  krug: { 'trunk.steel': 'krug' },
  // A fluted plate harness (`armor.fluted`: the Maximilian of the 1510s-20s, the fluted Gothic): its steel fluted, the flutes
  // the fluted tile's normal map running along every plate (loftbody.js tileKind).
  plateFluted: { steel: 'fluted' },
  conquistador: { 'trunk.steel': 'etched' },
  // Kirbisity's small proof breastplates (armourkinds.js orderVest etched as the conquistador's; orderLight's munition plate).
  orderVest: { 'trunk.steel': 'etched' },
  orderLight: { steel: 'munitionPlate' },
  // The European foot soldier's brigandine: its own plates and rivet clusters, not the Ming coat's grid of studs; his plate
  // (spaulders, vambraces, knee cops, the fauld's lames) munition plate, its edges turned (ARMOUR_EDGES). His breastplate too.
  brigandine: { studded: 'euroBrigandine', steel: 'munitionPlate' },
  breastplate: { steel: 'munitionPlate' },
  // The cuirassier's cuirass: hammered iron as the foot soldier's breastplate.
  cuirass: { steel: 'munitionPlate' },
  // The Ming coats' arm guards: the bi fu's riveted lames over a plain bracer; the elite's arms, already lamed, hammered iron.
  mingLamellar: { 'forearm.steel': 'bifu' },
  mingScaleCoat: { 'forearm.steel': 'bifu' },
  // Qi's elite infantry: the solid steel tube over the front forearm, hammered iron as the retainer's guards.
  mingEliteInfantry: { 'forearm.steel': 'munitionPlate' },
  mingElite: { 'upperArm.steel': 'munitionPlate', 'forearm.steel': 'munitionPlate' },
  mingScale: { 'upperArm.steel': 'munitionPlate', 'forearm.steel': 'munitionPlate' },
  mingEliteLamellar: { 'upperArm.steel': 'munitionPlate', 'forearm.steel': 'munitionPlate' },
  // Koxinga's iron men: their own scales (ironScale); the Ming elite's arm guards in hammered iron; the Japanese leg pieces'
  // laced rows in sugake, as the tōsei's.
  ironManScale: { scales: 'ironScale', kozane: 'sugake', 'upperArm.steel': 'munitionPlate', 'forearm.steel': 'munitionPlate' },
  // The Bayara's arm guards and gilt shoulder plates: hammered lames, as the Ming elite's.
  bayaraCoat: { 'upperArm.steel': 'munitionPlate', 'forearm.steel': 'munitionPlate' },
  // Tosei gusoku: the solid do of lacquered horizontal lames; its kusazuri and sleeves in sugake.
  toseiDo: { 'trunk.steel': 'yokohagi', kozane: 'sugake' },
  // The nanban dō: the European breastplate plain hammered steel, its kusazuri and sleeves in sugake as the tōsei's.
  nanbanDo: { 'trunk.steel': 'munitionPlate', kozane: 'sugake' },
  okegawa: { armor: 'yokohagi', kozane: 'sugake' },
  riot: { armor: 'polymer', pad: 'polymer' },
  heavyRiot: { armor: 'polymer', pad: 'polymer' },
};

/**
 * The armour kinds whose plate pieces in these slots (loftbody.js's table: upperArm, forearm, knee...) have their edges turned
 * and their lining rivets set inside them, as a harness's are (the `harnessEdge` strip along each end: loftbody.js
 * harnessEdgesOn). The knight's harness (`plate`) has its own.
 */
export const ARMOUR_EDGES = {
  brigandine: ['upperArm', 'forearm', 'knee'],
  breastplate: ['knee'],
};

/**
 * Every armour kind (outfits.js `armor.kind`) and the tiles its hard surfaces wear, or null for none: cloth, leather, fur,
 * feathers and quilting (the textile maps' business), the arena gladiators' kit, and a kind drawn whole elsewhere.
 */
export const ARMOUR_COVERAGE = {
  heavyRiot: ['polymer'], riot: ['polymer'], patrolVest: null, plateCarrier: null,
  // The Napoleonic crossbelts and the Qing jacket are leather and cloth; the hunter's hides, hide and fur.
  crossbelts: ['plate'], cuirass: ['munitionPlate', 'plate'], qingHaoyi: null, hides: null,
  plate: ['plate', 'fluted', 'harnessEdge'], templar: ['mail', 'plate'], brigandine: ['euroBrigandine', 'munitionPlate', 'harnessEdge'], haubergeon: ['mail'], breastplate: ['munitionPlate', 'harnessEdge'],
  lamellar: ['kozane', 'plate'], oyoroi: ['kozane', 'mail', 'plate'], toseiDo: ['yokohagi', 'sugake', 'plate'], nanbanDo: ['munitionPlate', 'sugake', 'mail', 'plate'], okegawa: ['yokohagi', 'sugake', 'plate'],
  doMaru: ['kozane'], doMaruSode: ['kozane'],
  // The arena's: their greaves and manicae (their helmets are drawn their own way).
  hoplomachus: ['plate'], murmillo: ['plate'], secutor: ['plate'], retiarius: ['plate'], thraex: ['plate'], maximus: null, commodus: null, scissor: ['scale', 'plate'],
  mingVest: null, mingBrigandine: ['brigandine'], mingEliteInfantry: ['brigandine', 'munitionPlate'], mingLamellar: ['lamellae', 'bifu'], mingScaleCoat: ['scale', 'bifu'],
  bannerCoat: ['brigandine'], bayaraCoat: ['brigandine', 'plate', 'munitionPlate'],
  mingElite: ['brigandine', 'plate', 'munitionPlate'], mingScale: ['scale', 'plate', 'munitionPlate'], mingEliteLamellar: ['lamellae', 'plate', 'munitionPlate'], ironManScale: ['ironScale', 'sugake', 'plate', 'munitionPlate'],
  ironPagoda: ['lamellae', 'plate'], guanYu: ['scale', 'plate'], hanLamellar: ['lamellae'], wuxiaRobe: null,
  segmentata: ['segmentata'], centurion: ['mail', 'plate'], hauberk: ['mail'], hamata: ['mail'],
  mongolDeel: null, mongolLamellar: ['lamellae'], mongolIron: ['lamellae', 'plate'], kheshig: ['scale', 'plate'], girdle: null,
  cataphract: ['scale', 'plate'], deel: null, dolama: null, krug: ['krug', 'mail', 'plate'], krugDisc: ['mail', 'plate'], bekhter: ['mail', 'plate'], cumanMail: ['mail', 'plate'], mailMirror: ['mail', 'plate'], kazaghand: ['mail', 'plate'],
  conquistador: ['etched', 'mail', 'plate'], orderVest: ['etched', 'plate'], orderLight: ['mail', 'munitionPlate', 'plate'], escaupil: null, ichcahuipilli: null, jaguarSuit: null, featherSuit: null,
  uncu: null, uncuChecks: null, uncuTocapu: null, uncuRoyal: null, corset: ['corsetSatin', 'plate', 'lace'], overbust: ['corsetSatin', 'plate', 'lace'], overbustSleeved: ['corsetSatin', 'plate', 'lace'],
  silverback: null, robot: ['panels'],
};


/** The tile an armour kind's piece of a material wears (in `slot`, if given: 'trunk', 'skirt', 'upperArm'...), or null. */
export function armourTileOf(kind, material, slot = null) {
  if (!material) return null;
  const own = ARMOUR_TILES[kind] ?? {};
  return own[`${slot}.${material}`] ?? own[material] ?? DEFAULT_TILES[material] ?? null;
}

// Helmets (outfits.js `head.kind`) and the tile their metal wears (or, for a moulded shell, MOULDED_TILES, every opaque part):
// wardrobe.js buildHeadgear. Not listed: none (cloth, fur, feathers, animal heads; the arena gladiators' helmets).
export const HELMET_TILES = {
  bascinet: 'plate', greatHelm: 'plate', stechhelm: 'plate', kettleHat: 'plate', kabuto: 'plate', jingasa: 'plate', mingHelm: 'plate', qingHelm: 'plate',
  pagodaHelm: 'plate', hanHelm: 'plate', steppeHelm: 'plate', spangenhelm: 'plate', ridgeHelm: 'plate', montefortino: 'plate',
  chichak: 'plate', ayyubidHelm: 'plate', potHelmet: 'plate', galea: 'plate',
  morion: 'etched', cabasset: 'etched',
  riotHelmet: 'polymer', opsHelmet: 'polymer',
  robotHead: 'panels',
};
/**
 * A helmet's laced lower part (its aventail and neck guard: the meshes its builder marks `userData.helmPart`) and the laced tile
 * it wears, one row of plates to a tier, laced in its people's lamellar cord as the body's lamellae are (render.js); with the maps
 * off or in a crowd the builder draws the plates one by one. The Song and Jin helmet's aventail was rows of the same small
 * lamellae as the coat (https://dragonsarmory.blogspot.com/2017/07/heavy-jin-dynasty-armor.html).
 */
export const HELMET_PART_TILES = { pagodaHelm: { aventail: 'lamellae' }, kabuto: { shikoro: 'kozane' } };
/** The tiles worn by every opaque part of a piece (a moulded shell, a machine), not only its metal. */
export const MOULDED_TILES = new Set(['polymer', 'panels']);
/** Machines' bodies (robotview.js's shells, exoview.js's frame) and the tile they wear. */
export const MACHINE_TILES = { robot: 'panels', exo: 'panels' };

/** The perimeter of an ellipse of semi-axes a and b (Ramanujan's). */
function ellipsePerimeter(a, b) {
  const h = ((a - b) / (a + b)) ** 2;
  return Math.PI * (a + b) * (1 + (3 * h) / (10 + Math.sqrt(4 - 3 * h)));
}

/** A run of rings measured: its mean girth (m, at `inflate`), and each ring's slant distance from the first (m). */
export function measureRings(rings, inflate) {
  const girth = rings.reduce((sum, ring) => sum + ellipsePerimeter(ring.depth * inflate, ring.width * inflate), 0) / rings.length;
  const along = [0];
  for (let index = 1; index < rings.length; index += 1) {
    const ring = rings[index];
    const last = rings[index - 1];
    const step = Math.hypot(ring.center[0] - last.center[0], ring.center[1] - last.center[1], ring.center[2] - last.center[2]);
    const swell = (ring.depth + ring.width - last.depth - last.width) * inflate * 0.5;
    along.push(along[index - 1] + Math.hypot(step, swell));
  }
  return { girth, along, length: along.at(-1), rising: rings.at(-1).center[1] >= rings[0].center[1] };
}

/**
 * A square tile's texture coordinates over a run of rings (loft's `uv`: ring, share of the way round -> [u, v]): round the piece a
 * whole number of tiles (by its mean girth, so the pattern closes on itself at the seam), along it the slant length in tiles,
 * counted upward on the body (so mail's weave hangs the right way up). `kind`: a field tile ('mail', 'plate', 'segmentata'...).
 */
export function tileUv(rings, inflate, kind = 'mail') {
  const { band } = DETAIL_ARMOUR[kind];
  const [round, up] = tileSize(kind);
  const { girth, along, length, rising } = measureRings(rings, inflate);
  const across = Math.max(1, Math.round(girth / round));
  const at = new Map(rings.map((ring, index) => [ring, along[index]]));
  return (ring, share) => [band + share * across, (rising ? at.get(ring) ?? 0 : length - (at.get(ring) ?? 0)) / up];
}

/**
 * A whole-piece tile's coordinates over a run of rings (DETAIL_ARMOUR `whole`: the picture is the piece unrolled): once round
 * from the front's middle, 0 at the run's foot to 1 at its top.
 */
export function wholeUv(rings, inflate, kind) {
  const { band } = DETAIL_ARMOUR[kind];
  const { along, length, rising } = measureRings(rings, inflate);
  const at = new Map(rings.map((ring, index) => [ring, along[index]]));
  return (ring, share) => [band + share, (rising ? at.get(ring) ?? 0 : length - (at.get(ring) ?? 0)) / (length || 1)];
}

/**
 * A strip tile's coordinates over a band of two rings at a piece's edge (`edge` the ring at the edge, `inner` the one inward):
 * round it a whole number of tiles, v 0 at the edge and 1 at the inner ring.
 */
export function stripUv(edge, inner, inflate, kind = 'harnessEdge') {
  const { band } = DETAIL_ARMOUR[kind];
  const [round] = tileSize(kind);
  const across = Math.max(1, Math.round(measureRings([edge, inner], inflate).girth / round));
  return (ring, share) => [band + share * across, ring === edge ? 0 : 1];
}

/** Mail's texture coordinates (tileUv). */
export function mailUv(rings, inflate) {
  return tileUv(rings, inflate, 'mail');
}

/**
 * Where on a run of rings a flat patch's corner falls in the plate tile (addPatch's places and angles: rivets, lames, a
 * breastplate's faces): u by the angle round (not wrapped, so a patch across the front runs on), v up the run, in tiles.
 */
export function plateUvAt(measure, place, angle, kind = 'plate') {
  const { band } = DETAIL_ARMOUR[kind];
  const [tile] = tileSize(kind);
  const across = Math.max(1, Math.round(measure.girth / tile));
  const index = Math.max(0, Math.min(measure.along.length - 2, Math.floor(place)));
  const share = place - index;
  const run = measure.along[index] + (measure.along[index + 1] - measure.along[index]) * share;
  return [band + 0.5 * across + (angle / (Math.PI * 2)) * across, (measure.rising ? run : measure.length - run) / tile];
}

// ---- Cloth and the other organic materials ----------------------------------------------------------------------------------
//
// The textiles and organics of every outfit (not its metal: the armour tiles above draw that) wear one atlas of tiles baked in
// Blender from modelled relief (tools/blender/clothtiles.py draws each from its reference, cloth.py bakes it, packcloth.py lays
// out the atlas, src/clothmaps-data.js holds it): a family of weave or surface per tile, shared across peoples and tinted by the
// outfit's own colour. Each garment's material (CLOTH_MATERIALS: a family, and how much coarser or finer than the tile) is
// looked up by what the garment is (CLOTH_GARMENTS: the top, bottom and feet by kind, the armour's cloth by its kind and role),
// then by its people and its outfit where those differ (a knight's undershirt is his quilted arming coat; Saladin's robe is
// silk). A loft of cloth carries texture coordinates in its family's cell of the atlas (clothUv): u below zero (the armour's
// bands are above it, the skin's own between 0 and 1), the cell's column in its negative thousands, v the cell's row in its thousands, the fractions the place in the tile; the view draws those
// faces in one material (detailtex.js clothDetailMaterial). None of it in a crowd, or with `#maps=off`.

/**
 * The tile families, in the atlas's order (each one's cell its index). `metres`: the tile's side as baked. The reference each
 * is drawn from is cited where it is drawn (tools/blender/clothtiles.py); in short:
 *   plain        tabby linen and cotton, 18 threads/cm, slubbed (Romano-British linen tabbies 17-24/cm, Wolverton report:
 *                https://archaeologydataservice.ac.uk/catalogue/adsdata/arch-7172-1/dissemination/mkmono_11_0_103.pdf)
 *   twill        2/2 diamond twill wool, 12/cm (the Thorsberg tunic: https://www.romanarmytalk.com/rat/printthread.php?tid=12932)
 *   denim        3/1 right-hand twill, indigo warp over white weft (https://www.heddels.com/?p=1523)
 *   quilt        quilting in 40 mm vertical channels, as a gambeson worn alone (https://wiki.vikingsonline.org.uk/Gambeson,
 *                https://myarmoury.com/feature_spot_quilted.html)
 *   diamondQuilt cotton quilted in diamonds, the ichcahuipilli's (https://en.wikipedia.org/wiki/Ichcahuipilli)
 *   felt         matted wool, no weave (https://www.worldhistory.org/article/1455/clothing-in-the-mongol-empire/)
 *   damask       silk satin with its figure in the reverse face; brocade, kinran
 *                (https://umma.umich.edu/objects/one-of-four-panels-of-textile-fragments-kinran-and-karaori-1972-2-44-1)
 *   leather      vegetable-tanned grain, pores in a crease network
 *                (https://leather-dictionary.com/index.php/Leather_hair_pores_-_Hair_follicles)
 *   fur          guard hair lying down the body in locks (a jaguar's to c. 45 mm:
 *                https://journals.flvc.org/edis/article/download/108837/103992/151440)
 *   feathers     contour feathers sewn in overlapping rows, tips down: the Mexica suits (https://www.wikipedia.org/wiki/Mexican_featherwork)
 *   straw        rice straw plaited 2/2: waraji, kasa (https://en.wikipedia.org/wiki/Waraji, https://hatguide.co.uk/kasa)
 *   cordura      1000D nylon in a 2 x 2 basket weave (https://ripstopbytheroll.com/collections/all-products/products/1000d-cordura)
 *   ripstop      plain weave with a 6 mm grid of doubled threads (https://www.rothco.com/blog/what-is-rip-stop)
 *   knit         single jersey, 11 wales/cm (28 gauge: https://organiccottonplus.com/products/medium-jersey-28-tubular)
 *   jack         25-30 linens stitched through in rows 20 mm apart: the archers' jack
 *                (https://www.bookandsword.com/armour-in-texts/french-and-burgundian-military-ordinances/)
 *   camo         woodland camouflage printed on ripstop, blotches drawn out across (https://camopedia.org/index.php/M81_Woodland)
 *   kikko        kikkō-hanabishi silk brocade, hexagons with a flower in each (https://www.metmuseum.org/art/collection/search/44883)
 *   cloudDamask  Chinese satin damask of ruyi-headed auspicious clouds (https://collections.mfa.org/objects/9588)
 *   tapestry     Andean weft-faced interlocked tapestry, ribs round the body (https://collections.peabody.harvard.edu/objects/details/90334)
 *   aluminized   aluminium film laminated over aramid twill, crinkled: a proximity suit's shell
 *                (https://www.gentexcorp.com/wp-content/uploads/2023/04/Dual-Mirror-Aluminized-Fabric-Catalog.pdf)
 *   aluminizedQuilt  the same over a fire-entry suit's quilted insulation, in 50 mm boxes
 *                (https://newtex.com/assets/pdf/safety/x60_advanced_fire_entry_suit.pdf)
 * `metal`: the family is drawn as metal (render.js: its cloth in a metallic material of its own, lit by the steel's reflections).
 */
export const CLOTH_FAMILIES = {
  plain: { cell: 0, metres: 0.0133 },
  twill: { cell: 1, metres: 0.02 },
  denim: { cell: 2, metres: 0.0133 },
  quilt: { cell: 3, metres: 0.08 },
  diamondQuilt: { cell: 4, metres: 0.06 },
  felt: { cell: 5, metres: 0.04 },
  damask: { cell: 6, metres: 0.08 },
  leather: { cell: 7, metres: 0.06 },
  fur: { cell: 8, metres: 0.04 },
  feathers: { cell: 9, metres: 0.03 },
  straw: { cell: 10, metres: 0.03 },
  cordura: { cell: 11, metres: 0.024 },
  ripstop: { cell: 12, metres: 0.012 },
  knit: { cell: 13, metres: 0.014 },
  jack: { cell: 14, metres: 0.08 },
  camo: { cell: 15, metres: 0.4 },
  kikko: { cell: 16, metres: 0.1 },
  cloudDamask: { cell: 17, metres: 0.1 },
  tapestry: { cell: 18, metres: 0.003636 },
  aluminized: { cell: 19, metres: 0.06, metal: true },
  aluminizedQuilt: { cell: 20, metres: 0.1, metal: true },
};
/**
 * The cloth's folds: the relief between the weave and the garment's cut, drawn in the cloth's shader (detailtex.js
 * clothDetailMaterial) from noise fixed to the body in its bind pose, so it moves with the cloth and costs no texture. The weave's
 * tile is a centimetre or two of real threads and is gone into its mean past arm's length (a pixel of a portrait or a battle is
 * 3 to 15 mm of cloth); what a garment shows there is its folds: the soft ripples of a cloth hanging under its own weight, and
 * the sharp creases where it bunches over a bent joint (an elbow, a knee, the waist), found where the body's skinning blends two
 * bones. By family (CLOTH_FAMILIES): `depth` (m) of the drape's ripples and `size` (m) across one, longer up and down than round
 * (a hanging cloth's folds fall); `joint` (m) the depth of the creases at a joint, ringing the limb; `crease` how sharp they are
 * (0 a soft ripple, 1 a ridge with a knife-edge valley); `sheen` how much the roughness swings over a fold (a silk's highlight
 * runs along its folds, a wool's hardly shows). A light, soft cloth (linen, silk) ripples and creases most; a thick or stiff one
 * (felt, quilting, tapestry, the jack) holds its shape; fur, feathers and straw have none of their own.
 * Figures by eye against photographs of the cloths worn (fold widths about 3-10 cm, creases a few mm deep).
 */
export const CLOTH_FOLDS = {
  plain: { depth: 0.0022, size: 0.055, joint: 0.0045, crease: 0.7, sheen: 0.08 },
  twill: { depth: 0.0018, size: 0.07, joint: 0.004, crease: 0.5, sheen: 0.06 },
  denim: { depth: 0.002, size: 0.055, joint: 0.005, crease: 0.8, sheen: 0.05 },
  quilt: { depth: 0.0012, size: 0.11, joint: 0.003, crease: 0.3, sheen: 0.05 },
  diamondQuilt: { depth: 0.0012, size: 0.1, joint: 0.003, crease: 0.3, sheen: 0.05 },
  felt: { depth: 0.0012, size: 0.09, joint: 0.003, crease: 0.3, sheen: 0.04 },
  damask: { depth: 0.0024, size: 0.085, joint: 0.004, crease: 0.4, sheen: 0.35 },
  leather: { depth: 0.001, size: 0.045, joint: 0.004, crease: 0.9, sheen: 0.3 },
  fur: { depth: 0, size: 0.06, joint: 0, crease: 0, sheen: 0 },
  feathers: { depth: 0, size: 0.06, joint: 0, crease: 0, sheen: 0 },
  straw: { depth: 0.0005, size: 0.06, joint: 0.001, crease: 0.5, sheen: 0.05 },
  cordura: { depth: 0.0015, size: 0.05, joint: 0.0035, crease: 0.8, sheen: 0.12 },
  ripstop: { depth: 0.002, size: 0.04, joint: 0.0045, crease: 0.9, sheen: 0.15 },
  knit: { depth: 0.0014, size: 0.065, joint: 0.003, crease: 0.2, sheen: 0.04 },
  jack: { depth: 0.001, size: 0.11, joint: 0.0025, crease: 0.3, sheen: 0.04 },
  camo: { depth: 0.002, size: 0.05, joint: 0.0045, crease: 0.8, sheen: 0.06 },
  kikko: { depth: 0.0014, size: 0.1, joint: 0.003, crease: 0.4, sheen: 0.25 },
  cloudDamask: { depth: 0.0024, size: 0.085, joint: 0.004, crease: 0.4, sheen: 0.3 },
  tapestry: { depth: 0.0008, size: 0.11, joint: 0.002, crease: 0.3, sheen: 0.04 },
  aluminized: { depth: 0.0015, size: 0.05, joint: 0.0035, crease: 0.9, sheen: 0.2 },
  aluminizedQuilt: { depth: 0.001, size: 0.1, joint: 0.0025, crease: 0.4, sheen: 0.15 },
};
/** The folds of the atlas's cells, cell by cell ([depth, size, joint, crease, sheen]; none in a cell no family draws). */
export function clothFoldCells(cells = CLOTH_GRID * CLOTH_GRID) {
  const out = Array.from({ length: cells }, () => [0, 0.06, 0, 0, 0]);
  for (const [name, family] of Object.entries(CLOTH_FAMILIES)) {
    const fold = CLOTH_FOLDS[name];
    if (fold && family.cell < cells) out[family.cell] = [fold.depth, fold.size, fold.joint, fold.crease, fold.sheen];
  }
  return out;
}

/** The atlas's flat cell: the faces of a cloth loft whose own material has no tile (skin through lace, satin). */
export const CLOTH_FLAT_CELL = 63;
// The atlas's cells to a side, and the span of a cell's band in cloth's u (counted down from 0: column k in -(k + 1) bands) and v.
export const CLOTH_GRID = 8;
export const CLOTH_BAND = 1000;

/**
 * The materials: each a family and its `scale` (the tile drawn that many times larger: a coarser cloth of the same weave).
 * `none` has no tile: it is drawn smooth, in the flat cell.
 */
export const CLOTH_MATERIALS = {
  linen: { family: 'plain', scale: 1 },
  cotton: { family: 'plain', scale: 1.15 },
  // Bast-fibre cloth, coarser (a Ming levy's vest, a peasant's shirt, a Japanese commoner's hitatare).
  hemp: { family: 'plain', scale: 1.8 },
  // Roman wool was mostly tabby, 7-10 threads/cm (Walbrook, in the Wolverton report above).
  woolTabby: { family: 'plain', scale: 2 },
  // Heavy canvas (a sumo's mawashi).
  canvas: { family: 'plain', scale: 2.6 },
  // The Andean qompi tapestry of an uncu: weft-faced, interlocked.
  camelid: { family: 'tapestry', scale: 1 },
  wool: { family: 'twill', scale: 1 },
  // Worsted suiting, fine; flannel, a brushed twill a little coarser; rope, the slant of its strands.
  worsted: { family: 'twill', scale: 0.55 },
  flannel: { family: 'twill', scale: 1.3 },
  rope: { family: 'twill', scale: 4 },
  denim: { family: 'denim', scale: 1 },
  quilted: { family: 'quilt', scale: 1 },
  // An arming coat under plate or mail, a gladiator's leg wraps: narrower channels.
  quiltedFine: { family: 'quilt', scale: 0.65 },
  ichcahuipilli: { family: 'diamondQuilt', scale: 1 },
  felt: { family: 'felt', scale: 1 },
  // Fulled wool broadcloth (a Janissary's çuha dolama): felted, finer.
  broadcloth: { family: 'felt', scale: 0.6 },
  silk: { family: 'damask', scale: 1 },
  // A jack of many linens stitched through (the archers' and foot soldiers' of the 15th c.).
  jack: { family: 'jack', scale: 1 },
  // A rifleman's printed camouflage (woodland) on cotton or NYCO ripstop.
  camouflage: { family: 'camo', scale: 1 },
  // Japanese court brocade (kikkō-hanabishi): the ō-yoroi's armour robe and its brocade sleeve.
  brocade: { family: 'kikko', scale: 1 },
  // Chinese satin damask woven with auspicious clouds: the officers' and the elite's robes.
  cloudSilk: { family: 'cloudDamask', scale: 1 },
  leather: { family: 'leather', scale: 1 },
  // Hardened hide (lacquered or boiled leather armour): the grain coarser.
  hide: { family: 'leather', scale: 1.6 },
  fur: { family: 'fur', scale: 1 },
  // A big cat's short pelt.
  pelt: { family: 'fur', scale: 0.45 },
  feathers: { family: 'feathers', scale: 1 },
  straw: { family: 'straw', scale: 1 },
  cordura: { family: 'cordura', scale: 1 },
  // A proximity suit's aluminized shell; a fire-entry suit's, quilted.
  aluminized: { family: 'aluminized', scale: 1 },
  aluminizedQuilt: { family: 'aluminizedQuilt', scale: 1 },
  ripstop: { family: 'ripstop', scale: 1 },
  jersey: { family: 'knit', scale: 1 },
  // Brushed fleece (a hoodie, joggers) and rib (cuffs, socks, a waistband).
  fleece: { family: 'knit', scale: 1.35 },
  rib: { family: 'knit', scale: 0.8 },
  // Silk satin: no figure and no weave to see, drawn smooth as `none` is (a design's own `stuff` names it).
  satin: null,
  // A tailor's cloths (the suits and coats: loftbody.js LOFT.tailoring). Crepe (a woman's suiting, worsted crêpe with its
  // pebbled twist) drawn as a fine plain weave; melton and broadcloth (a frock coat's: fulled wool, the weave felted over)
  // as felt, finer; a hard shell's face (two-layer nylon over its membrane) as a fine ripstop; a knitted silk tie's coarse
  // knit; velvet (its own tile where it is drawn whole: drawntiles.js) as a close felt where it is not.
  crepe: { family: 'plain', scale: 0.7 },
  melton: { family: 'felt', scale: 0.8 },
  hardshell: { family: 'ripstop', scale: 0.8 },
  knitSilk: { family: 'knit', scale: 2.4 },
  velvet: { family: 'felt', scale: 0.35 },
  // Smooth: polyester satin (boxing trunks, Muay Thai shorts), sheer lace, lacquer, plastic, skin, metal.
  none: null,
};

/**
 * What each garment is made of, by slot and kind. `armor`: by the armour's kind, role by role (`*` the rest of the roles the
 * armour paints: `armor`, `pad`, `cloth`, `cloth2`, `lace`, `charge`); its metal is `none` here (the armour tiles draw it).
 * The `head` kinds and the shoes are drawn apart (wardrobe.js, not lofted): they wear their tile projected over the piece
 * (detailtex.js clothPropMaterial) on their parts in the piece's own colour.
 */
export const CLOTH_GARMENTS = {
  top: {
    sportsBra: 'jersey', tank: 'jersey', tee: 'jersey', longsleeve: 'linen', compression: 'jersey', jacket: 'ripstop', hoodie: 'fleece',
    puffer: 'ripstop', flannel: 'flannel', suit: 'worsted', waistcoat: 'worsted', aloha: 'cotton', haramaki: 'rib', bodice: 'silk', basque: 'silk', gigot: 'broadcloth',
    kosode: 'cotton', gi: 'canvas', dobok: 'cotton', tunic: 'woolTabby', rags: 'hemp', turnout: 'aluminized', dopo: 'cotton', jeogori: 'cotton',
  },
  bottom: {
    bloomers: 'cotton', cargo: 'ripstop', gown: 'silk', hakama: 'hemp', jeans: 'denim', joggers: 'fleece', loincloth: 'linen',
    longShorts: 'none', mawashi: 'canvas', pants: 'cotton', ragTrousers: 'hemp', slacks: 'worsted', splitShorts: 'none', tights: 'wool',
    trunks: 'none', bunker: 'aluminized',
  },
  feet: {
    bare: 'none', boxingBoot: 'leather', compactBoot: 'leather', dressShoe: 'leather', footRags: 'hemp', heelAnkleBoot: 'leather',
    hikingBoot: 'leather', jinBoot: 'leather', platformShoe: 'leather', ridingBoot: 'leather', sabaton: 'none', sandal: 'leather',
    tabi: 'cotton', jipsin: 'cotton', tacticalBoot: 'cordura', trainer: 'jersey', proximityBoot: 'aluminized',
    // (The turnshoe, the Ottoman's boot and the armoured ones are leather; the Chinese boot black cloth, the steppe's felt.)
    turnshoe: 'leather', clothBoot: 'cotton', lamellarBoot: 'leather', kogake: 'cotton', feltBoot: 'felt', ottomanBoot: 'leather', lugBoot: 'leather',
  },
  armor: {
    // Japan: lacquered iron and kozane are metal (the armour tiles), laced in silk braid; the ō-yoroi's brocade sleeve.
    toseiDo: { '*': 'none', lace: 'silk' },
    nanbanDo: { '*': 'none', lace: 'silk' },
    okegawa: { '*': 'none', lace: 'silk' },
    doMaru: { '*': 'none', lace: 'silk' },
    doMaruSode: { '*': 'none', lace: 'silk' },
    lamellar: { '*': 'none', lace: 'silk' },
    oyoroi: { '*': 'none', lace: 'silk', cloth2: 'brocade' },
    // Europe: the cloth over mail and plate (surcoats, a huque, a joust's mantling), a brigandine's facing, the arming coat.
    mail: { '*': 'wool', armor: 'none', pad: 'quiltedFine' },
    templar: { '*': 'wool', armor: 'none' },
    brigandine: { '*': 'wool', armor: 'none', pad: 'quiltedFine' },
    breastplate: { '*': 'wool', armor: 'none', pad: 'quiltedFine' },
    crossbelts: { '*': 'broadcloth', leather: 'leather', gold: 'none' },
    cuirass: { '*': 'none', leather: 'leather' },
    // The Qing soldier's cotton jacket; the hunter's tunic of hide edged in fur.
    qingHaoyi: { '*': 'cotton' },
    hides: { '*': 'hide', cloth2: 'fur' },
    haubergeon: { '*': 'wool', armor: 'none', pad: 'quiltedFine' },
    hauberk: { '*': 'wool', armor: 'none' },
    plate: { '*': 'wool', armor: 'none', pad: 'quiltedFine' },
    conquistador: { '*': 'wool', armor: 'none' },
    // Kirbisity's (armourkinds.js orderVest, orderLight): the wool doublet, the brigandine's wool facing.
    orderVest: { '*': 'wool', armor: 'none' },
    orderLight: { '*': 'wool', armor: 'none', pad: 'quiltedFine' },
    // The Landsknecht's slashed clothes: wool broadcloth, the lining showing through the slits woven alike (one material for
    // both colours: a slit is a vertex or two wide, and two materials across one face would smear the tile between them).
    landsknecht: { '*': 'broadcloth', armor: 'none' },
    huque: { '*': 'wool' },
    // The Spaniards' escaupil was the Mexica cotton armour taken up; the same coat in a European's company is his jack
    // (CLOTH_BY_FACTION).
    escaupil: { '*': 'ichcahuipilli' },
    corset: { '*': 'silk', lace: 'none' },
    overbust: { '*': 'silk', lace: 'none' },
    overbustSleeved: { '*': 'silk', lace: 'none' },
    // Saladin's kazaghand faced with silk; the Janissary's dolama of fulled broadcloth, a silk sash; mail-and-plate.
    kazaghand: { '*': 'silk', armor: 'none' },
    dolama: { '*': 'broadcloth', lace: 'silk' },
    krug: { '*': 'none' },
    krugDisc: { '*': 'none' },
    bekhter: { '*': 'none' },
    // The Cuman's mail and plates: a silk sash under the leather belt and straps.
    cumanMail: { '*': 'none', cloth2: 'silk', leather: 'leather' },
    mailMirror: { '*': 'wool', armor: 'none' },
    // The Americas: quilted cotton, the jaguar's pelt, the eagle's feathers, the uncu's tapestry.
    ichcahuipilli: { '*': 'ichcahuipilli' },
    jaguarSuit: { '*': 'pelt' },
    featherSuit: { '*': 'feathers' },
    uncu: { '*': 'camelid' },
    uncuTocapu: { '*': 'camelid' },
    uncuChecks: { '*': 'camelid' },
    uncuRoyal: { '*': 'camelid' },
    // China: padded and cloth-faced coats, lamellar's cords, the silk robes.
    mingQuilt: { '*': 'quilted' },
    mingVest: { '*': 'hemp', leather: 'cotton' },
    mingBrigandine: { '*': 'cotton', armor: 'none' },
    mingEliteInfantry: { '*': 'cotton', armor: 'none' },
    mingElite: { '*': 'cloudSilk', armor: 'none' },
    mingLamellar: { '*': 'cotton', armor: 'none' },
    mingScaleCoat: { '*': 'cotton', armor: 'none' },
    mingScale: { '*': 'cotton', armor: 'none' },
    mingEliteLamellar: { '*': 'cloudSilk', armor: 'none' },
    ironManScale: { '*': 'cotton', armor: 'none' },
    // The banners' coats: the rank and file's of cotton, the Bayara's of silk brocade, as the Ming regular's and elite's.
    bannerCoat: { '*': 'cotton', armor: 'none' },
    bayaraCoat: { '*': 'cloudSilk', armor: 'none' },
    ironPagoda: { '*': 'cloudSilk', armor: 'none', lace: 'leather' },
    guanYu: { '*': 'cloudSilk', armor: 'none' },
    hanLamellar: { '*': 'hemp', armor: 'none', lace: 'leather' },
    wuxiaRobe: { '*': 'cloudSilk' },
    // The steppe: the wool deel, leather lacing and belts, the fur stole; hardened leather lamellar.
    deel: { '*': 'wool' },
    mongolDeel: { '*': 'wool' },
    mongolLamellar: { '*': 'wool', armor: 'none', lace: 'leather' },
    mongolIron: { '*': 'wool', armor: 'none', lace: 'leather' },
    steppeLamellar: { '*': 'wool', armor: 'none', lace: 'leather' },
    steppeLeather: { '*': 'hide' },
    kheshig: { '*': 'wool', armor: 'none', lace: 'leather' },
    cataphract: { '*': 'wool', armor: 'none', lace: 'leather' },
    // Rome and the arena: the belt's leather, the gladiators' quilted wraps (fasciae), Maximus's leather, Commodus's lion.
    hamata: { '*': 'none', lace: 'leather' },
    segmentata: { '*': 'none', lace: 'leather' },
    centurion: { '*': 'none', lace: 'leather' },
    hoplomachus: { '*': 'none', pad: 'quiltedFine' },
    murmillo: { '*': 'none', pad: 'quiltedFine' },
    secutor: { '*': 'none', pad: 'quiltedFine' },
    retiarius: { '*': 'none', pad: 'quiltedFine' },
    thraex: { '*': 'none', pad: 'quiltedFine' },
    scissor: { '*': 'none', lace: 'leather' },
    maximus: { '*': 'leather' },
    commodus: { '*': 'fur' },
    girdle: { '*': 'leather' },
    // The law: Cordura carriers and vests, a riot suit's padded shell.
    patrolVest: { '*': 'cordura' },
    plateCarrier: { '*': 'cordura' },
    carrier: { '*': 'cordura' },
    riot: { '*': 'cordura' },
    heavyRiot: { '*': 'cordura' },
    // Beasts and machines: the gorilla's coat; a robot's shells are plastic and metal.
    silverback: { '*': 'fur' },
    robot: { '*': 'none' },
  },
  head: {
    arenaHelm: 'none', ayyubidHelm: 'none', bascinet: 'none', bashlyk: 'felt', beanie: 'rib', bork: 'felt', cabasset: 'none', chichak: 'none',
    barett: 'felt', clothWrap: 'cotton', eagleHelm: 'feathers', featherBand: 'feathers', feltHat: 'felt', flower: 'none', furHat: 'fur', galea: 'none',
    gorillaHead: 'fur', greatHelm: 'none', guanYuCap: 'cloudSilk', hachimaki: 'cotton', hanHelm: 'none', jaguarHelm: 'pelt', jingasa: 'none',
    kabuto: 'none', katozukin: 'cotton', kettleHat: 'none', lionHead: 'fur', llautu: 'camelid', loovuuz: 'fur', mingHat: 'none',
    mingHelm: 'none', qingHelm: 'none', montefortino: 'none', morion: 'none', opsHelmet: 'cordura', pagodaHelm: 'none', policeCap: 'worsted', potHelmet: 'none',
    ridgeHelm: 'none', riotHelmet: 'none', robotHead: 'none', spangenhelm: 'none', stechhelm: 'none', steppeHelm: 'none', tiltHat: 'felt', plumeHat: 'felt',
    topHat: 'felt', turban: 'cotton', widowCap: 'cotton', proximityHood: 'aluminized',
    // The shako's felt; the cuirassier's helmet steel and brass (its fur band and mane drawn plain); the Qing hat's straw.
    shako: 'felt', cuirassierHelm: 'none', qingHat: 'straw',
    // The primates' heads are their coats.
    macaqueHead: 'fur', baboonHead: 'fur', chimpHead: 'fur',
  },
};

/**
 * Where a people or an outfit differ from a garment's usual stuff (`slot.kind` -> material; `armor.kind` for the whole of an
 * armour's cloth). The undershirt (`longsleeve`) is what goes under each people's armour: a knight's quilted arming coat, a
 * samurai's hemp hitatare, a steppe man's wool, a soldier's ripstop.
 */
export const CLOTH_BY_FACTION = {
  // A European's quilted coat is his jack of linens, not the Mexica cotton.
  knights: { 'top.longsleeve': 'quiltedFine', 'top.tunic': 'wool', 'bottom.pants': 'wool', 'armor.escaupil': 'jack' },
  japanese: { 'top.longsleeve': 'hemp', 'bottom.pants': 'hemp', 'feet.sandal': 'straw' },
  chinese: { 'top.tunic': 'hemp', 'top.flannel': 'cotton' },
  manchu: { 'top.tunic': 'hemp', 'top.flannel': 'cotton' },
  steppe: { 'top.longsleeve': 'wool', 'bottom.pants': 'wool' },
  goths: { 'top.longsleeve': 'wool', 'top.tunic': 'wool', 'bottom.pants': 'wool' },
  parthians: { 'top.longsleeve': 'wool', 'bottom.pants': 'wool' },
  romans: { 'top.longsleeve': 'wool', 'bottom.pants': 'wool' },
  ottomans: { 'top.longsleeve': 'cotton', 'top.tunic': 'cotton' },
  mexica: { 'top.longsleeve': 'cotton', 'bottom.loincloth': 'cotton', 'bottom.pants': 'cotton', 'feet.sandal': 'straw' },
  inca: { 'bottom.loincloth': 'camelid' },
  law: { 'top.longsleeve': 'ripstop' },
  specials: { 'top.longsleeve': 'ripstop' },
};
export const CLOTH_BY_OUTFIT = {
  // The armour robe (yoroi hitatare) of a man of rank: brocade.
  oyoroi: { 'top.longsleeve': 'brocade', 'bottom.hakama': 'brocade' },
  samuraiTosei: { 'top.longsleeve': 'brocade' },
  saladin: { 'top.longsleeve': 'silk' },
  guanYu: { 'top.longsleeve': 'cloudSilk' },
  wuxia: { 'top.longsleeve': 'cloudSilk' },
  police: { 'top.longsleeve': 'cotton' },
  conquistadorPlate: { 'top.longsleeve': 'wool' },
  // The escaupil proper: the Mexica cotton armour the Spaniards took up.
  conquistadorQuilted: { 'top.longsleeve': 'wool', 'armor.escaupil': 'ichcahuipilli' },
  // Both the rifleman's uniforms are printed (woodland, and OCP: the same idea in smaller, softer blotches, drawn with the one tile).
  infantry: { 'top.longsleeve': 'camouflage', 'bottom.cargo': 'camouflage' },
  victorianLady: { 'top.longsleeve': 'silk' },
  victorianGent: { 'bottom.pants': 'worsted' },
  commoner: { 'top.tunic': 'hemp', 'bottom.pants': 'hemp' },
  dobok: { 'top.jacket': 'cotton' },
  judogi: { 'top.jacket': 'cotton' },
  thug: { 'top.jacket': 'jersey' },
  sohei: { 'top.kosode': 'hemp' },
  // A fire-entry suit: the aluminized film over its quilted insulation.
  fireEntry: { 'top.turnout': 'aluminizedQuilt', 'bottom.bunker': 'aluminizedQuilt', 'feet.proximityBoot': 'aluminizedQuilt' },
};

/**
 * Where each role painted on a loft takes its stuff from: a slot (`top`, `bottom`, `armor`, `feet`) or a material of its own
 * (`none` for skin and metal).
 */
export const CLOTH_ROLES = {
  skin: 'none', steel: 'none', steel2: 'none', gold: 'none', mail: 'none', mail2: 'none',
  top: 'top', top2: 'top', trim: 'top', stripe: 'top', pattern: 'top', shirt: 'cotton', tie: 'silk',
  kit: 'bottom', trim2: 'bottom', mawashi: 'bottom', under: 'jersey', band: 'rib', belt: 'leather', rope: 'rope',
  armor: 'armor', pad: 'armor', cloth: 'armor', cloth2: 'armor', lace: 'armor', charge: 'armor', leather: 'leather', fur: 'fur',
  boot: 'feet', sock: 'rib',
  // A tailored garment's parts (loftbody.js tailoredOn): the lapels and collar of the coat's own cloth, the waistcoat in
  // worsted, the pocket square silk, a shell's lower panels its own cloth; buttons, zips and seams' shade smooth or the cloth's.
  lapel: 'top', collar: 'top', vest: 'worsted', square: 'silk', seam: 'top', block: 'top', button: 'none', zip: 'none',
};

/**
 * How cloth hangs and takes the wind, by what it is (loftbody.js looseness, clothsway.js): its weight (g/m²) and its
 * Peirce bending length (cm: how far a strip of it reaches out flat before it droops; the cantilever test, ASTM D1388).
 * Measured or typical figures: shirting cotton ~120 g/m², 1.5-2 cm; worsted suiting 240-280 g/m², ~2.5 cm; melton and
 * overcoat broadcloth 450-600 g/m², 3-4 cm; worsted crêpe ~200 g/m², 1.5 cm; silk 50-80 g/m², ~1 cm; silk velvet ~300
 * g/m², 2.5 cm; two-layer nylon hardshell ~150-180 g/m², ~3 cm (its laminate stiffens it); ripstop nylon ~70 g/m²; denim
 * ~400 g/m², 3 cm; leather ~1 kg/m², 6 cm (Peirce, The handle of cloth, J. Textile Inst. 1930; Hearle et al., Structural
 * Mechanics of Fibers, Yarns and Fabrics, 1969). A tailor's canvas behind a lapel or a padded shoulder: hair canvas and
 * felt pad stitched in, ~10 cm: it holds its shape and does not flap. Anything not listed is `default` (a shirting cotton).
 * `reference`: the cloth every figure is taken against (a material that drapes and catches the wind as the game's cloth
 * did before this table: cotton).
 */
export const CLOTH_DRAPE = {
  reference: [130, 2],
  default: [130, 2],
  linen: [180, 2.2], cotton: [130, 2], hemp: [220, 2.6], woolTabby: [260, 2.4], canvas: [500, 4.5], wool: [300, 2.6],
  worsted: [260, 2.5], flannel: [300, 2.4], crepe: [200, 1.5], melton: [550, 3.6], velvet: [300, 2.5], broadcloth: [450, 3.2],
  silk: [70, 1.1], satin: [110, 1.4], brocade: [180, 2.6], cloudSilk: [120, 1.8], knitSilk: [180, 1.4],
  jersey: [180, 1.3], fleece: [280, 1.8], rib: [300, 1.6], denim: [400, 3], ripstop: [70, 1.7], cordura: [330, 3.2],
  hardshell: [165, 3], felt: [600, 4], leather: [1000, 6], hide: [2000, 9], quilted: [900, 6], quiltedFine: [700, 5],
  // (Interfaced: hair canvas and its felt behind a tailored lapel, a collar, a padded shoulder.)
  canvassed: [700, 10],
};
/** The roles that are interfaced as tailored (CLOTH_DRAPE `canvassed`): a lapel and a coat's collar hold their shape. */
export const INTERFACED_ROLES = new Set(['lapel', 'collar']);
// How the cloth's figures make its movement (looseness): `bend` (cm) the bending length at which a cloth's swing is halved
// against the reference's (a stiffer cloth carries its hem with the body; past it, by the square of the length, as a
// cantilever's stiffness grows); `air` the power of the reference's weight over the cloth's its share of the wind takes
// (the wind's push over the cloth's weight sets how far it is blown, but a garment held at its seams and sheltered by the
// body saturates: a half power, so a cloth four times as light moves twice as far, not four times); `range` the least and
// most of either share (no cloth is quite still or wholly free).
export const DRAPE_RULE = { bend: 4, air: 0.5, range: [0.12, 2] };

/**
 * A material's share of the reference's movement: `swing` (by its bending length, DRAPE_RULE.bend) and `air` (by its
 * weight, DRAPE_RULE.air); { swing: 1, air: 1 } for the reference.
 */
export function drapeOf(material, role = null) {
  const [weight, bend] = (role && INTERFACED_ROLES.has(role) ? CLOTH_DRAPE.canvassed : CLOTH_DRAPE[material] ?? CLOTH_DRAPE.default);
  const [refWeight, refBend] = CLOTH_DRAPE.reference;
  const rule = DRAPE_RULE;
  const clamp = (value) => Math.min(rule.range[1], Math.max(rule.range[0], value));
  const swing = (1 + (refBend / rule.bend) ** 2) / (1 + (bend / rule.bend) ** 2);
  const air = (refWeight / weight) ** rule.air;
  // (Its stiffness is in `swing` alone: the shader takes the wind times the looseness, which carries the swing already.)
  return { swing: clamp(swing), air: clamp(air) };
}

/**
 * The material (a CLOTH_MATERIALS key) a role is drawn in on a fighter: `look` his outfit's design (outfits.js outfitOf
 * .look), `faction` and `outfit` its people and kind. 'none' where it has no tile; undefined where no table says.
 */
export function clothMaterialOf(look, role, { faction = null, outfit = null } = {}) {
  const source = CLOTH_ROLES[role];
  if (!source) return undefined;
  const armourKind = look?.armor?.kind;
  const byKind = armourKind ? CLOTH_GARMENTS.armor[armourKind] : null;
  // The armour's own say over its roles (and over leather and fur, where it names them).
  if (byKind?.[role]) return byKind[role];
  if (source === 'armor') {
    if (!armourKind) return 'none';
    const whole = `armor.${armourKind}`;
    return CLOTH_BY_OUTFIT[outfit]?.[whole] ?? CLOTH_BY_FACTION[faction]?.[whole] ?? byKind?.['*'];
  }
  // (A design's own stuff for a role of its top or bottom, `stuffs`: a knitted silk tie, a crêpe lapel.)
  const own = look?.top?.stuffs?.[role] ?? look?.bottom?.stuffs?.[role];
  if (own) return own;
  if (source in CLOTH_MATERIALS) return source;
  const kind = look?.[source]?.kind;
  if (!kind) return source === 'feet' ? 'leather' : 'cotton';
  // (A design may name its garment's own stuff, `stuff`: one gown of satin where the kind's is figured silk.)
  if (look[source].stuff) return look[source].stuff;
  const key = `${source}.${kind}`;
  return CLOTH_BY_OUTFIT[outfit]?.[key] ?? CLOTH_BY_FACTION[faction]?.[key] ?? CLOTH_GARMENTS[source][kind];
}

/** A material's family ({ family, cell, metres, scale }), or null (no tile: the flat cell). */
export function clothFamilyOf(material) {
  const spec = CLOTH_MATERIALS[material];
  if (!spec) return null;
  return { ...CLOTH_FAMILIES[spec.family], family: spec.family, scale: spec.scale };
}

/** Whether the atlas cell (clothCellOf) is a metal family's (CLOTH_FAMILIES `metal`: aluminized cloth). */
export const metalClothCell = (cell) => Object.values(CLOTH_FAMILIES).some((family) => family.metal && family.cell === cell);

/** The atlas cell (0..63) a vertex's texture coordinates put it in, or null where they are not cloth's. */
export function clothCellOf(u, v) {
  if (!(u < 0)) return null;
  return -Math.floor(u / CLOTH_BAND) - 1 + CLOTH_GRID * Math.floor(v / CLOTH_BAND);
}

/**
 * Cloth's texture coordinates over a run of rings measured (measureRings) for a vertex of a material, as [u, v] of the share of
 * the way round and the slant distance up the run (m): round the piece a whole number of its tiles (by the mean girth, so the
 * weave closes at the seam), up it the length in tiles, offset into the family's cell (its column in negative thousands of u, its row in thousands of v).
 */
export function clothUvAt(measure, material, share, along) {
  const spec = clothFamilyOf(material);
  const cell = spec ? spec.cell : CLOTH_FLAT_CELL;
  const tile = spec ? spec.metres * spec.scale : 0.05;
  const across = Math.max(1, Math.round(measure.girth / tile));
  const up = measure.rising ? along : measure.length - along;
  return [-CLOTH_BAND * (1 + (cell % CLOTH_GRID)) + share * across, CLOTH_BAND * Math.floor(cell / CLOTH_GRID) + up / tile];
}
