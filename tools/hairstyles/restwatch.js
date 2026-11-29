// Page side (not part of the game; evaluated after harness.js with CASE, FRAMES, RUNS set): the bout stopped after FRAMES
// and the hair thrown each of RUNS ways (as stability.js throws it), then every tenth of a second for four seconds the
// chain whose end moves fastest: how fast, where its end is (head space, cm), what its nodes last touched.
(async () => {
  const h = window.__hair;
  const e = CASE;
  Object.assign((await import('./src/hairswing.js')).HAIR_SWING, SET);
  const out = [];
  for (const run of RUNS) {
    await h.stage(`rest-${e.style}-${run}`, h.scene(e.style, [h.fighter(e)], [h.fighter({ ...e, name: 'other', female: !e.female, preset: undefined, style: 'buzz' })]));
    window.boxer.capture?.(true);
    const view = window.boxer.state.views[0];
    const swing = view.head.hairSwing;
    window.boxer.state.paused = false;
    window.boxer.playFrames(FRAMES);
    window.boxer.state.paused = true;
    swing.kick(new THREE.Vector3(Math.cos(run * 1.2566), 0.3, Math.sin(run * 1.2566)).normalize(), 1.6);
    const ends = () => swing.chains.map((chain) => [0, 1, 2].map((axis) => 100 * (chain.rest[(chain.count - 1) * 3 + axis] + chain.raw[(chain.count - 1) * 3 + axis])));
    const rows = [];
    for (let tick = 0; tick < 40; tick += 1) {
      const a = ends();
      h.playHair(6);
      const b = ends();
      const speeds = a.map((tip, k) => (swing.chains[k].shell ? 0 : Math.hypot(tip[0] - b[k][0], tip[1] - b[k][1], tip[2] - b[k][2]) / 0.1));
      const worst = speeds.indexOf(Math.max(...speeds));
      if (tick >= 14 && speeds[worst] > 5) rows.push(`${((tick + 1) / 10).toFixed(1)}s c${worst}${swing.chains[worst].ring ? 'r' : 'p'} ${speeds[worst].toFixed(0)}cm/s tip ${b[worst].map((x) => x.toFixed(0)).join(',')} t ${Array.from(swing.chains[worst].touched).join(',')}`);
    }
    window.boxer.capture?.(false);
    out.push({ run, moving: rows.length, rows: rows.slice(0, 12) });
  }
  return { parts: (window.boxer.state.views[0].head.hairSwing.colliders ?? []).filter((x) => x.a !== x.b).map((x) => x.part).join(','), out };
})()
