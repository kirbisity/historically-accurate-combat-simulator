// The reference faces' own heads by size: each head's width (ear rows left out: the widest of the skull above the
// eyes' row), its length front to back and its height, in millimetres on a 1.75 m man, sorted by width; the narrowest
// and widest of each sex are the cases headgear and hair are tried on.
//   node tools/headbench/widths.mjs [COUNT]
import { buildLatticeHead } from '../../src/headlattice.js';
import { HEAD_GRID_DATA } from '../../src/headgrid-data.js';
import { HEAD_SKULL } from '../../src/basebody.js';
import { HEAD_ATLAS } from '../headrings.mjs';
import { baseWeightsFor } from '../../src/facebases.js';
import { faceHeadResidual } from '../../src/faceheads.js';
import { FACE_HEAD_DATA } from '../../src/faceheads-data.js';
const MM = 0.055 * 1750 * 1.12 * (1 - 0.045);
const count = Number(process.argv[2] ?? 4);
const rows = [];
for (const face of Object.keys(FACE_HEAD_DATA.faces)) {
  const female = /-w[1-4]$/.test(face); const sex = female ? 'female' : 'male'; const set = face.replace(/-[mw][1-4]$/, '');
  const head = buildLatticeHead({ data: HEAD_GRID_DATA, radius: 1, skull: HEAD_SKULL, shape: {}, atlas: HEAD_ATLAS, female, weights: baseWeightsFor(set, sex), residual: faceHeadResidual(face) });
  let [width, front, back, top, low] = [0, -9, 9, -9, 9];
  for (let i = 0; i < head.positions.length; i += 3) {
    const [x, y, z] = [head.positions[i], head.positions[i + 1], head.positions[i + 2]];
    if (y > 0.25) width = Math.max(width, Math.abs(z));
    front = Math.max(front, x); back = Math.min(back, x); top = Math.max(top, y); low = Math.min(low, y);
  }
  rows.push({ face, sex, width: 2 * width * MM, length: (front - back) * MM, top: top * MM });
}
for (const sex of ['male', 'female']) {
  const sorted = rows.filter((row) => row.sex === sex).sort((a, b) => a.width - b.width);
  const line = (row) => `${row.face} ${row.width.toFixed(0)} wide, ${row.length.toFixed(0)} long, crown ${row.top.toFixed(0)}`;
  console.log(sex, 'narrowest:', sorted.slice(0, count).map(line).join('; '));
  console.log(sex, 'widest:', sorted.slice(-count).map(line).join('; '));
}
