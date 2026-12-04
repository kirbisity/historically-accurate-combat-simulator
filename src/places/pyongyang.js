// Pyongyang's west wall in the first month of 1593 (the story's chapter 3: the storming of the walls, 8 February): a
// length of stone town wall with its walk and parapet, a gate with a two-storey pavilion through it, the wall climbing
// a hill to a corner pavilion at its north end (the story's Moranbong is "the hill north of the city"), the town's
// streets inside, and outside the open ground the columns crossed: a road to the gate, knolls, hollows and boulders,
// hills all round and the frozen river to the south. Snow lies on everything (the story's winter).
//
// Axes: +x east (into the town), +z south. The wall runs north-south with its outer foot at x = 1, exactly where the
// battle's works put it (story/battles/03-pyongyang.js, story/ground/walls.js: the same height, walk, parapet and inner
// bank), so the stretch the battle storms (|z| < 9.5) is this wall. The ground the battle is fought on (|z| <= 10, both
// sides of the wall) is level at y 0, as the battle's own floor is.
//
// The gate's form is read off a reference photograph of a Joseon gate (a dressed-stone base with an arched passage, a
// two-storey pavilion over it). It is the west gate, Bot'ongmun (普通門): the Sillok has the Zhejiang troops at the west
// wall and the Korean troops at the south wall by Hamgumun (含毬門), and the Mingshi has Yang Yuan first in at the "small
// west gate"; so Hamgumun is the gate of the inner city's south wall here (PY_SOUTH_WALL), and the west gate carries
// Bot'ongmun (the user's call, 2026-11-25; before, the west gate carried Hamgumun, the user's call of 2026-11-14). Its
// true form, the wall's line and the lie of the ground in 1593 are not known here: typical, not surveyed.

import { createTerrain, fieldOf, slabOf, wallLine, wallOf } from '../physics/terrain.js';
import { STORY_WALL } from '../story/ground/walls.js';
import { tkgFrame, tkgNearRecorder } from '../townkit/geo.js';
import { tkFbm, tkRandom } from '../townkit/tex.js';
import { TK_HOUSE, tkFieldAt, tkFieldMesh, tkHouse, tkHouseSolid, tkJar, tkPaving, tkRow, tkTree } from '../townkit/build.js';
import { TK_PLACE, tkBlocks, tkKeep, tkLayOf, tkMaterialsFor, tkMeshes, tkMeshesSteps, tkNearMesh, tkSky, tkSunWay, tkTier } from '../townkit/place.js';
import { tkNearLayer } from '../townkit/near.js';
import { createSectionStream, STREAM_FRAME } from '../levelmode/sectionstream.js';
import { sectionGraph } from '../levelmode/visibility.js';
import { TK_LAY } from '../townkit/lay.js';
import { runSteps } from '../loftbody.js';
import { tkStir } from '../townkit/stir.js';
import { TK_GLOW, TK_MATERIALS } from '../townkit/weather.js';
import { TK_THINGS, tkArrows, tkBasket, tkBrazier, tkCampfire, tkCart, tkDrift, tkFirewood, tkIcicles, tkLadder, tkMantlet, tkPoles, tkSacks, tkScatterSteps, tkStack, tkTub, tkTuft } from '../townkit/things.js';
import { PY_CITY, PY_FAR_TOWN, PY_SOUTH_GATES, PY_TOWN_FIGHT, pyCityDraw, pyCityPlan, pyCitySolids, pyFarTownPlan, pyInFarTown } from './pyongyang-city.js';
import { tkSkyline, tkSkylineGateTower, tkSkylinePavilion } from '../townkit/skyline.js';
import { PY_SLAUGHTER_MATERIALS, pySlaughterMeshes } from './pyongyang-slaughter.js';
import { TK_WORKS, tkBarricade, tkBarricadeGate, tkBarricadeGateSolids, tkBarricadeSolids, tkGatehouse, tkGatehouseSolids, tkPavilion, tkPavilionSolids, tkRampart, tkRampartSolids, tkWatchStand, tkWatchStandSolid, tkWorksStair, tkWorksStairSolid } from '../townkit/works.js';

/** The place's plan (m). Choices for the game's ground, set against the battle's field and a walker's reach; none is a measurement of the real town. */
export const PYONGYANG_PLACE = {
  // The wall's run (z): from the corner pavilion on the hill to where it goes on, unwalked, toward the river.
  wall: { z: [-120, 125], x: 1, high: 4.5, ladders: [-6, 0, 6] },
  // (Its foot's x, its height and the ladders' places are the battle's own, story/battles/03-pyongyang.js
  // PYONGYANG_1593.wall: the page without the story carries this place too, so they are written here, and
  // test/story-places.test.js holds the two together.)
  // The ground's grid: cells along the wall (m: the wall's pieces are these too), outside it and inside it. The inner
  // cells are the earth bank's own run (height x STORY_WALL.innerRun / 2), so the bank's head and foot fall on grid lines.
  cell: 5, outside: { x: [-149, 1], z: [-130, 130] }, inside: { cells: 32, z: [-130, 130] },
  // The battle's strip (|z|): kept clear of trees, rocks and litter, which the battle's physics does not have. Its
  // ground is the land as it lies (the battle stands on this place's outside field: story/battles/03-pyongyang.js).
  strip: [10],
  // The berm the builders left level along the wall's foot, m out from it, and over how many m beyond it the ground
  // comes to its own lie (by eye: room for the ladders' feet and the men at them; whole cells of the ground's grid, so
  // the drawn and stood-on triangles are level all over it; it meets the wall's base, drawn at the foot's height).
  berm: [10, 15],
  // The hill the wall climbs to the north: how high the wall's foot is at the corner, and over what stretch (z) it rises.
  hill: { high: 13, z: [-70, -120] },
  // The gate: its middle (z), the block's width along the wall and depth through it, its terrace's height; the passage.
  // A town gate's passage of about 4 m, two carts' width; the block deep enough for the pavilion's lower storey.
  gate: { z: -50, wide: 20, deep: 10.5, out: 2.5, high: 6.5, way: 4.2, spring: 2.6, rise: 2.1 },
  // The gate pavilion's storeys (width along the wall, depth, height), and the corner pavilion's one. Set against the
  // reference picture of the gate: the lower storey's columns stand nearly to the block's ends, so that its eaves
  // overhang the block's whole width, and the upper storey is about three quarters of the lower.
  pavilion: [{ width: 17.2, depth: 7.6, high: 3.1, fill: 'open' }, { width: 12.8, depth: 5.0, high: 2.6, fill: 'lattice' }],
  corner: [{ width: 6.0, depth: 2.9, high: 3.0, fill: 'open' }],
  // Where a walker comes onto the field before the battle (behind the columns' ground, facing the wall), and where he is
  // after it (on the wall's walk, over the middle ladder). The muster point: where his column forms.
  start: { at: [-100, 0, 5], facing: 0 },
  after: { at: [3.3, 4.5, 2], facing: Math.PI },
  muster: [-118, 0, 0],
  // Snow lying (0..1) and the winter haze: clear cold air, the hills at a kilometre still seen.
  snow: 0.62, fog: [150, 1500],
  // How well the snow holds on trodden ground (the road to the gate, the ground the columns cross, the streets), as a share of its hold elsewhere.
  trodden: 0.55,
  // The frozen river to the south, which can be walked down to and crossed. `z`: where the land begins to fall to it,
  // where its ice is whole, where the far bank begins and where it is land again (a river a few hundred metres wide);
  // `ice`: the ice's level (m, a bank's height under the town's ground). `field`: the walked ground over the bank and
  // the ice, west to east (from the outside field's west edge to past the wall's southern end) and south to `to`, past
  // the far bank, where the walk's bound stands. `reeds`: the dead stems standing in the frozen edge, where the river's
  // share (as pyRiver gives it) runs between `[from, to]`: clumps every `every` m along the bank, each `[least,
  // most]` stems `high` m tall (common reed stands about two to three metres; winter-killed and broken, less;
  // approximate). All choices for the game's ground, as the rest of this plan.
  river: { z: [150, 200, 520, 600], ice: -2.2, field: { x: [-149, 61], to: 640 }, reeds: { from: 0.45, to: 0.9, every: 2.6, stems: [3, 8], high: [1.1, 2.2] } },
};

// The place in districts, so that only the part a use needs is built in full and the rest is drawn as its skyline
// (the user's call, 2026-11-25: walled districts with gates; inside each, the far streets and the roofs over the walls
// drawn light). Each district is cut where a wall stands or will stand, read off the record where it has one
// (scratchpad plan, PLAN.txt section 4):
//   F  the field before the west wall (x < `west`): the approach the columns cross;
//   W  the west gate quarter, inside the west wall (the wall itself and its gate, the gate square, the avenue and the
//      broad street as far as the W-G line, the market street's north end, and the hill's slope above them);
//   G  the governor's quarter east of the W-G line (`wg`), to the walked town's east edge, and the hill above it;
//   M  the middle city south of the south wall (`south`): one district (the user's call, 2026-11-25);
//   R  the river: the bank, the ice and the far bank (z over `river`);
//   E  the east town beyond the walked streets (x over `east`): drawn only, as its skyline (the user's call, 2026-11-25).
// The north hill is not a district of its own: no wall or ridge hides it from the streets below (its slope rises
// straight behind the avenue's north shops), so it is held whenever the street under it is, and is cut between W and G
// by the same W-G line, which the barricade carries on up the slope to the north wall (the user's call, 2026-11-25:
// the Japanese earthwork at the hill's foot is not built). What is drawn whole for every use, the backdrop: the
// ground's fields, the far country and its woods, the sky, the town's paving, and the walls between districts (the
// north, east and south walls, the barricade). A thing belongs to the district its anchor stands in (a house's middle,
// a wall run's middle).
export const PY_DISTRICTS = { ids: ['F', 'W', 'G', 'M', 'R', 'E'], west: 1, wg: PY_CITY.wg.x, south: PY_CITY.south.z, river: 130, east: 148 };

// The inner city's south wall, against the middle city (the user's call, 2026-11-25): the record's inner/middle-city
// cross-wall, with Hamgumun LIKELY in it (the Sillok pairs Hamgumun with the Korean attack on the "south wall"). A stone
// town wall as the west wall is (its height, walk and parapet, PYONGYANG_PLACE.wall and STORY_WALL), its outer face to
// the south at `z` (PY_CITY.south), free-standing (no earth bank behind it: the town's yards come up to its inner lane),
// from the west wall's walk (`x[0]`, where the two walks meet) east to the east wall. Its gates (`gates`, x along it,
// PY_CITY's PY_SOUTH_GATES): Hamgumun (含毬門) on the market street, a block `wide` along the wall by `deep` through it
// standing `out` proud of its face, `high` to its terrace, its passage `way` (arched at `spring`, rising `rise`), and a
// two-storey pavilion (`storeys`, three quarters of the west gate's, the lesser gate of the two); and a lane gate at x 120
// on the lane south, its terrace level with the walk, a one-storey pavilion. Dimensions by eye against the west gate;
// none surveyed. A walker climbs from the walk to Hamgumun's terrace by a stair either side, as at the west gate.
export const PY_SOUTH_WALL = {
  z: PY_CITY.south.z, x: [4.8, PY_FAR_TOWN.wall],
  gates: [
    { x: PY_SOUTH_GATES[0], name: '含毬門', wide: 14, deep: 7.4, out: 1.6, high: 6.2, way: 4.2, spring: 2.6, rise: 2.1, storeys: [{ width: 12, depth: 5.6, high: 3.0, fill: 'open' }, { width: 9, depth: 3.8, high: 2.5, fill: 'lattice' }] },
    { x: PY_SOUTH_GATES[1], wide: 8, deep: 5, out: 0.6, high: 4.5, way: 3, spring: 2.3, rise: 1.4, storeys: [{ width: 5.6, depth: 3.4, high: 2.6, fill: 'open' }] },
  ],
};

// The line between W and G (PY_CITY.wg). No ward wall inside the Joseon inner city is on record: this is the game's
// reading, not a record (the user's call, 2026-11-25): a Japanese barricade of timber and earth (townkit/works.js
// tkBarricade), thrown up in the six months' occupation as the inner redoubts were, across the avenue and the broad
// street, joined to the yard and compound walls, and carried up the hill to the north wall. Its stretches ([x, z]
// points): `runs`; across the avenue, a gate of posts and plank leaves standing open (`gate`: its middle, its way);
// across the broad street an open gateway from the governor's compound's corner (whose south wall stands 2 m into the
// broad street) to a watch stand (`stands`) at the street's south edge, no leaves, so that the battle strip of chapter
// 3 (|z| <= 9: story/battles/03-pyongyang.js, which runs on east past this line; its physics has no town in it) is
// not blocked; the compound's west gate barred by a stretch across it.
export const PY_BARRICADE = {
  runs: [
    [[87, -116], [87, -54.2]],
    [[87, -53.5], [87, -52.6]], [[87, -47.4], [87, -46.5]],
    [[87, -46.5], [87, -44.2]],
    [[85.2, -18.2], [85.2, -13.8]],
    [[87.7, 31.7], [87.7, 36.2]],
  ],
  gate: { at: [87, -50], way: 4.4, high: 3.4 },
  stands: [[88.4, 10.2]],
};

/** The south wall's runs (PY_SOUTH_WALL) between its gates, west to east: nodes [x, z, foot, top] (its outer side, south, on the left). */
function pySouthWallRuns() {
  const plan = pyongyangPlan();
  const w = PY_SOUTH_WALL;
  const high = PYONGYANG_PLACE.wall.high;
  const foot = (x) => (x <= plan.east ? tkFieldAt(plan.inside, x, w.z) : pyFar(x, w.z));
  // (Its walk level with the west wall's where the two meet, over the west wall's bank; beyond, its height over its own foot.)
  const node = (x) => [x, w.z, foot(x), x < plan.head + plan.wall.bank ? pyFoot(w.z) + high : foot(x) + high];
  const cuts = [w.x[0], ...w.gates.flatMap((g) => [g.x - g.wide / 2, g.x + g.wide / 2]), w.x[1]];
  const runs = [];
  for (let k = 0; k + 1 < cuts.length; k += 2) {
    const [a, b] = [cuts[k], cuts[k + 1]];
    const count = Math.max(1, Math.round((b - a) / PYONGYANG_PLACE.cell));
    runs.push(Array.from({ length: count + 1 }, (_, n) => node(a + ((b - a) * n) / count)));
  }
  return runs;
}

/** A south wall gate's frames: its block's (at the middle of its outer face's foot, facing out, south) and its pavilion's (on its terrace); its stairs from the walk. */
function pySouthGate(g) {
  const plan = pyongyangPlan();
  const { wall } = plan;
  const base = tkFieldAt(plan.inside, g.x, PY_SOUTH_WALL.z);
  const walkZ = PY_SOUTH_WALL.z - wall.face - wall.thick - (wall.walk - wall.thick) / 2;
  const run = (g.high - wall.high) * 2;
  return {
    base,
    block: tkgFrame(g.x, base, PY_SOUTH_WALL.z + g.out, 0),
    pavilion: tkgFrame(g.x, base + g.high, PY_SOUTH_WALL.z + g.out - g.deep / 2, 0),
    stairs: run > 0.2 ? [[[g.x - g.wide / 2 - run, walkZ], [g.x - g.wide / 2, walkZ]], [[g.x + g.wide / 2 + run, walkZ], [g.x + g.wide / 2, walkZ]]] : [],
  };
}

/** The district (PY_DISTRICTS) a point of the place stands in. */
export function pyDistrict(x, z) {
  const d = PY_DISTRICTS;
  if (z > d.river) return 'R';
  if (x < d.west) return 'F';
  if (x > d.east) return 'E';
  if (z >= d.south) return 'M';
  return x < d.wg ? 'W' : 'G';
}

/** Where a plan item stands, for its district: its `at`, the middle of its wall `run`, or of its paving's box. */
const pyAnchor = (item) => item.at ?? (item.run ? [(item.run[0][0] + item.run[1][0]) / 2, (item.run[0][1] + item.run[1][1]) / 2] : [(item.x[0] + item.x[1]) / 2, (item.z[0] + item.z[1]) / 2]);

/** Each item of the lists given its `district` (PY_DISTRICTS), by where it stands. */
function pyTagDistricts(...lists) {
  for (const list of lists) for (const item of list) item.district ??= pyDistrict(...pyAnchor(item));
}

const pySmooth = (a, b, x) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** The wall's make-up: the battle's own (its height and foot, the rest from STORY_WALL). */
const pyWall = () => ({ x: PYONGYANG_PLACE.wall.x, high: PYONGYANG_PLACE.wall.high, face: STORY_WALL.face, walk: STORY_WALL.walk, parapet: STORY_WALL.parapet, thick: STORY_WALL.thick, bank: PYONGYANG_PLACE.wall.high * STORY_WALL.innerRun });

/** The ground's height at the wall's foot, along it: level, then up the hill to the north. */
const pyFoot = (z) => PYONGYANG_PLACE.hill.high * pySmooth(...PYONGYANG_PLACE.hill.z, z);

// The old tracks over the field (the road out from the gate, the strip the columns beat flat before the wall). A
// track worn by carts and feet over open ground is never ruled: it bends round soft ground and knolls, and its
// edges fray where wheels and feet strayed. `sway`: [length m, reach m] waves of its middle (the road's long bend
// besides), dying away over `settle` m before the gate, where every cart must come to the passage; `fray`: how
// far its width wanders either way (a share), over a noise `frayLength` m long. The strip's middle wanders by
// `stripSway`, its half-width `strip` m either way of the battle's ground. By eye, against photographs of cart
// tracks over snowfields; approximate.
const PY_TRACKS = { sway: [[110, 4.5], [47, 2.0], [19, 0.6]], settle: 24, fray: 0.28, frayLength: 23, strip: 8, stripSway: [[70, 1.3], [26, 0.5]] };

const pyWaves = (x, waves, seed) => waves.reduce((sum, [length, reach], i) => sum + reach * Math.sin((x / length) * 2 * Math.PI + seed * 1.9 + i * 2.7), 0);

/** The road out from the gate: its middle's z at x (it wanders, as a worn track does: PY_TRACKS). */
const pyRoad = (x) => PYONGYANG_PLACE.gate.z + 6 * Math.sin(Math.min(0, x - 1) / 40) + pyWaves(x, PY_TRACKS.sway, 1) * pySmooth(0, PY_TRACKS.settle, 1 - x);

/** How wide a track is at x, as a share of its own width (its fraying edges). */
const pyFray = (x, seed) => 1 + PY_TRACKS.fray * (2 * tkFbm((x + 500) / 1000, seed / 7, Math.round(1000 / PY_TRACKS.frayLength), 2, 13 + seed) - 1);

// Knolls and hollows outside the wall: [x, z, radius, height]. Low enough to walk over (the steepest about one in three).
const PY_KNOLLS = [[-42, 38, 17, 3.6], [-88, -44, 21, 4.4], [-28, -40, 12, -1.5], [-112, 52, 23, 5.2], [-64, 78, 18, 3.0], [-20, 92, 14, -1.3], [-128, -96, 26, 6.5], [-58, -98, 20, 4.0], [-132, 104, 22, 3.5]];

/** The ground's height outside the wall (x <= its foot). */
function pyOutside(x, z) {
  const t = PYONGYANG_PLACE;
  const wall = pyWall();
  const free = pySmooth(wall.x - t.berm[0], wall.x - t.berm[0] - t.berm[1], x);
  // (Rolls about 45 m long, a metre or two high: the noise repeats every 900 m, wider than the ground.)
  let relief = (tkFbm((x + 450) / 900, (z + 450) / 900, 20, 3, 5) - 0.5) * 3.6;
  for (const [kx, kz, radius, high] of PY_KNOLLS) relief += high * Math.exp(-((x - kx) ** 2 + (z - kz) ** 2) / (radius * radius * 0.5));
  // (The hill's flank runs on west of the wall, higher away from it.)
  return pyFoot(z) * (1 + 0.5 * pySmooth(wall.x, -120, x)) + relief * free;
}

/** Where a walker comes in and where his column musters, stood on the ground there (the strip is the land as it lies). */
const pyGrounded = () => {
  for (const at of [PYONGYANG_PLACE.start.at, PYONGYANG_PLACE.muster]) at[1] = pyOutside(at[0], at[2]);
};

/** The ground's height inside the wall: the earth bank against it, the town's level beyond (the hill's slope in the north). */
function pyInside(x, z) {
  const t = PYONGYANG_PLACE;
  const wall = pyWall();
  const head = wall.x + wall.face + wall.walk;
  // (No bank behind the gate's block: the street comes through it.)
  const gated = Math.abs(z - t.gate.z) < t.gate.wide / 2 - 0.01 || z < t.wall.z[0] - 0.01 || z > t.wall.z[1] + 0.01;
  return pyFoot(z) + (gated ? 0 : wall.high * Math.max(0, Math.min(1, 1 - (x - head) / wall.bank)));
}

let pyPlanMade = null;

/** The place laid out: its two fields of ground, the wall's nodes, the gate, the houses, trees and boulders. Seeded; made once. */
export function pyongyangPlan() {
  if (pyPlanMade) return pyPlanMade;
  pyGrounded();
  const t = PYONGYANG_PLACE;
  const wall = pyWall();
  const grid = (x0, x1, nu, z0, z1, height) => {
    const nv = Math.round((z1 - z0) / t.cell);
    const heights = [];
    for (let j = 0; j <= nv; j += 1) for (let i = 0; i <= nu; i += 1) heights.push(height(x0 + ((x1 - x0) * i) / nu, z0 + ((z1 - z0) * j) / nv));
    return { at: [(x0 + x1) / 2, (z0 + z1) / 2], size: [x1 - x0, z1 - z0], cells: [nu, nv], heights };
  };
  const head = wall.x + wall.face + wall.walk;
  const step = wall.bank / 2;
  const outside = grid(...t.outside.x, Math.round((t.outside.x[1] - t.outside.x[0]) / t.cell), ...t.outside.z, pyOutside);
  const inside = grid(head, head + t.inside.cells * step, t.inside.cells, ...t.inside.z, pyInside);
  // The bank and the river's ice to the south: the far country's own heights, on the same cells, from the walked ground's edge.
  const sx = t.river.field.x;
  const south = grid(sx[0], sx[1], Math.round((sx[1] - sx[0]) / t.cell), t.outside.z[1], t.river.field.to, pyFar);
  // The wall's nodes, north to south (its outer side, the left of that walk as a frame has it, is west), cut at the gate.
  const node = (z) => [wall.x, z, pyFoot(z), pyFoot(z) + wall.high];
  const range = (z0, z1) => Array.from({ length: Math.round((z1 - z0) / t.cell) + 1 }, (_, k) => node(z0 + k * t.cell));
  const runs = [range(t.wall.z[0], t.gate.z - t.gate.wide / 2), range(t.gate.z + t.gate.wide / 2, t.wall.z[1])];
  // The ladders' heads (the battle's): the parapet is open there, as the battle's own is. Measured along the southern run.
  const gaps = t.wall.ladders.map((z) => [z - STORY_WALL.ladder / 2 - runs[1][0][1], z + STORY_WALL.ladder / 2 - runs[1][0][1]]);
  // The town (places/pyongyang-city.js): its square, streets, compound, temple, pavilions, houses and yards.
  const city = pyCityPlan((x, z) => tkFieldAt(inside, x, z));
  const houses = city.houses;
  // Pines on the hill and by the wall, bare trees in the yards and along the road; boulders on the open ground.
  const random = tkRandom(1593);
  const trees = [];
  const rocks = [];
  for (let k = 0; k < 46; k += 1) {
    const x = t.outside.x[0] + 4 + random() * (t.outside.x[1] - t.outside.x[0] - 12);
    const z = t.outside.z[0] + 4 + random() * (t.outside.z[1] - t.outside.z[0] - 8);
    const size = 0.8 + 2.4 * random() * random();
    // (Nothing on the battle's strip or the road to the gate.)
    if (Math.abs(z) < t.strip[0] + 4 || Math.abs(z - pyRoad(x)) < (x > -45 ? 16 : 5)) continue;
    if (k % 3 === 0 || z < t.hill.z[0]) trees.push({ at: [x, z], y: pyOutside(x, z), kind: z < t.hill.z[0] + 20 || k % 2 ? 'pine' : 'bare', high: 6 + 5 * random(), seed: k + 3 });
    else rocks.push({ at: [x, z], y: pyOutside(x, z), size, seed: k });
  }
  // (The hill's pines: its west flank outside the wall, and its slope inside.)
  for (let k = 0; k < 64; k += 1) {
    // (The town's own trees inside the wall are its plan's: pyCityPlan.)
    const inside = false;
    const x = -142 + random() * 136;
    const z = -127 + random() * 50;
    if (Math.abs(z - pyRoad(x)) < 5) continue;
    trees.push({ at: [x, z], y: inside ? pyFoot(z) : pyOutside(x, z), kind: 'pine', high: 6 + 6 * random(), seed: 200 + k });
  }
  trees.push(...city.trees);
  const gateFrame = tkgFrame(wall.x - t.gate.out, 0, t.gate.z, -Math.PI / 2);
  // The foreground's crags, stele and ruin first (PY_FORE), the field's outcrops kept off them.
  const fore = pyForePlan();
  const crags = pyCrags(fore, trees);
  const keep = [...crags.map((stone) => [...stone.at, stone.size * 0.6]), ...[fore.stele, fore.ruin].filter(Boolean).map((thing) => [...thing.at, 6])];
  const outcrops = [...crags, ...pyOutcrops(trees, rocks, keep)];
  // (Every item of the plan in its district: PY_DISTRICTS. The paving is the backdrop's: drawn whole for every use.)
  pyTagDistricts(city.houses, city.halls, city.pavilions, city.terraces, city.walls, city.gates, city.lanterns, city.jars, city.pagodas, city.bells, trees, rocks, outcrops);
  pyPlanMade = { wall, outside, inside, south, runs, gaps, houses, city, trees, rocks, outcrops, fore, gateFrame, head, east: head + t.inside.cells * step, edge: PY_CITY.east };
  return pyPlanMade;
}

// The open ground's own make, what keeps a snowfield from reading as one smooth sheet (by eye against photographs of
// Korean hill country in winter and the reference frames; none of it from a survey of the ground in 1593):
//   clear     |z| inside which nothing is laid: the battle's floor (|z| <= 10, the story's and the custom battle's,
//             where men march and fight) and a margin; nor within `way` m of the columns' ways over the field, of the
//             road (`road` m, `roadNear` within 45 m of the gate, where the trees keep off it too), or `berm` m of
//             the wall's foot (its drifts and the ladders' ground); nor south of `flat` (z), the river's alluvial
//             flat, where the stream laid silt and not stone (and the walk down to the ice stays open).
//   outcrops  the granite breaking through the snow, as that country's does on its knolls and hill flanks: not
//             stones strewn evenly but a few tors and clusters, each a heap of rounded blocks split along their
//             joints and leaning on one another, half buried. Each of the place's old boulders (the plan's
//             `rocks`, whose places and solids stand) is the heart of one, and `count` more are laid, a knoll's
//             crown or flank `knoll` times as likely as the flat. A cluster holds `rocks` [least, most] stones
//             within `spread` [least, most] m of its heart: the first `big` [least, most] m across, the rest
//             `size` [least, most], set `huddle` of their half widths into their neighbours so they read as one
//             mass. A stone (pyBoulder) is a lump `sides` round and `rings` high (`low`: the low tier's), its
//             surface swelled by `lumps` (share of its radius) and cut flat where `joints` [least, most] of the
//             rock's joint planes run through it (granite weathers along joints into rounded blocks with flat
//             faces: corestones), `squat` [least, most] its height over its width, `stretch` the most it is longer
//             one way, sunk `sink` of its height into the ground; its rock `tone` (weathered granite: a light
//             grey, about 0.3 of the light back, the sheet's own colour times this), `vary` either way, the
//             upper faces `pale` paler (weathered and lichened where the wet runs off), `contact` darker where it
//             meets the snow (the damp and the little sky there). On its upper faces new snow lies `cap` [least,
//             most] m deep (a cushion on the drift's material over the faces that face the sky more than
//             `capFrom` of the way up), thinning to nothing at its edge, so a stone is white on top and its
//             flanks dark; the stone's own face holds `hold` of the snow other stone does (the 'boulder' material:
//             what lies on it is the cushion, a little more caught in its hollows; little moss: lichen, not moss,
//             grows on granite in that dry cold). A stone wider than `solid` m is
//             something a walker meets.
//   tails     the snow the wind leaves in the lee of a stone (downwind of it: PY_LAY.wind), a mound `long` times
//             the stone's width long and `wide` times it across, its head `high` of the stone's height up its lee
//             face, but no higher than `most` m (a winter's few decimetres of fall piles to about a pace's depth
//             in a lee, not to a big stone's shoulder); for stones over `from` m. Snow tails behind obstacles run
//             some three to ten times their height downwind (approximate).
//   scours    patches the wind keeps bare on the windward brow of a knoll, where the dead grass and the frozen earth
//             show: `count` patches `radius` [least, most] m, their edges ragged by `ragged` of it; the earth's
//             `tone` (frozen earth with straw-coloured grass), and `tufts` dead tufts round each rim.
//   banks     the snow pushed aside by carts and feet into a low bank along each edge of the road out from the
//             gate, `high` [least, most] m, lying out `run` m, `edge` m from the road's middle.
const PY_FIELD = {
  clear: 15, way: 4, road: 6, roadNear: 16, berm: 13, flat: 92,
  outcrops: {
    count: 7, knoll: 5, rocks: [5, 10], spread: [2.5, 5.5], big: [2.8, 5], size: [0.8, 2.6], huddle: 0.35,
    sides: 16, rings: 9, low: [10, 6], lumps: 0.2, joints: [2, 4], squat: [0.5, 0.78], stretch: 0.4, sink: 0.32,
    tone: [0.64, 0.63, 0.6], vary: 0.14, pale: 0.18, contact: 0.45, cap: [0.08, 0.22], capFrom: 0.62, hold: 0.3, solid: 1.1,
  },
  tails: { from: 0.8, long: 1.8, wide: 1.05, high: 0.4, most: 0.6 },
  scours: { count: 30, radius: [1.2, 3.6], ragged: 0.45, tone: [0.36, 0.31, 0.24], tufts: 9 },
  banks: { high: [0.12, 0.34], run: 1.1, edge: 2.7 },
};

/** Whether the open ground at (x, z) is left as it is (PY_FIELD's clear ground: the battle's floor, the ways, the road, the berm). */
function pyFieldClear(x, z, margin = 0) {
  const t = PYONGYANG_PLACE;
  const f = PY_FIELD;
  if (Math.abs(z) < f.clear + margin || x > t.wall.x - f.berm - margin || z > f.flat - margin) return true;
  if (Math.abs(z - pyRoad(x)) < (x > -45 ? f.roadNear : f.road) + margin) return true;
  const to = t.wall.x - 0.5;
  return t.wall.ladders.some((lz, k) => x > PY_COLUMNS.from - 10 && Math.abs(z - (lz * (1 + (0.3 * (to - x)) / (to - PY_COLUMNS.from)) + pyColumnAside(x, to, k))) < f.way + margin);
}

/**
 * The outcrops over the open ground (PY_FIELD.outcrops): [{ at, y, size, seed, squat, stretch, turn }], the plan's
 * old boulders among them as they were. Seeded; kept off what pyFieldClear keeps, off the trees and off `keep`
 * ([x, z, radius] each: the foreground's).
 */
function pyOutcrops(trees, rocks, keep = []) {
  const t = PYONGYANG_PLACE;
  const o = PY_FIELD.outcrops;
  const random = tkRandom(15931);
  const lerp = ([a, b], u) => a + (b - a) * u;
  const taken = [...trees.map((tree) => [tree.at[0], tree.at[1], 1.5]), ...keep];
  const free = (x, z, r) => !taken.some(([tx, tz, tr]) => Math.hypot(x - tx, z - tz) < r + tr) && !pyFieldClear(x, z, r);
  const hearts = rocks.map((rock) => ({ at: rock.at, size: rock.size, seed: rock.seed, old: true }));
  for (let tries = 0, made = 0; made < o.count && tries < o.count * 60; tries += 1) {
    const [x, z] = [t.outside.x[0] + 8 + random() * (t.wall.x - PY_FIELD.berm - t.outside.x[0] - 8), t.outside.z[0] + 8 + random() * (t.outside.z[1] - t.outside.z[0] - 16)];
    const rise = PY_KNOLLS.reduce((most, [kx, kz, radius, high]) => Math.max(most, high > 0 ? Math.exp(-((x - kx) ** 2 + (z - kz) ** 2) / (radius * radius)) : 0), 0);
    if (random() * o.knoll > 1 + (o.knoll - 1) * rise || !free(x, z, 6) || hearts.some((h) => Math.hypot(h.at[0] - x, h.at[1] - z) < 25)) continue;
    made += 1;
    hearts.push({ at: [x, z], size: lerp(o.big, random()), seed: 500 + made });
  }
  const stones = [];
  for (const [index, heart] of hearts.entries()) {
    const dice = tkRandom(heart.seed * 977 + 3);
    const shape = () => ({ squat: lerp(o.squat, dice()), stretch: 1 + o.stretch * dice(), turn: dice() * Math.PI });
    // (The old boulder stays where and as big as it was: its solid is the plan's own.)
    const first = { at: heart.at, y: pyOutside(...heart.at), size: heart.size, seed: index * 31, ...shape(), old: heart.old };
    stones.push(first);
    const near = [[...heart.at, first.size / 2]];
    const count = Math.round(lerp(o.rocks, dice()) * (heart.old ? Math.min(1, 0.4 + heart.size / 3) : 1));
    for (let k = 0, tries = 0; k < count && tries < count * 8; tries += 1) {
      const size = lerp(o.size, dice() * dice()) * (heart.old ? Math.min(1, 0.5 + heart.size / 3) : 1);
      // (Against a stone already laid: its edge and this one's overlapping by `huddle` of their half widths.)
      const [bx, bz, br] = near[Math.floor(dice() * near.length)];
      const a = dice() * Math.PI * 2;
      const d = (br + size / 2) * (1 - o.huddle) + dice() * 0.4;
      const [sx, sz] = [bx + Math.cos(a) * d, bz + Math.sin(a) * d];
      if (Math.hypot(sx - heart.at[0], sz - heart.at[1]) > lerp(o.spread, dice()) + heart.size / 2 || !free(sx, sz, size * 0.5)) continue;
      k += 1;
      near.push([sx, sz, size / 2]);
      stones.push({ at: [sx, sz], y: pyOutside(sx, sz), size, seed: index * 31 + k, ...shape() });
    }
    taken.push([...heart.at, Math.max(...near.map(([nx, nz, nr]) => Math.hypot(nx - heart.at[0], nz - heart.at[1]) + nr))]);
  }
  return stones;
}

/**
 * A boulder at world (x, y, z) (PY_FIELD.outcrops): a weathered granite block, its top `y + height` over the ground,
 * sunk `sink` of its height into it; lumpy, cut flat along a few joint planes, lit by its own smooth surface; a
 * cushion of snow on its upper faces. `tier` 'low': fewer cuts. Returns its height (m).
 */
function pyBoulder(builder, x, y, z, { size, seed, squat = 0.6, stretch = 1.2, turn = 0, tone = PY_FIELD.outcrops.tone, tier = 'high', capped = true, crag = false }) {
  const o = { ...PY_FIELD.outcrops, ...(crag ? { sink: PY_FORE.sink } : null) };
  const random = tkRandom(seed * 7919 + 13);
  const [sides, rings] = tier === 'low' ? o.low : [o.sides, o.rings];
  const [r, high] = [size / 2, size * squat];
  // (Its swell: a few long waves over the sphere of directions, seeded, so no two stones share a shape.)
  const waves = Array.from({ length: 6 }, (_, k) => {
    const [u, v] = [random() * 2 - 1, random() * Math.PI * 2];
    const s = Math.sqrt(1 - u * u);
    const f = 1.2 + 1.6 * random() * (k < 3 ? 1 : 2);
    return [s * Math.cos(v) * f, u * f, s * Math.sin(v) * f, random() * Math.PI * 2, k < 3 ? 1 : 0.45];
  });
  const total = waves.reduce((sum, w) => sum + w[4], 0);
  const swell = (d) => waves.reduce((sum, [a, b, c, p, w]) => sum + w * Math.sin(a * d[0] + b * d[1] + c * d[2] + p), 0) / total;
  // (Its joints: planes `cut` of the way in from its surface, one often near level across its top, as granite's
  // sheeting joints run, the others steep.)
  const joints = Array.from({ length: o.joints[0] + Math.floor(random() * (o.joints[1] - o.joints[0] + 1)) }, (_, k) => {
    const level = k === 0 && random() < 0.6;
    const a = random() * Math.PI * 2;
    const up = level ? 0.85 + 0.15 * random() : 0.15 * (random() - 0.3);
    const flat = Math.sqrt(1 - up * up);
    return [[flat * Math.cos(a), up, flat * Math.sin(a)], 0.72 + 0.2 * random()];
  });
  // (The lump on a unit sphere: each direction's reach, swelled, then cut back to any joint plane it crosses.)
  const reach = (d) => {
    let length = 1 + o.lumps * swell(d) * 2;
    for (const [n, cut] of joints) {
      const along = d[0] * n[0] + d[1] * n[1] + d[2] * n[2];
      if (along > 1e-3) length = Math.min(length, cut / along);
    }
    return length;
  };
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
  // (Its middle sits so that `sink` of its height is under the ground.)
  const middle = y + high * (0.5 - o.sink);
  const place = (p) => [x + p[0] * r * stretch * cos - p[2] * r * sin, middle + p[1] * high / 2, z + p[0] * r * stretch * sin + p[2] * r * cos];
  // (Rings from its foot to its crown, each `sides` round: a grid on the sphere, its last ring the crown's point.)
  const grid = [];
  for (let j = 0; j <= rings; j += 1) {
    const polar = Math.PI * (1 - j / rings);
    const row = [];
    for (let k = 0; k < sides; k += 1) {
      const azimuth = (k / sides) * Math.PI * 2;
      const d = [Math.sin(polar) * Math.cos(azimuth), Math.cos(polar), Math.sin(polar) * Math.sin(azimuth)];
      const length = reach(d);
      row.push(place(d.map((value) => value * length)));
    }
    grid.push(row);
  }
  // (Each point lit by the mean of the faces round it: a weathered stone's surface is smooth between its edges.)
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const unit = (a) => { const l = Math.hypot(...a) || 1; return a.map((value) => value / l); };
  const normals = grid.map((row, j) => row.map((p, k) => {
    const [east, west] = [row[(k + 1) % sides], row[(k + sides - 1) % sides]];
    const [up, down] = [grid[Math.min(rings, j + 1)][k], grid[Math.max(0, j - 1)][k]];
    const n = unit(cross(sub(up, down), sub(east, west)));
    // (At the crown and the foot the rings close to a point: the way out from the middle.)
    return j === rings ? [0, 1, 0] : j === 0 ? [0, -1, 0] : n;
  }));
  const dice = tkRandom(seed * 31 + 7);
  // (One factor for all three: a stone is lighter or darker, not another hue.)
  const lighter = 1 + o.vary * (2 * dice() - 1);
  const colour = tone.map((value) => value * lighter);
  // (Paler on its upper faces, darker where it meets the snow: PY_FIELD.outcrops `pale`, `contact`.)
  const shade = (p, n) => colour.map((value) => value * (1 + o.pale * Math.max(0, n[1])) * (1 - o.contact * (1 - pySmooth(y - high * 0.05, y + high * 0.3, p[1]))));
  const uv = (p) => [p[0] + p[2] * 0.7, p[1] + p[2] * 0.3];
  const tri = (material, a, b, c, na, nb, nc, colours) => builder.tri(material, a, b, c, [uv(a), uv(b), uv(c)], colours, [na, nb, nc]);
  for (let j = 0; j < rings; j += 1) {
    for (let k = 0; k < sides; k += 1) {
      const k1 = (k + 1) % sides;
      // (Below the ground's level nothing is seen: those faces are left out.)
      if (Math.max(grid[j][k][1], grid[j][k1][1], grid[j + 1][k][1], grid[j + 1][k1][1]) < y - 0.3) continue;
      const [a, b, c, d] = [grid[j][k], grid[j][k1], grid[j + 1][k1], grid[j + 1][k]];
      const [na, nb, nc, nd] = [normals[j][k], normals[j][k1], normals[j + 1][k1], normals[j + 1][k]];
      // (Seen from outside: the rings run round anticlockwise seen from above, foot to crown.)
      tri('boulder', a, c, b, na, nc, nb, [shade(a, na), shade(c, nc), shade(b, nb)]);
      tri('boulder', a, d, c, na, nd, nc, [shade(a, na), shade(d, nd), shade(c, nc)]);
    }
  }
  // The snow on it: the upper faces again, lifted along their normals by the depth that lies there.
  if (capped) {
    const deep = o.cap[0] + (o.cap[1] - o.cap[0]) * Math.min(1, size / 4);
    const lies = (n, p) => pySmooth(o.capFrom, 0.9, n[1]) * (0.75 + 0.25 * Math.sin(p[0] * 2.1 + p[2] * 1.7));
    const lifted = grid.map((row, j) => row.map((p, k) => { const n = normals[j][k]; const h = deep * lies(n, p) + 0.012; return [p[0] + n[0] * h, p[1] + n[1] * h, p[2] + n[2] * h]; }));
    const white = [1, 1, 1];
    for (let j = 1; j < rings; j += 1) {
      for (let k = 0; k < sides; k += 1) {
        const k1 = (k + 1) % sides;
        const quad = [[j, k], [j, k1], [j + 1, k1], [j + 1, k]];
        if (quad.some(([jj, kk]) => normals[jj][kk][1] < o.capFrom)) continue;
        const [a, b, c, d] = quad.map(([jj, kk]) => lifted[jj][kk]);
        const [na, nb, nc, nd] = quad.map(([jj, kk]) => normals[jj][kk]);
        tri('drift', a, c, b, na, nc, nb, [white, white, white]);
        tri('drift', a, d, c, na, nd, nc, [white, white, white]);
      }
    }
  }
  return high * (1 - o.sink);
}

// What stands near the eye on the ground before the wall and gives a view of the gate its depth, laid by hand
// (each kept off what pyFieldClear keeps: none of it on the battle's floor, the columns' ways or the road, and
// what a walker meets is a solid, off the fight's ground). None of it is from a record of the day: what such
// ground before a besieged town's gate would have, typical.
//   crags   granite tors on the flanks of the approach, [x, z, size of the heart stone m, pines]: rounded
//           blocks heaped higher than the field's outcrops (`squat` [least, most] for a tor's upright blocks,
//           `rocks` stones round the heart and one `top` of its size on its crown, sunk only `sink` of their height: they stand out of the ground, no lee
//           tails, the wind scouring round them), with Korean red pines rooted in the cracks at their feet, the tree
//           of that country's rocky knolls (`pine` [least, most] m tall), their pads laden as the others' are.
//   stele   a stone stele by the road out of the gate (a roadside monument of the kind Joseon towns set at their
//           approaches): its base, its slab (`slab` [wide, deep, high] m) and its roofed capstone, weathered
//           granite, `off` m from the road's middle at x, facing it.
//   ruin    the outer watch post on the approach, burnt when the Ming guns and fire arrows took the outworks the
//           day before the assault: its rubble platform (`base` [long, wide, high] m), the charred stumps of its
//           posts, a slumped roof, beams fallen about it; the besiegers' picket now keeps it, a brazier at
//           each front corner lit through the night (`fires`); at x, `off` m north of the road.
//   stakes  the palisade that fronted the post on the west, wrecked: `count` stakes along `run` m of line, `down`
//           of them knocked flat, the rest leaning by up to `lean` rad, `high` [least, most] m.
// `char`: timber burnt black (charcoal throws back about a twentieth); `stone`: the weathered granite's tone.
const PY_FORE = {
  crags: [[-33, -31, 3.4, 1], [-58, -86, 4.6, 2], [-86, -74, 4.2, 2], [-52, 42, 4.4, 2], [-96, 66, 4, 1]],
  squat: [0.6, 0.95], sink: 0.18, top: 0.55, rocks: [4, 7], pine: [8, 12],
  stele: { x: -63, off: 10, slab: [0.92, 0.28, 2.1] },
  ruin: { x: -40, off: 22, base: [6.5, 5, 1.1], fires: 2 },
  stakes: { count: 16, run: 13, down: 0.2, lean: 0.5, high: [1.6, 2.4] },
  char: [0.1, 0.085, 0.075], stone: [0.66, 0.65, 0.62],
};

/** Where the foreground stands (PY_FORE): its crags' hearts and pines, the stele, the ruin, the stakes' line. Those fenced off by pyFieldClear are left out. */
function pyForePlan() {
  const f = PY_FORE;
  const random = tkRandom(1593208);
  const crags = f.crags.filter(([x, z, size]) => !pyFieldClear(x, z, size * 0.6)).map(([x, z, size, pines], k) => ({ at: [x, z], size, pines, seed: 900 + k }));
  const along = (x) => { const d = [1, pyRoad(x + 1) - pyRoad(x - 1)]; const l = Math.hypot(...d); return [d[0] / l, d[1] / l]; };
  const stele = (() => { const x = f.stele.x; const z = pyRoad(x) - f.stele.off; return pyFieldClear(x, z, 1) ? null : { at: [x, z], yaw: Math.atan2(along(x)[1], along(x)[0]) }; })();
  const ruin = (() => { const x = f.ruin.x; const z = pyRoad(x) - f.ruin.off; const reach = Math.hypot(f.ruin.base[0], f.ruin.base[1]) / 2 + 1; return pyFieldClear(x, z, reach) ? null : { at: [x, z], yaw: Math.atan2(along(x)[1], along(x)[0]) }; })();
  const stakes = [];
  if (ruin) {
    // (West of the platform, across the way the attack came: a line north-south, a little bowed.)
    const [x0, z0] = [ruin.at[0] - f.ruin.base[0] / 2 - 3.5, ruin.at[1] - f.stakes.run / 2];
    for (let k = 0; k < f.stakes.count; k += 1) {
      const s = (k + 0.5 * random()) / f.stakes.count;
      const [x, z] = [x0 - 1.2 * Math.sin(s * Math.PI) + 0.3 * (random() - 0.5), z0 + s * f.stakes.run];
      if (random() < 0.15 || pyFieldClear(x, z, 0.4)) continue;
      stakes.push({ at: [x, z], high: f.stakes.high[0] + (f.stakes.high[1] - f.stakes.high[0]) * random(), down: random() < f.stakes.down, lean: f.stakes.lean * random(), way: random() * Math.PI * 2, seed: k });
    }
  }
  return { crags, stele, ruin, stakes };
}

/** The crags' stones, laid as the outcrops' are (pyBoulder's arguments, `crag` marked) and their pines (plan trees). */
function pyCrags(fore, trees) {
  const f = PY_FORE;
  const lerp = ([a, b], u) => a + (b - a) * u;
  const stones = [];
  for (const crag of fore.crags) {
    const dice = tkRandom(crag.seed * 131 + 5);
    const [x, z] = crag.at;
    const heart = { at: [x, z], y: pyOutside(x, z), size: crag.size, seed: crag.seed, squat: lerp(f.squat, dice()), stretch: 1 + 0.3 * dice(), turn: dice() * Math.PI, crag: true };
    stones.push(heart);
    // (A tor's blocks stand one on another: a block `top` of the heart's size on its crown, a little off its middle.)
    const crown = heart.y + heart.size * heart.squat * (1 - f.sink);
    const aside = [(dice() - 0.5) * crag.size * 0.25, (dice() - 0.5) * crag.size * 0.25];
    stones.push({ at: [x + aside[0], z + aside[1]], y: crown - crag.size * 0.06, size: crag.size * f.top, seed: crag.seed + 50, squat: lerp(f.squat, dice()) * 0.8, stretch: 1 + 0.4 * dice(), turn: dice() * Math.PI, crag: true, stacked: true });
    const count = Math.round(lerp(f.rocks, dice()));
    for (let k = 0; k < count; k += 1) {
      const a = (k / count) * Math.PI * 2 + dice() * 0.8;
      const size = crag.size * (0.35 + 0.4 * dice());
      const d = (crag.size + size) * 0.5 * (0.7 + 0.15 * dice());
      const [sx, sz] = [x + Math.cos(a) * d, z + Math.sin(a) * d];
      if (pyFieldClear(sx, sz, size * 0.5)) continue;
      stones.push({ at: [sx, sz], y: pyOutside(sx, sz), size, seed: crag.seed * 10 + k, squat: lerp(f.squat, dice()) * 0.85, stretch: 1 + 0.3 * dice(), turn: dice() * Math.PI, crag: true });
    }
    for (let k = 0; k < crag.pines; k += 1) {
      // (Rooted at the crag's foot, on its side away from the field's middle, leaning out from it.)
      const a = Math.atan2(z > 0 ? 1 : -1, -0.4) + (k - 0.5) * 1.3 + (dice() - 0.5) * 0.5;
      const d = crag.size * 0.75 + 0.8;
      const [px, pz] = [x + Math.cos(a) * d, z + Math.sin(a) * d];
      if (pyFieldClear(px, pz, 1)) continue;
      trees.push({ at: [px, pz], y: pyOutside(px, pz), kind: 'pine', high: lerp(f.pine, dice()), seed: crag.seed + k * 7, crag: true });
    }
  }
  return stones;
}

/** The stele, the ruined post, its fires and the wrecked stakes (PY_FORE), drawn. */
function pyForeDraw(blocks, stir, plan, tier) {
  const f = PY_FORE;
  const { fore } = plan;
  const ground = (x, z) => tkFieldAt(plan.outside, x, z);
  const random = tkRandom(1593209);
  if (fore.stele) {
    const [x, z] = fore.stele.at;
    const builder = blocks.at(x, z);
    const frame = tkgFrame(x, ground(x, z) - 0.15, z, -fore.stele.yaw);
    const [wide, deep, high] = f.stele.slab;
    const stone = f.stone;
    // (Its base: a low block rounded over, standing for the carved tortoise such steles stand on.)
    builder.lathe('ashlar', frame.child(0, 0, 0, Math.PI / 4), 0, 0, [[1.0, 0], [1.02, 0.3], [0.85, 0.5], [0.4, 0.6]], { sides: 4, colour: stone.map((v) => v * 0.9) });
    builder.box('ashlar', frame, -wide / 2, wide / 2, 0.55, 0.55 + high, -deep / 2, deep / 2, { colour: stone });
    builder.lathe('rooftile', frame.child(0, 0.55 + high, 0, Math.PI / 4), 0, 0, [[0.05, 0], [0.82, 0.04], [0.8, 0.13], [0.35, 0.36], [0.02, 0.44]], { sides: 4, colour: stone.map((v) => v * 0.85) });
  }
  if (!fore.ruin) return;
  const [rx, rz] = fore.ruin.at;
  const builder = blocks.at(rx, rz);
  const [long, wide, high] = f.ruin.base;
  const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  const frame0 = tkgFrame(rx, 0, rz, -fore.ruin.yaw);
  const foot = Math.min(...corners.map(([a, b]) => { const p = frame0(a * long / 2, 0, b * wide / 2); return ground(p[0], p[2]); }));
  const top = Math.max(...corners.map(([a, b]) => { const p = frame0(a * long / 2, 0, b * wide / 2); return ground(p[0], p[2]); })) + high;
  const frame = tkgFrame(rx, 0, rz, -fore.ruin.yaw);
  builder.box('rubble', frame, -long / 2, long / 2, foot - 0.6, top, -wide / 2, wide / 2, { colour: f.stone.map((v) => v * 0.85) });
  const post = (lx, lz, h, lean = 0, way = 0) => {
    const [bx, , bz] = frame(lx, 0, lz);
    const tip = [bx + Math.cos(way) * Math.sin(lean) * h, top + Math.cos(lean) * h, bz + Math.sin(way) * Math.sin(lean) * h];
    builder.tube('timber', [[bx, top - 0.05, bz], tip], 0.15, 0.12, { sides: 6, colour: f.char.map((v) => v * (0.8 + 0.4 * random())) });
    return tip;
  };
  // The posts' stumps, burnt down to different heights, one leaning where its tie burnt through.
  const heights = [2.3, 0.9, 1.6, 1.9, 0.5, 1.2];
  const tips = [];
  for (let k = 0; k < 6; k += 1) tips.push(post(-2.6 + (k % 3) * 2.6, k < 3 ? -1.8 : 1.8, heights[k], k === 2 ? 0.45 : 0, fore.ruin.yaw + 0.6));
  // A tie beam burnt through at one end, fallen from its post onto the platform.
  builder.tube('timber', [tips[0], [tips[0][0] + 1.2, top + 0.12, tips[0][2] + 2.6]], 0.11, 0.1, { sides: 5, colour: f.char });
  // The roof fallen in over the platform's back half and slumped off its edge to the ground behind, its rafters burnt out.
  const back = (lx, h) => frame(lx, 0, wide / 2 + h);
  const [a, b] = [frame(-long / 2 + 0.4, 0, wide / 2 - 2.4), frame(long / 2 - 1.5, 0, wide / 2 - 2.0)];
  const [c, d] = [back(long / 2 - 1.2, 1.2), back(-long / 2 + 0.2, 1.5)];
  const slab = [[a[0], top + 0.7, a[2]], [b[0], top + 0.4, b[2]], [c[0], ground(c[0], c[2]) + 0.2, c[2]], [d[0], ground(d[0], d[2]) + 0.2, d[2]]];
  // (In pieces: a grid over the slumped skin of boards (its tiles slid off and broken under the snow), each piece
  // sagged and turned a little, a third burnt through.)
  const [nu, nv] = [4, 3];
  const on = (u, v) => [0, 1, 2].map((k) => slab[0][k] * (1 - u) * (1 - v) + slab[1][k] * u * (1 - v) + slab[2][k] * u * v + slab[3][k] * (1 - u) * v);
  for (let i = 0; i < nu; i += 1) {
    for (let j = 0; j < nv; j += 1) {
      if (random() < 0.35) continue;
      const sag = -0.25 * random();
      const corner = (u, v) => { const p = on((i + u) / nu, (j + v) / nv); return [p[0], p[1] + sag + 0.08 * (random() - 0.5), p[2]]; };
      let [p, q, r, w] = [corner(0.04, 0.04), corner(0.96, 0.04), corner(0.96, 0.96), corner(0.04, 0.96)];
      // (Wound so its upper side faces up: anticlockwise seen from above.)
      if ((w[0] - p[0]) * (q[2] - p[2]) - (w[2] - p[2]) * (q[0] - p[0]) > 0) [q, w] = [w, q];
      builder.quad('timber', p, w, r, q, { colour: f.char.map((v) => v * 1.6) });
      // (Its underside a tile's thickness below, burnt black.)
      const under = (point) => [point[0], point[1] - 0.07, point[2]];
      builder.quad('timber', under(p), under(q), under(r), under(w), { colour: f.char });
    }
  }
  // Beams fallen on the platform and off its front, and broken rafters sticking from the slumped roof.
  for (let k = 0; k < 7; k += 1) {
    const [lx, lz] = [(random() - 0.5) * (long + 3), (random() - 0.5) * (wide + 3)];
    const p = frame(lx, 0, lz);
    const on = Math.abs(lx) < long / 2 && Math.abs(lz) < wide / 2;
    const y = (on ? top : ground(p[0], p[2])) + 0.08;
    const way = random() * Math.PI;
    const half = 1 + 1.4 * random();
    builder.tube('timber', [[p[0] - Math.cos(way) * half, y, p[2] - Math.sin(way) * half], [p[0] + Math.cos(way) * half, y + (random() - 0.3) * 0.5, p[2] + Math.sin(way) * half]], 0.09, 0.07, { sides: 5, colour: f.char.map((v) => v * (0.8 + 0.5 * random())) });
  }
  // (Its stones thrown down off the platform's edge.)
  for (let k = 0; k < 5; k += 1) {
    const p = frame((random() - 0.5) * long, 0, -wide / 2 - 0.5 - random());
    pyBoulder(builder, p[0], ground(p[0], p[2]), p[2], { size: 0.45 + 0.4 * random(), seed: 7000 + k, squat: 0.6, stretch: 1.3, turn: random() * 3, tier, tone: f.stone.map((v) => v * 0.85) });
  }
  // The picket's braziers at its front corners.
  for (const side of [-1, 1].slice(0, f.ruin.fires)) {
    const p = frame(-long / 2 - 1.1, 0, side * (wide / 2 - 0.4));
    stir.fire(...tkBrazier(blocks.at(p[0], p[2]), p[0], ground(p[0], p[2]), p[2]));
  }
  // The stakes: sharpened logs, burnt at their feet, some knocked flat.
  for (const stake of fore.stakes) {
    const [x, z] = stake.at;
    const y = ground(x, z);
    // (Knocked flat along the line, or leaning out to the west, the way the attack pushed them.)
    const [lean, way] = stake.down ? [1.45, Math.PI / 2 + (random() - 0.5) * 0.8] : [stake.lean, Math.PI + (random() - 0.5) * 0.6];
    const tip = [x + Math.cos(way) * Math.sin(lean) * stake.high, y + Math.cos(lean) * stake.high + (stake.down ? 0.12 : 0), z + Math.sin(way) * Math.sin(lean) * stake.high];
    const base = [x, y + (stake.down ? 0.12 : -0.3), z];
    const neck = base.map((v, k) => v + (tip[k] - v) * 0.85);
    const tone = TK_THINGS.oldWood.map((v) => v * (0.55 + 0.3 * random()));
    blocks.at(x, z).tube('timber', [base, neck], 0.09, 0.085, { sides: 6, colour: tone });
    blocks.at(x, z).tube('timber', [neck, tip], 0.085, 0.01, { sides: 6, colour: tone });
  }
}

/**
 * A mound of snow lying on the ground from world (x, z) along `way` (a unit [x, z]): `long` m, `wide` m across at its
 * head, `high` m at its head, falling away to nothing (PY_FIELD.tails), on the 'drift' material. `heightAt`: the ground.
 */
function pyMound(builder, x, z, way, { long, wide, high, heightAt, cuts = [7, 4] }) {
  const across = [-way[1], way[0]];
  const lift = (u, v) => high * Math.pow(1 - u, 1.4) * Math.pow(Math.max(0, 1 - v * v), 0.8) - 0.03;
  const at = (u, v) => {
    const half = wide * 0.5 * (1 - 0.55 * u);
    const [px, pz] = [x + way[0] * u * long + across[0] * v * half, z + way[1] * u * long + across[1] * v * half];
    return [px, heightAt(px, pz) + lift(u, v), pz];
  };
  const normal = (u, v) => {
    const e = 0.02;
    const [u0, u1, v0, v1] = [Math.max(0, u - e), Math.min(0.999, u + e), Math.max(-1, v - e), Math.min(1, v + e)];
    const [p0, p1, q0, q1] = [at(u0, v), at(u1, v), at(u, v0), at(u, v1)];
    const [a, b] = [[p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]], [q1[0] - q0[0], q1[1] - q0[1], q1[2] - q0[2]]];
    const n = [a[2] * b[1] - a[1] * b[2], a[0] * b[2] - a[2] * b[0], a[1] * b[0] - a[0] * b[1]];
    const length = Math.hypot(...n) || 1;
    return n.map((value) => (n[1] < 0 ? -value : value) / length);
  };
  const [nu, nv] = cuts;
  for (let i = 0; i < nu; i += 1) {
    for (let j = -nv; j < nv; j += 1) {
      const corners = [[i / nu, j / nv], [(i + 1) / nu, j / nv], [(i + 1) / nu, (j + 1) / nv], [i / nu, (j + 1) / nv]];
      const [a, b, c, d] = corners.map(([u, v]) => at(u, v));
      const normals = corners.map(([u, v]) => normal(u, v));
      const up = ((b[0] - a[0]) * (d[2] - a[2]) - (b[2] - a[2]) * (d[0] - a[0])) < 0;
      if (up) builder.quad('drift', a, b, c, d, { uvs: [a, b, c, d].map((p) => [p[0], p[2]]), normals });
      else builder.quad('drift', a, d, c, b, { uvs: [a, d, c, b].map((p) => [p[0], p[2]]), normals: [normals[0], normals[3], normals[2], normals[1]] });
    }
  }
}

/**
 * The open ground's make (PY_FIELD): the boulders and their snow tails, the scoured patches on the knolls, the banks
 * along the road. In steps (a generator: a yield every PY_FIELD_EVERY boulders or scours, and after the banks): in
 * one piece it was 40 to 56 ms on an M1 Pro, a district's longest step but one.
 */
function* pyField(blocks, plan, tier) {
  const t = PYONGYANG_PLACE;
  const f = PY_FIELD;
  const ground = (x, z) => tkFieldAt(plan.outside, Math.max(t.outside.x[0], Math.min(t.wall.x, x)), Math.max(t.outside.z[0], Math.min(t.outside.z[1], z)));
  const wind = PY_LAY.wind;
  const random = tkRandom(15932);
  for (const [index, stone] of plan.outcrops.entries()) {
    if (index % PY_FIELD_EVERY === PY_FIELD_EVERY - 1) yield 'boulders';
    const [x, z] = stone.at;
    const builder = blocks.at(x, z);
    pyBoulder(builder, x, stone.y, z, { ...stone, tier });
    if (stone.size < f.tails.from || stone.crag) continue;
    const reach = stone.size * 0.5 * 0.35;
    pyMound(builder, x + wind[0] * reach, z + wind[1] * reach, wind, { long: stone.size * f.tails.long, wide: stone.size * f.tails.wide, high: Math.min(f.tails.most, stone.size * stone.squat * f.tails.high), heightAt: ground, cuts: tier === 'low' ? [4, 2] : [7, 4] });
  }
  // The windward brows of the knolls, swept bare (a ragged fan of the frozen earth, a finger over the snow's ground).
  const knolls = PY_KNOLLS.filter(([, , , high]) => high > 0);
  for (let k = 0, tries = 0; k < f.scours.count && tries < f.scours.count * 20; tries += 1) {
    const [kx, kz, radius] = knolls[Math.floor(random() * knolls.length)];
    const d = radius * (0.2 + 0.7 * random());
    const a = Math.atan2(-wind[1], -wind[0]) + (random() - 0.5) * 2.2;
    const [x, z] = [kx + Math.cos(a) * d, kz + Math.sin(a) * d];
    const r = f.scours.radius[0] + (f.scours.radius[1] - f.scours.radius[0]) * random();
    if (pyFieldClear(x, z, r) || x < t.outside.x[0] + r || Math.abs(z) > t.outside.z[1] - r) continue;
    k += 1;
    if (k % PY_FIELD_EVERY === 0) yield 'scours';
    const builder = blocks.at(x, z);
    const spokes = 22;
    const seed = random() * 100;
    const rim = Array.from({ length: spokes }, (_, i) => {
      const angle = (i / spokes) * Math.PI * 2;
      // (Longer down the wind: the scour runs with it.)
      const reach = r * (1 + 0.35 * Math.cos(angle - Math.atan2(wind[1], wind[0]))) * (1 - f.scours.ragged + 2 * f.scours.ragged * (0.6 * tkFbm(i / spokes, seed / 100, 4, 2, 41) + 0.4 * random()));
      const [px, pz] = [x + Math.cos(angle) * reach, z + Math.sin(angle) * reach];
      return [px, ground(px, pz) + 0.03, pz];
    });
    const middle = [x, ground(x, z) + 0.03, z];
    const tone = f.scours.tone.map((value) => value * (0.85 + 0.3 * random()));
    for (let i = 0; i < spokes; i += 1) {
      const [b, c] = [rim[i], rim[(i + 1) % spokes]];
      builder.tri('bare', middle, c, b, [[middle[0], middle[2]], [c[0], c[2]], [b[0], b[2]]], tone, [[0, 1, 0], [0, 1, 0], [0, 1, 0]]);
    }
    builder.at('near', () => {
      for (let i = 0; i < f.scours.tufts; i += 1) {
        const p = rim[Math.floor(random() * spokes)];
        const [px, pz] = [p[0] + (random() - 0.5) * 0.8, p[2] + (random() - 0.5) * 0.8];
        tkTuft(builder, px, ground(px, pz), pz, { size: 0.25 + 0.3 * random(), wide: 0.8 + 0.6 * random(), colour: TK_THINGS.dead.map((value) => value * (0.6 + 0.35 * random())), yaw: random() * Math.PI });
      }
    });
  }
  // The banks along the road out from the gate, each edge laid with the road on its right (tkDrift lies to the left).
  for (const side of [-1, 1]) {
    const line = [];
    for (let x = t.outside.x[0] + 4; x < t.wall.x - f.berm; x += 2.5) line.push([x, pyRoad(x) + side * f.banks.edge * pyFray(x, side < 0 ? 1 : 4)]);
    if (side > 0) line.reverse();
    for (let k = 0; k + 1 < line.length; k += 1) tkDrift(blocks.at(...line[k]), line[k], line[k + 1], { high: f.banks.high, run: f.banks.run, heightAt: ground, seed: 70 + k + side, taper: false, every: 1.25 });
    yield 'banks';
  }
}

// How many boulders (with their tails) or scours pyField makes between two yields (a boulder is 1 to 4 ms of work).
const PY_FIELD_EVERY = 3;

/** The wall's unwalked run south of the walked one, toward the river, bending east: its nodes [x, z, foot, top], its foot a little into the bank's ground. */
function pySouthRun() {
  const t = PYONGYANG_PLACE;
  const wall = pyWall();
  return [[wall.x, t.wall.z[1]], [wall.x, t.wall.z[1] + 30], [wall.x + 8, t.wall.z[1] + 60]].map(([x, z]) => [x, z, pyFar(x, z) - 0.3, pyFar(x, z) - 0.3 + wall.high]);
}

/** The stairs from the walk up to the gate's terrace, either side of it: [from, to] ([x, z]) each. */
function pyGateStairs() {
  const t = PYONGYANG_PLACE;
  const wall = pyWall();
  const x = wall.x + wall.face + wall.thick + (wall.walk - wall.thick) / 2;
  const run = (t.gate.high - wall.high) * 2;
  return [[[x, t.gate.z - t.gate.wide / 2 - run], [x, t.gate.z - t.gate.wide / 2]], [[x, t.gate.z + t.gate.wide / 2 + run], [x, t.gate.z + t.gate.wide / 2]]];
}

/** The frames of the gate's pavilion (on its terrace) and the corner's (on the walk's north end). */
function pyPavilions() {
  const t = PYONGYANG_PLACE;
  const wall = pyWall();
  const corner = t.wall.z[0] + 4.5;
  return {
    gate: tkgFrame(wall.x - t.gate.out + t.gate.deep / 2, t.gate.high, t.gate.z, -Math.PI / 2),
    corner: tkgFrame(wall.x + wall.face + wall.thick + (wall.walk - wall.thick) / 2, pyFoot(corner) + wall.high, corner, -Math.PI / 2),
  };
}

/** The solids of the place: everything a walker's body meets. */
export function pyongyangSolids() {
  const t = PYONGYANG_PLACE;
  const plan = pyongyangPlan();
  const { wall } = plan;
  const solids = [
    fieldOf(plan.outside.at, plan.outside.size, plan.outside.cells, plan.outside.heights, { bottom: -8 }),
    fieldOf(plan.inside.at, plan.inside.size, plan.inside.cells, plan.inside.heights, { bottom: -8 }),
    fieldOf(plan.south.at, plan.south.size, plan.south.cells, plan.south.heights, { bottom: -12 }),
  ];
  // (The wall's unwalked run on toward the river, as drawn: it closes the town's south end from the bank.)
  solids.push(...tkRampartSolids(pySouthRun(), wall));
  for (const run of plan.runs) solids.push(...tkRampartSolids(run, wall));
  solids.push(...tkGatehouseSolids(plan.gateFrame, t.gate));
  // (The passage's floor: the two fields of ground stop at the wall's two sides.)
  solids.push(slabOf([wall.x - t.gate.out + t.gate.deep / 2, t.gate.z], [t.gate.deep + 1, t.gate.way], 0, { bottom: -3 }));
  for (const [from, to] of pyGateStairs()) solids.push(tkWorksStairSolid(from, to, wall.high, t.gate.high, { wide: wall.walk - wall.thick }));
  // The south wall (PY_SOUTH_WALL): its runs (no walls across the walk at their ends: the walk goes on from the west
  // wall's and over the gates), its gates' blocks, Hamgumun's stairs and pavilion.
  for (const run of pySouthWallRuns()) solids.push(...tkRampartSolids(run, { ...wall, ends: false }));
  for (const g of PY_SOUTH_WALL.gates) {
    const frames = pySouthGate(g);
    solids.push(...tkGatehouseSolids(frames.block, { ...g, base: frames.base }));
    for (const [from, to] of frames.stairs) solids.push(tkWorksStairSolid(from, to, frames.base + wall.high, frames.base + g.high, { wide: wall.walk - wall.thick }));
    solids.push(...tkPavilionSolids(frames.pavilion, { storeys: g.storeys }, frames.base + g.high));
  }
  // The barricade between W and G (PY_BARRICADE): its stretches, its gate's posts, the watch stands.
  const inside = (x, z) => tkFieldAt(plan.inside, x, z);
  for (const run of PY_BARRICADE.runs) solids.push(...tkBarricadeSolids(run, { heightAt: inside }));
  const barGate = PY_BARRICADE.gate;
  solids.push(...tkBarricadeGateSolids(tkgFrame(barGate.at[0], 0, barGate.at[1], Math.PI / 2), barGate, inside(...barGate.at)));
  for (const [x, z] of PY_BARRICADE.stands) solids.push(tkWatchStandSolid(x, inside(x, z), z));
  const pavilions = pyPavilions();
  solids.push(...tkPavilionSolids(pavilions.gate, { storeys: t.pavilion }, t.gate.high));
  // The terrace's ends beside the stairs' heads (the block is wider than the walk): closed with a low wall.
  for (const side of [-1, 1]) solids.push(wallLine([wall.x + wall.face + wall.walk + 0.2, t.gate.z + (side * t.gate.wide) / 2], [wall.x - t.gate.out + t.gate.deep, t.gate.z + (side * t.gate.wide) / 2], 0.3, t.gate.high - 0.5, t.gate.high + 2.5), wallLine([wall.x - t.gate.out, t.gate.z + (side * t.gate.wide) / 2], [wall.x + wall.face + 0.1, t.gate.z + (side * t.gate.wide) / 2], 0.3, t.gate.high - 0.5, t.gate.high + 2.5));
  solids.push(...pyCitySolids(plan.city));
  for (const tree of plan.trees) if (!tree.yard) solids.push(wallOf(tree.at, [0.6, 0.6], tree.y - 1, tree.y + 4));
  for (const rock of plan.rocks) if (rock.size > 1.1) solids.push(wallOf(rock.at, [rock.size * 0.8, rock.size * 0.8], rock.y - 1, rock.y + rock.size));
  // (The foreground's ruined post and stele: PY_FORE.)
  if (plan.fore.ruin) solids.push(wallOf(plan.fore.ruin.at, PY_FORE.ruin.base.slice(0, 2), pyOutside(...plan.fore.ruin.at) - 2, pyOutside(...plan.fore.ruin.at) + PY_FORE.ruin.base[2] + 2.5, { yaw: -plan.fore.ruin.yaw }));
  if (plan.fore.stele) solids.push(wallOf(plan.fore.stele.at, [2, 2], pyOutside(...plan.fore.stele.at) - 1, pyOutside(...plan.fore.stele.at) + 3.2, { yaw: -plan.fore.stele.yaw }));
  for (const stone of plan.outcrops) if (!stone.old && stone.size > PY_FIELD.outcrops.solid) solids.push(wallOf(stone.at, [stone.size * 0.8, stone.size * 0.8], stone.y - 1, stone.y + stone.size * stone.squat));
  // The bounds: the open ground's edges (where the hills and the camp's lines begin), the town's far streets.
  const [ox0] = t.outside.x;
  const [z0, z1] = [t.outside.z[0] + 3, t.outside.z[1] - 3];
  const bound = (a, b) => wallLine(a, b, 0.6, -20, 60);
  // (South: past the river's far bank; west and east of the bank and the ice, the field's own edges.)
  const [sx0, sx1] = [t.river.field.x[0] + 3, t.river.field.x[1] - 3];
  const far = t.river.field.to - 3;
  solids.push(bound([ox0 + 3, z0], [ox0 + 3, far]), bound([ox0, z0], [wall.x, z0]), bound([sx0, far], [sx1, far]), bound([sx1, t.outside.z[1]], [sx1, far]));
  // (Between the wall's southern end and the field's east edge, the town's own south edge.)
  solids.push(bound([wall.x, t.outside.z[1]], [sx1, t.outside.z[1]]));
  // (Inside: the north wall's inner face, the walk's corner, the town's last row of houses, the south end.)
  const north = t.wall.z[0] + wall.face + wall.walk + 0.3;
  solids.push(bound([plan.head + 0.1, north], [plan.east, north]), bound([plan.head + 0.1, t.wall.z[0] - 1], [plan.head + 0.1, north]), bound([wall.x, t.wall.z[1] - 0.5], [plan.east, t.wall.z[1] - 0.5]), bound([plan.edge, z0], [plan.edge, z1]));
  return solids;
}

/** The place as a stage (levelmode/stage.js) to walk in: one section, nobody in it. */
let pyTownTerrainMade = null;
/**
 * The town fight's terrain (scenarios.js SCENARIOS.pyongyang): the place's solids (pyongyangSolids) moved by -PY_TOWN_FIGHT.at,
 * so that the fight's middle is the world's origin. Made once.
 */
export function pyongyangTownTerrain() {
  if (pyTownTerrainMade) return pyTownTerrainMade;
  const [x, z] = PY_TOWN_FIGHT.at;
  pyTownTerrainMade = createTerrain(pyongyangSolids().map((solid) => ({ ...solid, at: [solid.at[0] - x, solid.at[1] - z] })));
  return pyTownTerrainMade;
}

/** The place drawn for the town fight: moved as its terrain is (pyongyangTownTerrain). */
export const buildPyongyangTown = () => buildPyongyang(null, { shift: [-PY_TOWN_FIGHT.at[0], -PY_TOWN_FIGHT.at[1]], key: 'pyongyangtown' });
// (In steps, as render.js setPlaceSteps builds a place behind the loading screen: buildPyongyangSteps.)
buildPyongyangTown.steps = () => buildPyongyangSteps(null, { shift: [-PY_TOWN_FIGHT.at[0], -PY_TOWN_FIGHT.at[1]], key: 'pyongyangtown' });

export function pyongyangStage() {
  pyGrounded();
  const t = PYONGYANG_PLACE;
  return {
    id: 'pyongyang', title: 'The walls of Pyongyang', place: 'pyongyang',
    start: { section: 'walls', at: t.start.at, facing: t.start.facing },
    // (The section holds the walked ground, the town's square and the bank and ice to the south, and all the place's
    // solids, whatever district he is in: walking through a gate never meets a missing floor.)
    sections: [{ id: 'walls', name: 'The walls of Pyongyang', bounds: { at: [0, (t.river.field.to + 20 - 140) / 2], size: [320, t.river.field.to + 20 + 140] }, terrain: pyongyangSolids(), spawns: [] }],
    // The districts as sections of what is drawn (pyDistrictSections), the section streamer's graph: not the world's
    // sections, which would make the terrain again from the whole place's solids each time he crossed a gate or stood
    // in a gate's area (levelmode/stage.js: the active sections' union, rebuilt on every change of the active set).
    districts: pyDistrictSections(),
  };
}

/**
 * The districts (PY_DISTRICTS, E but drawn only) as sections of the place's stage (levelmode/stage.js: `bounds`, and
 * `portals` [{ to, area }] where two meet: visibility.js sectionGraph), for the section streamer (levelmode/
 * sectionstream.js). A portal's area is where its gate is, and the streamer builds the district beyond it while he is
 * within its lead of it (PY_STREAM): F-W the west wall's whole line (its gate, its walk and the ladders: from the wall
 * both are seen, and on it both are active, so it is a portal either way), W-G the barricade's avenue gate and broad-street gateway, W-M Hamgumun and the corner where the west
 * and south walls' walks meet, G-M the lane gate, F-R and M-R the river's edge (open ground, and the bound over the bank).
 * W's way to F is two portals: the gate's passage, through which the field is seen down the avenue (the stream's
 * lead), and the wall's line with the hill's upper slopes (PY_FIELD_SEEN), from which it is seen over the wall: from
 * the streets the wall hides it (the field's boulders, camps and trees: its ground is the backdrop's), so F is held
 * there only near them. F's portal to W, along the wall's line, is the same `closer` from W's side, and the stream's
 * lead from F's (`outward`: from W's side only W's own `closer` portal holds F): W's skyline draws the west gate's tower as the full drawing does (its stone, arch and passage, its
 * pavilion's roofs: townkit/skyline.js), so the field need no longer hold W wherever he stands before the wall (it
 * did, 2026-11-25, when the skyline's gate was a plain block).
 */
export function pyDistrictSections() {
  const box = (x0, x1, z0, z1) => ({ at: [(x0 + x1) / 2, (z0 + z1) / 2], size: [x1 - x0, z1 - z0] });
  const d = PY_DISTRICTS;
  const [north, far] = [PYONGYANG_PLACE.outside.z[0], PYONGYANG_PLACE.river.field.to];
  const south = PY_SOUTH_WALL.gates;
  const gate = (x, z, wide, deep) => box(x - wide / 2, x + wide / 2, z - deep / 2, z + deep / 2);
  const [gateZ, hill] = [PYONGYANG_PLACE.gate.z, PY_FIELD_SEEN.hill];
  return [
    { id: 'F', name: 'Before the west wall', bounds: box(-150, d.west, north, d.river), portals: [{ to: 'W', area: box(-6, 15, -122, 125), outward: true }, { to: 'R', area: box(-150, d.west, d.river - 4, d.river + 4) }] },
    { id: 'W', name: 'The west gate quarter', bounds: box(d.west, d.wg, north, d.south), portals: [{ to: 'F', area: box(-6, 15, gateZ - 8, gateZ + 8) }, { to: 'F', area: [box(-6, 15, -122, 125), box(d.west, d.wg, north, hill)], closer: PY_FIELD_SEEN.closer }, { to: 'G', area: [gate(d.wg, -50, 8, 9), gate(d.wg, 0, 8, 20)] }, { to: 'M', area: [gate(south[0].x, d.south, 10, 16), box(d.west, 15, d.south - 8, d.south + 2)] }] },
    { id: 'G', name: 'The governor\'s quarter', bounds: box(d.wg, d.east, north, d.south), portals: [{ to: 'M', area: gate(south[1].x, d.south, 8, 14) }] },
    { id: 'M', name: 'The middle city', bounds: box(d.west, d.east, d.south, d.river), portals: [{ to: 'R', area: box(d.west, d.east, d.river - 4, d.river + 2) }] },
    { id: 'R', name: 'The frozen river', bounds: box(-150, 150, d.river, far), portals: [] },
  ];
}

// Where the field (F) is seen from the west gate quarter over the wall, not through the gate: the wall's walk, its
// bank and ladders (the portal's area along the wall) and the hill north of `hill` (z), whose crest stands 13 m over the
// town. `closer` (m): F is wanted from within PY_STREAM.lead less this of them (20 m): on the walk, the bank or the
// hill, not from the streets a block in, where the wall and its bank stand between (the broad street 21 to 49 m in
// drawn with F held and not, the same picture, 2026-11-25); it was held from 75 m in, the whole west half of the
// quarter, 15.5 MB.
const PY_FIELD_SEEN = { hill: -85, closer: 20 };

// The roam's section streamer (levelmode/sectionstream.js SECTION_STREAM, this place's own: Dunnottar's is left as it
// is). `lead` m: a district beyond a gate is built from this near it. A district is 0.35 to 0.45 s of drawing and
// meshing and some 40 frames of sending to the graphics card, built in steps of under 14 ms at the streamer's 3 ms a
// frame: 1.6 to 2 s (measured 2026-11-25, M1 Pro); run at 5 m/s that is 8 to 10 m, so a district is taken up some 30 m
// before he reaches it. Its skyline now matches it in full from 30 to 40 m on (the full drawing's own roofs, trees and
// gate tower, townkit/skyline.js: the two compared from the ways in, 2026-11-26, pyfar/pop sheets), where at 60 it was
// cut no further because they differed at 40 to 60 m (the trees, a pavilion's roof, the west gate's tower). `keep` m
// (8 more than the lead, with `linger` s): a district behind is let go once every gate into it is this far and this
// long ago, so that a turn back at a gate frees nothing; it was 80, and a district was held 20 m beyond any distance
// it was built from. `hops` 1: each district
// is reached by a gate of the one he is in, never through a passage between (Dunnottar's second hop), and a second
// hop held the field from the middle city through the west gate quarter, behind two walls.
export const PY_STREAM = { lead: 40, keep: 48, linger: 5, hops: 1 };

// The near detail held only near him (townkit/near.js TK_NEAR's figures, over the kit's own): see TK_NEAR.
export const PY_NEAR = {};

/** The weather the place is seen in (tkSetWeather's argument): snow lying, the air dry and clear. A view's `weather.town` replaces any part of it. */
export const PYONGYANG_WEATHER = {
  snow: { wet: 0, pool: 0, rain: 0, snow: PYONGYANG_PLACE.snow, mist: [0.0012, 3, 0.2], fog: PYONGYANG_PLACE.fog },
  // (The same snow lying at other hours and under another sky, PY_HOURS: the open air's 'siegedawn', 'siegemorning',
  // 'siegelate' and 'siegeovercast'.)
  dawn: { wet: 0, pool: 0, rain: 0, snow: PYONGYANG_PLACE.snow, mist: [0.0012, 3, 0.2], fog: PYONGYANG_PLACE.fog },
  morning: { wet: 0, pool: 0, rain: 0, snow: PYONGYANG_PLACE.snow, mist: [0.0012, 3, 0.2], fog: PYONGYANG_PLACE.fog },
  late: { wet: 0, pool: 0, rain: 0, snow: PYONGYANG_PLACE.snow, mist: [0.0012, 3, 0.2], fog: PYONGYANG_PLACE.fog },
  overcast: { wet: 0, pool: 0, rain: 0, snow: PYONGYANG_PLACE.snow, mist: [0.0012, 3, 0.2], fog: PYONGYANG_PLACE.fog },
  // (The same snow under the hazier sky the gate views had before: the open air's 'siegesnowhazy'.)
  hazy: { wet: 0, pool: 0, rain: 0, snow: PYONGYANG_PLACE.snow, mist: [0.0012, 3, 0.2], fog: PYONGYANG_PLACE.fog },
  // (The last night of the occupation, under a young moon, PY_NIGHT: the open air's 'siegenight'. `lit`: the share of the place's own
  // fires and lanterns alight; `smoulder`: how much its burnt ruins still glow and smoke, townkit/stir.js; `rime`:
  // the night's hoar frost on bare ice, townkit/weather.js TK_WEATHER.rime: the river's wind-swept lanes go matte
  // and grey under it, where bare and glossy they mirrored the moon and the far bank and read as open water.)
  night: { wet: 0, pool: 0, rain: 0, snow: PYONGYANG_PLACE.snow, mist: [0.0012, 3, 0.2], fog: PYONGYANG_PLACE.fog, lit: 0, smoulder: 1, rime: 1 },
  // (The same ground without its snow: for looking at the stone and the earth.)
  bare: { wet: 0.15, pool: 0, rain: 0, snow: 0, mist: [0.001, 0, 0.5], fog: PYONGYANG_PLACE.fog },
};

// The night of the story's last chapter in the town (about 5 February 1593, the fifth of the first lunar month, the
// night before the Ming main body comes up): the town burnt and sacked the night before, its fires and lamps out.
// What the eye has is a young moon low behind broken cloud and the cloud's own faint light on the snow, which throws
// nine tenths of it back, so the ground is the brightest thing in the picture and everything else stands on it as a
// darker shape; and the smoke of the ruins, which hides whatever is more than a few house-lengths off. Laid over
// the open air's 'snow' (snow lying) as the weather 'siegenight'; each value with its reason. The moon stands where
// the open air has its sun (the place's day for this weather), so the shade in the air, the cloud's rays and the
// camera's shafts (townkit/beams.js, env/post.js: what lights Sekigahara's fog) are the moon's, with nothing new
// made for them. All by eye, against the aim: a black, frightening night; a man lost in the smoke at 12 to 15 m, a
// man in black armour hard to see at 5 m against the snow, walls and roofs dim shapes, nothing readable far off.
//   moon        where it stands (the user's call, 2026-12-03): five days old, about a quarter lit, so it follows
//               the sun down by some four hours and in the early night is low in the west-south-west, setting
//               before midnight. `bearing` degrees west of south, `elevation` degrees up: approximate, not worked
//               from an ephemeris. Low, so the roofs' shade lies long across the snow and through the smoke;
//   sun         the moon's share of a sun's light on the ground, in the open air's measure, against the sky's
//               fill: a crescent's light is weak beside even an overcast night's sky glow on snow, and the smoke
//               takes most of it on the way down (at this height and visibility about nine tenths). What is left
//               gives the snow in the open a little more tone than the shade and puts a few faint shafts in the
//               smoke; at 0.5 over a thinner smoke the moon was a bright blob and the night a grey one;
//   beam        the moon's colour over the low sun's the open air works out (which is reddened as a setting sun's
//               is): moonlight reads cold to a dark-adapted eye;
//   cover, deck thin broken cloud in slabs, short of a lid (0.7): the gaps are what let the light down in rays;
//   gloom       the cloud at its darkest: the sky must not outshine the snow under it;
//   glare       [strength, half-width in degrees, side]: the moon's glow in the smoke round its place, a pale
//               patch in the sky some 25 degrees across and no more; and `side`, the share of it the moonlit smoke
//               throws to every side (the open air's own measure, env/config.js: wood smoke is fine and throws its
//               light wide). The side share is what shows where the moon is on the smoke from any side: the air
//               over the roofs' shade and in the open streets a little paler than the air in the shade, so the
//               shade of a wall or a house stands in the smoke as a darker body with an edge, and the walls' tops
//               and the eaves are drawn against it. At 0.75 of 0.8 the whole town was a grey fog and the night
//               gone; at none (round 2) nothing of the moon was seen in play but toward the moon itself;
//   gapShafts   the moon's shafts through the gaps in the yard walls, onto the streets (pyGapOpenings: the open
//               air's `openings`, a box of lit air behind each): `gap` m, the narrowest and widest gap taken (a
//               yard's gate is 2.2 or 3.3, a lane's mouth 4.5, the market street's under 16); `least` m of a gap
//               the light must reach; `at`, the share of the gap's height the light is tried at; `eaves` m and
//               `roof` (of a house's depth) the houses' plans and heights as the light meets them, approximate;
//               `step` m between tries; `gain`, times the open air's own beam: its beam is worked for daylight in
//               dust, and through this smoke the moon's came out at a fifth of the haze before it, unseen; at 4 a
//               shaft is a pale bar of light across a lane, cold and faint, seen from 10 m, and a man who walks
//               into it shows dark against it for as long as he is in it; at 6 its sunward end was white;
//   shafts      the camera's shafts a little over the open air's own (1 is its day's): faint, where the moon is
//               in the picture;
//   visibility  m of sight through the smoke hanging in the streets (the Koschmieder range: contrast down to a
//               fiftieth, which no eye holds in the dark; a dark shape on dim snow is lost near a twentieth, at
//               about three quarters of the range). 16 m loses a man at about 12 m and leaves him a third of his
//               contrast at 5 m and a half at 3 m; it was 32 m, which lost him near 25 m;
//   hazeHeight  m the smoke thins by 1/e: it lies low in still cold air (an inversion over snow holds smoke
//               down), about the height of the house roofs' ridges, so the streets are as thick with it as
//               before (the sight at a man's height is the visibility's) while the ridges, the eaves and the
//               walls' tops stand in thinner smoke with the moon on their snow and the town's shape is read by
//               them; at 12 m none of the moon reached the ground, at 6 m the town in play was grey slabs on dark
//               ground, at 4 m a gate tower stood clear of the smoke;
//   tint        the smoke's own colour, which the haze takes: wood smoke with soot in it throws back far less than
//               snow does, so the distance closes to a dark the snow nearby stands out from, not to a grey wall;
//               cold, a little lighter than black, so the smoke itself shows faintly where the moon is on it;
//   wind, gust  nearly still (times the place's own wind): the smoke hangs and drifts, it is not blown clear;
//   fall        ash coming down through the smoke: the open air's 'ash' (env/config.js ENV.particles), grey flakes;
//   grade.ev    stops under the meter's daylight picture: the snow close by at about a tenth of full scale;
//   grade.saturation, warmth  the dark-adapted eye sees little colour and what it sees is cold (rod vision is
//               blue-shifted, the Purkinje shift). The grade is the whole frame's, the embers' too: at 0.4 their
//               red came out pink, so the saturation is held at 0.62 and the snow, near neutral, loses nothing by
//               it. The warmth is far down because the open air lights its haze by a low sun's reddened beam,
//               which drew the moonlit smoke olive at -0.07; at -0.25 it is a cold grey and the coals still red;
//   grade.contrast  a steeper curve, so the dark shapes go to black and the snow keeps its faint tone over them.
// What it costs (2026-12-04; one view of the yards south of the market street, 844 x 390, a desktop's graphics
// card, the drawing alone, ms a frame over 200 frames, twice): on the high tier 11.1 to 11.9 against the day
// snow's 10.0 to 11.3, the moon's shadow map and the shade in the air being the day's own; on the low tier 8.9
// against 9.5. The low tier draws no shade in the air and no shafts: its smoke is evenly moonlit, a little greyer.
// With the gaps' shafts and the glare's side share (2026-12-04; the stage in play at two spots, a lane with a shaft
// and the market street's gate, 844 x 390, the same card shared with other work, three runs of 200 frames): on the
// high tier 10.4 to 11.4 against 8.9 to 13.0 before, on the low tier 7.4 to 10.0 against 7.2 to 10.2: nothing the
// measure can tell apart. The shafts are 69 boxes of which the open air draws the few the smoke does not hide
// (ENV.beams.least): 3 to 5 more draws a frame. They are drawn on every tier, so the low tier, which still has no
// shade in its air, has the shafts through the gaps and its smoke paler by the glare's side share everywhere.
export const PY_NIGHT = {
  moon: { bearing: 70, elevation: 16 },
  gapShafts: { gap: [1.2, 16], least: 1, at: 0.5, eaves: 1, roof: 0.3, step: 0.25, gain: 4 },
  sun: 0.45, beam: [0.55, 0.75, 1], cover: 0.62, deck: 0.8, gloom: 1, glare: [0.6, 12, 0.4], shafts: 1.2,
  visibility: 16, hazeHeight: 4.5, tint: 0x10151e, fine: 0, wind: 0.2, gust: 0,
  fall: { kind: 'ash', share: 1, colours: [0x5a5855, 0x3c3a38] },
  grade: { contrast: 1.5, saturation: 0.62, warmth: -0.25, ev: -3.3 },
};
// (The weather's own values: all of PY_NIGHT but where the moon stands, which is the place's day for it.)
const { moon: pyNightMoon, gapShafts: pyNightGaps, ...pyNightWeather } = PY_NIGHT;
const pyMoon = ({ bearing, elevation }) => ({ azimuth: Math.PI / 2 + ((bearing - PY_DAY.turn) * Math.PI) / 180, elevation });
// (The unit way to it, as the open air has its sun's: env/air.js envSunWay.)
const pyMoonWay = (moon) => {
  const { azimuth, elevation } = pyMoon(moon);
  const up = (elevation * Math.PI) / 180;
  return [Math.cos(azimuth) * Math.cos(up), Math.sin(up), Math.sin(azimuth) * Math.cos(up)];
};

/**
 * Where the moon comes through the town's yard walls onto its streets (the open air's `openings`, env/config.js: a
 * slanted box of lit air behind each, env/particles.js envBuildBeams): every gap in a line of the town's yard walls
 * (a yard's gate, a lane's mouth between two blocks) that the light reaches, `way` the unit way to it. The light
 * over a wall's top is everywhere above the streets; what comes through a gap under it is a shaft with shade
 * either side, as high as the wall and as wide as the gap, lying down the light's way across the lane. A gap the
 * light does not reach is left out: sight lines toward the light from points across it, at `at` of its height,
 * are tried against the houses and halls (their plans to `eaves` m out, as high as their walls and `roof` of
 * their depth), the yard walls and the ramparts; the widest stretch of it that is clear, if `least` m or more,
 * is the opening. `gap` m: the narrowest and the widest gap taken (under it the joint between two yards, over
 * it open ground and no shaft). PY_NIGHT.shafts' figures.
 */
export function pyGapOpenings(plan, way, { gap, least, at, eaves, roof, step, gain }) {
  const city = plan.city;
  const flat = Math.hypot(way[0], way[2]);
  const [ux, uz, rise] = [way[0] / flat, way[2] / flat, way[1] / flat];
  // What stands in the light's way: plans with a top, and lines with a top.
  const blocks = [...city.houses, ...city.halls].map((h) => {
    const turned = Math.abs(Math.sin(h.yaw ?? 0)) > 0.5;
    const high = (h.heights ? h.heights.reduce((sum, v) => sum + v, 0) : h.high + (h.terrace ?? 0)) + h.depth * roof;
    return { x: h.at[0], z: h.at[1], hx: (turned ? h.depth : h.width) / 2 + eaves, hz: (turned ? h.width : h.depth) / 2 + eaves, top: (h.base ?? 0) + high };
  });
  const lines = city.walls.map((w) => ({ a: w.run[0], b: w.run[1], top: w.base + w.high }));
  for (const run of [...plan.runs, ...pySouthWallRuns()]) for (let k = 0; k + 1 < run.length; k += 1) lines.push({ a: run[k], b: run[k + 1], top: Math.max(run[k][3], run[k + 1][3]) + plan.wall.parapet });
  const lit = (x, y, z) => {
    for (const line of lines) {
      // (Where the sight line crosses the wall's line, and how high it is there.)
      const [ex, ez] = [line.b[0] - line.a[0], line.b[1] - line.a[1]];
      const cross = ux * ez - uz * ex;
      if (Math.abs(cross) < 1e-9) continue;
      const along = ((line.a[0] - x) * ez - (line.a[1] - z) * ex) / cross;
      const on = ((line.a[0] - x) * uz - (line.a[1] - z) * ux) / cross;
      if (along > 0.05 && on >= 0 && on <= 1 && y + rise * along < line.top) return false;
    }
    for (const block of blocks) {
      // (Only what could reach up to the line at all.)
      const reach = (block.top - y) / rise;
      if (reach <= 0 || Math.hypot(block.x - x, block.z - z) > reach + block.hx + block.hz) continue;
      for (let along = step; along < reach; along += step) if (Math.abs(x + ux * along - block.x) < block.hx && Math.abs(z + uz * along - block.z) < block.hz) return false;
    }
    return true;
  };
  // The walls by the line each stands on, and the gaps between one and the next along it.
  const rows = new Map();
  for (const wall of city.walls) {
    const [a, b] = wall.run;
    const alongX = Math.abs(a[1] - b[1]) < 0.01;
    if (!alongX && Math.abs(a[0] - b[0]) >= 0.01) continue;
    const key = `${alongX ? 'z' : 'x'}${(alongX ? a[1] : a[0]).toFixed(1)}`;
    const span = alongX ? [a[0], b[0]] : [a[1], b[1]];
    if (!rows.has(key)) rows.set(key, { alongX, on: alongX ? a[1] : a[0], walls: [] });
    rows.get(key).walls.push({ from: Math.min(...span), to: Math.max(...span), base: wall.base, high: wall.high });
  }
  const openings = [];
  for (const row of rows.values()) {
    row.walls.sort((p, q) => p.from - q.from);
    for (let k = 0; k + 1 < row.walls.length; k += 1) {
      const [left, right] = [row.walls[k], row.walls[k + 1]];
      const wide = right.from - left.to;
      if (wide < gap[0] || wide > gap[1]) continue;
      const base = Math.max(left.base, right.base);
      const high = Math.min(left.base + left.high, right.base + right.high) - base;
      // The widest clear stretch of the gap.
      let best = null;
      let from = null;
      for (let s = left.to; s <= right.from + 1e-6; s += step) {
        const open = lit(row.alongX ? s : row.on, base + high * at, row.alongX ? row.on : s);
        if (open && from === null) from = s;
        if ((!open || s + step > right.from + 1e-6) && from !== null) {
          const to = open ? s : s - step;
          if (!best || to - from > best[1] - best[0]) best = [from, to];
          from = null;
        }
      }
      if (!best || best[1] - best[0] < least) continue;
      // (The light passes the way of a x b, env/particles.js: the edge along the wall is laid from the end that makes it so.)
      const through = row.alongX ? -uz : -ux;
      const forward = row.alongX ? through > 0 : through < 0;
      const [start, run] = forward ? [best[0], best[1] - best[0]] : [best[1], best[0] - best[1]];
      openings.push({ at: row.alongX ? [start, base, row.on] : [row.on, base, start], a: row.alongX ? [run, 0, 0] : [0, 0, run], b: [0, high, 0], floor: base, dust: 0, gain });
    }
  }
  return openings;
}

// What still burns in the town that night (townkit/stir.js `smoulder`, `pall`; drawn only under a weather with
// `smoulder`, PYONGYANG_WEATHER.night). Places on the town's plan (places/pyongyang-city.js PY_CITY), [x, z]:
//   ruins  heaps of coals where houses and stalls were fired the night before, each `scale` of the kit's sizes,
//          put in the yards and at the street's sides where the town's own drawing leaves open ground (nothing is
//          modelled for them: by night the heap is its glow). Few: one seen from most streets, never two close,
//          so each is a landmark in the dark and the streets between them stay black. `burning`: two still in
//          flames, their light on the smoke a bearing from far off;
//   palls  the streets the smoke lies in, each a line [from, to]: the market street, the lanes that cross it and
//          the streets either side of it.
export const PY_NIGHT_FIRES = {
  ruins: [
    { at: [67.5, 14], scale: 0.9 }, { at: [42.5, 16], scale: 1.1 }, { at: [99.5, 16], scale: 1 }, { at: [80, 49], scale: 1 }, { at: [47, 48], scale: 0.9 },
    { at: [134, 51], scale: 1.6, burning: true }, { at: [22, 72], scale: 1.4, burning: true },
  ],
  palls: [[[61, -44], [61, 33]], [[20, 0], [130, 0]], [[20, 33], [130, 33]], [[32, -45], [32, 65]], [[90, -5], [90, 65]], [[20, 67], [130, 67]]],
};

// The sun of the day: 8 February at Pyongyang, worked from the date and the place, not looked up: the town lies at
// about 39.0 N (approximate); day 39 of the year gives the sun's declination by the usual cosine,
// -23.44 x cos(360 / 365 x (39 + 10)) = -15.6 degrees; at an hour angle H, sin(height) = sin 39.0 sin -15.6 +
// cos 39.0 cos -15.6 cos H, and the bearing west of south A has tan A = sin H / (cos H sin lat - tan dec cos lat)
// (at three by the sun, H = 45 degrees: 21.1 high, 46.9 west of south; at noon 35.4, due south). The hour is half
// past eight in the morning: a low winter sun of 16.6 degrees, 52.9 east of south, standing over the town before the
// men who come at the wall (the wall's outer face looks west, so they look east and a little south into it): the
// face the ladders climb and the gate's front are in their own shade, the wall's shadow lies out over the field, and
// the sun comes through the gatehouse, over the parapet and between the roofs behind as light in the snowy air
// (the user's call, 2026-11-21; the assault itself began in the morning). It was half past three, the mirror of
// this hour in the south-west, which lit the face square-on and put the sun at the attackers' backs.
// `turn`: how far the place's +x lies south of east (degrees). The set is not square to the compass: its wall runs
// 25 degrees off north-south, the outer face looking west-north-west, so the avenue from the gate runs east-south-east
// and the half-past-eight sun stands 12 degrees to the right of it: almost straight behind the gatehouse for the men
// before the wall, and behind the roofs at the avenue's end for the men who have come in through the gate (the
// user's call, 2026-11-21: the sun almost right behind the building from the fighters' side. With the set square to
// the compass it stood 37 degrees off to the right, over the houses beside the avenue; which way the stretch of wall
// by this gate faced is not known to me).
// `azimuth` is the open air's measure (rad: 0 toward +x, a quarter turn toward +z).
const PY_DAY = { latitude: 39.0, declination: -15.6, hour: 8.5, turn: 25 };
function pySunAt({ latitude, declination, hour, turn = 0 }) {
  const [lat, dec, h] = [latitude, declination, 15 * (hour - 12)].map((degrees) => (degrees * Math.PI) / 180);
  const elevation = Math.asin(Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.cos(h));
  const bearing = Math.atan2(Math.sin(h), Math.cos(h) * Math.sin(lat) - Math.tan(dec) * Math.cos(lat));
  return { azimuth: Math.PI / 2 + bearing - (turn * Math.PI) / 180, elevation: (elevation * 180) / Math.PI };
}
const PY_SUN = pySunAt(PY_DAY);
// The same day at other hours, by the same rule (the open air's `days`): eight in the morning, the sun 11.8 degrees
// up in the south-east (58.5 east of south), the wall's outer face and the gate's front in their own shade and the
// wall's shadow thrown out over the field; half past ten, 31.5 up, 25.6 east of south, the front still in shade
// but the field and the town lit from high; a quarter past four, 9.3 up, 61.1 west of south, the face lit almost
// square-on by a low, yellowing sun an hour before it sets (sunset by the same rule at about five past five).
const PY_HOURS = { dawn: 8, morning: 10.5, late: 16.25 };

/** The place's light (render.js PLACE_LIGHT's entry): the low winter sun of PY_SUN in a pale clear sky. */
// What the bare ground under the snow throws back, for the open air's light from below (its `ground.albedo`):
// frozen trodden earth and dry winter grass, about a third (approximate), against a meadow's fifth.
const PY_GROUND_ALBEDO = 0.32;
const PY_LIGHT = { haze: 0xd3dbe2, sun: tkSunWay(PY_SUN.azimuth, PY_SUN.elevation) };
export const PYONGYANG_LIGHT = {
  background: PY_LIGHT.haze, fog: PYONGYANG_PLACE.fog, far: 2400, key: 0xfff0dc, keyIntensity: 0.1, rim: 0xcfe0ff, sun: 1.0, hemi: 0.62,
  sky: { zenith: [0.5, 0.62, 0.8], haze: [0.84, 0.87, 0.9], sunColour: [1, 0.93, 0.82], ground: [0.62, 0.64, 0.68] },
};

// The sky's fill in the shade at the hours the snow is seen against the light (the open air's `meter.sky`, the share
// of the sky's light that reaches what stands in the field, for 'siegedawn' and 'siegesnow'). The open air lights a
// shaded face with the whole dome; here the low sun stands in a glare of haze on one side and the rest of the sky is
// the cold clear blue of a winter morning, and a face in shade among the knolls, the wall and the near hills has a
// share of its sky shut off by them: 0.55 by eye against the reference frames, whose shade is a deep blue-grey beside
// the lit snow (a face standing on a level field sees half the dome, and of that half the low ground and the near
// hills and walls hide some; 0.7 left the views with the sun behind flat: on the gate seen so, the darkest
// twentieth of the frame went from 23 to 17 of 255, the middle 137 to 130). (The camera's meter, which is told the
// same share, opens a little for it; each weather's `ev` takes that back so the lit snow keeps its place on the curve.)
const PY_SHADE = { sky: 0.7 };

// Two of the kit's shared figures that were set against the canal town and do not fit this place (tkKeep's `look`):
//   street  the light a shut-in place (the gate's passage, under the pavilion's and the houses' eaves) has from
//           the lit walls and ground round it, as a multiple of the open air's ground light (TK_WEATHER.shade.street,
//           1.6, set for the canal town's pale plaster and wet flags, and raised over their own sum of about 0.9
//           so a lane kept its timber against the flat curve there). Here the walls round the passage are the
//           weathered granite (PY_WEATHERED: about two thirds of the kit's pale stone) and the grade lets the shade
//           go dark as a winter photograph against the light does: the sum itself scaled by the stone, 0.9 x 0.67,
//           0.6;
//   caught  the share of the windward face's joints the wind plasters with snow (TK_WEATHER.snow.caught, 0.55):
//           the wall's dressed granite is laid close with its joints flush, where the canal town's brick has
//           raked joints and ledges; a third of the kit's share, 0.2, flecks the joints near the foot and under
//           the parapet instead of ruling the whole face in white;
//   most    how much of the sky's light the lie's map may take away (TK_WEATHER.shade.most, 0.85: the 0.15 it
//           leaves stands for light that comes in sideways under an arcade a few metres deep). The gate's passage
//           is 10.5 m deep and the lie's own walk already sees its two mouths, so that floor of 0.15 lit the vault's
//           middle as if it stood at the mouth; 0.95 leaves a twentieth. With `street` it takes the passage's
//           vault from mid-grey to the dark the references show (the sunlit mouth unchanged).
// All by eye against the reference frames.
const PY_LOOK = { street: 0.6, caught: 0.2, most: 0.95 };

// The dawn mist's colour, away from the sun (the open air's `tint`, which colours the low sky its own colour). The
// sky table lights its haze by single scattering, so at an 11.8 degree sun the low sky all round takes the
// reddened beam's colour and the valley mist read beige. A mist of droplets and ice is thick enough that most of
// its light has been scattered many times, by the blue sky above it and the snow under it as much as by the sun:
// it is near white, a little cool, and only the forward peak round the sun itself (the weather's `glare`, the
// sun's own colour) is warm. By eye against the reference frames (white mist, a warm glow close round the sun).
const PY_MIST = '#e6ecf2';

// The far country, drawn only: how far it is drawn (m, to the sky's edge in the haze), and how far it is sunk under
// the walked ground where the two overlap.
const PY_FAR = { reach: 1500, sink: 4 };

// The far country's woods, drawn only. That country's hills carry pine (red pine above all, approximate) on their
// slopes and crests while the valley floors are fields: woods stand where a slow noise passes `cover` (0..1; patches
// `patch` m across), helped by height (`rise`: added per 100 m over the plain). A wood is not a plantation:
//   edge     its trees thin out over this much of the noise below `cover` and reach their full number three times
//            as far above it, so a wood frays into single trees instead of ending at a line;
//   clump    inside it they stand in clumps with glades between (a finer noise, `clump` m across, takes up to
//            `glade` of them away);
//   high     m tall, an edge tree as little as `small` of that and one in `oldOne` an old tree `old` times it;
//   skirts   a crown is so many cones one over the other (near, far), each pushed up to `lean` of its radius aside
//            and of five to seven sides, so no two crowns share an outline;
//   spread   a crown's radius over its height, `wide` either way of it by the tree;
//   colour   under the rock sheet's own grain, a pine wood seen across a valley in winter, nearly black against
//            the snow; each tree `shade` either way of it, and its upper skirts paler by up to `laden` toward the
//            snow lying on them (`snow`);
//   kinds    not one kind of tree: of every tree `pine` are red pines (a bare stem for `stem` of the height under
//            rounded crowns `flat` times a fir's width, `crowns` of them near, holding `lying` of a fir's snow, bark `bark`), `bare` are leafless
//            broadleaves (oak, chestnut: a grey-brown egg of twigs, `twigs`), and `bareEdge` more of those where
//            the wood thins, since the open edge and the valley floor are where they stand; the rest are firs,
//            the cones above. A hillside of one cone repeated read as a pattern, not as a wood.
// Out to `near.to` m from the middle every tree is its own crown on a shaken grid of `every` m; beyond, to the far
// country's edge, one cone stands for a clump on a grid of `far.every` m. All by eye, against photographs of pine
// hills in snow. The low tier draws the near trees on a grid half again as wide and the clumps on one twice as wide.
const PY_WOODS = {
  cover: 0.5, patch: 200, rise: 0.22, edge: 0.035, clump: 46, glade: 0.75,
  near: { every: 9, to: 460, high: [6, 14], skirts: 3 }, far: { every: 26, high: [12, 21], skirts: 2 },
  small: 0.55, oldOne: 0.07, old: 1.4, lean: 0.22, spread: 0.23, wide: 0.3,
  colour: [0.2, 0.27, 0.19], shade: 0.3, laden: 0.55, snow: [0.6, 0.65, 0.72],
  kinds: { pine: 0.38, bare: 0.14, bareEdge: 0.3, stem: 0.4, flat: 1.3, crowns: 2, lying: 0.45, bark: [0.3, 0.21, 0.16], twigs: [0.4, 0.37, 0.35] },
  // The woods are drawn in tiles `tile` m square, each its own mesh, so that what is behind the camera or outside the
  // frame is not drawn at all (three's culling by each mesh's bounds); as one mesh round the whole place every tree
  // of the 3 km square was drawn in every view. Drawn the same: only what cannot be seen is left out.
  tile: 300,
};

/** The river south of the ground (0..1: 1 on its ice), a few hundred metres wide, running east-west. */
const pyRiver = (z) => { const [a, b, c, d] = PYONGYANG_PLACE.river.z; return pySmooth(a, b, z) * (1 - pySmooth(c, d, z)); };

/** How far (m) a point lies outside the walked ground's fields (the town's square and the bank and ice to the south): 0 on them. */
function pyOffWalked(x, z) {
  const t = PYONGYANG_PLACE;
  const square = Math.max(Math.abs(x) - 148, Math.abs(z) - 129, 0);
  const [sx0, sx1] = t.river.field.x;
  const south = Math.max(sx0 + 1 - x, x - (sx1 - 1), t.outside.z[1] - 1 - z, z - (t.river.field.to - 1), 0);
  return Math.min(square, south);
}

/** The far country's height (m) at (x, z) beyond the walked ground: hills rising with distance, higher to the north, and the river's level of ice. */
function pyFar(x, z) {
  const t = PYONGYANG_PLACE;
  const out = Math.max(Math.abs(x) - 150, Math.abs(z) - 130, 0);
  // (Ridges about 500 m apart; the noise repeats every 8 km.)
  const ridge = tkFbm((x + 4000) / 8000, (z + 4000) / 8000, 16, 3, 9);
  // (Low rounded hills, as that country's are: a rise of about one in eight on the mean, half as much again to the north.)
  // (Lower to the east, where the town runs on toward the river.)
  const hills = out * (0.03 + 0.4 * ridge * ridge) * (0.5 + pySmooth(60, -400, z)) * (0.3 + 0.7 * pySmooth(160, -150, x));
  const river = pyRiver(z);
  const zc = Math.max(t.outside.z[0], Math.min(t.outside.z[1], z));
  const near = x <= 1 ? pyOutside(Math.max(t.outside.x[0], x), zc) : pyFoot(zc);
  return (near + hills) * (1 - river) + t.river.ice * river;
}

/** The name board's face: the gate's name painted on a dark board (a canvas: no picture is loaded). */
function pyNameBoard(name) {
  const canvas = document.createElement('canvas');
  canvas.width = 384;
  canvas.height = 128;
  const context = canvas.getContext('2d');
  context.fillStyle = '#141211';
  context.fillRect(0, 0, 384, 128);
  context.fillStyle = '#d9c27a';
  context.font = '600 92px "Songti SC", "Noto Serif CJK SC", "Source Han Serif SC", serif';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  // (Read right to left, as a gate's board is.)
  [...name].reverse().forEach((mark, index) => context.fillText(mark, 70 + index * 122, 68));
  const texture = new THREE.CanvasTexture(canvas);
  texture.encoding = THREE.sRGBEncoding;
  const board = new THREE.Mesh(new THREE.PlaneGeometry(2.28, 0.58), new THREE.MeshStandardMaterial({ map: texture, roughness: 0.8 }));
  board.name = 'gate-name';
  return board;
}

// The road's ribbon: how far above the ground it is laid (m: enough not to flicker against it at the distances it is seen
// from, too little to show as a step) and its strips' length along the road (half the ground's own cell, so it bends with it).
const PY_ROAD = { proud: 0.04, step: 2.5 };

// The place's lie (townkit/lay.js): the ground it maps (the walked ground: the field, the wall, the town), a texel's
// side (m: coarser than a town's lanes need, the ground being four times a town's; null on the low tier, which takes
// the kit's own), and the wind of the day for what it lays: out of the north-west, as that country's winter wind is
// (toward [x, z]), so the wall's outer face is the windward one and the snow piles at its foot.
const PY_LAY = { box: { x: [-150, 147], z: [-130, 130] }, texel: 0.2, wind: [0.8, 0.6] };

// The columns' ways over the field. Men crossing open snow under fire do not walk a ruled line: each file follows
// the one before it round the knolls and drifts, the ways draw together and part, and they spread only where the
// columns massed before the wall. So each way is a line from the camps' side (x = `from`) to its ladder, pushed
// sideways by a slow seeded sway (`sway`: [length m, reach m] waves, their phases by the way's number) that dies
// away over the last `gather` m before the wall, where a ladder's foot is the one place every man must come to.
// Narrow and faint far out (`far`: half-width m, strength), wide and beaten near the wall (`near`, from `mass` m
// out), and now and then a way leaves one column for the next (`cross`: [x from, x to] of each such path, between
// neighbouring ways). By eye, against photographs of paths trodden over snowfields; none of it from a record.
const PY_COLUMNS = { from: -135, step: 6, sway: [[84, 5.5], [37, 2.2], [15, 0.7]], gather: 26, mass: 34, far: { half: 1.3, strength: 0.7 }, near: { half: 2.6, strength: 0.85 }, cross: [[-112, -84], [-66, -44]] };

/** How far aside (m, along z) the k-th column's way runs at x. */
function pyColumnAside(x, to, k) {
  const c = PY_COLUMNS;
  let aside = 0;
  for (const [i, [length, reach]] of c.sway.entries()) aside += reach * Math.sin((x / length) * 2 * Math.PI + 2.4 * k + 1.7 * i * (k + 1));
  return aside * pySmooth(0, c.gather, to - x);
}

/** The k-th column's way to its ladder at (to, z): lay.js ways, the far run and the massed one. */
function pyColumnWay(to, z, k) {
  const c = PY_COLUMNS;
  const at = (x) => [x, z * (1 + (0.3 * (to - x)) / (to - c.from)) + pyColumnAside(x, to, k)];
  const [far, near] = [[], []];
  for (let x = c.from; x < to - c.mass; x += c.step) far.push(at(x));
  far.push(at(to - c.mass));
  for (let x = to - c.mass; x < to; x += c.step) near.push(at(x));
  near.push([to, z]);
  return [{ line: far, kind: 'foot', ...c.far }, { line: near, kind: 'foot', ...c.near }];
}

/**
 * Where feet and wheels went (lay.js `ways`): the road out from the gate and through it (carts), the street in the
 * town, the columns' way over the field to the ladders (a wide trampled front), along the wall's foot, and the walk.
 */
function pyWays(plan) {
  const t = PYONGYANG_PLACE;
  const { wall } = plan;
  const road = [];
  for (let x = t.outside.x[0] + 2; x < wall.x - t.gate.out; x += 5) road.push([x, pyRoad(x)]);
  road.push([wall.x - t.gate.out, t.gate.z]);
  const walk = wall.x + wall.face + wall.thick + (wall.walk - wall.thick) / 2;
  return [
    { line: road, half: 1.9, kind: 'cart', strength: 1 },
    // (The town's streets and lanes: pyCityPlan.)
    ...plan.city.ways,
    // (The columns: three files' breadth each to the three ladders, and the ground before the wall where they massed.)
    ...t.wall.ladders.flatMap((z, k) => pyColumnWay(wall.x - 0.5, z, k)),
    // (And the paths between them, each from one column's way over to the next.)
    ...PY_COLUMNS.cross.map(([x0, x1], k) => {
      const [a, b] = [pyColumnWay(wall.x - 0.5, t.wall.ladders[k % t.wall.ladders.length], k % t.wall.ladders.length)[0].line, pyColumnWay(wall.x - 0.5, t.wall.ladders[(k + 1) % t.wall.ladders.length], (k + 1) % t.wall.ladders.length)[0].line];
      const nearest = (line, x) => line.reduce((best, point) => (Math.abs(point[0] - x) < Math.abs(best[0] - x) ? point : best));
      const [from, to] = [nearest(a, x0), nearest(b, x1)];
      return { line: [from, [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2 + 1.2 * (k % 2 ? 1 : -1)], to], kind: 'foot', half: 0.9, strength: 0.6 };
    }),
    { line: [[wall.x - 2.2, -t.strip[0]], [wall.x - 2.2, t.strip[0]]], half: 2.4, kind: 'foot', strength: 1 },
    { line: [[walk, t.wall.z[0] + 6], [walk, t.wall.z[1]]], half: 0.9, kind: 'foot', strength: 0.7 },
  ];
}

// The siege's litter and the garrison's gear, laid by rule (seeded) along the wall and over the columns' ground.
// None of it is from a record of the day: what an assaulted wall and a winter camp have about them, typical.
//   clear      |z| inside which nothing is laid: the battle's own ground and works (its strip is |z| <= 10).
//   banners    the garrison's standing banners on the walk's inner edge: one about every `every` m of wall, a
//              `share` of the places taken, `high` m of pole. (The town was held by a Japanese army, whose tall
//              laced banners are the nobori; white fields with dark bands: typical, no house's own device.)
//   braziers   watch fires on the walk, one about every `every` m; `shot`: heaps of stones for throwing down.
//   ladders, mantlets, arrows   how many broken ladders lie or lean at the wall's foot, how many siege shields
//              stand or lie on the field within bowshot of it, how many clusters of spent arrows.
//   camps      the attackers' fires behind the columns' ground: [x, z] each, with `fires` fires, `flags` flags
//              (red and yellow squares and pennons: the usual run of Ming field flags, approximate), carts and
//              stacks of timber for ladders.
//   hearths    the share of the town's houses with a fire lit (smoke from a clay stack at the house's end).
//   icicles    the share of each near house's eaves that carry them; the pavilion's eaves have them too.
//   drift      the snow the north-west wind has piled against the windward feet: the wall's outer face (its
//              head `high` m up the face, lying out `run` m) and the houses' windward walls (less: they stand in
//              the wall's lee). Drifted snow against a 4.5 m wall in open country stands from a few decimetres
//              to a metre: by eye inside that.
//   grows      how well dead grass stands through the snow on the open ground and in the town's yards, and
//              `thick`: how much thicker than a paved town's weeds (things.js TK_SCATTER) a winter field's stand.
const PY_SIEGE = {
  clear: 13,
  banners: { every: 17, share: 0.75, high: 3.8 }, braziers: { every: 34 }, shot: { every: 13, share: 0.6 },
  ladders: 6, mantlets: 11, arrows: 28,
  camps: [{ at: [-122, 31], fires: 3, flags: 5 }, { at: [-116, -27], fires: 2, flags: 4 }],
  hearths: 0.34, icicles: 0.6,
  drift: { wall: { high: [0.3, 0.95], run: 2.8 }, house: { high: [0.08, 0.34], run: 1.1 } },
  grows: { field: 0.5, town: 0.7, thick: 3 },
  //   fronts     what stands along a near house's front, each a share of the houses (one die each): `jars`, the
  //              brown-black glazed storage jars (onggi) of a Korean house, kept outside in rows of `jarCount`, as
  //              a yard's jar terrace keeps them, lidded (`jarHigh` m); `wood`, a stack of firewood for the winter
  //              against the wall; `tubs`, a tub, a basket or both; `spears`, the garrison's spare spears and poles
  //              leaned on the wall (the town was held as a fortress). `onggi`: the glaze's colour (approximate).
  //   dropped    poles and spears dropped on the field before the wall by the columns, in bundles of 1 to 3
  //              (how many), and baskets and tubs left in the camps.
  //   lights     the gate's lights at the hour of the assault (before dawn into the morning: a garrison keeps its
  //              gate lit through the night): `lantern`, a pale paper lantern each side of the pavilion's middle bay
  //              (`aside` m from its middle, its globe `high` m over the terrace, `out` m outside the column line
  //              under the eave, `size` m in radius); `torch`, a pitch torch in an iron bracket on the gate's face
  //              each side of the arch (`aside` m beyond the passage's side, `high` m up, `out` m off the face,
  //              its flame `flame` of a brazier's). Typical, not from a record of the gate.
  lights: { lantern: { aside: 2.4, high: 2.05, out: 0.55, size: 0.32 }, torch: { aside: 1.1, high: 2.9, out: 0.45, flame: 0.75 } },
  fronts: { jars: 0.32, jarCount: [2, 6], jarHigh: [0.48, 0.95], onggi: [0.24, 0.15, 0.1], wood: 0.26, tubs: 0.22, spears: 0.12 },
  dropped: { poles: 14, campThings: 4 },
};

/**
 * Dress the place (after its lie is baked: the drifts and the scatter are laid by it): the garrison's banners,
 * fires and stones on the wall, the siege's litter before it, the camps, the town's hearths and icicles, the
 * drifts, and what stands through the snow. `stir`: the kit's moving things (townkit/stir.js). In steps (a generator: a
 * yield every PY_DRESS_EVERY houses), for a district dressed while the town is walked; returns what it scattered.
 */
// How many houses (or trees) pyDress dresses between two yields: a house's hearth, icicles and drifts are 1 to 3 ms
// of work (M1 Pro, 2026-11-25), so two keep a step near the streamer's 3 ms a frame (levelmode/sectionstream.js),
// where six were 14 ms. PY_SCATTER_ROWS: the scatter's rows of points between two (a row across the town is some 500
// points, 0.2 ms where little grows and up to 1 ms in a district held, where its tufts and stones are laid).
const PY_DRESS_EVERY = 2;
const PY_SCATTER_ROWS = 4;

function* pyDress(blocks, stir, plan, lay, eave, tier) {
  const t = PYONGYANG_PLACE;
  const s = PY_SIEGE;
  const { wall, head } = plan;
  const random = tkRandom(15930208);
  const outside = (x, z) => tkFieldAt(plan.outside, Math.max(t.outside.x[0], Math.min(wall.x, x)), Math.max(t.outside.z[0], Math.min(t.outside.z[1], z)));
  const gated = (z, room = 2) => Math.abs(z - t.gate.z) < t.gate.wide / 2 + room;
  const walkTop = (z) => pyFoot(z) + wall.high;
  const inner = head - 0.3;
  const behind = wall.x + wall.face + wall.thick + 0.55;

  // On the wall: banners, watch fires, heaps of shot. (Each on its own grid along the wall, a little off it.)
  const along = (every, work) => {
    for (let z = t.wall.z[0] + 9; z < t.wall.z[1] - 2; z += every) {
      const at = z + (random() - 0.5) * every * 0.5;
      if (!gated(at) && Math.abs(at) > s.clear) work(at);
    }
  };
  along(s.banners.every, (z) => {
    if (random() > s.banners.share) return;
    const dark = [0.1, 0.1, 0.12];
    const bands = random() < 0.5 ? [[0.08, 0.2, dark], [0.26, 0.38, dark]] : [[0.1, 0.34, dark]];
    stir.nobori(blocks.at(inner, z), inner, z, walkTop(z), walkTop(z) + s.banners.high * (0.9 + 0.2 * random()), { yaw: Math.PI / 2, long: 2.7, wide: 0.62, bands });
  });
  along(s.braziers.every, (z) => stir.fire(...tkBrazier(blocks.at(inner, z), inner - 0.35, walkTop(z), z)));
  along(s.shot.every, (z) => {
    if (random() < s.shot.share) tkStack(blocks.at(behind, z), tkgFrame(behind, walkTop(z), z, Math.PI / 2), { kind: 'shot', long: 1.1 + random(), high: 0.4, deep: 0.6, seed: Math.round(z) });
  });
  // The gate's terrace: a banner at each outer corner, a fire by each stair's head.
  for (const side of [-1, 1]) {
    const z = t.gate.z + side * (t.gate.wide / 2 - 0.9);
    const x = wall.x - t.gate.out + 0.7;
    stir.nobori(blocks.at(x, z), x, z, t.gate.high, t.gate.high + 4.6, { yaw: Math.PI / 2, long: 3.4, wide: 0.75, bands: [[0.1, 0.3, [0.1, 0.1, 0.12]]] });
    stir.fire(...tkBrazier(blocks.at(x, z), wall.x - t.gate.out + t.gate.deep - 0.9, t.gate.high, z));
  }
  // The gate's lights (PY_SIEGE.lights): paper lanterns under the pavilion's front eave, torches either side of the
  // passage's outer mouth.
  const pavilionAt = pyPavilions().gate;
  const front = t.pavilion[0].depth / 2 + s.lights.lantern.out;
  for (const side of [-1, 1]) {
    stir.lantern(...pavilionAt(side * s.lights.lantern.aside, s.lights.lantern.high, front), { size: s.lights.lantern.size, colour: TK_GLOW.paper.pale, lit: 'pale' });
    const [x, z] = [wall.x - t.gate.out - 0.02, t.gate.z + side * (t.gate.way / 2 + s.lights.torch.aside)];
    const [tx, ty] = [x - s.lights.torch.out, s.lights.torch.high];
    const builder = blocks.at(x, z);
    builder.tube('timber', [[x, ty - 0.35, z], [tx + 0.08, ty - 0.12, z]], 0.018, 0.018, { sides: 4, colour: TK_THINGS.iron });
    builder.tube('timber', [[tx + 0.12, ty - 0.55, z], [tx, ty, z]], 0.03, 0.035, { sides: 5, colour: [0.2, 0.15, 0.1] });
    stir.fire(tx, ty, z, s.lights.torch.flame);
  }
  // Snow blowing off the wall's top (its parapet's crest, in lengths) and off the gate pavilion's ridge.
  const crest = wall.x + wall.face + wall.thick / 2;
  for (const run of plan.runs) {
    for (let k = 0; k + 4 < run.length; k += 4) stir.spindrift([crest, run[k][3] + wall.parapet, run[k][1]], [crest, run[k + 4][3] + wall.parapet, run[k + 4][1]]);
  }
  const pavilion = pyPavilions().gate;
  stir.spindrift(pavilion(-t.pavilion[1].width / 2, eave + 1.9, 0), pavilion(t.pavilion[1].width / 2, eave + 1.9, 0));

  // Before the wall: broken ladders at its foot, shields on the field, spent arrows; all off the battle's strip.
  const off = () => (random() < 0.5 ? -1 : 1) * (s.clear + random() * 46);
  for (let k = 0; k < s.ladders; k += 1) {
    const z = off();
    if (gated(z, 4)) continue;
    const x = wall.x - 1.2 - 2.2 * random();
    const builder = blocks.at(x, z);
    if (k % 2) tkLadder(builder, [x, outside(x, z), z], [wall.x - 0.04, outside(wall.x, z) + 2.4 + 1.6 * random(), z + (random() - 0.5) * 1.2], { wide: 0.55 });
    else {
      const turn = random() * Math.PI;
      const far = [x - 3.6 * Math.abs(Math.cos(turn)), z + 3.6 * Math.sin(turn)];
      tkLadder(builder, [x, outside(x, z) + 0.07, z], [far[0], outside(...far) + 0.07, far[1]], { wide: 0.55 });
    }
  }
  for (let k = 0; k < s.mantlets; k += 1) {
    const [x, z] = [-14 - 60 * random() * random(), off()];
    if (Math.abs(z - pyRoad(x)) < 4) continue;
    tkMantlet(blocks.at(x, z), tkgFrame(x, outside(x, z), z, -Math.PI / 2 + (random() - 0.5) * 0.7), { wide: 1.3 + 0.5 * random(), seed: k + 1, fallen: k % 3 === 0 });
  }
  for (let k = 0; k < s.arrows; k += 1) {
    // (Most where the columns stood under the wall's bows; some over the wall, on the bank and the first yards.)
    const over = k % 5 === 0;
    const [x, z] = over ? [head + wall.bank + 2 + 12 * random(), off()] : [-3 - 50 * random() * random(), off() * 0.8];
    if (gated(z, 1) && over) continue;
    tkArrows(blocks.at(x, z), x, over ? tkFieldAt(plan.inside, x, z) : outside(x, z), z, { count: 3 + Math.floor(6 * random()), spread: 1.2 + random(), from: over ? 0 : Math.PI, seed: k + 1 });
  }
  // The camps behind the columns' ground: fires, flags, carts, timber for ladders, sacks.
  const red = [0.72, 0.1, 0.08];
  const yellow = [0.86, 0.66, 0.14];
  for (const [index, camp] of s.camps.entries()) {
    const [cx, cz] = camp.at;
    const place = (reach) => { const a = random() * Math.PI * 2; const d = reach * (0.35 + 0.65 * random()); return [cx + Math.cos(a) * d, cz + Math.sin(a) * d * 0.8]; };
    for (let k = 0; k < camp.fires; k += 1) {
      const [x, z] = place(9);
      stir.fire(...tkCampfire(blocks.at(x, z), x, outside(x, z), z, { seed: index * 10 + k }), 1.3);
    }
    for (let k = 0; k < camp.flags; k += 1) {
      const [x, z] = place(13);
      const foot = outside(x, z);
      stir.flag(blocks.at(x, z), x, z, foot, foot + 3.2 + 1.2 * random(), k % 3 === 2 ? { cut: 'pennon', fly: 1.9, hoist: 0.7, colour: yellow } : { fly: 1.3, hoist: 1.2, colour: k % 2 ? yellow : red });
    }
    for (let k = 0; k < 2; k += 1) {
      const [x, z] = place(12);
      tkCart(blocks.at(x, z), tkgFrame(x, outside(x, z), z, random() * 6.28), { tipped: k === 1, load: k ? null : TK_THINGS.hemp });
      const [tx, tz] = place(11);
      tkStack(blocks.at(tx, tz), tkgFrame(tx, outside(tx, tz), tz, random() * 3.14), { kind: 'timber', long: 3.6, high: 0.5, deep: 0.9, seed: index * 4 + k });
      const [fx, fz] = place(8);
      tkFirewood(blocks.at(fx, fz), tkgFrame(fx, outside(fx, fz), fz, random() * 3.14), { long: 1.4, high: 0.6, seed: index * 6 + k });
      const [sx, sz] = place(7);
      tkSacks(blocks.at(sx, sz), sx, outside(sx, sz), sz, { count: 3 + k, seed: index * 8 + k });
    }
  }
  // Poles and spears dropped on the field, lying in the snow; baskets and tubs left about the camps.
  for (let k = 0; k < s.dropped.poles; k += 1) {
    const [x, z] = [-6 - 70 * random() * random(), off()];
    if (Math.abs(z - pyRoad(x)) < 3) continue;
    const yaw = random() * Math.PI;
    for (let n = 0, count = 1 + Math.floor(random() * 3); n < count; n += 1) {
      const [dx, dz] = [Math.cos(yaw + 1.6) * n * 0.12, Math.sin(yaw + 1.6) * n * 0.12];
      const half = 1.4 + 0.6 * random();
      const [ax, az, bx, bz] = [x + dx - Math.cos(yaw) * half, z + dz - Math.sin(yaw) * half, x + dx + Math.cos(yaw) * half, z + dz + Math.sin(yaw) * half];
      blocks.at(x, z).tube('timber', [[ax, outside(ax, az) + 0.03, az], [bx, outside(bx, bz) + 0.03, bz]], 0.02, 0.018, { sides: 5, colour: TK_THINGS.oldWood.map((value) => value * (0.8 + 0.4 * random())) });
    }
  }
  for (const camp of s.camps) {
    for (let k = 0; k < s.dropped.campThings; k += 1) {
      const a = random() * Math.PI * 2;
      const d = 4 + 8 * random();
      const [x, z] = [camp.at[0] + Math.cos(a) * d, camp.at[1] + Math.sin(a) * d * 0.8];
      if (k % 2) tkTub(blocks.at(x, z), x, outside(x, z), z, { wide: 0.45 + 0.2 * random() });
      else tkBasket(blocks.at(x, z), x, outside(x, z), z, { full: random() < 0.6 ? TK_THINGS.hemp : null });
    }
  }
  // Dressed stone for mending the wall, stacked inside by the gate; sacks under the passage's inner mouth.
  for (const side of [-1, 1]) tkStack(blocks.at(head + 13, t.gate.z), tkgFrame(head + 13, 0, t.gate.z + side * 6.5, 0.2 * side), { kind: 'stone', long: 2.2, high: 0.9, deep: 1.1, seed: 5 + side });

  // The town: a clay stack and its smoke at the end of each house with a fire lit; icicles along the near eaves.
  for (const [index, house] of plan.houses.entries()) {
    if (index % PY_DRESS_EVERY === PY_DRESS_EVERY - 1) yield 'hearths';
    const dice = tkRandom(house.seed * 31 + 5);
    const frame = tkgFrame(house.at[0], house.base ?? 0, house.at[1], house.yaw ?? 0);
    if (dice() < s.hearths) {
      const [x, , z] = frame(house.width / 2 + 0.45, 0, -house.depth / 2 + 0.8);
      blocks.at(house.at[0], house.at[1], house.far).round('plaster', tkgFrame(x, 0, z), 0, 0, 0, 2.3, 0.2, 0.15, { colour: [0.5, 0.44, 0.38], sides: 7 });
      stir.smoke(x, 2.4, z, house.far ? 1.5 : 1.1);
    }
    if (house.far) continue;
    // (Along its front, inside the eave's line: PY_SIEGE.fronts. At its two ends, clear of the doors in its middle.)
    const f = s.fronts;
    const front = frame.child(0, 0, house.depth / 2);
    const foot = (x, z) => { const [wx, , wz] = front(x, 0, z); return [wx, tkFieldAt(plan.inside, wx, wz), wz]; };
    const end = (dice() < 0.5 ? -1 : 1) * (house.width / 2 - 0.55);
    const builder = blocks.at(house.at[0], house.at[1]);
    builder.at('near', () => {
      if (dice() < f.jars) {
        const count = f.jarCount[0] + Math.floor(dice() * (f.jarCount[1] - f.jarCount[0] + 1));
        for (let k = 0; k < count; k += 1) {
          const high = f.jarHigh[0] + (f.jarHigh[1] - f.jarHigh[0]) * dice();
          const [x, y, z] = foot(end - Math.sign(end) * k * 0.62, 0.45 + 0.2 * dice() + (k % 2) * 0.35);
          tkJar(builder, x, y, z, { high, colour: f.onggi.map((value) => value * (0.85 + 0.35 * dice())), lid: dice() < 0.8 });
        }
      } else if (dice() < f.wood) {
        const [x, y, z] = foot(end - Math.sign(end) * 0.5, 0.25);
        tkFirewood(builder, tkgFrame(x, y, z, (house.yaw ?? 0)), { long: 1.2 + 0.8 * dice(), high: 0.6 + 0.5 * dice(), seed: house.seed });
      }
      if (dice() < f.tubs) {
        const [x, y, z] = foot(-end * 0.6, 0.5);
        if (dice() < 0.5) tkTub(builder, x, y, z, { wide: 0.4 + 0.2 * dice() });
        else tkBasket(builder, x, y, z, { wide: 0.45 + 0.15 * dice(), full: dice() < 0.5 ? TK_THINGS.splitWood : null });
      }
      if (dice() < f.spears) {
        const [x, y, z] = foot(-end * 0.3, 0);
        tkPoles(builder, tkgFrame(x, y, z, (house.yaw ?? 0) + Math.PI), { count: 2 + Math.floor(dice() * 4), long: 3.2, colour: TK_THINGS.oldWood, seed: house.seed + 1 });
      }
    });
    const h = house.heights?.[0] ?? 3;
    const reach = house.depth / 2 + (house.roof?.overhang ?? TK_HOUSE.overhang) - 0.03;
    for (const side of [-1, 1]) {
      if (dice() > s.icicles) continue;
      const [from, to] = [-house.width * (0.15 + 0.3 * dice()), house.width * (0.15 + 0.3 * dice())];
      blocks.at(house.at[0], house.at[1]).at('near', () => tkIcicles(blocks.at(house.at[0], house.at[1]), frame(from, h - 0.05, side * reach), frame(to, h - 0.05, side * reach), { seed: house.seed + side, long: 0.5 }));
    }
  }

  // The drifts: against the wall's outer face (not where the columns trod it away, nor in the gate's mouth), and
  // against each near house's windward walls.
  const unworn = (x, z) => Math.max(0, 1 - 1.6 * lay.lay.at(x, z).wear);
  const [wx, wz] = PY_LAY.wind;
  for (const run of plan.runs) {
    for (let k = 0; k + 1 < run.length; k += 1) {
      const [z0, z1] = [run[k][1], run[k + 1][1]];
      // (Walked south to north, the windward side, the west, is on the left.)
      tkDrift(blocks.at(wall.x, (z0 + z1) / 2), [wall.x, z1], [wall.x, z0], { ...s.drift.wall, heightAt: outside, share: (x, z) => unworn(wall.x - 1.5, z) * pySmooth(t.strip[0] + 0.5, t.strip[0] + 5, Math.abs(z)), seed: 1, taper: false });
    }
  }
  for (const [index, house] of plan.houses.entries()) {
    if (index % PY_DRESS_EVERY === PY_DRESS_EVERY - 1) yield 'drifts';
    if (house.far) continue;
    const frame = tkgFrame(house.at[0], 0, house.at[1], house.yaw ?? 0);
    const [w, d] = [house.width / 2, house.depth / 2];
    const corners = [[-w, -d], [w, -d], [w, d], [-w, d]].map(([x, z]) => frame(x, 0, z));
    for (let k = 0; k < 4; k += 1) {
      const [p, q] = [corners[k], corners[(k + 1) % 4]];
      // (This side's outward way, to the left of the walk p to q: a drift only where the wind blows onto it.)
      const length = Math.hypot(q[0] - p[0], q[2] - p[2]);
      const out = [(q[2] - p[2]) / length, -(q[0] - p[0]) / length];
      const mid = frame(0, 0, 0);
      const outward = ((p[0] + q[0]) / 2 - mid[0]) * out[0] + ((p[2] + q[2]) / 2 - mid[2]) * out[1] > 0;
      const [a, b] = outward ? [p, q] : [q, p];
      const way = outward ? out : [-out[0], -out[1]];
      if (way[0] * wx + way[1] * wz > -0.4) continue;
      tkDrift(blocks.at(house.at[0], house.at[1]), [a[0], a[2]], [b[0], b[2]], { ...s.drift.house, heightAt: (x, z) => tkFieldAt(plan.inside, x, z), share: (x, z) => unworn(x + way[0] * 0.8, z + way[1] * 0.8), seed: house.seed + k });
    }
  }

  // What stands through the snow and lies in it: dead grass at the wall feet and in the hollows, loose stones,
  // straw trodden about the camps and the yards. (Not drawn on the low tier.)
  if (tier === 'low') return null;
  const straw = [TK_THINGS.straw, TK_THINGS.straw.map((value) => value * 0.75), [0.5, 0.42, 0.3]];
  yield 'drifts';
  return yield* tkScatterSteps(blocks, lay.lay, {
    rows: PY_SCATTER_ROWS,
    box: { x: [t.outside.x[0] + 2, plan.edge], z: [t.outside.z[0] + 2, t.outside.z[1] - 2] }, seed: 3, colour: TK_THINGS.dead, litter: straw, thick: s.grows.thick,
    heightAt: (x, z) => (x <= wall.x ? outside(x, z) : x < head ? pyFoot(z) : tkFieldAt(plan.inside, x, z)),
    grows: (x, z) => (x > wall.x - 0.2 && x < head + 0.2 ? null : gated(z, -6) && x < head + 14 && x > wall.x - 4 ? null : x <= wall.x ? s.grows.field : s.grows.town),
  });
}

/** The dead reeds standing in the river's frozen edges, near and far bank (PYONGYANG_PLACE.river.reeds), on the south field's ground: fine detail. In steps (a yield every few rows of them). */
function* pyReeds(blocks, plan) {
  const t = PYONGYANG_PLACE;
  const r = t.river.reeds;
  const random = tkRandom(7717);
  const [x0, x1] = [t.river.field.x[0] + 4, t.river.field.x[1] - 4];
  let row = 0;
  for (let z = t.river.z[0]; z < t.river.field.to - 4; z += r.every * 0.5) {
    const share = pyRiver(z);
    if (share < r.from || share > r.to) continue;
    if ((row += 1) % 4 === 0) yield 'reeds';
    for (let x = x0; x < x1; x += r.every) {
      const [px, pz] = [x + r.every * random(), z + r.every * 0.5 * random()];
      // (In clumps, with gaps between where the ice comes to the bank.)
      if (tkFbm((px + 500) / 1000, (pz + 500) / 1000, 60, 2, 31) < 0.48 || random() < 0.35) continue;
      const builder = blocks.at(px, pz);
      const stems = r.stems[0] + Math.floor(random() * (r.stems[1] - r.stems[0] + 1));
      builder.at('near', () => {
        for (let k = 0; k < stems; k += 1) {
          const [sx, sz] = [px + (random() - 0.5) * 0.9, pz + (random() - 0.5) * 0.9];
          tkTuft(builder, sx, tkFieldAt(plan.south, sx, sz), sz, { size: r.high[0] + (r.high[1] - r.high[0]) * random(), wide: 0.22 + 0.16 * random(), colour: TK_THINGS.dead.map((value) => value * (0.6 + 0.3 * random())), yaw: random() * Math.PI, material: 'reed' });
        }
      });
    }
  }
}

// The wall's stone and the gate's timber as they stand in a northern winter, against the kit's own (TK_MATERIALS,
// TK_WORKS.stone), which are a southern canal town's dry pale limestone and new timber: granite masonry three
// centuries old darkened by lichen, soot and the damp of the thaws (`stone`: the kit's colour multiplied by it,
// about two thirds: a weathered granite face reads mid-grey, not cream, by eye against photographs of the walls of
// Hwaseong and of Seoul in winter and the reference frames), its joints holding more of the grime (`dirt`'s third),
// and the timber and the roof's tiles of a pavilion that has stood through as many winters greyed and darkened
// (`timber`, `tiles`). None measured.
// The snow the pines hold (townkit/build.js tkTree `laden`): a red pine's level pads of needles catch and keep new
// snow in cushions (a pine in a still frost after snow carries it for days), so on `share` of its pads a cushion
// lies, `size` of the pad across, `lift` of its size over it, on 'snowpad' (the needles' ragged outline, holding
// snow whatever it lies on). By eye against the reference frames and photographs of pines after snow.
const PY_LADEN = { share: 0.8, size: 0.82, lift: 0.12, material: 'snowpad' };

const PY_WEATHERED = {
  rubble: { ...TK_MATERIALS.rubble, colour: [0.66, 0.66, 0.67], dirt: [0.95, 1, 1, 0] },
  ashlar: { ...TK_MATERIALS.ashlar, colour: [0.7, 0.7, 0.71], dirt: [0.9, 0.9, 1, 0] },
  timber: { ...TK_MATERIALS.timber, colour: [0.72, 0.68, 0.64] },
  rooftile: { ...TK_MATERIALS.rooftile, colour: [0.82, 0.82, 0.84] },
  snowpad: { ...TK_MATERIALS.needles, snow: 3 },
  boulder: { ...TK_MATERIALS.rock, snow: PY_FIELD.outcrops.hold, dirt: [0, 0.12, 0.5, 0] },
};

/** The place built (a THREE.Group for render.js's places). */
// An oak in its dead leaves (Mongolian oak keeps them, brown, into the spring): the broad crown, its leaves brown and
// fewer (`tint` over the foliage sheet's green, by eye).
const PY_OAK = { kind: 'broad', tint: [0.95, 0.55, 0.3], spread: 0.55 };

// The baked sun-shadow's texel (m): what the whole town's 4096 map gave it (8.5 cm over its 349 m across the light),
// kept for any part of it held, so that a part's map is as sharp and only as large as that part needs (measured
// 2026-11-25: the field and the west gate quarter 3567 x 1314, 18.7 MB; the west gate quarter alone 3194 x 795,
// 10.2 MB; against the whole town's 4096 x 2030, 33.3 MB and its depth buffer).
const PY_SHADOW_TEXEL = 0.085;

// What each use holds in full (PY_DISTRICTS; every other district is drawn as its skyline, and E always is):
//   town    Battle Mode's town fight (scenarios.js SCENARIOS.pyongyang, the key 'pyongyangtown'): its field, x 34..86 and
//           z -15..15 on the broad street (PY_TOWN_FIGHT), lies wholly inside W, its east end at the W-G barricade;
//   battle  chapter 3's ladder assault (story/battles/03-pyongyang.js) and the custom battle's strip before the west
//           wall: the columns' field and the wall, with the town's strip behind it;
//   roam    the story's walk: at its start what he stands in and sees, F and W (he comes in before the west wall, or
//           stands on it after the battle), and from there the section streamer (PY_STREAM) builds each district as he
//           nears its gate and lets go of those behind him. Reaching a gate before the far side is built, he never
//           waits: the ground, the solids and the skyline are always there and the detail fills in (the user's call,
//           2026-11-25).
// (The user's call, 2026-11-25: build only what each use needs.)
export const PY_HOLDS = { town: ['W'], battle: ['F', 'W'], roam: ['F', 'W'] };

/** The districts a use holds in full (PY_HOLDS): the town fight by its key; a battle by its own arena (the roam's is the place's own, `own`). */
export function pyHoldFor(arena, key = 'pyongyang') {
  if (key === 'pyongyangtown') return PY_HOLDS.town;
  return arena && !arena.own ? PY_HOLDS.battle : PY_HOLDS.roam;
}

// A builder that keeps nothing (tkgBuilder's verbs, each doing nothing): what a district not held is drawn into, so
// that the drawing runs the same, its seeded draws taken in the same order, and only the held districts are made.
const PY_SINK = { lod: 'all', at() {}, batches: () => [], free() {}, tri() {}, quad() {}, upright() {}, level() {}, box() {}, round() {}, lathe() {}, tube() {}, sweep() {} };

/**
 * The place's builders by district (PY_DISTRICTS): one tkBlocks for each district in `held` and one for the backdrop
 * (none if `backdrop` is false: a district built again on its own); what stands in a district not held goes to
 * PY_SINK. `at(x, z, plain, district)` is the builder for what stands at (x, z), in the district it stands in unless
 * `district` is given; `in(id)` a district's own blocks; `wide` the backdrop's builder for what is too large for a
 * block (the ground, the far country). `all()` every builder (for the lie). `record(part)`: the recorder (geo.js
 * tkgNearRecorder) a district's near detail, or the backdrop's ('backdrop'), is taken by; none: laid in the blocks.
 */
function pyBlocks(tier, held, { backdrop = true, record = null } = {}) {
  const near = tier !== 'low';
  const districts = Object.fromEntries([...held].map((id) => [id, tkBlocks(undefined, { near, record: near ? record?.(id) ?? null : null })]));
  const back = backdrop ? tkBlocks(undefined, { near, record: near ? record?.('backdrop') ?? null : null }) : null;
  const none = { at: () => PY_SINK, wide: PY_SINK };
  return {
    districts,
    backdrop: back,
    at: (x, z, plain = false, district = null) => (districts[district ?? pyDistrict(x, z)] ?? none).at(x, z, plain),
    in: (id) => districts[id] ?? none,
    wide: back ? back.wide : PY_SINK,
    all: () => [...(back ? back.all() : []), ...Object.values(districts).flatMap((each) => [...each.all(), each.wide])],
  };
}

/**
 * The kit's moving things (tkStir) for a place built in part: a flag or a banner whose pole goes into a district not
 * held is left out with it (else its cloth would fly from nothing); smoke, fires and the rest are kept (the hearths'
 * smoke over the skyline's roofs is part of what is seen of a district from the next).
 */
function pyStirFor(stir) {
  return { ...stir, flag: (into, ...rest) => (into === PY_SINK ? undefined : stir.flag(into, ...rest)), nobori: (into, ...rest) => (into === PY_SINK ? undefined : stir.nobori(into, ...rest)) };
}

let pyFarMade = null;
/** The east town's plan (pyFarTownPlan on the far country's ground), every item in E. Made once. */
function pyFarPlan() {
  if (pyFarMade) return pyFarMade;
  pyFarMade = pyFarTownPlan(pyFar);
  for (const list of Object.values(pyFarMade)) for (const item of list) item.district = 'E';
  return pyFarMade;
}

/**
 * What of district `id` its skyline draws (townkit/skyline.js tkSkyline's items), from the plan its full drawing is
 * made from: its trees as that drawing gives them (an oak's dead leaves, the snow on the pines' pads).
 */
export function pySkylineItems(id) {
  const plan = pyongyangPlan();
  const trees = (list) => list.map((tree) => ({ ...tree, ...(tree.kind === 'oak' ? PY_OAK : null), laden: PY_LADEN }));
  if (id === 'E') {
    const far = pyFarPlan();
    return { houses: far.houses, halls: far.halls, pavilions: far.pavilions, walls: far.walls, gates: far.gates, trees: trees(far.trees) };
  }
  const c = plan.city;
  const of = (list) => list.filter((item) => item.district === id);
  return { houses: of(c.houses), halls: of(c.halls), pavilions: of(c.pavilions), terraces: of(c.terraces), walls: of(c.walls), gates: of(c.gates), pagodas: of(c.pagodas), trees: trees(of(plan.trees)), ramparts: id === 'W' ? plan.runs.map((nodes) => ({ nodes, ...plan.wall })) : [] };
}

/**
 * District `id` drawn as its skyline (tkSkyline), in blocks of its own: with W, the west gate's tower (Bot'ongmun: its stone block,
 * arch and parapet, its two-storey pavilion) and the corner pavilion.
 */
function pySkyline(id) {
  const t = PYONGYANG_PLACE;
  const plan = pyongyangPlan();
  const blocks = tkBlocks(undefined, { near: false });
  tkSkyline(blocks.wide, pySkylineItems(id));
  if (id === 'W') {
    const pavilions = pyPavilions();
    tkSkylineGateTower(blocks.wide, plan.gateFrame, t.gate, pavilions.gate, t.pavilion);
    tkSkylinePavilion(blocks.wide, pavilions.corner, { storeys: t.corner, overhang: 1.2 });
  }
  return blocks;
}

// The kit's materials the whole town is drawn with (measured from its full drawing, 2026-11-25: the mesh names of every
// district held), made at the first build whatever is held: buildPyongyangSteps's warm meshes.
const PY_MATERIALS = ['ashlar', 'bare', 'bark', 'boulder', 'cobble', 'drift', 'earth', 'flags', 'foliage', 'ice', 'icicle', 'lattice', 'needles', 'plaster', 'reed', 'rock', 'rooftile', 'rubble', 'scrap', 'snowpad', 'street', 'timber', 'track', 'tuft', 'ware'];

// A district built while he walks is sent to the graphics card `bytes` at a time (a lot a frame), before it is shown:
// three.js sends a mesh's vertices the first frame it is drawn, and a district at once was 25 to 57 MB in one frame.
// `meshes`: how many meshes are made between two yields while it is meshed. (As levelmode/kit.js uploadSteps does for
// the castle: 1.5 MB a frame.)
const PY_UPLOAD = { bytes: 1.5e6, meshes: 6 };

/**
 * Send the meshes under `made` (tkMeshes's group) to the graphics card a lot at a time: each lot put under `uploader`
 * (in the scene) for one frame, drawn with nothing to draw, then put back (levelmode/kit.js uploadSteps, the same way).
 * A generator: it yields STREAM_FRAME until a frame has been drawn.
 */
function* pyUploadSteps(made, uploader, renderer) {
  const meshes = made.children.filter((object) => object.isMesh);
  let lot = [];
  let bytes = 0;
  const send = function* () {
    const was = lot.map((mesh) => mesh.visible);
    for (const mesh of lot) {
      mesh.geometry.setDrawRange(0, 0);
      mesh.frustumCulled = false;
      mesh.visible = true;
      uploader.add(mesh);
    }
    const frame = renderer.info.render.frame;
    try {
      do yield STREAM_FRAME;
      while (renderer.info.render.frame === frame && uploader.parent);
    } finally {
      lot.forEach((mesh, index) => {
        mesh.geometry.setDrawRange(0, Infinity);
        mesh.frustumCulled = true;
        mesh.visible = was[index];
        made.add(mesh);
      });
      lot = [];
      bytes = 0;
    }
  };
  for (const mesh of meshes) {
    lot.push(mesh);
    for (const attribute of Object.values(mesh.geometry.attributes)) bytes += attribute.array?.byteLength ?? 0;
    if (bytes >= PY_UPLOAD.bytes) yield* send();
  }
  if (lot.length) yield* send();
}

/**
 * The place's meshes by part, in one group that is kept as tkKeep keeps a single tkMeshes group: its `detail(focus)`
 * and `triangles()` go over every part's, and its `casters` are every part's still meshes. The parts: the backdrop
 * (`pyongyang:backdrop`), each held district in full (`pyongyang:<id>`), each other as its skyline
 * (`pyongyang:<id>:skyline`). `userData.put(name, group)` and `drop(name)` change a part (dropped, its geometry is
 * freed); `version` counts the parts put that throw the baked shadow (it is taken again on one).
 */
function pyDistrictMeshes(blocks, skylines, materials, tier) {
  const group = new THREE.Group();
  group.name = 'pyongyang-districts';
  const parts = new Map();
  // (Only a part that throws the baked shadow counts as a change of it. A skyline throws it too, so the map is drawn
  // again at each swap, the district let go standing in it as its skyline: a shadow kept from the full drawing went
  // when the next district was taken up and the map drawn without it.)
  const drop = (name) => {
    const made = parts.get(name);
    if (!made) return;
    group.remove(made);
    made.traverse((object) => object.geometry?.dispose());
    parts.delete(name);
  };
  const put = (name, made) => {
    drop(name);
    made.name = `pyongyang:${name}`;
    parts.set(name, made);
    group.add(made);
    if (made.userData.casters?.length) group.userData.version += 1;
  };
  Object.assign(group.userData, {
    version: 0, parts, put, drop,
    detail: (focus) => {
      for (const made of parts.values()) made.userData.detail(focus);
    },
    triangles: () => [...parts.values()].reduce((sum, made) => sum + made.userData.triangles(), 0),
  });
  Object.defineProperty(group.userData, 'casters', { get: () => [...parts.values()].flatMap((made) => made.userData.casters), enumerable: true });
  put('backdrop', tkMeshes(blocks.backdrop, materials, { tier }));
  for (const [id, each] of Object.entries(blocks.districts)) put(id, tkMeshes(each, materials, { tier }));
  // (A skyline throws the baked shadow as its district did: the gate tower's shadow on the field stays where it was.)
  for (const [id, each] of Object.entries(skylines)) put(`${id}:skyline`, tkMeshes(each, materials, { tier, wideCasts: true }));
  return group;
}

/**
 * The place drawn. `shift` ([dx, dz], m): the whole place moved by it, for a battle fought about the world's origin at some
 * other point of it (the town's square: PY_TOWN_FIGHT), with everything it tells the open air and the snow's lie moved alike;
 * `key` the place's own key then (render.js: 'pyongyangtown').
 */
export function buildPyongyang(arena = null, options = {}) {
  return runSteps(buildPyongyangSteps(arena, options));
}
buildPyongyang.steps = (arena) => buildPyongyangSteps(arena);

/**
 * The place's drawing into `blocks` (pyBlocks: what stands in a district not held is not made) and its far woods into
 * `woods`, in steps (a yield after each big piece). `stir`: the kit's moving things; `layOf(blocks)`: the place's lie,
 * baked once the place's masses are laid and before its dressing (the dressing reads it). Returns { lay, eave (the
 * west gate pavilion's top eave), pavilions (pyPavilions), scattered, southEaves (each south gate pavilion's top eave) }. Run again with one district held and no
 * backdrop, it draws that district alone, as it was drawn with the rest.
 */
function* pyDrawPlace(blocks, woods, plan, tier, stir, layOf) {
  const t = PYONGYANG_PLACE;
  const { wall } = plan;
  // The ground: the two fields, tinted (the road to the gate and the trodden strip darker; the bank's earth), and the far country.
  const road = (x, z) => 1 - pySmooth(2.2, 5, Math.abs(z - pyRoad(x)));
  blocks.wide.at('all', () => {
    tkFieldMesh(blocks.wide, 'earth', plan.outside, { colourAt: (x, z) => { const worn = Math.max(road(x, z), 0.5 * (1 - pySmooth(6, 12, Math.abs(z)))); return [0.78 - 0.2 * worn, 0.74 - 0.2 * worn, 0.6 - 0.16 * worn]; } });
    // The bank and the ice to the south: earth where the land is, ice where the river is whole (as the far country draws it).
    const icy = (x, z) => pyRiver(z) > 0.85;
    tkFieldMesh(blocks.wide, 'earth', plan.south, { skip: icy, colourAt: () => [0.74, 0.7, 0.58] });
    tkFieldMesh(blocks.wide, 'ice', plan.south, { skip: (x, z) => !icy(x, z), colourAt: () => [0.8, 0.86, 0.9] });
    tkFieldMesh(blocks.wide, 'earth', plan.inside, { colourAt: (x, z) => { const worn = 1 - pySmooth(2.5, 6, Math.abs(z - t.gate.z)); return [0.72 - 0.16 * worn, 0.68 - 0.16 * worn, 0.58 - 0.14 * worn]; } });
    // The far country: a grid drawn together toward the middle (finer where it is nearer), each point with the slope's own normal.
    const cells = tier === 'low' ? 36 : 64;
    const reach = PY_FAR.reach;
    const warp = (s) => Math.sign(s) * Math.abs(s) ** 1.7 * reach;
    const points = Array.from({ length: cells + 1 }, (_, k) => warp((2 * k) / cells - 1));
    const corner = (i, j) => {
      const [x, z] = [points[i], points[j]];
      const d = 12;
      const normal = [(pyFar(x - d, z) - pyFar(x + d, z)) / (2 * d), 1, (pyFar(x, z - d) - pyFar(x, z + d)) / (2 * d)];
      const length = Math.hypot(...normal);
      // (Sunk under the walked ground where the two overlap, so that it never shows through it.)
      const out = pyOffWalked(x, z);
      return { p: [x, pyFar(x, z) - 0.3 - PY_FAR.sink * (1 - pySmooth(0, 30, out)), z], n: normal.map((value) => value / length), uv: [x / 6, -z / 6] };
    };
    const corners = Array.from({ length: cells + 1 }, (_, j) => Array.from({ length: cells + 1 }, (_, i) => corner(i, j)));
    // (The drawn ground's own height at a point: its triangles', not the hills' rule, so a tree stands on what is drawn.)
    const cellOf = (s) => Math.max(0, Math.min(cells - 1, Math.floor(((Math.sign(s) * (Math.abs(s) / reach) ** (1 / 1.7) + 1) * cells) / 2)));
    const drawnHeight = (x, z) => {
      const [i, j] = [cellOf(x), cellOf(z)];
      const [u, v] = [(x - points[i]) / (points[i + 1] - points[i]), (z - points[j]) / (points[j + 1] - points[j])];
      const [a, b, c, e] = [corners[j][i].p[1], corners[j][i + 1].p[1], corners[j + 1][i + 1].p[1], corners[j + 1][i].p[1]];
      return u >= v ? a + u * (b - a) + v * (c - b) : a + v * (e - a) + u * (c - e);
    };
    // The woods (PY_WOODS): by one seeded rule, never by hand.
    const w = PY_WOODS;
    const woodRandom = tkRandom(4421);
    const farFrame = tkgFrame(0, 0, 0, 0);
    const woodAt = (x, z) => tkFbm((x + 4000) / 8000, (z + 4000) / 8000, Math.round(8000 / w.patch), 3, 23) + (w.rise * Math.max(pyFar(x, z), 0)) / 100 - w.cover;
    // (How many of a wood's trees stand at a point, 0..1: thinning at its edge, and its glades.)
    const woodThick = (x, z) => pySmooth(-w.edge, 3 * w.edge, woodAt(x, z)) * (1 - w.glade * pySmooth(0.42, 0.6, tkFbm((x + 4000) / 8000, (z + 4000) / 8000, Math.round(8000 / w.clump), 2, 57)));
    const stand = (every, high, from, to, skirts) => {
      for (let z = -to; z < to; z += every) {
        for (let x = -to; x < to; x += every) {
          const [px, pz] = [x + every * woodRandom(), z + every * woodRandom()];
          const [size, kept, shade, girth, old, laden, turn, kind] = [woodRandom(), woodRandom(), woodRandom(), woodRandom(), woodRandom(), woodRandom(), woodRandom(), woodRandom()];
          const out = Math.max(Math.abs(px), Math.abs(pz));
          // (Not in the town's far part, PY_FAR_TOWN.)
          if (out < from || out >= to || pyOffWalked(px, pz) < 8 || pyRiver(pz) > 0.05 || pyInFarTown(px, pz)) continue;
          const thick = woodThick(px, pz);
          if (kept >= thick) continue;
          const tall = (high[0] + (high[1] - high[0]) * size) * (w.small + (1 - w.small) * Math.min(1, thick * 1.5)) * (old < w.oldOne ? w.old : 1);
          const wide = tall * w.spread * (1 + w.wide * (2 * girth - 1));
          const foot = drawnHeight(px, pz) - 0.4;
          const tint = w.colour.map((part) => part * (1 + w.shade * (2 * shade - 1)));
          const sides = 5 + (Math.floor(turn * 3) % 3);
          const aim = turn * 6.283;
          const bare = w.kinds.bare + w.kinds.bareEdge * (1 - Math.min(1, thick * 1.5));
          if (kind < bare) {
            // A leafless broadleaf: a stem, and its twigs as one grey-brown egg, wider than a fir and a little lower.
            const round = wide * 1.25;
            const twigs = w.kinds.twigs.map((part) => part * (1 + w.shade * (2 * shade - 1)));
            if (skirts > 1) woods.at(px, pz).round('rock', farFrame, px, pz, foot, foot + tall * 0.4, tall * 0.022, tall * 0.016, { sides: 4, caps: '', colour: w.kinds.bark });
            woods.at(px, pz).round('rock', farFrame, px, pz, foot + tall * 0.34, foot + tall * 0.5, round * 0.6, round, { sides, caps: '', colour: twigs.map((part) => part * 0.86) });
            woods.at(px, pz).round('rock', farFrame, px, pz, foot + tall * 0.5, foot + tall * 0.9, round, round * 0.3, { sides, caps: 'top', colour: twigs });
            continue;
          }
          if (kind < bare + w.kinds.pine) {
            // A red pine: the stem bare and leaning, the crown in rounded masses, the upper one paler with its snow.
            const plates = skirts > 1 ? w.kinds.crowns : 1;
            const off = tall * 0.12 * (2 * girth - 1);
            if (skirts > 1) woods.at(px, pz).round('rock', farFrame, px + off * Math.cos(aim) * 0.4, pz + off * Math.sin(aim) * 0.4, foot, foot + tall * 0.8, tall * 0.024, tall * 0.014, { sides: 4, caps: '', colour: w.kinds.bark });
            for (let k = 0; k < plates; k += 1) {
              const y0 = foot + tall * (w.kinds.stem + (0.24 * k) / plates + 0.06 * laden);
              const radius = wide * w.kinds.flat * (1 - 0.3 * k) * (0.8 + 0.4 * size);
              const lying = (w.laden * w.kinds.lying * laden * (k + 1)) / plates;
              const [cx, cz] = [px + off * Math.cos(aim) + radius * 0.5 * Math.cos(aim + k * 2.4) * k, pz + off * Math.sin(aim) + radius * 0.5 * Math.sin(aim + k * 2.4) * k];
              woods.at(px, pz).round('rock', farFrame, cx, cz, y0 - tall * 0.1, y0, radius * 0.5, radius, { sides: sides + 1, caps: '', colour: tint.map((part) => part * 0.8) });
              woods.at(px, pz).round('rock', farFrame, cx, cz, y0, y0 + tall * 0.3, radius, radius * 0.22, { sides: sides + 1, caps: 'top', colour: tint.map((part, c) => part + (w.snow[c] - part) * lying) });
            }
            continue;
          }
          for (let k = 0; k < skirts; k += 1) {
            // (Each skirt a cone, the lower ones wider, the upper ones paler with what lies on them.)
            const [y0, y1] = [foot + tall * (0.2 + (0.52 * k) / skirts), foot + tall * (skirts === 1 ? 1 : 0.6 + (0.4 * (k + 1)) / skirts)];
            const radius = wide * (1 - (0.38 * k) / skirts);
            const aside = (w.lean * radius * k) / skirts;
            const lying = (w.laden * laden * (k + 1)) / skirts;
            woods.at(px, pz).round('rock', farFrame, px + aside * Math.cos(aim + k * 2.1), pz + aside * Math.sin(aim + k * 2.1), y0, y1, radius, 0.02, { sides: 5 + ((Math.floor(turn * 3) + k) % 3), caps: '', colour: tint.map((part, c) => part + (w.snow[c] - part) * lying) });
          }
        }
      }
    };
    stand(w.near.every * (tier === 'low' ? 1.5 : 1), w.near.high, 0, w.near.to, tier === 'low' ? 2 : w.near.skirts);
    stand(w.far.every * (tier === 'low' ? 2 : 1), w.far.high, w.near.to, reach, tier === 'low' ? 1 : w.far.skirts);
    for (let j = 0; j < cells; j += 1) {
      for (let i = 0; i < cells; i += 1) {
        const [a, b, c, e] = [corners[j][i], corners[j][i + 1], corners[j + 1][i + 1], corners[j + 1][i]];
        // (Left out where the walked ground's own fields are drawn.)
        if (pyOffWalked(a.p[0], a.p[2]) <= 0 && pyOffWalked(c.p[0], c.p[2]) <= 0 && pyOffWalked(a.p[0], c.p[2]) <= 0 && pyOffWalked(c.p[0], a.p[2]) <= 0) continue;
        const icy = pyRiver((a.p[2] + c.p[2]) / 2) > 0.85;
        const material = icy ? 'ice' : 'rock';
        const tone = icy ? [0.8, 0.86, 0.9] : [0.6, 0.58, 0.5];
        blocks.wide.tri(material, a.p, c.p, b.p, [a.uv, c.uv, b.uv], [tone, tone, tone], [a.n, c.n, b.n]);
        blocks.wide.tri(material, a.p, e.p, c.p, [a.uv, e.uv, c.uv], [tone, tone, tone], [a.n, e.n, c.n]);
      }
    }
  });
  // The wall: its two walked runs, and beyond them, unwalked: east along the hill's crest from the corner, and on south.
  // (Its face laid in jobs of different stone along it: TK_WORKS.masonry.)
  const masonry = TK_WORKS.masonry;
  // (A yield after each long piece: drawn while he walks, the west gate quarter's first step was 25 ms, its walls, gate
  // and pavilions at once.)
  for (const [index, run] of plan.runs.entries()) {
    tkRampart(blocks.at(run[0][0], run[0][1]), run, { ...wall, gaps: index ? plan.gaps : [], masonry, seed: index + 1 });
    yield 'rampart';
  }
  const crest = pyFoot(t.wall.z[0]);
  tkRampart(blocks.wide, Array.from({ length: 13 }, (_, k) => [PY_FAR_TOWN.wall - k * ((PY_FAR_TOWN.wall - wall.x) / 12), t.wall.z[0], crest, crest + wall.high]), { ...wall, inner: () => crest, masonry, seed: 7 });
  tkRampart(blocks.wide, pySouthRun(), { ...wall, inner: (node) => node[2], masonry, seed: 9 });
  // The south wall, its gates and their pavilions (PY_SOUTH_WALL), and the barricade between W and G (PY_BARRICADE):
  // the backdrop's, drawn for every use, as the walls between districts are.
  for (const [index, run] of pySouthWallRuns().entries()) tkRampart(blocks.wide, run, { ...wall, inner: (node) => node[2], masonry, seed: 20 + index });
  const southEaves = PY_SOUTH_WALL.gates.map((g) => {
    const frames = pySouthGate(g);
    tkGatehouse(blocks.wide, frames.block, g);
    for (const [from, to] of frames.stairs) tkWorksStair(blocks.wide, from, to, frames.base + wall.high, frames.base + g.high, { wide: wall.walk - wall.thick });
    return tkPavilion(blocks.wide, frames.pavilion, { storeys: g.storeys, board: !!g.name });
  });
  const inside = (x, z) => tkFieldAt(plan.inside, x, z);
  for (const [index, run] of PY_BARRICADE.runs.entries()) tkBarricade(blocks.wide, run, { heightAt: inside, seed: index + 1 });
  const barGate = PY_BARRICADE.gate;
  blocks.wide.at('all', () => tkBarricadeGate(blocks.wide, tkgFrame(barGate.at[0], inside(...barGate.at), barGate.at[1], Math.PI / 2), barGate));
  for (const [x, z] of PY_BARRICADE.stands) tkWatchStand(blocks.wide, x, inside(x, z), z);
  // The gate: its block, the stairs up from the walk, the pavilion on its terrace; the corner's pavilion.
  const gate = blocks.at(wall.x, t.gate.z);
  tkGatehouse(gate, plan.gateFrame, t.gate);
  for (const [from, to] of pyGateStairs()) tkWorksStair(gate, from, to, wall.high, t.gate.high, { wide: wall.walk - wall.thick });
  yield 'gatehouse';
  const pavilions = pyPavilions();
  const eave = tkPavilion(gate, pavilions.gate, { storeys: t.pavilion });
  yield 'gate pavilion';
  tkPavilion(blocks.at(wall.x, t.wall.z[0]), pavilions.corner, { storeys: t.corner, board: false, overhang: 1.2 });
  yield 'walls';
  // The town (places/pyongyang-city.js): its houses, halls, pavilions, terraces, walls, gates, pagoda, lanterns, paving;
  // its far part on east to the east wall is its skyline only (pySkyline: the user's call, 2026-11-25), and that wall
  // from the hill's crest south toward the river.
  yield* pyCityDraw(blocks, plan.city, (x, z) => tkFieldAt(plan.inside, x, z));
  yield 'town';
  tkRampart(blocks.wide, Array.from({ length: 11 }, (_, k) => { const z = t.wall.z[0] + k * ((PY_FAR_TOWN.z[1] + 8 - t.wall.z[0]) / 10); const foot = Math.max(pyFar(PY_FAR_TOWN.wall, z), pyFoot(z)); return [PY_FAR_TOWN.wall, z, foot, foot + wall.high]; }), { ...wall, inner: (node) => node[2], masonry, seed: 12 });
  // (An oak keeps its dead leaves through a Korean winter: a broad crown in their brown.)
  for (const [index, tree] of plan.trees.entries()) {
    tkTree(blocks.at(...tree.at), tree.at[0], tree.y, tree.at[1], { ...tree, ...(tree.kind === 'oak' ? PY_OAK : null), laden: PY_LADEN });
    if (index % PY_DRESS_EVERY === PY_DRESS_EVERY - 1) yield 'trees';
  }
  // The trodden ground: the road out from the gate (a ribbon laid on the ground's own heights) and the columns' way to the wall.
  // (Each strip of the ribbon takes the ground's height under its own corners, a finger above it: it has no sides to show
  // where the ground falls away across the road.)
  // (Each edge frays on its own: PY_TRACKS.)
  const ribbon = (from, to, middle, lane, seed, colour) => {
    const trod = (x, across) => { const z = middle(x) + across * pyFray(x, across < 0 ? seed : seed + 3); return [x, tkFieldAt(plan.outside, x, z) + PY_ROAD.proud, z]; };
    for (let x = to; x - PY_ROAD.step >= from; x -= PY_ROAD.step) {
      for (let k = 0; k + 1 < lane.length; k += 1) {
        const [a, b, c, d] = [trod(x, lane[k]), trod(x, lane[k + 1]), trod(x - PY_ROAD.step, lane[k + 1]), trod(x - PY_ROAD.step, lane[k])];
        // (Anticlockwise seen from above.)
        blocks.in('F').wide.quad('track', a, d, c, b, { uvs: [a, d, c, b].map((at) => [at[0], at[2]]), colour });
      }
    }
  };
  ribbon(t.outside.x[0] + 2, wall.x - t.gate.out, pyRoad, [-2.3, -0.8, 0.8, 2.3], 1, [0.92, 0.78, 0.56]);
  const strip = PY_TRACKS.strip;
  ribbon(-135, wall.x, (x) => pyWaves(x, PY_TRACKS.stripSway, 2) * pySmooth(0, 10, 1 - x), [-strip, -strip / 3, strip / 3, strip], 2, [0.95, 0.82, 0.6]);

  // The place's lie (townkit/lay.js): the gate's passage and the eaves' shade, the ground's low places, where the
  // columns and the town's people trod, and how the wind laid the snow against the wall.
  const lay = layOf(blocks);
  yield 'lie';
  const scattered = yield* pyDress(blocks, stir, plan, lay, eave, tier);
  yield 'scatter';
  yield* pyField(blocks, plan, tier);
  yield 'field';
  pyForeDraw(blocks, stir, plan, tier);
  yield 'fore';
  yield* pyReeds(blocks, plan);
  yield 'reeds';
  return { lay, eave, pavilions, scattered, southEaves };
}

/** The place's lie (tkLayOf) from what is laid in `laid` (pyBlocks) and the builders `more` (the skylines'). */
function pyLayOf(laid, more, tier) {
  const t = PYONGYANG_PLACE;
  const plan = pyongyangPlan();
  const { wall, head } = plan;
  return tkLayOf({ all: () => [...laid.all(), ...more], wide: laid.wide }, tier, {
    box: PY_LAY.box, ways: pyWays(plan), wind: PY_LAY.wind, seed: 3, skip: [...TK_LAY.skip, 'snowpad'], ...(tier === 'low' ? null : { texel: PY_LAY.texel }),
    ground: (x, z) => (z > t.outside.z[1] ? tkFieldAt(plan.south, x, z) : x <= wall.x ? tkFieldAt(plan.outside, x, z) : x < head ? pyFoot(z) : tkFieldAt(plan.inside, x, z)),
  });
}

/**
 * District `id` drawn alone as the roam draws one it takes up (pyDrawPlace with it held and no backdrop), into blocks
 * of its own (returned, before meshing), its near detail taken by `record` (geo.js tkgNearRecorder) if given. `lay`:
 * the lie it reads (else its own, baked from it alone). The near layer's tests: what the recorder lays again is what
 * the drawing laid.
 */
export function pyDrawDistrict(id, { record = null, lay = null } = {}) {
  const one = pyBlocks('high', new Set([id]), { backdrop: false, record: record && (() => record) });
  const made = runSteps(pyDrawPlace(one, null, pyongyangPlan(), 'high', pyStirFor(tkStir(3)), (laid) => lay ?? pyLayOf(laid, [], 'high')));
  return { blocks: one.districts[id], lay: made.lay };
}

/**
 * buildPyongyang in steps (a generator: a yield after each big piece of the town, its walls, its streets, its lie, its
 * dressing, its materials painted, its meshes), so the loading screen moves while it is built (main.js loadInto); the
 * same work in the same order. `hold`: the districts built in full (PY_HOLDS), else those the use needs (pyHoldFor:
 * by `arena` and `key`); the rest are drawn as their skylines. The place's `userData.districts` holds more or fewer
 * later (`hold(ids)`, a generator), and `userData.holdFor(arena)` holds what a use needs (render.js, on every use).
 */
export function* buildPyongyangSteps(arena = null, { shift = [0, 0], key = 'pyongyang', hold = null } = {}) {
  const t = PYONGYANG_PLACE;
  const [dx, dz] = shift;
  const plan = pyongyangPlan();
  const { wall } = plan;
  const tier = tkTier();
  // (What this use holds in full, PY_HOLDS; E is never held, it is its skyline only.)
  const held = new Set((hold ?? pyHoldFor(arena, key)).filter((id) => id !== 'E'));
  // (Each held district in blocks of its own, and the backdrop: pyBlocks. The near detail of each, and of the backdrop,
  // taken apart as it is drawn (geo.js tkgNearRecorder) and made by the near layer below: only where he comes near in
  // the roam, all of what is held behind the loading screen for a battle.)
  const recorders = new Map();
  const recordFor = (part) => {
    const made = tkgNearRecorder();
    recorders.set(part, made);
    return made;
  };
  const blocks = pyBlocks(tier, held, { record: recordFor });
  // (The far woods by tiles of their own: PY_WOODS.tile.)
  const woods = tkBlocks(PY_WOODS.tile, { near: tier !== 'low' });
  // (Every district not held, as its skyline: laid before the lie is baked, so that the lie has their masses.)
  const skylines = Object.fromEntries(PY_DISTRICTS.ids.filter((id) => !held.has(id)).map((id) => [id, pySkyline(id)]));
  // The place's lie (townkit/lay.js): the gate's passage and the eaves' shade, the ground's low places, where the
  // columns and the town's people trod, and how the wind laid the snow against the wall.
  const head = plan.head;
  const layOf = (laid) => pyLayOf(laid, Object.values(skylines).map((each) => each.wide), tier);
  const stir = tkStir(3);
  const { lay, eave, pavilions, scattered, southEaves } = yield* pyDrawPlace(blocks, woods, plan, tier, pyStirFor(stir), layOf);
  // What the sack left burning in the town (PY_NIGHT_FIRES): seen only under the night's weather.
  for (const ruin of PY_NIGHT_FIRES.ruins) stir.smoulder(ruin.at[0], tkFieldAt(plan.inside, ruin.at[0], ruin.at[1]), ruin.at[1], ruin.scale ?? 1, { burning: !!ruin.burning });
  for (const [from, to] of PY_NIGHT_FIRES.palls) stir.pall([from[0], tkFieldAt(plan.inside, from[0], from[1]), from[1]], [to[0], tkFieldAt(plan.inside, to[0], to[1]), to[1]]);

  // (The river's ice is frozen, not open water: no pool's mirror. The wind scours lying snow off smooth ice into drifts
  // and bare patches more than off rough ground: it holds `snow` 0.6 of the ground's share (by eye against photographs
  // of a frozen river under new snow), swept into bands along the wind with bare ice between (`scour`); bare, the ice
  // is glossy, `rough` 0.15 (by eye). The reeds standing in its edge
  // are dead stems: snow does not lie on their blades, only on the ground at their feet.)
  // (The stone and the timber as a northern winter has them: PY_WEATHERED.)
  const materials = tkMaterialsFor(tier, { extra: { ice: { sheet: 'plaster', colour: [0.72, 0.8, 0.84], blotch: 0.5, plain: true, snow: 0.6, rough: 0.15, scour: 1 }, reed: { ...TK_MATERIALS.tuft, snow: 0 }, bare: { sheet: 'earth', blotch: 1.4, snow: 0.12, dirt: [0, 0.5, 0.3, 0] }, ...PY_WEATHERED, track: { sheet: 'earth', blotch: 1.2, snow: t.trodden }, street: { sheet: 'cobble', snow: t.trodden * 1.3 }, ...PY_SLAUGHTER_MATERIALS } });
  yield;
  const meshes = pyDistrictMeshes(blocks, skylines, materials, tier);
  yield;
  const woodMeshes = tkMeshes(woods, materials, { tier });
  woodMeshes.name = 'pyongyang-woods';
  const root = new THREE.Group();
  root.name = key;
  root.position.set(dx, 0, dz);
  // Every material the whole town is drawn with, made now and drawn in the scene from the first frame by a mesh with
  // nothing to draw (PY_MATERIALS): a district built while he walks then finds its materials made, their sheets
  // painted and their programs built behind the loading screen, where the first one built in play took 670 ms.
  // (Each a small triangle well under the ground, laid and meshed as the kit lays and meshes everything, so that its
  // program is the one the district's meshes are drawn with; never culled.)
  const warmBlocks = tkBlocks(undefined, { near: false });
  for (const name of PY_MATERIALS) warmBlocks.wide.tri(name, [0, -60, 0], [0.1, -60, 0.1], [0.1, -60, 0], [[0, 0], [0.1, 0.1], [0.1, 0]]);
  const warm = tkMeshes(warmBlocks, materials, { tier });
  warm.name = 'pyongyang-warm';
  warm.traverse((object) => {
    object.frustumCulled = false;
  });
  const sky = tkSky({ horizon: PY_LIGHT.haze, zenith: 0x7fa3d0, cloud: 0.3, cloudColour: 0xf4f4f0, radius: 2200, sun: PY_LIGHT.sun, glow: 0.3 });
  // The gates' names on their boards, on the outer side under the upper eave: the west gate Bot'ongmun, the south
  // wall's Hamgumun (the user's call, 2026-11-25: the record's reading, the head of this file).
  const board = pyNameBoard('普通門');
  board.position.set(...pavilions.gate(0, eave - 1.04, t.pavilion[1].depth / 2 + 0.41));
  board.rotation.y = -Math.PI / 2;
  const boards = [board];
  PY_SOUTH_WALL.gates.forEach((g, index) => {
    if (!g.name) return;
    const named = pyNameBoard(g.name);
    named.position.set(...pySouthGate(g).pavilion(0, southEaves[index] - 1.04, g.storeys.at(-1).depth / 2 + 0.41));
    boards.push(named);
  });
  const moved = stir.make(materials, tier);
  // The night after the slaughter: the ruins, the blood, what was dropped (places/pyongyang-slaughter.js), shown only by night.
  const slaughter = pySlaughterMeshes(plan, PY_NIGHT_FIRES, materials, tier);
  root.add(meshes, woodMeshes, moved.group, sky, warm, ...boards, slaughter.group);
  // The open air (env/): the day's sun, a continental winter's clear cold air (a visibility of about 25 km:
  // approximate), a third of the sky in cloud; in snow, the open air's snow showers ('flurries': a flurry out of each
  // cloud that passes, the low sun between them on the new snow); without it, its clear day. The ground's own
  // heights for what lies and blows on it, and the gate passage's outer mouth, through which the afternoon sun
  // slants into the dark of the vault (an upright opening the passage's width and the arch's height to about its
  // haunches; a x b points in through it; `dust`: extinction per metre of the passage's air: 0.2, a sight of about
  // 15 m, as in blowing snow (spindrift and the showers' fine snow are funnelled through a gate's passage by the
  // wind, on top of a trodden passage's dust). At the 0.06 of dust alone the lit wedge of air between the mouth and
  // the sunlit north side, a few metres long at this sun, did not show against the bright mouth; at 0.2 it does).
  const mouth = wall.x - t.gate.out;
  const air = {
    description: {
      sun: PY_SUN, air: { visibility: 25000, hazeHeight: 900 }, clouds: { cover: 0.35 }, ground: { albedo: PY_GROUND_ALBEDO },
      height: (x, z) => { if (z > t.outside.z[1] && x >= t.river.field.x[0] && x <= t.river.field.x[1]) return tkFieldAt(plan.south, x, Math.min(z, t.river.field.to)); const zc = Math.max(t.outside.z[0], Math.min(t.outside.z[1], z)); return x <= wall.x ? tkFieldAt(plan.outside, Math.max(t.outside.x[0], x), zc) : x < head ? pyFoot(zc) : tkFieldAt(plan.inside, Math.min(plan.east, x), zc); },
      openings: [{ at: [mouth, 0, t.gate.z - t.gate.way / 2], a: [0, t.gate.spring + t.gate.rise * 0.6, 0], b: [0, 0, t.gate.way], floor: 0, dust: 0.2 }],
      // (The sun's strength judged on the field the battle is fought over, 34 m out from the wall, as the custom
      // battle's middle: at the wall's foot the rampart's own fill, in the heights above, shuts out a morning sun.)
      litAt: [wall.x - 34, 2, 0],
      // (The day's other hours: PY_HOURS. The overcast day keeps the afternoon's sun behind its lid.)
      days: {
        siegedawn: { sun: pySunAt({ ...PY_DAY, hour: PY_HOURS.dawn }), meter: PY_SHADE },
        siegesnow: { meter: PY_SHADE },
        siegemorning: { sun: pySunAt({ ...PY_DAY, hour: PY_HOURS.morning }) },
        siegelate: { sun: pySunAt({ ...PY_DAY, hour: PY_HOURS.late }) },
        // (The night's light is the moon: PY_NIGHT.moon.)
        // And its shafts through the yard walls' gaps onto the streets (pyGapOpenings), with the day's own opening.
        siegenight: { sun: pyMoon(pyNightMoon), openings: [{ at: [mouth, 0, t.gate.z - t.gate.way / 2], a: [0, t.gate.spring + t.gate.rise * 0.6, 0], b: [0, 0, t.gate.way], floor: 0, dust: 0.2 }, ...pyGapOpenings(plan, pyMoonWay(pyNightMoon), pyNightGaps)] },
      },
    },
    // 'siegesnow', over the open air's snow showers ('flurries'), set for this ground and this sun: a pale winter sky
    // with a third of it in thin cloud, the low sun whole on the wall, a few flakes on the wind, and the air between
    // the showers full of fine snow, so the land steps back paler and bluer rank by rank and the sun stands in a glow.
    //   cover, deck  a third of the sky in thin cloud (0.32), soft slabs with veiled edges (deck 0.7);
    //   gloom        0.1: the cloud's underside nearly as light as the open air draws it (a thin cloud lit through
    //                by a low sun); at 0.45 it was mid-grey, at 0.85 near black against the blue behind the gate;
    //   sun          the sun whole between the clouds: it draws the wall and lays the long shadows;
    //   visibility,  1.8 km in a 70 m layer, `fine` 0.3: the fine snow and ice a shower leaves in the air, settled
    //   hazeHeight,  into the valley's floor as a low mist (a few km of sight between snow showers, less down in
    //   fine         the hollows: approximate), grains that pale every colour nearly alike with the air's own blue
    //                over them. The hills behind the field go soft and white into it, rank by rank, while the
    //                gate at 40 m stands clear and the sky over the mist is the clear one (at 4 km in a 200 m layer
    //                the far hills were hazed evenly and the valley read as no deeper than the field);
    //   glare        the forward glow of those grains round the sun (ENV_WEATHER `glare`): twice the sun's light
    //                on the ground at the sun's place, half that 8 degrees off, by eye against the reference
    //                frames of low winter sun through snow haze (a white bloom some 15 to 20 degrees across);
    //   fall.thick   12 km of sight in the thick of a shower: a showery snow, not a blizzard. The falling snow's
    //                veil is lit as if the sun reached all of it, so toward the sun a thick one is a white wall in
    //                front of the cloud that sheds it. A workaround, asked of the open air as R10 (c);
    //   grade        the camera set for the sunlit snow and the shade let go dark, as a winter photograph against
    //                the light is: the curve steeper (contrast 1.8: 1.7 before the foreground's crags, whose shade
  //                beside lit snow wanted the deeper toe) with its ceiling at 4 white cards (sunlit snow
    //                and the glow round the sun reach it; at 6 they stayed grey under it), half a stop under
    //                the open air's meter (which already closes for lying snow; a third of a stop of it takes back
    //                what the cut sky fill, PY_SHADE, opens the meter by); saturation 0.95, warmth -0.02 (the cold
    //                shade's blue kept against the low sun's warmth). On the gate seen with the sun behind the camera the darkest twentieth of the frame
    //                went from 53 to 26 (of 255) and the brightest twentieth from 189 to 205, the middle kept (152 to
    //                145): the shade under eaves and in the masonry's joints dark beside lit snow.
    // All by eye, on the open air's high tier, against the sunward and the down-sun views of the wall and the
    // reference frames (a low sun behind thin cloud, the land stepping back into mist, deep shade beside lit snow).
    // 'siegesnowhazy': the same showers in the hazier, darker sky the gate views had before the sunward work (the
    // open air's own flurries haze: 14 km in its 900 m layer, and 4 km in the thick of a shower), kept to be compared
    // with the default, which it does not replace (the place's weather `hazy`).
    // The other hours and the overcast day (the place's `dawn`, `morning`, `late`, `overcast`), each a weather of
    // its own over the same showers or the open air's snow, set by eye against the default's views:
    //   siegedawn      clear after the night's snow, no shower: a still, cold morning after a clear night, when
    //                  the air chilled on the snow lies in the valley with the night's ice haze in it (a radiation
    //                  inversion, the valley mist of a still dawn: 1.2 km of sight in a 60 m layer, `fine` 0.1
    //                  for its droplets and ice crystals, which whiten every colour alike: approximate), so the
    //                  near hills step back into it while the sky over it is clear; a broken deck of thin cloud
    //                  (0.28, slabs: deck 0.8) whose gaps let the low sun down in shafts through the mist (the
    //                  cloud's rays, townkit/beams.js); a glare a little stronger and wider than the default's
    //                  for the denser mist (2.5, 8 degrees), the camera's balance for the shade the gate stands in
    //                  (warmth -0.14: the low sun comes through orange and the mist it lights would be brown on a
    //                  daylight balance, where the references' mist is white), the same steep curve, two fifths of
    //                  a stop down (PY_SHADE's share of it as for the default);
    //                  The mist's own colour (`tint`, PY_MIST) and a narrower glare (2.8, 6 degrees): see PY_MIST;
  //   siegemorning   the default's pale sky and its showers, with the higher sun (unchanged by the glare work);
    //   siegelate      the default's showers thinned, the sun low and yellowing (its colour is the open air's own,
    //                  worked from the air it comes through) behind a haze of 4 km in a 150 m layer (the day's
    //                  snow haze settling as the air cools toward evening, `fine` 0.6), the glare a little stronger
    //                  for the longer path (2.5, 7 degrees), the camera a little warmer and two fifths of a stop down;
    //   siegeovercast  a grey snowy day: the open air's driving snow ('snow') eased to steady light snow (2.5 km of
    //                  sight, against its 700 m: the gate still reads across the field; approximate for light snow),
    //                  less wind, the lid lighter underneath.
    weathers: { snow: 'siegesnow', dawn: 'siegedawn', morning: 'siegemorning', late: 'siegelate', overcast: 'siegeovercast', hazy: 'siegesnowhazy', night: 'siegenight', bare: 'clear' },
    first: 'snow',
    own: {
      siegesnow: ['flurries', { label: 'Snow showers on the wall', grade: { contrast: 1.55, white: 4, saturation: 1.0, warmth: 0.0, ev: -0.35, split: 0.2 }, cover: 0.32, deck: 0.7, sun: 1, gloom: 0.1, fine: 0.3, visibility: 1800, hazeHeight: 70, glare: [2.2, 9], shafts: 1.8, fall: { kind: 'snow', share: 1, under: [0.04, 0.16], least: 0.3, thick: 12000 } }],
      siegedawn: ['flurries', { label: 'Clear morning on the wall', grade: { contrast: 1.8, white: 4, saturation: 0.92, warmth: -0.14, ev: -0.4 }, cover: 0.28, deck: 0.8, sun: 1, gloom: 0, fine: 0.1, visibility: 1200, hazeHeight: 60, glare: [2.8, 6], tint: PY_MIST, wind: 0.5, gust: 0.05, fall: null }],
      siegemorning: ['flurries', { label: 'Mid-morning on the wall', grade: { contrast: 0.95, saturation: 0.95, warmth: 0, ev: 0.1 }, cover: 0.26, deck: 0.6, sun: 1, gloom: 0, fine: 1.6, visibility: 35000, hazeHeight: 800, fall: { kind: 'snow', share: 1, under: [0.04, 0.16], least: 0.12, thick: 12000 } }],
      siegelate: ['flurries', { label: 'Late afternoon on the wall', grade: { contrast: 1.75, white: 4, saturation: 0.95, warmth: 0.05, ev: -0.4 }, cover: 0.25, deck: 0.7, sun: 1, gloom: 0.1, fine: 0.6, visibility: 4000, hazeHeight: 150, glare: [2.5, 7], fall: { kind: 'snow', share: 1, under: [0.04, 0.16], least: 0.06, thick: 12000 } }],
      siegeovercast: ['snow', { label: 'Overcast, light snow on the wall', grade: { contrast: 1.2, saturation: 0.88, warmth: -0.02, ev: 0.3 }, gloom: 0.15, visibility: 2500, hazeHeight: 800, wind: 1.1, gust: 0.1 }],
      // (The moonless night under smoke: PY_NIGHT.)
      siegenight: ['snow', { label: 'Night of a young moon, smoke in the streets', ...pyNightWeather }],
      siegesnowhazy: ['flurries', { label: 'Snow showers on the wall, hazier sky', grade: { contrast: 1.34, saturation: 0.92, warmth: -0.01, ev: -0.9 }, cover: 0.5, sun: 1, gloom: 0.85, visibility: 14000, fall: { kind: 'snow', share: 1, under: [0.04, 0.16], least: 0.12, thick: 4000 } }],
    },
  };
  // (Moved (`shift`): what the open air and the snow's lie are told in the world's frame, moved with the place.)
  if (dx || dz) {
    const { height, openings, litAt, days } = air.description;
    days.siegenight.openings = days.siegenight.openings.map((opening) => ({ ...opening, at: [opening.at[0] + dx, opening.at[1], opening.at[2] + dz] }));
    Object.assign(air.description, {
      height: (x, z) => height(x - dx, z - dz),
      openings: openings.map((opening) => ({ ...opening, at: [opening.at[0] + dx, opening.at[1], opening.at[2] + dz] })),
      litAt: [litAt[0] + dx, litAt[1], litAt[2] + dz],
    });
    lay.lay.min = [lay.lay.min[0] + dx, lay.lay.min[1] + dz];
  }
  root.userData.lay = lay.lay;
  root.userData.scattered = scattered;
  // Holding more or fewer districts in full once built: a district let go is freed and drawn as its skyline (cheap,
  // at once); one taken up is drawn on its own as it was with the rest (pyDrawPlace with it alone held: the same seeded
  // drawing, the lie already baked) and meshed, its skyline then dropped. The solids are the whole place's whatever is
  // held (pyongyangSolids): walking through a gate never meets a missing floor.
  const freeDistrict = (id) => {
    if (!held.has(id)) return;
    near.drop(id);
    meshes.userData.drop(id);
    meshes.userData.put(`${id}:skyline`, tkMeshes(pySkyline(id), materials, { tier, wideCasts: true }));
    held.delete(id);
  };
  // (A district built while he walks sends its meshes to the graphics card a lot at a time before it is shown:
  // pyUploadSteps.)
  const uploader = new THREE.Group();
  uploader.name = 'pyongyang-uploading';
  root.add(uploader);
  // The near detail (townkit/near.js): each held district's, and the backdrop's, made a block at a time where he comes
  // near in the roam (its blocks within PY_NEAR.build of the eye, let go past PY_NEAR.keep, drawn within PY_NEAR.show),
  // or all of it at once for a battle (shown as the kit shows a block's fine detail). Its meshes stand apart from the
  // districts' (in 'pyongyang:near'), are never the baked shadow's casters, and are sent to the graphics card a lot at a
  // time as a district is (pyUploadSteps).
  const nearGroup = new THREE.Group();
  nearGroup.name = 'pyongyang:near';
  meshes.add(nearGroup);
  const near = tkNearLayer({
    cell: TK_PLACE.block,
    config: PY_NEAR,
    meshOf: (batch) => tkNearMesh(batch, materials),
    group: () => new THREE.Group(),
    attach: (made) => nearGroup.add(made),
    upload: function* (made) {
      if (kept.view?.renderer) yield* pyUploadSteps(made, uploader, kept.view.renderer);
    },
    free: (made) => {
      made.parent?.remove(made);
      made.traverse((object) => object.geometry?.dispose());
    },
  });
  for (const [part, recorder] of recorders) near.add(part, recorder);
  recorders.clear();
  const buildDistrict = function* (id, { now = true } = {}) {
    if (held.has(id) || id === 'E') return meshes.userData.parts.get(id) ?? null;
    const recorder = tkgNearRecorder();
    const one = pyBlocks(tier, new Set([id]), { backdrop: false, record: () => recorder });
    // (Its moving things are the first build's: those of this drawing are not kept.)
    yield* pyDrawPlace(one, null, plan, tier, pyStirFor(tkStir(3)), () => lay);
    const made = yield* tkMeshesSteps(one.districts[id], materials, { tier, every: now ? Infinity : PY_UPLOAD.meshes });
    // (Given up half way, the stream no longer wanting it: what was sent to the graphics card is let go.)
    let done = false;
    try {
      if (!now && kept.view?.renderer) yield* pyUploadSteps(made, uploader, kept.view.renderer);
      done = true;
    } finally {
      if (!done) made.traverse((object) => object.geometry?.dispose());
    }
    meshes.userData.put(id, made);
    meshes.userData.drop(`${id}:skyline`);
    held.add(id);
    near.add(id, recorder);
    return made;
  };
  const holdDistricts = function* (ids) {
    const want = new Set(ids.filter((id) => id !== 'E'));
    for (const id of PY_DISTRICTS.ids) if (held.has(id) && !want.has(id)) freeDistrict(id);
    for (const id of PY_DISTRICTS.ids) {
      if (held.has(id) || !want.has(id)) continue;
      yield* buildDistrict(id);
      yield;
    }
    // (Held for a battle: the near detail of what is held, all of it, now.)
    if (near.mode === 'all') yield* near.allSteps();
  };
  // The roam's districts streamed (levelmode/sectionstream.js, PY_STREAM): what he stands in and what lies within
  // reach of a gate ahead built a few milliseconds a frame, what lies behind let go to its skyline. He never waits at a
  // gate (the user's call, 2026-11-25): the ground, the solids and the skyline are always there, and the detail fills in.
  let stream = null;
  let streamedAt = null;
  const graph = sectionGraph({ sections: pyDistrictSections() });
  const startStream = () => {
    stream = createSectionStream({ graph, build: (id, { now }) => buildDistrict(id, { now }), free: freeDistrict, config: PY_STREAM });
    for (const id of held) stream.adopt(id, meshes.userData.parts.get(id));
  };
  const stopStream = () => {
    // (What it held stays held: the use that stops it says what it wants, holdDistricts.)
    stream = null;
  };
  // (The baked shadow by the texel the whole town had at 4096, 8.5 cm, over what is held: PY_SHADOW_TEXEL.)
  const kept = tkKeep(root, meshes, { look: PY_LOOK, sun: PY_LIGHT.sun, shadow: 0.6, sky, key, tier, shadowTexel: PY_SHADOW_TEXEL, mirrorAt: [-20 + dx, 1.6, dz], lay, north: [0, -1], air, stir: moved.tick, weather: (view) => ({ ...(PYONGYANG_WEATHER[view.weather?.town?.name] ?? PYONGYANG_WEATHER.snow), ...(view.weather?.town ?? null) }) });
  const keptTick = root.userData.tick;
  let shadowOf = meshes.userData.version;
  root.userData.tick = (time) => {
    keptTick(time);
    slaughter.tick();
    // (A district taken up is thrown into the baked shadow by keptTick on the next frame, 4 to 8 ms on an M1 Pro: that
    // frame builds nothing more, so the two are never one frame's work.)
    const baking = shadowOf !== meshes.userData.version;
    shadowOf = meshes.userData.version;
    const view = kept.view;
    // (The near detail by where the eye is, in the place's own frame; on the low tier, which never shows it, none is held.)
    const fine = tier !== 'low' && tkTier() !== 'low';
    if (!view || !root.visible) return;
    near.update(fine ? [view.camera.position.x - dx, view.camera.position.z - dz] : [Infinity, Infinity]);
    if (root.userData.detailFocus) near.detail(root.userData.detailFocus, TK_PLACE.near, fine);
    // (Where his man stands: main.js drawWorld's `focusAt`; not the camera's eased target, which starts where the last
    // view left it.)
    const focus = view.focusAt;
    let spent = 0;
    if (stream && focus) {
      const [x, z] = [focus[0] - dx, focus[2] - dz];
      const dt = streamedAt === null ? 0 : Math.min(0.25, time - streamedAt);
      streamedAt = time;
      const here = pyDistrict(x, z);
      stream.update(dt, { position: [x, focus[1] ?? 0, z], active: here === 'E' ? [] : [here] });
      if (!baking) spent = stream.pump();
    }
    // (The near detail made in what the districts' building left of its slice of the frame: the two together never
    // take more of a frame than the stream's own urgent slice.)
    if (!baking && near.mode === 'stream') near.pump(null, spent);
  };
  root.userData.districts = { held: () => [...held], hold: holdDistricts, stream: () => stream?.stats() ?? null, near: () => near.stats(), nearLayer: near };
  // (A use: what it holds at once, behind the loading screen; the roam then streams the rest as he walks.)
  root.userData.holdFor = function* (use) {
    const roam = pyHoldFor(use, key) === PY_HOLDS.roam;
    if (!roam) stopStream();
    near.setMode(roam ? 'stream' : 'all');
    yield* holdDistricts(pyHoldFor(use, key));
    if (roam && !stream) startStream();
  };
  // (Built for the roam, it streams from the first frame: render.js asks holdFor only of a place already built. Built
  // for a battle, the near detail of all it holds is made now.)
  if (!hold && pyHoldFor(arena, key) === PY_HOLDS.roam) {
    startStream();
    // (And the near detail where the roam begins, made behind the loading screen: PYONGYANG_PLACE.start.)
    yield* near.ensureSteps([t.start.at[0], t.start.at[2]]);
  } else {
    near.setMode('all');
    yield* near.allSteps();
  }
  root.userData.dispose = () => {
    materials.dispose();
    lay.textures.a.dispose();
    lay.textures.b.dispose();
    for (const each of boards) {
      each.material.map.dispose();
      each.material.dispose();
      each.geometry.dispose();
    }
  };
  return root;
}

/** The ground's height anywhere on the walked fields (tests; hooks). */
export const pyongyangGround = (x, z) => (z > PYONGYANG_PLACE.outside.z[1] ? tkFieldAt(pyongyangPlan().south, x, z) : x <= pyWall().x ? tkFieldAt(pyongyangPlan().outside, x, z) : tkFieldAt(pyongyangPlan().inside, x, z));
