// Page side, evaluated by gear.mjs after tools/clipcheck: what the clip detector cannot see of a head under its headgear,
// because headtuck.js has already drawn the head in under it.
//   __gearLook.measure(view): { cut, cutMax, eye, brow, closed }
// - cut, dent, cutMax: the head's points drawn in by the tuck that can still be seen (a ray from the point to a viewer in
//   front, three-quarters, the side, above or below escapes the headgear): a face cut by its rim. `cut` counts those drawn in
//   5 mm or more (past the tuck's own 3 mm lining and headfit.js's 2 mm slight contact), `dent` those drawn in 1 mm or
//   more, `cutMax` the deepest (mm).
// - eye, brow (looking from just behind the eye's surface, so what lies inside the head is not met): the rim's height (cm) over the eyes and over the brows (photo atlas rows, as headfit.js reads them): the lowest a ray straight ahead
//   from over an eye meets the headgear, less the eyes' (the brows') height; null where nothing is met.
// - closed: the headgear stands in front of the eyes themselves (a closed helm, a visor, a mask over them).
// It undoes the head's tuck to measure it (call it last).
window.__gearLook = {
  atlas: { eyeU: 0.0668, eyeRow: 0.44, browRow: 0.4 },
  measure(view) {
    const head = view.head;
    const roots = [view.helmetWorn, ...(view.headProps ?? []).map((prop) => prop.worn)].filter(Boolean);
    const meshes = [];
    for (const root of roots) root.traverse((mesh) => { if (mesh.isMesh && mesh.visible && !mesh.userData.outline) meshes.push(mesh); });
    if (!meshes.length || !head?.shell?.rest) return { none: true };
    head.group.updateWorldMatrix(true, true);
    const mesh = head.shell.mesh; const uv = mesh.geometry.attributes.uv; const normal = mesh.geometry.attributes.normal;
    const world = mesh.matrixWorld; const turn = new THREE.Matrix3().getNormalMatrix(world);
    const tucked = Float32Array.from(head.shell.rest);
    view.headTuck?.(); view.headTuck = null;
    const free = head.shell.rest;
    const caster = new THREE.Raycaster(); caster.layers.enableAll();
    for (const m of meshes) if (m.material) { const list = Array.isArray(m.material) ? m.material : [m.material]; for (const material of list) material.side = THREE.DoubleSide; }
    const scale = new THREE.Vector3().setFromMatrixScale(head.group.matrixWorld).x;
    const r = view.fighter.body.lengths.headRadius * scale;
    const toWorld = head.group.matrixWorld;
    const blocked = (from, direction, far) => { caster.set(from, direction); caster.far = far; return caster.intersectObjects(meshes, false)[0] ?? null; };
    // The viewers: in front, at three-quarters each side, the sides, from above and below the front (head frame: x ahead, z left).
    const views = [[1, 0, 0], [0.7, 0, 0.7], [0.7, 0, -0.7], [0, 0, 1], [0, 0, -1], [0.8, 0.6, 0], [0.8, -0.6, 0]].map((v) => new THREE.Vector3(...v).transformDirection(toWorld));
    let cut = 0; let dent = 0; let cutMax = 0; const cutAt = []; const p = new THREE.Vector3(); const n = new THREE.Vector3(); const o = new THREE.Vector3();
    for (let i = 0; i < free.length / 3; i += 1) {
      const moved = Math.hypot(tucked[3 * i] - free[3 * i], tucked[3 * i + 1] - free[3 * i + 1], tucked[3 * i + 2] - free[3 * i + 2]) * scale;
      if (moved < 0.001) continue;
      p.set(tucked[3 * i], tucked[3 * i + 1], tucked[3 * i + 2]).applyMatrix4(world);
      n.fromBufferAttribute(normal, i).applyMatrix3(turn).normalize();
      const seen = views.some((v) => v.dot(n) > 0.2 && !blocked(o.copy(p).addScaledVector(v, 0.0005), v, 0.5));
      if (!seen) continue;
      dent += 1; cutMax = Math.max(cutMax, moved * 1000);
      if (moved >= 0.005) { cut += 1; const local = p.clone().applyMatrix4(new THREE.Matrix4().copy(toWorld).invert()).divideScalar(r / scale); cutAt.push([...local.toArray().map((v) => +v.toFixed(2)), +(moved * 1000).toFixed(0)]); }
    }
    // The eyes and the brows (the atlas rows headfit.js reads), in the head frame.
    const back = new THREE.Matrix4().copy(toWorld).invert().multiply(world);
    let eye = null; let eyeDistance = Infinity; let brow = null; let browDistance = Infinity;
    for (let i = 0; i < free.length / 3; i += 1) {
      const u = uv.getX(i); const row = 1 - uv.getY(i);
      const d = Math.hypot(Math.abs(u - 0.5) - this.atlas.eyeU, row - this.atlas.eyeRow);
      p.set(free[3 * i], free[3 * i + 1], free[3 * i + 2]).applyMatrix4(back);
      if (d < eyeDistance) { eyeDistance = d; eye = p.clone(); }
      const b = Math.hypot(Math.abs(u - 0.5) - this.atlas.eyeU, row - this.atlas.browRow);
      if (b < browDistance) { browDistance = b; brow = p.clone(); }
    }
    const ahead = new THREE.Vector3(1, 0, 0).transformDirection(toWorld);
    const rimOver = (z) => {
      for (let y = eye.y; y < eye.y + 1.2 * r / scale; y += 0.005 * r / scale) {
        const from = new THREE.Vector3(eye.x - 0.1 * r / scale, y, z).applyMatrix4(toWorld);
        const hit = blocked(from, ahead, 2.2 * r);
        if (hit) { (this.hits ??= []).push({ y, part: hit.object.geometry.type, name: hit.object.name, at: hit.point.clone().applyMatrix4(new THREE.Matrix4().copy(toWorld).invert()).divideScalar(r / scale).toArray().map((v) => +v.toFixed(2)) }); return y; }
      }
      return null;
    };
    this.hits = [];
    const rims = [rimOver(Math.abs(eye.z)), rimOver(-Math.abs(eye.z))].filter((y) => y !== null);
    const rim = rims.length ? Math.min(...rims) : null;
    const cm = (value) => (value === null ? null : +((value * scale) * 100).toFixed(2));
    return { cut, dent, cutMax: +cutMax.toFixed(1), cutAt: cutAt.filter((_, k) => k % Math.max(1, Math.floor(cutAt.length / 8)) === 0), eye: rim === null ? null : cm(rim - eye.y), brow: rim === null ? null : cm(rim - brow.y), closed: rim !== null && rim <= eye.y + 0.001 * r / scale, hit: this.hits, eyeAt: eye.clone().divideScalar(r / scale).toArray().map((v) => +v.toFixed(2)) };
  },
};
