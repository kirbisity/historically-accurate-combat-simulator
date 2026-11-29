// How far the wind moves a style's hanging chains (not part of the game; evaluated by cdp.mjs): the chains' tips after two
// seconds still, then after two seconds in a steady wind along +z, and the tips' spread over the next second in a gusting one.
(async () => {
  const { AIR_NOW } = await import('./src/clothwind.js');
  const out = {};
  for (const [style, female] of STYLES) {
    await window.__hair.stage(`wp-${style}`, { ...window.__hair.scene(style, [window.__hair.fighter({ style, female })], [window.__hair.fighter({ style: 'buzz', female: !female })]), place: 'field' });
    window.__hair.sinkOthers(0);
    window.__hair.armsDown(0);
    const view = boxer.state.views[0];
    const swing = view.head.hairSwing;
    if (!swing) { out[style] = 'no chains'; continue; }
    const step = (n, wind) => {
      for (let k = 0; k < n; k += 1) {
        boxer.playFrames(1);
        const speed = typeof wind === 'function' ? wind(k) : wind;
        Object.assign(AIR_NOW, { x: 0, z: speed, speed });
        swing.update(1 / 60, view.head.group, swing.colliders ?? []);
      }
    };
    const tips = () => swing.chains.map((c) => [c.world[(c.count - 1) * 3], c.world[(c.count - 1) * 3 + 1], c.world[(c.count - 1) * 3 + 2]]);
    step(120, 0);
    const still = tips();
    step(120, 5);
    const windy = tips();
    const zs = [];
    step(60, (k) => { const s = 5 * (1 + 0.45 * Math.sin(k / 60 * Math.PI * 2 * 1.2)); zs.push(tips().reduce((t, p) => t + p[2], 0) / swing.chains.length); return s; });
    const mean = (list, i) => list.reduce((t, p) => t + p[i], 0) / list.length;
    out[style] = {
      chains: swing.chains.length,
      stiffness: +swing.chains[0].stiffness.toFixed(3), drag: +swing.chains[0].drag.toFixed(3),
      tipMovedDownwindCm: +((mean(windy, 2) - mean(still, 2)) * 100).toFixed(1), tipRoseCm: +((mean(windy, 1) - mean(still, 1)) * 100).toFixed(1),
      gustSwayCm: +((Math.max(...zs) - Math.min(...zs)) * 100).toFixed(1),
    };
  }
  return out;
})()
