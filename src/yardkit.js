// The training yard's things laid out to be taken (tutorial.js, main.js the yard): the bow on the sand (physics.js layWeapon,
// `offered`) and the samurai harness on its frame (`world.kitStands`, control.js kitStandNear). Each is lit in gold so it cannot
// be missed: a soft ring of light on the ground round it and a slowly pulsing gold point standing over it, in the manner of the
// execution's red point (executemark.js). The frame is drawn here too, the harness hung on it as a plain shape: a lacquered dō on
// a wooden cross, the kabuto on its post, gone once he has put it on.
// Light: a few sprites and rings made once, reused; the frame's few meshes made once per stand.

/* global THREE */

export const YARD_KIT = {
  // The gold (an old gilt, warm, to read on sand and on stone), the point's height over the thing (m) and its size on the screen
  // (a share of its height), the pulse (Hz) and the share of its brightness kept at the pulse's low.
  colour: [255, 196, 64],
  lift: 0.9,
  size: 0.05,
  pulseHz: 0.8,
  low: 0.35,
  // The ring on the ground: its radius (m) and how many marks at once.
  ring: 0.6,
  most: 3,
};

/** A soft round glow in the yard's gold, on a canvas: `hollow` for the ground's ring (bright at its rim). */
function yardKitGlow(hollow) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const context = canvas.getContext('2d');
  const [r, g, b] = YARD_KIT.colour;
  const glow = context.createRadialGradient(64, 64, hollow ? 30 : 3, 64, 64, 63);
  if (hollow) {
    glow.addColorStop(0, `rgba(${r}, ${g}, ${b}, 0)`);
    glow.addColorStop(0.55, `rgba(${r}, ${g}, ${b}, 0.85)`);
    glow.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
  } else {
    glow.addColorStop(0, 'rgba(255, 250, 230, 1)');
    glow.addColorStop(0.2, `rgba(${r}, ${g}, ${b}, 1)`);
    glow.addColorStop(0.5, `rgba(${r}, ${g}, ${b}, 0.4)`);
    glow.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
  }
  context.fillStyle = glow;
  context.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(canvas);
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
  // The kabuto on the post: the bowl, its neck guard flaring, the gilt crescent.
  add(new THREE.SphereGeometry(0.12, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), lacquer, 0, 1.42, 0);
  add(new THREE.CylinderGeometry(0.13, 0.2, 0.09, 14, 1, true), lacquer, 0, 1.38, 0);
  add(new THREE.TorusGeometry(0.1, 0.012, 6, 16, Math.PI), gilt, 0, 1.56, 0.05);
  return group;
}

/** The marks and frames, in the view's scene: `update(world, time)` each frame (time in s, for the pulse). */
export function createYardKit(view) {
  const point = yardKitGlow(false);
  const ringTexture = yardKitGlow(true);
  const marks = Array.from({ length: YARD_KIT.most }, (_, index) => {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: point, transparent: true, depthTest: false, depthWrite: false, fog: false, sizeAttenuation: false, toneMapped: false, blending: THREE.AdditiveBlending }));
    sprite.scale.setScalar(YARD_KIT.size);
    sprite.renderOrder = 995;
    sprite.frustumCulled = false;
    sprite.visible = false;
    sprite.name = `yard-kit-${index}`;
    const ring = new THREE.Mesh(new THREE.PlaneGeometry(YARD_KIT.ring * 2, YARD_KIT.ring * 2), new THREE.MeshBasicMaterial({ map: ringTexture, transparent: true, depthWrite: false, fog: false, toneMapped: false, blending: THREE.AdditiveBlending }));
    ring.rotation.x = -Math.PI / 2;
    ring.renderOrder = 994;
    ring.visible = false;
    view.scene.add(sprite, ring);
    return { sprite, ring };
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
        lit.push([stand.x[0], stand.x[1], stand.x[2], 1.0]);
      }
      for (const [stand, mesh] of stands) {
        if (live.has(stand)) continue;
        view.scene.remove(mesh);
        mesh.traverse((part) => part.geometry?.dispose());
        stands.delete(stand);
      }
      for (const debris of world?.debris ?? []) if (debris.offered && !debris.taken && debris.x) lit.push([debris.x[0], debris.x[1] - (debris.radius ?? 0), debris.x[2], 0.25]);
      const pulse = YARD_KIT.low + (1 - YARD_KIT.low) * (0.5 + 0.5 * Math.cos(time * Math.PI * 2 * YARD_KIT.pulseHz));
      marks.forEach(({ sprite, ring }, index) => {
        const at = lit[index];
        sprite.visible = ring.visible = Boolean(at);
        if (!at) return;
        // The point over it (higher over the frame than over the bow), the ring flat on the ground under it.
        sprite.position.set(at[0], at[1] + at[3] + YARD_KIT.lift * 0.6, at[2]);
        sprite.material.opacity = pulse;
        sprite.scale.setScalar(YARD_KIT.size * (0.85 + 0.3 * pulse));
        ring.position.set(at[0], at[1] + 0.02, at[2]);
        ring.material.opacity = 0.5 + 0.5 * pulse;
        ring.scale.setScalar(0.9 + 0.2 * pulse);
      });
    },
  };
}
