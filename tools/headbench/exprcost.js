// Page side (tools/headbench/run.mjs, the unbundled page): what the faces' expressions cost a frame. A duel and a
// 200-man battle (two leads and 198 crowd men, as battle.mjs's), each benched (boxer.bench: physics, views, render, ms a
// frame) six times over with the expressions off (faceexpr.js FACE_EXPRESSION.near 0: no face is stepped or moved) and
// on, in turn; and how many heads take them (`moulded`: a crowd man's painted head does not) and how many were near.
(async () => {
  boxer.skipIntro?.(); boxer.closeMenus?.();
  const { FACE_EXPRESSION } = await import('/src/faceexpr.js'); const near = FACE_EXPRESSION.near;
  const kits = ['knight', 'samurai', 'legionary', 'bannerman', 'contender'];
  const side = (count, hero) => Array.from({ length: count }, (_, n) => ({ preset: n === 0 ? hero : kits[n % kits.length], name: `${hero}-${n}`, simple: n !== 0 }));
  const out = [];
  for (const [name, red, blue, place] of [['duel', [{ preset: 'boxing' }], [{ preset: 'mma' }], 'meadow'], ['battle200', side(100, 'knight'), side(100, 'samurai'), 'field']]) {
    boxer.fight(red, blue, { place, seed: 5 }); boxer.finishBuilding?.(); boxer.finishSkins?.();
    boxer.capture(true); boxer.playFrames(90); await new Promise((resolve) => setTimeout(resolve, 3000));
    const runs = { off: [], on: [] };
    for (let round = 0; round < 6; round += 1) {
      // (Off first and on first in turn: whatever warms up over a run falls on both.)
      for (const mode of round % 2 ? ['on', 'off'] : ['off', 'on']) {
        FACE_EXPRESSION.near = mode === 'on' ? near : 0;
        boxer.playFrames(5);
        const bench = boxer.bench(60);
        runs[mode].push({ frame: bench.frame, views: bench.views, render: bench.render });
      }
    }
    FACE_EXPRESSION.near = near; boxer.playFrames(2);
    const views = boxer.state.views;
    const mean = (list, key) => +(list.reduce((sum, run) => sum + run[key], 0) / list.length).toFixed(2);
    const means = Object.fromEntries(['off', 'on'].map((mode) => [mode, { frame: mean(runs[mode], 'frame'), views: mean(runs[mode], 'views'), render: mean(runs[mode], 'render') }]));
    out.push({ name, means, fighters: views.length, moulded: views.filter((view) => view.head?.moulded).length, near: views.filter((view) => view.expression).length, nearMoulded: views.filter((view) => view.expression && view.head?.moulded).length, frames: runs.on.map((run, n) => [runs.off[n].frame, run.frame]) });
    boxer.capture(false);
  }
  return JSON.stringify(out);
})()
