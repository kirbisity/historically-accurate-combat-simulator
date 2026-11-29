// Page side (not part of the game; pasted into a probe): the hair's colliders and its chains drawn over fighter 0.
// window.__hairDebug(view) adds them to the scene and returns the group.
window.__hairDebug = (v) => {
  const sw = v.head.hairSwing;
  const g = new THREE.Group();
  const cols = { back: 0x00ff00, chest: 0xff0000, trapezius: 0x0000ff, arm: 0xffff00, trunk: 0x00ff00 };
  for (const c of sw.colliders) {
    if (!cols[c.part]) continue;
    const m = new THREE.MeshBasicMaterial({ color: cols[c.part], wireframe: true });
    const len = c.a.distanceTo(c.b);
    const cyl = new THREE.Mesh(new THREE.CylinderGeometry(c.radius, c.radius, len, 12, 1, true), m);
    cyl.position.copy(c.a).add(c.b).multiplyScalar(0.5);
    cyl.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), c.b.clone().sub(c.a).normalize());
    if (c.across) {
      // An elliptic trunk: its section's half-width across and its depth behind (the front's is drawn the same).
      const basis = new THREE.Matrix4().makeBasis(c.across.clone().normalize(), c.b.clone().sub(c.a).normalize(), c.forward.clone().normalize());
      cyl.quaternion.setFromRotationMatrix(basis);
      cyl.scale.set(c.width / c.radius, 1, 1);
    }
    g.add(cyl);
  }
  for (const ch of sw.chains.filter((c) => c.ring)) {
    const pts = [];
    for (let k = 0; k < ch.count; k += 1) pts.push(new THREE.Vector3().fromArray(ch.world, k * 3));
    const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0xffffff, depthTest: false }));
    l.renderOrder = 999;
    g.add(l);
  }
  window.boxer.scene.scene.add(g);
  return g;
};
