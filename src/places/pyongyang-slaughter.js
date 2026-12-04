// The town the night after the slaughter (places/pyongyang.js, its night: PY_NIGHT): what the sack left in the streets
// and yards. The houses fired the night before stand burnt out where the night's fires still smoulder (PY_NIGHT_FIRES:
// the glow, the sparks and the smoke are townkit/stir.js's, left as they are): a few charred posts still up, fallen
// beams, stubs of the mud walls, the roof come down as a slab of tiles or burnt away to ash, heaps of ash round the
// coals, the snow melted back round each. The townspeople cut down lie in the snow where they fell (drawn by
// slaughterview.js, posed by slaughter.js, from the list here), a few with a limb off, a few limbs lying alone, the
// blood frozen into the snow under them; and what was dropped in the running: an overturned cart, jars tipped over and
// broken, straw shoes come off, bundles let fall.
//
// Laid with the town kit's makers into a few meshes of its own (one a material), shown only while the night is
// (pySlaughterShown: the weather's `smoulder`, the switch the ruins' glow is shown by, or a stage's own switch), so the
// day's town is drawn as it was. The ruins' standing stubs and posts and the slabs of roof come down are solids where
// the night is played (pySlaughterSolids: a stage laid on the night's town takes them, levelmode/stages/pyongyang-night.js),
// cover from sight and in the way, as the town's other walls; the rest is drawing only: a walker passes through it, and
// a man crawling goes over the dead (the user's call, 2026-12-04: they may want the player to crawl among them; kept
// low). Placed by hand on the town's plan (places/pyongyang-city.js PY_CITY): in its streets' and lanes' open ground,
// thickest by the market street, where the stage's flight goes (the burnt district, the market street, the south
// gate to the river), and not a heap anywhere ("occasional bodies or severed limbs in the streets").
//
// Sizes by eye and approximate (a cottage of two bays by one and a half, a beam a hand and a half square); none from
// a source. Every placing is seeded.

import { tkgBuilder, tkgFrame } from '../townkit/geo.js';
import { TK_TEX, tkRandom } from '../townkit/tex.js';
import { TK_JAR, tkFieldAt } from '../townkit/build.js';
import { tkMeshes } from '../townkit/place.js';
import { TK_STIR } from '../townkit/stir.js';
import { tkWeather } from '../townkit/weather.js';
import { TK_THINGS, tkCart, tkSacks } from '../townkit/things.js';
import { wallLine, wallOf } from '../physics/terrain.js';

// What the dressing is drawn with (the kit's materials, townkit/weather.js TK_MATERIALS, added to the place's): each
// holds no snow (`snow` 0), as nothing hot or newly fallen does: the fire melted what lay on the ruins, and the night
// brings no new snow, only ash (PY_NIGHT `fall`). Each thing's own colour is in its corners.
//   char       charred timber: the timber sheet's grain under a charcoal black (and an overturned cart's old wood);
//   scorched   lime and mud plaster, stone and ware smoked black or left as it was: the plaster sheet's fine grain;
//   cinder     the ground where the fire was: ash, and the wet earth the snow melted off (the earth sheet);
//   burntTile  roof tiles come down with their bedding, smoked: the tile sheet, its rolls and laps as the roofs';
//   gore       blood frozen into snow: plain, a little gloss left on it.
export const PY_SLAUGHTER_MATERIALS = {
  char: { sheet: 'timber', blotch: 1.4, snow: 0, dirt: [0, 0, 0.9, 0] },
  scorched: { sheet: 'plaster', blotch: 1.3, snow: 0, dirt: [0.8, 0, 0.8, 0] },
  cinder: { sheet: 'earth', blotch: 1.5, snow: 0, dirt: [0, 0, 0.4, 0], rough: 0.8 },
  burntTile: { sheet: 'rooftile', blotch: 1.1, snow: 0, dirt: [0, 0, 0.9, 0], tiles: [TK_TEX.rooftile.rolls, TK_TEX.rooftile.laps] },
  gore: { sheet: 'plaster', plain: true, snow: 0, blotch: 0.5, rough: 0.7 },
};

/**
 * The dressing's numbers, each with its reason.
 *   ruin       a burnt house at each of the night's fires (PY_NIGHT_FIRES.ruins), its plan `plan` m [along its front,
 *              deep] (a cottage of two bays of about 2.3 m by one and a half: the free ground round the fires, 3.5 m
 *              to the nearest house or yard wall at the closest, holds no more). Its kind is the nearest house's
 *              (the town's blocks are of one kind or the other, PY_CITY `rich`): a tiled house leaves its roof as a
 *              slab of tiles slid off its back wall and shards about; a thatched one has nothing left of its roof but
 *              ash. Of its posts (one at each corner and between) `standing` of them still up, burnt down to
 *              `postHigh` m and leaning by up to `lean` rad, `post` m across at the foot and thinner at the head,
 *              each on its footing stone; the rest lie as beams. Its mud walls stand in stubs `stub` m high, `wall`
 *              m thick, broken off at a slant; `beams` purlins and the ridge (`beam` m square) fallen along it from
 *              the posts and stubs, and `pieces` burnt lengths of rafter and post (`piece` m long) about the coals.
 *              Nothing taller than the coals' own sheet (`flat` m: stir.js's bed lies 5 cm over the ground) stands
 *              within the coals (TK_STIR.bed: `coals` of its `size`, at the ruin's scale), so they glow as they did;
 *              round them `heaps` heaps of ash `heap` [least, most] m across and `heapHigh` m high (low: the coals' light
 *              is a sheet on the ground, townkit/stir.js, that nothing standing over it takes, and at 0.4 m the heaps
 *              stood black against the lit snow as blades). The snow melted
 *              back `thaw` m round it at a scale of 1 (out under the warm smoke: by eye, a little short of the
 *              coals' thrown light, whose sheet is TK_STIR.bed.size across), its edge ragged by `ragged`. Tile
 *              ruins: `slab` [wide, deep] m of roof, `shards` broken tiles. A kitchen's iron pot (`pot` m across)
 *              in its fire hole, at the house's one end: the iron is what a fire leaves.
 *   dead       the townspeople lying in the streets (slaughter.js, slaughterview.js): each `at` [x, z] where his
 *              hips lie, `head` the way his head lies (rad, the town's yaw: 0 toward +x, a quarter turn toward
 *              -z), `who` (slaughter.js PY_DEAD_WHO), `up` face up, `cut` a limb off ({ joint, side, away: [dx, dz]
 *              m where it lies from where it came off }). Most face down, cut down from behind running, their
 *              heads the way they ran (toward the south gate and the river); a few face up, turned to meet it.
 *              `low`: how many of them the low tier draws (the first of the list: the market street's).
 *   limbs      limbs lying alone (the body dragged off or out of sight): `at`, `head` (the way the limb points, as
 *              a body's), `who`, `joint`, `side`.
 *   blood      what each of them left on the snow, frozen: a pool under the trunk `pool` m across [least, most]
 *              (a litre or two soaked into snow: a litre wets the top centimetre of a third of a square metre,
 *              bloodview.js BLOOD_VIEW.spread.soak, so some 0.7 to 1.1 m across, and more where it ran), set
 *              `chest` m from the hips toward the head (the neck and the chest are where the cuts were: it shows
 *              out round his shoulders, the body over the rest); `drops` [least, most] spots within `scatter` m, each `drop` m across; under a
 *              limb, a pool `limbPool` m across at its cut end; `colour`: blood frozen into snow, which keeps the
 *              snow's own light under it and stays redder than blood soaked into sand or earth (bloodview.js
 *              bloodTone's soaked and dry, 0.2, read as black on the night's snow; by eye). `lift` m over the ground
 *              (over the melted ground's `thaw.lift`, under nothing else).
 *   dropped    what the fleeing let fall: each of the dead lost `shoes` [least, most] straw shoes (a straw
 *              shoe, a jipsin, is held on by nothing but the foot) within `shoeReach` m behind him, the way he
 *              ran from, and carried a bundle by `bundleShare` (a cloth bundle, a bottari, `bundle` m across)
 *              dropped within `bundleReach` m; `shoe` [long, wide, high] m.
 *   things     dropped or overturned by hand: `carts` (each on its side: `at`, `yaw`), `jars` (`at`, `high`,
 *              `broken`: its top half gone; else tipped over whole).
 *   colours    of the stuff: charcoal; smoked plaster and mud; ash; the melted ground, wet; smoked tiles; iron;
 *              straw; the undyed, indigo and ochre cotton of the bundles; the jars' brown glaze (as the town's own
 *              jars, places/pyongyang-city.js).
 */
export const PY_SLAUGHTER = {
  ruin: {
    plan: [4.6, 3.4], standing: 0.55, postHigh: [0.7, 2.4], lean: 0.12, post: 0.22, stub: [0.2, 1.1], wall: 0.2,
    beams: 3, beam: 0.18, pieces: 9, piece: [0.5, 1.4], flat: 0.04, heaps: 5, heap: [1.0, 2.2], heapHigh: [0.08, 0.2], thaw: 3.6, ragged: 0.22,
    slab: [2.8, 1.7], shards: 20, pot: 0.62, lift: 0.02,
  },
  dead: [
    // The market street from the broad street south to the inner wall's gate (Hamgumun, x 61) and on: the flight's way.
    { at: [61.8, 21.5], head: -1.45, who: 'man' },
    { at: [59.4, 31.2], head: -1.75, who: 'woman' },
    { at: [61.6, 37.2], head: 2.3, who: 'old', up: true, cut: { joint: 'elbow', side: 'r', away: [-0.8, 0.7] } },
    { at: [60.3, 45.8], head: -1.6, who: 'woman' },
    { at: [61.6, 63.5], head: -1.4, who: 'man', cut: { joint: 'knee', side: 'l', away: [-1.1, -0.6] } },
    { at: [60.2, 89.0], head: -1.65, who: 'woman' },
    // The broad street.
    { at: [36.5, 5.0], head: -0.35, who: 'man' },
    { at: [88.5, -3.5], head: 1.2, who: 'man', up: true },
    // The burnt yards, by the houses fired over them.
    { at: [44.8, 20.2], head: 0.6, who: 'man', up: true },
    { at: [66.5, 10.0], head: 2.8, who: 'woman' },
    { at: [83.4, 46.2], head: 0.2, who: 'old', up: true },
    { at: [97.2, 12.6], head: -2.6, who: 'man' },
    // The lanes.
    { at: [76.5, 34.6], head: 3.0, who: 'woman' },
    { at: [26.0, 65.9], head: -0.4, who: 'man' },
  ],
  low: 8,
  limbs: [
    { at: [63.0, 15.8], head: 0.9, who: 'man', joint: 'shoulder', side: 'l' },
    { at: [52.4, 6.6], head: -2.2, who: 'man', joint: 'knee', side: 'r' },
  ],
  blood: { pool: [0.9, 1.3], chest: 0.6, drops: [3, 7], scatter: 1.6, drop: [0.04, 0.12], limbPool: [0.3, 0.45], colour: [0.38, 0.035, 0.035], lift: 0.035 },
  dropped: { shoes: [0, 2], shoeReach: [0.8, 2.6], bundleShare: 0.4, bundle: 0.4, bundleReach: 1.4, shoe: [0.26, 0.09, 0.05] },
  things: {
    carts: [{ at: [62.6, 26.6], yaw: 0.45 }],
    jars: [{ at: [58.4, 13.2], high: 0.62 }, { at: [59.0, 14.1], high: 0.5, broken: true }, { at: [63.6, 52.8], high: 0.7, broken: true }, { at: [58.7, 73.5], high: 0.58 }, { at: [52.0, -7.6], high: 0.66, broken: true }, { at: [62.1, 28.2], high: 0.5, broken: true }],
  },
  colours: {
    char: [0.075, 0.065, 0.06], plaster: [0.34, 0.31, 0.28], ash: [0.46, 0.45, 0.43], wet: [0.17, 0.15, 0.13], slush: [0.5, 0.5, 0.52],
    tile: [0.42, 0.42, 0.44], iron: [0.12, 0.115, 0.11], straw: [0.62, 0.54, 0.36], stone: [0.3, 0.29, 0.28],
    cloth: [[0.78, 0.75, 0.68], [0.27, 0.31, 0.4], [0.55, 0.42, 0.26]], jar: [0.36, 0.25, 0.18],
  },
  seed: 1593,
};

// The night's dressing on or off: null follows the weather (its `smoulder`, the switch the ruins' glow is shown by:
// townkit/weather.js uTkFire.y), true or false holds it so whatever the weather (a stage's own: levelmode).
export const PY_SLAUGHTER_SWITCH = { on: null };

/** Whether the slaughter's dressing is shown now. */
export const pySlaughterShown = () => PY_SLAUGHTER_SWITCH.on ?? (tkWeather.uTkFire.value?.y ?? 0) > 0;

// A handcart on its side rests on the hub of its lower wheel: the bed's width (things.js tkCart's own) and how far the
// wheel's nave stands out from the bed's side.
const PYS_CART = { wide: 0.95, hub: 0.14 };

// The paving's height over the ground at its middle (places/pyongyang-city.js pyCityDraw lays every paved street a
// level sheet that much over the ground under its middle).
const PYS_PAVING_PROUD = 0.03;

/**
 * The walked floor of the town's inside at (x, z): the ground, or the paving where a street is paved over it
 * (places/pyongyang-city.js: a level sheet over the ground). `plan`: places/pyongyang.js pyongyangPlan().
 */
export function pySlaughterFloor(plan) {
  const field = (x, z) => tkFieldAt(plan.inside, x, z);
  const paved = plan.city.paving.map((p) => ({ x: p.x, z: p.z, top: (p.y ?? field((p.x[0] + p.x[1]) / 2, (p.z[0] + p.z[1]) / 2)) + PYS_PAVING_PROUD }));
  return (x, z) => {
    let top = field(x, z);
    for (const p of paved) if (x >= p.x[0] && x <= p.x[1] && z >= p.z[0] && z <= p.z[1] && p.top > top) top = p.top;
    return top;
  };
}

const pysTone = (colour, by) => colour.map((value) => value * by);
const pysRange = ([least, most], random) => least + (most - least) * random();

/**
 * A frame (geo.js tkgFrame's kind) turned `yaw` about the vertical and then tipped: `pitch` about its own x (its +z end
 * going down) and `roll` about its own z (its +x end going up); set at world (x, y, z). For what lies on its side or
 * slopes (a jar tipped over, a cart on its side, a roof's slab come down).
 */
export function pysTilted(x, y, z, yaw = 0, pitch = 0, roll = 0) {
  const base = tkgFrame(x, y, z, yaw);
  const [cp, sp, cr, sr] = [Math.cos(pitch), Math.sin(pitch), Math.cos(roll), Math.sin(roll)];
  const frame = (lx, ly, lz) => {
    const x1 = lx * cr - ly * sr;
    const y1 = lx * sr + ly * cr;
    return base(x1, y1 * cp - lz * sp, y1 * sp + lz * cp);
  };
  frame.at = [x, y, z];
  frame.yaw = yaw;
  return frame;
}

/** A builder that lays every piece in the material `map` gives for the one asked (a kit maker's 'timber' as 'char'). */
function pysRemap(builder, map) {
  const to = (material) => map[material] ?? material;
  const remapped = { ...builder };
  for (const name of ['tri', 'quad', 'upright', 'level', 'box', 'round', 'lathe', 'tube', 'sweep']) remapped[name] = (material, ...rest) => builder[name](to(material), ...rest);
  return remapped;
}

/**
 * A low lying shape on the floor round world (cx, cz): `rings` rings out to `radius` m, its edge ragged by `ragged`
 * (each of `spokes` ways out its own reach), rising `high` m at its middle and falling to its edge as a heap does,
 * `lift` m over the floor all over (a sheet of melted ground, a stain); `colour(t)`: its colour at t of the way out.
 */
export function pysPatch(builder, material, cx, cz, floor, { radius, high = 0, lift = 0, ragged = 0.2, spokes = 16, rings = 3, seed = 1, colour }) {
  const random = tkRandom(seed);
  const reach = Array.from({ length: spokes }, () => 1 - ragged + 2 * ragged * random());
  // (The reach between two spokes' own, smoothed round, so the edge is ragged but not toothed.)
  const edge = reach.map((value, s) => (value * 2 + reach[(s + 1) % spokes] + reach[(s + spokes - 1) % spokes]) / 4);
  const bumps = Array.from({ length: (rings + 1) * spokes }, () => 0.8 + 0.4 * random());
  const point = (k, s) => {
    const t = k / rings;
    const angle = (s / spokes) * Math.PI * 2;
    const out = radius * t * edge[s % spokes];
    const x = cx + Math.cos(angle) * out;
    const z = cz + Math.sin(angle) * out;
    const rise = high * (1 - t * t) * (k ? bumps[k * spokes + (s % spokes)] : 1);
    return [x, floor(x, z) + lift + rise, z];
  };
  const middle = point(0, 0);
  const uv = (p) => [p[0], -p[2]];
  for (let s = 0; s < spokes; s += 1) {
    const [a, b] = [point(1, s), point(1, s + 1)];
    builder.tri(material, middle, b, a, [uv(middle), uv(b), uv(a)], [colour(0), colour(1 / rings), colour(1 / rings)]);
    for (let k = 1; k < rings; k += 1) {
      const [p, q, r, u] = [point(k, s), point(k, s + 1), point(k + 1, s + 1), point(k + 1, s)];
      const [inner, outer] = [colour(k / rings), colour((k + 1) / rings)];
      builder.quad(material, p, u, r, q, { uvs: [uv(p), uv(u), uv(r), uv(q)], colour: [inner, outer, outer, inner] });
    }
  }
}

/**
 * A stub of wall in `frame` from local floor point `p0` to `p1` ([x, z]), its foot at `foot` [y0, y1] and its broken top
 * `high` [h0, h1] m over the foot at each end, `thick` m: a slab whose top runs at a slant.
 */
function pysStub(builder, frame, p0, p1, foot, high, thick, colour) {
  const along = [p1[0] - p0[0], p1[1] - p0[1]];
  const long = Math.hypot(...along) || 1;
  const across = [(-along[1] / long) * (thick / 2), (along[0] / long) * (thick / 2)];
  const at = (p, side, y) => frame(p[0] + across[0] * side, y, p[1] + across[1] * side);
  const [a0, a1, b0, b1] = [at(p0, 1, foot[0]), at(p0, -1, foot[0]), at(p1, 1, foot[1]), at(p1, -1, foot[1])];
  const [ta0, ta1, tb0, tb1] = [at(p0, 1, foot[0] + high[0]), at(p0, -1, foot[0] + high[0]), at(p1, 1, foot[1] + high[1]), at(p1, -1, foot[1] + high[1])];
  const dark = pysTone(colour, 0.55);
  builder.quad('scorched', a0, b0, tb0, ta0, { colour: [dark, dark, colour, colour] });
  builder.quad('scorched', b1, a1, ta1, tb1, { colour: [dark, dark, colour, colour] });
  builder.quad('scorched', a1, a0, ta0, ta1, { colour: [dark, dark, colour, colour] });
  builder.quad('scorched', b0, b1, tb1, tb0, { colour: [dark, dark, colour, colour] });
  builder.quad('scorched', ta0, tb0, tb1, ta1, { colour: pysTone(colour, 0.7) });
}

/** The kind of house that stood at (x, z): the nearest house's ('hanok' tiled, 'thatch'), places/pyongyang-city.js. */
function pysKindAt(plan, x, z) {
  let best = null;
  let near = Infinity;
  for (const house of plan.city.houses) {
    const away = Math.hypot(house.at[0] - x, house.at[1] - z);
    if (away < near) [best, near] = [house, away];
  }
  return best?.kind === 'thatch' ? 'thatch' : 'tile';
}

/**
 * A burnt house at a fire of the night (PY_NIGHT_FIRES.ruins: `at`, `scale`), laid into `builder`; `floor` (x, z) the
 * floor's height. Its kind (tiled or thatched) as the house nearest. Its plan square to the town's (the houses round
 * it face north or south), racked a little by the fire. `solids` (a list, or null): what of it still stands pushed as
 * walls (physics/terrain.js wallLine): each post up, each stub of mud wall, a tiled roof's slab, as drawn.
 */
export function pySlaughterRuin(builder, plan, floor, ruin, index, solids = null) {
  const spec = PY_SLAUGHTER.ruin;
  const colours = PY_SLAUGHTER.colours;
  const random = tkRandom(PY_SLAUGHTER.seed + 101 * (index + 1));
  const [x, z] = ruin.at;
  const scale = ruin.scale ?? 1;
  const kind = pysKindAt(plan, x, z);
  const yaw = Math.PI + (random() - 0.5) * 0.16;
  const ground = floor(x, z);
  const frame = tkgFrame(x, ground, z, yaw);
  const local = (lx, lz) => frame(lx, 0, lz);
  const floorAt = (lx, lz) => {
    const p = local(lx, lz);
    return floor(p[0], p[2]) - ground;
  };
  const [w, d] = spec.plan;
  // (The coals' own reach on the ground, TK_STIR.bed: nothing taller than their sheet stands in it.)
  const coals = (TK_STIR.bed.size * TK_STIR.bed.coals * scale) / 2;
  // The snow melted back round it: ash grey by the coals, wet earth further out, slush at the edge.
  const thaw = spec.thaw * scale;
  pysPatch(builder, 'cinder', x, z, floor, {
    radius: thaw, lift: spec.lift, ragged: spec.ragged, spokes: 22, rings: 4, seed: PY_SLAUGHTER.seed + index * 7 + 1,
    colour: (t) => (t < 0.45 ? colours.ash.map((value, k) => value + (colours.wet[k] - value) * (t / 0.45)) : t < 0.85 ? colours.wet : colours.wet.map((value, k) => value + (colours.slush[k] - value) * ((t - 0.85) / 0.15))),
  });
  // The posts: at each corner and between them along the front and back; some still up, burnt down, leaning; the
  // rest fallen. Each on its footing stone.
  const posts = [];
  for (const px of [-w / 2, 0, w / 2]) for (const pz of [-d / 2, d / 2]) posts.push([px, pz]);
  const standing = [];
  for (const [px, pz] of posts) {
    const foot = floorAt(px, pz);
    const stone = frame(px, foot, pz);
    builder.lathe('scorched', tkgFrame(stone[0], stone[1] - 0.04, stone[2], random() * 3), 0, 0, [[0.17, 0], [0.18, 0.07], [0.15, 0.13], [0.1, 0.15]], { sides: 7, colour: pysTone(colours.stone, 0.8 + 0.4 * random()) });
    if (random() < spec.standing) {
      const high = pysRange(spec.postHigh, random);
      const at = frame(px, foot + 0.11, pz);
      const post = pysTilted(at[0], at[1], at[2], yaw, (random() - 0.5) * 2 * spec.lean, (random() - 0.5) * 2 * spec.lean);
      builder.round('char', post, 0, 0, 0, high, spec.post / 2, spec.post * 0.3, { sides: 6, colour: pysTone(colours.char, 0.8 + 0.4 * random()) });
      standing.push(post(0, high, 0));
      // (A post as a square of its foot's width, upright to its burnt head: its lean is a few centimetres.)
      if (solids) solids.push(wallOf([at[0], at[2]], [spec.post, spec.post], at[1] - 0.11, at[1] + high, { yaw }));
    }
  }
  // The mud walls' stubs along the back and the two ends (the front was doors and lattice: nothing of it stands): each
  // run in pieces, each broken off at a slant, so its top runs from one height to another.
  const runs = [[[-w / 2, -d / 2], [w / 2, -d / 2]], [[-w / 2, d / 2], [-w / 2, -d / 2]], [[w / 2, -d / 2], [w / 2, d / 2]]];
  const stubs = [];
  for (const [a, b] of runs) {
    const pieces = 4;
    let high = pysRange(spec.stub, random);
    for (let k = 0; k < pieces; k += 1) {
      const next = random() < 0.3 ? 0.05 : pysRange(spec.stub, random);
      if (high < 0.1 && next < 0.1) {
        high = next;
        continue;
      }
      const [u0, u1] = [k / pieces, (k + 1) / pieces - 0.03];
      const p0 = [a[0] + (b[0] - a[0]) * u0, a[1] + (b[1] - a[1]) * u0];
      const p1 = [a[0] + (b[0] - a[0]) * u1, a[1] + (b[1] - a[1]) * u1];
      pysStub(builder, frame, p0, p1, [floorAt(...p0) - 0.05, floorAt(...p1) - 0.05], [high, next], spec.wall, pysTone(colours.plaster, 0.75 + 0.35 * random()));
      // (A stub as a wall from end to end, its top the mean of its slant: it hides a man crawling or lying behind it where it is
      // higher than his eye.)
      if (solids) {
        const [w0, w1] = [frame(p0[0], 0, p0[1]), frame(p1[0], 0, p1[1])];
        solids.push(wallLine([w0[0], w0[2]], [w1[0], w1[2]], spec.wall, ground + Math.min(floorAt(...p0), floorAt(...p1)) - 0.05, ground + (floorAt(...p0) + floorAt(...p1)) / 2 - 0.05 + (high + next) / 2));
      }
      stubs.push(frame((p0[0] + p1[0]) / 2, (floorAt(...p0) + Math.max(high, next) * 0.8), (p0[1] + p1[1]) / 2));
      high = next;
    }
  }
  // The beams come down: the long ones (the ridge, the purlins) along the house as they fell, one end on a post or a
  // stub still up or both on the ground, broken short of their length; and burnt pieces of the rafters and posts about
  // the coals (the coals under them go on glowing either side).
  const rests = [...standing, ...stubs];
  for (let k = 0; k < spec.beams; k += 1) {
    const lie = (random() - 0.5) * 0.7 + (random() < 0.5 ? 0 : Math.PI);
    const long = w * (0.45 + 0.45 * random());
    const raised = rests.length && random() < 0.5;
    const from = raised ? rests[Math.floor(random() * rests.length)] : local((random() - 0.5) * w * 0.8, (random() - 0.5) * d * 0.9).map((value, axis) => value + (axis === 1 ? spec.beam / 2 : 0));
    const turn = yaw + lie;
    const [tx, tz] = [from[0] + Math.cos(turn) * long, from[2] - Math.sin(turn) * long];
    builder.sweep('char', [from, [tx, floor(tx, tz) + spec.beam / 2, tz]], spec.beam * (0.8 + 0.3 * random()), spec.beam * (0.7 + 0.3 * random()), { colour: pysTone(colours.char, 0.7 + 0.5 * random()), sink: spec.beam / 2 });
  }
  for (let k = 0; k < spec.pieces; k += 1) {
    const angle = random() * Math.PI * 2;
    const out = coals * (0.6 + 0.9 * random());
    const [px, pz] = [x + Math.cos(angle) * out, z + Math.sin(angle) * out];
    const turn = random() * Math.PI * 2;
    const long = pysRange(spec.piece, random);
    const lift = random() < 0.3 ? 0.25 * random() : 0;
    const thick = 0.06 + 0.08 * random();
    const [qx, qz] = [px + Math.cos(turn) * long, pz + Math.sin(turn) * long];
    builder.sweep('char', [[px, floor(px, pz) + thick / 2 + lift, pz], [qx, floor(qx, qz) + thick / 2, qz]], thick, thick, { colour: pysTone(colours.char, 0.7 + 0.5 * random()), sink: thick / 2 });
  }
  // The roof: a tiled one slid off over the back wall as a slab and broken over the ground about; a thatched one gone to ash.
  if (kind === 'tile') {
    const [sw, sd] = spec.slab;
    const back = local((random() - 0.5) * 0.8, -d / 2 - sd * 0.42);
    const slab = pysTilted(back[0], floor(back[0], back[2]) + 0.42, back[2], yaw + (random() - 0.5) * 0.3, -0.42 - 0.2 * random(), (random() - 0.5) * 0.2);
    builder.box('burntTile', slab, -sw / 2, sw / 2, -0.06, 0.06, -sd / 2, sd / 2, { colour: pysTone(colours.tile, 0.8 + 0.3 * random()) });
    // (The slab as a wall the width of it along its foot, as deep as it lies over the ground and as high as its raised edge.)
    if (solids) {
      const corners = [[-sw / 2, -sd / 2], [sw / 2, -sd / 2], [-sw / 2, sd / 2], [sw / 2, sd / 2]].map(([u, v]) => slab(u, 0, v));
      const tops = corners.map((corner) => corner[1]);
      const [a, b, middle] = [slab(-sw / 2, 0, 0), slab(sw / 2, 0, 0), slab(0, 0, 0)];
      const along = [b[0] - a[0], b[2] - a[2]];
      const long = Math.hypot(...along);
      // (Its depth over the ground: its corners' reach across its length, both ways.)
      const deep = 2 * Math.max(...corners.map((corner) => Math.abs(((corner[0] - middle[0]) * -along[1] + (corner[2] - middle[2]) * along[0]) / long)));
      solids.push(wallOf([middle[0], middle[2]], [long, deep], Math.min(...tops) - 0.06, Math.max(...tops) + 0.06, { yaw: Math.atan2(-along[1], along[0]) }));
    }
    for (let k = 0; k < spec.shards; k += 1) {
      const angle = random() * Math.PI * 2;
      const out = coals + 0.2 + random() * (thaw - coals);
      const [sx, sz] = [x + Math.cos(angle) * out, z + Math.sin(angle) * out];
      const shard = pysTilted(sx, floor(sx, sz) + 0.015, sz, random() * Math.PI * 2, (random() - 0.5) * 0.3, (random() - 0.5) * 0.3);
      builder.box('burntTile', shard, -0.15, 0.15, -0.012, 0.012, -0.12, 0.12, { colour: pysTone(colours.tile, 0.6 + 0.5 * random()) });
    }
  }
  // Heaps of ash round the coals (higher where a thatched roof burnt down on the house).
  for (let k = 0; k < spec.heaps; k += 1) {
    const across = pysRange(spec.heap, random) * Math.sqrt(scale);
    const angle = (k / spec.heaps) * Math.PI * 2 + random() * 0.8;
    const out = coals + across * 0.45;
    const tone = 0.75 + 0.35 * random();
    pysPatch(builder, 'cinder', x + Math.cos(angle) * out, z + Math.sin(angle) * out, floor, {
      radius: across / 2, high: pysRange(spec.heapHigh, random) * (kind === 'thatch' ? 1.3 : 1), lift: spec.lift + 0.005, ragged: 0.15, spokes: 14, rings: 3, seed: PY_SLAUGHTER.seed + index * 31 + k,
      colour: (t) => pysTone(t < 0.6 ? colours.ash : colours.ash.map((value, c) => value * 0.75 + colours.char[c] * 0.25), tone),
    });
  }
  // The kitchen's iron pot in its fire hole at the house's west end.
  const pot = frame(-w / 2 + 0.55, floorAt(-w / 2 + 0.55, 0), 0);
  const r = spec.pot / 2;
  builder.lathe('scorched', tkgFrame(pot[0], pot[1], pot[2]), 0, 0, [[r * 0.45, 0], [r * 0.85, 0.08], [r, 0.2], [r * 0.98, 0.26], [r * 1.12, 0.27], [r * 0.95, 0.28]], { colour: colours.iron, sides: 14 });
  return { kind, yaw, coals, thaw };
}

/** A straw shoe lying at world (x, z) on the floor, its toe toward `yaw`, upright or on its side (`side`). */
function pysShoe(builder, floor, x, z, yaw, colour, side = false) {
  const [long, wide, high] = PY_SLAUGHTER.dropped.shoe;
  const frame = pysTilted(x, floor(x, z) + (side ? wide / 2 : 0.005), z, yaw, 0, side ? Math.PI / 2 : 0);
  // The rim woven up round the foot: an oval of straw rope, toe to heel; the sole under it.
  const count = 10;
  const ring = Array.from({ length: count + 1 }, (_, k) => {
    const angle = (k / count) * Math.PI * 2;
    return frame((Math.cos(angle) * long) / 2, 0.012, (Math.sin(angle) * wide) / 2);
  });
  builder.sweep('scorched', ring, 0.022, high, { colour, under: false });
  builder.box('scorched', frame, -long / 2, long / 2, 0, 0.014, -wide / 2, wide / 2, { colour: pysTone(colour, 0.8) });
}

/** A cloth bundle (a bottari) lying at world (x, z), knotted on top. */
function pysBundle(builder, floor, x, z, colour, size) {
  const r = size / 2;
  const frame = tkgFrame(x, floor(x, z), z);
  builder.lathe('scorched', frame, 0, 0, [[r * 0.6, 0], [r * 0.95, r * 0.12], [r, r * 0.4], [r * 0.8, r * 0.75], [r * 0.4, r * 0.9], [r * 0.05, r * 0.92]], { colour, sides: 9 });
  builder.lathe('scorched', frame, 0, 0, [[r * 0.2, r * 0.85], [r * 0.24, r * 1.0], [r * 0.12, r * 1.12], [0.01, r * 1.15]], { colour: pysTone(colour, 0.85), sides: 6 });
}

/** A storage jar at world (x, z): tipped over on its side whole, or standing with its top half broken away (`broken`). */
function pysJar(builder, floor, x, z, yaw, { high, broken }, colour, random) {
  const r = high * 0.42;
  // (The town's jar's profile, townkit/build.js tkJar: a belly to 0.62 of its height, a shoulder in to its mouth.)
  const ring = (t) => [r * (0.55 + 0.45 * Math.sin((Math.PI * Math.min(1, t / 0.62)) / 2) - 0.42 * Math.max(0, (t - 0.62) / 0.38) ** 1.6), high * t];
  const rings = 8;
  const sides = Math.round(TK_JAR.sides * 0.6);
  if (broken) {
    const kept = 0.45 + 0.15 * random();
    const profile = Array.from({ length: rings + 1 }, (_, k) => ring((k / rings) * kept));
    builder.lathe('scorched', tkgFrame(x, floor(x, z), z, yaw), 0, 0, [...profile, [profile.at(-1)[0] * 0.94, profile.at(-1)[1]]], { colour, sides });
    // Its shards about it.
    for (let k = 0; k < 5; k += 1) {
      const angle = random() * Math.PI * 2;
      const out = r + 0.1 + random() * 0.6;
      const [sx, sz] = [x + Math.cos(angle) * out, z + Math.sin(angle) * out];
      const shard = pysTilted(sx, floor(sx, sz) + 0.01, sz, random() * Math.PI * 2, (random() - 0.5) * 0.4, (random() - 0.5) * 0.4);
      builder.box('scorched', shard, -0.09, 0.09, -0.008, 0.008, -0.07, 0.07, { colour });
    }
    return;
  }
  const profile = Array.from({ length: rings + 1 }, (_, k) => ring(k / rings));
  // On its side: its axis level, the belly on the floor.
  const belly = r;
  const frame = pysTilted(x, floor(x, z) + belly, z, yaw, 0, Math.PI / 2 - 0.08);
  builder.lathe('scorched', frame, 0, 0, [...profile, [r * 0.5, high * 0.97]], { colour, sides });
}

/**
 * The night's dressing laid into `builder`: the ruins at `fires` (PY_NIGHT_FIRES), the blood of the dead and their
 * limbs (PY_SLAUGHTER.dead, .limbs: the low tier only the first `low` of the dead), what they dropped, the cart and the
 * jars. `plan`: places/pyongyang.js pyongyangPlan(). Returns what was laid ({ ruins, dead, shoes, bundles }).
 */
export function pySlaughterDraw(builder, plan, fires, tier = 'high') {
  const floor = pySlaughterFloor(plan);
  const spec = PY_SLAUGHTER;
  const colours = spec.colours;
  const random = tkRandom(spec.seed);
  const ruins = fires.ruins.map((ruin, index) => pySlaughterRuin(builder, plan, floor, ruin, index));
  const dead = pySlaughterDead(tier);
  const blood = spec.blood;
  const gore = (tone) => () => pysTone(blood.colour, tone);
  // The blood: a pool under each one's trunk, spots about it; a pool at a limb's cut end.
  dead.forEach((one, index) => {
    const way = [Math.cos(one.head), -Math.sin(one.head)];
    const chest = [one.at[0] + way[0] * blood.chest, one.at[1] + way[1] * blood.chest];
    pysPatch(builder, 'gore', chest[0], chest[1], floor, { radius: pysRange(blood.pool, random) / 2, lift: blood.lift, ragged: 0.35, spokes: 18, rings: 2, seed: spec.seed + 500 + index, colour: gore(0.8 + 0.4 * random()) });
    const drops = Math.round(pysRange(blood.drops, random));
    for (let k = 0; k < drops; k += 1) {
      const angle = random() * Math.PI * 2;
      const out = 0.5 + random() * blood.scatter;
      pysPatch(builder, 'gore', chest[0] + Math.cos(angle) * out, chest[1] + Math.sin(angle) * out, floor, { radius: pysRange(blood.drop, random) / 2, lift: blood.lift, ragged: 0.3, spokes: 7, rings: 1, seed: spec.seed + 700 + index * 13 + k, colour: gore(0.9) });
    }
    if (one.cut) {
      const [ax, az] = [one.at[0] + one.cut.away[0], one.at[1] + one.cut.away[1]];
      pysPatch(builder, 'gore', ax, az, floor, { radius: pysRange(blood.limbPool, random) / 2, lift: blood.lift, ragged: 0.35, spokes: 12, rings: 2, seed: spec.seed + 900 + index, colour: gore(0.9) });
    }
  });
  for (const [index, limb] of spec.limbs.entries()) {
    pysPatch(builder, 'gore', limb.at[0], limb.at[1], floor, { radius: pysRange(blood.limbPool, random) / 2, lift: blood.lift, ragged: 0.4, spokes: 12, rings: 2, seed: spec.seed + 950 + index, colour: gore(0.85) });
  }
  // What they dropped running: shoes behind them, the way they came; a bundle near some.
  const dropped = spec.dropped;
  let shoes = 0;
  let bundles = 0;
  dead.forEach((one) => {
    const back = one.head + Math.PI;
    const count = Math.round(pysRange(dropped.shoes, random));
    for (let k = 0; k < count; k += 1) {
      const angle = back + (random() - 0.5) * 1.2;
      const out = pysRange(dropped.shoeReach, random);
      pysShoe(builder, floor, one.at[0] + Math.cos(angle) * out, one.at[1] - Math.sin(angle) * out, random() * Math.PI * 2, pysTone(colours.straw, 0.75 + 0.35 * random()), random() < 0.4);
      shoes += 1;
    }
    if (random() < dropped.bundleShare) {
      const angle = random() * Math.PI * 2;
      const out = 0.6 + random() * (dropped.bundleReach - 0.6);
      pysBundle(builder, floor, one.at[0] + Math.cos(angle) * out, one.at[1] + Math.sin(angle) * out, colours.cloth[Math.floor(random() * colours.cloth.length)], dropped.bundle * (0.8 + 0.4 * random()));
      bundles += 1;
    }
  });
  // The cart on its side, its load spilled; the jars.
  const charred = pysRemap(builder, { timber: 'char', ware: 'scorched' });
  for (const cart of spec.things.carts) {
    const [x, z] = cart.at;
    tkCart(charred, pysTilted(x, floor(x, z) + PYS_CART.wide / 2 + PYS_CART.hub, z, cart.yaw, 0, Math.PI / 2 - 0.1), { tipped: false, wide: PYS_CART.wide, colour: TK_THINGS.oldWood });
    tkSacks(charred, x + 0.9, floor(x + 0.9, z), z + 0.4, { count: 2, colour: TK_THINGS.hemp, seed: 3 });
  }
  for (const jar of spec.things.jars) pysJar(builder, floor, jar.at[0], jar.at[1], random() * Math.PI * 2, jar, pysTone(colours.jar, 0.8 + 0.4 * random()), random);
  return { ruins, dead, shoes, bundles };
}

// A builder that lays nothing: the ruins' solids are worked out by the same seeded hand as their drawing (pySlaughterRuin), so they stand
// where the drawn ones do, with no geometry made.
const PYS_NOTHING = new Proxy({}, { get: () => () => undefined });

/**
 * The solids of the night's ruins (pySlaughterRuin's `solids`: posts up, stubs of wall, roof slabs) at the night's fires, on the town's
 * floor (`plan`: places/pyongyang.js pyongyangPlan()). For a stage laid on the night's town: none while the dressing is switched off
 * (PY_SLAUGHTER_SWITCH.on false), as none is drawn. The dead are not among them: walked through, crawled over.
 */
export function pySlaughterSolids(plan, fires) {
  if (PY_SLAUGHTER_SWITCH.on === false) return [];
  const floor = pySlaughterFloor(plan);
  const solids = [];
  fires.ruins.forEach((ruin, index) => pySlaughterRuin(PYS_NOTHING, plan, floor, ruin, index, solids));
  return solids;
}

/** The dead drawn at `tier` (PY_SLAUGHTER.dead: on the low tier the first `low` of them). */
export const pySlaughterDead = (tier = 'high') => PY_SLAUGHTER.dead.slice(0, tier === 'low' ? PY_SLAUGHTER.low : PY_SLAUGHTER.dead.length);

/**
 * The dressing's meshes (one a material, `materials` the place's with PY_SLAUGHTER_MATERIALS among them), hidden until
 * `tick` finds the night on (pySlaughterShown). Returns { group, tick, laid }.
 */
export function pySlaughterMeshes(plan, fires, materials, tier = 'high') {
  // (One builder for all of it, never switched by distance: a few thousand triangles a ruin, drawn a material at a time.)
  const builder = tkgBuilder({ near: false });
  const laid = pySlaughterDraw(builder, plan, fires, tier);
  const group = tkMeshes({ keyed: () => [], wide: builder, free: () => builder.free() }, materials, { tier });
  group.name = 'pyongyang:slaughter';
  group.visible = false;
  return {
    group,
    laid,
    tick() {
      group.visible = pySlaughterShown();
    },
  };
}
