// The base heads and who is how much of each: what shape a face's head is (headlattice.js builds it; headgrid-data.js holds
// the base heads' points).
//
// A base head is the average head of an ancestral group, a sex at a time, fitted to reference faces of that group
// (tools/blender/head/bases.py: front landmarks and profiles). There are five (FACE_BASES); the sex is its own axis, the
// same for every base, so a base reads as the same ancestry on a man and on a woman. The reference faces come in sets (29:
// a people each, four men and four women), and a set is so much of each base (baseWeightsFor: the mix nearest the set's
// mean face); a face of the set is that mix with its own departures from it, as the face customiser's sliders
// (FACE_SHAPE_SLIDERS: fitted to that face's own photograph, tools/facefits.mjs).
//
// A photo cast (photoface.js photoFaceFor) says which face a fighter has: `cast.set` (the set's id), `cast.faceId`
// (`<set>-m1`..`-m4`, `<set>-w1`..`-w4`: left to right in the set's sheet) and `cast.sex`. shapeForCast gives the head
// builder what it needs for it. A cast with no set (a composite of a region: faceregions.js) is shaped as the set nearest
// its region on the map.
//
// Plain data and arithmetic (no three.js), so it runs in Node.

import { REGION_PLACES } from './faceregions.js';
import { FACE_BASE_DATA } from './facebases-data.js';

/** The base heads' ids (headgrid-data.js has a lattice for each, a sex at a time). */
export const FACE_BASES = FACE_BASE_DATA.bases;

/**
 * Where each reference set's people are from (latitude, longitude, degrees): for the region with no set of its own, which
 * takes the nearest. A set of a people of one country stands at that country's place in faceregions.js REGION_PLACES; the
 * three historical sets where their people lived (Graeco-Roman between Greece and Italy, the Jurchen in Manchuria, the
 * pre-colonial Andeans in the Peruvian highlands).
 */
export const FACE_SET_PLACES = {
  british: [52, -1], dutch: [52, 5], finnish: [62, 26], french: [47, 2], german: [51, 10], irish: [53, -8], russian: [56, 38], spanish: [40, -4],
  swedish: [60, 15], swiss: [47, 8], afghan: [34, 66], iranian: [32, 53], uzbek: [41, 64], chinese: [35, 110], japanese: [36, 138], korean: [37, 127],
  mongolian: [47, 105], filipino: [13, 122], thai: [15, 101], blackSouthAfrican: [-29, 25], ethiopian: [9, 39], westAfrican: [8, -2],
  africanAmerican: [33, -84], mexican: [23, -102], puertoRican: [18, -66], whiteAmerican: [39, -95], graecoRoman: [40, 18], jurchen: [45, 127],
  preColonialAndean: [-13, -72],
};

/** The reference sets' ids. */
export const FACE_SETS = Object.keys(FACE_SET_PLACES);

/**
 * The regions whose people are not their neighbours on the map, and the set that stands for them instead of the nearest:
 * Taiwan's are Han Chinese (the Philippines are nearer); Argentina's and Brazil's came over the sea (Argentina's mostly from
 * Spain and Italy; Brazil's from Portugal, West Africa and its own first peoples, as Puerto Rico's from Spain, West Africa
 * and the Taino), where the nearest set on the map is the pre-colonial Andean one.
 */
const FACE_REGION_SETS = { taiwan: 'chinese', argentina: 'spanish', brazil: 'puertoRican' };

const FACE_SEX_CODES = { male: 'm', female: 'w' };
const faceBaseSex = (sex) => (sex === 'female' ? 'female' : 'male');

/** Great-circle distance between two places ([latitude, longitude], degrees), radians. */
function facePlaceDistance(a, b) {
  const [lat1, lon1] = a.map((value) => (value * Math.PI) / 180);
  const [lat2, lon2] = b.map((value) => (value * Math.PI) / 180);
  return Math.acos(Math.min(1, Math.max(-1, Math.sin(lat1) * Math.sin(lat2) + Math.cos(lat1) * Math.cos(lat2) * Math.cos(lon1 - lon2))));
}

/** The reference set that stands for a region (faceregions.js REGION_PLACES): its own, else the nearest on the map; null for no such region. */
export function setForRegion(region) {
  if (FACE_REGION_SETS[region]) return FACE_REGION_SETS[region];
  const place = REGION_PLACES[region];
  if (!place) return null;
  let best = null;
  let least = Infinity;
  for (const [set, at] of Object.entries(FACE_SET_PLACES)) {
    const distance = facePlaceDistance(place, at);
    if (distance < least) [best, least] = [set, distance];
  }
  return best;
}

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
 * The shares of the bases of a face drawn from regions (faceregions.js): the first region's set's, with `blend` of the
 * second's (the share of the second composite in the face: photoface.js). A region the map does not have counts for nothing.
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

/** The faces of a set for a sex: `<set>-m1`..`-m4` or `-w1`..`-w4`. */
export const setFaceIds = (setId, sex) => [1, 2, 3, 4].map((index) => `${setId}-${FACE_SEX_CODES[faceBaseSex(sex)]}${index}`);

/**
 * What the head builder needs for a photo cast: { set, faceId, weights ({ base: share }), sliders ({ slider: value } or
 * null), relief (the base whose relief map the head wears) }.
 *
 * A cast with a set (`cast.set`, `cast.faceId`, `cast.sex`) has that set's shares and that face's own sliders. A cast
 * without one is shaped from its regions (`cast.regions`, else its two composites', the second's share `cast.blend`): the
 * sets nearest them on the map, and, so that the men of one region are not one head, the sliders of one of the first
 * set's four faces of his sex, dealt by the cast's own seed (`cast.detail.seed`: the same face for the same fighter). A
 * made face (`cast.custom`: facecustom/) has no sliders here: its own are the fighter's; and a cast that carries its own
 * shares (`cast.weights`: a made face's, facecustom/schema.js faceBaseWeights) has those.
 */
export function shapeForCast(cast) {
  const sex = faceBaseSex(cast?.sex ?? cast?.primary?.sex);
  if (cast?.weights) {
    const weights = wholeBaseWeights(cast.weights);
    return { set: cast.set ?? null, faceId: null, weights, sliders: null, relief: leadingBase(weights) };
  }
  if (cast?.set && FACE_BASE_DATA.sets[cast.set]) {
    const weights = baseWeightsFor(cast.set, sex);
    return { set: cast.set, faceId: cast.faceId ?? null, weights, sliders: cast.custom ? null : FACE_SHAPE_SLIDERS[cast.faceId] ?? null, relief: leadingBase(weights) };
  }
  const regions = cast?.regions ?? [cast?.primary?.region, cast?.secondary?.region].filter(Boolean);
  const weights = regionBaseWeights(regions, sex, regions.length > 1 ? cast?.blend ?? 0 : 0);
  const set = setForRegion(regions[0]);
  const faces = set ? setFaceIds(set, sex) : [];
  const faceId = faces.length && !cast?.custom ? faces[Math.floor(Math.abs(cast?.detail?.seed ?? 0)) % faces.length] : null;
  return { set, faceId, weights, sliders: faceId ? FACE_SHAPE_SLIDERS[faceId] ?? null : null, relief: leadingBase(weights) };
}
