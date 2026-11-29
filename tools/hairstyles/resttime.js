// Page side (not part of the game; evaluated after harness.js with CASE, FRAMES, RUNS, SECONDS, SET set): the rest rule's
// measure. The bout stopped after FRAMES and the hair thrown each of RUNS ways (as stability.js throws it), then every
// tenth of a second for SECONDS the fastest of the chains' ends (cm/s, the head's space). For each run: the line of
// speeds, when it was last over 5 cm/s (`last`, s after the throw) and whether it moved again after lying still for half
// a second or more (`released`: when, and which chain; what its nodes touch: 1-4 the arms and forearms, 5 the neck, 6 the
// thorax, 7 and 8 the shoulders, 9 the trunk, 255 the head).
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
    const line = [];
    let last = 0;
    let quiet = 0;
    const released = [];
    for (let tick = 0; tick < SECONDS * 10; tick += 1) {
      const a = ends();
      h.playHair(6);
      const b = ends();
      const speeds = a.map((tip, k) => (swing.chains[k].shell ? 0 : Math.hypot(tip[0] - b[k][0], tip[1] - b[k][1], tip[2] - b[k][2]) / 0.1));
      const worst = speeds.indexOf(Math.max(...speeds));
      line.push(Math.round(speeds[worst]));
      if (speeds[worst] > 5) {
        if (quiet >= 5 && tick > 10) released.push(`${((tick + 1) / 10).toFixed(1)}s c${worst} ${speeds[worst].toFixed(0)}cm/s touching ${Array.from(swing.chains[worst].touched).join(',')}`);
        last = (tick + 1) / 10;
        quiet = 0;
      } else quiet += 1;
    }
    window.boxer.capture?.(false);
    out.push({ run, last, released, line: line.join(' ') });
  }
  return { out };
})()
