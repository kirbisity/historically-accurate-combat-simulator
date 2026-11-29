// Page side (not part of the game; evaluated after harness.js with CASE, FRAMES set): one fighter's hair through a duel,
// and for every frame a node stands over the crown or moves fast, which chain and node, how fast, and what its chain's
// nodes last touched (hairswing.js `touched`: 255 the head, else the collider's place in the list and one).
(async () => {
  const h = window.__hair;
  const e = CASE;
  Object.assign((await import('./src/hairswing.js')).HAIR_SWING, SET);
  await h.stage(`watch-${e.style}`, h.scene(e.style, [h.fighter(e)], [h.fighter({ ...e, name: 'other', female: !e.female, preset: undefined, style: 'buzz' })]));
  window.boxer.capture?.(true);
  const view = window.boxer.state.views[0];
  const swing = view.head.hairSwing;
  window.boxer.state.paused = false;
  const rows = [];
  let last = null;
  // (As stability.js: a frame is the head's own doing when it has dropped faster than gravity or been tipped over within the last quarter second.)
  let lastVy = null;
  let droppedAt = -Infinity;
  for (let frame = 0; frame < FRAMES; frame += 1) {
    window.boxer.playFrames(1);
    const m = view.head.group.matrixWorld.elements;
    let top = -Infinity;
    for (const { rest } of swing.entries) for (let v = 0; v < rest.length / 3; v += 8) top = Math.max(top, m[1] * rest[v * 3] + m[5] * rest[v * 3 + 1] + m[9] * rest[v * 3 + 2] + m[13]);
    const headSpeed = last ? Math.hypot(m[12] - last[0], m[13] - last[1], m[14] - last[2]) * 60 : 0;
    const vy = last ? (m[13] - last[1]) * 60 : 0;
    const ay = lastVy === null ? 0 : (vy - lastVy) * 60;
    lastVy = vy;
    if (ay < -9.81 || m[5] / Math.hypot(m[4], m[5], m[6]) <= 0.7) droppedAt = frame;
    const still = frame - droppedAt > 15;
    last = [m[12], m[13], m[14]];
    let worst = null;
    swing.chains.forEach((chain, c) => {
      if (chain.shell) return;
      for (let k = 1; k < chain.count; k += 1) {
        const speed = Math.hypot(chain.world[k * 3] - chain.previous[k * 3], chain.world[k * 3 + 1] - chain.previous[k * 3 + 1], chain.world[k * 3 + 2] - chain.previous[k * 3 + 2]) * 120;
        const over = chain.world[k * 3 + 1] - top;
        const score = Math.max(over * 100, WATCH === 'speed' ? speed : 0);
        if (!worst || score > worst.score) worst = { score, c, k, ring: chain.ring, over: +(over * 100).toFixed(1), speed: +speed.toFixed(1), touched: Array.from(chain.touched).join(','), heights: Array.from({ length: chain.count }, (_, n) => Math.round((chain.world[n * 3 + 1] - top) * 100)).join(',') };
      }
    });
    if (worst && (worst.over > 2 || (WATCH === 'speed' && worst.speed > 4))) rows.push({ frame, still, headSpeed: +headSpeed.toFixed(1), parts: (swing.colliders ?? []).filter((x) => x.a !== x.b).map((x) => x.part[0]).join(''), ...worst });
  }
  window.boxer.capture?.(false);
  return { count: rows.length, stillCount: rows.filter((r) => r.still).length, rows: rows.filter((r, i) => i % EVERY === 0).slice(0, 60) };
})()
