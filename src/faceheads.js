// Each reference face's own head: what it adds to its set's mix of the base heads (headlattice.js adds it).
//
// A reference face's head is fitted to its photograph (tools/blender/head/bases.py). The base heads are means of such
// heads, and a set's mix of them is the set's mean head, a millimetre or three from any one of its people: a wider jaw,
// thinner lips. The difference, the face's residual over the lattice, is kept for all 232 faces as their principal
// components and each face's coefficients on them (faceheads-data.js, tools/blender/head/residuals.py: 24 components
// leave a face a third of a millimetre from its own fitted head). It is nothing at the neck's seam, the crown and the
// back of the skull, so hair, helmets and the body meet a face's own head as they meet its set's.
//
// Plain data and arithmetic (no three.js), so it runs in Node.

import { FACE_HEAD_DATA } from './faceheads-data.js';

const FACE_HEADS = {
  // The residuals kept worked out (each is the lattice's 4248 points of three numbers): the faces in a fight or a
  // creator's session, not all 232.
  kept: 24,
};

let faceHeadBasis = null;
const faceHeadsRead = new Map();

/** The components, read once: [count] Int16Arrays over the half lattice, and what a whole number of them is in head radii. */
function faceHeadComponents() {
  if (!faceHeadBasis) {
    const bytes = Uint8Array.from(atob(FACE_HEAD_DATA.basis), (char) => char.charCodeAt(0));
    const size = FACE_HEAD_DATA.rows * FACE_HEAD_DATA.columns * 3;
    const all = new Int16Array(bytes.buffer);
    faceHeadBasis = Array.from({ length: FACE_HEAD_DATA.count }, (_, index) => all.subarray(index * size, (index + 1) * size));
  }
  return faceHeadBasis;
}

/** Whether a face id is a reference face with a head of its own. */
export const hasFaceHead = (faceId) => Boolean(FACE_HEAD_DATA.faces[faceId]);

/**
 * A reference face's residual over the half lattice: a Float32Array of rows x columns x 3 (head radii; the lattice's own
 * order, a row at a time from the crown, a column at a time from the face's middle), or null for an id that is not one.
 */
export function faceHeadResidual(faceId) {
  const coefficients = FACE_HEAD_DATA.faces[faceId];
  if (!coefficients) return null;
  if (faceHeadsRead.has(faceId)) return faceHeadsRead.get(faceId);
  const components = faceHeadComponents();
  const residual = new Float32Array(components[0].length);
  coefficients.forEach((coefficient, index) => {
    const component = components[index];
    for (let at = 0; at < residual.length; at += 1) residual[at] += coefficient * component[at];
  });
  if (faceHeadsRead.size >= FACE_HEADS.kept) faceHeadsRead.delete(faceHeadsRead.keys().next().value);
  faceHeadsRead.set(faceId, residual);
  return residual;
}
