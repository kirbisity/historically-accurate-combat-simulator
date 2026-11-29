// Page side (tools/headbench/run.mjs; either page): what drawing the near crowd men in full costs (nearfaces.js). A
// 200-man battle played from the front rank (the man played is his side's lead, the camera behind him, the two lines
// closing), with the promotion off and on:
//   build      the army's build (ms) and the page's heap after it (MB; Chrome's coarse figure);
//   then the fight is run until the lines have met (window.PROMOTE_FRAMES, default 900 frames), and
//   frame      boxer.bench's ms a frame (physics, views, render) with nobody promoted (`most` 0) and at each cap of
//              window.PROMOTE_CAPS (default 6, 12, 24), the men within 6 m and 12 m of the camera counted, the heap,
//              and how many heads take expressions and how many faces were stepped;
//   hitch      each promotion's own frame (ms of boxer.playFrames(1)) against the median frame of the same run.
(async () => {
  boxer.skipIntro?.(); boxer.closeMenus?.();
  const kits = ['knight', 'samurai', 'legionary', 'bannerman', 'contender'];
  const side = (count, hero) => Array.from({ length: count }, (_, n) => ({ preset: n === 0 ? hero : kits[n % kits.length], name: `${hero}-${n}` }));
  const heap = () => +(performance.memory ? performance.memory.usedJSHeapSize / 1048576 : 0).toFixed(0);
  const config = boxer.nearFaces().config; const kept = { ...config };
  const median = (list) => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)] ?? 0;
  const out = {};
  config.on = false;
  const started = performance.now();
  boxer.fight(side(100, 'knight'), side(100, 'samurai'), { place: 'field', seed: 5 }); boxer.finishBuilding?.(); boxer.finishSkins?.();
  document.querySelector('#modes button[data-value="play"]')?.click();
  out.build = { ms: Math.round(performance.now() - started), heapMB: heap(), fighters: boxer.state.views.length };
  boxer.capture(true); boxer.autopilot?.(true);
  boxer.playFrames(window.PROMOTE_FRAMES ?? 900);
  const near = (within) => { const { eye, headAt } = boxer.nearFaces(); return boxer.state.views.filter((view) => { const x = view.fighter.x; return Math.hypot(x[headAt] - eye[0], x[headAt + 1] - eye[1], x[headAt + 2] - eye[2]) < within; }).length; };
  out.frames = [];
  for (const most of [0, ...(window.PROMOTE_CAPS ?? [6, 12, 24])]) {
    config.on = true; config.most = most; if (most === 0) config.on = false;
    const times = []; const hitches = []; let had = boxer.nearFaces().near.length;
    for (let frame = 0; frame < 240; frame += 1) {
      const before = performance.now(); boxer.playFrames(1); const took = performance.now() - before;
      const has = boxer.nearFaces().near.length;
      (has > had ? hitches : times).push(took); had = has;
    }
    const bench = boxer.bench(60);
    const views = boxer.state.views;
    out.frames.push({ most, promoted: boxer.nearFaces().near.length, benchFrame: bench.frame, physics: bench.physics, views: bench.views, render: bench.render, medianFrame: +median(times).toFixed(1), promotions: hitches.length, hitchMedian: +median(hitches).toFixed(1), hitchWorst: +Math.max(0, ...hitches).toFixed(1), heapMB: heap(), moulded: views.filter((view) => view.head?.moulded).length, facesStepped: views.filter((view) => view.expression).length, within6: near(6), within12: near(12), up: views.filter((view) => view.fighter.state === 'up').length });
  }
  Object.assign(config, kept); boxer.capture(false);
  return JSON.stringify(out);
})()
