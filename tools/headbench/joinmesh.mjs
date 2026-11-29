// Head against neck as meshes, at rest, in Node (no browser): a face's own head (its set's mix and its residual) on a
// body of the progression (tools/bodysheet-cast.js: `average` unless BODY names another key), by horizontal rays from the
// head's upright axis every 15 degrees round and every millimetre and a half down. Per azimuth: the height where the
// neck's skin becomes the outer surface (the join), how far the two surfaces' normals stand apart there (degrees) and
// the most the head stands out of the neck below it (mm). (Straight in front the rays pass under the chin's floor and
// see no join: 0.)
// The last line is the worst of each over the faces. `set` first: the set's mix alone (a crowd's head); COARSE=1: the
// crowd's coarser lattice.
//   node tools/headbench/joinmesh.mjs [set] faceId ...
import { buildBody, PRESETS } from '../../src/body.js';
import { BONE, bindPoints, boneFrames } from '../../src/rig.js';
import { buildSkinMesh } from '../../src/bodystyles.js';
import { BASE_BODY, HEAD_SKULL } from '../../src/basebody.js';
import { buildLatticeHead } from '../../src/headlattice.js';
import { HEAD_GRID_DATA } from '../../src/headgrid-data.js';
import { HEAD_ATLAS } from '../headrings.mjs';
import { faceMorphWeights } from '../../src/facemorph.js';
import { baseWeightsFor } from '../../src/facebases.js';
import { faceHeadResidual } from '../../src/faceheads.js';
import { progression } from '../bodysheet-cast.js';

const args = process.argv.slice(2); const setOnly = args[0] === 'set'; const faces = setOnly ? args.slice(1) : args;
const quiet = Boolean(process.env.QUIET);
const { size, seat, lift, smaller } = BASE_BODY.head;
const sub = (a, b) => a.map((value, axis) => value - b[axis]);
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
/** The farthest a ray meets a mesh's triangles: { along, normal (its corners' own, mixed) } or null. */
const farthest = (o, d, points, normals, indices) => {
  let best = null;
  for (let k = 0; k < indices.length; k += 3) {
    const [ia, ib, ic] = [indices[k], indices[k + 1], indices[k + 2]];
    const [a, b, c] = [points[ia], points[ib], points[ic]];
    const [e1, e2] = [sub(b, a), sub(c, a)];
    const p = cross(d, e2); const det = dot(e1, p);
    if (Math.abs(det) < 1e-12) continue;
    const s = sub(o, a); const u = dot(s, p) / det; const q = cross(s, e1); const v = dot(d, q) / det; const along = dot(e2, q) / det;
    if (u >= 0 && v >= 0 && u + v <= 1 && along > 0 && along < 2 && (!best || along > best.along)) best = { along, normal: [0, 1, 2].map((axis) => normals[ia][axis] * (1 - u - v) + normals[ib][axis] * u + normals[ic][axis] * v) };
  }
  return best;
};
const bodies = {};
const bodyOf = (sex) => {
  if (bodies[sex]) return bodies[sex];
  // (BODY=preset:<name>: that fighter preset's own body, as the game builds it for the bench's contender.)
  const preset = /^preset:(.*)$/.exec(process.env.BODY ?? '')?.[1];
  const row = preset ? { inputs: { ...PRESETS[preset], sex } } : progression(sex).find(({ key }) => key === (process.env.BODY ?? 'average'));
  const body = buildBody(row.inputs); const r = body.lengths.headRadius; const unit = r * size * (1 - smaller);
  const mesh = buildSkinMesh(body, 'base'); const frame = boneFrames(bindPoints(body), body)[BONE.head];
  const origin = frame.origin.map((value, axis) => value - frame.y[axis] * (seat - lift) * r);
  const local = (p) => { const d = sub(p, origin); return [dot(d, frame.x) / unit, dot(d, frame.y) / unit, dot(d, frame.z) / unit]; };
  const turned = (n) => [dot(n, frame.x), dot(n, frame.y), dot(n, frame.z)];
  const count = mesh.positions.length / 3;
  const skin = Array.from({ length: count }, (_, i) => local(Array.from(mesh.positions.slice(i * 3, i * 3 + 3))));
  const normals = Array.from({ length: count }, (_, i) => turned(Array.from(mesh.normals.slice(i * 3, i * 3 + 3))));
  const near = [];
  for (let k = 0; k < mesh.indices.length; k += 3) { const corners = [mesh.indices[k], mesh.indices[k + 1], mesh.indices[k + 2]]; if (corners.every((i) => mesh.regions[i] === 'skin') && Math.hypot(...skin[corners[0]]) < 3) near.push(...corners); }
  return (bodies[sex] = { body, unit, skin, normals, near });
};
const worst = { apart: 0, sides: 0, headOut: 0 };
for (const face of faces) {
  const female = /-w[1-4]$/.test(face); const sex = female ? 'female' : 'male'; const set = face.replace(/-[mw][1-4]$/, '');
  const { body, unit, skin, normals, near } = bodyOf(sex); const mm = unit * 1000;
  const head = buildLatticeHead({ data: HEAD_GRID_DATA, radius: 1, skull: HEAD_SKULL, shape: { morph: faceMorphWeights(body) }, atlas: HEAD_ATLAS, female, weights: baseWeightsFor(set, sex), residual: setOnly ? null : faceHeadResidual(face), coarse: Boolean(process.env.COARSE) });
  const hp = Array.from({ length: head.positions.length / 3 }, (_, i) => Array.from(head.positions.slice(i * 3, i * 3 + 3)));
  const hn = Array.from({ length: hp.length }, (_, i) => Array.from(head.normals.slice(i * 3, i * 3 + 3)));
  const cells = [];
  const mine = { apart: 0, sides: 0, headOut: 0 };
  for (let degrees = 0; degrees <= 180; degrees += 15) {
    const angle = (degrees * Math.PI) / 180; const d = [Math.cos(angle), 0, Math.sin(angle)];
    let seam = null; let apart = 0; let neckOut = 0; let headOut = 0; const pending = [];
    for (let y = -0.3; y >= -1.9; y -= 0.015) {
      const [onHead, onSkin] = [farthest([0, y, 0], d, hp, hn, head.indices), farthest([0, y, 0], d, skin, normals, near)];
      const [h, s] = [onHead?.along ?? 0, onSkin?.along ?? 0];
      if (seam === null) {
        if (s > h && onHead) { seam = y; const cosine = dot(onHead.normal, onSkin.normal) / (Math.hypot(...onHead.normal) * Math.hypot(...onSkin.normal)); apart = (Math.acos(Math.max(-1, Math.min(1, cosine))) * 180) / Math.PI; neckOut = Math.max(0, ...pending); } else if (s > h) { seam = y; } else pending.push(0);
      } else if (onHead) headOut = Math.max(headOut, (h - s) * mm);
    }
    cells.push(`${String(degrees).padStart(3)}: ${seam === null ? ' none' : (seam * mm).toFixed(0).padStart(5)} ${apart.toFixed(0).padStart(3)}deg ${headOut.toFixed(1).padStart(4)}`);
    mine.apart = Math.max(mine.apart, apart); if (degrees >= 90) mine.sides = Math.max(mine.sides, apart); mine.headOut = Math.max(mine.headOut, headOut);
  }
  // (PROFILE=1: the outline itself at the sides and the nape, the outer surface's distance from the head's axis every 6 mm
  // down (h the head's, n the neck's), and its deepest notch: how far the outline comes in under the head and goes out
  // again below (a roll under the skull; a neck that reads as a neck narrows or runs straight to the head, 0).)
  if (process.env.PROFILE) {
    for (const degrees of [90, 120, 150, 180]) {
      const angle = (degrees * Math.PI) / 180; const d = [Math.cos(angle), 0, Math.sin(angle)]; const line = []; const radii = [];
      for (let y = -0.4; y >= -1.75; y -= 0.06) {
        const [h, n] = [farthest([0, y, 0], d, hp, hn, head.indices)?.along ?? 0, farthest([0, y, 0], d, skin, normals, near)?.along ?? 0];
        radii.push(Math.max(h, n) * mm); line.push(`${(Math.max(h, n) * mm).toFixed(0)}${n > h ? 'n' : 'h'}`);
      }
      let notch = 0; let least = Infinity; let before = 0; let peak = 0;
      radii.forEach((radius, index) => { if (index > 2) { before = Math.max(before, radii[index - 1]); if (radius < least) least = radius; notch = Math.max(notch, Math.min(peak - least, radius - least)); } peak = Math.max(peak, radius); });
      console.log(`  ${String(degrees).padStart(3)} deg notch ${notch.toFixed(1).padStart(4)} mm: ${line.join(' ')}`);
      mine.notch = Math.max(mine.notch ?? 0, notch);
    }
    worst.notch = Math.max(worst.notch ?? 0, mine.notch);
  }
  for (const key of ['apart', 'sides', 'headOut']) worst[key] = Math.max(worst[key], mine[key]);
  if (!quiet) console.log(face.padEnd(22), cells.join(' | '));
  else console.log(face.padEnd(22), `normals apart at the join up to ${mine.apart.toFixed(0)} deg under the jaw, ${mine.sides.toFixed(0)} from the jaw's angle back; head out of the neck under it up to ${mine.headOut.toFixed(1)} mm`);
}
console.log(`worst over ${faces.length}: normals apart at the join ${worst.apart.toFixed(0)} deg under the jaw (the crease where the neck comes out from under it), ${worst.sides.toFixed(0)} deg from the jaw's angle round the back; head out of the neck under the join ${worst.headOut.toFixed(1)} mm${worst.notch === undefined ? '' : `; deepest notch in the outline at the sides and nape ${worst.notch.toFixed(1)} mm`}  (per azimuth: join's height mm, normals apart, head out under it mm)`);
