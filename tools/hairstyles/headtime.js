// Page side (not part of the game; evaluated after harness.js with CASES set): the hair solver's own time for one head.
// Each style staged on a fighter in guard, the bout paused, and its swing's update called 600 times on the colliders the
// page last gave it (the hair kept awake and thrown now and then so it is always moving): milliseconds a call, with the
// chains, nodes and moving vertices it has. Runs on any tree whose hair has `update` and `kick`.
(async () => {
  const h = window.__hair;
  const { HAIR_SWING } = await import('./src/hairswing.js');
  if (HAIR_SWING.sleep) HAIR_SWING.sleep.frames = Infinity;
  const out = {};
  for (const [style, female] of CASES) {
    await h.stage(`time-${style}`, h.scene(style, [h.fighter({ style, female })], [h.fighter({ style: 'buzz', female: !female })]));
    window.boxer.state.paused = true;
    h.playHair(30);
    const view = window.boxer.state.views[0];
    const swing = view.head.hairSwing;
    if (!swing) { out[style] = 'no chains'; continue; }
    const direction = new THREE.Vector3(1, 0.3, 0.2).normalize();
    const times = [];
    for (let round = 0; round < 5; round += 1) {
      const started = performance.now();
      for (let k = 0; k < 600; k += 1) {
        if (k % 60 === 0) swing.kick(direction, 1.6);
        swing.update(1 / 60, view.head.group, swing.colliders ?? []);
      }
      times.push((performance.now() - started) / 600);
    }
    times.sort((a, b) => a - b);
    let vertices = 0;
    for (const { binding } of swing.entries ?? []) for (let v = 3; v < binding.length; v += 4) if (binding[v] > 0) vertices += 1;
    out[style] = { msPerUpdate: +times[2].toFixed(4), chains: swing.chains.length, nodes: swing.chains.reduce((t, c) => t + c.count, 0), movingVertices: vertices };
  }
  return out;
})()
