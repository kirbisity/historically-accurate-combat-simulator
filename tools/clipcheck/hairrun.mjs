// The hair-in-body check over styles, bodies and outfits (hairclip.js): for each case a man in the Colosseum against a foe,
// measured standing with his arms down after his hair has settled, with his head turned and tilted each way, and through a
// few seconds of the duel (every `every` frames). Prints a row per case and writes them all as JSON lines.
//   Chrome with --remote-debugging-port=PORT, the game served at URL
//   node tools/clipcheck/hairrun.mjs PORT URL out.jsonl spec.json
// spec: { styles: [...], bodies: [{ key, preset, sex, outfit?, accessories? }], duel: { samples, every } }
import { readFileSync, appendFileSync, writeFileSync } from 'node:fs';

const [port, url, out, specFile] = process.argv.slice(2);
const spec = JSON.parse(readFileSync(specFile, 'utf8'));
const tab = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })).json();
const ws = new WebSocket(tab.webSocketDebuggerUrl);
await new Promise((resolve) => ws.addEventListener('open', resolve, { once: true }));
let id = 0;
const wait = new Map();
ws.addEventListener('message', (event) => {
  const message = JSON.parse(event.data);
  if (message.id && wait.has(message.id)) { wait.get(message.id)(message); wait.delete(message.id); }
  if (message.method === 'Runtime.exceptionThrown') console.error('page exception:', message.params.exceptionDetails.exception?.description?.slice(0, 300));
});
const send = (method, params = {}) => new Promise((resolve) => { const n = ++id; wait.set(n, resolve); ws.send(JSON.stringify({ id: n, method, params })); });
const evaluate = async (expression) => {
  const result = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, timeout: 600000 });
  if (result.result?.exceptionDetails) return { error: result.result.exceptionDetails.exception?.description?.split('\n').slice(0, 3).join(' | ') };
  return result.result?.result?.value;
};
await send('Runtime.enable');
await send('Page.enable');
await send('Network.enable');
await send('Network.setCacheDisabled', { cacheDisabled: true });
await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
await send('Page.navigate', { url });
for (let i = 0; i < 120 && (await evaluate('typeof boxer !== "undefined" && !!boxer.state && !!boxer.fight')) !== true; i += 1) await new Promise((resolve) => setTimeout(resolve, 1000));
for (const file of ['clipdetect.js', 'cliprun.js', 'hairclip.js']) {
  const loaded = await evaluate(`(async () => { ${readFileSync(new URL(`./${file}`, import.meta.url), 'utf8')} })()`);
  if (loaded?.error) console.error(file, loaded.error);
}

const PAGE = `
window.__hairRun = async (entry, duel) => {
  const P = (await import('./src/body.js')).P;
  // (The page's random numbers begun again from one seed for each case, as tools/hairstyles/harness.js stages: a blow
  // throws the hair a random way, face.js, and two runs of one bout otherwise differ by where each blow threw it.)
  let random = 12345;
  Math.random = () => {
    random = (random + 0x6d2b79f5) >>> 0;
    let t = random;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  window.__clipRun.man(entry, { preset: 'amateur', look: { hairStyle: 'buzz' } });
  const views = window.boxer.state.views;
  const view = views[0];
  const fighter = view.fighter;
  const x = fighter.x;
  // His arms down by his sides (the guard's hands would cover the shoulders), the physics paused, the hair stepped by hand.
  const forward = new THREE.Vector3().setFromMatrixColumn(view.head.group.matrixWorld, 0).setY(0).normalize();
  for (const [s, e, h] of [[P.lShoulder, P.lElbow, P.lHand], [P.rShoulder, P.rElbow, P.rHand]]) {
    x[e * 3] = x[s * 3] - forward.x * 0.03; x[e * 3 + 1] = x[s * 3 + 1] - 0.28; x[e * 3 + 2] = x[s * 3 + 2] - forward.z * 0.03;
    x[h * 3] = x[e * 3] + forward.x * 0.04; x[h * 3 + 1] = x[e * 3 + 1] - 0.26; x[h * 3 + 2] = x[e * 3 + 2] + forward.z * 0.04;
  }
  window.boxer.state.paused = true;
  const settle = (frames) => {
    for (let k = 0; k < frames; k += 1) {
      window.boxer.playFrames(1);
      const swing = view.head?.hairSwing;
      if (swing) swing.update(1 / 60, view.head.group, swing.colliders ?? []);
    }
  };
  settle(90);
  const rows = { rest: await window.__hairClip.measure(0) };
  // The head turned and tilted: the head particle moved round the neck (to his side and forward), the hair settled again.
  const rest = [x[P.head * 3], x[P.head * 3 + 1], x[P.head * 3 + 2]];
  const neck = [x[P.neck * 3], x[P.neck * 3 + 1], x[P.neck * 3 + 2]];
  const side = new THREE.Vector3(-forward.z, 0, forward.x);
  for (const [label, dx, dz, dy] of [['turnL', 0.07, 0, 0], ['turnR', -0.07, 0, 0], ['down', 0, 0.06, -0.02], ['back', 0, -0.06, -0.02]]) {
    x[P.head * 3] = rest[0] + side.x * dx + forward.x * dz;
    x[P.head * 3 + 1] = rest[1] + dy;
    x[P.head * 3 + 2] = rest[2] + side.z * dx + forward.z * dz;
    settle(45);
    rows[label] = await window.__hairClip.measure(0);
  }
  x[P.head * 3] = rest[0]; x[P.head * 3 + 1] = rest[1]; x[P.head * 3 + 2] = rest[2];
  // The duel: fought on, measured every few frames.
  window.boxer.state.paused = false;
  const duelRows = [];
  for (let k = 0; k < duel.samples; k += 1) {
    window.boxer.playFrames(duel.every);
    duelRows.push(await window.__hairClip.measure(0));
  }
  const worst = (list) => list.reduce((a, b) => (b.visible > a.visible ? b : a), list[0]);
  const all = Object.values(rows);
  const w = worst([...all, ...duelRows]);
  // Where each deep point stands: far, over 0.6 m from his head (not hair on his body: the capture's positions for
  // vertices it did not draw this frame; such points were all of the still poses' counts on 2026-11-29); else against the
  // hair's own colliders (hairswing.js depthsAt, where the tree has it): outside them all by over 4 mm (missed: the tables
  // do not hold the body there), or in one (past: the hair is drawn past where its chain was held), by the part it is
  // deepest in.
  const against = (row) => {
    const swing = view.head?.hairSwing;
    const found = { far: 0, near: 0, missed: 0, past: {} };
    for (const p of row.deep) {
      if (Math.hypot(p[0] - x[P.head * 3], p[1] - x[P.head * 3 + 1], p[2] - x[P.head * 3 + 2]) > 0.6) { found.far += 1; continue; }
      found.near += 1;
      if (!swing?.depthsAt) continue;
      const inside = swing.depthsAt(p[0], p[1], p[2]).filter((e) => e[2] > 0.004).sort((a, b) => b[2] - a[2])[0];
      if (!inside) found.missed += 1;
      else found.past[inside[1]] = (found.past[inside[1]] ?? 0) + 1;
    }
    return found;
  };
  for (const row of Object.values(rows)) row.against = against(row);
  for (const row of duelRows) row.against = against(row);
  const strip = (row) => ({ against: row.against, visible: row.visible, places: row.visiblePlaces, hand: row.visibleHand, trunkOnly: row.visibleTrunkOnly, pressed: row.pressed, touching: row.touching, deepest: row.deepest, overEyes: row.overEyes, hair: row.hair, hairPlaces: row.hairPlaces, regions: row.regions });
  return {
    poses: Object.fromEntries(Object.entries(rows).map(([k, v]) => [k, strip(v)])),
    duel: { worstVisible: worst(duelRows).visible, meanVisible: duelRows.reduce((t, r) => t + r.visible, 0) / duelRows.length, deepest: Math.max(...duelRows.map((r) => r.deepest)), overEyes: Math.max(...duelRows.map((r) => r.overEyes)) },
    worst: strip(w),
    frames: duelRows.map(strip),
  };
};`;
await evaluate(PAGE);
writeFileSync(out, '');
for (const body of spec.bodies) {
  for (const style of spec.styles) {
    const entry = { preset: body.preset, sex: body.sex, name: `${body.key}-${style}`, ...(body.outfit ? { outfit: body.outfit } : {}), ...(body.accessories ? { accessories: body.accessories } : {}), look: { hairStyle: style, hairColor: '#3a2a1c', skinTone: 'light', facialHair: 'none', eyeColor: 'brown' } };
    const started = Date.now();
    const result = await evaluate(`window.__hairRun(${JSON.stringify(entry)}, ${JSON.stringify(spec.duel ?? { samples: 10, every: 12 })})`);
    const row = { key: `${body.key}/${style}`, ms: Date.now() - started, ...result };
    appendFileSync(out, JSON.stringify(row) + '\n');
    if (result?.error) console.log(row.key, 'ERR', result.error);
    else {
      const p = result.poses;
      console.log(row.key.padEnd(34), 'near his body: rest', p.rest.against.near, 'turned most', Math.max(p.turnL.against.near, p.turnR.against.near, p.down.against.near, p.back.against.near), 'duel worst', Math.max(...result.frames.map((f) => f.against.near)), 'mean', (result.frames.reduce((t, f) => t + f.against.near, 0) / result.frames.length).toFixed(1), '| all:', 'rest', p.rest.visible, 'turnL', p.turnL.visible, 'turnR', p.turnR.visible, 'down', p.down.visible, 'back', p.back.visible, '| duel worst', result.duel.worstVisible, 'mean', result.duel.meanVisible.toFixed(1), 'deepest', Math.max(result.duel.deepest, ...Object.values(p).map((v) => v.deepest)), 'mm | eyes', Math.max(result.duel.overEyes, ...Object.values(p).map((v) => v.overEyes)));
    }
  }
}
await fetch(`http://127.0.0.1:${port}/json/close/${tab.id}`);
ws.close();
process.exit(0);
