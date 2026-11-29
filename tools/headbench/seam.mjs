// What makes an edge along the jaw where head meets neck: one face on its body in three quarters under the bench's
// light, five ways: as the game draws it; the head's roughness map off (the body's roughness instead); the head's
// relief maps off; its map a flat neutral; all three. The tile where the edge goes names the layer.
//   node tools/headbench/seam.mjs OUT.png SIZE faceId
import { writeFileSync } from 'node:fs';
import { openPage } from './cdp.mjs';
const [out, sizeText, faceId] = process.argv.slice(2);
const page = await openPage();
if (!(await page.game())) { console.log('the game did not come up'); await page.close(); process.exit(1); }
const result = await page.evaluate(`(async () => {
  boxer.skipIntro?.(); boxer.closeMenus?.();
  const base = boxer.presets.contender.look ?? {}; const faceId = ${JSON.stringify(faceId)}; const size = ${Number(sizeText)};
  const sex = /-w[1-4]$/.test(faceId) ? 'female' : 'male';
  boxer.fight([{ preset: 'contender', name: 'Seam', sex, look: { ...base, skinShade: undefined, skinTone: undefined, hairStyle: sex === 'female' ? 'bun' : 'cleanShort', facialHair: 'none', faceRegion: faceId.replace(/-[mw][1-4]$/, ''), faceId } }], [{ preset: 'contender' }], { place: 'meadow', seed: 3 });
  boxer.finishBuilding?.(); boxer.finishSkins?.();
  await new Promise((resolve) => setTimeout(resolve, 4500)); boxer.state.paused = true;
  const kinds = ['game', 'rough', 'relief', 'flat', 'all'];
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); renderer.setPixelRatio(1); renderer.setSize(size * kinds.length, size); renderer.setScissorTest(true);
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x6a7078); scene.add(new THREE.HemisphereLight(0xffffff, 0x554433, 0.9)); const sun = new THREE.DirectionalLight(0xfff2e0, 0.7); scene.add(sun);
  const v = boxer.state.views[0]; const head = v.head; head.group.updateWorldMatrix(true, false); const m = head.shell.mesh.material; const u = m.userData.scalp; if (m.userData.lid) m.userData.lid.value = 0;
  const at = new THREE.Vector3().setFromMatrixPosition(head.group.matrixWorld); const forward = new THREE.Vector3(1, 0, 0).transformDirection(head.group.matrixWorld); const left = new THREE.Vector3(0, 0, 1).transformDirection(head.group.matrixWorld);
  const camera = new THREE.PerspectiveCamera(9, 1, 0.05, 200); camera.position.copy(at).addScaledVector(forward, 1.2).addScaledVector(left, 0.9); camera.position.y -= 0.08; camera.lookAt(at.x, at.y - 0.09, at.z);
  sun.position.copy(at).addScaledVector(forward, 2.1).addScaledVector(left, 1.2); sun.position.y += 1.2; sun.target.position.copy(at); sun.target.updateMatrixWorld(); scene.add(v.group);
  const kept = { map: m.map, roughnessMap: m.roughnessMap, roughness: m.roughness, fine: u.faceFineGain.value, relief: m.normalScale.x };
  const neutral = new THREE.DataTexture(new Uint8Array(4).fill(Math.round(0.45 * 255)), 1, 1, THREE.RGBAFormat); neutral.needsUpdate = true;
  const body = v.skinMesh.material;
  kinds.forEach((kind, tile) => {
    m.map = kind === 'flat' || kind === 'all' ? neutral : kept.map;
    m.roughnessMap = kind === 'rough' || kind === 'all' ? null : kept.roughnessMap; m.roughness = kind === 'rough' || kind === 'all' ? body.roughness : kept.roughness;
    u.faceFineGain.value = kind === 'relief' || kind === 'all' ? 0 : kept.fine; const scale = kind === 'relief' || kind === 'all' ? 0 : kept.relief; m.normalScale.set(scale, scale);
    m.needsUpdate = true;
    renderer.setViewport(tile * size, 0, size, size); renderer.setScissor(tile * size, 0, size, size); renderer.render(scene, camera);
  });
  return JSON.stringify({ url: renderer.domElement.toDataURL('image/png'), body: { roughness: body.roughness, roughnessMap: Boolean(body.roughnessMap), normalMap: Boolean(body.normalMap), metalness: body.metalness }, head: { roughness: kept.roughness, roughnessMap: Boolean(kept.roughnessMap), metalness: m.metalness } });
})()`);
const { url, body, head } = JSON.parse(result);
writeFileSync(out, Buffer.from(url.split(',')[1], 'base64'));
console.log('body', JSON.stringify(body), 'head', JSON.stringify(head), 'errors:', JSON.stringify(page.errors.slice(0, 4)));
await page.close();
