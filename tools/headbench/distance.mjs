// Heads at distance: each named face on its body, drawn at the game's lens (40 degrees over 1200 px) from 5, 15 and
// 40 m in front and a little to the side, the head's surroundings cut out of each frame and enlarged to one size (so a
// tile shows the pixels the game has there: the far head, face.js HEAD_LOD, takes over by itself). The answer: which
// index each head was drawn with at each distance.
//   node tools/headbench/distance.mjs OUT.png faceId [faceId ...]
import { writeFileSync } from 'node:fs';
import { openPage } from './cdp.mjs';
const [out, ...faces] = process.argv.slice(2);
const page = await openPage();
if (!(await page.game())) { console.log('the game did not come up'); await page.close(); process.exit(1); }
const result = await page.evaluate(`(async () => {
  boxer.skipIntro?.(); boxer.closeMenus?.();
  const base = boxer.presets.contender.look ?? {}; const faces = ${JSON.stringify(faces)}; const distances = [5, 15, 40]; const tile = 240; const frame = 1200;
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); renderer.setPixelRatio(1); renderer.setSize(frame, frame);
  const sheet = document.createElement('canvas'); sheet.width = tile * distances.length; sheet.height = tile * faces.length; const pen = sheet.getContext('2d'); pen.imageSmoothingEnabled = false;
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x6a7078); scene.add(new THREE.HemisphereLight(0xffffff, 0x554433, 0.9)); const sun = new THREE.DirectionalLight(0xfff2e0, 0.7); scene.add(sun);
  const info = [];
  for (let row = 0; row < faces.length; row += 1) {
    const faceId = faces[row]; const sex = /-w[1-4]$/.test(faceId) ? 'female' : 'male';
    boxer.fight([{ preset: 'contender', name: 'Far', sex, look: { ...base, skinShade: undefined, skinTone: undefined, hairStyle: sex === 'female' ? 'bun' : 'cleanShort', facialHair: 'none', faceRegion: faceId.replace(/-[mw][1-4]$/, ''), faceId } }], [{ preset: 'contender' }], { place: 'meadow', seed: 3 });
    boxer.finishBuilding?.(); boxer.finishSkins?.(); await new Promise((resolve) => setTimeout(resolve, 4500)); boxer.state.paused = true;
    const v = boxer.state.views[0]; const head = v.head; head.group.updateWorldMatrix(true, false);
    const at = new THREE.Vector3().setFromMatrixPosition(head.group.matrixWorld); const forward = new THREE.Vector3(1, 0, 0).transformDirection(head.group.matrixWorld); const left = new THREE.Vector3(0, 0, 1).transformDirection(head.group.matrixWorld);
    const home = v.group.parent; scene.add(v.group); const drawn = [];
    distances.forEach((distance, k) => {
      const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 500); camera.position.copy(at).addScaledVector(forward, distance * 0.92).addScaledVector(left, distance * 0.39); camera.lookAt(at); camera.updateMatrixWorld();
      sun.position.copy(at).addScaledVector(forward, 2.5).addScaledVector(left, 1); sun.position.y += 1.5; sun.target.position.copy(at); sun.target.updateMatrixWorld();
      renderer.render(scene, camera);
      const index = head.shell.mesh.geometry.index; const lod = head.shell.mesh.geometry.userData.headLod; drawn.push(lod ? (index === lod.far || index?.array === lod.far?.array ? 'far' : 'near') : 'one');
      const box = Math.max(8, Math.round((frame * 0.36 / Math.tan(Math.PI / 9)) / distance)); pen.drawImage(renderer.domElement, frame / 2 - box / 2, frame / 2 - box / 2, box, box, k * tile, row * tile, tile, tile);
    });
    (home ?? scene).add(v.group); if (!home) scene.remove(v.group);
    info.push(faceId + ': ' + drawn.join(', '));
  }
  return JSON.stringify({ info, url: sheet.toDataURL('image/png') });
})()`);
const { info, url } = JSON.parse(result);
writeFileSync(out, Buffer.from(url.split(',')[1], 'base64'));
console.log(info.join('\n')); console.log('errors:', JSON.stringify(page.errors.slice(0, 4)));
await page.close();
