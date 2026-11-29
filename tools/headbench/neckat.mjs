// Where the body's neck stands against a face's head in the game: the body's skin points near the head's lower rows, in
// the head mesh's own space (millimetres on the drawn head), by azimuth (0 in front) and height: the head's own ring at
// its jaw line and at its skirt's landing, and the neck's points nearest each in height, radius by radius.
//   node tools/headbench/neckat.mjs faceId
import { openPage } from './cdp.mjs';
const [faceId] = process.argv.slice(2);
const page = await openPage();
if (!(await page.game())) { console.log('the game did not come up'); await page.close(); process.exit(1); }
const result = await page.evaluate(`(async () => {
  boxer.skipIntro?.(); boxer.closeMenus?.();
  const base = boxer.presets.contender.look ?? {}; const faceId = ${JSON.stringify(faceId)}; const sex = /-w[1-4]$/.test(faceId) ? 'female' : 'male';
  boxer.fight([{ preset: 'contender', name: 'Neck', sex, look: { ...base, hairStyle: 'cleanShort', facialHair: 'none', faceRegion: faceId.replace(/-[mw][1-4]$/, ''), faceId } }], [{ preset: 'contender' }], { place: 'meadow', seed: 3 });
  boxer.finishBuilding?.(); boxer.finishSkins?.(); await new Promise((resolve) => setTimeout(resolve, 4500)); boxer.state.paused = true;
  const v = boxer.state.views[0]; const mesh = v.head.shell.mesh; mesh.updateWorldMatrix(true, false); v.skinMesh.updateWorldMatrix(true, false);
  const inverse = new THREE.Matrix4().copy(mesh.matrixWorld).invert();
  const hp = mesh.geometry.attributes.position; const uv = mesh.geometry.attributes.uv;
  const rowsOf = new Map();
  for (let i = 0; i < hp.count; i += 1) { const key = (1 - uv.getY(i)).toFixed(3); if (!rowsOf.has(key)) rowsOf.set(key, []); rowsOf.get(key).push([hp.getX(i), hp.getY(i), hp.getZ(i)]); }
  const keys = [...rowsOf.keys()].sort(); const rings = keys.slice(-6).map((key) => ({ row: key, points: rowsOf.get(key) }));
  const body = v.skinMesh; const bp = body.geometry.attributes.position; const neck = []; const t = new THREE.Vector3();
  const scale = new THREE.Vector3().setFromMatrixScale(mesh.matrixWorld);
  for (let i = 0; i < bp.count; i += 1) { t.fromBufferAttribute(bp, i); if (body.isSkinnedMesh) body.boneTransform(i, t); t.applyMatrix4(body.matrixWorld).applyMatrix4(inverse); if (Math.abs(t.y) < 0.4 * 1 && Math.hypot(t.x, t.z) < 0.25) neck.push([t.x, t.y, t.z]); }
  return JSON.stringify({ rings, neck, scale: scale.toArray(), skinned: body.isSkinnedMesh, bodyCount: bp.count });
})()`);
const { rings, neck, scale, skinned, bodyCount } = JSON.parse(result);
const mm = scale[0] * 1000; console.log('head mesh scale', scale.map((s) => s.toFixed(4)).join(' '), 'skinned', skinned, 'body points', bodyCount, 'near', neck.length);
const polar = (p) => ({ a: Math.atan2(Math.abs(p[2]), p[0]) * 180 / Math.PI, y: p[1] * mm, r: Math.hypot(p[0], p[2]) * mm });
const bins = [0, 30, 60, 90, 120, 150, 180];
for (const ring of rings) {
  const line = bins.map((deg) => { const near = ring.points.map(polar).filter((p) => Math.abs(p.a - deg) < 8); if (!near.length) return '      -     '; const y = near.reduce((s, p) => s + p.y, 0) / near.length; const r = near.reduce((s, p) => s + p.r, 0) / near.length;
    const by = neck.map(polar).filter((p) => Math.abs(p.a - deg) < 12 && Math.abs(p.y - y) < 4); const nr = by.length ? (by.reduce((s, p) => s + p.r, 0) / by.length) : NaN;
    return `${y.toFixed(0).padStart(5)}/${r.toFixed(0).padStart(3)}/${Number.isNaN(nr) ? '  -' : (nr - r).toFixed(1).padStart(5)}`; });
  console.log('row', ring.row, line.join(' '), ' (y / r / neck r - head r, mm)');
}
await page.close();
