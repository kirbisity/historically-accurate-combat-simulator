// A real battle's faces from the ranks (the page named by HEADBENCH_PAGE), nothing forced: 100 against 100, the man played
// his side's lead with the camera behind him and the game's own AI playing him, run until the lines have met. Pictures at
// each of the frames named (EXPR_AT, default 500,800,1100): the game's own frame (-game-N.jpg) and the heads of the crowd
// men who have been given faces (nearfaces.js), nearest first, close (-faces-N.jpg: a camera of this tool's on each face,
// in a scene of its own; the weights each face had are printed in the same order). Printed too: how many men were within
// 6 and 12 m, how many had faces, and the page's errors.
//   node tools/headbench/exprbattle.mjs OUT-PREFIX
import { writeFileSync } from 'node:fs';
import { openPage } from './cdp.mjs';
const prefix = process.argv[2];
const stops = (process.env.EXPR_AT ?? '500,800,1100').split(',').map(Number);
const page = await openPage();
await page.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
const up = await page.game();
const FACES = `(() => {
  const size = 300; const columns = 6;
  const { eye, headAt, near } = boxer.nearFaces();
  const far = (view) => Math.hypot(view.fighter.x[headAt] - eye[0], view.fighter.x[headAt + 1] - eye[1], view.fighter.x[headAt + 2] - eye[2]);
  const faced = boxer.state.views.filter((view) => view.faced && !view.headDetached).sort((a, b) => far(a) - far(b)).slice(0, 12);
  const info = { within6: boxer.state.views.filter((view) => far(view) < 6).length, within12: boxer.state.views.filter((view) => far(view) < 12).length, faced: near.length, shown: [] };
  if (!faced.length) return JSON.stringify({ info, url: null });
  const rows = Math.ceil(faced.length / columns);
  const renderer = window.__closeRenderer ??= new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1); renderer.setSize(size * columns, size * rows); renderer.setScissorTest(false); renderer.setClearColor(0x6a7078); renderer.clear(); renderer.setScissorTest(true);
  renderer.outputEncoding = boxer.renderer?.outputEncoding ?? renderer.outputEncoding;
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x6a7078); scene.add(new THREE.HemisphereLight(0xffffff, 0x554433, 0.9));
  const sun = new THREE.DirectionalLight(0xfff2e0, 0.7); scene.add(sun);
  faced.forEach((view, n) => {
    const home = view.group.parent; scene.add(view.group); scene.updateMatrixWorld(true);
    const group = view.faced.head.group; group.updateWorldMatrix(true, false);
    const at = new THREE.Vector3().setFromMatrixPosition(group.matrixWorld);
    const forward = new THREE.Vector3(1, 0, 0).transformDirection(group.matrixWorld); const left = new THREE.Vector3(0, 0, 1).transformDirection(group.matrixWorld);
    const camera = new THREE.PerspectiveCamera(11, 1, 0.05, 300);
    camera.position.copy(at).addScaledVector(forward, 1.5).addScaledVector(left, 0.5); camera.lookAt(at.x, at.y - 0.02, at.z); camera.updateMatrixWorld();
    sun.position.copy(at).addScaledVector(forward, 2).addScaledVector(left, 0.8); sun.position.y += 1.2; sun.target.position.copy(at); sun.target.updateMatrixWorld();
    const [x, y] = [(n % columns) * size, (rows - 1 - Math.floor(n / columns)) * size];
    renderer.setViewport(x, y, size, size); renderer.setScissor(x, y, size, size); renderer.render(scene, camera);
    home?.add(view.group);
    const e = view.expression;
    info.shown.push({ id: view.fighter.id, m: +far(view).toFixed(1), state: view.fighter.state, ...(e ? Object.fromEntries(['fury', 'fear', 'shout', 'pain'].map((key) => [key, +e[key].toFixed(2)])) : { stepped: false }), lipsMm: +(view.head.mouthOpen?.() ?? 0).toFixed(1) });
  });
  return JSON.stringify({ info, url: renderer.domElement.toDataURL('image/jpeg', 0.86) });
})()`;
const report = [];
if (up) {
  const kits = ['knight', 'samurai', 'legionary', 'bannerman', 'contender'];
  const side = (count, hero) => Array.from({ length: count }, (_, n) => ({ preset: n === 0 ? hero : kits[n % kits.length], name: `${hero}-${n}` }));
  await page.evaluate(`(() => { boxer.skipIntro?.(); boxer.closeMenus?.(); boxer.fight(${JSON.stringify(side(100, 'knight'))}, ${JSON.stringify(side(100, 'samurai'))}, { place: 'field', seed: 5 }); boxer.finishBuilding?.(); boxer.finishSkins?.(); document.querySelector('#modes button[data-value="play"]')?.click(); boxer.capture(true); boxer.autopilot?.(true); })()`);
  let frame = 0;
  for (const [n, stop] of stops.entries()) {
    // (In pieces: a long evaluate holds the page's socket.)
    while (frame < stop) { const run = Math.min(100, stop - frame); await page.evaluate(`boxer.playFrames(${run})`); frame += run; }
    await new Promise((resolve) => setTimeout(resolve, 1500));
    await page.evaluate('boxer.playFrames(2)');
    const game = await page.send('Page.captureScreenshot', { format: 'jpeg', quality: 80 });
    writeFileSync(`${prefix}-game-${n + 1}.jpg`, Buffer.from(game.result.data, 'base64'));
    const faces = JSON.parse(await page.evaluate(FACES));
    if (faces.url) writeFileSync(`${prefix}-faces-${n + 1}.jpg`, Buffer.from(faces.url.split(',')[1], 'base64'));
    report.push({ frame: stop, ...faces.info });
  }
  await page.evaluate('boxer.capture(false)');
}
console.log(JSON.stringify(report));
console.log('game up:', up, 'errors:', JSON.stringify([...new Set(page.errors)].slice(0, 8)).slice(0, 1200));
await page.close();
