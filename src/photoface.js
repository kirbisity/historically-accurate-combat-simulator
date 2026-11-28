// Photo faces: a head drawn from a photographed face, with a normal map for
// its relief and a roughness map, in place of the drawn anime eyes, brows and
// mouth. On unless the page is opened with #faces=off (the drawn faces).
//
// The faces are the face sets' portraits (facecatalog.js: 29 peoples, four men
// and four women each, AI-generated, none a real person): each is laid offline
// (tools/photofaces/, its README) on one canonical cylindrical atlas
// (PHOTO_ATLAS: the face at the middle, the eyes, lip line and chin at fixed
// places, the back of the head at both edges), the rest of the head filled
// from its own skin, its light flattened, hair, cloth and beard taken out, and
// its colour stored relative to its own cheeks: the game multiplies it by the
// fighter's skin, so face and body match. Each has a normal map of its fine
// relief too (creases, lips, brow hairs), laid over the head model's own.
// One set of texture coordinates on the head (photohead.js) fits every face.
//
// Who gets which face: faceregions.js (by culture and kit, or the fighter's
// own `faceRegion`) gives his origin's set, and a face of it is dealt by a
// seed, with his skin and proportions jittered a little.
//
// The maps are in assets/faces/ (PHOTO_FACES.base), each face's fetched when a
// fighter first wears it (a battle loads only the faces its fighters wear,
// and only for the heads drawn in full: a crowd's are painted from the
// manifest's thumbnails); the single-file bundle carries them as data URLs
// (PHOTO_FACE_EMBED), decoded only when worn. Missing, the heads stay drawn.

/* global THREE */
import { hasOrigin, nearestRegion, regionGroup, regionShape, regionsFor, REGION_DETAIL, toneShift } from './faceregions.js';
import { FACE_SETS, faceIdSex } from './facecatalog.js';
import { luminance, shadeColor } from './skintones.js';
import { SCALP_GLSL } from './photohair.js';
import { PHOTO_HEAD } from './photohead.js';
import { NECK_JOIN } from './basebody.js';
import { ETHNICITY_PRESETS, faceToJSON, normalizeFace, surfaceValues, tonedSkin } from './facecustom/schema.js';

/**
 * Where the landmarks sit in the atlas: u from the face's centre (eyes, ears); rows from the crown (eye line, lip line, chin, and
 * about where a hairline is: `hairlineRow`, put on the head at `hairlineAt` of the way from the middle up to the crown, by angle).
 * `eyeHalf`: an eye's half-width (u) and half-height (v), for the blink.
 */
export const PHOTO_ATLAS = { eyeU: 0.0668, earU: 0.258, eyeRow: 0.44, mouthRow: 0.70, chinRow: 0.88, mouthShare: 0.56, chinT: 0.95, hairlineRow: 0.22, hairlineAt: 0.36, eyeHalf: [0.027, 0.013] };

export const PHOTO_FACES = {
  base: 'assets/faces/',
  // How much a fighter varies about his face: his skin's brightness and warmth, his face's width and the height of his eyes and
  // mouth (atlas rows), how much of his set's shape tendencies he has, his own jitter of them, and the measured nose's share.
  vary: { bright: 0.06, warm: 0.03, width: 0.06, eyeRow: 0.008, mouthRow: 0.012, region: 0.8, shape: 0.25, measured: 0.35 },
  // The face's ambient light, scaled (setPhotoFill, env config.js faceFill). 1: the head is lit as the body is. At 1.8
  // (and the open air's 1.5), with the scatter below on the head alone, a head stood paler and warmer than the neck under
  // it: the albedos at the join are the same (lowest eighth of the head against the neck's top, a man and a woman of BMI
  // 22: within 1 % in red, 3 to 4 % in green and blue), so the difference was all light; the face 1.4 times the chest's
  // brightness in the field at 1.5, within 6 % with the fill at 1 and the scatter on both.
  fill: 1,
  // Skin lets a light through it: the sun's light reaches this far past where a surface turns from it (as a share of the
  // turn: lit to a cosine of -scatter), the whole no brighter for it (the lit side gives up what the turned side gains).
  // Approximate, set by eye against the men's brow: its underside, turned just past the sun (the sockets are 8 to 9 mm
  // deep under it), was a fifth of the cheek's light and a brown mask over the eyes; it is a third of it at 0.5. The same
  // light on the body's skin (skinScatter): skin is one tissue, and on the head alone it warmed the face turned from the sun.
  scatter: 0.5,
  normalScale: 1,
  // A made face (facecustom/): the painted detail a dealt face draws by lot, at about the middle of its lot (freckles on those
  // peoples who freckle, a few moles, a light skin's ruddiness), fixed, so a face is the same face every time it is built.
  custom: { freckles: 0.3, moles: 0.006, redness: 0.4 },
  // How much of each face's own fine relief (its -normal.png, from its photo) is laid over the head model's relief map.
  fineRelief: 1,
  // A face whose photo has a beard or moustache in it (manifest `beard`: tools/photofaces/ft_build.py BEARDED): the share of
  // the shader's own stubble painted over it (the photo's is there already).
  beardStubble: 0.3,
};

const photoManifest = { faces: null, neutral: 0.8, thumb: [32, 16] };
/** The origins (face sets) there are faces of for a sex (the character creator's origins), or null: photo faces off, or not loaded yet. */
export function photoFaceRegions(sex) {
  if (!photoFacesOn() || !photoManifest.faces) return null;
  return photoSetsOf(sex === 'female' ? 'female' : 'male');
}

/** A face's manifest entry ({ sex, set, slot, skin, hair, thumb, ... }), or null: not loaded, or no such face. */
export const photoFaceEntry = (faceId) => photoManifest.faces?.[faceId] ?? null;

const photoTextures = new Map();
let photoWanted = null;
let photoLoading = null;

/** Whether heads are drawn from photos: on, unless the URL says #faces=off (the drawn faces); the harness may set it. */
export function photoFacesOn() {
  if (photoWanted === null) {
    const hash = typeof location === 'undefined' ? '' : location.hash.replace(/^#/, '');
    photoWanted = new URLSearchParams(hash).get('faces') !== 'off';
  }
  // (The base body's neck is shaped to the head it meets.)
  NECK_JOIN.photoHead = photoWanted;
  return photoWanted;
}

// The single-file bundle (tools/bundle.js) fills this with the maps as data URLs, by file name; the page served from the
// repository fetches them from PHOTO_FACES.base.
const PHOTO_FACE_EMBED = null;
/** Where a face file is read from: the bundle's data URL, or the folder. */
const photoFile = (file) => PHOTO_FACE_EMBED?.[file] ?? `${PHOTO_FACES.base}${file}`;
/** Where one of the faces' files is (the customiser's picker's thumbnails, picker.jpg: tools/photofaces/ft_picker.py). */
export const photoFaceFile = (file) => photoFile(file);

/** Turn photo faces on or off (the next heads built follow it); loads the manifest on the way on. */
export function setPhotoFaces(on) {
  photoWanted = Boolean(on);
  NECK_JOIN.photoHead = photoWanted;
  return photoWanted ? loadPhotoFaces() : Promise.resolve(0);
}

/** Load the faces' manifest (once): which faces there are, their skin and hair, a thumbnail each; resolves to how many. */
export function loadPhotoFaces() {
  // (With the head-shape module, where it is fetched, so the first faces cast have their heads' bases.)
  photoLoading ??= Promise.all([loadHeadBases(), fetch(photoFile('manifest.json')).then((answer) => (answer.ok ? answer.json() : null)).catch(() => null)]).then(([, data]) => {
    if (!data) return 0;
    photoManifest.neutral = data.neutral;
    photoManifest.thumb = data.thumb;
    photoManifest.faces = Object.fromEntries(Object.entries(data.faces).map(([key, face]) => {
      const bytes = Uint8Array.from(atob(face.thumb), (char) => char.charCodeAt(0));
      return [key, { key, ...face, thumb: bytes }];
    }));
    return Object.keys(photoManifest.faces).length;
  });
  return photoLoading;
}

function photoTexture(file) {
  if (photoTextures.has(file)) return photoTextures.get(file).texture;
  const texture = new THREE.TextureLoader().load(photoFile(file), (loaded) => {
    const entry = photoTextures.get(file);
    if (entry) entry.bytes = Math.round(loaded.image.width * loaded.image.height * 4 * (4 / 3));
  });
  texture.wrapS = THREE.RepeatWrapping;
  texture.anisotropy = 4;
  photoTextures.set(file, { texture, bytes: 0 });
  return texture;
}

/** What the loaded maps cost on the GPU (RGBA8 with mipmaps): each face's and all together (bytes). */
export function photoFaceStats() {
  const faces = {};
  let shared = 0;
  let total = 0;
  for (const [file, { bytes }] of photoTextures) {
    const face = /^(.*)-(albedo\.jpg|normal\.png)$/.exec(file);
    if (face) faces[face[1]] = (faces[face[1]] ?? 0) + bytes;
    else shared += bytes;
    total += bytes;
  }
  const pending = [...photoTextures.values()].filter(({ bytes }) => bytes === 0).length;
  return { faces: Object.keys(faces).length, perFace: faces, shared, total, pending, available: photoManifest.faces ? Object.keys(photoManifest.faces).length : 0 };
}

/** A small photoSeeded generator (mulberry32). */
function photoSeeded(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}
const photoHash = (text) => [...String(text ?? '')].reduce((hash, char) => (Math.imul(hash, 31) + char.charCodeAt(0)) >>> 0, 2166136261);

const photoCasts = new WeakMap();
let photoCastCount = 0;
/** Start a fight's casting: its fighters are seeded 0, 1, 2, ... in the order they are built, so a fight looks the same each time. */
export function resetPhotoCasting() {
  photoCastCount = 0;
}

/**
 * The face a fighter is drawn with (the same for the same inputs, every time it is asked), or null (photo faces off, the manifest
 * not loaded, a machine or an ape). `{ id, faceId, set, sex, face, skin, hair, jitter, shape, detail, headBase }`: his own
 * (`look.faceId`, one of facecatalog.js's of his sex) or one face of his origin's set (faceregions.js regionsFor: his own, his kit's, his skin tone's; one set of them, then one of its four faces of
 * his sex, each as likely: the master sheets' pick no likelier than the rest), his skin colour (the face's maps are relative to
 * it; its photo's, a little jittered), his hair's (greying with age), the jitter of his proportions, his head's shape (his
 * set's tendencies, faceregions.js, and the face's measured nose), the detail the shader paints (stubble, freckles, moles,
 * redness, age lines), and the head's base shape for this face where the game has one (castHeadBase).
 * The draws are from a generator seeded by his name and his place in the fight's casting (resetPhotoCasting), never from the
 * simulation's random stream: the look of a fight never changes how it is fought.
 */
export function photoFaceFor(inputs, outfitRegion = null) {
  if (!photoFacesOn() || !photoManifest.faces) return null;
  if (!hasOrigin(inputs)) return null;
  // A made face (`look.faceCustom`, facecustom/schema.js) is cast from its own face (or its preset's), not dealt one. (It takes
  // its turn in the fight's count all the same, so the men built after it are dealt the faces they always were.)
  if (inputs.look?.faceCustom) {
    const key = faceToJSON(inputs.look.faceCustom);
    const had = photoCustomCasts.get(inputs);
    if (had?.key === key) return had.cast;
    photoCastCount += 1;
    const cast = customPhotoCast(inputs.look.faceCustom, { sex: inputs.sex, name: inputs.name, age: inputs.age, bodyFat: inputs.bodyFat, facialHair: inputs.look?.facialHair });
    photoCustomCasts.set(inputs, { key, cast });
    return cast;
  }
  if (photoCasts.has(inputs)) return photoCasts.get(inputs);
  const sex = inputs.sex === 'female' ? 'female' : 'male';
  const available = photoSetsOf(sex);
  const random = photoSeeded(photoHash(inputs.name) + photoCastCount * 7919);
  photoCastCount += 1;
  const sets = regionsFor(inputs, outfitRegion).map((region) => nearestRegion(region, available));
  const dealtSet = sets[Math.floor(random() * sets.length) % sets.length];
  const faces = photoFacesOf(dealtSet, sex);
  const dealt = faces[Math.floor(random() * faces.length) % faces.length];
  // (A fighter may name his own face, `look.faceId`: a character who is always the same person. The draws are made all the
  // same, so the rest of his casting is what it would be.)
  const own = inputs.look?.faceId;
  const faceId = own && photoManifest.faces[own] && faceIdSex(own) === sex ? own : dealt;
  const set = photoManifest.faces[faceId].set;
  const face = photoManifest.faces[faceId];
  const vary = PHOTO_FACES.vary;
  const skin = new THREE.Color(face.skin);
  const hsl = skin.getHSL({});
  skin.setHSL(hsl.h + (random() - 0.5) * 2 * vary.warm * 0.1, hsl.s * (1 + (random() - 0.5) * 2 * vary.warm), hsl.l * (1 + (random() - 0.5) * 2 * vary.bright));
  // An origin chosen with a lighter or darker skin than its own (faceregions.js toneShift): the photo's skin made lighter or
  // darker by the ratio of the two shades' brightness, its hue kept, so it stays this face's skin, a shade off. (Not the ratio
  // channel by channel: the ladder's tones differ in hue too, and a yellow tone over a pink one turned a light Korean pink.)
  // (No draw from `random`: the rest of his casting is the same whatever his tone.)
  const shift = toneShift(inputs);
  if (shift) {
    const ratio = luminance(shadeColor(shift.to)) / luminance(shadeColor(shift.from));
    const scale = Math.min(ratio, 1 / Math.max(skin.r, skin.g, skin.b, 1e-6));
    skin.setRGB(skin.r * scale, skin.g * scale, skin.b * scale);
  }
  const age = inputs.age ?? 30;
  const grey = Math.min(1, Math.max(0, (age - 42) / 30)) * 0.75;
  const hair = new THREE.Color(face.hair).lerp(new THREE.Color(0x9a958e), grey);
  const jitter = { width: (random() - 0.5) * 2 * vary.width, eyeRow: (random() - 0.5) * 2 * vary.eyeRow, mouthRow: (random() - 0.5) * 2 * vary.mouthRow };
  // The head's shape: the set's tendencies, the face's own nose, his own jitter.
  const tendencies = regionShape(set);
  const shape = {};
  for (const name of PHOTO_SHAPE_KEYS) {
    let value = tendencies[name] ?? 0;
    if (name === 'noseWidth') value = value * (1 - vary.measured) + (face.measured?.noseWidth ?? 0) * vary.measured;
    shape[name] = value * vary.region + (random() - 0.5) * 2 * vary.shape;
  }
  // What the shader paints: stubble by the people and age (and full where he wears a beard), freckles on fair skin of freckled
  // peoples, a few moles, ruddiness on light skin, age lines.
  const light = Math.min(1, Math.max(0, (skin.getHSL({}).l - 0.45) / 0.25));
  const facialHair = inputs.look?.facialHair ?? 'none';
  const beardy = (REGION_DETAIL.beard[regionGroup(set)] ?? 0.5) * (0.6 + 0.4 * Math.min(1, age / 35));
  const detail = {
    seed: random() * 100,
    stubble: sex === 'male' ? Math.min(1, (facialHair === 'none' ? 0.25 + 0.35 * random() : 0.85) * beardy * (facialHair === 'none' ? 1 : 1.4)) * (face.beard ? PHOTO_FACES.beardStubble : 1) : 0,
    freckles: (REGION_DETAIL.freckles[set] ?? 0) * light * (random() < 0.6 ? 0.3 + 0.7 * random() : 0),
    moles: 0.002 + 0.01 * random(),
    redness: light * (0.25 + 0.4 * random()),
    wrinkles: Math.min(1, Math.max(0, (age - 35) / 35, ((inputs.bodyFat ?? 0.15) - 0.25) * 1.2)),
  };
  const cast = { id: faceId, faceId, set, sex, face, skin: `#${skin.getHexString()}`, hair: `#${hair.getHexString()}`, jitter, shape, detail, age };
  cast.headBase = castHeadBase(cast);
  photoCasts.set(inputs, cast);
  return cast;
}
const photoCustomCasts = new WeakMap();

/** The sets with faces of a sex in the manifest (the origins a creator offers). */
function photoSetsOf(sex) {
  return Object.keys(FACE_SETS).filter((set) => photoFacesOf(set, sex).length);
}
/** A set's faces of a sex that the manifest has. */
function photoFacesOf(set, sex) {
  return (FACE_SETS[set]?.faces[sex] ?? []).filter((id) => photoManifest.faces?.[id]);
}

/**
 * The face a made face wears (facecustom/schema.js `photo`): its own if it names one the manifest has, the one of its set and
 * number for the other sex if the face was made for the other (a made face may be worn by a fighter of either), else its
 * preset's first set's pick (the master sheets' face of that people). Null with no faces loaded.
 */
export function customFaceId(face, sex) {
  if (!photoManifest.faces) return null;
  const own = face.photo && photoManifest.faces[face.photo] ? face.photo : null;
  if (own && faceIdSex(own) === sex) return own;
  if (own) {
    const twin = own.replace(/-[mw](\d)$/, `-${sex === 'female' ? 'w' : 'm'}$1`);
    if (photoManifest.faces[twin]) return twin;
  }
  const available = photoSetsOf(sex);
  const set = nearestRegion(ETHNICITY_PRESETS[face.preset].regions[0], available);
  const pick = FACE_SETS[set]?.picks?.[sex];
  return pick && photoManifest.faces[pick] ? pick : photoFacesOf(set, sex)[0] ?? null;
}

/**
 * The cast of a made face (facecustom/schema.js): its face (customFaceId), its skin at the face's tone, its set's own head
 * shape with nothing dealt at random (the sliders are the fighter's own departures: facecustom/solver.js), and the detail a
 * man of that people and age is painted with. The same for the same face, every time. Null as photoFaceFor's is.
 * `who`: { sex, name (seeds the freckles' and stubble's lay), age, bodyFat, facialHair }.
 */
export function customPhotoCast(faceInput, who = {}) {
  if (!photoFacesOn() || !photoManifest.faces) return null;
  const face = normalizeFace(faceInput);
  const sex = (who.sex ?? face.sex) === 'female' ? 'female' : 'male';
  const faceId = customFaceId(face, sex);
  if (!faceId) return null;
  const entry = photoManifest.faces[faceId];
  const set = entry.set;
  const tone = surfaceValues(face.surface).tone;
  const base = new THREE.Color(entry.skin);
  const skin = new THREE.Color(...tonedSkin([base.r, base.g, base.b], tone));
  const age = who.age ?? 30;
  const grey = Math.min(1, Math.max(0, (age - 42) / 30)) * 0.75;
  const hair = new THREE.Color(entry.hair).lerp(new THREE.Color(0x9a958e), grey);
  const tendencies = regionShape(set);
  const shape = Object.fromEntries(PHOTO_SHAPE_KEYS.map((name) => [name, (tendencies[name] ?? 0) * PHOTO_FACES.vary.region]));
  const random = photoSeeded(photoHash(`${who.name ?? ''}|${faceId}`));
  const light = Math.min(1, Math.max(0, (skin.getHSL({}).l - 0.45) / 0.25));
  const facialHair = who.facialHair ?? 'none';
  const beardy = (REGION_DETAIL.beard[regionGroup(set)] ?? 0.5) * (0.6 + 0.4 * Math.min(1, age / 35));
  const detail = {
    seed: random() * 100,
    stubble: sex === 'male' ? Math.min(1, (facialHair === 'none' ? 0.4 : 0.85) * beardy * (facialHair === 'none' ? 1 : 1.4)) * (entry.beard ? PHOTO_FACES.beardStubble : 1) : 0,
    freckles: (REGION_DETAIL.freckles[set] ?? 0) * light * PHOTO_FACES.custom.freckles,
    moles: PHOTO_FACES.custom.moles,
    redness: light * PHOTO_FACES.custom.redness,
    wrinkles: Math.min(1, Math.max(0, (age - 35) / 35, ((who.bodyFat ?? 0.15) - 0.25) * 1.2)),
  };
  const cast = { id: faceId, faceId, set, sex, face: entry, skin: `#${skin.getHexString()}`, hair: `#${hair.getHexString()}`, jitter: { width: 0, eyeRow: 0, mouthRow: 0 }, shape, detail, age, tone, custom: face };
  cast.headBase = castHeadBase(cast);
  return cast;
}
const PHOTO_SHAPE_KEYS = ['noseBridge', 'noseWidth', 'brow', 'cheekbone', 'cheekWidth', 'socket', 'lidFold', 'lips', 'jaw', 'chin', 'faceLength', 'cephalic'];

// The head's base shape for a face, from the head-shape module (src/facebases.js `shapeForCast(cast)`, keyed on the cast's
// `set`, `faceId` and `sex`) when the game has one; null without it (the head is built from `shape` alone). The bundle is one
// scope, so the function is simply there or not; served as modules it is fetched once (photoFacesReady waits for it).
// (Looked up when first asked, not as this file loads: the module may come after this one in the bundle.)
let photoHeadBases;
let photoHeadBasesLoading = null;
function loadHeadBases() {
  if (PHOTO_FACE_EMBED || typeof window === 'undefined' || typeof shapeForCast === 'function') return Promise.resolve(null); // eslint-disable-line no-undef
  photoHeadBasesLoading ??= import('./facebases.js').then((module) => (photoHeadBases = module.shapeForCast ?? null)).catch(() => (photoHeadBases = null));
  return photoHeadBasesLoading;
}
/** The head's base shape for a cast (the head-shape module's), or null. */
export function castHeadBase(cast) {
  if (photoHeadBases === undefined && typeof shapeForCast === 'function') photoHeadBases = shapeForCast; // eslint-disable-line no-undef
  return typeof photoHeadBases === 'function' ? photoHeadBases(cast) ?? null : null;
}

const PHOTO_SHADER_HEAD = `
uniform sampler2D faceFine;
uniform float faceFineGain;
uniform sampler2D faceDetail;
uniform sampler2D faceWrinkleMap;
uniform sampler2D facePores;
uniform float faceLid;
uniform float faceSeed;
uniform float faceStubble;
uniform float faceFreckles;
uniform float faceMoles;
uniform float faceRedness;
uniform float faceWrinkles;
uniform float faceFill;
uniform vec3 faceHairTint;
uniform float faceHairline;
uniform float faceTemple;
uniform float faceSideburn;
uniform float faceHairNape;
uniform float faceHairDensity;
uniform float faceCrown;
uniform float faceHairSeed;
uniform float faceBeard;
uniform float faceMustache;
float faceHash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
${SCALP_GLSL}`;

/**
 * The head's material for a face: lit (standard), the face's albedo with the fighter's detail painted over it (shared masks:
 * detail.png, wrinkles.png, pores.png; tools/photofaces/ft_shared.py), the head model's relief map with the face's own fine
 * relief (its -normal.png, PHOTO_FACES.fineRelief), age lines and pores over it, the shared roughness map, the body's marks and the face's shadow per vertex (photohead.js), a blink (the eyelids drawn
 * down over the eyes: `userData.lid`, 0 open to 1 shut), a fill on the face's ambient light (PHOTO_FACES.fill) and the sun's
 * light let a way through the skin (PHOTO_FACES.scatter). Its colour is the fighter's skin (over the atlas' neutral). In a crowd
 * (`painted`) its colours are per vertex instead (paintFromFace).
 */
export function photoSkinMaterial(cast, { painted = false, hair: hairColour = null } = {}) {
  const colour = new THREE.Color(cast.skin).multiplyScalar(1 / photoManifest.neutral);
  if (painted) {
    const material = new THREE.MeshLambertMaterial({ color: 0xffffff, vertexColors: true });
    material.userData.photoFace = cast.id;
    return material;
  }
  const material = new THREE.MeshStandardMaterial({
    color: colour,
    map: photoTexture(`${cast.faceId}-albedo.jpg`),
    // (On the head model its own relief, baked over its lattice (tools/blender/head/grid.py), and the face's fine relief laid over
    // it in the shader; on the drawn head the face's alone.)
    normalMap: photoTexture(PHOTO_HEAD.model.on ? `relief-${cast.sex}.png` : `${cast.faceId}-normal.png`),
    roughnessMap: photoTexture('rough.png'),
    roughness: 1,
    metalness: 0,
    vertexColors: true,
  });
  material.normalScale.set(PHOTO_FACES.normalScale, PHOTO_FACES.normalScale);
  // (The head model's map is baked in its lattice's own tangents, which its meshes carry: headlattice.js gridTangents.)
  material.vertexTangents = PHOTO_HEAD.model.on;
  const pores = photoTexture('pores.png');
  pores.wrapT = THREE.RepeatWrapping;
  const skin = new THREE.Color(cast.skin);
  // (The painted scalp's colour: the fighter's own hair colour when the head gives one, else the photo's.)
  const hair = new THREE.Color(hairColour ?? cast.hair);
  const tint = new THREE.Vector3(...['r', 'g', 'b'].map((c) => Math.min(1, Math.max(0.12, hair[c] / Math.max(0.05, skin[c])))));
  const d = cast.detail;
  const uniforms = {
    faceFine: { value: photoTexture(`${cast.faceId}-normal.png`) }, faceFineGain: { value: PHOTO_HEAD.model.on ? PHOTO_FACES.fineRelief : 0 }, faceLid: { value: 0 },
    faceDetail: { value: photoTexture('detail.png') }, faceWrinkleMap: { value: photoTexture('wrinkles.png') }, facePores: { value: pores },
    faceSeed: { value: d.seed }, faceStubble: { value: d.stubble }, faceFreckles: { value: d.freckles }, faceMoles: { value: d.moles },
    faceRedness: { value: d.redness }, faceWrinkles: { value: d.wrinkles }, faceFill: { value: PHOTO_FACES.fill }, faceHairTint: { value: tint },
    // The painted scalp and beard (photohair.js photoScalp; face.js sets them once the style is known): bald until then.
    faceHairline: { value: 0.2 }, faceTemple: { value: 0 }, faceSideburn: { value: 0.5 }, faceHairNape: { value: 0.64 }, faceHairDensity: { value: 0 },
    faceCrown: { value: 0 }, faceHairSeed: { value: 0 }, faceBeard: { value: 0 }, faceMustache: { value: 0 },
  };
  const [eyeHalfU, eyeHalfV] = PHOTO_ATLAS.eyeHalf;
  const lidTone = (photoManifest.neutral * 0.92).toFixed(3);
  const normals = THREE.ShaderChunk.normal_fragment_maps.replace('vec3 mapN = texture2D( normalMap, vUv ).xyz * 2.0 - 1.0;', `vec3 mapN = texture2D( normalMap, vUv ).xyz * 2.0 - 1.0;
	vec4 faceMask = texture2D( faceDetail, vUv );
	mapN.xy += ( texture2D( faceFine, vUv ).xy * 2.0 - 1.0 ) * faceFineGain;
	mapN.xy += ( texture2D( faceWrinkleMap, vUv ).xy * 2.0 - 1.0 ) * faceWrinkles * 0.2;
	mapN.xy += ( texture2D( facePores, vUv * vec2( 40.0, 20.0 ) ).xy * 2.0 - 1.0 ) * 0.5 * faceMask.a;
	float scalpN = faceScalp( vUv );
	mapN.x += ( faceNoise( vec2( vUv.x * 900.0, ( 1.0 - vUv.y ) * 45.0 + faceHairSeed ) ) - 0.5 ) * 1.2 * scalpN;`);
  const lights = scatteredLights();
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <map_pars_fragment>', `#include <map_pars_fragment>${PHOTO_SHADER_HEAD}`)
      .replace('#include <map_fragment>', `vec4 texelColor = texture2D(map, vUv);
texelColor = mapTexelToLinear(texelColor);
vec4 faceArea = texture2D(faceDetail, vUv);
// Skin grain; ruddy nose and cheeks; stubble (dots of the hair's colour over a shadow of it); freckles; moles; age lines.
texelColor.rgb *= 1.0 + (texture2D(facePores, vUv * vec2(40.0, 20.0)).b - 0.5) * 0.12 * faceArea.a;
texelColor.rgb = mix(texelColor.rgb, texelColor.rgb * vec3(1.05, 0.88, 0.88), faceArea.g * faceRedness);
float hairDot = step(0.5, faceHash(floor(vUv * vec2(1100.0, 550.0)) + faceSeed));
texelColor.rgb *= mix(vec3(1.0), faceHairTint, faceArea.r * faceStubble * (0.3 + 0.55 * hairDot));
vec2 freckleCell = vUv * vec2(560.0, 280.0);
float freckle = step(faceHash(floor(freckleCell) + faceSeed * 1.7), 0.2) * smoothstep(0.42, 0.18, length(fract(freckleCell) - 0.5));
texelColor.rgb *= 1.0 - vec3(0.12, 0.17, 0.2) * freckle * faceFreckles * faceArea.a;
vec2 moleCell = vUv * vec2(110.0, 55.0);
float mole = step(faceHash(floor(moleCell) + faceSeed * 3.3), faceMoles) * smoothstep(0.2, 0.1, length(fract(moleCell) - 0.5));
texelColor.rgb *= 1.0 - vec3(0.45, 0.5, 0.5) * mole * faceArea.a;
texelColor.rgb *= 1.0 - faceArea.b * faceWrinkles * 0.1;
// The scalp's hair, painted to an irregular hairline (photohair.js), and a beard's or moustache's density under its cards.
float strandTone = faceNoise(vec2(vUv.x * 900.0, (1.0 - vUv.y) * 45.0 + faceHairSeed));
vec3 hairTone = faceHairTint * ${photoManifest.neutral.toFixed(3)} * (0.65 + 0.7 * strandTone);
texelColor.rgb = mix(texelColor.rgb, hairTone, faceScalp(vUv));
float beardCover = faceArea.r * clamp(faceBeard + faceMustache * step(1.0 - vUv.y, ${(PHOTO_ATLAS.mouthRow - 0.006).toFixed(3)}), 0.0, 1.0);
texelColor.rgb = mix(texelColor.rgb, hairTone, beardCover * (0.5 + 0.45 * step(0.45, faceHash(floor(vUv * vec2(1100.0, 550.0)) + faceSeed))));
// The eyelids: down over each eye from its top, as far as faceLid, in the skin's own neutral.
for (int side = -1; side <= 1; side += 2) {
  vec2 eye = vec2(0.5 + float(side) * ${PHOTO_ATLAS.eyeU.toFixed(4)}, ${(1 - PHOTO_ATLAS.eyeRow).toFixed(4)});
  vec2 d = (vUv - eye) / vec2(${(eyeHalfU * 1.25).toFixed(4)}, ${(eyeHalfV * 1.6).toFixed(4)});
  float shut = step(dot(d, d), 1.0) * step(1.0 - 2.0 * faceLid, d.y);
  texelColor.rgb = mix(texelColor.rgb, vec3(${lidTone}), shut * step(0.02, faceLid));
}
diffuseColor *= texelColor;`)
      .replace('#include <normal_fragment_maps>', normals)
      .replace('#include <lights_physical_pars_fragment>', lights)
      .replace('#include <lights_fragment_begin>', `#include <lights_fragment_begin>
#if defined( RE_IndirectDiffuse )
	irradiance *= faceFill;
#endif`);
  };
  // (The scalp's hairs are filtered by their size on screen: fwidth, core in WebGL 2, an extension in WebGL 1.)
  material.extensions = { derivatives: true };
  material.customProgramCacheKey = () => 'photoface5';
  material.userData.photoFace = cast.id;
  material.userData.lid = uniforms.faceLid;
  material.userData.fill = uniforms.faceFill;
  material.userData.scalp = uniforms;
  material.userData.faceTextures = [uniforms.faceFine.value, uniforms.faceDetail.value, uniforms.faceWrinkleMap.value, pores];
  return material;
}

/** The physical material's direct light with the sun let a way through the skin (PHOTO_FACES.scatter): its shader chunk. */
function scatteredLights() {
  const scatter = PHOTO_FACES.scatter.toFixed(3);
  return THREE.ShaderChunk.lights_physical_pars_fragment.replace('irradiance * BRDF_Diffuse_Lambert( material.diffuseColor )',
    `( PI * directLight.color * saturate( ( dot( geometry.normal, directLight.direction ) + ${scatter} ) / ( ( 1.0 + ${scatter} ) * ( 1.0 + ${scatter} ) ) ) ) * BRDF_Diffuse_Lambert( material.diffuseColor )`);
}

/**
 * The body's skin lit as the photo head is (PHOTO_FACES.scatter), so the two match across the neck: a standard material
 * patched (once; its other patches kept, run first). Returns the material.
 */
export function skinScatter(material) {
  if (!material?.isMeshStandardMaterial || material.onBeforeCompile?.skinScatter) return material;
  const previous = material.onBeforeCompile;
  const baseKey = material.customProgramCacheKey?.() ?? '';
  const patched = (shader, renderer) => {
    previous?.call(material, shader, renderer);
    shader.fragmentShader = shader.fragmentShader.replace('#include <lights_physical_pars_fragment>', scatteredLights());
  };
  patched.skinScatter = true;
  patched.previous = previous;
  material.onBeforeCompile = patched;
  // (three caches programs by onBeforeCompile's source text: keyed apart from the unpatched.)
  material.customProgramCacheKey = () => `${baseKey}|skinScatter${PHOTO_FACES.scatter}`;
  material.needsUpdate = true;
  return material;
}

/**
 * Paint a geometry's vertices from a face's thumbnail at their texture coordinates, times the skin and times
 * what the vertex colours already hold (the body's marks and the face's shadow): a crowd's heads.
 */
export function paintFromFace(geometry, cast) {
  const uv = geometry.attributes.uv;
  const [width, height] = photoManifest.thumb;
  const skin = new THREE.Color(cast.skin);
  const scale = 1 / (255 * photoManifest.neutral);
  const before = geometry.attributes.color;
  const sample = (u, v) => {
    const x = Math.min(width - 1, Math.max(0, Math.floor((((u % 1) + 1) % 1) * width)));
    const y = Math.min(height - 1, Math.max(0, Math.floor((1 - v) * height)));
    return (y * width + x) * 3;
  };
  const colours = new Float32Array(uv.count * 3);
  for (let index = 0; index < uv.count; index += 1) {
    const a = sample(uv.getX(index), uv.getY(index));
    for (let channel = 0; channel < 3; channel += 1) {
      const value = cast.face.thumb[a + channel];
      const mark = before ? before.array[index * 3 + channel] : 1;
      colours[index * 3 + channel] = Math.min(1, value * scale * [skin.r, skin.g, skin.b][channel] * mark);
    }
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colours, 3));
}

/** Let go of the maps no head in `root` (the scene) wears any more: a fight's faces are freed when the next one is built. */
export function releaseUnusedPhotoFaces(root) {
  const used = new Set();
  root.traverse((object) => {
    const material = object.material;
    if (!material?.userData?.photoFace) return;
    for (const texture of [material.map, material.normalMap, material.roughnessMap, ...(material.userData.faceTextures ?? [])]) if (texture) used.add(texture);
  });
  for (const [file, entry] of photoTextures) {
    if (used.has(entry.texture)) continue;
    entry.texture.dispose();
    photoTextures.delete(file);
  }
}

/** Set the faces' fill (PHOTO_FACES.fill) for the next heads and for those under `root` now. */
export function setPhotoFill(value, root = null) {
  PHOTO_FACES.fill = value;
  root?.traverse((object) => {
    if (object.material?.userData?.fill) object.material.userData.fill.value = value;
  });
  return value;
}
