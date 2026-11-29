// Page side (not part of the game; evaluated after harness.js and tools/clipcheck/clipdetect.js with STYLE, FEMALE set): how
// well the hair's colliders (render.js HAIR_FIT's tables) hold the body as it is drawn. Every drawn vertex of the man's body
// and what he wears, between the waist and the jaw, against the colliders as hairswing.js reads them: how far inside the
// nearest collider's surface it lies (the collider stands that far off the skin there: hair lies that far off it), or how
// far outside (the skin stands out of every collider: hair lying on them is in the skin by that much). By the part of the
// body (the skeleton's segment nearest), the share of vertices over 4 mm outside, the worst, and the mean stand-off.
(async () => {
  const h = window.__hair;
  const P = (await import('./src/body.js')).P;
  if (typeof FIT === 'object') Object.assign((await import('./src/render.js')).HAIR_FIT, FIT);
  await h.stage(`fit-${STYLE}`, h.scene(STYLE, [h.fighter({ style: STYLE, female: FEMALE, preset: typeof PRESET === 'string' ? PRESET : undefined })], [h.fighter({ style: 'buzz', female: !FEMALE })]));
  window.boxer.state.paused = true;
  h.sinkOthers(0);
  if (typeof GUARD === 'undefined' || !GUARD) h.armsDown(0);
  h.playHair(30);
  const view = window.boxer.state.views[0];
  const fields = view.head.hairSwing.colliders.filter((c) => c.table);
  // A collider's surface at a point, as hairswing.js's probe reads it: its reach there less the point's distance from the axis.
  const cover = (c, p) => {
    const w = c.b.clone().sub(c.a);
    const span = w.lengthSq();
    const raw = p.clone().sub(c.a).dot(w) / span;
    if (c.ball) {
      const r = p.clone().sub(c.a);
      const u = c.u.clone().addScaledVector(w, -c.u.dot(w) / span).normalize();
      const side = new THREE.Vector3().crossVectors(w, u).normalize();
      const row = (Math.asin(Math.max(-1, Math.min(1, (raw * Math.sqrt(span)) / r.length()))) / Math.PI + 0.5) * (c.along - 1);
      const r0 = Math.min(c.along - 2, Math.floor(row));
      const fr = row - r0;
      const column = (Math.atan2(r.dot(side), r.dot(u)) / (2 * Math.PI) + 1) * c.around;
      const c0 = Math.floor(column) % c.around;
      const c1 = (c0 + 1) % c.around;
      const fc = column - Math.floor(column);
      const at = (rr, k) => c.table[rr * c.around + k];
      const reach = (at(r0, c0) * (1 - fc) + at(r0, c1) * fc) * (1 - fr) + (at(r0 + 1, c0) * (1 - fc) + at(r0 + 1, c1) * fc) * fr;
      return reach > 0 ? reach - r.length() : -Infinity;
    }
    let fade = 1;
    let across = Math.max(0, Math.min(1, raw));
    const open = raw < 0 ? c.open : raw > 1 ? c.openEnd ?? c.open : 0;
    if (open) {
      const past = (raw < 0 ? -raw : raw - 1) * Math.sqrt(span);
      if (past >= open) return -Infinity;
      fade = 1 - past / open;
      across = raw;
    }
    const t = Math.max(0, Math.min(1, raw));
    const d = p.clone().sub(c.a).addScaledVector(w, -across);
    const u = c.u.clone().addScaledVector(w, -c.u.dot(w) / span).normalize();
    const side = new THREE.Vector3().crossVectors(w, u).normalize();
    const row = t * (c.along - 1);
    const r0 = Math.min(c.along - 2, Math.floor(row));
    const fr = row - r0;
    // (An arm's rows about their own centres, render.js HAIR_FIT.centring.)
    if (c.centre) d.addScaledVector(u, -(c.centre[r0 * 2] * (1 - fr) + c.centre[r0 * 2 + 2] * fr)).addScaledVector(side, -(c.centre[r0 * 2 + 1] * (1 - fr) + c.centre[r0 * 2 + 3] * fr));
    const column = (Math.atan2(d.dot(side), d.dot(u)) / (2 * Math.PI) + 1) * c.around;
    const c0 = Math.floor(column) % c.around;
    const c1 = (c0 + 1) % c.around;
    const fc = column - Math.floor(column);
    const at = (r, k) => c.table[r * c.around + k];
    const reach = ((at(r0, c0) * (1 - fc) + at(r0, c1) * fc) * (1 - fr) + (at(r0 + 1, c0) * (1 - fc) + at(r0 + 1, c1) * fc) * fr) * fade;
    return reach > 0 ? reach - d.length() : -Infinity;
  };
  const x = view.fighter.x;
  const at = (name) => new THREE.Vector3(x[P[name] * 3], x[P[name] * 3 + 1], x[P[name] * 3 + 2]);
  const segments = { neck: ['neck', 'head'], shoulderL: ['neck', 'lShoulder'], shoulderR: ['neck', 'rShoulder'], trunk: ['pelvis', 'neck'], armL: ['lShoulder', 'lElbow'], armR: ['rShoulder', 'rElbow'], forearmL: ['lElbow', 'lHand'], forearmR: ['rElbow', 'rHand'] };
  const nearest = (p) => {
    let best = '';
    let least = Infinity;
    for (const [name, [m, n]] of Object.entries(segments)) {
      const a = at(m);
      const w = at(n).sub(a);
      const t = Math.max(0, Math.min(1, p.clone().sub(a).dot(w) / w.lengthSq()));
      const d = p.distanceTo(a.addScaledVector(w, t));
      if (d < least) { least = d; best = name; }
    }
    return best;
  };
  const low = at('pelvis').lerp(at('neck'), 0.2);
  const high = at('neck').lerp(at('head'), 0.6);
  const up = at('neck').sub(at('pelvis')).normalize();
  const capture = window.__clip.capture(0);
  const stats = {};
  const p = new THREE.Vector3();
  for (const source of capture.sources) {
    if (source.meshes.some((mesh) => mesh.userData.photoHair || mesh.userData.photoHairRim)) continue;
    let inHead = false;
    for (const mesh of source.meshes) for (let node = mesh; node; node = node.parent) if (node === view.head.group) inHead = true;
    if (inHead) continue;
    for (let i = 0; i < source.attr.count; i += 1) {
      if (!source.written[i]) continue;
      p.set(source.pos[i * 3], source.pos[i * 3 + 1], source.pos[i * 3 + 2]);
      if (p.clone().sub(low).dot(up) < 0 || p.clone().sub(high).dot(up) > 0) continue;
      let most = -Infinity;
      for (const c of fields) most = Math.max(most, cover(c, p));
      const part = nearest(p);
      const s = (stats[part] ??= { count: 0, out4: 0, worstOut: 0, standOff: 0, covered: 0, over10: 0 });
      s.count += 1;
      if (most < -0.004) s.out4 += 1;
      if (-most > s.worstOut) s.worstOut = -most;
      if (most >= 0) { s.standOff += most; s.covered += 1; if (most > 0.01) s.over10 += 1; }
    }
  }
  const out = {};
  for (const [part, s] of Object.entries(stats)) out[part] = `n ${s.count}, skin over 4 mm outside ${s.out4} (worst ${(Math.min(s.worstOut, 9) * 1000).toFixed(0)} mm), stand-off mean ${((s.standOff / Math.max(1, s.covered)) * 1000).toFixed(1)} mm, over 10 mm ${s.over10}`;
  // (In short, for the parts hair lies on: the neck, the shoulders, the trunk.)
  const core = ['neck', 'shoulderL', 'shoulderR', 'trunk'].map((part) => stats[part]).filter(Boolean);
  out.core = `outside ${core.reduce((t, s) => t + s.out4, 0)} worst ${(Math.max(...core.map((s) => Math.min(9, s.worstOut))) * 1000).toFixed(0)} mm, stand-off mean ${((core.reduce((t, s) => t + s.standOff, 0) / core.reduce((t, s) => t + s.covered, 0)) * 1000).toFixed(1)} mm, over 10 mm ${core.reduce((t, s) => t + s.over10, 0)} of ${core.reduce((t, s) => t + s.count, 0)}`;
  return { out };
})()
