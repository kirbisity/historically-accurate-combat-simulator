// The base heads and who is how much of each: what shape a face's head is (headlattice.js builds it; headgrid-data.js holds
// the base heads' points).
//
// A base head is the average head of an ancestral group, a sex at a time, from heads fitted to the reference faces of that
// group (tools/blender/head/bases.py). There are five (FACE_BASES); the sex is its own axis, the same for every base, so a
// base reads as the same ancestry on a man and on a woman. The reference faces come in sets (facecatalog.js: 29, a people
// each, four men and four women), and a set is so much of each base (baseWeightsFor: the mix nearest the set's mean
// head); a face of the set is that mix with its own departures from it, as the face customiser's sliders
// (FACE_SHAPE_SLIDERS: fitted to that face's own head, tools/facefits.mjs).
//
// A photo cast (photoface.js photoFaceFor) says which face a fighter has: `cast.set`, `cast.faceId` and `cast.sex`.
// shapeForCast gives the head builder what it needs for it.
//
// Plain data and arithmetic (no three.js), so it runs in Node.

import { toOrigin } from './faceregions.js';
import { FACE_SETS } from './facecatalog.js';
import { FACE_BASE_DATA } from './facebases-data.js';

/** The base heads' ids (headgrid-data.js has a lattice for each, a sex at a time). */
export const FACE_BASES = FACE_BASE_DATA.bases;

const FACE_SEX_CODES = { male: 'm', female: 'w' };
const faceBaseSex = (sex) => (sex === 'female' ? 'female' : 'male');

/** The reference set that stands for an origin: itself if it is a set, an old region's set (faceregions.js toOrigin); null for neither. */
export const setForRegion = (region) => toOrigin(region);

/** Shares of the bases made whole: none below zero, summing to one; an even share of every base for none that count. */
export function wholeBaseWeights(weights) {
  const given = FACE_BASES.map((base) => Math.max(0, Number(weights?.[base]) || 0));
  const total = given.reduce((sum, share) => sum + share, 0);
  return Object.fromEntries(FACE_BASES.map((base, index) => [base, total > 1e-9 ? given[index] / total : 1 / FACE_BASES.length]));
}

/** A reference set's shares of the bases for a sex ({ base: share }, every base named, summing to one); an even share of every base for a set there is not. */
export function baseWeightsFor(setId, sex) {
  return wholeBaseWeights(FACE_BASE_DATA.sets[setId]?.[faceBaseSex(sex)]);
}

/** Several shares of the bases mixed: `parts` [[weights, how much of it], ...]. */
export function mixBaseWeights(parts) {
  const mixed = Object.fromEntries(FACE_BASES.map((base) => [base, 0]));
  for (const [weights, share] of parts) for (const base of FACE_BASES) mixed[base] += (weights[base] ?? 0) * share;
  return wholeBaseWeights(mixed);
}

/**
 * The shares of the bases of a head that stands for several origins (sets, or old regions: faceregions.js toOrigin): the
 * first's, with `blend` of the second's. An origin there is no set for counts for nothing.
 */
export function regionBaseWeights(regions, sex, blend = 0) {
  const sets = (regions ?? []).map(setForRegion).filter(Boolean);
  if (!sets.length) return wholeBaseWeights(null);
  const second = sets[1] ?? sets[0];
  return mixBaseWeights([[baseWeightsFor(sets[0], sex), 1 - blend], [baseWeightsFor(second, sex), blend]]);
}

/**
 * Each reference face's own shape: the customiser's sliders (facecustom/schema.js: 0..255, 128 no change) that take its
 * set's mix of the bases to its own photograph's face. Only the sliders that are not at 128 are listed.
 */
export const FACE_SHAPE_SLIDERS = FACE_BASE_DATA.faces;

/** The base a mix is most of: whose relief map its head wears (photoface.js: assets/faces/relief-<sex>-<base>.png). */
export function leadingBase(weights) {
  return FACE_BASES.reduce((best, base) => ((weights?.[base] ?? 0) > (weights?.[best] ?? 0) ? base : best), FACE_BASES[0]);
}

/** The faces of a set for a sex (facecatalog.js): `<set>-m1`..`-m4` or `-w1`..`-w4`. */
export const setFaceIds = (setId, sex) => FACE_SETS[setId]?.faces[faceBaseSex(sex)] ?? [1, 2, 3, 4].map((index) => `${setId}-${FACE_SEX_CODES[faceBaseSex(sex)]}${index}`);

/**
 * What the head builder needs for a photo cast: { set, faceId, weights ({ base: share }), sliders ({ slider: value } or
 * null), relief (the base whose relief map the head wears) }.
 *
 * A cast has a set, a face and a sex (`cast.set`, `cast.faceId`, `cast.sex`): its set's shares and its face's own
 * sliders. A made face (`cast.custom`: facecustom/) has no sliders here, its own are the fighter's, and carries its own
 * shares (`cast.weights`: facecustom/schema.js faceBaseWeights). A cast of origins alone (`cast.regions`) is shaped as
 * its first two origins' sets.
 */
export function shapeForCast(cast) {
  const sex = faceBaseSex(cast?.sex);
  if (cast?.weights) {
    const weights = wholeBaseWeights(cast.weights);
    return { set: cast.set ?? null, faceId: null, weights, sliders: null, relief: leadingBase(weights) };
  }
  if (cast?.set && FACE_BASE_DATA.sets[cast.set]) {
    const weights = baseWeightsFor(cast.set, sex);
    return { set: cast.set, faceId: cast.faceId ?? null, weights, sliders: cast.custom ? null : FACE_SHAPE_SLIDERS[cast.faceId] ?? null, relief: leadingBase(weights) };
  }
  const regions = cast?.regions ?? [];
  const weights = regionBaseWeights(regions, sex, regions.length > 1 ? cast?.blend ?? 0 : 0);
  return { set: setForRegion(regions[0]), faceId: null, weights, sliders: null, relief: leadingBase(weights) };
}
