// The jaw line of each named face's own head against the head of no particular face (which the body's neck is drawn to,
// basebody.js headJawLine): how far out (r) and up (y) each face's ring at the lid stands from the generic one, by
// azimuth (0 in front), in millimetres on a man of 1.75 m. With `set` the set's mix alone (a crowd's head).
//   node tools/headbench/rims.mjs [set] faceId ...
import { HEAD_LATTICE, buildLatticeHead, headLattice } from '../../src/headlattice.js';
import { HEAD_GRID_DATA } from '../../src/headgrid-data.js';
import { HEAD_SKULL } from '../../src/basebody.js';
import { HEAD_ATLAS } from '../headrings.mjs';
import { baseWeightsFor } from '../../src/facebases.js';
import { faceHeadResidual } from '../../src/faceheads.js';
const args = process.argv.slice(2); const setOnly = args[0] === 'set'; const faces = setOnly ? args.slice(1) : args;
const MM = 0.055 * 1750 * 1.12 * (1 - 0.045);
const rowArg = Number(process.env.ROW ?? HEAD_LATTICE.lid);
const ring = (female, extra) => {
  const lattice = headLattice(HEAD_GRID_DATA, female ? 'female' : 'male');
  const head = buildLatticeHead({ data: HEAD_GRID_DATA, radius: 1, skull: HEAD_SKULL, shape: {}, atlas: HEAD_ATLAS, female, lid: false, ...extra });
  const stride = head.grid.stride; const row = lattice.rows.reduce((b, v, i) => (Math.abs(v - rowArg) < Math.abs(lattice.rows[b] - rowArg) ? i : b), 0);
  return Array.from({ length: (stride + 1) / 2 }, (_, k) => { const c = (stride - 1) / 2 + k; return [0, 1, 2].map((a) => head.positions[(row * stride + c) * 3 + a]); });
};
const angles = [0, 20, 40, 60, 80, 100, 120, 150, 180];
console.log('face'.padEnd(22), angles.map((a) => String(a).padStart(11)).join(''), '  (dr/dy mm at each azimuth)');
for (const face of faces) {
  const female = /-w[1-4]$/.test(face); const set = face.replace(/-[mw][1-4]$/, '');
  const own = ring(female, { weights: baseWeightsFor(set, female ? 'female' : 'male'), residual: setOnly ? null : faceHeadResidual(face) }); const generic = ring(female, {});
  const at = (r, deg) => { let best = 0; r.forEach((p, i) => { const a = Math.atan2(p[2], p[0]) * 180 / Math.PI; const b = Math.atan2(r[best][2], r[best][0]) * 180 / Math.PI; if (Math.abs(a - deg) < Math.abs(b - deg)) best = i; }); return r[best]; };
  console.log(face.padEnd(22), angles.map((deg) => { const [o, g] = [at(own, deg), at(generic, deg)]; return `${((Math.hypot(o[0], o[2]) - Math.hypot(g[0], g[2])) * MM).toFixed(1).padStart(6)}/${((o[1] - g[1]) * MM).toFixed(1).padStart(4)}`; }).join(''));
}
