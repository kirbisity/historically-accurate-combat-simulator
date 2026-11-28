// The face customiser's parameters: what a made face is, as plain data (no three.js, so it runs in Node, a worker or a save
// file's reader). A face is a preset (an ancestral group: which of the game's face sets it stands for, and so how much of
// each base head its own head is: facebases.js), the photo face it wears (`photo`: one of the 232 faces of facecatalog.js, its albedo and fine relief; none, its preset's first
// set's pick), a sex, a slider for each feature and a few for the skin's surface. Every slider runs 0..255 with 128 its
// neutral (the user's call, 2026-11-28): the whole range is used, so the ends distort well past what a real face does;
// nothing here clamps a slider to a realistic band. The solver (solver.js) turns the sliders into a shape, the skin pipeline
// (skin.js) into maps and a material.
//
// A face may wear makeup (`face.makeup`: makeup.js, a look and its changed parts; none unless chosen).
//
// A fighter carries one as `look.faceCustom` (face.js buildHead, photoface.js photoFaceFor). A fighter without one is cast
// and drawn exactly as before.

import { FACE_BASES, baseWeightsFor, regionBaseWeights, wholeBaseWeights } from '../facebases.js';
import { faceSetOf } from '../facecatalog.js';
import { noMakeup, normalizeMakeup } from './makeup.js';

/** The saved form's version: raised when a slider's meaning changes (normalizeFace reads older ones as far as it can). */
export const FACE_SCHEMA_VERSION = 1;

/** A slider's range and its neutral (the user's call, 2026-11-28: 0..255, 128 no change). */
export const FACE_SLIDER_RANGE = { min: 0, max: 255, neutral: 128 };

const faceSliderEntry = (id, group, label, labelZh, kind = 'shape') => ({ id, group, label, labelZh, neutral: FACE_SLIDER_RANGE.neutral, kind });

/**
 * The sliders, in the order they are shown. `group`: general, browEyes, nose, cheeksMouth, jawChin, surface. `kind`:
 * 'preset' (the ethnicity slider: its value picks a preset, presetForSlider; a picker may be shown for it instead), 'macro'
 * (age, the masculine-feminine balance, the emphasis: each drives many features at once, solver.js FACE_MACROS), 'shape' (one
 * feature) or 'surface' (the skin's: kept in `face.surface`, not `face.sliders`).
 */
export const FACE_SLIDERS = [
  faceSliderEntry('ethnicity', 'general', 'Ethnicity Preset', '族裔预设', 'preset'),
  faceSliderEntry('age', 'general', 'Apparent Age', '外貌年龄', 'macro'),
  faceSliderEntry('gender', 'general', 'Masculine-Feminine Balance', '阳刚-阴柔', 'macro'),
  faceSliderEntry('emphasis', 'general', 'Feature Emphasis', '五官强调', 'macro'),
  faceSliderEntry('browHeight', 'browEyes', 'Brow Height', '眉高'),
  faceSliderEntry('browInner', 'browEyes', 'Inner Brow', '眉头'),
  faceSliderEntry('browOuter', 'browEyes', 'Outer Brow', '眉尾'),
  faceSliderEntry('eyePosition', 'browEyes', 'Eye Position', '眼位'),
  faceSliderEntry('eyeSize', 'browEyes', 'Eye Size', '眼睛大小'),
  faceSliderEntry('eyeSlant', 'browEyes', 'Eye Slant', '眼角倾斜'),
  faceSliderEntry('eyeSpacing', 'browEyes', 'Eye Spacing', '眼距'),
  faceSliderEntry('bridgeDepth', 'nose', 'Bridge Depth', '鼻梁高低'),
  faceSliderEntry('bridgeLength', 'nose', 'Bridge Length', '鼻梁长度'),
  faceSliderEntry('nosePosition', 'nose', 'Nose Position', '鼻位'),
  faceSliderEntry('noseHeight', 'nose', 'Nose Height', '鼻长'),
  faceSliderEntry('noseProtrusion', 'nose', 'Nose Protrusion', '鼻尖前突'),
  faceSliderEntry('noseSlant', 'nose', 'Nose Slant', '鼻尖倾斜'),
  faceSliderEntry('nostrilWidth', 'nose', 'Nostril Width', '鼻翼宽度'),
  faceSliderEntry('nostrilSize', 'nose', 'Nostril Size', '鼻孔大小'),
  faceSliderEntry('nostrilSlant', 'nose', 'Nostril Slant', '鼻翼倾斜'),
  faceSliderEntry('cheekHeight', 'cheeksMouth', 'Cheekbone Height', '颧骨高度'),
  faceSliderEntry('cheekDepth', 'cheeksMouth', 'Cheekbone Depth', '颧骨突出'),
  faceSliderEntry('cheekWidth', 'cheeksMouth', 'Cheekbone Width', '颧骨宽度'),
  faceSliderEntry('mouthPosition', 'cheeksMouth', 'Mouth Position', '嘴位'),
  faceSliderEntry('mouthWidth', 'cheeksMouth', 'Mouth Width', '嘴宽'),
  faceSliderEntry('mouthProtrusion', 'cheeksMouth', 'Mouth Protrusion', '嘴部前突'),
  faceSliderEntry('mouthSlant', 'cheeksMouth', 'Mouth Slant', '嘴角倾斜'),
  faceSliderEntry('lipThickness', 'cheeksMouth', 'Lip Thickness', '唇厚'),
  faceSliderEntry('lipFullness', 'cheeksMouth', 'Lip Fullness', '唇丰满度'),
  faceSliderEntry('lipSize', 'cheeksMouth', 'Lip Size', '唇大小'),
  faceSliderEntry('jawWidth', 'jawChin', 'Jaw Width', '下颌宽度'),
  faceSliderEntry('jawProtrusion', 'jawChin', 'Jaw Protrusion', '下颌前突'),
  faceSliderEntry('jawContour', 'jawChin', 'Jaw Contour', '下颌轮廓'),
  faceSliderEntry('chinLength', 'jawChin', 'Chin Length', '下巴长度'),
  faceSliderEntry('chinHeight', 'jawChin', 'Chin Height', '下巴高度'),
  faceSliderEntry('chinWidth', 'jawChin', 'Chin Width', '下巴宽度'),
  faceSliderEntry('chinProtrusion', 'jawChin', 'Chin Protrusion', '下巴前突'),
  faceSliderEntry('chinDepth', 'jawChin', 'Chin Depth', '颏唇沟深度'),
  faceSliderEntry('normalStrength', 'surface', 'Facial Normal Map Strength', '面部法线强度', 'surface'),
  faceSliderEntry('normalBlend', 'surface', 'Facial Normal Map Blending', '面部法线混合', 'surface'),
  faceSliderEntry('skinTone', 'surface', 'Skin Tone', '肤色', 'surface'),
  faceSliderEntry('roughness', 'surface', 'Skin Roughness', '皮肤粗糙度', 'surface'),
  faceSliderEntry('luster', 'surface', 'Luster', '光泽', 'surface'),
];

/** The sliders kept in `face.sliders` (all but the surface's), and those kept in `face.surface`. */
export const FACE_SHAPE_IDS = FACE_SLIDERS.filter((entry) => entry.kind !== 'surface').map((entry) => entry.id);
export const FACE_SURFACE_IDS = FACE_SLIDERS.filter((entry) => entry.kind === 'surface').map((entry) => entry.id);

const faceClampSlider = (value) => Math.min(FACE_SLIDER_RANGE.max, Math.max(FACE_SLIDER_RANGE.min, Math.round(Number.isFinite(Number(value)) ? Number(value) : FACE_SLIDER_RANGE.neutral)));

const FACE_NEUTRAL_SURFACE = Object.fromEntries(FACE_SURFACE_IDS.map((id) => [id, FACE_SLIDER_RANGE.neutral]));
const facePresetEntry = (label, labelZh, regions) => ({ label, labelZh, regions, surface: { ...FACE_NEUTRAL_SURFACE } });

// The second set's share of a preset's head's shares of the bases (its first set's the rest): a group's head leans to its
// own people and a little to its neighbours'.
export const FACE_PRESET = { blend: 0.3 };

/**
 * The presets: an ancestral group each, named by where its people are from. `regions`: the face sets (facecatalog.js) it
 * stands for, the first its own: a face with no `photo` of its own wears that set's pick (photoface.js customFaceId), and
 * the head is the first two sets' shares of the base heads (presetBaseWeights, facebases.js), so a preset's own face is
 * every slider at 128 on its own head, and choosing another preset is another head. Two groups have no set of their own
 * and take the nearest in look (the user's call, 2026-11-28: an origin not covered falls back to a similar one): South
 * Asian the Afghan, Pacific Islander the Filipino. `surface`: the surface sliders it loads. In the order of the ethnicity slider's bands, west to east and north to south.
 */
export const ETHNICITY_PRESETS = {
  northEuropean: facePresetEntry('Northern European', '北欧', ['british', 'swedish', 'dutch', 'irish', 'finnish', 'whiteAmerican']),
  centralEuropean: facePresetEntry('Central & Eastern European', '中东欧', ['german', 'russian', 'swiss', 'french']),
  mediterranean: facePresetEntry('Mediterranean', '地中海', ['graecoRoman', 'spanish']),
  westAsian: facePresetEntry('West Asian', '西亚', ['iranian', 'afghan']),
  southAsian: facePresetEntry('South Asian', '南亚', ['afghan', 'iranian']),
  centralAsian: facePresetEntry('Central Asian', '中亚', ['uzbek', 'mongolian']),
  eastAsian: facePresetEntry('East Asian', '东亚', ['chinese', 'korean', 'japanese', 'jurchen']),
  southeastAsian: facePresetEntry('Southeast Asian', '东南亚', ['thai', 'filipino']),
  pacific: facePresetEntry('Pacific Islander', '太平洋岛民', ['filipino', 'thai']),
  eastAfrican: facePresetEntry('East African', '东非', ['ethiopian', 'westAfrican']),
  westAfrican: facePresetEntry('West & Southern African', '西非与南非', ['westAfrican', 'blackSouthAfrican', 'africanAmerican']),
  indigenousAmerican: facePresetEntry('Indigenous American', '美洲原住民', ['preColonialAndean', 'mexican']),
  latinAmerican: facePresetEntry('Caribbean & Latin American', '加勒比与拉丁美洲', ['puertoRican', 'mexican']),
};

/** The presets' ids in the ethnicity slider's order, and the one a face has when none is named. */
export const FACE_PRESET_ORDER = Object.keys(ETHNICITY_PRESETS);
export const FACE_DEFAULT_PRESET = 'mediterranean';

/** The preset a value of the ethnicity slider picks: the range cut into equal bands, one a preset. */
export function presetForSlider(value) {
  const share = faceClampSlider(value) / (FACE_SLIDER_RANGE.max + 1);
  return FACE_PRESET_ORDER[Math.min(FACE_PRESET_ORDER.length - 1, Math.floor(share * FACE_PRESET_ORDER.length))];
}

/** The ethnicity slider's value for a preset: the middle of its band. */
export function sliderForPreset(presetId) {
  const index = Math.max(0, FACE_PRESET_ORDER.indexOf(presetId));
  return Math.round(((index + 0.5) / FACE_PRESET_ORDER.length) * (FACE_SLIDER_RANGE.max + 1));
}

const faceSexOf = (sex) => (sex === 'female' ? 'female' : 'male');
const facePresetOf = (presetId) => (ETHNICITY_PRESETS[presetId] ? presetId : FACE_DEFAULT_PRESET);

/** A preset's shares of the base heads for a sex ({ base: share }): its first set's, with FACE_PRESET.blend of its second's. */
export function presetBaseWeights(presetId, sex = 'male') {
  return regionBaseWeights(ETHNICITY_PRESETS[facePresetOf(presetId)].regions, faceSexOf(sex), FACE_PRESET.blend);
}

/**
 * A face's shares of the base heads: its own (`face.bases`: a mix of the bases chosen by hand, { base: share }) if it has
 * them; else those of the set of the photo face it wears; else its preset's.
 */
export function faceBaseWeights(face, sex = face?.sex) {
  if (face?.bases) return wholeBaseWeights(face.bases);
  const set = faceSetOf(face?.photo);
  return set ? baseWeightsFor(set, faceSexOf(sex)) : presetBaseWeights(face?.preset, sex);
}

/** `bases` as a face keeps them ({ base: share }, the bases there are, none below zero, at least one above), or null. */
function faceCleanBases(bases) {
  if (!bases || typeof bases !== 'object') return null;
  const kept = Object.fromEntries(FACE_BASES.map((base) => [base, Math.max(0, Number(bases[base]) || 0)]).filter(([, share]) => share > 0));
  return Object.keys(kept).length ? kept : null;
}

/** A face that is nothing but sliders ({ slider: value }: a reference face's own shape, facebases.js FACE_SHAPE_SLIDERS), for a sex. */
export const faceOfSliders = (sliders, sex = 'male') => normalizeFace({ sex, sliders });

/** A preset's own face for a sex: every slider at neutral (its head is the preset's own mix of the bases), its surface. */
export function defaultFace(presetId = FACE_DEFAULT_PRESET, sex = 'male') {
  const id = facePresetOf(presetId);
  const sliders = Object.fromEntries(FACE_SHAPE_IDS.map((name) => [name, FACE_SLIDER_RANGE.neutral]));
  sliders.ethnicity = sliderForPreset(id);
  return { version: FACE_SCHEMA_VERSION, preset: id, photo: null, sex: faceSexOf(sex), sliders, surface: { ...ETHNICITY_PRESETS[id].surface }, makeup: noMakeup() };
}

/** The preset a face set belongs to (the first that names it first, else the first that names it at all). */
export function presetForSet(setId) {
  return FACE_PRESET_ORDER.find((id) => ETHNICITY_PRESETS[id].regions[0] === setId) ?? FACE_PRESET_ORDER.find((id) => ETHNICITY_PRESETS[id].regions.includes(setId)) ?? FACE_DEFAULT_PRESET;
}

/**
 * A face wearing one of the photo faces (`faceId`, facecatalog.js): its `photo` set, and its preset that face's set's
 * (the sliders a player has moved stay where they are: a preset has none of its own).
 */
export function setPhotoFace(face, faceId) {
  const clean = normalizeFace(face);
  const set = faceSetOf(faceId);
  if (!set) return { ...clean, photo: null };
  const preset = ETHNICITY_PRESETS[clean.preset].regions.includes(set) ? clean.preset : presetForSet(set);
  const out = preset === clean.preset ? clean : { ...clean, preset, sliders: { ...clean.sliders, ethnicity: sliderForPreset(preset) } };
  out.photo = faceId;
  return out;
}

/**
 * A clean face from whatever was saved or handed in: every slider present, whole and within 0..255, the preset one there is
 * (a named preset wins over the ethnicity slider; with neither, the default), its makeup clean (none if it has none),
 * unknown fields dropped. A slider missing is neutral, so a face saved before a slider was added keeps its look. `bases`
 * (the face's own mix of the base heads) is kept if it names any.
 */
export function normalizeFace(json) {
  const source = json && typeof json === 'object' ? json : {};
  const given = source.sliders && typeof source.sliders === 'object' ? source.sliders : {};
  const id = ETHNICITY_PRESETS[source.preset] ? source.preset : given.ethnicity !== undefined ? presetForSlider(given.ethnicity) : FACE_DEFAULT_PRESET;
  const face = defaultFace(id, source.sex);
  // (The photo face it wears: kept only if it is one of the catalogue's.)
  if (faceSetOf(source.photo)) face.photo = source.photo;
  for (const name of FACE_SHAPE_IDS) if (name !== 'ethnicity' && given[name] !== undefined) face.sliders[name] = faceClampSlider(given[name]);
  const surface = source.surface && typeof source.surface === 'object' ? source.surface : {};
  for (const name of FACE_SURFACE_IDS) if (surface[name] !== undefined) face.surface[name] = faceClampSlider(surface[name]);
  // Its makeup (makeup.js): a face saved before makeup was added, or with none, wears none.
  face.makeup = normalizeMakeup(source.makeup);
  const bases = faceCleanBases(source.bases);
  if (bases) face.bases = bases;
  return face;
}

/** A slider's value on a face, wherever it is kept (`face.sliders` or `face.surface`). */
export function getSlider(face, id) {
  return FACE_SURFACE_IDS.includes(id) ? face.surface[id] : face.sliders[id];
}

/**
 * A face with one slider set (a new face; the one given is left as it was). The ethnicity slider loads its preset: the
 * own face and surface (no `photo`), the sex and the makeup kept.
 */
export function setSlider(face, id, value) {
  const clean = normalizeFace(face);
  if (id === 'ethnicity') return { ...defaultFace(presetForSlider(value), clean.sex), makeup: clean.makeup };
  if (FACE_SURFACE_IDS.includes(id)) clean.surface[id] = faceClampSlider(value);
  else if (FACE_SHAPE_IDS.includes(id)) clean.sliders[id] = faceClampSlider(value);
  return clean;
}

/** A slider's departure from neutral as a share: -1 at 0, 0 at 128, +1 at 255 (a hair under: 127 steps up, 128 down). */
export const sliderOffset = (value) => (value - FACE_SLIDER_RANGE.neutral) / (FACE_SLIDER_RANGE.neutral - FACE_SLIDER_RANGE.min);

// How far a random face strays from its preset, in slider steps (the most any one slider moves): 40 keeps a rolled face a
// believable person of its group (the solver's features move about a third of their full throw); the macros move less, or
// every roll would be an old man or a caricature.
const FACE_RANDOM = { spread: 40, macro: 18, surface: 14 };

/** A draw in -1..1, likelier near 0 (two uniform draws' difference: a triangle), from `rng` (0..1). */
const faceTriangleDraw = (rng) => rng() - rng();

/**
 * A random face: a preset and a sex (`opts.preset`, `opts.sex`, else drawn), its sliders faceStrayed from the preset's own face by
 * up to `opts.spread` steps (the macros and the surface by less). `rng`: a function giving 0..1 (Math.random's shape).
 */
export function randomFace(rng = Math.random, opts = {}) {
  const id = ETHNICITY_PRESETS[opts.preset] ? opts.preset : FACE_PRESET_ORDER[Math.min(FACE_PRESET_ORDER.length - 1, Math.floor(rng() * FACE_PRESET_ORDER.length))];
  const sex = opts.sex ? faceSexOf(opts.sex) : rng() < 0.5 ? 'female' : 'male';
  const spread = opts.spread ?? FACE_RANDOM.spread;
  return faceStrayed(defaultFace(id, sex), { shape: spread, macro: Math.min(spread, opts.macro ?? FACE_RANDOM.macro), surface: Math.min(spread, opts.surface ?? FACE_RANDOM.surface) }, rng);
}

/** A face with every slider moved by up to its kind's reach (steps), from `rng`. */
function faceStrayed(face, reach, rng) {
  const out = normalizeFace(face);
  for (const entry of FACE_SLIDERS) {
    if (entry.kind === 'preset') continue;
    const most = reach[entry.kind] ?? 0;
    const moved = faceClampSlider(getSlider(out, entry.id) + faceTriangleDraw(rng) * most);
    if (entry.kind === 'surface') out.surface[entry.id] = moved;
    else out.sliders[entry.id] = moved;
  }
  return out;
}

/**
 * `n` faces near `face` (a grid of variations to pick from): the same preset and sex, no slider further than `spread` steps
 * from the given face's.
 */
export function similarFaces(face, n = 9, spread = 12, rng = Math.random) {
  const reach = { shape: spread, macro: spread, surface: spread };
  return Array.from({ length: n }, () => faceStrayed(face, reach, rng));
}

/** A face as text, and back (a clean face whatever the text held; the default face for text that is not JSON). */
export const faceToJSON = (face) => JSON.stringify(normalizeFace(face));
export function faceFromJSON(text) {
  try {
    return normalizeFace(JSON.parse(text));
  } catch {
    return defaultFace();
  }
}

/** A key for a face's shape (its preset, photo face, sex, shape sliders and own mix of the bases): two faces alike in it have the same head. */
export const faceShapeKey = (face) => `${face.preset}|${face.photo ?? ''}|${face.sex}|${FACE_SHAPE_IDS.map((id) => face.sliders[id]).join(',')}|${face.bases ? FACE_BASES.map((base) => face.bases[base] ?? 0).join(',') : ''}`;

// The skin's surface sliders as the numbers the shader takes. Each is its stock value at 128 and runs well past a real skin's
// at the ends (the user's call, 2026-11-28: the range is not clamped to the realistic).
export const FACE_SURFACE = {
  // The relief's strength: the square of the slider's share of neutral, none at 0, the map's own at 128, four times at 255.
  normalPower: 2,
  // The skin's brightness: halved or doubled for each `toneStops`-th of the range from neutral (255 is 1.5 stops darker, 0
  // 1.5 lighter, short of white: the lightest channel is held at 1).
  toneStops: 1.5,
  // Roughness: a share of the map's own, none (wet) at 0, twice at 255 (the shader holds it at 1).
  // Luster: the skin's specular reflectance over its stock 4 %, squared as the relief is: none at 0, sixteen percent at 255.
  lusterPower: 2,
};

/** The surface sliders as shader numbers: { strength, blend (-1..1), tone (brightness factor), roughness, luster }. */
export function surfaceValues(surface) {
  const share = (id) => (surface?.[id] ?? FACE_SLIDER_RANGE.neutral) / FACE_SLIDER_RANGE.neutral;
  return {
    strength: share('normalStrength') ** FACE_SURFACE.normalPower,
    blend: sliderOffset(surface?.normalBlend ?? FACE_SLIDER_RANGE.neutral),
    tone: 2 ** (-FACE_SURFACE.toneStops * sliderOffset(surface?.skinTone ?? FACE_SLIDER_RANGE.neutral)),
    roughness: share('roughness'),
    luster: share('luster') ** FACE_SURFACE.lusterPower,
  };
}

/** A skin colour ([r, g, b], 0..1) made lighter or darker by a tone factor, its hue kept, no channel past 1. */
export function tonedSkin(rgb, tone) {
  const scale = Math.min(tone, 1 / Math.max(rgb[0], rgb[1], rgb[2], 1e-6));
  return rgb.map((value) => value * scale);
}
