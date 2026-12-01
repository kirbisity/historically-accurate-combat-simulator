// The phone-proxy bench for large battles (the 100-man mobile goal): a seeded battle of about a hundred men run in Chrome over the DevTools
// protocol as a phone would see it (the processor throttled, a phone's screen), its frames timed from the end of the build through the clash
// and a fixed while after it, and what the picture cost counted. Not part of the game.
//
// Usage: python3 tools/serve.py 8982 &   then
//   node tools/mobilebench.mjs [S1,S2,S3] [--device phone|portrait|desktop] [--throttle 4] [--seed 1] [--after 30] [--port 8982]
//        [--debug 9382] [--out <folder>] [--label <name>] [--page index.html] [--quality auto|high|low] [--shots] [--query <text>]
//        [--wall 480] [--headless] [--keep]
// Scenarios (PERF.md): S1 a custom battle of 51 a side on the open field (foot, bows and guns, twelve horse), the default camera;
// S2 the same with the camera held close on the clash; S3 Sarhu at the same size (the Ming against the Later Jin on the Sarhu hills).
// Devices: `phone` 844x390 at a pixel ratio of 3, touch, the processor slowed `--throttle` times (4 unless said); `portrait` the same
// turned; `desktop` 1440x900 at 2, no throttle (a `--throttle` given is still applied).
// It attaches to a Chrome already listening on the debug port, else starts its own there (headed unless --headless: a real card) and
// stops it after, unless --keep. Writes <out>/<label>-<device>-<scenario>.json, <out>/<label>-<device>.txt (the table), and with --shots
// PNGs of the picture at the clash, mid-fight and the end.
//
// What the numbers are. Frame times are the page's own (requestAnimationFrame to requestAnimationFrame) under the throttle, split by
// boxer.frameLog into simulation, views (the drawing-side work on the page) and render (the scene's draw calls submitted). The throttle
// slows the processor only: the graphics card is this machine's, at full speed. So the card's cost on a phone is NOT measured: it is
// reported as proxies (the drawing buffer's pixels, shadow-map texels and casters, draw calls, triangles, programs, textures and
// geometries, memory), and `gpuMs` where shown is this machine's card, unthrottled.

import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const args = process.argv.slice(2);
const option = (name, fallback) => {
  const at = args.indexOf(`--${name}`);
  if (at < 0) return fallback;
  return args.splice(at, 2)[1];
};
const flag = (name) => {
  const at = args.indexOf(`--${name}`);
  if (at >= 0) args.splice(at, 1);
  return at >= 0;
};

// The devices: the screen as the page sees it, and how many times slower the processor.
const DEVICES = {
  // A landscape phone (PERF.md's proxy): 844x390 CSS pixels at 3. 4x is a conservative stand-in for a mid phone under thermal throttling.
  phone: { width: 844, height: 390, ratio: 3, mobile: true, throttle: 4, cores: 6 },
  portrait: { width: 390, height: 844, ratio: 3, mobile: true, throttle: 4, cores: 6 },
  // An M1 Pro's own screen share: no throttle.
  desktop: { width: 1440, height: 900, ratio: 2, mobile: false, throttle: 1, cores: null },
};

// The scenarios: a custom battle from boxer.customBattle (the same men and places for the same seed), and the camera.
const FIELD = { map: 'field', factions: { red: 'england', blue: 'japanese' }, men: 47, horse: 6 };
const SCENARIOS = {
  S1: { title: '51 v 51 open field, default camera', battle: FIELD, camera: 'default' },
  S2: { title: '51 v 51 open field, camera close on the clash', battle: FIELD, camera: 'close' },
  S3: { title: 'Sarhu at 51 v 51 (Ming v Later Jin, Sarhu hills)', battle: { map: 'sarhu', factions: { red: 'ming', blue: 'jurchen' }, men: 47, horse: 6 }, camera: 'default' },
};

// The bar (PERF.md), for the table's pass marks: ms unless said.
const BAR = { frameP90: 33, frameMax: 100, sim: 12, views: 8, render: 8, calls: 250, triangles: 600e3, heapMb: 600 };

const deviceName = option('device', 'phone');
const device = DEVICES[deviceName];
if (!device) throw new Error(`no device called ${deviceName} (${Object.keys(DEVICES).join(', ')})`);
const throttle = Number(option('throttle', device.throttle));
const seed = Number(option('seed', 1));
const afterSeconds = Number(option('after', 30));
const wallMost = Number(option('wall', 480));
const port = option('port', '8982');
const debugPort = option('debug', '9382');
const page = option('page', 'index.html');
const label = option('label', 'run');
const quality = option('quality', null);
const query = option('query', '');
const outDir = resolve(option('out', 'mobilebench-out'));
const chromePath = option('chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome');
const profile = option('profile', join(outDir, `chrome${debugPort}`));
const shots = flag('shots');
const headless = flag('headless');
const keep = flag('keep');
const names = (args[0] ?? 'S1,S2,S3').split(',');
for (const name of names) if (!SCENARIOS[name]) throw new Error(`no scenario called ${name} (${Object.keys(SCENARIOS).join(', ')})`);
mkdirSync(outDir, { recursive: true });

const sleep = (ms) => new Promise((done) => setTimeout(done, ms));
const debugUrl = `http://localhost:${debugPort}`;
const answers = async () => {
  try {
    return (await fetch(`${debugUrl}/json/version`)).ok;
  } catch {
    return false;
  }
};

// ---- Chrome: one already there, or our own ---------------------------------------------------------------------------------------------

let chrome = null;
if (!(await answers())) {
  // (Kept drawing though its window is covered or in the background: the frames must be the page's, not the window manager's.)
  chrome = spawn(chromePath, [
    ...(headless ? ['--headless=new', '--use-angle=metal', '--ignore-gpu-blocklist'] : []),
    `--remote-debugging-port=${debugPort}`, `--user-data-dir=${profile}`, '--no-first-run', '--mute-audio', '--autoplay-policy=no-user-gesture-required',
    '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--enable-precise-memory-info',
    '--window-size=1500,1000', 'about:blank',
  ], { stdio: 'ignore' });
  for (let tries = 0; tries < 80 && !(await answers()); tries += 1) await sleep(250);
  if (!(await answers())) throw new Error(`no Chrome on port ${debugPort}`);
}
let target = null;
const stop = () => {
  if (chrome && !keep) chrome.kill('SIGKILL');
};
process.on('exit', stop);
process.on('SIGINT', () => process.exit(1));

target = await (await fetch(`${debugUrl}/json/new?about:blank`, { method: 'PUT' })).json();
const socket = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((done, fail) => {
  socket.addEventListener('open', done);
  socket.addEventListener('error', fail);
});
let nextId = 1;
const waiting = new Map();
const pageErrors = [];
socket.addEventListener('message', (event) => {
  const message = JSON.parse(event.data);
  if (message.id && waiting.has(message.id)) {
    waiting.get(message.id)(message);
    waiting.delete(message.id);
  }
  if (message.method === 'Runtime.exceptionThrown') pageErrors.push(message.params.exceptionDetails.exception?.description ?? message.params.exceptionDetails.text);
  if (message.method === 'Runtime.consoleAPICalled' && message.params.type === 'error') pageErrors.push(message.params.args.map((arg) => arg.value ?? arg.description ?? '').join(' ').slice(0, 600));
});
const send = (method, params = {}) => new Promise((done) => {
  const id = nextId++;
  waiting.set(id, done);
  socket.send(JSON.stringify({ id, method, params }));
});
const evaluate = async (expression) => {
  const answer = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, timeout: 600000 });
  const thrown = answer.result?.exceptionDetails ?? answer.error;
  if (thrown) throw new Error(thrown.exception?.description ?? JSON.stringify(thrown));
  return answer.result?.result?.value;
};
/** Wait until `expression` is true in the page (asked every `every` ms, for at most `most` s). */
async function until(expression, what, most = 180, every = 200) {
  const started = Date.now();
  for (;;) {
    let value = false;
    try {
      value = await evaluate(`Boolean(${expression})`);
    } catch {
      // (The page is between documents: asked again.)
    }
    if (value) return;
    if (Date.now() - started > most * 1000) throw new Error(`waited ${most} s for ${what}`);
    await sleep(every);
  }
}

// ---- In the page: the frames' draw counts, the clash, the close camera, what the picture holds ---------------------------------------------

const IN_PAGE = `(() => {
  const renderer = boxer.scene.renderer;
  const info = renderer.info;
  // (Counted over the whole frame, every pass of it: three would otherwise keep only the last pass's.)
  info.autoReset = false;
  let draws = [];
  const count = () => {
    if (info.render.calls) draws.push(info.render.calls, info.render.triangles);
    info.reset();
    requestAnimationFrame(count);
  };
  requestAnimationFrame(count);
  const P_PELVIS = 8;
  const at = (fighter) => [fighter.x[P_PELVIS * 3], fighter.x[P_PELVIS * 3 + 2]];
  /** The nearest two standing men of opposite sides: { distance, red, blue } (ids), or null. */
  function nearestFoes() {
    const up = boxer.state.world.fighters.filter((fighter) => fighter.state === 'up' && !fighter.dormant);
    const reds = up.filter((fighter) => fighter.corner === 'red');
    const blues = up.filter((fighter) => fighter.corner === 'blue');
    let best = null;
    for (const red of reds) {
      const [rx, rz] = at(red);
      for (const blue of blues) {
        const [bx, bz] = at(blue);
        const distance = Math.hypot(rx - bx, rz - bz);
        if (!best || distance < best.distance) best = { distance, red: red.id, blue: blue.id };
      }
    }
    return best;
  }
  let clashAt = null;
  return {
    /** The frames and draw counts since the last poll, the world's time, whether the lines have met; with close, the camera kept on the clash. */
    poll({ close = false, clashWithin = 2.2 } = {}) {
      const world = boxer.state.world;
      const near = nearestFoes();
      if (clashAt === null && near && near.distance < clashWithin) clashAt = world.time;
      if (close && near) {
        const cam = boxer.watchCam();
        const focused = cam.focus === null ? null : world.fighters[cam.focus];
        // (Held on a man in the thick of it: another when he falls or his fight moves off.)
        if (!focused || focused.state !== 'up' || (cam.focus !== near.red && clashAt !== null && Math.hypot(at(focused)[0] - at(world.fighters[near.red])[0], at(focused)[1] - at(world.fighters[near.red])[1]) > 6)) boxer.focusOn(near.red);
        Object.assign(boxer.scene.orbit, { distance: 4.2, pitch: 0.14 });
      }
      const frames = boxer.frameLog(true);
      const drawn = draws;
      draws = [];
      return { frames, draws: drawn, time: world.time, clashAt, now: performance.now(), up: world.fighters.filter((fighter) => fighter.state === 'up').length, nearest: near?.distance ?? null };
    },
    /** What the picture holds and costs now (walks the scene: not called while frames are being timed without their being dropped). */
    stats({ memory = false } = {}) {
      const gl = renderer.getContext();
      const lights = [];
      boxer.scene.scene.traverse((object) => {
        // (A light of no colour that casts is the sun's finer map, env/index.js envCarryFiner: a second pass all the same.)
        if (object.isLight && object.castShadow && object.visible && (object.intensity > 0 || object.name === 'sun-finer')) lights.push({ kind: object.type, map: [object.shadow.mapSize.x, object.shadow.mapSize.y], auto: object.shadow.autoUpdate !== false });
      });
      let casters = 0;
      let casterTriangles = 0;
      let meshes = 0;
      const walk = (object) => {
        if (!object.visible) return;
        if (object.isMesh || object.isSkinnedMesh || object.isInstancedMesh) {
          meshes += 1;
          if (object.castShadow) {
            casters += 1;
            const geometry = object.geometry;
            const range = geometry.drawRange.count === Infinity ? (geometry.index ?? geometry.attributes.position)?.count ?? 0 : geometry.drawRange.count;
            casterTriangles += (range / 3) * (object.isInstancedMesh ? object.count : 1);
          }
        }
        for (const child of object.children) walk(child);
      };
      walk(boxer.scene.scene);
      const kinds = { 0: 'Basic', 1: 'PCF', 2: 'PCFSoft', 3: 'VSM' };
      const views = boxer.state.views ?? [];
      const out = {
        buffer: [gl.drawingBufferWidth, gl.drawingBufferHeight],
        canvas: [renderer.domElement.clientWidth, renderer.domElement.clientHeight],
        pixelRatio: renderer.getPixelRatio(),
        devicePixelRatio: window.devicePixelRatio,
        antialias: gl.getContextAttributes().antialias,
        shadow: { on: renderer.shadowMap.enabled, kind: kinds[renderer.shadowMap.type] ?? renderer.shadowMap.type, lights, texels: lights.reduce((sum, light) => sum + light.map[0] * light.map[1], 0), casters, casterTriangles: Math.round(casterTriangles) },
        meshesVisible: meshes,
        programs: info.programs?.length ?? 0,
        textures: info.memory.textures,
        geometries: info.memory.geometries,
        heapMb: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1e5) / 10 : null,
        quality: boxer.quality(),
        deviceClass: boxer.deviceClass?.() ?? null,
        env: (({ on, place, weather, tier }) => ({ on, place, weather, tier }))(boxer.weather()),
        men: { all: views.length, culled: views.filter((view) => view.culled).length, batched: views.filter((view) => view.draw?.batched && !view.culled).length, far: views.filter((view) => view.draw?.far && !view.culled).length, full: views.filter((view) => !view.baked).length, shadowed: views.filter((view) => !view.culled && view.draw?.shadow !== false).length },
      };
      if (memory) {
        const held = boxer.memory({ top: 6 });
        out.memory = { geometryMb: held.geometryMb, textureMb: held.textureMb, textureCount: held.textures, topGeometry: held.topGeometry, topTextures: held.topTextures, tiers: held.tiers };
      }
      return out;
    },
  };
})()`;

// ---- One scenario ------------------------------------------------------------------------------------------------------------------------

const percentile = (sorted, share) => (sorted.length ? sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * share))] : null);
const round = (value, places = 1) => (value === null || value === undefined ? null : Math.round(value * 10 ** places) / 10 ** places);
function spread(values) {
  const sorted = values.slice().sort((a, b) => a - b);
  const mean = sorted.length ? sorted.reduce((sum, value) => sum + value, 0) / sorted.length : null;
  return { p50: round(percentile(sorted, 0.5)), p90: round(percentile(sorted, 0.9)), p99: round(percentile(sorted, 0.99)), max: round(sorted.at(-1) ?? null), mean: round(mean, 2) };
}

async function runScenario(name) {
  const scenario = SCENARIOS[name];
  pageErrors.length = 0;
  await send('Emulation.setCPUThrottlingRate', { rate: 1 });
  await send('Page.navigate', { url: `http://127.0.0.1:${port}/${page}${query ? `?${query}` : ''}` });
  await until(`window.boxer && boxer.state && boxer.state.world && boxer.scene && document.readyState === 'complete'`, 'the game to load');
  // (Whatever an earlier visit remembered must not choose this run's picture: the quality asked for, or the page's own choice.)
  await evaluate(`boxer.quality(${JSON.stringify(quality ?? 'auto')}); boxer.adaptiveResolution(true); true`);
  const made = await evaluate(`boxer.customBattle(${JSON.stringify({ ...scenario.battle, seed })})`);
  // The muster is not timed: the fight held still until every man is built in full, his skin made, and the picture's programs linked.
  await evaluate(`boxer.state.paused = true; window.__bench = ${IN_PAGE}; true`);
  await until(`!boxer.state.viewQueue?.length && boxer.skins().waiting === 0`, 'the armies to be built', 300, 500);
  if (scenario.camera === 'close') await evaluate(`__bench.poll({ close: true }); true`);
  // (A second of frames drawn with the fight held: the first frames' shader links are the build's, not the battle's.)
  await evaluate(`new Promise((done) => { let left = 40; const next = () => (left-- > 0 ? requestAnimationFrame(next) : done(true)); next(); })`);
  const before = await evaluate(`__bench.stats()`);
  if (throttle > 1) await send('Emulation.setCPUThrottlingRate', { rate: throttle });
  await evaluate(`boxer.frameLog(true); __bench.poll(); boxer.state.paused = false; true`);

  const frames = [];
  const draws = [];
  const dropped = [];
  const started = Date.now();
  const close = scenario.camera === 'close';
  let clashAt = null;
  let last = null;
  let shotsLeft = shots ? [['clash', 1], ['mid', afterSeconds / 2], ['end', afterSeconds - 0.5]] : [];
  const taken = [];
  for (;;) {
    await sleep(500);
    last = await evaluate(`__bench.poll(${JSON.stringify({ close })})`);
    frames.push(...last.frames);
    for (let index = 0; index < last.draws.length; index += 2) draws.push([last.draws[index], last.draws[index + 1]]);
    clashAt ??= last.clashAt;
    const wall = (Date.now() - started) / 1000;
    if (clashAt !== null && shotsLeft.length && last.time >= clashAt + shotsLeft[0][1]) {
      const [what] = shotsLeft.shift();
      // (The grab stalls the page: the frames across it are dropped from the timing.)
      const from = await evaluate('performance.now()');
      const shot = await send('Page.captureScreenshot', { format: 'png' });
      const file = join(outDir, `${label}-${deviceName}-${name}-${what}.png`);
      if (shot.result?.data) writeFileSync(file, Buffer.from(shot.result.data, 'base64'));
      taken.push(file);
      dropped.push([from, (await evaluate('performance.now()')) + 100]);
    }
    if (clashAt !== null && last.time >= clashAt + afterSeconds) break;
    if (wall > wallMost) break;
  }
  const wallSeconds = (Date.now() - started) / 1000;
  await send('Emulation.setCPUThrottlingRate', { rate: 1 });
  await evaluate(`boxer.state.paused = true; true`);
  const after = await evaluate(`__bench.stats({ memory: true })`);
  const heap = await send('Runtime.getHeapUsage');

  // Each frame: [time, interval, steps, simulation, views, render, work]. A frame across a screenshot is left out, and the first one (its interval is the wait before the run).
  const timed = frames.slice(1).filter(([time]) => !dropped.some(([from, to]) => time >= from && time <= to));
  const column = (at) => timed.map((frame) => frame[at]);
  const steps = column(2).reduce((sum, value) => sum + value, 0);
  const simTotal = column(3).reduce((sum, value) => sum + value, 0);
  const result = {
    scenario: name, title: scenario.title, device: deviceName, throttle, seed, label, page, quality: quality ?? 'auto', query,
    men: made, clashAt: round(clashAt, 2), worldSeconds: round(last.time, 2), wallSeconds: round(wallSeconds, 1), complete: clashAt !== null && last.time >= clashAt + afterSeconds,
    realTimeShare: round(last.time / wallSeconds, 2), upAtEnd: last.up,
    frames: timed.length, fps: round(timed.length / (column(1).reduce((sum, value) => sum + value, 0) / 1000), 1),
    frame: spread(column(1)), over100: column(1).filter((ms) => ms > BAR.frameMax).length, over33: column(1).filter((ms) => ms > BAR.frameP90).length,
    sim: spread(column(3)), simPerStep: round(steps ? simTotal / steps : null, 2), stepsPerFrame: round(steps / Math.max(1, timed.length), 2),
    views: spread(column(4)), render: spread(column(5)), work: spread(column(6)),
    // (The simulation's worker's own ms for the steps that came back each frame, src/simhost.js; absent or 0 with the bout on the page.)
    worker: timed.some((frame) => frame[7] > 0) ? spread(column(7)) : null, simWorker: await evaluate('boxer.simWorker ? boxer.simWorker() : null'),
    calls: spread(draws.map((draw) => draw[0])), triangles: spread(draws.map((draw) => draw[1])),
    heapMb: round((heap.result?.usedSize ?? 0) / 1e6), before, after, shots: taken, pageErrors: [...new Set(pageErrors)],
  };
  writeFileSync(join(outDir, `${label}-${deviceName}-${name}.json`), JSON.stringify(result, null, 1));
  return result;
}

// ---- The table -----------------------------------------------------------------------------------------------------------------------------

function table(results) {
  const mark = (value, most) => (value === null ? '' : value <= most ? ' ok' : ' OVER');
  const barred = device.mobile;
  const lines = [];
  lines.push(`mobilebench ${label}: device ${deviceName} (${device.width}x${device.height} @${device.ratio}, CPU throttle ${throttle}x), seed ${seed}, page ${page}${query ? `?${query}` : ''}, quality ${quality ?? 'auto'}`);
  lines.push('Timed span: the built armies let go, through the clash, ' + afterSeconds + ' s of the world after it. The CPU throttle does not slow the graphics card:');
  lines.push('buffer pixels, shadow texels and casters, draw calls and triangles are PROXIES for the card\'s cost; gpuMs is this machine\'s card, unthrottled.');
  for (const result of results) {
    const { frame, sim, views, render, calls, triangles, after } = result;
    lines.push('');
    lines.push(`${result.scenario}  ${result.title}: ${result.men.men} men (${result.men.mounted} mounted, ${result.men.shooters} shooters), clash at ${result.clashAt} s, world ${result.worldSeconds} s in ${result.wallSeconds} s of wall (${result.realTimeShare} of real time)${result.complete ? '' : '  [stopped at the wall limit]'}`);
    lines.push(`  frame ms     p50 ${frame.p50}  p90 ${frame.p90}${barred ? mark(frame.p90, BAR.frameP90) : ''}  p99 ${frame.p99}  max ${frame.max}${barred ? mark(frame.max, BAR.frameMax) : ''}   (${result.fps} fps over ${result.frames} frames; ${result.over33} over 33 ms, ${result.over100} over 100 ms)`);
    lines.push(`  simulation   p50 ${sim.p50}  p90 ${sim.p90}${barred ? mark(sim.p90, BAR.sim) : ''}  p99 ${sim.p99}  max ${sim.max}   (${result.simPerStep} ms a step, ${result.stepsPerFrame} steps a frame)`);
    if (result.worker) lines.push(`  sim worker   p50 ${result.worker.p50}  p90 ${result.worker.p90}  p99 ${result.worker.p99}  max ${result.worker.max}   (off the page's thread: the worker's ms for the steps that came back each frame; "simulation" above is then the page's own share)`);
    lines.push(`  views        p50 ${views.p50}  p90 ${views.p90}${barred ? mark(views.p90, BAR.views) : ''}  p99 ${views.p99}  max ${views.max}`);
    lines.push(`  render       p50 ${render.p50}  p90 ${render.p90}${barred ? mark(render.p90, BAR.render) : ''}  p99 ${render.p99}  max ${render.max}   (draw calls submitted on the page; not the card's time)`);
    lines.push(`  draw calls   p50 ${calls.p50}  p90 ${calls.p90}${mark(calls.p90, BAR.calls)}  max ${calls.max}      triangles p50 ${Math.round(triangles.p50 / 1000)}k  p90 ${Math.round(triangles.p90 / 1000)}k${mark(triangles.p90, BAR.triangles)}  max ${Math.round(triangles.max / 1000)}k`);
    lines.push(`  buffer ${after.buffer.join('x')} (${round(after.buffer[0] * after.buffer[1] / 1e6, 2)} Mpx, ratio ${after.pixelRatio} of ${after.devicePixelRatio}, antialias ${after.antialias})   quality ${after.quality.mode}/${after.quality.tier}, open air ${after.env.tier ?? '-'}, device class ${after.deviceClass?.kind ?? '-'}${after.deviceClass ? ` (men on ${after.deviceClass.tier}, reach ${after.deviceClass.picture?.reach})` : ''}   gpuMs ${after.quality.gpuMs ?? '-'}`);
    lines.push(`  shadows ${after.shadow.kind}, ${after.shadow.lights.map((light) => light.map.join('x')).join(' + ') || 'none'} (${round(after.shadow.texels / 1e6, 2)} M texels), ${after.shadow.casters} casters of ${after.meshesVisible} meshes shown, ${Math.round(after.shadow.casterTriangles / 1000)}k caster triangles`);
    lines.push(`  men drawn: ${after.men.all - after.men.culled} of ${after.men.all} (batched ${after.men.batched}, far body ${after.men.far}, full model ${after.men.full}, casting ${after.men.shadowed})`);
    lines.push(`  programs ${after.programs}  textures ${after.textures}  geometries ${after.geometries}   JS heap ${result.heapMb} MB${mark(result.heapMb, BAR.heapMb)}   GPU memory (counted): geometry ${after.memory?.geometryMb} MB + textures ${after.memory?.textureMb} MB`);
    if (result.pageErrors.length) lines.push(`  PAGE ERRORS: ${result.pageErrors.length}: ${result.pageErrors[0].slice(0, 200)}`);
  }
  return lines.join('\n');
}

// ---- Run -----------------------------------------------------------------------------------------------------------------------------------

await send('Runtime.enable');
await send('Page.enable');
await send('Emulation.setDeviceMetricsOverride', { width: device.width, height: device.height, deviceScaleFactor: device.ratio, mobile: device.mobile, screenWidth: device.width, screenHeight: device.height });
await send('Emulation.setTouchEmulationEnabled', { enabled: device.mobile, maxTouchPoints: device.mobile ? 5 : 0 });
if (device.cores) await send('Emulation.setHardwareConcurrencyOverride', { hardwareConcurrency: device.cores });
await send('Page.bringToFront');
const results = [];
try {
  for (const name of names) {
    const result = await runScenario(name);
    results.push(result);
    console.log(table([result]).split('\n').slice(3).join('\n'));
  }
} finally {
  const text = table(results);
  writeFileSync(join(outDir, `${label}-${deviceName}.txt`), `${text}\n`);
  console.log(`\n${text.split('\n').slice(0, 3).join('\n')}\nwritten to ${outDir}`);
  try {
    await send('Emulation.setCPUThrottlingRate', { rate: 1 });
    await fetch(`${debugUrl}/json/close/${target.id}`);
  } catch {
    // (Chrome already gone.)
  }
  socket.close();
  process.exit(0);
}
