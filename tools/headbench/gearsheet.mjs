// Headgear on heads, drawn close: for each case of gear.mjs (CASES=all or a list), one sheet of the given faces, each from in
// front (a little below the eyes' level, as a man of the same height sees him) and from his left side, under a studio light.
//   HEADBENCH_PAGE=... node tools/headbench/gearsheet.mjs OUT-DIR faceId [faceId ...]
// writes OUT-DIR/<case>.jpg (small JPEGs: a row of fronts over a row of sides, a column a face).
import { mkdirSync, writeFileSync } from 'node:fs';
import { openPage } from './cdp.mjs';
import { gearKinds } from './gearkinds.mjs';
const [dir, ...faces] = process.argv.slice(2);
mkdirSync(dir, { recursive: true });
const NAMED = { shako: { preset: 'lineInfantry' }, mongol: { preset: 'kheshig' }, unskilled: { preset: 'unskilled' }, hood: { preset: 'sohei' } };
const NOT_WORN = /Head$|^proximityHood$/;
const CASES = { ...NAMED };
for (const [key, value] of Object.entries(gearKinds())) if (!NOT_WORN.test(value.kind)) CASES[key] = { preset: 'contender', outfit: { kind: value.outfit, design: value.index } };
const wanted = !process.env.CASES || process.env.CASES === 'all' ? Object.keys(CASES) : process.env.CASES.split(',');
const page = await openPage();
if (!(await page.game(300))) { console.log('the game did not come up'); await page.close(); process.exit(1); }
for (const name of wanted) {
  const answer = await page.evaluate(`(async () => {
    boxer.skipIntro?.(); boxer.closeMenus?.();
    const c = ${JSON.stringify(CASES[name])}; const faces = ${JSON.stringify(faces)}; const size = 200;
    const views = [[1, 0, -0.04], [0.02, 1, 0]];
    // (One renderer kept for every sheet: a new one each time runs the page out of WebGL contexts.)
    const renderer = window.__gearSheetRenderer ??= new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    renderer.setPixelRatio(1); renderer.setSize(size * faces.length, size * views.length); renderer.setScissorTest(true);
    const scene = new THREE.Scene(); scene.background = new THREE.Color(0x6a7078);
    scene.add(new THREE.HemisphereLight(0xffffff, 0x8a7a6a, 1.1));
    const sun = new THREE.DirectionalLight(0xfff2e0, 0.6); scene.add(sun);
    for (let column = 0; column < faces.length; column += 1) {
      const face = faces[column]; const base = boxer.presets[c.preset].look ?? {};
      boxer.fight([{ preset: c.preset, sex: /-w[1-4]$/.test(face) ? 'female' : 'male', ...(c.outfit ? { outfit: c.outfit } : {}), look: { ...base, skinShade: undefined, skinTone: undefined, faceRegion: face.replace(/-[mw][1-4]$/, ''), faceId: face } }], [{ preset: 'contender' }], { place: 'meadow', seed: 3 });
      boxer.finishBuilding?.(); boxer.finishSkins?.();
      boxer.capture(true); boxer.playFrames(3); await new Promise((resolve) => setTimeout(resolve, 300)); boxer.playFrames(1); boxer.capture(false); boxer.state.paused = true;
      const view = boxer.state.views[0]; const head = view.head; head.group.updateWorldMatrix(true, false);
      const at = new THREE.Vector3().setFromMatrixPosition(head.group.matrixWorld);
      const forward = new THREE.Vector3(1, 0, 0).transformDirection(head.group.matrixWorld); forward.y = 0; forward.normalize();
      const left = new THREE.Vector3(0, 1, 0).cross(forward).normalize().negate();
      const home = view.group.parent; scene.add(view.group);
      views.forEach(([x, z, up], row) => {
        const camera = new THREE.PerspectiveCamera(Number(${JSON.stringify(process.env.FOV ?? 15)}), 1, 0.05, 200);
        camera.position.copy(at).addScaledVector(forward, x * 1.4).addScaledVector(left, z * 1.4); camera.position.y += up + 0.04;
        camera.lookAt(at.x, at.y + 0.04, at.z); camera.layers.enableAll(); camera.updateMatrixWorld();
        sun.position.copy(at).addScaledVector(forward, 2).addScaledVector(left, 1); sun.position.y += 1.5; sun.target.position.copy(at); sun.target.updateMatrixWorld();
        const bottom = (views.length - 1 - row) * size;
        renderer.setViewport(column * size, bottom, size, size); renderer.setScissor(column * size, bottom, size, size); renderer.render(scene, camera);
      });
      (home ?? scene).add(view.group); if (!home) scene.remove(view.group);
    }
    const url = renderer.domElement.toDataURL('image/jpeg', 0.82);
    return url;
  })()`).catch((error) => String(error).slice(0, 300));
  if (typeof answer === 'string' && answer.startsWith('data:')) { writeFileSync(`${dir}/${name.replace(':', '-')}.jpg`, Buffer.from(answer.split(',')[1], 'base64')); console.log(name, 'drawn'); }
  else console.log(name, 'failed', answer);
}
console.log('errors:', JSON.stringify(page.errors.slice(0, 8)).slice(0, 800));
await page.close();
