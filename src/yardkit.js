// The training yard's things laid out to be taken (tutorial.js, main.js the yard): the bow on the sand (physics.js layWeapon,
// `offered`) and the samurai harness on its frame (`world.kitStands`, control.js kitStandNear). Each is lit in gold so it cannot
// be missed on sand or stone: a ring on the ground round it (gold, edged dark so it reads on a bright floor), a soft column of
// light standing up from it, and a gold arrow over it, bobbing and pulsing (sized on the screen, as the execution's red point is:
// executemark.js). The frame is drawn here too, the harness hung on it as a plain shape: a lacquered dō on a wooden cross, the
// kabuto on its post, gone once he has put it on.
// Light: a few sprites, rings and columns made once, reused; the frame's few meshes made once per stand.

/* global THREE */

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

/** The harness on its frame: a wooden cross on a post, the dō (lacquered black, laced blue) on it, the kabuto on top. */
function yardKitStandMesh() {
  const group = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: 0x6b4a2c, roughness: 0.8 });
  const lacquer = new THREE.MeshStandardMaterial({ color: 0x1b1b1f, roughness: 0.35, metalness: 0.2 });
  const lace = new THREE.MeshStandardMaterial({ color: 0x23356b, roughness: 0.7 });
  const gilt = new THREE.MeshStandardMaterial({ color: 0xd6a743, roughness: 0.35, metalness: 0.8 });
  const add = (geometry, material, x, y, z) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    group.add(mesh);
    return mesh;
  };
  // The frame (a yoroi-kake's post and cross-arm, on a foot).
  add(new THREE.BoxGeometry(0.5, 0.06, 0.4), wood, 0, 0.03, 0);
  add(new THREE.CylinderGeometry(0.03, 0.035, 1.55, 8), wood, 0, 0.8, 0);
  add(new THREE.BoxGeometry(0.85, 0.05, 0.05), wood, 0, 1.32, 0);
  // The dō: a lacquered barrel of a cuirass, its laced rows below for the kusazuri.
  add(new THREE.CylinderGeometry(0.19, 0.17, 0.42, 14), lacquer, 0, 1.1, 0);
  for (let row = 0; row < 3; row += 1) add(new THREE.CylinderGeometry(0.205 + row * 0.02, 0.215 + row * 0.02, 0.07, 14, 1, true), lace, 0, 0.84 - row * 0.08, 0);
  // The sode, hung from the cross-arm at each shoulder.
  for (const side of [-1, 1]) add(new THREE.BoxGeometry(0.06, 0.26, 0.18), lacquer, side * 0.3, 1.18, 0);
  // The kabuto on the post: the bowl, its neck guard flaring, the gilt crescent on its brow.
  add(new THREE.SphereGeometry(0.12, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), lacquer, 0, 1.42, 0);
  add(new THREE.CylinderGeometry(0.13, 0.2, 0.09, 14, 1, true), lacquer, 0, 1.38, 0);
  // (The maedate on the brow, its horns up: the lower half of a ring, at the bowl's front.)
  add(new THREE.TorusGeometry(0.09, 0.012, 6, 16, Math.PI), gilt, 0, 1.53, 0.12).rotation.z = Math.PI;
  return group;
}

/** The marks and frames, in the view's scene: `update(world, time)` each frame (time in s, for the pulse). */
export function createYardKit(view) {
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
      // The frames: one for each harness still on its stand, gone when it is put on (or the world is another).
      const live = new Set();
      for (const stand of world?.kitStands ?? []) {
        if (stand.taken) continue;
        live.add(stand);
        if (!stands.has(stand)) {
          const mesh = yardKitStandMesh();
          mesh.position.set(stand.x[0], stand.x[1], stand.x[2]);
          mesh.rotation.y = stand.yaw ?? 0;
          view.scene.add(mesh);
          stands.set(stand, mesh);
        }
        lit.push([stand.x[0], stand.x[1], stand.x[2], 1.65, 0.6]);
      }
      for (const [stand, mesh] of stands) {
        if (live.has(stand)) continue;
        view.scene.remove(mesh);
        mesh.traverse((part) => part.geometry?.dispose());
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
