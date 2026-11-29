// The face customizer's core as the screen sees it: the schema, the solver and the skin of src/facecustom/ (built apart),
// re-exported from one place so the screen never names their files itself.

export { defaultFace, ETHNICITY_PRESETS, FACE_SLIDERS, faceFromJSON, faceToJSON, normalizeFace, randomFace, setPhotoFace, similarFaces } from '../facecustom/schema.js';
// The photo faces a face may wear (facecatalog.js) and where their picker's thumbnails are (photoface.js).
export { FACE_GROUPS, FACE_SETS, faceSetOf, faceIdSex } from '../facecatalog.js';
export { photoFaceFile } from '../photoface.js';
export { buildCustomHead, FACE_HEAD } from '../facecustom/solver.js';
export { MAKEUP_LOOKS, MAKEUP_LOOK_ORDER, makeupPart, normalizeMakeup, withMakeupPart } from '../facecustom/makeup.js';
// (The skin's module too: the real one hands the solver its material pipeline as it loads.)
export { skinMaterialFor, updateSkin } from '../facecustom/skin.js';
