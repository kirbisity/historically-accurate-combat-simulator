// Hair in the body, evaluated in the game page after clipdetect.js (window.__hairClip): every drawn vertex of a man's hair (as
// the card draws it, read back by __clip.capture) against the surfaces of his body and what he wears (not his head: the hair
// lies on it by its own ellipsoid). For each hair vertex the nearest body triangle within REACH, and which side of it the
// vertex lies on: the triangle's outward face is the one turned away from his skeleton (the spine, the neck, the shoulder
// line, the upper arms), so a doubly-wound piece of armour still has an outside. A vertex more than VISIBLE behind it is in
// the body (a strand seen to go into a shoulder); between TOL and VISIBLE, touching. And the face: the hair's vertices in
// the band of the eyes in front of the face, for a style not cut to cover them.
window.__hairClip = (() => {
  const REACH = 0.08;
  const TOL = 0.001;
  const VISIBLE = 0.004;
  // A vertex is behind a surface only where its nearest point of it lies along the surface's own normal (its depth behind
  // the face no less than this share of its distance from it): beyond an open rim (a stand collar's top, a coat's hem) it
  // is beside the surface, not in it. (0.7: under a crease of a right angle the nearest point is the crease's edge, 45 degrees off either face. Hair standing 4 to 6 cm clear above a line infantryman's collar was counted in his
  // coat, 40 to 80 vertices, by the side of the rim's face it was on.) `window.__hairClipRim = true`: the count without.
  const BEHIND = 0.7;
  const CELL = 0.03;
  let P = null;
  let BONE = null;

  const inside = (object, root) => {
    for (let node = object; node; node = node.parent) if (node === root) return true;
    return false;
  };

  function closestOnTriangle(p, a, b, c, out) {
    // (Ericson, Real-Time Collision Detection 5.1.5.)
    const ab = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const ac = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const ap = [p[0] - a[0], p[1] - a[1], p[2] - a[2]];
    const dot = (u, v) => u[0] * v[0] + u[1] * v[1] + u[2] * v[2];
    const set = (q) => { out[0] = q[0]; out[1] = q[1]; out[2] = q[2]; return out; };
    const d1 = dot(ab, ap);
    const d2 = dot(ac, ap);
    if (d1 <= 0 && d2 <= 0) return set(a);
    const bp = [p[0] - b[0], p[1] - b[1], p[2] - b[2]];
    const d3 = dot(ab, bp);
    const d4 = dot(ac, bp);
    if (d3 >= 0 && d4 <= d3) return set(b);
    const vc = d1 * d4 - d3 * d2;
    if (vc <= 0 && d1 >= 0 && d3 <= 0) {
      const v = d1 / (d1 - d3);
      return set([a[0] + ab[0] * v, a[1] + ab[1] * v, a[2] + ab[2] * v]);
    }
    const cp = [p[0] - c[0], p[1] - c[1], p[2] - c[2]];
    const d5 = dot(ab, cp);
    const d6 = dot(ac, cp);
    if (d6 >= 0 && d5 <= d6) return set(c);
    const vb = d5 * d2 - d1 * d6;
    if (vb <= 0 && d2 >= 0 && d6 <= 0) {
      const w = d2 / (d2 - d6);
      return set([a[0] + ac[0] * w, a[1] + ac[1] * w, a[2] + ac[2] * w]);
    }
    const va = d3 * d6 - d5 * d4;
    if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) {
      const w = (d4 - d3) / (d4 - d3 + (d5 - d6));
      return set([b[0] + (c[0] - b[0]) * w, b[1] + (c[1] - b[1]) * w, b[2] + (c[2] - b[2]) * w]);
    }
    const denom = 1 / (va + vb + vc);
    const v = vb * denom;
    const w = vc * denom;
    return set([a[0] + ab[0] * v + ac[0] * w, a[1] + ab[1] * v + ac[1] * w, a[2] + ab[2] * v + ac[2] * w]);
  }

  // The nearest point of his skeleton's upper segments to `p` (for which way is out). The forearms are among them: a glove
  // or a forearm held up in the guard has its own inside, about its own bone. Without them (`trunkOnly`, the count as it
  // was before 2026-11-29) hair hanging between a raised glove and the neck, within REACH of the glove's near face, was
  // on the skeleton's side of that face and so counted as inside the glove, up to REACH deep.
  const TRUNK = [['pelvis', 'neck'], ['neck', 'head'], ['lShoulder', 'rShoulder'], ['lShoulder', 'lElbow'], ['rShoulder', 'rElbow'], ['neck', 'lShoulder'], ['neck', 'rShoulder']];
  const FOREARMS = [['lElbow', 'lHand'], ['rElbow', 'rHand']];
  function skeletonNearest(x, p, trunkOnly = false) {
    const at = (name) => [x[P[name] * 3], x[P[name] * 3 + 1], x[P[name] * 3 + 2]];
    const segments = trunkOnly ? TRUNK : [...TRUNK, ...FOREARMS];
    let best = null;
    let bestD = Infinity;
    let bestName = '';
    for (const [m, n] of segments) {
      const a = at(m);
      const b = at(n);
      const w = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
      const span = w[0] ** 2 + w[1] ** 2 + w[2] ** 2;
      const t = span > 1e-12 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * w[0] + (p[1] - a[1]) * w[1] + (p[2] - a[2]) * w[2]) / span)) : 0;
      const q = [a[0] + w[0] * t, a[1] + w[1] * t, a[2] + w[2] * t];
      const d = (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2;
      if (d < bestD) { bestD = d; best = q; bestName = `${m}-${n}`; }
    }
    best.segment = bestName;
    return best;
  }

  async function measure(viewIndex = 0) {
    P ??= (await import('./src/body.js')).P;
    const capture = window.__clip.capture(viewIndex);
    const view = capture.view;
    const headGroup = view.head?.group;
    const x = view.fighter.x;
    const headAt = [x[P.head * 3], x[P.head * 3 + 1], x[P.head * 3 + 2]];
    const hair = [];
    const places = new Set();
    const tris = [];
    // What is worn on the forearms and hands (gloves, gauntlets): hair found in these beside the head is hair held under a
    // glove pressed to the head (hairswing.js keeps it there on purpose), counted apart as `pressed`, not as inside.
    BONE ??= (await import('./src/rig.js')).BONE;
    const handWorn = new Set();
    for (const { object, bone } of view.attachments ?? []) if (bone === BONE.lForearm || bone === BONE.rForearm) object.traverse((child) => handWorn.add(child));
    const headRadius = view.fighter.body.lengths.headRadius;
    for (const source of capture.sources) {
      const isHair = source.meshes.some((mesh) => mesh.userData.photoHair || mesh.userData.photoHairRim);
      // (The locks laid over the mass, hairlocks.js, follow it: the mass is the measure, like for like with hair that has
      // none. window.__hairClipWhich = 'cards' measures them alone, 'all' both.)
      const cards = source.meshes.some((mesh) => mesh.userData.hairLocks);
      const which = window.__hairClipWhich ?? 'mass';
      if (isHair && which !== 'all' && cards !== (which === 'cards')) continue;
      if (isHair) {
        // (A place drawn twice, the two sheets of a column between two chains or a seam, is one place of hair: `again`
        // marks every vertex after the first there, so builds that draw a column once and twice compare like for like.)
        for (let i = 0; i < source.attr.count; i += 1) if (source.written[i]) {
          const q = [source.pos[i * 3], source.pos[i * 3 + 1], source.pos[i * 3 + 2]];
          const at = q.map((value) => Math.round(value * 1e4)).join('|');
          q.again = places.has(at);
          places.add(at);
          hair.push(q);
        }
        continue;
      }
      if (source.meshes.some((mesh) => inside(mesh, headGroup))) continue;
      for (const mesh of source.meshes) {
        const index = mesh.geometry.index;
        const count = index ? index.count : source.attr.count;
        for (let corner = 0; corner + 2 < count; corner += 3) {
          const ids = [0, 1, 2].map((k) => (index ? index.getX(corner + k) : corner + k));
          if (!ids.every((id) => source.written[id])) continue;
          const pts = ids.map((id) => [source.pos[id * 3], source.pos[id * 3 + 1], source.pos[id * 3 + 2]]);
          // Only what is near the head (to the waist): where hair can reach.
          if (pts.every((q) => (q[0] - headAt[0]) ** 2 + (q[1] - headAt[1]) ** 2 + (q[2] - headAt[2]) ** 2 > 0.8 * 0.8)) continue;
          pts.hand = handWorn.has(mesh);
          pts.owner = mesh.isSkinnedMesh && mesh === view.skinMesh ? 'skin' : mesh.name || mesh.material?.type || 'worn';
          tris.push(pts);
        }
      }
    }
    const cells = new Map();
    const key = (a, b, c) => `${a}|${b}|${c}`;
    tris.forEach((t, n) => {
      const lo = [0, 1, 2].map((k) => Math.floor(Math.min(t[0][k], t[1][k], t[2][k]) / CELL));
      const hi = [0, 1, 2].map((k) => Math.floor(Math.max(t[0][k], t[1][k], t[2][k]) / CELL));
      for (let a = lo[0]; a <= hi[0]; a += 1) for (let b = lo[1]; b <= hi[1]; b += 1) for (let c = lo[2]; c <= hi[2]; c += 1) {
        const k = key(a, b, c);
        (cells.get(k) ?? cells.set(k, []).get(k)).push(n);
      }
    });
    const closest = [0, 0, 0];
    let touching = 0;
    let pressed = 0;
    let beside = 0;
    let visible = 0;
    let visiblePlaces = 0;
    let visibleHand = 0;
    let visibleTrunkOnly = 0;
    let deepest = 0;
    const deep = [];
    const onlyTrunk = [];
    const regions = {};
    for (const p of hair) {
      const c0 = p.map((value) => Math.floor(value / CELL));
      let bestD = REACH * REACH;
      let best = null;
      let bestTri = -1;
      const seen = new Set();
      for (let a = -1; a <= 1; a += 1) for (let b = -1; b <= 1; b += 1) for (let c = -1; c <= 1; c += 1) {
        for (const n of cells.get(key(c0[0] + a, c0[1] + b, c0[2] + c)) ?? []) {
          if (seen.has(n)) continue;
          seen.add(n);
          const q = closestOnTriangle(p, ...tris[n], closest);
          const d = (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2;
          if (d < bestD) { bestD = d; best = [q[0], q[1], q[2]]; bestTri = n; }
        }
      }
      if (!best) continue;
      const [a, b, c] = tris[bestTri];
      const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
      const v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
      let normal = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      const length = Math.hypot(...normal) || 1;
      normal = normal.map((value) => value / length);
      const bone = skeletonNearest(x, best);
      const out = [best[0] - bone[0], best[1] - bone[1], best[2] - bone[2]];
      const facing = normal[0] * out[0] + normal[1] * out[1] + normal[2] * out[2] < 0 ? -1 : 1;
      const raw = (p[0] - best[0]) * normal[0] + (p[1] - best[1]) * normal[1] + (p[2] - best[2]) * normal[2];
      const side = raw * facing;
      const nearHead = tris[bestTri].hand && Math.hypot(p[0] - headAt[0], p[1] - headAt[1], p[2] - headAt[2]) < 1.6 * headRadius;
      // (The count as it was, the forearms' own inside unknown, kept beside the new one to compare old tables with.)
      const trunk = skeletonNearest(x, best, true);
      const trunkFacing = normal[0] * (best[0] - trunk[0]) + normal[1] * (best[1] - trunk[1]) + normal[2] * (best[2] - trunk[2]) < 0 ? -1 : 1;
      if (-raw * trunkFacing > VISIBLE && !nearHead) {
        visibleTrunkOnly += 1;
        if (side >= -VISIBLE && onlyTrunk.length < 400) onlyTrunk.push([...p, -raw * trunkFacing]);
      }
      if (side >= -TOL) continue;
      const depth = -side;
      if (!window.__hairClipRim && depth < BEHIND * Math.sqrt(bestD)) { beside += 1; continue; }
      if (nearHead) {
        pressed += 1;
        continue;
      }
      if (depth > VISIBLE) {
        visible += 1;
        if (!p.again) visiblePlaces += 1;
        if (tris[bestTri].hand) visibleHand += 1;
        const where = `${bone.segment}:${tris[bestTri].owner}`;
        regions[where] = (regions[where] ?? 0) + 1;
        if (deep.length < 400) deep.push([...p, depth]);
      } else touching += 1;
      deepest = Math.max(deepest, depth);
    }
    // The face: hair vertices in front of the eyes (head local: forward of the cheeks, within the eyes' band and breadth).
    let overEyes = 0;
    if (headGroup) {
      headGroup.updateMatrixWorld(true);
      const inverse = headGroup.matrixWorld.clone().invert();
      const r = view.fighter.body.lengths.headRadius;
      const scale = new THREE.Vector3().setFromMatrixScale(headGroup.matrixWorld).x || 1;
      const local = new THREE.Vector3();
      for (const p of hair) {
        local.set(p[0], p[1], p[2]).applyMatrix4(inverse).multiplyScalar(scale);
        if (local.x > 0.55 * r && Math.abs(local.z) < 0.5 * r && local.y < 0.12 * r && local.y > -0.25 * r) overEyes += 1;
      }
    }
    return { hair: hair.length, hairPlaces: places.size, triangles: tris.length, touching, pressed, beside, visible, visiblePlaces, visibleHand, visibleTrunkOnly, deepest: Number((deepest * 1000).toFixed(1)), overEyes, deep, onlyTrunk, regions };
  }

  return { measure };
})();
