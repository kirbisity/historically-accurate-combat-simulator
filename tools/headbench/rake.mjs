// The join of head and neck bare under a raking light: each face on its body, head and body each in its own material with
// its maps, relief, vertex paint and tint taken off (one flat colour and one roughness on both, hair and ears hidden:
// only the two meshes' shapes and their own normals show), from three quarters, in profile, from below and from behind, close on the jaw, lit from above the camera's side so any
// step or crease along the jaw line throws a shade. WIRE=1 in the environment draws the meshes' edges instead; GAME=1 leaves both as the game draws them (the same
// close views in the game's own skin).
//   node tools/headbench/rake.mjs OUT.png SIZE faceId [faceId ...]
import { writeFileSync } from 'node:fs';
import { openPage } from './cdp.mjs';
const [out, sizeText, ...faces] = process.argv.slice(2);
const page = await openPage();
if (!(await page.game())) { console.log('the game did not come up'); await page.close(); process.exit(1); }
const result = await page.evaluate(`(async () => {
  boxer.skipIntro?.(); boxer.closeMenus?.();
  const base = boxer.presets.contender.look ?? {}; const faces = ${JSON.stringify(faces)}; const size = ${Number(sizeText)}; const wire = ${JSON.stringify(Boolean(process.env.WIRE))}; const asGame = ${JSON.stringify(Boolean(process.env.GAME))};
  const views = [[0.8, 0.6, 0.3], [0.02, 1, 0.3], [0.75, 0.6, -0.9], [-0.7, 0.75, 0.3]];
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); renderer.setPixelRatio(1); renderer.setSize(size * views.length, size * faces.length); renderer.setScissorTest(true);
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x6a7078); scene.add(new THREE.HemisphereLight(0xffffff, 0x554433, 0.55)); const sun = new THREE.DirectionalLight(0xfff2e0, 1.0); scene.add(sun);
  const neutral = new THREE.DataTexture(new Uint8Array([200, 170, 150, 255]), 1, 1, THREE.RGBAFormat); neutral.needsUpdate = true;
  for (let row = 0; row < faces.length; row += 1) {
    const faceId = faces[row]; const sex = /-w[1-4]$/.test(faceId) ? 'female' : 'male';
    boxer.fight([{ preset: 'contender', name: 'Rake', sex, look: { ...base, skinShade: undefined, skinTone: undefined, hairStyle: sex === 'female' ? 'bun' : 'cleanShort', facialHair: 'none', faceRegion: faceId.replace(/-[mw][1-4]$/, ''), faceId } }], [{ preset: 'contender' }], { place: 'meadow', seed: 3 });
    boxer.finishBuilding?.(); boxer.finishSkins?.();
    await new Promise((resolve) => setTimeout(resolve, 4500)); boxer.state.paused = true;
    const v = boxer.state.views[0]; const head = v.head; head.group.updateWorldMatrix(true, false); const m = head.shell.mesh.material; const u = m.userData.scalp; if (m.userData.lid) m.userData.lid.value = 0;
    const body = v.skinMesh.material;
    // (The head's own shader lights skin by its own rule (photoface.js scatteredLights, faceFill), the body's by three.js's:
    // bare, each wears a plain standard material of one colour, so the two answer the light alike.)
    const plainHead = new THREE.MeshStandardMaterial({ map: neutral, roughness: 0.6, metalness: 0, wireframe: wire });
    if (!asGame) { v.skinMesh.material = new THREE.MeshStandardMaterial({ map: neutral, roughness: 0.6, metalness: 0, wireframe: wire, skinning: true }); v.skinMesh.onBeforeRender = () => {}; head.shell.mesh.material = plainHead; head.shell.mesh.onBeforeRender = () => {}; }
    if (!asGame) head.group.traverse((node) => { if (node.isMesh && node !== head.shell.mesh) node.visible = false; });
    const at = new THREE.Vector3().setFromMatrixPosition(head.group.matrixWorld); const forward = new THREE.Vector3(1, 0, 0).transformDirection(head.group.matrixWorld); const left = new THREE.Vector3(0, 0, 1).transformDirection(head.group.matrixWorld);
    const home = v.group.parent; scene.add(v.group);
    views.forEach(([x, z, up], tile) => {
      const camera = new THREE.PerspectiveCamera(7, 1, 0.05, 200); camera.position.copy(at).addScaledVector(forward, x * 1.5).addScaledVector(left, z * 1.5); camera.position.y -= 0.1 + (up < 0 ? 0.35 : 0);
      camera.lookAt(at.x + forward.x * 0.02, at.y - 0.1, at.z + forward.z * 0.02);
      sun.position.copy(at).addScaledVector(forward, x * 1.2 + 0.4).addScaledVector(left, z * 0.6); sun.position.y += 2.4; sun.target.position.copy(at); sun.target.updateMatrixWorld();
      const l = tile * size; const b = (faces.length - 1 - row) * size;
      renderer.setViewport(l, b, size, size); renderer.setScissor(l, b, size, size); renderer.render(scene, camera);
    });
    (home ?? scene).add(v.group); if (!home) scene.remove(v.group);
  }
  return renderer.domElement.toDataURL('image/png');
})()`);
writeFileSync(out, Buffer.from(result.split(',')[1], 'base64'));
console.log('errors:', JSON.stringify(page.errors.slice(0, 4)));
await page.close();
