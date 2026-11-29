// Page side (not part of the game; pasted into a probe): the hair's colliders and its chains drawn over fighter 0.
// window.__hairDebug(view) adds them to the scene and returns the group. Each collider is drawn as the surface its table
// holds (render.js HAIR_FIT: rows along its axis, or from below to above its point, columns round from `u`), a plain capsule as a tube;
// `only`: the parts to draw (['arm', 'forearm']).
window.__hairDebug = (v, only = null) => {
  const sw = v.head.hairSwing;
  const g = new THREE.Group();
  const cols = { neck: 0xff00ff, thorax: 0x0000ff, shoulder: 0x00ffff, trunk: 0x00ff00, arm: 0xffff00, forearm: 0xff8800 };
  for (const c of sw.colliders) {
    if (!cols[c.part] || c.a === c.b || (only && !only.includes(c.part))) continue;
    const w = c.b.clone().sub(c.a);
    const u = (c.u ?? new THREE.Vector3(1, 0, 0)).clone().addScaledVector(w, -(c.u ?? new THREE.Vector3(1, 0, 0)).dot(w) / w.lengthSq()).normalize();
    const side = new THREE.Vector3().crossVectors(w, u).normalize();
    const rows = c.along ?? 2;
    const around = c.around ?? 12;
    const fine = 4;
    const points = [];
    const at = (row, column) => {
      const t = row / ((rows - 1) * fine);
      const r0 = Math.min(rows - 2, Math.floor(t * (rows - 1)));
      const fr = t * (rows - 1) - r0;
      const col = column / fine;
      const c0 = Math.floor(col) % around;
      const c1 = (c0 + 1) % around;
      const fc = col - Math.floor(col);
      const read = (r, k) => (c.table ? c.table[r * (c.around ?? 1) + (c.around > 1 ? k : 0)] : c.radius);
      const radius = (read(r0, c0) * (1 - fc) + read(r0, c1) * fc) * (1 - fr) + (read(r0 + 1, c0) * (1 - fc) + read(r0 + 1, c1) * fc) * fr;
      const angle = (col / around) * Math.PI * 2;
      if (c.ball) {
        // (About a point: rows from below to above it.)
        const lat = (t - 0.5) * Math.PI;
        return c.a.clone().addScaledVector(w.clone().normalize(), Math.sin(lat) * radius).addScaledVector(u, Math.cos(lat) * Math.cos(angle) * radius).addScaledVector(side, Math.cos(lat) * Math.sin(angle) * radius);
      }
      // (An arm's rows about their own centres, render.js HAIR_FIT.centring.)
      const cu = c.centre ? c.centre[r0 * 2] * (1 - fr) + c.centre[r0 * 2 + 2] * fr : 0;
      const cv = c.centre ? c.centre[r0 * 2 + 1] * (1 - fr) + c.centre[r0 * 2 + 3] * fr : 0;
      return c.a.clone().addScaledVector(w, t).addScaledVector(u, cu + Math.cos(angle) * radius).addScaledVector(side, cv + Math.sin(angle) * radius);
    };
    for (let row = 0; row <= (rows - 1) * fine; row += 1) {
      for (let column = 0; column < around * fine; column += 1) {
        points.push(at(row, column), at(row, column + 1));
        if (row < (rows - 1) * fine) points.push(at(row, column), at(row + 1, column));
      }
    }
    g.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(points), new THREE.LineBasicMaterial({ color: cols[c.part] })));
  }
  for (const ch of sw.chains.filter((c) => !c.shell)) {
    const pts = [];
    for (let k = 0; k < ch.count; k += 1) pts.push(new THREE.Vector3().fromArray(ch.world, k * 3));
    const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: ch.ring ? 0xffffff : 0x00ffff, depthTest: false }));
    l.renderOrder = 999;
    g.add(l);
  }
  window.boxer.scene.scene.add(g);
  return g;
};
