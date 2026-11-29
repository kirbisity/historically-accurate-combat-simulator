// Page side (tools/headbench/run.mjs SCRIPT, NAPE_FACES=...): each face's own head measured as drawn in the game (the soft
// skull's points in the head's own frame, head radii): its crown; its eyes' height (the atlas's eye point, photoface.js
// PHOTO_ATLAS); its brow (the forehead's foremost point on the face's middle between the eyes and the hairline); the
// breadth over the ears' tops; its length front to back at the brow; and with -v the outline by height. The heads the bench
// puts headgear on are the extremes of these (gear.mjs). Measured from the points themselves, so it runs on any build.
(async () => {
  boxer.skipIntro?.(); boxer.closeMenus?.();
  const faces = window.HEAD_FACES ?? window.NAPE_FACES ?? ['british-m2'];
  const atlas = { eyeU: 0.0668, eyeRow: 0.44, hairlineRow: 0.22 };
  const out = {};
  for (const face of faces) {
    boxer.fight([{ preset: 'contender', sex: /-w[1-4]$/.test(face) ? 'female' : 'male', look: { faceRegion: face.replace(/-[mw][1-4]$/, ''), faceId: face } }], [{ preset: 'contender' }], { place: 'meadow', seed: 3 });
    boxer.finishBuilding?.();
    const view = boxer.state.views[0]; const head = view.head; const r = view.fighter.body.lengths.headRadius;
    const mesh = head.shell.mesh; const uv = mesh.geometry.attributes.uv;
    head.group.updateWorldMatrix(true, true);
    const toHead = new THREE.Matrix4().copy(head.group.matrixWorld).invert().multiply(mesh.matrixWorld);
    const p = new THREE.Vector3(); const rest = head.shell.rest; const q = [];
    for (let i = 0; i < rest.length / 3; i += 1) { p.set(rest[3 * i], rest[3 * i + 1], rest[3 * i + 2]).applyMatrix4(toHead).divideScalar(r); q.push([p.x, p.y, p.z, uv.getX(i), 1 - uv.getY(i)]); }
    const crown = Math.max(...q.map((v) => v[1]));
    const breadth = Math.max(...q.filter((v) => v[1] > 0.15).map((v) => Math.abs(v[2])));
    let eye = null; let eyeDistance = Infinity;
    for (const v of q) { const d = Math.hypot(Math.abs(v[3] - 0.5) - atlas.eyeU, v[4] - atlas.eyeRow); if (d < eyeDistance) { eyeDistance = d; eye = v; } }
    let brow = null;
    for (const v of q) if (Math.abs(v[3] - 0.5) < 0.004 && v[4] > atlas.hairlineRow && v[4] < atlas.eyeRow && v[1] > eye[1] && (!brow || v[0] > brow[0])) brow = v;
    const back = Math.min(...q.filter((v) => v[1] > -0.2).map((v) => v[0]));
    const bands = {};
    for (let y = -0.2; y <= 1.01; y += 0.1) { const s = q.filter((v) => Math.abs(v[1] - y) < 0.05); bands[y.toFixed(1)] = s.length ? [+Math.max(...s.map((v) => v[0])).toFixed(3), +Math.min(...s.map((v) => v[0])).toFixed(3), +Math.max(...s.map((v) => Math.abs(v[2]))).toFixed(3)] : null; }
    const round = (value) => +value.toFixed(3);
    out[face] = { rcm: round(r * 100), crown: round(crown), breadth: round(breadth), eyeY: round(eye[1]), eyeZ: round(Math.abs(eye[2])), browX: round(brow[0]), browY: round(brow[1]), browOverEye: round(brow[1] - eye[1]), length: round(brow[0] - back), back: round(back), bands };
  }
  return JSON.stringify(out);
})()
