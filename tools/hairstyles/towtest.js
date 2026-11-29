// Page side (not part of the game; evaluated by cdp.mjs): one loose chain hung from a bare group that is run forward
// (to 2 m/s in a sixth of a second, held, then stopped), with nothing to collide with: how high its tip swings and how fast
// it moves, for hairswing.js as served (and, OLD set, another tree's for comparison). A towed strand should trail and
// settle; one that gains height or speed with nothing pushing it is the solver's own doing.
(async () => {
  const run = async (path, nodes, set = null) => {
    const { buildHairSwing, HAIR_SWING } = await import(path);
    const kept = { ...HAIR_SWING };
    if (set) Object.assign(HAIR_SWING, set);
    const rest = Array.from({ length: nodes }, (_, k) => new THREE.Vector3(-0.09, -0.02 - (0.45 * k) / (nodes - 1), 0));
    const head = { centre: new THREE.Vector3(0, 0, 0), radii: [0.1, 0.1, 0.11, 0.08], face: { x: 0.05, side: 0.085, top: 0.07, bottom: -0.115 } };
    const swing = buildHairSwing([], [{ rest, ring: true, matter: { bound: 'loose', thickness: 0.005, texture: 'straight' } }], head);
    const group = new THREE.Group();
    let x = 0;
    let highest = -Infinity;
    let fastest = 0;
    const trace = [];
    for (let frame = 0; frame < 150; frame += 1) {
      const speed = frame < 30 ? 0 : frame < 40 ? (2 * (frame - 30)) / 10 : frame < 100 ? 2 : 0;
      x += speed / 60;
      group.position.set(x, 1.5, 0);
      group.updateMatrixWorld(true);
      const chain = swing.chains[0];
      const before = [chain.world[(nodes - 1) * 3], chain.world[(nodes - 1) * 3 + 1], chain.world[(nodes - 1) * 3 + 2]];
      swing.update(1 / 60, group, []);
      const tip = [chain.world[(nodes - 1) * 3], chain.world[(nodes - 1) * 3 + 1], chain.world[(nodes - 1) * 3 + 2]];
      if (frame > 30) {
        highest = Math.max(highest, tip[1] - 1.5);
        fastest = Math.max(fastest, Math.hypot(tip[0] - before[0] - speed / 60, tip[1] - before[1], tip[2] - before[2]) * 60);
      }
      if (frame % 6 === 0) trace.push(`${(tip[0] - x).toFixed(2)},${(tip[1] - 1.5).toFixed(2)},${tip[2].toFixed(2)}`);
    }
    Object.assign(HAIR_SWING, kept);
    return { path, set, nodes, highestCm: +(highest * 100).toFixed(1), fastestRelative: +fastest.toFixed(2), trace: trace.join(' ') };
  };
  const out = [];
  for (const nodes of [6, 11]) {
    for (const set of typeof SETS === 'undefined' ? [null] : SETS) out.push(await run('./src/hairswing.js', nodes, set));
    if (typeof OLD === 'string') out.push(await run(OLD, nodes));
  }
  return { out };
})()
