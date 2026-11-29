// Hair that swings (photo faces): chains of a few nodes hung from the head
// (hairmass.js gives them: a ring round the head for a hang, one for each
// ponytail, rope and ringlet), simulated in the world (Verlet: what the
// head's turning, ducking and running leaves behind swings after it), each
// link held to its length, bent back towards the shape it was cut to (its
// rest, carried round by the head: a stiffness that is strongest at the root
// and fades to the tips, so the ends swing most), damped, pulled down by
// gravity, and kept out of the head (an ellipsoid fitted to it, fuller in
// front for the nose and cheeks), off the face (hair cut behind it stays
// behind it), out of the neck and the body's capsules (trunk, shoulders,
// upper arms: render.js dangleColliders, the trunk's grown to the armour
// worn over it). A hang's neighbouring chains are held near their rest
// spacing, so a fast turn cannot pull the hang into a thin sheet.
//
// Each hair vertex follows its chain by how far down it is: a hang's vertex
// moves with the two chains either side of it (offset, as the chains lie a
// column or more away from it); a rope's, ringlet's or tail's turns with its
// link (its offset from the chain's axis rotated from the link's rest
// direction to where it points now), so a piece bends along its chain and
// never cuts through the head between two nodes. What lies on the scalp does
// not move.
//
// How each chain swings comes from what the hair on it physically is (its
// `matter`: how it is bound, how thick, its texture) and how long it hangs,
// by one rule (HAIR_SWING.rule, hairSwingOf): its stiffness from how its
// bending stiffness stands to its own weight's lever (a cantilever's
// gravity-bending number), its damping from the strands rubbing, the wind it
// catches from its drag over its mass. Loose long hair is the softest and
// catches the most air; a plait is a heavy rope that bends as one; a curl
// springs; a knot and cropped hair have no chain and do not move.
//
// The wind is the place's (clothwind.js AIR_NOW: the same air the banners fly
// in, gusting), less the hair's own speed through it (a man running drags his
// hair back), with a flutter on it that quickens as the wind rises.
//
// After the chains, every vertex that moves is kept out of the neck and the
// body's capsules itself (not only the chains' nodes: the sheet and tubes
// between them would cut through a shoulder the nodes lie either side of).
//
// Cheap: chains of six to ten nodes, no allocation a frame, one pass over the
// hair's vertices; only for the fighters drawn in full (a crowd's heads have no
// hair geometry), and off under a helmet unless something hangs below it.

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
  // Length passes a substep: two hold a six-node chain to within a few per cent of its rest length.
  passes: 2,
  // Pushed out to this share of a collider's radius (and the head's ellipsoid grown by it): the hair lies on, not in.
  clearance: 1.06,
  // A hang's chain eased this much towards each neighbour's swing (a missing one counts as still), so the hang moves as one
  // mass in broad waves and a short side lock beside a long back (a hime's) bends with it instead of tearing.
  neighbour: 0.2,
  // Neighbouring chains of a hang no further apart than this share of their rest spacing (the strands between them are
  // one sheet: it stretches a little, not to twice its width).
  spread: 1.2,
  // The neck (not one of the body's colliders): a capsule from between the shoulders to the head, this share of the head
  // collider's radius (0.7: a neck is some 12 cm across but deeper at the nape, where the muscles rise into the skull; at
  // 0.5 the nape's hair sank into the neck, measured by tools/clipcheck/hairrun.mjs).
  neck: 0.7,
  // Wet hair (`wet` 0..1 on the swing, set by wetview.js): the water's weight is several times the hair's own, so the cut
  // no longer holds it up (`stiffness` × this at wet through: it hangs straight down); the strands stick to each other and
  // move as one damp mass that does not swing on (`damping` × this); and they stick to what they touch: a node within
  // `reach` (of the head collider's radius) of the head, the neck or the body is drawn onto it by `cling` a substep and
  // loses its speed there, so wet hair lies to the skull and the neck instead of standing off them.
  wet: { stiffness: 0.25, damping: 5, cling: 0.3, reach: 0.9 },
  // A head moved more than this in one frame (m; a sprint's head moves 0.15 m a frame at 30 fps) was placed, not moved.
  jump: 0.4,
  // The head's ellipsoid drawn in at its sides by this share at its foot (the jaw and the neck are narrower than the skull: a
  // bob's ends hanging in under the ears were held out from them).
  jaw: 0.22,
  // A strand does not stretch: no moving vertex is drawn further from its root than the hair between them is long, but for
  // this slack (3%: what a waved lock gains pulled straight).
  slack: 1.03,
  // The limbs (render.js hairBodyColliders' parts): what comes up through hanging hair parts it, it does not lift it. A node
  // or a vertex over a limb's axis is put out of it sideways, at the height it is, where the other colliders put it out the
  // nearest way (hair lies on the shoulders and the back; put out the nearest way of a glove raised under it, it was
  // carried up on the glove and stood over the head). So a hand does not gather hair up: a limit of this rule.
  aside: ['arm', 'forearm', 'hand'],
  // Hair's friction on what it lies on (on skin and smooth cloth about 0.2; at 0.4 it lay where it was thrown, on a shoulder
  // or across the back, and came to rest a hand apart from one time to the next). Pushed out of a collider, a node is moved, not
  // thrown: it loses what speed it had into it, and of its speed along it as much as it is pressed times this. (It was
  // thrown: put out of a glove or a shoulder in one substep it left at metres a second, hair stood up off the head and was
  // still moving seconds after the head had stopped.)
  friction: 0.2,
  stick: 1.6,
  // A moving vertex is laid this far (m) off a collider's surface past its clearance: off the skin, not in its plane (and over the
  // few points of a fitted capsule's body that stand out past it, render.js HAIR_FIT skinShare).
  skin: 0.006,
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
 * Swing for a head's hair meshes (children of the head's group, in its space; each geometry's `userData.swing`: per vertex
 * chain a, chain b, b's share, how far down) on `chains` (local rest points, root first; optional `stiffness`, `tipShare`,
 * `damping`; `ahead`: how far forward of its rest a node may swing; `ring`: one of a hang's chains; otherwise its piece
 * turns with it). `head`: the head in local space (hairmass.js
 * headEllipsoid: `centre`, `radii` [front, back, up-down, side], the `face` box hair behind it stays out of). Null when nothing
 * hangs. `update(dt, group, colliders)` each frame; `kick(direction, speed)` throws it.
 */
export function buildHairSwing(meshes, chainSpecs, head) {
  const config = HAIR_SWING;
  if (!chainSpecs.length) return null;
  const face = head.face;
  const chains = chainSpecs.map((spec) => {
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
    // Its swing from what its hair is and how long it hangs (hairSwingOf; the head's group is at the body's own scale, so
    // the rest's lengths are metres); a spec's own numbers, if given, over it.
    const swing = spec.matter ? hairSwingOf(spec.matter, length) : { stiffness: config.stiffness, tipShare: config.tipShare, damping: config.damping, drag: 0 };
    return {
      count, rest, segments, length, behind, ring: Boolean(spec.ring), shell: Boolean(spec.shell), ahead: spec.ahead, matter: spec.matter ?? null,
      stiffness: spec.stiffness ?? swing.stiffness, tipShare: spec.tipShare ?? swing.tipShare, damping: spec.damping ?? swing.damping, drag: swing.drag,
      // Its flutter's own phase.
      phase: Math.random() * Math.PI * 2,
      world: new Float32Array(count * 3), previous: new Float32Array(count * 3), raw: new Float32Array(count * 3), offsets: new Float32Array(count * 3),
      // Each link's turn from its rest direction (a 3×3 matrix, column-major), for the pieces that turn with their chain.
      turns: spec.ring || spec.shell ? null : new Float32Array(count * 9),
      started: false,
    };
  });
  // The ring's neighbours (the hang's chains, in order round the head), and their rest spacing node by node.
  const ring = chains.filter((chain) => chain.ring);
  ring.forEach((chain, i) => {
    const right = ring[(i + 1) % ring.length];
    const spacing = new Float32Array(chain.count);
    for (let k = 0; k < chain.count; k += 1) {
      const [x, y, z] = [chain.rest[k * 3] - right.rest[k * 3], chain.rest[k * 3 + 1] - right.rest[k * 3 + 1], chain.rest[k * 3 + 2] - right.rest[k * 3 + 2]];
      spacing[k] = Math.hypot(x, y, z);
    }
    Object.assign(chain, { left: ring[(i + ring.length - 1) % ring.length], right, spacing });
  });
  const entries = meshes.filter((mesh) => mesh.geometry.userData.swing).map((mesh) => {
    const rest = Float32Array.from(mesh.geometry.attributes.position.array);
    const binding = mesh.geometry.userData.swing;
    // Each moving vertex's root (its chains' roots, by its share of each) and the hair between them: as far down its chain
    // as it is bound and as far off the chain there as it was cut, or its straight distance where that is more.
    const roots = new Float32Array(rest.length);
    const reach = new Float32Array(rest.length / 3);
    for (let vertex = 0; vertex < reach.length; vertex += 1) {
      const down = binding[vertex * 4 + 3];
      if (down <= 0) continue;
      const share = binding[vertex * 4 + 2];
      let off = 0;
      for (let axis = 0; axis < 3; axis += 1) {
        let root = 0;
        let onChain = 0;
        for (let pick = 0; pick < 2; pick += 1) {
          const chain = chains[binding[vertex * 4 + pick]];
          const weight = pick ? share : 1 - share;
          const last = chain.count - 1;
          const along = Math.min(last, (down / (chain.length || 1)) * last);
          const k = Math.min(last - 1, Math.floor(along));
          root += weight * chain.rest[axis];
          onChain += weight * (chain.rest[k * 3 + axis] + (chain.rest[k * 3 + 3 + axis] - chain.rest[k * 3 + axis]) * (along - k));
        }
        roots[vertex * 3 + axis] = root;
        off += (rest[vertex * 3 + axis] - onChain) ** 2;
      }
      const straight = Math.hypot(rest[vertex * 3] - roots[vertex * 3], rest[vertex * 3 + 1] - roots[vertex * 3 + 1], rest[vertex * 3 + 2] - roots[vertex * 3 + 2]);
      reach[vertex] = Math.max(down + Math.sqrt(off), straight);
    }
    return { mesh, rest, binding, roots, reach };
  });
  const matrix = new THREE.Matrix4();
  const inverse = new THREE.Matrix4();
  const e = matrix.elements;
  const v = new THREE.Vector3();
  const w = new THREE.Vector3();
  const q = new THREE.Vector3();
  const came = new THREE.Vector3();
  const before = new THREE.Vector3();
  const upLocal = new THREE.Vector3();
  const onHead = new THREE.Vector3();
  const pressed = new THREE.Vector3();
  const was = new THREE.Vector3();
  const turn = new THREE.Quaternion();
  const turnMatrix = new THREE.Matrix4();
  const neck = { a: new THREE.Vector3(), b: new THREE.Vector3(), radius: 0 };
  const localColliders = [];
  const localPool = [];
  let scale = 1;
  const lastHead = new THREE.Vector3(Infinity, 0, 0);
  let enabled = true;
  let wet = 0;

  // The head (local): an ellipsoid, fuller in front (the nose and cheeks) than behind; a point inside is pushed out along its
  // scaled direction. Then, for a node cut behind the face, the face's box: out of it by the shorter way, back or sideways.
  function keepOffHead(position, behindFace, mostForward) {
    v.copy(position).applyMatrix4(inverse).sub(head.centre);
    const [front, back, ay, az] = head.radii;
    const c = config.clearance;
    const ax = v.x > 0 ? front : back;
    // (Narrower below the ears, as the jaw and the back of the neck are: the ellipsoid's sides drawn in by `jaw` at its foot.)
    const azAt = v.y < 0 ? az * (1 - config.jaw * Math.min(1, -v.y / ay)) : az;
    const inside = (v.x / (ax * c)) ** 2 + (v.y / (ay * c)) ** 2 + (v.z / (azAt * c)) ** 2;
    let moved = false;
    if (inside < 1 && inside > 1e-9) {
      v.multiplyScalar(1 / Math.sqrt(inside));
      moved = true;
    }
    v.add(head.centre);
    // A piece hung beside the face goes no further forward than its rest and a little (it swings back and out, never across).
    if (v.x > mostForward) {
      v.x = mostForward;
      moved = true;
    }
    if (behindFace && v.x > face.x && Math.abs(v.z) < face.side && v.y < face.top && v.y > face.bottom) {
      const outward = face.side - Math.abs(v.z);
      if (v.x - face.x < outward) v.x = face.x;
      else v.z = Math.sign(v.z || 1) * face.side;
      moved = true;
    }
    if (moved) position.copy(v.applyMatrix4(matrix));
  }
  // A capsule from `a` to `b`, `radius` at `a` and `radiusB` at `b` (a taper: its radius runs evenly between). `open`: 'top',
  // nothing past `b` (the trunk's capsules, which end flat at the shoulders: render.js hairBodyColliders gives them a taper
  // from there up to the neck's root in place of a round end), 'bottom', nothing before `a` (that taper).
  // `from`: where the point was the substep before: one that has gone through past the capsule's axis is put out on the
  // side it came from (it slides on the collider; put out the nearest way it came out of the far side of a glove or an arm).
  // `aside`: a limb's (HAIR_SWING.aside): a point over its axis is put out sideways at its own height, not lifted.
  function pushOutOfCapsule(position, a, b, radius, radiusB = radius, open = null, from = null, aside = false) {
    w.subVectors(b, a);
    const span = w.lengthSq();
    const along = span > 1e-12 ? q.subVectors(position, a).dot(w) / span : 0;
    if ((open === 'top' && along > 1) || (open === 'bottom' && along < 0)) return;
    const t = Math.max(0, Math.min(1, along));
    q.copy(a).addScaledVector(w, t);
    v.subVectors(position, q);
    const distance = v.length();
    const wanted = (radius + (radiusB - radius) * t) * config.clearance;
    if (distance >= wanted) return;
    if (aside && v.y > 0) {
      // (Level with where it is, as far from the axis as clears it at that height; straight over the axis, the way it
      // lies from the head.)
      const up = v.y;
      v.y = 0;
      if (v.lengthSq() < 1e-10) v.set(position.x - matrix.elements[12], 0, position.z - matrix.elements[14]);
      if (v.lengthSq() < 1e-10) v.set(1, 0, 0);
      v.setLength(Math.sqrt(Math.max(0, wanted * wanted - up * up)));
      return void position.set(q.x + v.x, q.y + up, q.z + v.z);
    }
    // (Not for a limb: a glove moves a hand's breadth in a substep, and "the side it came from", taken from where the glove
    // is now, was as often as not over it: hair under a passing glove was set on top of it and stood over the head.)
    if (from && !aside) {
      came.subVectors(from, q);
      if (came.dot(v) < 0 && came.lengthSq() > 1e-10) return void position.copy(q).addScaledVector(came.normalize(), wanted);
    }
    if (distance > 1e-6) position.copy(q).addScaledVector(v, wanted / distance);
  }
  // The body's capsules a point is kept out of: each, and the taper over a trunk capsule's end (`top`: the neck's root,
  // `topShare` times as wide there as the neck's capsule).
  // (`limbs`: the limbs alone, HAIR_SWING.aside, or all but them.)
  function keepOffBody(position, colliders, from = null, limbs = false) {
    for (const collider of colliders) {
      if (collider.a === collider.b || collider.part === 'leg' || config.aside.includes(collider.part) !== limbs) continue;
      pushOutOfCapsule(position, collider.a, collider.b, collider.radius, collider.radius, collider.top ? 'top' : null, from, config.aside.includes(collider.part));
      if (collider.top && neck.radius) pushOutOfCapsule(position, collider.b, collider.top, collider.radius, (collider.topRadius ?? neck.radius * (collider.topShare ?? 1)), 'bottom', from);
    }
  }

  // How far in the head's ellipsoid (keepOffHead's) a point of the head's space lies: under 1 inside it (the square of its
  // share of the way out from the centre).
  function inHead(px, py, pz) {
    const [front, back, ay, az] = head.radii;
    const c = config.clearance;
    const hx = px - head.centre.x;
    const hy = py - head.centre.y;
    const hz = pz - head.centre.z;
    const ax = hx > 0 ? front : back;
    const azAt = hy < 0 ? az * (1 - config.jaw * Math.min(1, -hy / ay)) : az;
    return (hx / (ax * c)) ** 2 + (hy / (ay * c)) ** 2 + (hz / (azAt * c)) ** 2;
  }

  // Wet hair drawn onto the nearest of what it hangs by (the head's ellipsoid, the neck, the body's capsules), if within reach.
  const stuck = new THREE.Vector3();
  function clingTo(position, previous, i, colliders, share) {
    const reach = head.radii[2] * scale * config.wet.reach;
    let nearest = reach;
    // The head: the point on its ellipsoid along the node's own direction from its centre.
    v.copy(position).applyMatrix4(inverse).sub(head.centre);
    const [front, back, ay, az] = head.radii;
    const ax = v.x > 0 ? front : back;
    const inside = Math.sqrt((v.x / ax) ** 2 + (v.y / ay) ** 2 + (v.z / az) ** 2);
    if (inside > 1e-6) {
      w.copy(v).multiplyScalar(config.clearance / inside).add(head.centre).applyMatrix4(matrix);
      const gap = w.distanceTo(position);
      if (gap < nearest) {
        nearest = gap;
        stuck.copy(w);
      }
    }
    const capsule = (a, b, radius) => {
      w.subVectors(b, a);
      const span = w.lengthSq();
      const t = span > 1e-12 ? Math.max(0, Math.min(1, q.subVectors(position, a).dot(w) / span)) : 0;
      q.copy(a).addScaledVector(w, t);
      v.subVectors(position, q);
      const distance = v.length();
      const gap = distance - radius * config.clearance;
      if (gap >= nearest || distance < 1e-6) return;
      nearest = gap;
      stuck.copy(q).addScaledVector(v, (radius * config.clearance) / distance);
    };
    if (neck.radius) capsule(neck.a, neck.b, neck.radius);
    for (const collider of colliders) if (collider.a !== collider.b && collider.part !== 'leg') capsule(collider.a, collider.b, collider.radius);
    if (nearest >= reach) return;
    position.lerp(stuck, share);
    // (Stuck there: most of its speed is lost to what it lies on.)
    for (let axis = 0; axis < 3; axis += 1) previous[i + axis] += (position.getComponent(axis) - previous[i + axis]) * share;
  }

  const x = new THREE.Vector3();
  const target = new THREE.Vector3();
  const other = new THREE.Vector3();
  // The air past the hair this substep: the wind (world m/s) with its flutter, set in update.
  const air = { x: 0, z: 0, speed: 0, rate: 0 };
  let clock = 0;
  function step(h, colliders) {
    const gravity = -config.gravity * h * h;
    const flutter = config.flutter;
    for (const chain of chains) {
      const { count, rest, world, previous, segments } = chain;
      if (!chain.started) {
        for (let k = 0; k < count; k += 1) {
          v.fromArray(rest, k * 3).applyMatrix4(matrix);
          v.toArray(world, k * 3);
          v.toArray(previous, k * 3);
        }
        chain.started = true;
      }
      // The root rides the head.
      v.fromArray(rest, 0).applyMatrix4(matrix).toArray(world, 0);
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
        for (let axis = 0; axis < 3; axis += 1) {
          const now = world[i + axis];
          world[i + axis] = now + (now - previous[i + axis]) * keep + (axis === 1 ? gravity : 0) + (axis === 0 ? rx : axis === 1 ? ry : rz);
          previous[i + axis] = now;
        }
      }
      for (let pass = 0; pass < config.passes; pass += 1) {
        for (let k = 1; k < count; k += 1) {
          const i = k * 3;
          x.fromArray(world, i);
          q.fromArray(world, i - 3);
          if (pass === 0) {
            // Bent back towards the cut: the rest link (turned with the head) from the node above.
            target.fromArray(rest, i).sub(v.fromArray(rest, i - 3)).transformDirection(matrix).multiplyScalar(segments[k] * scale).add(q);
            const bend = chain.stiffness * (1 - (1 - chain.tipShare) * ((k - 1) / Math.max(1, count - 2)));
            x.lerp(target, bend * set);
          }
          // Held to the link's length.
          v.subVectors(x, q);
          const span = v.length() || 1e-6;
          x.copy(q).addScaledVector(v, (segments[k] * scale) / span);
          // (A volume's shell chains lie inside the hair over the head: they spring, they do not collide.)
          if (!chain.shell) {
            before.copy(x);
            was.fromArray(previous, i);
            keepOffHead(x, chain.behind[k], chain.ahead === undefined ? Infinity : chain.rest[i] + chain.ahead);
            if (neck.radius) pushOutOfCapsule(x, neck.a, neck.b, neck.radius, neck.radius, null, was);
            keepOffBody(x, colliders, was);
            onHead.copy(x);
            keepOffBody(x, colliders, was, true);
            // Pressed by a limb against the head (a glove held by the cheek): hair stays where it is pressed. Put
            // out of the one into the other and back, it climbed the head to the only way out, up, and stood over the crown.
            let pinned = false;
            if (x.distanceToSquared(onHead) > 1e-14) {
              pressed.copy(x);
              // (The head alone: between an arm and the neck there is room, and hair held there hung crumpled in the air.)
              keepOffHead(pressed, false, Infinity);
              if (pressed.distanceToSquared(x) > 1e-12) {
                // (Where it was the substep before, not where the head has just put it out to: put out of the head and
                // held there each substep, it crept up the skull a hair's breadth at a time and over the crown.)
                x.copy(was);
                pinned = true;
              }
            }
            // Moved, not thrown: what speed it had into the collider is lost (it does not bounce, nor leave at the speed it was
            // put out), and along the collider it is rubbed by as much as it is pressed, `friction` of it (Coulomb's: pressed
            // harder than it slides, it stays where it lies; so hair comes to rest on a shoulder, it does not creep down it).
            if (pinned) {
              x.toArray(previous, i);
            } else if (x.distanceToSquared(before) > 1e-14) {
              came.subVectors(x, before).normalize();
              v.subVectors(before, was);
              const into = v.dot(came);
              if (into < 0) {
                v.addScaledVector(came, -into);
                const along = v.length();
                const rubbed = -into * config.friction;
                // (Still, it holds a little harder than it rubs once it slides, `stick`: hair that has come to rest stays,
                // and does not let go again and again in small slides.)
                if (along <= rubbed * config.stick) v.set(0, 0, 0);
                else v.multiplyScalar(1 - rubbed / along);
              }
              previous[i] = x.x - v.x;
              previous[i + 1] = x.y - v.y;
              previous[i + 2] = x.z - v.z;
            }
          }
          if (wet > 0.05 && pass === config.passes - 1) clingTo(x, previous, i, colliders, config.wet.cling * wet);
          x.toArray(world, i);
        }
      }
    }
    // A hang's sheet: neighbouring chains pulled together where they have spread past `spread` of their rest spacing.
    for (const chain of ring) {
      const { right } = chain;
      for (let k = 1; k < chain.count; k += 1) {
        const i = k * 3;
        x.fromArray(chain.world, i);
        other.fromArray(right.world, i);
        v.subVectors(other, x);
        const span = v.length();
        const most = chain.spacing[k] * scale * config.spread;
        if (span <= most || span < 1e-6) continue;
        const pull = (span - most) / (2 * span);
        x.addScaledVector(v, pull).toArray(chain.world, i);
        other.addScaledVector(v, -pull).toArray(right.world, i);
      }
    }
  }

  // Each link's turn (a piece's chain): from its rest direction to its direction now, both in the head's space.
  const from = new THREE.Vector3();
  function linkTurns(chain) {
    const { count, rest, raw, turns } = chain;
    for (let k = 0; k < count - 1; k += 1) {
      from.fromArray(rest, k * 3 + 3).sub(v.fromArray(rest, k * 3)).normalize();
      w.fromArray(raw, k * 3 + 3).add(q.fromArray(rest, k * 3 + 3)).sub(v.fromArray(raw, k * 3).add(x.fromArray(rest, k * 3))).normalize();
      turn.setFromUnitVectors(from, w);
      turnMatrix.makeRotationFromQuaternion(turn);
      const t = turnMatrix.elements;
      turns.set([t[0], t[1], t[2], t[4], t[5], t[6], t[8], t[9], t[10]], k * 9);
    }
    turns.copyWithin((count - 1) * 9, (count - 2) * 9, (count - 1) * 9);
  }

  return {
    chains,
    /** Each swinging mesh with its rest positions and its vertices' bindings (for the tools that measure the hair). */
    entries,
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
      if (value) for (const chain of chains) chain.started = false;
    },
    /** One frame: `group` is the head's group (its world matrix places the rest), `colliders` the body's capsules. */
    update(dt, group, colliders = []) {
      // (The body's capsules kept even when paused: a bench steps the hair by hand, tools/photofaces/harness.js.)
      this.colliders = colliders;
      if (!enabled || dt <= 0) return;
      group.updateMatrixWorld(true);
      matrix.copy(group.matrixWorld);
      // The head moved further than it can in a frame (placed, respawned, a cut): the hair starts again from its rest.
      v.set(e[12], e[13], e[14]);
      if (v.distanceTo(lastHead) > config.jump) for (const chain of chains) chain.started = false;
      lastHead.copy(v);
      inverse.copy(matrix).invert();
      scale = Math.hypot(e[0], e[1], e[2]);
      // The neck: from between the shoulders up to the head collider's centre.
      const headCollider = colliders.find((collider) => collider.a === collider.b);
      const shoulders = colliders.find((collider) => collider.part === 'shoulders');
      if (headCollider && shoulders) {
        neck.a.copy(shoulders.a).add(shoulders.b).multiplyScalar(0.5);
        neck.b.copy(headCollider.a);
        neck.radius = headCollider.radius * config.neck;
      }
      // The air now (clothwind.js AIR_NOW, the place's gusting wind) and the flutter's rate for its speed.
      air.x = AIR_NOW.x;
      air.z = AIR_NOW.z;
      air.speed = AIR_NOW.speed;
      air.rate = config.flutter.still + config.flutter.hz * air.speed;
      clock += Math.min(dt, config.maxStep);
      const steps = config.substeps;
      const h = Math.min(dt, config.maxStep) / steps;
      for (let s = 0; s < steps; s += 1) step(h, colliders);
      // The colliders in the head's space, for the vertices (the neck's and the body's capsules but the legs).
      localColliders.length = 0;
      const local = (a, b, radius, radiusB = radius, open = 0, aside = false) => {
        const entry = localPool[localColliders.length] ?? (localPool[localColliders.length] = { a: new THREE.Vector3(), b: new THREE.Vector3(), radius: 0, radiusB: 0, open: 0, aside: false });
        entry.aside = aside;
        entry.a.copy(a).applyMatrix4(inverse);
        entry.b.copy(b).applyMatrix4(inverse);
        entry.radius = (radius * config.clearance + config.skin) / scale;
        entry.radiusB = (radiusB * config.clearance + config.skin) / scale;
        // (1: nothing past `b`; -1: nothing before `a`: pushOutOfCapsule's `open`.)
        entry.open = open;
        localColliders.push(entry);
      };
      if (neck.radius) local(neck.a, neck.b, neck.radius);
      for (const collider of colliders) {
        if (collider.a === collider.b || collider.part === 'leg') continue;
        local(collider.a, collider.b, collider.radius, collider.radius, collider.top ? 1 : 0, config.aside.includes(collider.part));
        if (collider.top && neck.radius) local(collider.b, collider.top, collider.radius, (collider.topRadius ?? neck.radius * (collider.topShare ?? 1)), -1);
      }
      // (The world's up in the head's space, for the limbs' `aside`.)
      upLocal.set(0, 1, 0).transformDirection(inverse);
      // Each node's swing, in the head's space (its world place brought back, less its rest), eased towards its neighbours'
      // on a hang; a piece's link turns.
      for (const chain of chains) {
        for (let k = 0; k < chain.count; k += 1) {
          v.fromArray(chain.world, k * 3).applyMatrix4(inverse).sub(w.fromArray(chain.rest, k * 3));
          v.toArray(chain.raw, k * 3);
        }
      }
      const share = config.neighbour;
      for (const chain of chains) {
        const { raw, offsets } = chain;
        if (!chain.ring || ring.length < 2) {
          offsets.set(raw);
          if (chain.turns) linkTurns(chain);
          continue;
        }
        const { left, right } = chain;
        for (let i = 0; i < raw.length; i += 1) offsets[i] = raw[i] * (1 - 2 * share) + share * (left.raw[i] + right.raw[i]);
      }
      for (const { mesh, rest, binding, roots, reach } of entries) {
        const position = mesh.geometry.attributes.position;
        const array = position.array;
        for (let vertex = 0, i = 0; i < rest.length; vertex += 1, i += 3) {
          const down = binding[vertex * 4 + 3];
          if (down <= 0) continue;
          let px = 0;
          let py = 0;
          let pz = 0;
          const share = binding[vertex * 4 + 2];
          for (let pick = 0; pick < 2; pick += 1) {
            const weight = pick ? share : 1 - share;
            if (weight <= 0) continue;
            const chain = chains[binding[vertex * 4 + pick]];
            const last = chain.count - 1;
            const along = Math.min(last, (down / (chain.length || 1)) * last);
            const k = Math.min(last - 1, Math.floor(along));
            const f = along - k;
            const o = chain.offsets;
            const r0 = chain.rest;
            if (!chain.turns) {
              // A hang: the chain's swing at this depth, added to the vertex's rest.
              px += weight * (rest[i] + o[k * 3] + (o[k * 3 + 3] - o[k * 3]) * f);
              py += weight * (rest[i + 1] + o[k * 3 + 1] + (o[k * 3 + 4] - o[k * 3 + 1]) * f);
              pz += weight * (rest[i + 2] + o[k * 3 + 2] + (o[k * 3 + 5] - o[k * 3 + 2]) * f);
              continue;
            }
            // A piece: its place on the chain's axis now, and its offset from the axis turned with the link.
            const bx = r0[k * 3] + (r0[k * 3 + 3] - r0[k * 3]) * f;
            const by = r0[k * 3 + 1] + (r0[k * 3 + 4] - r0[k * 3 + 1]) * f;
            const bz = r0[k * 3 + 2] + (r0[k * 3 + 5] - r0[k * 3 + 2]) * f;
            const ox = rest[i] - bx;
            const oy = rest[i + 1] - by;
            const oz = rest[i + 2] - bz;
            const m = chain.turns;
            const n = k * 9;
            px += weight * (bx + o[k * 3] + (o[k * 3 + 3] - o[k * 3]) * f + m[n] * ox + m[n + 3] * oy + m[n + 6] * oz);
            py += weight * (by + o[k * 3 + 1] + (o[k * 3 + 4] - o[k * 3 + 1]) * f + m[n + 1] * ox + m[n + 4] * oy + m[n + 7] * oz);
            pz += weight * (bz + o[k * 3 + 2] + (o[k * 3 + 5] - o[k * 3 + 2]) * f + m[n + 2] * ox + m[n + 5] * oy + m[n + 8] * oz);
          }
          // Kept out of the neck and the body (each vertex itself: the surface between two chains' nodes would cut a
          // shoulder they lie either side of).
          // Kept out of the head itself, as its chain's nodes are (a vertex moves by its chains' swing added to where it was
          // cut: swung far, the sheet between two chains went through the skull and out over the crown).
          // (Put out level, round the head at the height it is, not up over it: the hair between two chains that have swung
          // to one side lies round the back of the head.)
          const deep = inHead(px, py, pz);
          if (deep < 1 && deep > 1e-9) {
            const [front, back, ay, az] = head.radii;
            const c = config.clearance;
            const ox = px - head.centre.x;
            const oy = py - head.centre.y;
            const oz = pz - head.centre.z;
            const ax = ox > 0 ? front : back;
            const azAt = oy < 0 ? az * (1 - config.jaw * Math.min(1, -oy / ay)) : az;
            const level = (ox / (ax * c)) ** 2 + (oz / (azAt * c)) ** 2;
            const room = 1 - (oy / (ay * c)) ** 2;
            if (level > 1e-6 && room > 0) {
              const out = Math.sqrt(room / level);
              px = head.centre.x + ox * out;
              pz = head.centre.z + oz * out;
            } else {
              const out = 1 / Math.sqrt(deep);
              px = head.centre.x + ox * out;
              py = head.centre.y + oy * out;
              pz = head.centre.z + oz * out;
            }
          }
          // (Where it lay before the first limb put it out, and whether one did: `pressedBy`.)
          let hx = px;
          let hy = py;
          let hz = pz;
          let pressedBy = false;
          for (let c = 0; c < localColliders.length; c += 1) {
            const { a, b, radius, radiusB, open, aside } = localColliders[c];
            if (aside && !pressedBy) {
              hx = px;
              hy = py;
              hz = pz;
            }
            const wx = b.x - a.x;
            const wy = b.y - a.y;
            const wz = b.z - a.z;
            const span = wx * wx + wy * wy + wz * wz;
            const along = span > 1e-12 ? ((px - a.x) * wx + (py - a.y) * wy + (pz - a.z) * wz) / span : 0;
            if ((open > 0 && along > 1) || (open < 0 && along < 0)) continue;
            const t = Math.max(0, Math.min(1, along));
            const girth = radius + (radiusB - radius) * t;
            let dx = px - (a.x + wx * t);
            let dy = py - (a.y + wy * t);
            let dz = pz - (a.z + wz * t);
            let distance = Math.sqrt(dx * dx + dy * dy + dz * dz);
            if (distance >= girth) continue;
            const lift = aside ? dx * upLocal.x + dy * upLocal.y + dz * upLocal.z : 0;
            if (lift > 0) {
              // (A limb: out sideways at its own height, pushOutOfCapsule's `aside`.)
              dx -= lift * upLocal.x;
              dy -= lift * upLocal.y;
              dz -= lift * upLocal.z;
              const level = Math.sqrt(dx * dx + dy * dy + dz * dz);
              if (level < 1e-6) continue;
              const want = Math.sqrt(Math.max(0, girth * girth - lift * lift)) / level;
              px = a.x + wx * t + dx * want + lift * upLocal.x;
              py = a.y + wy * t + dy * want + lift * upLocal.y;
              pz = a.z + wz * t + dz * want + lift * upLocal.z;
              pressedBy = true;
              continue;
            }
            // (Gone through past the axis: out on the side it was drawn the frame before, pushOutOfCapsule's `from`.)
            const lx = array[i] - (a.x + wx * t);
            const ly = array[i + 1] - (a.y + wy * t);
            const lz = array[i + 2] - (a.z + wz * t);
            if (!aside && lx * dx + ly * dy + lz * dz < 0) {
              dx = lx;
              dy = ly;
              dz = lz;
              distance = Math.sqrt(dx * dx + dy * dy + dz * dz);
            }
            if (distance < 1e-6) continue;
            const out = girth / distance;
            if (aside) pressedBy = true;
            px = a.x + wx * t + dx * out;
            py = a.y + wy * t + dy * out;
            pz = a.z + wz * t + dz * out;
          }
          // (Pressed between the head and what pushed it: it stays where it was, as its chain's nodes do.)
          if (pressedBy && inHead(px, py, pz) < 1) {
            px = hx;
            py = hy;
            pz = hz;
          }
          // Kept off the face as the chains' nodes are (keepOffHead): a vertex cut behind the face's box is put out of it by
          // the shorter way, back or sideways (the nodes alone left the tips of the sheet and of the locks between them to
          // blow across the cheek and the eyes).
          if (px > face.x && py < face.top && py > face.bottom) {
            if (rest[i] < face.x) {
              const beside = face.side - Math.abs(pz);
              if (beside > 0) {
                if (px - face.x < beside) px = face.x;
                else pz = pz < 0 ? -face.side : face.side;
              }
            } else {
              // (Cut beside the face, forward of the ears: it stays its own side of it, no nearer the middle than it was cut
              // or than the cheek. A fringe, cut before the brow, is where it was cut.)
              const least = Math.min(Math.abs(rest[i + 2]), face.side);
              if (Math.abs(pz) < least) pz = rest[i + 2] < 0 ? -least : least;
            }
          }
          // A strand does not stretch (HAIR_SWING.slack): no further from its root than the hair between them is long.
          const rx = px - roots[i];
          const ry = py - roots[i + 1];
          const rz = pz - roots[i + 2];
          const far = Math.sqrt(rx * rx + ry * ry + rz * rz);
          const most = reach[vertex] * config.slack;
          if (far > most) {
            px = roots[i] + (rx * most) / far;
            py = roots[i + 1] + (ry * most) / far;
            pz = roots[i + 2] + (rz * most) / far;
          }
          array[i] = px;
          array[i + 1] = py;
          array[i + 2] = pz;
        }
        position.needsUpdate = true;
      }
    },
    /** Throw the hanging hair: `direction` (world), `speed` (m/s at the tips). */
    kick(direction, speed) {
      for (const chain of chains) {
        if (!chain.started) continue;
        for (let k = 1; k < chain.count; k += 1) {
          const push = -speed * (k / (chain.count - 1)) * (1 / 60);
          for (let axis = 0; axis < 3; axis += 1) chain.previous[k * 3 + axis] += direction.getComponent(axis) * push;
        }
      }
    },
  };
}
