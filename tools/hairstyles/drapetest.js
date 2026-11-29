// Page side (not part of the game; evaluated by cdp.mjs): loose chains laid over still capsules from a still bare group
// (a bar across under them, a bar sloping down, two bars meeting in a crease), stepped five seconds: how fast the
// fastest node still moves in each second (cm/s, from where the nodes are frame to frame), and where the end comes to
// lie. Hair laid on something still should come to rest and stay.
(async () => {
  const { buildHairSwing, HAIR_SWING } = await import('./src/hairswing.js');
  const kept = JSON.parse(JSON.stringify(HAIR_SWING));
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const scenes = {
    bar: [{ a: V(0, 1.4, -0.3), b: V(0, 1.4, 0.3), radius: 0.05, part: 'trunk' }],
    slope: [{ a: V(0, 1.44, -0.3), b: V(0, 1.3, 0.3), radius: 0.05, part: 'trunk' }],
    crease: [{ a: V(0, 1.4, -0.3), b: V(0, 1.4, 0.3), radius: 0.05, part: 'arm' }, { a: V(0.09, 1.43, -0.3), b: V(0.09, 1.43, 0.3), radius: 0.05, part: 'trunk' }],
  };
  const out = [];
  for (const set of typeof SETS === 'undefined' ? [null] : SETS) {
    Object.assign(HAIR_SWING, JSON.parse(JSON.stringify(kept)), set ?? {});
    for (const [name, colliders] of Object.entries(scenes)) {
      const nodes = 11;
      // Three chains side by side, cut straight forward from the root, so they fall across the bars.
      const specs = [-0.04, 0, 0.04].map((z, sector) => ({ rest: Array.from({ length: nodes }, (_, k) => V(-0.09 + (0.45 * k) / (nodes - 1), 0.02, z)), ring: true, sector, sectors: 14, matter: { bound: 'loose', thickness: 0.005, texture: 'straight' } }));
      const head = { centre: V(-0.3, 0, 0), radii: [0.1, 0.1, 0.11, 0.08], face: { x: 5, side: 0.085, top: 0.07, bottom: -0.115 } };
      const swing = buildHairSwing([], specs, head);
      const group = new THREE.Group();
      group.position.set(0, 1.5, 0);
      group.updateMatrixWorld(true);
      const perSecond = [];
      let fastest = 0;
      for (let frame = 0; frame < 300; frame += 1) {
        const before = swing.chains.map((chain) => Float32Array.from(chain.world));
        swing.update(1 / 60, group, [{ a: V(0, 9, 0), b: null, radius: 0.1 }, ...colliders].map((c) => (c.b ? c : { ...c, b: c.a })));
        swing.chains.forEach((chain, c) => {
          for (let i = 3; i < chain.world.length; i += 3) fastest = Math.max(fastest, Math.hypot(chain.world[i] - before[c][i], chain.world[i + 1] - before[c][i + 1], chain.world[i + 2] - before[c][i + 2]) * 6000);
        });
        if (frame % 60 === 59) {
          perSecond.push(+fastest.toFixed(1));
          fastest = 0;
        }
      }
      const chain = swing.chains[1];
      out.push({ set, name, perSecond: perSecond.join(' '), tip: [0, 1, 2].map((axis) => (chain.world[(nodes - 1) * 3 + axis] - (axis === 1 ? 1.5 : 0)).toFixed(2)).join(','), touched: Array.from(chain.touched).join('') });
    }
  }
  Object.assign(HAIR_SWING, kept);
  return { out };
})()
