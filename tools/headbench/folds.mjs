// Triangles turned over on every reference face's own head as the game builds it (its set's mix, its residual, the
// skirt under its jaw: headlattice.js), full and the crowd's coarser lattice: a triangle whose face looks away from its
// corners' normals. Also how far each head's wall was moved to keep the neck's top inside it (HEAD_LATTICE.skirt.cover).
//   node tools/headbench/folds.mjs
import { buildLatticeHead } from '../../src/headlattice.js';
import { HEAD_GRID_DATA } from '../../src/headgrid-data.js';
import { HEAD_SKULL } from '../../src/basebody.js';
import { HEAD_ATLAS } from '../headrings.mjs';
import { baseWeightsFor } from '../../src/facebases.js';
import { faceHeadResidual } from '../../src/faceheads.js';
import { FACE_HEAD_DATA } from '../../src/faceheads-data.js';
const MM = 0.055 * 1750 * 1.12 * (1 - 0.045);
const turnedOn = (head) => {
  let turned = 0;
  for (let k = 0; k < head.indices.length; k += 3) {
    const corners = [head.indices[k], head.indices[k + 1], head.indices[k + 2]];
    if (corners.some((index) => Math.floor(index / head.grid.stride) >= head.grid.rowCount - 1)) continue;
    const [a, b, c] = corners.map((index) => head.positions.slice(index * 3, index * 3 + 3));
    const [e1, e2] = [[b[0] - a[0], b[1] - a[1], b[2] - a[2]], [c[0] - a[0], c[1] - a[1], c[2] - a[2]]];
    const face = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
    const mean = [0, 1, 2].map((axis) => corners.reduce((sum, index) => sum + head.normals[index * 3 + axis], 0));
    if (Math.hypot(...face) > 1e-12 && face[0] * mean[0] + face[1] * mean[1] + face[2] * mean[2] < 0) turned += 1;
  }
  return turned;
};
let total = 0; let worstCover = [0, '']; const faces = Object.keys(FACE_HEAD_DATA.faces);
for (const face of faces) {
  const female = /-w[1-4]$/.test(face); const sex = female ? 'female' : 'male'; const set = face.replace(/-[mw][1-4]$/, '');
  const common = { data: HEAD_GRID_DATA, radius: 1, skull: HEAD_SKULL, shape: {}, atlas: HEAD_ATLAS, female, weights: baseWeightsFor(set, sex) };
  const [own, open, crowd] = [buildLatticeHead({ ...common, residual: faceHeadResidual(face) }), buildLatticeHead({ ...common, residual: faceHeadResidual(face), lid: false }), buildLatticeHead({ ...common, coarse: true })];
  const turned = turnedOn(own) + turnedOn(crowd); total += turned;
  let moved = 0;
  for (let index = 0; index < (own.grid.lidRow + 1) * own.grid.stride * 3; index += 1) moved = Math.max(moved, Math.abs(own.positions[index] - open.positions[index]));
  if (moved > worstCover[0]) worstCover = [moved, face];
  if (turned) console.log(face, turned, 'turned over');
}
console.log(`${faces.length} faces, own head and crowd head: ${total} triangles turned over; the wall moved to cover the neck's top at most ${(worstCover[0] * MM).toFixed(1)} mm (${worstCover[1]})`);
