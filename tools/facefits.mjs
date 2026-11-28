// Each reference face's own shape as the face customiser's sliders, and each set's shares of the base heads:
// src/facebases-data.js (facebases.js reads it).
//
//   node tools/facefits.mjs <work>/fits.json
//
// fits.json is tools/blender/head/bases.py's (README.md there): each set's shares of the bases, and each base's and each
// reference face's move from the template at a scattering of the lattice's points over the face (`probes`: [row, column]
// of the half lattice). src/headgrid-data.js must already hold those bases (tools/headbases.mjs: run it first).
//
// A face's head is its set's mix of the bases. What is left between that mix and the face's own head (FaceBuilder's fit of
// its photograph, corrected by what the photograph measures) is fitted with the customiser's sliders
// (src/facecustom/solver.js: the same blend shapes a player moves), by least squares: each slider's effect on the probes
// is worked out on the set's own head, and the sliders that best take them to the face's are kept, held small (FITS.ridge)
// and within FITS.reach of neutral.

import { readFileSync, writeFileSync } from 'node:fs';
import { buildLatticeHead } from '../src/headlattice.js';
import { HEAD_GRID_DATA } from '../src/headgrid-data.js';
import { HEAD_SKULL } from '../src/basebody.js';
import { FACE_SLIDERS, FACE_SLIDER_RANGE, normalizeFace, sliderOffset } from '../src/facecustom/schema.js';
import { FACE_THROW, compileFace, faceLandmarks, faceThrow } from '../src/facecustom/solver.js';
import { HEAD_ATLAS } from './headrings.mjs';

const FITS = {
  // A slider is tried this many steps from neutral to see what it moves (its slope there: the fit is of small changes).
  probe: 24,
  // How hard the sliders are held to neutral: this many times their mean pull on the probes. Thirty-four sliders whose
  // patches overlap fitted freely trade large moves against each other for the last tenth of a millimetre.
  ridge: 1,
  // The most a fitted slider stands from neutral (steps): a reference face is a person of its set, a third of the way out
  // at most (the solver's features there are 1.3 thirds of their written throw: a nose's tip 5 mm).
  reach: 40,
  // A slider fitted within this many steps of neutral is left at it.
  least: 3,
};

const SHAPE_IDS = FACE_SLIDERS.filter((slider) => slider.kind === 'shape').map((slider) => slider.id);
const SEX_CODES = { male: 'm', female: 'w' };

/** A x = b by least squares with every x held small: (A^T A + ridge) x = A^T b. `rows`: [[...coefficients], ...]. */
function ridgeSolve(rows, values, ridge) {
  const size = rows[0].length;
  const normal = Array.from({ length: size }, () => new Array(size + 1).fill(0));
  rows.forEach((row, index) => {
    for (let a = 0; a < size; a += 1) {
      if (row[a] === 0) continue;
      for (let b = 0; b < size; b += 1) normal[a][b] += row[a] * row[b];
      normal[a][size] += row[a] * values[index];
    }
  });
  const scale = normal.reduce((sum, row, index) => sum + row[index], 0) / size;
  for (let a = 0; a < size; a += 1) normal[a][a] += ridge * scale + 1e-12;
  for (let column = 0; column < size; column += 1) {
    let pivot = column;
    for (let row = column + 1; row < size; row += 1) if (Math.abs(normal[row][column]) > Math.abs(normal[pivot][column])) pivot = row;
    [normal[column], normal[pivot]] = [normal[pivot], normal[column]];
    for (let row = column + 1; row < size; row += 1) {
      const factor = normal[row][column] / normal[column][column];
      for (let at = column; at <= size; at += 1) normal[row][at] -= factor * normal[column][at];
    }
  }
  const x = new Array(size).fill(0);
  for (let row = size - 1; row >= 0; row -= 1) {
    let sum = normal[row][size];
    for (let column = row + 1; column < size; column += 1) sum -= normal[row][column] * x[column];
    x[row] = sum / normal[row][row];
  }
  return x;
}

/** The slider value whose throw is `drive` (solver.js faceThrow, undone by halving), kept within FITS.reach of neutral. */
function sliderFor(drive) {
  let [low, high] = [-1, 1];
  for (let step = 0; step < 40; step += 1) {
    const middle = (low + high) / 2;
    if (faceThrow(middle, FACE_THROW.cube) < drive) low = middle; else high = middle;
  }
  const steps = Math.round(((low + high) / 2) * (FACE_SLIDER_RANGE.neutral - FACE_SLIDER_RANGE.min));
  return FACE_SLIDER_RANGE.neutral + Math.max(-FITS.reach, Math.min(FITS.reach, steps));
}

function main() {
  const fits = JSON.parse(readFileSync(process.argv[2], 'utf8'));
  const faces = {};
  const report = [];
  for (const [set, { shares }] of Object.entries(fits.sets)) {
    for (const [sex, code] of Object.entries(SEX_CODES)) {
      const own = shares[sex];
      // The set's head, and its points at the probes (the solver's unit space; the half lattice's column counted from the face's middle).
      const head = buildLatticeHead({ data: HEAD_GRID_DATA, radius: 1, skull: HEAD_SKULL, shape: {}, atlas: HEAD_ATLAS, weights: own, female: sex === 'female', lid: false });
      const flat = new Float32Array(head.unit.length * 3);
      head.unit.forEach((p, vertex) => flat.set(p, vertex * 3));
      const landmarks = faceLandmarks(flat, head.uvs);
      const middle = (head.grid.stride - 1) / 2;
      const probes = Float32Array.from(fits.probes.flatMap(([row, column]) => head.unit[row * head.grid.stride + middle + column]));
      const mix = fits.probes.map((_, probe) => [0, 1, 2].map((axis) => Object.entries(own).reduce((sum, [base, share]) => sum + share * fits.sexes[sex][base][probe][axis], 0)));
      const moved = (sliders) => compileFace(normalizeFace({ sex, sliders }), { landmarks }).apply(probes, new Float32Array(probes.length));
      // Each slider's slope: what a unit of its throw moves every probe (head radii: the skull's proportions put back).
      const slopes = SHAPE_IDS.map((id) => {
        const value = FACE_SLIDER_RANGE.neutral + FITS.probe;
        const after = moved({ [id]: value });
        const drive = faceThrow(sliderOffset(value), FACE_THROW.cube);
        return Array.from(after, (coordinate, index) => ((coordinate - probes[index]) / drive) * HEAD_SKULL[index % 3]);
      });
      const rows = Array.from({ length: probes.length }, (_, index) => slopes.map((slope) => slope[index]));
      for (let index = 1; index <= 4; index += 1) {
        const faceId = `${set}-${code}${index}`;
        const values = fits.faces[faceId].move.flatMap((move, probe) => move.map((value, axis) => value - mix[probe][axis]));
        const drives = ridgeSolve(rows, values, FITS.ridge);
        const sliders = {};
        SHAPE_IDS.forEach((id, slider) => {
          const value = sliderFor(drives[slider]);
          if (Math.abs(value - FACE_SLIDER_RANGE.neutral) >= FITS.least) sliders[id] = value;
        });
        // (What the kept sliders leave, worked out with the solver itself, not the slopes.)
        const after = moved(sliders);
        const left = (list) => Math.sqrt(list.reduce((sum, value) => sum + value * value, 0) / (list.length / 3));
        report.push({ faceId, before: left(values), after: left(values.map((value, at) => value - (after[at] - probes[at]) * HEAD_SKULL[at % 3])), count: Object.keys(sliders).length });
        faces[faceId] = sliders;
      }
    }
  }
  const mean = (list) => list.reduce((sum, value) => sum + value, 0) / list.length;
  console.log(`faces ${report.length}: a face's points lie ${(mean(report.map((r) => r.before)) * 100).toFixed(2)} mm from its set's head, ${(mean(report.map((r) => r.after)) * 100).toFixed(2)} mm with its sliders (root mean square over the face, a 10 cm head radius); ${mean(report.map((r) => r.count)).toFixed(1)} sliders a face`);
  const lines = ['// Generated by tools/facefits.mjs (tools/blender/head/README.md); do not edit by hand.',
    '// The base heads\' ids, each reference set\'s shares of them a sex at a time, and each reference face\'s own sliders (facebases.js).',
    'export const FACE_BASE_DATA = {',
    `  bases: ${JSON.stringify(fits.bases)},`,
    '  sets: {'];
  for (const [set, { shares }] of Object.entries(fits.sets)) lines.push(`    ${set}: ${JSON.stringify(shares)},`);
  lines.push('  },', '  faces: {');
  for (const [faceId, sliders] of Object.entries(faces)) lines.push(`    '${faceId}': ${JSON.stringify(sliders)},`);
  lines.push('  },', '};', '');
  writeFileSync(new URL('../src/facebases-data.js', import.meta.url), lines.join('\n'));
  console.log('src/facebases-data.js', lines.join('\n').length, 'bytes');
}

main();
