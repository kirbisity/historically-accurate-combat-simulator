// A real fight's faces (the page named by HEADBENCH_PAGE): duels played by the game's own AI with nothing forced, the
// expression each face shows read every frame, and pictures taken at the moments the fight's state drove one: the game's
// own frame (-game-N.jpg) and the same instant's heads close (-close-N.jpg, a camera of this tool's on each man's face,
// the scene and the lights the game's). Printed: for each duel whether the heads take expressions, the most each
// channel reached on each man, the most the lips parted (mm), and the page's errors.
//   node tools/headbench/exprfight.mjs OUT-PREFIX [hero/foe,hero/foe,...]
import { writeFileSync } from 'node:fs';
import { openPage } from './cdp.mjs';
const prefix = process.argv[2];
const duels = (process.argv[3] ?? 'greenStandard/kheshig,victorianLady/ronin,boxing/mma').split(',').map((pair) => pair.split('/'));
const page = await openPage();
await page.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
const up = await page.game();
let shots = 0;
const WATCH = `(async (frames, wanted) => {
  const views = boxer.state.views; const seen = window.__seen ??= views.map(() => ({}));
  for (let frame = 0; frame < frames; frame += 1) {
    boxer.playFrames(1);
    for (let n = 0; n < views.length; n += 1) {
      const e = views[n].expression; if (!e) continue;
      for (const key of ['fury', 'fear', 'shout', 'pain']) seen[n][key] = Math.max(seen[n][key] ?? 0, e[key]);
      seen[n].lipsMm = Math.max(seen[n].lipsMm ?? 0, views[n].head.mouthOpen?.() ?? 0);
      if (wanted && e[wanted.channel] >= wanted.level && !views[n].headDetached) return JSON.stringify({ found: n, frame, weights: Object.fromEntries(Object.entries(e).filter(([, v]) => typeof v === 'number').map(([k, v]) => [k, +v.toFixed(2)])), lipsMm: +(views[n].head.mouthOpen?.() ?? 0).toFixed(1), time: +boxer.state.world.time.toFixed(2) });
    }
  }
  return JSON.stringify({ found: null });
})`;
const CLOSE = `(() => {
  const size = 420; const views = boxer.state.views;
  const renderer = window.__closeRenderer ??= new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1); renderer.setSize(size * views.length, size); renderer.setScissorTest(true); renderer.outputEncoding = boxer.renderer?.outputEncoding ?? renderer.outputEncoding;
  // (The men alone, in a scene of this tool's: the place's own meshes are the game's card's, meshpack.js, and not to be sent to another.)
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x6a7078); scene.add(new THREE.HemisphereLight(0xffffff, 0x554433, 0.9));
  const sun = new THREE.DirectionalLight(0xfff2e0, 0.7); scene.add(sun);
  const homes = views.map((view) => view.group.parent); views.forEach((view) => scene.add(view.group));
  views.forEach((view, n) => {
    const head = view.head; head.group.updateWorldMatrix(true, false);
    const at = new THREE.Vector3().setFromMatrixPosition(head.group.matrixWorld);
    const forward = new THREE.Vector3(1, 0, 0).transformDirection(head.group.matrixWorld); const left = new THREE.Vector3(0, 0, 1).transformDirection(head.group.matrixWorld);
    const camera = new THREE.PerspectiveCamera(11, 1, 0.05, 300);
    camera.position.copy(at).addScaledVector(forward, 1.4).addScaledVector(left, 0.5); camera.lookAt(at.x, at.y - 0.02, at.z); camera.updateMatrixWorld();
    sun.position.copy(at).addScaledVector(forward, 2).addScaledVector(left, 0.8); sun.position.y += 1.2; sun.target.position.copy(at); sun.target.updateMatrixWorld();
    renderer.setViewport(n * size, 0, size, size); renderer.setScissor(n * size, 0, size, size); renderer.render(scene, camera);
  });
  views.forEach((view, n) => homes[n]?.add(view.group));
  return renderer.domElement.toDataURL('image/jpeg', 0.88);
})()`;
const report = [];
if (up) {
  for (const [hero, foe] of duels) {
    await page.evaluate(`(() => { window.__seen = null; boxer.duelDemo(${JSON.stringify(hero)}, ${JSON.stringify(foe)}, 'meadow', 3); boxer.finishBuilding?.(); boxer.finishSkins?.(); boxer.capture(true); boxer.playFrames(30); })()`);
    await new Promise((resolve) => setTimeout(resolve, 2500));
    const entry = { duel: `${hero}/${foe}`, moulded: await page.evaluate('boxer.state.views.map((view) => Boolean(view.head.moulded))'), shots: [] };
    // (Pain is the one every fight gives: a blow landed. Fury where a charge or the blood is up.)
    for (const wanted of prefix && shots < (Number(process.env.EXPR_SHOTS) || 4) ? [{ channel: 'pain', level: 0.35 }, { channel: 'fury', level: 0.25 }] : []) {
      const found = JSON.parse(await page.evaluate(`${WATCH}(1500, ${JSON.stringify(wanted)})`));
      if (found.found === null) continue;
      shots += 1;
      const game = await page.send('Page.captureScreenshot', { format: 'jpeg', quality: 80 });
      writeFileSync(`${prefix}-game-${shots}.jpg`, Buffer.from(game.result.data, 'base64'));
      writeFileSync(`${prefix}-close-${shots}.jpg`, Buffer.from((await page.evaluate(CLOSE)).split(',')[1], 'base64'));
      entry.shots.push({ shot: shots, wanted: wanted.channel, ...found });
    }
    await page.evaluate(`${WATCH}(${Number(process.env.EXPR_FRAMES) || 600}, null)`);
    entry.most = JSON.parse(await page.evaluate('JSON.stringify(window.__seen.map((s) => Object.fromEntries(Object.entries(s).map(([k, v]) => [k, +v.toFixed(2)]))))'));
    entry.state = await page.evaluate('boxer.state.world.fighters.map((f) => f.state)');
    await page.evaluate('boxer.capture(false)');
    report.push(entry);
  }
}
console.log(JSON.stringify(report, null, 1));
console.log('game up:', up, 'errors:', JSON.stringify(page.errors.slice(0, 8)).slice(0, 1200));
await page.close();
