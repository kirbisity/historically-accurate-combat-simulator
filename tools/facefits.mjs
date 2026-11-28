// Each reference face's own shape as the face customiser's sliders, and each set's shares of the base heads:
// src/facebases-data.js (facebases.js reads it).
//
//   node tools/facefits.mjs <work>/fits.json
//
// fits.json is tools/blender/head/bases.py's (README.md there): each set's shares of the bases, each base head's landmarks
// (where the face detector finds them on it, and the points of the head under them) and each reference face's landmarks, all
// in one frame. src/headgrid-data.js must already hold those bases (tools/headbases.mjs: run it first).
//
// A face's head is its set's mix of the bases. What is left between that head's landmarks and the face's own is fitted with
// the customiser's sliders (src/facecustom/solver.js: the same blend shapes a player moves), by least squares: each slider's
// effect on the landmarks is worked out on the set's own head, and the sliders that best take its landmarks to the face's
// are kept, held small (FITS.ridge) and within FITS.reach of neutral. A front says where a landmark is up and across the
// face, not how far forward: the sliders that only move a feature forward stay at 128 for a face with no profile. The
// picked face of each set and sex has one (the master sheets'), and its departure from the mix's profile is fitted too.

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
  // How hard the sliders are held to neutral: this many times their mean pull on the landmarks. A face's landmarks are read
  // to about a millimetre, the size of what is being fitted, and thirty-four sliders fitted freely to that chase the
  // reading's noise: at 0.6 the fitted faces had noses drawn out and mouths pulled to one side of their set's head.
  ridge: 4,
  // The most a fitted slider stands from neutral (steps): a reference face is a person of its set, a fifth of the way out
  // at most (a nose's tip 3 mm, a jaw's corner 2 mm).
  reach: 24,
  // A slider fitted within this many steps of neutral is left at it.
  least: 3,
  // A profile's sample weighs this many landmarks (there are 96 of them to 468 landmarks, and they alone say how far forward).
  profile: 3,
  // The landmarks' share of the misfit that the fit must take off for a face's sliders to be kept at their full size; a
  // fit that takes off less is the reading's noise, and is scaled down by how far it falls short.
  gain: 0.15,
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

/** The points of a mix of the bases: each base's [[x, y, z], ...] by its share. */
const mixed = (bases, shares, field) => bases[Object.keys(shares)[0]][field].map((_, index) => bases[Object.keys(shares)[0]][field][index].map((__, axis) => Object.entries(shares).reduce((sum, [base, share]) => sum + share * bases[base][field][index][axis], 0)));

function main() {
  const fits = JSON.parse(readFileSync(process.argv[2], 'utf8'));
  const faces = {};
  const report = [];
  for (const [set, { shares }] of Object.entries(fits.sets)) {
    for (const [sex, code] of Object.entries(SEX_CODES)) {
      const bases = fits.sexes[sex];
      const own = shares[sex];
      // The set's head, its landmarks (the head's points under the detector's landmarks, to the solver's unit space), what a
      // step in the landmarks' frame is on the head there, and its profile.
      const head = buildLatticeHead({ data: HEAD_GRID_DATA, radius: 1, skull: HEAD_SKULL, shape: {}, atlas: HEAD_ATLAS, weights: own, female: sex === 'female', lid: false });
      const flat = new Float32Array(head.unit.length * 3);
      head.unit.forEach((p, vertex) => flat.set(p, vertex * 3));
      const landmarks = faceLandmarks(flat, head.uvs);
      const frame = mixed(bases, own, 'frame');
      const points = mixed(bases, own, 'points').map((p) => p.map((value, axis) => value / HEAD_SKULL[axis]));
      const step = bases[Object.keys(own)[0]].step.map((_, index) => [0, 1].map((a) => [0, 1].map((b) => Object.entries(own).reduce((sum, [base, share]) => sum + share * bases[base].step[index][a][b], 0))));
      const line = mixed(bases, own, 'line').map((p) => [p[0] / HEAD_SKULL[0], p[1] / HEAD_SKULL[1], 0]);
      const normals = mixed(bases, own, 'normals');
      const departure = fits.profileRows.map((_, index) => Object.entries(own).reduce((sum, [base, share]) => sum + share * bases[base].departure[index], 0));
      const probes = Float32Array.from([...points.flat(), ...line.flat()]);
      const moved = (sliders) => compileFace(normalizeFace({ sex, sliders }), { landmarks }).apply(probes, new Float32Array(probes.length));
      // Each slider's slope: what a unit of its throw moves every probe (head radii: the skull's proportions put back).
      const slopes = SHAPE_IDS.map((id) => {
        const value = FACE_SLIDER_RANGE.neutral + FITS.probe;
        const after = moved({ [id]: value });
        const drive = faceThrow(sliderOffset(value), FACE_THROW.cube);
        return Array.from(after, (coordinate, index) => ((coordinate - probes[index]) / drive) * HEAD_SKULL[index % 3]);
      });
      for (let index = 1; index <= 4; index += 1) {
        const faceId = `${set}-${code}${index}`;
        const face = fits.faces[faceId];
        const rows = [];
        const values = [];
        // The landmarks: up (y) and to the head's left (z), from the frame's two directions.
        face.frame.forEach((place, landmark) => {
          const miss = [place[0] - frame[landmark][0], place[1] - frame[landmark][1]];
          [1, 2].forEach((axis, direction) => {
            rows.push(slopes.map((slope) => slope[landmark * 3 + axis]));
            values.push(miss[0] * step[landmark][0][direction] + miss[1] * step[landmark][1][direction]);
          });
        });
        // The profile, for the face that has one: along its normal (forward and up).
        (face.departure ?? []).forEach((value, sample) => {
          if (value === null) return;
          const at = (points.length + sample) * 3;
          rows.push(slopes.map((slope) => FITS.profile * (slope[at] * normals[sample][0] + slope[at + 1] * normals[sample][1])));
          values.push(FITS.profile * (value - departure[sample]));
        });
        const drives = ridgeSolve(rows, values, FITS.ridge);
        const left = (list) => Math.sqrt(rows.reduce((sum, row, at) => sum + (values[at] - row.reduce((reached, coefficient, slider) => reached + coefficient * list[slider], 0)) ** 2, 0) / rows.length);
        const [before, after] = [left(drives.map(() => 0)), left(drives)];
        const kept = Math.min(1, Math.max(0, (1 - after / before) / FITS.gain));
        const sliders = {};
        SHAPE_IDS.forEach((id, slider) => {
          const value = sliderFor(drives[slider] * kept);
          if (Math.abs(value - FACE_SLIDER_RANGE.neutral) >= FITS.least) sliders[id] = value;
        });
        faces[faceId] = sliders;
        report.push({ faceId, before, after, count: Object.keys(sliders).length, profile: Boolean(face.departure) });
      }
    }
  }
  const mean = (list) => list.reduce((sum, value) => sum + value, 0) / list.length;
  console.log(`faces ${report.length}: landmarks' misfit ${(mean(report.map((r) => r.before)) * 100).toFixed(2)} mm before, ${(mean(report.map((r) => r.after)) * 100).toFixed(2)} mm after (a 10 cm head radius); ${mean(report.map((r) => r.count)).toFixed(1)} sliders a face`);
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
