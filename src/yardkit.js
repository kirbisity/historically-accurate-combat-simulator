// The training yard's things laid out to be taken (tutorial.js, main.js the yard): the bow on the sand (physics.js layWeapon,
// `offered`) and the samurai harness on its frame (`world.kitStands`, control.js kitStandNear). Each is lit in gold so it cannot
// be missed on sand or stone: a ring on the ground round it (gold, edged dark so it reads on a bright floor), a soft column of
// light standing up from it, and a gold arrow over it, bobbing and pulsing (sized on the screen, as the execution's red point is:
// executemark.js). The stand is drawn here too: the armour chest and the frame on it (yardKitStandMesh), and on them the harness
// itself, the very meshes he will wear (yardKitHarness), gone once he has put it on; the empty stand stays.
// Light: a few sprites, rings and columns made once, reused; the frame's few meshes made once per stand, its materials shared.

/* global THREE */

import { P, PARTICLES } from './body.js';
import { createFighter } from './physics.js';
import { buildFighterView, disposeFighterView, updateFighterView } from './render.js';

export const YARD_KIT = {
  // The gold (an old gilt, warm), the arrow's height over the thing (m) and its size on the screen (a share of its height), the
  // pulse (Hz), the share of its brightness kept at the pulse's low, and how far the arrow bobs (m).
  colour: [255, 190, 40],
  lift: 0.55,
  size: 0.075,
  pulseHz: 0.8,
  low: 0.45,
  bob: 0.08,
  // The ring on the ground (radius, m), the column of light (height, m), and how many marks at once. (The column's radius is
  // each thing's own: wide enough to stand round the frame rather than over it, which it would gild out of sight.)
  ring: 0.55,
  column: 2.4,
  most: 3,
};

const yardKitCanvas = (draw) => {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  draw(canvas.getContext('2d'));
  return new THREE.CanvasTexture(canvas);
};

/** The ground's ring: a band of gold between two dark edges. */
function yardKitRingTexture() {
  const [r, g, b] = YARD_KIT.colour;
  return yardKitCanvas((context) => {
    context.lineWidth = 16;
    context.strokeStyle = 'rgba(30, 18, 4, 0.55)';
    context.beginPath();
    context.arc(64, 64, 52, 0, Math.PI * 2);
    context.stroke();
    context.lineWidth = 9;
    context.strokeStyle = `rgb(${r}, ${g}, ${b})`;
    context.stroke();
  });
}

/** The arrow over it: gold, pointing down, outlined dark to read on anything. */
function yardKitArrowTexture() {
  const [r, g, b] = YARD_KIT.colour;
  return yardKitCanvas((context) => {
    context.beginPath();
    context.moveTo(44, 10);
    context.lineTo(84, 10);
    context.lineTo(84, 58);
    context.lineTo(108, 58);
    context.lineTo(64, 116);
    context.lineTo(20, 58);
    context.lineTo(44, 58);
    context.closePath();
    context.lineJoin = 'round';
    context.lineWidth = 10;
    context.strokeStyle = 'rgba(25, 14, 2, 0.9)';
    context.stroke();
    context.fillStyle = `rgb(${r}, ${g}, ${b})`;
    context.fill();
  });
}

/** The column's light: strongest at the foot, gone at the top. */
function yardKitColumnTexture() {
  const [r, g, b] = YARD_KIT.colour;
  return yardKitCanvas((context) => {
    const fade = context.createLinearGradient(0, 128, 0, 0);
    fade.addColorStop(0, `rgba(${r}, ${g}, ${b}, 0.4)`);
    fade.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
    context.fillStyle = fade;
    context.fillRect(0, 0, 128, 128);
  });
}

// The stand (m): a yoroi-kake on its yoroi-bitsu, the armour chest the harness travels in. The chest (width, depth, height) and
// its front's distance before the frame's middle, the board it stands on, the frame's post up behind the dō (its height over
// the lid, its distance behind the middle) and the cross-arm on it at the shoulders (its span). The harness sits on it as a man
// seated on the chest: the haidate over its lid, the suneate and kogake at its foot.
export const YARD_STAND = {
  chest: [0.62, 0.5, 0.42],
  chestFront: 0.24,
  board: [0.9, 0.04, 0.95],
  post: 0.6,
  postBack: 0.2,
  arm: 0.86,
  // The harness seated: how far his hip joint is over the lid (the seat of him under it), his thighs' fall from level (rad), his
  // arms' spread from his sides and how far forward they hang (rad).
  seat: 0.1,
  thighFall: 0.08,
  armOut: 0.36,
  armForward: 0.12,
  // Settling what hangs on it (cords, a plume) as it is first drawn: this many steps this long (s).
  settle: [24, 1 / 30],
};

let yardStandMaterials = null;
const yardStandMaterial = () => (yardStandMaterials ??= {
  lacquer: new THREE.MeshStandardMaterial({ color: 0x121214, roughness: 0.28, metalness: 0.15 }),
  wood: new THREE.MeshStandardMaterial({ color: 0x8a6a45, roughness: 0.75 }),
  gilt: new THREE.MeshStandardMaterial({ color: 0xd6a743, roughness: 0.32, metalness: 0.85 }),
  cord: new THREE.MeshStandardMaterial({ color: 0x7a1414, roughness: 0.8 }),
});

/**
 * The stand, as a harness is shown: the yoroi-bitsu (black lacquer, gilt corner plates and a mon on its front, the rings its
 * carrying pole runs through, a red cord tied round it) on a plain board, and the yoroi-kake's post rising from behind its lid
 * to the cross-arm at the shoulders, gilt at its ends. It stays when the harness is taken: an empty stand.
 */
function yardKitStandMesh() {
  const group = new THREE.Group();
  const { lacquer, wood, gilt, cord } = yardStandMaterial();
  const spec = YARD_STAND;
  const [width, depth, height] = spec.chest;
  const back = spec.chestFront - depth;
  const middle = spec.chestFront - depth / 2;
  // Each piece placed (`turn`: its rotation, rad), then all of one material joined into one mesh: four draws for the stand.
  const pieces = new Map();
  const place = new THREE.Object3D();
  const add = (geometry, material, x, y, z, turn = [0, 0, 0]) => {
    place.position.set(x, y, z);
    place.rotation.set(turn[0], turn[1], turn[2]);
    place.updateMatrix();
    const piece = (geometry.index ? geometry.toNonIndexed() : geometry.clone()).applyMatrix4(place.matrix);
    if (!pieces.has(material)) pieces.set(material, []);
    pieces.get(material).push(piece);
  };
  add(new THREE.BoxGeometry(spec.board[0], spec.board[1], spec.board[2]), wood, 0, spec.board[1] / 2, middle + 0.12);
  const floor = spec.board[1];
  // The chest, its lid a little proud of it.
  add(new THREE.BoxGeometry(width, height - 0.06, depth), lacquer, 0, floor + (height - 0.06) / 2, middle);
  add(new THREE.BoxGeometry(width + 0.03, 0.06, depth + 0.03), lacquer, 0, floor + height - 0.03, middle);
  // Its gilt corners, the mon on its front, the rings at its ends and the cord round it.
  const corner = new THREE.BoxGeometry(0.035, height - 0.08, 0.035);
  for (const x of [-1, 1]) for (const z of [back, spec.chestFront]) add(corner, gilt, x * (width / 2 + 0.002), floor + (height - 0.06) / 2, z + (z === back ? 0.002 : -0.002));
  add(new THREE.CylinderGeometry(0.065, 0.065, 0.012, 20), gilt, 0, floor + height * 0.55, spec.chestFront + 0.004, [Math.PI / 2, 0, 0]);
  const ring = new THREE.TorusGeometry(0.045, 0.008, 6, 14);
  for (const x of [-1, 1]) add(ring, gilt, x * (width / 2 + 0.012), floor + height * 0.62, middle, [0, Math.PI / 2, 0]);
  add(new THREE.BoxGeometry(width + 0.012, 0.018, depth + 0.012), cord, 0, floor + height * 0.28, middle);
  // The frame: the post up from the lid behind the dō, its foot, the cross-arm at the shoulders with gilt caps, a gilt knob atop.
  const top = floor + height;
  add(new THREE.BoxGeometry(0.06, spec.post, 0.06), lacquer, 0, top + spec.post / 2, -spec.postBack);
  add(new THREE.BoxGeometry(0.16, 0.05, 0.14), lacquer, 0, top + 0.025, -spec.postBack);
  add(new THREE.BoxGeometry(spec.arm, 0.05, 0.05), lacquer, 0, top + spec.post - 0.07, -spec.postBack);
  const cap = new THREE.BoxGeometry(0.03, 0.06, 0.06);
  for (const x of [-1, 1]) add(cap, gilt, x * (spec.arm / 2 + 0.012), top + spec.post - 0.07, -spec.postBack);
  add(new THREE.SphereGeometry(0.045, 12, 8), gilt, 0, top + spec.post + 0.02, -spec.postBack);
  for (const [material, parts] of pieces) {
    const mesh = new THREE.Mesh(yardKitJoin(parts), material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  return group;
}

/** Pieces (unindexed, placed) joined into one geometry: their corners and normals end to end. */
function yardKitJoin(parts) {
  const joined = new THREE.BufferGeometry();
  for (const name of ['position', 'normal']) {
    const values = new Float32Array(parts.reduce((sum, part) => sum + part.attributes[name].array.length, 0));
    let at = 0;
    for (const part of parts) {
      values.set(part.attributes[name].array, at);
      at += part.attributes[name].array.length;
    }
    joined.setAttribute(name, new THREE.BufferAttribute(values, 3));
  }
  for (const part of parts) part.dispose();
  return joined;
}

/**
 * The harness he will wear, seated on the chest as a stand shows one: his own body made in it (`inputs`, as main.js puts it
 * on him), its bones set once in the seated pose and not moved again, the man inside left out (his skin, face, hair, hands
 * and swords), so what is drawn is what he will put on, its very meshes: kabuto, menpō, dō, sode, kote, kusazuri, haidate,
 * suneate. (A fighter of its own outside any world: no step of the fight, and none of its random draws, touches it.)
 */
function yardKitHarness(view, inputs, frame) {
  const fighter = createFighter(inputs, { id: -1, corner: 'red', x: 0, facing: 0, random: () => 0.5 });
  const body = fighter.body;
  const L = body.lengths;
  const spec = YARD_STAND;
  // The pose in the body's own axes (rig.js bindPoints: x before him, z to his left), seated on the lid.
  const kneeY = L.ankle + L.shank;
  const hipY = kneeY + L.thigh * Math.sin(spec.thighFall);
  const lift = spec.board[1] + spec.chest[2] + spec.seat - hipY;
  const neckY = hipY + L.trunk;
  const points = new Array(PARTICLES.length);
  points[P.pelvis] = [0, hipY, 0];
  points[P.neck] = [-0.01, neckY, 0];
  points[P.head] = [0.012 * body.heightM, neckY + L.neckToHead, 0];
  for (const [side, sign] of [['l', 1], ['r', -1]]) {
    const across = (sign * L.hipSpan) / 2;
    points[P[`${side}Hip`]] = [0, hipY, across];
    const knee = [L.thigh * Math.cos(spec.thighFall), kneeY, across * 1.15];
    points[P[`${side}Knee`]] = knee;
    points[P[`${side}Foot`]] = [knee[0] + 0.03, L.ankle, knee[2]];
    const shoulder = [0, neckY - 0.025 * body.heightM, (sign * L.shoulderSpan) / 2];
    points[P[`${side}Shoulder`]] = shoulder;
    const down = [Math.sin(spec.armForward), -Math.cos(spec.armOut) * Math.cos(spec.armForward), sign * Math.sin(spec.armOut)];
    const reach = (length) => shoulder.map((value, axis) => value + down[axis] * length);
    points[P[`${side}Elbow`]] = reach(L.upperArm);
    points[P[`${side}Hand`]] = reach(L.upperArm + L.forearmToFist);
  }
  // Into the world: turned to face the frame's front, lifted onto the lid, and set where the frame stands.
  frame.updateMatrixWorld();
  const place = new THREE.Vector3();
  points.forEach((at, index) => {
    place.set(-at[2], at[1] + lift, at[0]).applyMatrix4(frame.matrixWorld);
    fighter.x.set([place.x, place.y, place.z], index * 3);
  });
  fighter.prev.set(fighter.x);
  fighter.yaw = frame.rotation.y;
  const harness = buildFighterView(view, fighter);
  const [steps, dt] = spec.settle;
  for (let step = 0; step < steps; step += 1) updateFighterView(harness, dt, step * dt);
  // The man left out: his face and hair (all of the head but what is worn on it), his swords; his skin and hands, yardKitBare.
  const worn = new Set([harness.helmetWorn, ...harness.headProps.map((prop) => prop.worn)].filter(Boolean));
  const hide = (object) => {
    if (worn.has(object)) return;
    if (object.isMesh) object.visible = false;
    for (const child of object.children) hide(child);
  };
  for (const child of harness.head.group.children) hide(child);
  for (const hilt of harness.sheathHilts ?? []) hilt.visible = false;
  yardKitBare(harness);
  return harness;
}

/** His skin and hands left out of the harness on its stand (each frame: render.js swapSkin puts in a finer skin, setLayer shows the hands). */
function yardKitBare(harness) {
  for (const mesh of [harness.skinMesh, harness.skinOutline]) if (mesh) mesh.visible = false;
  for (const { object, at } of harness.attachments) if (at === P.lHand || at === P.rHand) object.visible = false;
}

/**
 * The marks and stands, in the view's scene: `update(world, time)` each frame (time in s, for the pulse). `harnessOf()`: the
 * inputs of the man in the harness a stand holds (main.js: the trainee as he will be once it is on him).
 */
export function createYardKit(view, { harnessOf = null } = {}) {
  const arrow = yardKitArrowTexture();
  const ringTexture = yardKitRingTexture();
  const columnTexture = yardKitColumnTexture();
  const height = YARD_KIT.column;
  const marks = Array.from({ length: YARD_KIT.most }, (_, index) => {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: arrow, transparent: true, depthTest: false, depthWrite: false, fog: false, sizeAttenuation: false, toneMapped: false }));
    sprite.center.set(0.5, 0);
    sprite.scale.setScalar(YARD_KIT.size);
    sprite.renderOrder = 995;
    sprite.frustumCulled = false;
    sprite.name = `yard-kit-${index}`;
    const ring = new THREE.Mesh(new THREE.PlaneGeometry(YARD_KIT.ring * 2, YARD_KIT.ring * 2), new THREE.MeshBasicMaterial({ map: ringTexture, transparent: true, depthWrite: false, fog: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2 }));
    ring.rotation.x = -Math.PI / 2;
    ring.renderOrder = 994;
    const column = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, height, 24, 1, true), new THREE.MeshBasicMaterial({ map: columnTexture, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false, toneMapped: false, blending: THREE.AdditiveBlending }));
    column.renderOrder = 993;
    for (const part of [sprite, ring, column]) part.visible = false;
    view.scene.add(sprite, ring, column);
    return { sprite, ring, column };
  });
  const stands = new Map();
  return {
    marks,
    update(world, time) {
      const lit = [];
      // The stands: one for each in this world, its harness on it till it is put on (then the empty stand); gone with the world.
      const live = new Set();
      for (const stand of world?.kitStands ?? []) {
        live.add(stand);
        if (!stands.has(stand)) {
          const mesh = yardKitStandMesh();
          mesh.position.set(stand.x[0], stand.x[1], stand.x[2]);
          mesh.rotation.y = stand.yaw ?? 0;
          view.scene.add(mesh);
          const inputs = stand.taken ? null : harnessOf?.();
          stands.set(stand, { mesh, harness: inputs ? yardKitHarness(view, inputs, mesh) : null });
        }
        const shown = stands.get(stand);
        if (stand.taken && shown.harness) {
          disposeFighterView(view, shown.harness);
          shown.harness = null;
        }
        if (shown.harness) yardKitBare(shown.harness);
        if (!stand.taken) lit.push([stand.x[0], stand.x[1], stand.x[2], 1.65, 0.6]);
      }
      for (const [stand, shown] of stands) {
        if (live.has(stand)) continue;
        view.scene.remove(shown.mesh);
        shown.mesh.traverse((part) => part.geometry?.dispose());
        if (shown.harness) disposeFighterView(view, shown.harness);
        stands.delete(stand);
      }
      // (A bow lies flat: its floor is under its middle.)
      for (const debris of world?.debris ?? []) if (debris.offered && !debris.taken && debris.x) lit.push([debris.x[0], debris.x[1] - (debris.radius ?? 0), debris.x[2], 0.2, 0.25]);
      const wave = 0.5 + 0.5 * Math.cos(time * Math.PI * 2 * YARD_KIT.pulseHz);
      const pulse = YARD_KIT.low + (1 - YARD_KIT.low) * wave;
      marks.forEach(({ sprite, ring, column }, index) => {
        const at = lit[index];
        sprite.visible = ring.visible = column.visible = Boolean(at);
        if (!at) return;
        // The arrow over its top, bobbing; the ring flat on the ground under it; the column standing up from the ring.
        sprite.position.set(at[0], at[1] + at[3] + YARD_KIT.lift + YARD_KIT.bob * wave, at[2]);
        sprite.material.opacity = 0.75 + 0.25 * pulse;
        ring.position.set(at[0], at[1] + 0.015, at[2]);
        ring.material.opacity = 0.6 + 0.4 * pulse;
        ring.scale.setScalar((0.95 + 0.1 * wave) * Math.max(1, at[4] / 0.4));
        column.position.set(at[0], at[1] + height / 2, at[2]);
        column.scale.set(at[4], 1, at[4]);
        column.material.opacity = 0.5 + 0.5 * pulse;
      });
    },
  };
}
