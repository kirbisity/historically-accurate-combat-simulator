// Hair that swings (photo faces): chains of nodes hung from the head (hairmass.js gives them: a ring of them round the
// head for a hang, one for each ponytail, rope and ringlet), simulated in the world as position-based strands. Each
// substep a node is first moved on by what speed it has, by gravity and by the wind, and bent back a little towards the
// shape it was cut to (its rest, carried round by the head: a stiffness strongest at the root that fades to the tips);
// then its constraints are solved together, a few times over:
//
//   - its link's length (set from the node above: a strand does not stretch);
//   - its fold (a bundle of hair cannot hinge on itself: no node nearer the node two above it than a bend allows, and
//     the first link no further round from the way it grows out of the scalp), which is what keeps a lock from being
//     laid back over the crown and left standing there;
//   - a hang's width (neighbouring chains of the ring held near their rest spacing, both ways: one sheet);
//   - what it lies on, in the order that says who gives way: the limbs first, then the trunk, shoulders and neck, the
//     head last (so hair between a glove and the head ends on the head), each with the node's own thickness (the layer
//     it stands for: a sheet's depth, a plait's or a ringlet's radius), and with friction where it touches.
//
// A length pass closes the substep, so nothing that pushed it has stretched it.
//
// What it lies on: the body as render.js fits it to the man as he is drawn (hairBodyColliders: about each of a few bones'
// axes, and about a point in his chest for the shoulders and upper back, a small table of how far his posed skin and
// what he wears stand from it each way), and the head by a table of its own mesh (how far its surface stands from its
// centre each way).
// A contact moves hair, it does not throw it: a node put out of a collider keeps none of the push as speed, only as much
// of the collider's own motion as hair is carried with (HAIR_SWING.carry). Its friction is Coulomb's, done on positions
// in the collider's own moving frame: what it would slip along the surface in a substep is undone while that is less
// than `static` times how far it was pressed in (it lies where it is, and is carried by a man who walks), and cut by
// `kinetic` times that when it is more.
//
// The drawn hair is where the chains are and nowhere else: each vertex is the blend of its two chains at its depth, and
// its offset from them as it was cut, turned as the chains have turned there (a hang's chain turns with its link and
// with its neighbours either side, so the locks stay on the sheet's outer face). No vertex is moved on its own.
//
// How each chain swings comes from what the hair on it physically is (its `matter`: how it is bound, how thick, its
// texture) and how long it hangs, by one rule (HAIR_SWING.rule, hairSwingOf): its stiffness from how its bending
// stiffness stands to its own weight's lever (a cantilever's gravity-bending number), its damping from the strands
// rubbing, the wind it catches from its drag over its mass. Loose long hair is the softest and catches the most air; a
// plait is a heavy rope that bends as one; a curl springs; a knot and cropped hair have no chain and do not move.
//
// The wind is the place's (clothwind.js AIR_NOW: the same air the banners fly in, gusting), less the hair's own speed
// through it (a man running drags his hair back), with a flutter on it that quickens as the wind rises.
//
// Cheap: a few hundred nodes a head, each against the colliders its chain can reach, no allocation a frame, one pass
// over the hair's vertices with no collision in it; only for the fighters drawn in full (a crowd's heads have no hair
// geometry), and off under a helmet unless something hangs below it.

/* global THREE */

import { AIR_NOW } from './clothwind.js';

export const HAIR_SWING = {
  // Bend back towards the rest shape, per substep (0..1), at the root; the tips keep `tipShare` of it (they swing freely).
  stiffness: 0.12,
  tipShare: 0.25,
  // Velocity lost per substep (air and the strands rubbing): a long hang settles in about a second, as real hair does.
  damping: 0.05,
  gravity: 9.81,
  // How hard a blow to the head throws the hair (m/s at the tips).
  hitShare: 1.6,
  // Two substeps a frame at 60 fps (a long hang's tip moves a link's length a frame on a fast turn: one step overshoots).
  substeps: 2,
  maxStep: 1 / 30,
  // Times the constraints are solved over a substep: at four a node pushed by two colliders at once (a shoulder and the
  // neck) has settled between them and its link is within a per cent of its length before the closing length pass.
  iterations: 4,
  // How much of a link's correction the node above takes (half: the two are of one weight).
  shared: 0.5,
  // The closing length pass sets each node from the one above; that much of the move is given back to the one above as
  // speed (Müller and others, Fast Simulation of Inextensible Hair and Fur, 2012: without it the pass feeds the chain
  // energy at every step and its end cracks like a whip; at 0.9 a chain towed at 2 m/s trails at a steady slant and
  // comes back to hang without swinging past, whether it has six nodes or eleven: tools/hairstyles/towtest.js).
  drawBack: 0.9,
  // A hang's chain stands for a sheet of hair this thick (m, its half-depth and the sag of the drawn surface between two
  // nodes lying on a shoulder: the sheet lies on the skin, not in its plane).
  sheet: 0.012,
  // A piece's chain (a plait, a rope, a ringlet) is as thick as it is drawn, between these (m).
  piece: [0.004, 0.03],
  // (Its radius is this many times the mean distance of its vertices from it: a ringlet's coil and a plait's lobes stand
  // out past their mean, and at the mean their outer halves lay in the neck.)
  pieceFull: 1.5,
  // The fold a bundle of hair allows: the distance from a node to the node two above it is no less than this share of
  // the two links between them (`link`: 0.5, a bend of 120 degrees at a node: it cannot lie back along itself, and it can
  // still hang over a raised arm; at 0.82, 70 degrees, a chain over an arm was pushed into it by its fold and out by the arm
  // every substep and never lay still), and the same for the first link against the way it leaves the scalp (`root`:
  // 0.77, 80 degrees: it does not lie back over where it grows).
  fold: { link: 0.5, root: 0.77 },
  // Hair that has come to rest sleeps: a chain none of whose nodes has gone further than `drift` (m) from where it was
  // `frames` ago, on a head and colliders that have not moved by `still` (m, in all) nor been blown on harder than `air`
  // (m/s), is left where it lies, unsolved, until one of those moves, the air rises or it is thrown. (Solved on, a
  // chain lying on two things at once is put a fraction of a millimetre into the one by its links and out by the other
  // every substep; it goes nowhere, and trembles.)
  sleep: { drift: 0.002, frames: 30, still: 0.002, air: 0.3 },
  // Neighbouring chains of a hang no further apart than `spread[1]` of their rest spacing nor nearer than `spread[0]` (the
  // strands between them are one sheet: it stretches a little, and gathers where it is drawn over a shoulder, but not
  // through itself; held apart at half, hair gathered on a shoulder was pushed off it again); only between chains
  // of nearly one length (`alike`: a hime's side locks are cut apart from the long back and swing apart from it).
  spread: [0.2, 1.2],
  // (`alike` 0: every pair of the same count is held. It was 0.75, the shorter no less than three quarters of the longer;
  // the value was lost from here on 2026-11-28 while the code went on reading it, so every pair has counted as alike
  // since. Put back at 0.75 on 2026-11-29, long hair's short front locks, let go by the sheet, stood over the crown with
  // the head still for a quarter of a second, 18 frames of a bout against 1: left at what the code has been doing.)
  alike: 0,
  // Where the body stands between two neighbouring chains of a hang (the point midway between their nodes is in a
  // collider: one has fallen before a shoulder and the other behind it) the sheet is parted there: the two are not held
  // together, and what is drawn between them goes each with its own chain alone (hairmass.js draws the sheet in two
  // there, hairlocks.js gives each lock to one chain), eased over by `parting` a frame: the hair divides over the
  // shoulder and shows a gap, as hair does (held as one sheet, it was drawn through it).
  parting: 0.3,
  // How much of a chord's sag what is drawn between two chains lying on one thing is lifted by (1: a circle's; a little
  // over, the body's rounds being tighter between two nodes than their two ways out say).
  chord: 1.5,
  // A vertex gone over to one chain is drawn no further from its root than the hair between them is long, but for this
  // slack (3%: what a waved lock gains pulled straight).
  slack: 1.03,
  // Hair's friction on what it lies on (skin and smooth cloth): it holds until what would slide it is more than `static`
  // of what presses it (0.6: it lies on a slope of up to 30 degrees, a trapezius's; at 0.35 hair that had come to rest on a
  // shoulder crept down it at a few centimetres a second and fell off seconds later), and then rubs by `kinetic` of that
  // (half: once it goes it goes, it does not creep).
  friction: { static: 0.6, kinetic: 0.3 },
  // A limb that moves more than `share` of its own furthest reach in a substep (a glove thrown, an arm whipped up: some
  // 4 cm of a glove's 9) is met along the hair's way past it, in steps that long and at most `steps` of them, not only
  // where the hair is when the substep ends (sweep).
  sweep: { share: 0.45, steps: 4 },
  // A collider further than this (m) from a node the first time a substep's constraints are solved is not asked the other
  // times (a node moves a few millimetres between them; the body's nine colliders asked of every node every time were
  // most of a long head's cost).
  skip: 0.02,
  // The speed a node that lay on something the substep before loses in a substep, in place of its chain's own damping:
  // what slows hair that slides is what it slides on. (Damped as in the air, at seven per cent a substep, hair thrown
  // over a shoulder slid back off it at a crawl, ten or twenty centimetres a second for a second or two.)
  rubbing: 0.02,
  // Whether what lies held on something is held through the closing length pass as well (close).
  holdAtRest: true,
  // (2%: under a millimetre of a link, the pull a resting node's friction stands against; the whole strand's stretch
  // stays under the gate's 5%.)
  restGive: 0.02,
  // However hard it is pressed, the rub moves a node no more than as if pressed in this far (m) in a substep: hair is
  // light, and a glove driven up the cheek slides under it rather than carrying it up over the head.
  press: 0.003,
  // The most of a collider's own speed (m/s) a node it has pushed is left with: hair on the back of a man who walks is
  // carried with him; a fist's speed is not given to it (the strands part round it and fall back).
  carry: 1,
  // The head's surface for the hair: its mesh's vertices sorted by the way they lie from its centre, `lat` by `lon`
  // (15 degrees each way: the ears and the jaw are in it, a nostril is not).
  head: { lat: 13, lon: 24 },
  // Wet hair (`wet` 0..1 on the swing, set by wetview.js): the water's weight is several times the hair's own, so the cut
  // no longer holds it up (`stiffness` × this at wet through: it hangs straight down); the strands stick to each other and
  // move as one damp mass that does not swing on (`damping` × this); and they stick to what they touch: a node within
  // `reach` (m) of the head or the body is drawn onto it by `cling` a substep and loses its speed there, so wet hair lies
  // to the skull and the neck instead of standing off them.
  wet: { stiffness: 0.25, damping: 5, cling: 0.3, reach: 0.09 },
  // Hair that begins (a man made, set down anew, a helmet come off) begins as it was cut, and the cut knows nothing of his
  // body: a long hang's strands run down through his shoulders. Each node that begins inside the body is drawn out of it
  // the way its own strand runs from the head as cut (level: backwards for hair cut to fall down the back, forwards for a
  // lock cut to lie on the chest), `step` (m) at a time for at most `reach`: the hair begins lying on the side of the
  // shoulder it was cut to fall on, as hair combed there lies. (Put out of the body by the shortest way, as a node that
  // meets it later is, they came out of the shoulder's top, upwards and outwards, and friction held them there: long hair
  // at rest lay along the tops of the shoulders out to the upper arms, drawn out sideways like wings, and its columns by
  // the temples were drawn back off the face after it.)
  comb: { step: 0.01, reach: 0.25 },
  // A head moved more than this in one frame (m; a sprint's head moves 0.15 m a frame at 30 fps) was placed, not moved.
  jump: 0.4,
  // The rule each chain's swing comes from (hairSwingOf), from what its hair is: `bound` how it is held (loose; gathered
  // below a tie, a tail; plaited; a loc, felted; a ribbon, silk), its `thickness` (m: a sheet's depth, a plait's or rope's
  // width) and `texture`, and the length it hangs free.
  rule: {
    // Keratin's density (kg/m³), air's, and a lock's drag coefficient across the wind.
    density: 1300,
    air: 1.2,
    drag: 1.1,
    // How much of a bundle's volume is hair (the rest air between strands): loose hair lies open, a tail is drawn together, a
    // plait is packed, a loc is felted solid. A ribbon is its cloth (packing 1, its thickness the silk's: ribbonThickness).
    packing: { loose: 0.25, gathered: 0.45, plait: 0.7, loc: 0.8, ribbon: 1 },
    ribbonThickness: 0.0003,
    silk: 1350,
    // How far the strands bend as one solid (a share of a solid rod's stiffness, against loose hair's): a tail's strands
    // slide past one another below the tie (it swings more freely than loose hair of its length); a plait's are locked by the
    // crossings and bend as one rope; a loc is felted through; silk has next to no stiffness at its thinness.
    bind: { loose: 1, gathered: 0.02, plait: 3, loc: 3, ribbon: 0.0005 },
    // Each texture: how much more it holds its shape (a curl is a spring: curly and coiled hair stand off the head and spring
    // back) and how much more it is damped (curled strands catch on each other).
    texture: { straight: { hold: 1, damp: 1 }, wavy: { hold: 1.3, damp: 1.2 }, curly: { hold: 2, damp: 1.6 }, coily: { hold: 3.5, damp: 2.2 } },
    // The reference the rest is fitted to: loose straight hair hanging 30 cm, a 5 mm sheet, whose gravity-bending number is
    // `bending`, giving it a stiffness of 0.006 a substep: a pull back to its cut of about 1.2 Hz, near its pendulum's (a
    // 30 cm lock swings at about 0.9 Hz by gravity alone, the cut holding it a little), so a 5 m/s breeze's drag (about 10 m/s²
    // on such a sheet, hairSwingOf `drag`) lays it well out and its gusts make it stream and flutter. (Fitted first at 0.07,
    // against film of a turn: a 5 Hz pull to the cut that held long hair to within a centimetre of its rest in any wind; at
    // 0.012 its tips moved 13 cm in a 5 m/s wind, measured by tools/hairstyles/windprobe.js, too little to see.)
    reference: { length: 0.3, thickness: 0.005, bending: 0.03 },
    // The stiffness per substep runs from `soft` (the gravity-bending number near nothing: it hangs) to `firm` (a short stiff
    // lock that holds its cut and only bounces), as B / (1 + B).
    // (`firm` 0.15: a jaw-length bob's ends still lift a little in a fresh breeze; at 0.25 they stood still.)
    soft: 0.002,
    firm: 0.15,
    // (Loose hair at 0.07: thrown at 1.6 m/s it is under 6 cm/s within a second and a half; at 0.04 it took two to three.)
    // Velocity lost per substep to the strands rubbing (loose hair settles in about a second; a plait or a loc settles in about
    // the same, its strands working against each other as it bends (at 0.018 a queue flailed like a whip in a gusting
    // breeze); a ribbon is damped by the air, not by itself).
    friction: { loose: 0.07, gathered: 0.03, plait: 0.05, loc: 0.05, ribbon: 0.012 },
    // How much of the root's bend the tip keeps (the tips swing freely; a plait bends as one; a ribbon's end flies).
    tipShare: { loose: 0.25, gathered: 0.1, plait: 0.35, loc: 0.3, ribbon: 0.05 },
  },
  // The flutter on the wind a lock feels (turbulence in the air near a body): `share` of the wind's speed along it and
  // `across` across, at a rate rising with the wind (`hz` per m/s, plus `still` Hz), each chain in its own phase; so a light
  // gusting breeze stirs loose hair without a storm. A lock flutters a few times a second in a fresh breeze.
  flutter: { share: 0.35, across: 0.3, hz: 0.45, still: 0.4 },
};

/**
 * A chain's swing from what its hair is (HAIR_SWING.rule): `matter` { bound, thickness (m), texture, volume }, `length` the
 * length it hangs (m). Its stiffness (per substep, 0..1) from its gravity-bending number B = E I / (w L³): for a bundle of
 * width d, packing φ and binding share β, I/w goes as β d² / φ, so B = B_ref β (d / d_ref)² (φ_ref / φ) (L_ref / L)³ times the
 * texture's hold; its damping from the strands' friction (times the texture's); its drag (per m, the wind's acceleration
 * over the square of the air's speed past it) ½ ρ_air C_d / (ρ φ d).
 */
export function hairSwingOf(matter, length) {
  const rule = HAIR_SWING.rule;
  const bound = rule.packing[matter.bound] ? matter.bound : 'loose';
  const texture = rule.texture[matter.texture] ?? rule.texture.straight;
  const packing = rule.packing[bound];
  const thickness = bound === 'ribbon' ? rule.ribbonThickness : Math.max(1e-4, matter.thickness);
  const { reference } = rule;
  const bending = reference.bending * rule.bind[bound] * texture.hold
    * ((bound === 'ribbon' ? matter.thickness : thickness) / reference.thickness) ** 2
    * (rule.packing.loose / packing) * (reference.length / Math.max(0.01, length)) ** 3;
  return {
    stiffness: rule.soft + (rule.firm - rule.soft) * (bending / (1 + bending)),
    damping: rule.friction[bound] * texture.damp,
    tipShare: matter.volume ? 1 : rule.tipShare[bound],
    drag: (0.5 * rule.air * rule.drag) / ((bound === 'ribbon' ? rule.silk : rule.density * packing) * thickness),
  };
}

/**
 * The head's surface for the hair (local space): how far it stands from `head.centre` each way, a table `lat` by `lon`
 * (HAIR_SWING.head) read between its entries. From the head's own mesh where it is given (`head.positions`: each vertex
 * raises the four entries round its direction, so the table is an outer envelope of the drawn head, whichever head model
 * drew it; what lies below the chin is the neck's, the body's colliders'), else from the ellipsoid (`head.radii`).
 */
function hairHeadTable(head) {
  const { lat: rows, lon: columns } = HAIR_SWING.head;
  const table = new Float32Array(rows * columns);
  const { centre } = head;
  const raise = (row, column, value) => {
    const i = Math.max(0, Math.min(rows - 1, row)) * columns + ((column % columns) + columns) % columns;
    if (value > table[i]) table[i] = value;
  };
  const positions = head.positions;
  if (positions && positions.length) {
    for (let i = 0; i < positions.length; i += 3) {
      if (positions[i + 1] < head.face.bottom) continue;
      const x = positions[i] - centre.x;
      const y = positions[i + 1] - centre.y;
      const z = positions[i + 2] - centre.z;
      const distance = Math.hypot(x, y, z);
      if (distance < 1e-6) continue;
      const row = (Math.asin(y / distance) / Math.PI + 0.5) * (rows - 1);
      const column = (Math.atan2(z, x) / (2 * Math.PI) + 0.5) * columns;
      for (const r of [Math.floor(row), Math.floor(row) + 1]) for (const c of [Math.floor(column), Math.floor(column) + 1]) raise(r, c, distance);
    }
  } else {
    const [front, back, ay, az] = head.radii;
    for (let row = 0; row < rows; row += 1) {
      for (let column = 0; column < columns; column += 1) {
        const lat = (row / (rows - 1) - 0.5) * Math.PI;
        const lon = (column / columns - 0.5) * 2 * Math.PI;
        const x = Math.cos(lat) * Math.cos(lon);
        const y = Math.sin(lat);
        const z = Math.cos(lat) * Math.sin(lon);
        table[row * columns + column] = 1 / Math.sqrt((x / (x > 0 ? front : back)) ** 2 + (y / ay) ** 2 + (z / az) ** 2);
      }
    }
  }
  let most = 0;
  for (const value of table) most = Math.max(most, value);
  /** How far the head's surface stands from its centre towards (x, y, z), `distance` long. */
  const reach = (x, y, z, distance) => {
    const row = (Math.asin(Math.max(-1, Math.min(1, y / distance))) / Math.PI + 0.5) * (rows - 1);
    const r0 = Math.min(rows - 2, Math.floor(row));
    const fr = row - r0;
    const column = (Math.atan2(z, x) / (2 * Math.PI) + 0.5) * columns;
    const whole = Math.floor(column);
    const fc = column - whole;
    const c0 = ((whole % columns) + columns) % columns;
    const c1 = (c0 + 1) % columns;
    const upper = table[r0 * columns + c0] * (1 - fc) + table[r0 * columns + c1] * fc;
    const lower = table[(r0 + 1) * columns + c0] * (1 - fc) + table[(r0 + 1) * columns + c1] * fc;
    return upper * (1 - fr) + lower * fr;
  };
  return { table, most, reach };
}

// A collider's numbers for a substep, flat (HAIR_COLLIDER_STRIDE each): its axis from `a` (0-2) by `w` (3-5), w's length
// squared (6), the two directions across it its table turns from (7-9, 10-12), how far its ends and those directions move
// in the substep (13-15 a, 16-18 b, 19-21, 22-24), its furthest reach (25), and the further of its two ends' moves in the
// substep (26).
const HAIR_COLLIDER_STRIDE = 27;
const HAIR_COLLIDER_MOST = 24;

/**
 * Swing for a head's hair meshes (children of the head's group, in its space; each geometry's `userData.swing`: per vertex
 * chain a, chain b, b's share, how far down) on `chains` (local rest points, root first; `matter`, what its hair is;
 * `ring`: one of a hang's chains, with its `sector` of `sectors` round the head; `shell`: a volume's, which springs and
 * does not collide; `ahead`: how far forward of its rest a node may swing; optional `stiffness`, `tipShare`, `damping`).
 * `head`: the head in local space (hairmass.js headEllipsoid: `centre`, `radii`, its mesh's `positions`, the `face` box
 * hair cut behind it stays out of). Null when nothing hangs. `update(dt, group, colliders)` each frame (`colliders`:
 * render.js hairBodyColliders); `kick(direction, speed)` throws it.
 */
export function buildHairSwing(meshes, chainSpecs, head) {
  const config = HAIR_SWING;
  if (!chainSpecs.length) return null;
  const face = head.face;
  const centre = head.centre;
  const skull = hairHeadTable(head);
  const chains = chainSpecs.map((spec, index) => {
    const count = spec.rest.length;
    const rest = new Float32Array(count * 3);
    spec.rest.forEach((p, k) => rest.set([p.x, p.y, p.z], k * 3));
    const segments = new Float32Array(count);
    let length = 0;
    for (let k = 1; k < count; k += 1) {
      segments[k] = spec.rest[k].distanceTo(spec.rest[k - 1]);
      length += segments[k];
    }
    // The nodes cut behind the face (most): kept behind it. (A fringe hangs in front of the brow and is left there.)
    const behind = spec.rest.map((p) => p.x < face.x);
    // The least a node lies from the node two above it (HAIR_SWING.fold; never more than it was cut with), and for the
    // first from a point one link behind the root, the way the hair leaves the scalp.
    const fold = new Float32Array(count);
    if (count > 1) fold[1] = config.fold.root * 2 * segments[1];
    for (let k = 2; k < count; k += 1) fold[k] = Math.min(config.fold.link * (segments[k] + segments[k - 1]), 0.98 * spec.rest[k].distanceTo(spec.rest[k - 2]));
    // How far off the head's surface each node was cut (it is never asked to stand further off it than that).
    const gap = new Float32Array(count);
    spec.rest.forEach((p, k) => {
      const distance = Math.hypot(p.x - centre.x, p.y - centre.y, p.z - centre.z);
      gap[k] = distance > 1e-6 ? distance - skull.reach(p.x - centre.x, p.y - centre.y, p.z - centre.z, distance) : 0;
    });
    // Its swing from what its hair is and how long it hangs (hairSwingOf; the head's group is at the body's own scale, so
    // the rest's lengths are metres); a spec's own numbers, if given, over it.
    const swing = spec.matter ? hairSwingOf(spec.matter, length) : { stiffness: config.stiffness, tipShare: config.tipShare, damping: config.damping, drag: 0 };
    return {
      index, count, rest, segments, length, behind, fold, gap, ring: Boolean(spec.ring), shell: Boolean(spec.shell), ahead: spec.ahead, matter: spec.matter ?? null,
      sector: spec.sector ?? index, sectors: spec.sectors ?? 0, left: null, right: null, spacing: null,
      stiffness: spec.stiffness ?? swing.stiffness, tipShare: spec.tipShare ?? swing.tipShare, damping: spec.damping ?? swing.damping, drag: swing.drag,
      // Its flutter's own phase.
      phase: Math.random() * Math.PI * 2,
      // Where its nodes are in the world and where they were the substep before; in the head's space (`local`), and that
      // less the rest (`raw`: its swing, for the tools); each node's turn from its rest (3×3, column-major) for what is
      // drawn on it, and the rest's own frame it turns from.
      world: new Float32Array(count * 3), previous: new Float32Array(count * 3), local: new Float32Array(count * 3), raw: new Float32Array(count * 3),
      turns: spec.shell ? null : new Float32Array(count * 9), frame: new Float32Array(count * 9),
      // What it last touched this substep: the way out of it there and how far that collider moved (per node).
      touched: new Uint8Array(count), nearby: new Uint32Array(count), out: new Float32Array(count * 3), carried: new Float32Array(count * 3), pressed: new Float32Array(count),
      // Its thickness (local; set below from what is drawn on it), and the colliders it can reach this frame.
      radius: 0, near: new Int8Array(HAIR_COLLIDER_MOST), nearCount: 0,
      // Its rest (HAIR_SWING.sleep): where its nodes were when it last went anywhere, for how many frames it has not, and
      // whether it sleeps.
      anchor: new Float32Array(count * 3), quiet: 0, asleep: false,
      // Whether the body parts it from its right-hand neighbour at each node (HAIR_SWING.parting), and how far the drawing has gone over to that (0..1).
      parted: new Uint8Array(count), part: new Float32Array(count),
      started: false,
    };
  });
  // The ring's neighbours (the hang's chains either side, by their sectors round the head: none across a gap, as over the
  // face), each chain's rest spacing to its right-hand one node by node where the two are cut alike.
  const ring = chains.filter((chain) => chain.ring);
  const bySector = new Map(ring.map((chain) => [chain.sector, chain]));
  for (const chain of ring) {
    const sectors = chain.sectors || ring.length;
    chain.right = bySector.get((chain.sector + 1) % sectors) ?? null;
    chain.left = bySector.get((chain.sector + sectors - 1) % sectors) ?? null;
    if (chain.right === chain) chain.right = null;
    if (chain.left === chain) chain.left = null;
    const { right } = chain;
    if (!right || right.count !== chain.count || Math.min(right.length, chain.length) < config.alike * Math.max(right.length, chain.length)) continue;
    chain.spacing = new Float32Array(chain.count);
    for (let k = 0; k < chain.count; k += 1) chain.spacing[k] = Math.hypot(chain.rest[k * 3] - right.rest[k * 3], chain.rest[k * 3 + 1] - right.rest[k * 3 + 1], chain.rest[k * 3 + 2] - right.rest[k * 3 + 2]);
  }

  // A chain's frame at each node from its points `at` (9 a node, column-major: along it, across the sheet, out of it), into
  // `out`: along from the nodes either side; across, for a hang's chain, from its neighbours' nodes (false when it has
  // none there to tell: the frame is then only its direction).
  const frameless = new Uint8Array(32);
  function chainFrames(chain, at, sideOf, out, live = false) {
    const { count } = chain;
    let framed = Boolean(chain.ring && (chain.left || chain.right));
    for (let k = 0; k < count; k += 1) {
      const lower = Math.min(count - 1, k + 1) * 3;
      const upper = Math.max(0, k - 1) * 3;
      let tx = at[lower] - at[upper];
      let ty = at[lower + 1] - at[upper + 1];
      let tz = at[lower + 2] - at[upper + 2];
      const length = Math.hypot(tx, ty, tz) || 1;
      tx /= length;
      ty /= length;
      tz /= length;
      const o = k * 9;
      out[o] = tx;
      out[o + 1] = ty;
      out[o + 2] = tz;
      if (!framed) continue;
      // (`live`: not from a neighbour the body has parted it from there, whose way lies through the body; with neither
      // left, that node has only its direction, `frameless`.)
      const right = chain.right && !(live && chain.part[k] > 0.5) ? sideOf(chain.right) : at;
      const left = chain.left && !(live && chain.left.part[k] > 0.5) ? sideOf(chain.left) : at;
      frameless[k] = 0;
      let ax = right[k * 3] - left[k * 3];
      let ay = right[k * 3 + 1] - left[k * 3 + 1];
      let az = right[k * 3 + 2] - left[k * 3 + 2];
      const along = ax * tx + ay * ty + az * tz;
      ax -= along * tx;
      ay -= along * ty;
      az -= along * tz;
      const across = Math.hypot(ax, ay, az);
      if (across < 1e-5) {
        if (live) frameless[k] = 1;
        else framed = false;
        continue;
      }
      ax /= across;
      ay /= across;
      az /= across;
      out[o + 3] = ax;
      out[o + 4] = ay;
      out[o + 5] = az;
      out[o + 6] = ty * az - tz * ay;
      out[o + 7] = tz * ax - tx * az;
      out[o + 8] = tx * ay - ty * ax;
    }
    return framed;
  }
  for (const chain of chains) chain.framed = chain.turns ? chainFrames(chain, chain.rest, (other) => other.rest, chain.frame) : false;

  // Where a chain's axis lies at `down` along it, as it was cut: the node above, and how far on to the next.
  const placeOn = (chain, down) => {
    const last = chain.count - 1;
    const along = Math.min(last, (down / (chain.length || 1)) * last);
    const k = Math.min(last - 1, Math.floor(along));
    return [k, along - k];
  };
  const entries = meshes.filter((mesh) => mesh.geometry.userData.swing).map((mesh) => {
    const rest = Float32Array.from(mesh.geometry.attributes.position.array);
    const binding = mesh.geometry.userData.swing;
    // Each moving vertex's offset from its chains' blended axis at its depth, as it was cut.
    // And its offset from the axis of the one chain it goes with where the hang is parted between its two (`own`: 0 the
    // first, 1 the second; the geometry's `swingSide` says which, else the nearer).
    const side = mesh.geometry.userData.swingSide ?? null;
    const offsets = new Float32Array(rest.length);
    const ownOffsets = new Float32Array(rest.length);
    const own = new Uint8Array(rest.length / 3);
    // (And its root, its chains' roots by its share of each, with the hair between them: a vertex gone over to one chain
    // is drawn no further from its root than that, HAIR_SWING.slack.)
    const roots = new Float32Array(rest.length);
    const reach = new Float32Array(rest.length / 3);
    for (let vertex = 0; vertex < rest.length / 3; vertex += 1) {
      const down = binding[vertex * 4 + 3];
      if (down <= 0) continue;
      const share = binding[vertex * 4 + 2];
      own[vertex] = side && side[vertex] ? side[vertex] - 1 : share <= 0.5 ? 0 : 1;
      for (let axis = 0; axis < 3; axis += 1) {
        let onChain = 0;
        for (let pick = 0; pick < 2; pick += 1) {
          const chain = chains[binding[vertex * 4 + pick]];
          const [k, f] = placeOn(chain, down);
          const at = chain.rest[k * 3 + axis] + (chain.rest[k * 3 + 3 + axis] - chain.rest[k * 3 + axis]) * f;
          onChain += (pick ? share : 1 - share) * at;
          roots[vertex * 3 + axis] += (pick ? share : 1 - share) * chain.rest[axis];
          if (pick === own[vertex]) ownOffsets[vertex * 3 + axis] = rest[vertex * 3 + axis] - at;
        }
        offsets[vertex * 3 + axis] = rest[vertex * 3 + axis] - onChain;
      }
      const i = vertex * 3;
      reach[vertex] = Math.max(down + Math.hypot(offsets[i], offsets[i + 1], offsets[i + 2]), Math.hypot(rest[i] - roots[i], rest[i + 1] - roots[i + 1], rest[i + 2] - roots[i + 2]));
    }
    return { mesh, rest, binding, offsets, ownOffsets, own, roots, reach };
  });
  // A piece's chain is as thick as what is drawn on it stands from it (the mean of its own vertices' offsets across it).
  {
    const sums = chains.map(() => [0, 0]);
    for (const { binding, offsets } of entries) {
      for (let vertex = 0; vertex < offsets.length / 3; vertex += 1) {
        if (binding[vertex * 4 + 3] <= 0 || binding[vertex * 4] !== binding[vertex * 4 + 1]) continue;
        const sum = sums[binding[vertex * 4]];
        sum[0] += Math.hypot(offsets[vertex * 3], offsets[vertex * 3 + 1], offsets[vertex * 3 + 2]);
        sum[1] += 1;
      }
    }
    chains.forEach((chain, n) => {
      chain.radius = chain.ring || chain.shell ? 0 : Math.max(config.piece[0], Math.min(config.piece[1], sums[n][1] ? (config.pieceFull * sums[n][0]) / sums[n][1] : config.piece[0]));
    });
  }

  // The head's group in the world: now, as it was when the last frame ended, and at the substep being solved (between
  // the two: the head, the roots and the body's colliders all move through a frame together) with its inverse; and the
  // substep before that (how far the head carries what lies on it).
  const matrix = new THREE.Matrix4();
  const lastMatrix = new THREE.Matrix4();
  const stepMatrix = new THREE.Matrix4();
  const stepBefore = new THREE.Matrix4();
  const stepInverse = new THREE.Matrix4();
  const inverse = new THREE.Matrix4();
  const M = stepMatrix.elements;
  const B = stepBefore.elements;
  const I = stepInverse.elements;
  let haveLast = false;
  let scale = 1;
  const lastHead = new THREE.Vector3(Infinity, 0, 0);
  const headNow = new THREE.Vector3();
  let enabled = true;
  let wet = 0;
  // (All asleep and drawn so: nothing to do in a frame.)
  let drawnAsleep = false;
  // Where the head and the colliders were when one of them last moved.
  const calmHead = new Float64Array(16);
  const calmGiven = new Float64Array(HAIR_COLLIDER_MOST * 9);

  // The body's colliders: as given this frame and last (a, b and the direction its table turns from, 9 each), and as they
  // stand in the substep (HAIR_COLLIDER_STRIDE each); each one's table, if it has one, and whether it is a limb.
  const given = new Float64Array(HAIR_COLLIDER_MOST * 9);
  const before = new Float64Array(HAIR_COLLIDER_MOST * 9);
  const F = new Float64Array(HAIR_COLLIDER_MOST * HAIR_COLLIDER_STRIDE);
  const profiles = new Array(HAIR_COLLIDER_MOST).fill(null);
  const colliderParts = new Array(HAIR_COLLIDER_MOST).fill('');
  let colliderCount = 0;
  // (How many of them are limbs: the first so many.)
  let limbCount = 0;
  let colliderKey = '';
  const limbs = ['arm', 'forearm', 'hand'];

  /** This frame's colliders read in, the limbs first (who gives way: the file's head); false when they are not last frame's. */
  function readColliders(colliders) {
    let count = 0;
    let key = '';
    for (let pass = 0; pass < 2; pass += 1) {
      if (pass === 1) limbCount = count;
      for (const collider of colliders) {
        if (collider.a === collider.b || collider.part === 'leg' || collider.radius <= 0 || limbs.includes(collider.part) !== (pass === 0) || count >= HAIR_COLLIDER_MOST) continue;
        const o = count * 9;
        given[o] = collider.a.x;
        given[o + 1] = collider.a.y;
        given[o + 2] = collider.a.z;
        given[o + 3] = collider.b.x;
        given[o + 4] = collider.b.y;
        given[o + 5] = collider.b.z;
        const u = collider.u;
        given[o + 6] = u ? u.x : 0;
        given[o + 7] = u ? u.y : 1;
        given[o + 8] = u ? u.z : 0;
        profiles[count] = collider.table ? collider : null;
        colliderParts[count] = collider.part;
        F[count * HAIR_COLLIDER_STRIDE + 25] = collider.radius;
        key += collider.part;
        count += 1;
      }
    }
    colliderCount = count;
    const same = key === colliderKey;
    colliderKey = key;
    return same;
  }
  /** The colliders as they stand `share` of the way through the frame, of `steps` substeps (`still`: taken as not having moved or turned). */
  function placeColliders(share, steps, still) {
    for (let n = 0; n < colliderCount; n += 1) {
      const g = n * 9;
      const o = n * HAIR_COLLIDER_STRIDE;
      for (let axis = 0; axis < 3; axis += 1) {
        const a = before[g + axis] + (given[g + axis] - before[g + axis]) * share;
        const b = before[g + 3 + axis] + (given[g + 3 + axis] - before[g + 3 + axis]) * share;
        F[o + axis] = a;
        F[o + 3 + axis] = b - a;
        F[o + 13 + axis] = (given[g + axis] - before[g + axis]) / steps;
        F[o + 16 + axis] = (given[g + 3 + axis] - before[g + 3 + axis]) / steps;
      }
      const wx = F[o + 3];
      const wy = F[o + 4];
      const wz = F[o + 5];
      const span = wx * wx + wy * wy + wz * wz;
      F[o + 6] = span;
      F[o + 26] = Math.sqrt(Math.max(F[o + 13] ** 2 + F[o + 14] ** 2 + F[o + 15] ** 2, F[o + 16] ** 2 + F[o + 17] ** 2 + F[o + 18] ** 2));
      // Its two directions across: the one given, squared to the axis, and the third.
      let ux = before[g + 6] + (given[g + 6] - before[g + 6]) * share;
      let uy = before[g + 7] + (given[g + 7] - before[g + 7]) * share;
      let uz = before[g + 8] + (given[g + 8] - before[g + 8]) * share;
      const along = span > 1e-12 ? (ux * wx + uy * wy + uz * wz) / span : 0;
      ux -= along * wx;
      uy -= along * wy;
      uz -= along * wz;
      let length = Math.hypot(ux, uy, uz);
      if (length < 1e-6) {
        // (Given none, or one along the axis: any direction across will do for a round capsule.)
        ux = Math.abs(wy) > 0.9 * Math.sqrt(span) ? 1 : 0;
        uy = ux ? 0 : 1;
        uz = 0;
        const again = span > 1e-12 ? (ux * wx + uy * wy + uz * wz) / span : 0;
        ux -= again * wx;
        uy -= again * wy;
        uz -= again * wz;
        length = Math.hypot(ux, uy, uz) || 1;
      }
      ux /= length;
      uy /= length;
      uz /= length;
      const root = Math.sqrt(span) || 1;
      const vx = (wy * uz - wz * uy) / root;
      const vy = (wz * ux - wx * uz) / root;
      const vz = (wx * uy - wy * ux) / root;
      const fresh = still;
      F[o + 19] = fresh ? 0 : ux - F[o + 7];
      F[o + 20] = fresh ? 0 : uy - F[o + 8];
      F[o + 21] = fresh ? 0 : uz - F[o + 9];
      F[o + 22] = fresh ? 0 : vx - F[o + 10];
      F[o + 23] = fresh ? 0 : vy - F[o + 11];
      F[o + 24] = fresh ? 0 : vz - F[o + 12];
      F[o + 7] = ux;
      F[o + 8] = uy;
      F[o + 9] = uz;
      F[o + 10] = vx;
      F[o + 11] = vy;
      F[o + 12] = vz;
    }
  }

  // The node being solved: where it is, where it was when the substep began, what it last touched (the way out and how
  // far that collider moved there this substep), and whether it touched anything.
  let px = 0;
  let py = 0;
  let pz = 0;
  let sx = 0;
  let sy = 0;
  let sz = 0;
  let nx = 0;
  let ny = 0;
  let nz = 0;
  let cx = 0;
  let cy = 0;
  let cz = 0;
  let touched = false;
  // (Which it last touched, for the tools: a collider's place in the frame's list and one, the head 255.)
  let touchedBy = 0;
  // How far it has been pressed in, in all, this substep (what its friction is reckoned on).
  let pressedIn = 0;
  // A collider probed: how far its surface stands (`reach`) along the way the node lies from its axis (`dx`…, `distance` long,
  // `t` along it).
  let probeT = 0;
  let probeX = 0;
  let probeY = 0;
  let probeZ = 0;
  let probeDistance = 0;
  let probeReach = 0;

  // (Whether the collider last asked lies within HAIR_SWING.skip of the node.)
  let probed = false;
  // (The first thing it touched this time through, where it touches two: a crease, as between a raised arm and the neck.)
  let firstX = 0;
  let firstY = 0;
  let firstZ = 0;
  let touches = 0;

  /** Put out of what it is `depth` inside along (nx, ny, nz). */
  function pressOut(depth) {
    px += nx * depth;
    py += ny * depth;
    pz += nz * depth;
    touched = true;
    pressedIn += depth;
    if (touches === 0) {
      firstX = nx;
      firstY = ny;
      firstZ = nz;
    }
    touches += 1;
  }

  /**
   * Rubbed where it lies, once it has been put out of all it touched this time through: what it has moved along the
   * surface since the substep began, beyond what the surface itself moved (cx, cy, cz), is undone while it is less than
   * the friction that the press allows (HAIR_SWING.friction, `press`), and cut by that when it is more. Along the surface:
   * across the way out of the last thing it touched, and of the first too where there were two (in a crease it can only
   * slide along the crease; rubbed against each in turn, the one's rub undid the other's push and it crept). The press is
   * all it has been pressed in over the substep, not this time alone: solved again, a node is pressed in a hair's breadth
   * while its links have moved it a little along, and reckoned on that alone its friction held nothing.
   */
  function rub() {
    let tx = px - sx - cx;
    let ty = py - sy - cy;
    let tz = pz - sz - cz;
    const into = tx * nx + ty * ny + tz * nz;
    tx -= nx * into;
    ty -= ny * into;
    tz -= nz * into;
    if (touches > 1) {
      // (The first's way out, squared to the last's.)
      const along = firstX * nx + firstY * ny + firstZ * nz;
      const ex = firstX - nx * along;
      const ey = firstY - ny * along;
      const ez = firstZ - nz * along;
      const span = ex * ex + ey * ey + ez * ez;
      if (span > 1e-6) {
        const second = (tx * ex + ty * ey + tz * ez) / span;
        tx -= ex * second;
        ty -= ey * second;
        tz -= ez * second;
      }
    }
    const slip = Math.sqrt(tx * tx + ty * ty + tz * tz);
    if (slip < 1e-9) return;
    const pressed = Math.min(pressedIn, config.press);
    const hold = slip <= config.friction.static * pressed ? 1 : (config.friction.kinetic * pressed) / slip;
    px -= tx * hold;
    py -= ty * hold;
    pz -= tz * hold;
  }

  /** Collider `n` probed from the node (into probe…): false when the node is out of its furthest reach by `margin`. */
  function probe(n, margin) {
    const o = n * HAIR_COLLIDER_STRIDE;
    const wx = F[o + 3];
    const wy = F[o + 4];
    const wz = F[o + 5];
    const span = F[o + 6];
    const rx = px - F[o];
    const ry = py - F[o + 1];
    const rz = pz - F[o + 2];
    let t = span > 1e-12 ? (rx * wx + ry * wy + rz * wz) / span : 0;
    const profile = profiles[n];
    if (profile && profile.ball) {
      // One about a point (the thorax): its table's rows from below to above the point, its columns round.
      const distance = Math.sqrt(rx * rx + ry * ry + rz * rz);
      if (distance >= F[o + 25] + margin || distance < 1e-7) return false;
      probeT = t;
      probeX = rx;
      probeY = ry;
      probeZ = rz;
      probeDistance = distance;
      const { table, along: rows, around: columns } = profile;
      const up = (t * Math.sqrt(span)) / distance;
      const row = (Math.asin(up < -1 ? -1 : up > 1 ? 1 : up) / Math.PI + 0.5) * (rows - 1);
      const r0 = Math.min(rows - 2, Math.floor(row));
      const fr = row - r0;
      const column = (Math.atan2(rx * F[o + 10] + ry * F[o + 11] + rz * F[o + 12], rx * F[o + 7] + ry * F[o + 8] + rz * F[o + 9]) / (2 * Math.PI) + 1) * columns;
      const whole = Math.floor(column);
      const fc = column - whole;
      const c0 = whole % columns;
      const c1 = (c0 + 1) % columns;
      probeReach = (table[r0 * columns + c0] * (1 - fc) + table[r0 * columns + c1] * fc) * (1 - fr) + (table[(r0 + 1) * columns + c0] * (1 - fc) + table[(r0 + 1) * columns + c1] * fc) * fr;
      return true;
    }
    // One with no round ends (the trunk, the neck; `open`, m; `openEnd` where its far end differs, a shoulder's being round):
    // past an end its side runs on, drawn in to nothing over that far. (Cut
    // off square there, a node at that height was in it one substep and out of it the next, and never lay still.)
    let fade = 1;
    let across = t;
    const open = profile ? (t < 0 ? profile.open : t > 1 ? profile.openEnd ?? profile.open : 0) : 0;
    if (open) {
      const past = (t < 0 ? -t : t - 1) * Math.sqrt(span);
      if (past >= open) return false;
      fade = 1 - past / open;
    } else across = t < 0 ? 0 : t > 1 ? 1 : t;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    let dx = rx - wx * across;
    let dy = ry - wy * across;
    let dz = rz - wz * across;
    if (profile && profile.centre) {
      // An arm's table is read about its row's own centre, off the axis in the bone's frame (render.js HAIR_FIT.centring:
      // the flesh does not lie round the bone's line).
      const { centre, along: rows } = profile;
      const row = t * (rows - 1);
      const r0 = row >= rows - 1 ? rows - 2 : row | 0;
      const fr = row - r0;
      const cu = centre[r0 * 2] * (1 - fr) + centre[r0 * 2 + 2] * fr;
      const cv = centre[r0 * 2 + 1] * (1 - fr) + centre[r0 * 2 + 3] * fr;
      dx -= cu * F[o + 7] + cv * F[o + 10];
      dy -= cu * F[o + 8] + cv * F[o + 11];
      dz -= cu * F[o + 9] + cv * F[o + 12];
    }
    const distance = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (distance >= F[o + 25] + margin) return false;
    probeT = t;
    probeX = dx;
    probeY = dy;
    probeZ = dz;
    probeDistance = distance;
    if (!profile) {
      probeReach = F[o + 25];
      return true;
    }
    // Its table read between its entries: along the axis and round it.
    const { table, along: rows, around: columns } = profile;
    const row = t * (rows - 1);
    const r0 = Math.min(rows - 2, Math.floor(row));
    const fr = row - r0;
    if (columns === 1) {
      probeReach = (table[r0] * (1 - fr) + table[r0 + 1] * fr) * fade;
      return true;
    }
    const du = dx * F[o + 7] + dy * F[o + 8] + dz * F[o + 9];
    const dv = dx * F[o + 10] + dy * F[o + 11] + dz * F[o + 12];
    const column = (Math.atan2(dv, du) / (2 * Math.PI) + 1) * columns;
    const whole = Math.floor(column);
    const fc = column - whole;
    const c0 = whole % columns;
    const c1 = (c0 + 1) % columns;
    const upper = table[r0 * columns + c0] * (1 - fc) + table[r0 * columns + c1] * fc;
    const lower = table[(r0 + 1) * columns + c0] * (1 - fc) + table[(r0 + 1) * columns + c1] * fc;
    probeReach = (upper * (1 - fr) + lower * fr) * fade;
    return true;
  }

  /**
   * A limb that moves fast against the node (HAIR_SWING.sweep): the node's way through the substep as the limb saw it,
   * from where it stood against the limb when the substep began to where it is, walked in steps; where a step lies in the
   * limb the node is set there (the side it met the limb on), for keepOff to put it out of. Asked only where it is now, a
   * glove thrown a hand's breadth a substep left the hair it met behind it: on its far side, or inside it past its axis and
   * put out forwards.
   */
  function sweep(n, radius) {
    const o = n * HAIR_COLLIDER_STRIDE;
    const least = config.sweep.share * F[o + 25];
    if (F[o + 26] < least || !probe(n, radius + 2 * F[o + 26])) return;
    // (Where it began, carried as far as the limb's axis there has moved since.)
    const qx = sx + F[o + 13] + (F[o + 16] - F[o + 13]) * probeT;
    const qy = sy + F[o + 14] + (F[o + 17] - F[o + 14]) * probeT;
    const qz = sz + F[o + 15] + (F[o + 18] - F[o + 15]) * probeT;
    const ex = px - qx;
    const ey = py - qy;
    const ez = pz - qz;
    const way = Math.sqrt(ex * ex + ey * ey + ez * ez);
    if (way < least) return;
    const steps = Math.min(config.sweep.steps, Math.ceil(way / least));
    const ax = px;
    const ay = py;
    const az = pz;
    for (let step = 0; step < steps; step += 1) {
      px = qx + (ex * step) / steps;
      py = qy + (ey * step) / steps;
      pz = qz + (ez * step) / steps;
      const inside = probe(n, radius) && probeReach > 0 && probeReach + radius > probeDistance;
      // (In it already as the substep began: nothing was met on the way.)
      if (inside && step === 0) break;
      if (inside) return;
    }
    px = ax;
    py = ay;
    pz = az;
  }

  /** The node, `radius` thick, kept out of collider `n` (`probed`: whether it lies within HAIR_SWING.skip of it). */
  function keepOff(n, radius) {
    probed = false;
    if (!probe(n, radius + config.skip) || probeReach <= 0 || probeDistance < 1e-7) return;
    const depth = probeReach + radius - probeDistance;
    probed = depth > -config.skip;
    if (depth <= 0) return;
    const o = n * HAIR_COLLIDER_STRIDE;
    nx = probeX / probeDistance;
    ny = probeY / probeDistance;
    nz = probeZ / probeDistance;
    // How far the collider's surface there has moved this substep: its axis's ends, and its turn about the axis.
    const du = probeX * F[o + 7] + probeY * F[o + 8] + probeZ * F[o + 9];
    const dv = probeX * F[o + 10] + probeY * F[o + 11] + probeZ * F[o + 12];
    cx = F[o + 13] + (F[o + 16] - F[o + 13]) * probeT + du * F[o + 19] + dv * F[o + 22];
    cy = F[o + 14] + (F[o + 17] - F[o + 14]) * probeT + du * F[o + 20] + dv * F[o + 23];
    cz = F[o + 15] + (F[o + 18] - F[o + 15]) * probeT + du * F[o + 21] + dv * F[o + 24];
    touchedBy = n + 1;
    pressOut(depth);
  }

  /**
   * The node kept out of the head (its table, HAIR_SWING.head; no further off it than `gap`, how it was cut, or its own
   * `radius`, local), no further forward than `mostForward` (a piece hung beside the face swings back and out, never
   * across), and off the face: cut behind it (`behindFace`), out of its box by the shortest way, back, sideways, down or
   * up; cut beside it, forward of the ears, no nearer the middle than it was cut (`restSide`) or than the cheek.
   */
  function keepOffHead(radius, gap, behindFace, mostForward, restSide) {
    const lx = I[0] * px + I[4] * py + I[8] * pz + I[12];
    const ly = I[1] * px + I[5] * py + I[9] * pz + I[13];
    const lz = I[2] * px + I[6] * py + I[10] * pz + I[14];
    let x = lx;
    let y = ly;
    let z = lz;
    let moved = false;
    const hx = x - centre.x;
    const hy = y - centre.y;
    const hz = z - centre.z;
    const distance = Math.sqrt(hx * hx + hy * hy + hz * hz);
    if (distance < skull.most + radius && distance > 1e-7) {
      const wanted = skull.reach(hx, hy, hz, distance) + Math.min(radius, gap);
      if (distance < wanted) {
        const out = wanted / distance;
        x = centre.x + hx * out;
        y = centre.y + hy * out;
        z = centre.z + hz * out;
        moved = true;
      }
    }
    if (x > mostForward) {
      x = mostForward;
      moved = true;
    }
    if (x > face.x && y < face.top && y > face.bottom) {
      // (Out by the shortest way, whichever it is, so it is put out by as little as it came in: a tip that swung up
      // under the chin was set a hand's breadth off to the side at once, and what hung from it was flung.)
      const least = behindFace ? face.side : Math.min(Math.abs(restSide), face.side);
      const beside = least - Math.abs(z);
      if (beside > 0) {
        const back = behindFace ? x - face.x : Infinity;
        const down = y - face.bottom;
        const up = face.top - y;
        const nearest = Math.min(beside, back, down, up);
        if (nearest === back) x = face.x;
        else if (nearest === down) y = face.bottom;
        else if (nearest === up) y = face.top;
        else z = (behindFace ? z : restSide) < 0 ? -least : least;
        moved = true;
      }
    }
    if (!moved) return;
    const wx = M[0] * x + M[4] * y + M[8] * z + M[12];
    const wy = M[1] * x + M[5] * y + M[9] * z + M[13];
    const wz = M[2] * x + M[6] * y + M[10] * z + M[14];
    nx = wx - px;
    ny = wy - py;
    nz = wz - pz;
    const depth = Math.sqrt(nx * nx + ny * ny + nz * nz);
    if (depth < 1e-9) return;
    nx /= depth;
    ny /= depth;
    nz /= depth;
    // (How far the head carried the place the node was at, since the substep before.)
    cx = px - (B[0] * lx + B[4] * ly + B[8] * lz + B[12]);
    cy = py - (B[1] * lx + B[5] * ly + B[9] * lz + B[13]);
    cz = pz - (B[2] * lx + B[6] * ly + B[10] * lz + B[14]);
    touchedBy = 255;
    pressOut(depth);
  }

  /** Wet hair drawn onto the nearest of what it hangs by, if within reach, and its speed lost there by as much. */
  function clingTo(chain, k, radius, localRadius, share) {
    let nearest = config.wet.reach;
    let tx = 0;
    let ty = 0;
    let tz = 0;
    for (let c = 0; c < chain.nearCount; c += 1) {
      if (!probe(chain.near[c], radius + nearest) || probeReach <= 0 || probeDistance < 1e-7) continue;
      const off = probeDistance - probeReach - radius;
      if (off <= 0 || off >= nearest) continue;
      nearest = off;
      tx = (-probeX / probeDistance) * off;
      ty = (-probeY / probeDistance) * off;
      tz = (-probeZ / probeDistance) * off;
    }
    const lx = I[0] * px + I[4] * py + I[8] * pz + I[12] - centre.x;
    const ly = I[1] * px + I[5] * py + I[9] * pz + I[13] - centre.y;
    const lz = I[2] * px + I[6] * py + I[10] * pz + I[14] - centre.z;
    const distance = Math.hypot(lx, ly, lz);
    if (distance > 1e-7 && distance < skull.most + localRadius + nearest / scale) {
      const off = (distance - skull.reach(lx, ly, lz, distance) - Math.min(localRadius, chain.gap[k])) * scale;
      if (off > 0 && off < nearest) {
        nearest = off;
        const back = -off / scale / distance;
        tx = M[0] * lx * back + M[4] * ly * back + M[8] * lz * back;
        ty = M[1] * lx * back + M[5] * ly * back + M[9] * lz * back;
        tz = M[2] * lx * back + M[6] * ly * back + M[10] * lz * back;
      }
    }
    if (nearest >= config.wet.reach) return;
    px += tx * share;
    py += ty * share;
    pz += tz * share;
    const i = k * 3;
    chain.previous[i] += (px - chain.previous[i]) * share;
    chain.previous[i + 1] += (py - chain.previous[i + 1]) * share;
    chain.previous[i + 2] += (pz - chain.previous[i + 2]) * share;
  }

  // The air past the hair this substep: the wind (world m/s) with its flutter, set in update.
  const air = { x: 0, z: 0, speed: 0, rate: 0 };
  let clock = 0;

  /** Whether the node, `radius` thick, is in any of the body's colliders its chain can reach (not the head). */
  function inBody(chain, radius) {
    for (let c = 0; c < chain.nearCount; c += 1) if (probe(chain.near[c], radius) && probeReach > 0 && probeReach + radius > probeDistance) return true;
    return false;
  }

  /** A chain that begins: each node the cut has put inside the body drawn out of it the way its strand runs from the head (HAIR_SWING.comb). */
  function combOut(chain) {
    const { count, rest, world, previous } = chain;
    const radius = chain.ring ? config.sheet : chain.radius * scale;
    const last = (count - 1) * 3;
    const lx = rest[last] - rest[0];
    const ly = rest[last + 1] - rest[1];
    const lz = rest[last + 2] - rest[2];
    // (Level in the world; a strand cut to hang straight down runs no way: it is left to the contacts.)
    let dx = M[0] * lx + M[4] * ly + M[8] * lz;
    let dz = M[2] * lx + M[6] * ly + M[10] * lz;
    const run = Math.hypot(dx, dz);
    if (run < config.comb.step * scale) return;
    dx /= run;
    dz /= run;
    for (let k = 1; k < count; k += 1) {
      const i = k * 3;
      px = world[i];
      py = world[i + 1];
      pz = world[i + 2];
      if (!inBody(chain, radius)) continue;
      for (let far = config.comb.step; far <= config.comb.reach; far += config.comb.step) {
        px = world[i] + dx * far;
        pz = world[i + 2] + dz * far;
        if (inBody(chain, radius)) continue;
        world[i] = px;
        world[i + 2] = pz;
        previous[i] = px;
        previous[i + 2] = pz;
        break;
      }
    }
  }

  /** A chain's nodes moved on a substep `h` long: its root with the head, the rest by their speed, gravity, the wind and their bend back to the cut. */
  function carryOn(chain, h) {
    const { count, rest, world, previous } = chain;
    const flutter = config.flutter;
    if (!chain.started) {
      for (let k = 0; k < count; k += 1) {
        for (let axis = 0; axis < 3; axis += 1) {
          const at = M[axis] * rest[k * 3] + M[4 + axis] * rest[k * 3 + 1] + M[8 + axis] * rest[k * 3 + 2] + M[12 + axis];
          world[k * 3 + axis] = at;
          previous[k * 3 + axis] = at;
        }
      }
      chain.started = true;
      if (!chain.shell) combOut(chain);
    }
    // The root rides the head.
    for (let axis = 0; axis < 3; axis += 1) world[axis] = M[axis] * rest[0] + M[4 + axis] * rest[1] + M[8 + axis] * rest[2] + M[12 + axis];
    chain.pressed.fill(0);
    const gravity = -config.gravity * h * h;
    const keep = 1 - Math.min(0.9, chain.damping * (1 + (config.wet.damping - 1) * wet));
    const set = 1 + (config.wet.stiffness - 1) * wet;
    // The wind on it: the air (with its flutter along and across, quickening as the wind rises) less each node's own
    // speed, its drag the square of that over the chain's mass (hairSwingOf `drag`), more towards the free end.
    const sway = air.speed > 1e-3 ? Math.sin(clock * air.rate * Math.PI * 2 + chain.phase) : 0;
    const sway2 = air.speed > 1e-3 ? Math.sin(clock * air.rate * Math.PI * 2 * 1.7 + chain.phase * 1.3) : 0;
    const ux = air.x * (1 + flutter.share * sway) - air.z * flutter.across * sway2;
    const uz = air.z * (1 + flutter.share * sway) + air.x * flutter.across * sway2;
    const pull = chain.drag * h * (1 - (wet > 0 ? 0.8 * wet : 0));
    for (let k = 1; k < count; k += 1) {
      const i = k * 3;
      let rx = 0;
      let ry = 0;
      let rz = 0;
      if (pull > 0) {
        rx = ux - (world[i] - previous[i]) / h;
        ry = -(world[i + 1] - previous[i + 1]) / h;
        rz = uz - (world[i + 2] - previous[i + 2]) / h;
        const speed = Math.hypot(rx, ry, rz);
        const share = Math.min(1, pull * speed) * (k / (count - 1)) ** 0.5;
        rx *= share * h;
        ry *= share * h;
        rz *= share * h;
      }
      const x = world[i];
      const y = world[i + 1];
      const z = world[i + 2];
      const kept = chain.touched[k] ? Math.max(keep, 1 - config.rubbing) : keep;
      chain.touched[k] = 0;
      let tx = x + (x - previous[i]) * kept + rx;
      let ty = y + (y - previous[i + 1]) * kept + gravity + ry;
      let tz = z + (z - previous[i + 2]) * kept + rz;
      previous[i] = x;
      previous[i + 1] = y;
      previous[i + 2] = z;
      // Bent back towards the cut: the rest link (turned with the head) from the node above.
      const bend = chain.stiffness * (1 - (1 - chain.tipShare) * ((k - 1) / Math.max(1, count - 2))) * set;
      const lx = rest[i] - rest[i - 3];
      const ly = rest[i + 1] - rest[i - 2];
      const lz = rest[i + 2] - rest[i - 1];
      tx += (world[i - 3] + M[0] * lx + M[4] * ly + M[8] * lz - tx) * bend;
      ty += (world[i - 2] + M[1] * lx + M[5] * ly + M[9] * lz - ty) * bend;
      tz += (world[i - 1] + M[2] * lx + M[6] * ly + M[10] * lz - tz) * bend;
      // (Not held to its link here: the links are the constraints' to solve, each shared between its two nodes. Set from
      // the node above at once, every node took the whole of the move as speed, and a towed chain whipped: tools/hairstyles/towtest.js.)
      world[i] = tx;
      world[i + 1] = ty;
      world[i + 2] = tz;
    }
  }

  /** The node (px…) set at its link's length from (qx, qy, qz). */
  function holdLength(qx, qy, qz, length) {
    const dx = px - qx;
    const dy = py - qy;
    const dz = pz - qz;
    const out = length / (Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6);
    px = qx + dx * out;
    py = qy + dy * out;
    pz = qz + dz * out;
  }

  /** A chain's constraints solved once, root to tip: each node's length, its fold, what it lies on. */
  function solve(chain, first) {
    const { count, rest, world, previous, segments, fold, touched: marks, out, carried } = chain;
    const radius = chain.ring ? config.sheet : chain.radius * scale;
    const localRadius = radius / scale;
    for (let k = 1; k < count; k += 1) {
      const i = k * 3;
      px = world[i];
      py = world[i + 1];
      pz = world[i + 2];
      let qx = world[i - 3];
      let qy = world[i - 2];
      let qz = world[i - 1];
      const length = segments[k] * scale;
      // Its link's length, shared with the node above (each gives half; the root gives nothing).
      if (k === 1 || config.shared <= 0) holdLength(qx, qy, qz, length);
      else {
        const dx = px - qx;
        const dy = py - qy;
        const dz = pz - qz;
        const span = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6;
        const give = ((span - length) / span) * config.shared;
        qx += dx * give;
        qy += dy * give;
        qz += dz * give;
        world[i - 3] = qx;
        world[i - 2] = qy;
        world[i - 1] = qz;
        const take = ((span - length) / span) * (1 - config.shared);
        px -= dx * take;
        py -= dy * take;
        pz -= dz * take;
      }
      // Its fold: no nearer the node two above (for the first, a point a link behind the root, the way it leaves the scalp).
      let gx;
      let gy;
      let gz;
      if (k > 1) {
        gx = world[i - 6];
        gy = world[i - 5];
        gz = world[i - 4];
      } else {
        const lx = rest[3] - rest[0];
        const ly = rest[4] - rest[1];
        const lz = rest[5] - rest[2];
        gx = qx - (M[0] * lx + M[4] * ly + M[8] * lz);
        gy = qy - (M[1] * lx + M[5] * ly + M[9] * lz);
        gz = qz - (M[2] * lx + M[6] * ly + M[10] * lz);
      }
      const least = fold[k] * scale;
      for (let again = 0; again < 2; again += 1) {
        let dx = px - gx;
        let dy = py - gy;
        let dz = pz - gz;
        let distance = Math.sqrt(dx * dx + dy * dy + dz * dz);
        if (distance >= least) break;
        if (distance < 1e-7) {
          dx = qx - gx;
          dy = qy - gy;
          dz = qz - gz;
          distance = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6;
        }
        const far = least / distance;
        px = gx + dx * far;
        py = gy + dy * far;
        pz = gz + dz * far;
        holdLength(qx, qy, qz, length);
      }
      // (A volume's shell chains lie inside the hair over the head: they spring, they do not collide.)
      if (!chain.shell) {
        sx = previous[i];
        sy = previous[i + 1];
        sz = previous[i + 2];
        touched = false;
        touches = 0;
        pressedIn = chain.pressed[k];
        // Out of each collider it is in, in the frame's order (the limbs first, so they give way to the body). (Out of the
        // one it is deepest in alone, tried for hair creeping on the shoulder's top where three tables lap over: it lay no
        // stiller in a bout, and hair between a glove and a shoulder was left in the glove half again as often.)
        // (Those it is nowhere near the first time through a substep are not asked again in it: HAIR_SWING.skip.)
        if (first) {
          let nearby = 0;
          for (let c = 0; c < chain.nearCount; c += 1) {
            const n = chain.near[c];
            if (n < limbCount) sweep(n, radius);
            keepOff(n, radius);
            if (probed) nearby |= 1 << c;
          }
          chain.nearby[k] = nearby;
        } else {
          const nearby = chain.nearby[k];
          for (let c = 0; c < chain.nearCount; c += 1) if (nearby & (1 << c)) keepOff(chain.near[c], radius);
        }
        keepOffHead(localRadius, chain.gap[k], chain.behind[k], chain.ahead === undefined ? Infinity : rest[i] + chain.ahead, rest[i + 2]);
        chain.pressed[k] = pressedIn;
        if (touched) {
          rub();
          marks[k] = touchedBy;
          out[i] = nx;
          out[i + 1] = ny;
          out[i + 2] = nz;
          carried[i] = cx;
          carried[i + 1] = cy;
          carried[i + 2] = cz;
        }
      }
      world[i] = px;
      world[i + 1] = py;
      world[i + 2] = pz;
    }
  }

  /** Where the body stands between each chain of a hang and its right-hand neighbour (HAIR_SWING.parting): the point midway between their nodes, in one of the body's colliders (not the head: hair lying round the skull is one sheet). */
  function findParted() {
    for (const chain of ring) {
      const { right, parted } = chain;
      if (!right || right.count !== chain.count || (chain.asleep && right.asleep)) continue;
      const a = chain.world;
      const b = right.world;
      for (let k = 1; k < chain.count; k += 1) {
        const i = k * 3;
        px = (a[i] + b[i]) / 2;
        py = (a[i + 1] + b[i + 1]) / 2;
        pz = (a[i + 2] + b[i + 2]) / 2;
        let inside = false;
        for (let c = 0; c < chain.nearCount && !inside; c += 1) inside = probe(chain.near[c], 0) && probeReach > probeDistance;
        // (Or the two stand twice as far apart as they were cut and the body is between them a quarter of the way from
        // either: round something the midway point clears. Twice as far apart alone is not parted: with the sheet drawn in
        // two, one node pushed that far from its neighbour on the open back was let go by the sheet, stayed there, and
        // showed as a hole in the hair with the skin through it.)
        if (!inside && Math.hypot(a[i] - b[i], a[i + 1] - b[i + 1], a[i + 2] - b[i + 2]) > 2 * scale * Math.hypot(chain.rest[i] - right.rest[i], chain.rest[i + 1] - right.rest[i + 1], chain.rest[i + 2] - right.rest[i + 2])) {
          for (let quarter = 0.25; quarter < 1 && !inside; quarter += 0.5) {
            px = a[i] + (b[i] - a[i]) * quarter;
            py = a[i + 1] + (b[i + 1] - a[i + 1]) * quarter;
            pz = a[i + 2] + (b[i + 2] - a[i + 2]) * quarter;
            for (let c = 0; c < chain.nearCount && !inside; c += 1) inside = probe(chain.near[c], 0) && probeReach > probeDistance;
          }
        }
        parted[k] = inside ? 1 : 0;
      }
    }
  }

  /** A hang's sheet: neighbouring chains brought back within HAIR_SWING.spread of their rest spacing, each by half. */
  function holdSheet() {
    const [least, most] = config.spread;
    for (const chain of ring) {
      const { right, spacing } = chain;
      if (!spacing || (chain.asleep && right.asleep)) continue;
      const a = chain.world;
      const b = right.world;
      for (let i = 3; i < a.length; i += 3) {
        const dx = b[i] - a[i];
        const dy = b[i + 1] - a[i + 1];
        const dz = b[i + 2] - a[i + 2];
        const span = Math.sqrt(dx * dx + dy * dy + dz * dz);
        const rested = spacing[i / 3] * scale;
        const wanted = span > rested * most && !chain.parted[i / 3] ? rested * most : span < rested * least ? rested * least : span;
        if (wanted === span || span < 1e-6) continue;
        // (Its neighbour has gone from beside it: a sleeper wakes.)
        if (chain.asleep) wake(chain);
        if (right.asleep) wake(right);
        const pull = (span - wanted) / (2 * span);
        a[i] += dx * pull;
        a[i + 1] += dy * pull;
        a[i + 2] += dz * pull;
        b[i] -= dx * pull;
        b[i + 1] -= dy * pull;
        b[i + 2] -= dz * pull;
      }
    }
  }

  /**
   * A chain's substep closed: each link at its length again (nothing that pushed it has stretched it), and a node that
   * touched something left with none of the push as speed (moved, not thrown: no speed out of what it touched beyond that
   * collider's own, and of that no more than HAIR_SWING.carry).
   */
  function close(chain, h) {
    const { count, world, previous, segments, touched: marks, out, carried } = chain;
    const most = config.carry * h;
    const radius = chain.ring ? config.sheet : chain.radius * scale;
    // What lies on something is rubbed there once more: the last time through, its link to the node below drew it along
    // after it had been rubbed, a hair's breadth each substep (what hung from a node lying on an arm drew it slowly off).
    for (let k = 1; k < count; k += 1) {
      if (!marks[k]) continue;
      const i = k * 3;
      px = world[i];
      py = world[i + 1];
      pz = world[i + 2];
      sx = previous[i];
      sy = previous[i + 1];
      sz = previous[i + 2];
      nx = out[i];
      ny = out[i + 1];
      nz = out[i + 2];
      cx = carried[i];
      cy = carried[i + 1];
      cz = carried[i + 2];
      touches = 1;
      pressedIn = chain.pressed[k];
      rub();
      world[i] = px;
      world[i + 1] = py;
      world[i + 2] = pz;
    }
    for (let k = 1; k < count; k += 1) {
      const i = k * 3;
      px = world[i];
      py = world[i + 1];
      pz = world[i + 2];
      const ox = px;
      const oy = py;
      const oz = pz;
      holdLength(world[i - 3], world[i - 2], world[i - 1], segments[k] * scale);
      // (Not to a node that lies on something: what it lies on takes the pull, and given as speed it rubbed the node loose
      // from where it lay: hair on a shoulder crept along it and fell off seconds after it had come to rest.)
      if (k > 1 && !marks[k - 1]) {
        previous[i - 3] += (px - ox) * config.drawBack;
        previous[i - 2] += (py - oy) * config.drawBack;
        previous[i - 1] += (pz - oz) * config.drawBack;
      }
      if (wet > 0.05 && !chain.shell) clingTo(chain, k, radius, radius / scale, config.wet.cling * wet);
      if (marks[k] && config.holdAtRest) {
        // What lies on something and was held there stays held through the length pass too: the pass sets each node
        // from the one above after the last rub, a fraction of a millimetre along the surface every substep, less than
        // its friction holds, and by that alone hair lying over a shoulder's top crept for seconds (a centimetre or two
        // a second) and then fell. Friction is a force like the link's pull: while the pull moves it less than `static`
        // of its press it does not move; the link is left that hair's breadth long and the next substep's solving shares
        // it up the chain.
        sx = previous[i];
        sy = previous[i + 1];
        sz = previous[i + 2];
        nx = out[i];
        ny = out[i + 1];
        nz = out[i + 2];
        let tx = px - sx - carried[i];
        let ty = py - sy - carried[i + 1];
        let tz = pz - sz - carried[i + 2];
        const into = tx * nx + ty * ny + tz * nz;
        tx -= nx * into;
        ty -= ny * into;
        tz -= nz * into;
        if (Math.sqrt(tx * tx + ty * ty + tz * tz) <= config.friction.static * Math.min(chain.pressed[k], config.press)) {
          // (Only while its link is no longer for it than `restGive`: hair does not stretch, and held whatever the link
          // said, hair lying on a shoulder was drawn out a fifth longer by a head that moved slowly away.)
          const hx = px - tx - world[i - 3];
          const hy = py - ty - world[i - 2];
          const hz = pz - tz - world[i - 1];
          const most = segments[k] * scale * (1 + config.restGive);
          if (hx * hx + hy * hy + hz * hz <= most * most) {
            px -= tx;
            py -= ty;
            pz -= tz;
          }
        }
      }
      world[i] = px;
      world[i + 1] = py;
      world[i + 2] = pz;
      if (!marks[k]) continue;
      const leaving = (px - previous[i] - carried[i]) * out[i] + (py - previous[i + 1] - carried[i + 1]) * out[i + 1] + (pz - previous[i + 2] - carried[i + 2]) * out[i + 2];
      if (leaving > 0) {
        previous[i] += out[i] * leaving;
        previous[i + 1] += out[i + 1] * leaving;
        previous[i + 2] += out[i + 2] * leaving;
      }
      const moved = Math.hypot(carried[i], carried[i + 1], carried[i + 2]);
      if (moved > most) {
        const less = 1 - most / moved;
        previous[i] += carried[i] * less;
        previous[i + 1] += carried[i + 1] * less;
        previous[i + 2] += carried[i + 2] * less;
      }
    }
  }

  function step(h, first) {
    for (const chain of chains) if (!chain.asleep) carryOn(chain, h);
    // (Where the hang is parted, found once a frame, at its first substep: it is eased over frames, HAIR_SWING.parting.)
    if (first) findParted();
    for (let pass = 0; pass < config.iterations; pass += 1) {
      holdSheet();
      for (const chain of chains) if (!chain.asleep) solve(chain, pass === 0);
    }
    for (const chain of chains) if (!chain.asleep) close(chain, h);
  }

  function wake(chain) {
    chain.asleep = false;
    chain.quiet = 0;
  }
  /**
   * Each chain's rest reckoned after a frame (HAIR_SWING.sleep): one that has gone nowhere for long enough, with nothing
   * about it moving (`calm`), sleeps; when anything about it moves they all wake.
   */
  function reckonRest(calm) {
    const { drift, frames } = config.sleep;
    for (const chain of chains) {
      if (!calm) {
        wake(chain);
        continue;
      }
      if (chain.asleep) continue;
      const { world, anchor } = chain;
      let far = 0;
      for (let i = 3; i < world.length; i += 3) far = Math.max(far, Math.abs(world[i] - anchor[i]), Math.abs(world[i + 1] - anchor[i + 1]), Math.abs(world[i + 2] - anchor[i + 2]));
      if (far > drift || chain.quiet === 0) {
        anchor.set(world);
        chain.quiet = far > drift ? 1 : chain.quiet + 1;
        continue;
      }
      chain.quiet += 1;
      if (chain.quiet < frames) continue;
      chain.asleep = true;
      // (Left with no speed, and nothing counted against it when it wakes.)
      chain.previous.set(world);
    }
  }

  /** The colliders each chain can reach this frame: its root's distance from each axis against its own length, their reach and how far they move in the frame. */
  function findNear() {
    const e = matrix.elements;
    for (const chain of chains) {
      chain.nearCount = 0;
      if (chain.shell) continue;
      const { rest } = chain;
      const rx = e[0] * rest[0] + e[4] * rest[1] + e[8] * rest[2] + e[12];
      const ry = e[1] * rest[0] + e[5] * rest[1] + e[9] * rest[2] + e[13];
      const rz = e[2] * rest[0] + e[6] * rest[1] + e[10] * rest[2] + e[14];
      const reach = (chain.length + config.piece[1]) * scale + config.sheet + 0.03;
      for (let n = 0; n < colliderCount; n += 1) {
        const g = n * 9;
        const wx = given[g + 3] - given[g];
        const wy = given[g + 4] - given[g + 1];
        const wz = given[g + 5] - given[g + 2];
        const span = wx * wx + wy * wy + wz * wz;
        let t = span > 1e-12 ? ((rx - given[g]) * wx + (ry - given[g + 1]) * wy + (rz - given[g + 2]) * wz) / span : 0;
        t = t < 0 ? 0 : t > 1 ? 1 : t;
        const distance = Math.hypot(rx - given[g] - wx * t, ry - given[g + 1] - wy * t, rz - given[g + 2] - wz * t);
        const moved = Math.max(Math.hypot(given[g] - before[g], given[g + 1] - before[g + 1], given[g + 2] - before[g + 2]), Math.hypot(given[g + 3] - before[g + 3], given[g + 4] - before[g + 4], given[g + 5] - before[g + 5]));
        if (distance < reach + moved + F[n * HAIR_COLLIDER_STRIDE + 25]) chain.near[chain.nearCount++] = n;
      }
    }
  }

  /** Each node's turn from its rest, for what is drawn on the chain: its frame now against its frame as cut, or, where it has only a direction, the least turn from the one to the other. */
  const frameNow = new Float32Array(9 * 32);
  function chainTurns(chain) {
    const { count, frame, turns, local } = chain;
    const now = count * 9 <= frameNow.length ? frameNow : new Float32Array(count * 9);
    const framed = chainFrames(chain, local, (other) => other.local, now, true) && chain.framed;
    for (let k = 0; k < count; k += 1) {
      const o = k * 9;
      if (framed && !frameless[k]) {
        for (let column = 0; column < 3; column += 1) {
          for (let row = 0; row < 3; row += 1) turns[o + column * 3 + row] = now[o + row] * frame[o + column] + now[o + 3 + row] * frame[o + 3 + column] + now[o + 6 + row] * frame[o + 6 + column];
        }
        continue;
      }
      const ax = frame[o + 1] * now[o + 2] - frame[o + 2] * now[o + 1];
      const ay = frame[o + 2] * now[o] - frame[o] * now[o + 2];
      const az = frame[o] * now[o + 1] - frame[o + 1] * now[o];
      const c = frame[o] * now[o] + frame[o + 1] * now[o + 1] + frame[o + 2] * now[o + 2];
      if (c < -0.999) {
        // (Turned right round: about any line across it; the last node's will do.)
        if (k > 0) turns.copyWithin(o, o - 9, o);
        continue;
      }
      const s = 1 / (1 + c);
      turns[o] = c + ax * ax * s;
      turns[o + 1] = ax * ay * s + az;
      turns[o + 2] = ax * az * s - ay;
      turns[o + 3] = ax * ay * s - az;
      turns[o + 4] = c + ay * ay * s;
      turns[o + 5] = ay * az * s + ax;
      turns[o + 6] = ax * az * s + ay;
      turns[o + 7] = ay * az * s - ax;
      turns[o + 8] = c + az * az * s;
    }
  }

  return {
    chains,
    /** Each swinging mesh with its rest positions and its vertices' bindings (for the tools that measure the hair). */
    entries,
    /**
     * For the tools that measure the hair (tools/hairstyles/limbwatch.js): how deep a world point lies in each of the body's
     * colliders as they stood at the last substep, [its place in the solving order (the limbs first), its part, depth in m]
     * for each it is inside (or within `margin` of: its depth then less than nothing).
     */
    depthsAt(x, y, z, margin = 0) {
      const found = [];
      px = x;
      py = y;
      pz = z;
      for (let n = 0; n < colliderCount; n += 1) if (probe(n, margin) && probeReach > 0 && probeReach + margin > probeDistance) found.push([n, colliderParts[n], probeReach - probeDistance]);
      return found;
    },
    /** How wet the hair is, 0..1 (HAIR_SWING.wet). */
    get wet() {
      return wet;
    },
    set wet(value) {
      wet = Math.max(0, Math.min(1, value));
    },
    get enabled() {
      return enabled;
    },
    set enabled(value) {
      enabled = value;
      // Back on (a helmet knocked off): start again from the rest, not from where it was left.
      if (value) {
        for (const chain of chains) {
          chain.started = false;
          wake(chain);
        }
        haveLast = false;
      }
    },
    /** One frame: `group` is the head's group (its world matrix places the rest), `colliders` what the hair lies on (render.js hairBodyColliders). */
    update(dt, group, colliders = []) {
      // (The body's colliders kept even when paused: a bench steps the hair by hand, tools/hairstyles/harness.js.)
      this.colliders = colliders;
      if (!enabled || dt <= 0) return;
      group.updateMatrixWorld(true);
      matrix.copy(group.matrixWorld);
      const e = matrix.elements;
      // The head moved further than it can in a frame (placed, respawned, a cut): the hair starts again from its rest.
      headNow.set(e[12], e[13], e[14]);
      if (headNow.distanceTo(lastHead) > config.jump) {
        for (const chain of chains) {
          chain.started = false;
          wake(chain);
        }
        haveLast = false;
      }
      lastHead.copy(headNow);
      scale = Math.hypot(e[0], e[1], e[2]);
      // (Its colliders are others than last frame's, or it starts again: none of them has moved.)
      const still = !readColliders(colliders) || !haveLast;
      if (still) before.set(given);
      if (!haveLast) lastMatrix.copy(matrix);
      // Whether anything about the hair has moved since last frame (the head, a collider, the air): HAIR_SWING.sleep.
      // (Since it was last seen to move, not since last frame: what drifts slowly has moved.)
      let calm = !still && AIR_NOW.speed <= config.sleep.air;
      const stir = config.sleep.still;
      for (let n = 0; n < 15 && calm; n += 1) if (Math.abs(e[n] - calmHead[n]) > (n < 12 ? stir * 5 : stir)) calm = false;
      for (let n = 0; n < colliderCount * 9 && calm; n += 1) if (Math.abs(given[n] - calmGiven[n]) > (n % 9 < 6 ? stir : stir * 5)) calm = false;
      let awake = false;
      if (!calm) {
        calmHead.set(e);
        calmGiven.set(given);
        for (const chain of chains) wake(chain);
      }
      for (const chain of chains) if (!chain.asleep) awake = true;
      if (!awake && drawnAsleep) return;
      findNear();
      // The air now (clothwind.js AIR_NOW, the place's gusting wind) and the flutter's rate for its speed.
      air.x = AIR_NOW.x;
      air.z = AIR_NOW.z;
      air.speed = AIR_NOW.speed;
      air.rate = config.flutter.still + config.flutter.hz * air.speed;
      clock += Math.min(dt, config.maxStep);
      const steps = config.substeps;
      const h = Math.min(dt, config.maxStep) / steps;
      const L = lastMatrix.elements;
      stepMatrix.copy(lastMatrix);
      for (let s = 0; s < steps; s += 1) {
        const share = (s + 1) / steps;
        stepBefore.copy(stepMatrix);
        for (let n = 0; n < 16; n += 1) M[n] = L[n] + (e[n] - L[n]) * share;
        stepInverse.copy(stepMatrix).invert();
        placeColliders(share, steps, still);
        step(h, s === 0);
      }
      haveLast = true;
      reckonRest(calm);
      drawnAsleep = !awake;
      lastMatrix.copy(matrix);
      before.set(given);
      // Each node in the head's space, and its swing there (its place less its rest); each node's turn.
      inverse.copy(matrix).invert();
      const v = inverse.elements;
      for (const chain of chains) {
        const { world, local, raw, rest } = chain;
        for (let i = 0; i < world.length; i += 3) {
          for (let axis = 0; axis < 3; axis += 1) {
            local[i + axis] = v[axis] * world[i] + v[4 + axis] * world[i + 1] + v[8 + axis] * world[i + 2] + v[12 + axis];
            raw[i + axis] = local[i + axis] - rest[i + axis];
          }
        }
      }
      for (const chain of chains) if (chain.turns) chainTurns(chain);
      for (const chain of ring) for (let k = 0; k < chain.count; k += 1) chain.part[k] += (chain.parted[k] - chain.part[k]) * config.parting;
      // What is drawn: each moving vertex at its two chains' blend at its depth, its offset from them turned as they have.
      for (const { mesh, rest, binding, offsets, ownOffsets, own, roots, reach } of entries) {
        const position = mesh.geometry.attributes.position;
        const array = position.array;
        for (let vertex = 0, i = 0; i < rest.length; vertex += 1, i += 3) {
          const down = binding[vertex * 4 + 3];
          if (down <= 0) continue;
          const ox = offsets[i];
          const oy = offsets[i + 1];
          const oz = offsets[i + 2];
          const share = binding[vertex * 4 + 2];
          // Between two chains the body has parted (HAIR_SWING.parting): how far it has gone over to its own chain alone.
          let gone = 0;
          if (share > 0 && share < 1) {
            const first = chains[binding[vertex * 4]];
            const second = chains[binding[vertex * 4 + 1]];
            const pair = first.right === second ? first : second.right === first ? second : null;
            if (pair) {
              const last = pair.count - 1;
              const along = Math.min(last, (down / (pair.length || 1)) * last);
              const k = Math.min(last - 1, Math.floor(along));
              gone = (pair.part[k] + (pair.part[k + 1] - pair.part[k]) * (along - k));
            }
          }
          let x = 0;
          let y = 0;
          let z = 0;
          for (let pick = 0; pick < 2; pick += 1) {
            const weight = pick ? share : 1 - share;
            if (weight <= 0) continue;
            const chain = chains[binding[vertex * 4 + pick]];
            const last = chain.count - 1;
            const along = Math.min(last, (down / (chain.length || 1)) * last);
            const k = Math.min(last - 1, Math.floor(along));
            const f = along - k;
            const g = 1 - f;
            const at = chain.local;
            const a = k * 3;
            const m = chain.turns;
            if (!m) {
              x += weight * (at[a] * g + at[a + 3] * f + ox);
              y += weight * (at[a + 1] * g + at[a + 4] * f + oy);
              z += weight * (at[a + 2] * g + at[a + 5] * f + oz);
              continue;
            }
            const n = k * 9;
            x += weight * (at[a] * g + at[a + 3] * f + (m[n] * g + m[n + 9] * f) * ox + (m[n + 3] * g + m[n + 12] * f) * oy + (m[n + 6] * g + m[n + 15] * f) * oz);
            y += weight * (at[a + 1] * g + at[a + 4] * f + (m[n + 1] * g + m[n + 10] * f) * ox + (m[n + 4] * g + m[n + 13] * f) * oy + (m[n + 7] * g + m[n + 16] * f) * oz);
            z += weight * (at[a + 2] * g + at[a + 5] * f + (m[n + 2] * g + m[n + 11] * f) * ox + (m[n + 5] * g + m[n + 14] * f) * oy + (m[n + 8] * g + m[n + 17] * f) * oz);
          }
          let lifted = false;
          if (share > 0 && share < 1 && gone < 0.5) {
            // Between two chains that both lie on one thing: lifted onto it. The two nodes lie on a round surface and
            // what is drawn between them is the chord, under it by a share of how far apart they are for how far their
            // ways out of it differ (a chord's sag, an eighth of its length times the angle it spans); it is drawn that
            // far out along the mean of the two ways (from the chains' own contacts: nothing is collided here).
            const first = chains[binding[vertex * 4]];
            const second = chains[binding[vertex * 4 + 1]];
            const last = first.count - 1;
            const k = Math.min(last, Math.round(Math.min(last, (down / (first.length || 1)) * last)));
            const by = first.touched[k];
            if (by && second.count === first.count && second.touched[k] === by) {
              const a = k * 3;
              const n1 = first.out;
              const n2 = second.out;
              const turned = Math.hypot(n1[a] - n2[a], n1[a + 1] - n2[a + 1], n1[a + 2] - n2[a + 2]);
              const apart = Math.hypot(first.local[a] - second.local[a], first.local[a + 1] - second.local[a + 1], first.local[a + 2] - second.local[a + 2]);
              const lift = (share * (1 - share) * apart * turned * config.chord) / 2;
              if (lift > 1e-5) {
                // (The mean way out, from the world into the head's space.)
                const mx = n1[a] + n2[a];
                const my = n1[a + 1] + n2[a + 1];
                const mz = n1[a + 2] + n2[a + 2];
                const lx = v[0] * mx + v[4] * my + v[8] * mz;
                const ly = v[1] * mx + v[5] * my + v[9] * mz;
                const lz = v[2] * mx + v[6] * my + v[10] * mz;
                const size = Math.hypot(lx, ly, lz);
                if (size > 1e-6) {
                  x += (lx / size) * lift;
                  y += (ly / size) * lift;
                  z += (lz / size) * lift;
                  lifted = true;
                }
              }
            }
          }
          if (gone > 0.001) {
            // Its place on its own chain alone, its offset from that chain turned as the chain has.
            const chain = chains[binding[vertex * 4 + own[vertex]]];
            const last = chain.count - 1;
            const along = Math.min(last, (down / (chain.length || 1)) * last);
            const k = Math.min(last - 1, Math.floor(along));
            const f = along - k;
            const g = 1 - f;
            const at = chain.local;
            const a = k * 3;
            const m = chain.turns;
            const n = k * 9;
            const qx = ownOffsets[i];
            const qy = ownOffsets[i + 1];
            const qz = ownOffsets[i + 2];
            const sx = at[a] * g + at[a + 3] * f + (m[n] * g + m[n + 9] * f) * qx + (m[n + 3] * g + m[n + 12] * f) * qy + (m[n + 6] * g + m[n + 15] * f) * qz;
            const sy = at[a + 1] * g + at[a + 4] * f + (m[n + 1] * g + m[n + 10] * f) * qx + (m[n + 4] * g + m[n + 13] * f) * qy + (m[n + 7] * g + m[n + 16] * f) * qz;
            const sz = at[a + 2] * g + at[a + 5] * f + (m[n + 2] * g + m[n + 11] * f) * qx + (m[n + 5] * g + m[n + 14] * f) * qy + (m[n + 8] * g + m[n + 17] * f) * qz;
            x += (sx - x) * gone;
            y += (sy - y) * gone;
            z += (sz - z) * gone;
          }
          if (lifted || gone > 0.001) {
            // (And no further from its own root than its hair is long: a strand rooted between two chains slants to one
            // of them, it does not stretch to it; near the scalp the sheet stays whole.)
            const rx = x - roots[i];
            const ry = y - roots[i + 1];
            const rz = z - roots[i + 2];
            const far = Math.sqrt(rx * rx + ry * ry + rz * rz);
            const long = reach[vertex] * config.slack;
            if (far > long) {
              x = roots[i] + (rx * long) / far;
              y = roots[i + 1] + (ry * long) / far;
              z = roots[i + 2] + (rz * long) / far;
            }
          }
          array[i] = x;
          array[i + 1] = y;
          array[i + 2] = z;
        }
        position.needsUpdate = true;
      }
    },
    /** Throw the hanging hair: `direction` (world), `speed` (m/s at the tips). */
    kick(direction, speed) {
      for (const chain of chains) {
        if (!chain.started) continue;
        wake(chain);
        for (let k = 1; k < chain.count; k += 1) {
          const push = -speed * (k / (chain.count - 1)) * (1 / 60);
          for (let axis = 0; axis < 3; axis += 1) chain.previous[k * 3 + axis] += direction.getComponent(axis) * push;
        }
      }
    },
  };
}
