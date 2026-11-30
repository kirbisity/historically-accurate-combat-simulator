// The distant men of a crowd drawn as batches: every man past CROWD_BATCH.distance whose look is one already in a batch is
// drawn as one copy of that batch's far body, all copies in one draw call (two with the steel), instead of as his own
// skinned meshes (two to six draw calls a man, each with its own bones uploaded). Only the picture: his simulation, his pose
// and his bones are untouched. Each frame his bones are posed as ever (render.js updateFighterView) and their skinning
// matrices written into one shared float texture, a row a man; the batch's vertex shader reads his row (a per-copy slot) in
// place of three's own bone uniforms, so a copy stands, walks and falls exactly as the man does, in the pose he has that
// frame. Near, or once he is one of the protected men (crowdlod.js protectedMen), he is drawn in his own meshes again, from
// the same bones: the switch keeps his pose, and the body is the far body either way (CROWD_VIEW.lodDistance is well inside).
//
// What a batch shares is one man's far body (the first of that look met: its `rep`), set to each man's lengths by his own
// stretched bone inverses (crowdview.js stretchedInverses), as a crowd template is. Men of one batch differ only in what a
// distance hides: hair under a helmet, a beard, girth by a few centimetres (training and fat are in a template's key, not a
// batch's); their skin is tinted to each man's own (a per-copy colour on the bare-skin vertices). The worn head props
// (a crest, a plume) are batched likewise, by the batch's look and the prop's kind. Weapons, shields and banners were already
// batched (crowdview.js CrowdBatch). His wounds, blood and wetness show on his own meshes, near: a copy is drawn dry and
// unmarked, as a far man's few pixels are.

import { BONES, bindPoints, boneFrames } from './rig.js';
import { CROWD_VIEW, joinedPieces, stretchedInverses } from './crowdview.js';
import { NEAR_FACES } from './nearfaces.js';
import { packedColours } from './meshpack.js';
import { detailReach, PICTURE_TIERS } from './deviceclass.js';
import { hairPaintKey } from './haircustoms.js';
import { OUTFITS } from './outfits.js';
import { sendInstances, uploadTextureRows } from './submitcost.js';

export const CROWD_BATCH = {
  // The switch, for before/after comparison in one page (boxer.crowdBatch).
  on: true,
  // Men further than this from the camera (m) are drawn in a batch: at 30 m a man is about ninety pixels tall on a 1440p
  // screen, past the far body's distance (12 m) and the shadow's (20 m) and the ink's (16 m), so what a batch leaves out
  // (his shadow, his ink, his own hair under a helmet) was not drawn there anyway (the user's call, 2026-11-26: start
  // about 30 m). Kept in the batch until `margin` inside it, so a man on the line does not switch back and forth.
  distance: 30,
  margin: 3,
  // How alike two men must look for one batch (batchKey; deviceclass.js PICTURE_TIERS `batchLooks`): 'exact', in everything
  // a far body shows; 'paint', in cut and build only, each copy tinted to its own cloth, hair and skin.
  looks: 'exact',
  // A batch's steel (PICTURE_TIERS `batchSteel`): 'apart', its own mesh and its shine (a draw call a batch more); 'joined',
  // drawn with the cloth by the cloth's material, dull, in one call.
  steel: 'apart',
  // The body a batch draws (PICTURE_TIERS `batchBody`): 'far', the far body a man is drawn in from CROWD_VIEW.lodDistance;
  // 'farther', a coarser one merged in cells `fartherCells` times as big. 2: a batch begins 2.5 times as far off as the far
  // body (30 m to 12, both scaled alike by the tier), so a cell twice the size is still fewer pixels across there than the
  // far body's own are where it begins; a man of about 3,800 triangles is about 1,300.
  body: 'far',
  fartherCells: 2,
  // The bone texture grows by this many rows (men) at a time.
  rowsStep: 128,
  // A copy's capacity in a batch grows by doubling from this.
  capacity: 32,
  // A batch made with its army (warmCrowdBody) is drawn empty, no copy in it, for this many frames of play: its programs are
  // linked while the army loads (the load's frames draw what is shown), not on the frame the first man goes far (4 programs,
  // a 70-100 ms frame in a battle of 500 on an M1 Pro, measured 2026-11-26).
  warmFrames: 10,
};

/**
 * A batch's copies painted each in its own colours (CROWD_BATCH.looks 'paint'): the batch's body is one man's (its `rep`),
 * with his colours in its vertices; each vertex that is one of his paints (a colour of his outfit, his hair) is marked with
 * that paint's slot and how much lighter or darker than the paint it is (a fold's shade, a trim), and a copy's vertex is
 * drawn in the copy's own paint of that slot at the same shade. The copy's paints are a few texels at the end of his row
 * of the bone texture.
 */
export const CROWD_PAINT = {
  // Paints a man may have (texels at the end of his row): an outfit names two to six colours (its own, and those painted
  // on its armour's cloth), and his hair is one more. An outfit with more keeps the rest in the batch's key (only men
  // alike in them share).
  slots: 8,
  // A vertex is of a paint when its colour lies along the paint's (the cosine between the two as vectors at least this:
  // 0.985 is ten degrees, so a russet is not taken for a brown, and the far body's merged colours, within 0.12 a channel
  // of each other, still find their paint) ...
  cosine: 0.985,
  // ... and is between these shares of its brightness (a shaded fold, a lit edge; outside them it is another thing that
  // happens to have the hue).
  shade: [0.3, 1.7],
  // A paint darker than this (its vector's length, 0..1.73) has no hue to go by: a vertex is of it only within `near` of it,
  // and is drawn at the copy's paint as it is (a shade of nothing is nothing). `near` is kept tight: every deep fold of
  // every cloth is dark too, and one taken for black hair would be drawn in a fair-haired copy's yellow; what is missed
  // keeps the batch's own dark colour, which is the lesser error.
  dark: 0.12,
  near: 0.03,
  // Steel is told from a grey cloth by nothing but its mesh, so a vertex drawn as steel is of a paint only within this of
  // it (a lacquered plate in the outfit's own colour), never by hue.
  steelNear: 0.03,
  // Builds this close (BMI points) share a painted batch, where an exact one has crowdview.js's three: at the distance a
  // batch is drawn from, a girth of a few centimetres more is a pixel. 8: a lean man and a well-fed one (20 to 28) are one
  // batch, a starved man (16) or a very fat one (32) another.
  bmiStep: 8,
  // Whether the designs of one kit (a kit's few variants of cut: a longer skirt, another collar, a hood) are batches apart.
  // False: one batch a kit, drawn in the design of its first man; from a batch's distance (sixteen metres on a phone,
  // eighteen and more on a tablet) a design differs from the next by a few pixels of hem, and each was a batch of one or
  // two men (a hundred-man battle of two factions had 57 batches for 29 units).
  designs: false,
};

// Texels a man takes in the bone texture: four (a matrix's columns) for each bone, then his paints.
const BONE_TEXELS = BONES.length * 4;
const ROW_TEXELS = BONE_TEXELS + CROWD_PAINT.slots;

/**
 * The look a batch shares: a crowd template's key without what a distance hides. Height goes (each man's bones stretch the
 * batch's body to his own lengths, as a template's do); build stays in the template's steps (the far body's girth); the
 * side, the outfit and its colours stay (they are what tells the men apart at any distance). Hair and beard go for a man
 * with a helmet (the helmet is what shows), and stay for a bare-headed one. Measured 2026-11-26: the story's Sarhu (87 crowd
 * men, each his own template) is 43 batches, Pyongyang (88) 23, a custom battle of 500 eight; what keeps a story's apart is
 * its men's paint, each a little different (armythemes.js), which only a template of its own carries.
 */
export function batchKey(fighterView) {
  const fighter = fighterView.fighter;
  const { name, heightCm, age, exercise, calories, stats, style, skill, training, bodyFat, look = {}, ...rest } = fighter.body.inputs;
  const { hairColor, eyeColor, skinTone, hairStyle, hairDealt, facialHair, ...kept } = look;
  const helmed = Boolean(fighterView.template?.bare);
  if (CROWD_BATCH.looks === 'paint') return paintKey(fighterView, rest, kept, helmed);
  // (The hair as his far head paints it: the style he is drawn in, haircustoms.js.)
  const inputs = fighter.body.inputs;
  const hair = helmed ? null : [hairPaintKey(inputs, OUTFITS[inputs.outfit?.kind]?.designs?.[inputs.outfit?.design]?.hair ?? null), facialHair, hairColor];
  return JSON.stringify([fighter.corner, Math.round(fighter.body.composition.bmi / 3), kept, hair, rest]);
}

/**
 * The look a painted batch shares (CROWD_BATCH.looks 'paint'): the exact key without the colours of the outfit (only which
 * it has, and which of them are one colour: a vertex of that colour is then either's), without the hair and beard (the
 * batch's first man's are drawn, in each copy's own hair colour) and the worn head props (drawn in their own batches, a
 * man's own), and with build in wider steps. What cannot be painted stays: the steel's lacquer, and an outfit's colours
 * past CROWD_PAINT.slots.
 */
function paintKey(fighterView, rest, kept, helmed) {
  const fighter = fighterView.fighter;
  const { outfit = {}, accessories, ...others } = rest;
  const paints = outfitPaints(outfit);
  const same = paints.map(([, hex]) => paints.findIndex(([, other]) => other === hex));
  const over = paints.slice(CROWD_PAINT.slots - 1).map(([, hex]) => hex);
  // (The outfit with each colour's place kept and its value left out.)
  // (And without which design of the kit it is, CROWD_PAINT.designs: the batch's first man's is drawn.)
  const cut = JSON.stringify(outfit, (name, value) => (isPaint(value) ? 'paint' : name === 'design' && !CROWD_PAINT.designs ? undefined : value));
  return JSON.stringify(['paint', fighter.corner, Math.round(fighter.body.composition.bmi / CROWD_PAINT.bmiStep), kept, helmed, others, cut, same, over, fighterView.template?.lacquer ?? null]);
}

const isPaint = (value) => typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value);

/** Every colour an outfit names ([path, hex], by path): its `colors`, and any paint laid on its pieces (`paint.armor.cloth`). */
function outfitPaints(outfit, path = '', found = []) {
  for (const name of Object.keys(outfit ?? {}).sort()) {
    const value = outfit[name];
    if (isPaint(value)) found.push([`${path}${name}`, value]);
    else if (value && typeof value === 'object') outfitPaints(value, `${path}${name}.`, found);
  }
  return found;
}

/** A man's paints, in slot order: his outfit's colours by where they are named (the first CROWD_PAINT.slots - 1), then his hair's. Each [r, g, b], 0..1 as displayed. */
export function paintsOf(inputs) {
  const hexes = outfitPaints(inputs.outfit).slice(0, CROWD_PAINT.slots - 1).map(([, hex]) => hex);
  while (hexes.length < CROWD_PAINT.slots - 1) hexes.push(null);
  hexes.push(isPaint(inputs.look?.hairColor) ? inputs.look.hairColor : null);
  return hexes.map((hex) => {
    if (hex === null) return null;
    const colour = new THREE.Color(hex);
    return [colour.r, colour.g, colour.b];
  });
}

/**
 * Which paint each vertex is of, and at what shade: `colours` the body's vertex colours (r, g, b each 0..1, `count` of them),
 * `paints` the man's ([r, g, b] or null, in slot order), `kind(vertex)` 0 for cloth and hair, 1 for steel (matched only
 * when it is the paint itself), 2 for what is never painted (bare skin: tinted on its own). Returns two numbers a vertex:
 * the slot plus one (0: none), and the vertex's brightness over the paint's.
 */
export function paintSlots(colours, count, paints, kind = () => 0, tune = CROWD_PAINT) {
  const out = new Float32Array(count * 2);
  const lengths = paints.map((paint) => (paint ? Math.hypot(paint[0], paint[1], paint[2]) : 0));
  for (let vertex = 0; vertex < count; vertex += 1) {
    const what = kind(vertex);
    if (what === 2) continue;
    const r = colours[vertex * 3];
    const g = colours[vertex * 3 + 1];
    const b = colours[vertex * 3 + 2];
    const length = Math.hypot(r, g, b);
    let best = -1;
    let bestFit = -Infinity;
    for (let slot = 0; slot < paints.length; slot += 1) {
      const paint = paints[slot];
      if (!paint) continue;
      const apart = Math.hypot(r - paint[0], g - paint[1], b - paint[2]);
      let fit;
      if (what === 1) {
        if (apart > tune.steelNear) continue;
        fit = 2 - apart;
      } else if (lengths[slot] < tune.dark || length < 1e-3) {
        if (apart > tune.near) continue;
        fit = 1 - apart;
      } else {
        const share = length / lengths[slot];
        const cosine = (r * paint[0] + g * paint[1] + b * paint[2]) / (length * lengths[slot]);
        if (cosine < tune.cosine || share < tune.shade[0] || share > tune.shade[1]) continue;
        // (Of two paints of one hue, the nearer in brightness.)
        fit = cosine - Math.abs(1 - share) * 0.01;
      }
      if (fit > bestFit) {
        bestFit = fit;
        best = slot;
      }
    }
    if (best < 0) continue;
    out[vertex * 2] = best + 1;
    out[vertex * 2 + 1] = lengths[best] < tune.dark ? 1 : length / lengths[best];
  }
  return out;
}

/** Whether a man may be drawn in a batch at all: a crowd man drawn whole, in skin, with his helmet as baked. */
function batchable(fighterView) {
  return Boolean(fighterView.baked && fighterView.template?.far && fighterView.layer === 'skin' && !fighterView.severedBones?.size
    && !fighterView.trunkSplit && !fighterView.headDetached && !fighterView.bareHead && !fighterView.fighter.halves);
}

/**
 * The batches' state on a view: the bone texture, the batches by key, the men drawn in them this frame, and whose each row
 * of the texture is (`owners`; a man keeps his row while his view lives, so a row he has not been posed into again since is
 * not written again: `free` holds the rows of views let go).
 */
function bodiesOf(view) {
  return (view.crowdBodies ??= { batches: new Map(), props: new Map(), men: [], owners: [], free: [], rows: 0, texture: null, uniforms: { uCrowdBones: { value: null }, uCrowdBonesSize: { value: new THREE.Vector2(ROW_TEXELS, 1) } }, frame: 0 });
}

/** A man's row of the bone texture: his own while his view lives. */
function rowFor(state, fighterView) {
  if (fighterView.batchRow !== undefined && state.owners[fighterView.batchRow] === fighterView) return fighterView.batchRow;
  const row = state.free.length ? state.free.pop() : state.owners.length;
  state.owners[row] = fighterView;
  fighterView.batchRow = row;
  fighterView.batchPosed = null;
  fighterView.batchPaint = null;
  return row;
}

/** The rows of views let go (a man rebuilt, an army gone) given back. */
function freeRows(state) {
  state.owners.forEach((owner, row) => {
    if (!owner?.disposed) return;
    state.owners[row] = null;
    state.free.push(row);
  });
}

/** The start of a frame's choosing (render.js selectCrowdDraw): no man in a batch yet. */
export function beginCrowdBodies(view) {
  bodiesOf(view).men.length = 0;
}

/**
 * Whether this man is drawn in a batch this frame (`distance` from the camera, m; `safe`: one of the protected men), kept
 * on `draw.batched` for the margin. A man batched is put on this frame's list; his own meshes are the caller's to hide. His
 * head props are hidden with his head's group while he is batched (they are drawn in the props' batch).
 */
export function batchMan(view, fighterView, draw, distance, safe) {
  const on = CROWD_BATCH.on && !safe && !draw.culled && batchable(fighterView)
    && distance > (draw.batched ? CROWD_BATCH.distance - CROWD_BATCH.margin : CROWD_BATCH.distance);
  if (draw.batched !== on && fighterView.head?.group) fighterView.head.group.visible = !on;
  // (Back in a batch: his row is written afresh, whatever pose it last held.)
  if (on && !draw.batched) fighterView.batchPosed = null;
  draw.batched = on;
  if (on) bodiesOf(view).men.push(fighterView);
  return on;
}

/** A man out of the batches (another layer shown, the lod off): his head's group shown again. */
export function unbatchMan(fighterView) {
  if (!fighterView.draw?.batched) return;
  fighterView.draw.batched = false;
  if (fighterView.head?.group) fighterView.head.group.visible = true;
}

// ---- the shader -----------------------------------------------------------------------------------------------------------
//
// three's skinning chunks read a mesh's own bones (USE_SKINNING, only for a SkinnedMesh). A batch is a plain mesh of
// instanced geometry, so its material is given chunks of its own in their place: the bones of the copy's man, from his row
// of the shared texture. Every other patch a crowd's material takes (the wetness and marks, the figure shade, the linear
// look's colour decoding) is laid over this one as over any material, and finds its includes where they were.

const BATCH_PARS = `
attribute vec4 skinIndex;
attribute vec4 skinWeight;
attribute float crowdSlot;
attribute vec3 crowdTint;
#ifndef WET_SKIN_MASK
attribute float wetSkin;
#endif
uniform highp sampler2D uCrowdBones;
uniform vec2 uCrowdBonesSize;
mat4 crowdBone( const in float bone ) {
	float y = ( crowdSlot + 0.5 ) / uCrowdBonesSize.y;
	float x = bone * 4.0;
	vec4 a = texture2D( uCrowdBones, vec2( ( x + 0.5 ) / uCrowdBonesSize.x, y ) );
	vec4 b = texture2D( uCrowdBones, vec2( ( x + 1.5 ) / uCrowdBonesSize.x, y ) );
	vec4 c = texture2D( uCrowdBones, vec2( ( x + 2.5 ) / uCrowdBonesSize.x, y ) );
	vec4 d = texture2D( uCrowdBones, vec2( ( x + 3.5 ) / uCrowdBonesSize.x, y ) );
	return mat4( a, b, c, d );
}`;

// (A painted batch's: the copy's own paint over the batch's, on the vertices marked with a slot; the fourth number of a
// paint's texel says the copy has one of its own there, 0 for the batch's first man and for a paint he shares with him.)
const BATCH_PAINT_PARS = `
attribute vec2 crowdPaint;`;
const BATCH_PAINT = `
#ifdef USE_COLOR
if ( crowdPaint.x > 0.5 ) {
	vec4 crowdOwn = texture2D( uCrowdBones, vec2( ( ${BONE_TEXELS.toFixed(1)} + crowdPaint.x - 0.5 ) / uCrowdBonesSize.x, ( crowdSlot + 0.5 ) / uCrowdBonesSize.y ) );
	if ( crowdOwn.a > 0.5 ) vColor.rgb = crowdOwn.rgb * crowdPaint.y;
}
#endif`;

const BATCH_BASE = `
mat4 boneMatX = crowdBone( skinIndex.x );
mat4 boneMatY = crowdBone( skinIndex.y );
mat4 boneMatZ = crowdBone( skinIndex.z );
mat4 boneMatW = crowdBone( skinIndex.w );`;

const BATCH_NORMAL = `
mat4 skinMatrix = skinWeight.x * boneMatX + skinWeight.y * boneMatY + skinWeight.z * boneMatZ + skinWeight.w * boneMatW;
objectNormal = ( skinMatrix * vec4( objectNormal, 0.0 ) ).xyz;`;

const BATCH_SKIN = `
vec4 crowdAt = vec4( transformed, 1.0 );
transformed = ( boneMatX * crowdAt * skinWeight.x + boneMatY * crowdAt * skinWeight.y + boneMatZ * crowdAt * skinWeight.z + boneMatW * crowdAt * skinWeight.w ).xyz;`;

// (His own skin's colour over the batch's, on the bare-skin vertices only: the cloth and steel are the batch's look.)
const BATCH_TINT = `#include <color_vertex>
#ifdef USE_COLOR
vColor.rgb *= mix( vec3( 1.0 ), crowdTint, wetSkin );
#endif`;

/** A batch's material given its bones from the shared texture (the base patch: every other is laid over it); `painted`: and each copy's own paints. */
export function patchBatchMaterial(material, uniforms, painted = false) {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <skinning_pars_vertex>', painted ? BATCH_PARS + BATCH_PAINT_PARS : BATCH_PARS)
      .replace('#include <skinbase_vertex>', BATCH_BASE)
      .replace('#include <skinnormal_vertex>', BATCH_NORMAL)
      .replace('#include <skinning_vertex>', BATCH_SKIN)
      .replace('#include <color_vertex>', painted ? BATCH_TINT + BATCH_PAINT : BATCH_TINT);
  };
  material.customProgramCacheKey = () => (painted ? 'crowdBatchPaint' : 'crowdBatch');
  material.needsUpdate = true;
}

// ---- the batches ----------------------------------------------------------------------------------------------------------

/**
 * The body a template's batch draws: its far body, or on the lower tiers (CROWD_BATCH.body 'farther') the coarser one made
 * with it (render.js shareShape), given here what a man's own view gives the far body (its colours as an attribute, its
 * bare-skin marks): no man is drawn from it himself.
 */
function batchBodyOf(template) {
  const body = CROWD_BATCH.body === 'farther' && template.farther ? template.farther : template.far;
  if (!body.colorAttribute) body.colorAttribute = packedColours(body.colors);
  body.attributes.wetSkin ??= new THREE.BufferAttribute(Uint8Array.from(body.vertexSegment, (segment) => (segment ? 255 : 0)), 1, true);
  return body;
}

/** A geometry drawing `source`'s attributes and its index `name` (shared, never copied), with the per-copy slot and tint. */
function batchGeometry(source, name, slots, tints) {
  const geometry = new THREE.InstancedBufferGeometry();
  for (const [key, attribute] of Object.entries(source.attributes)) geometry.setAttribute(key, attribute);
  geometry.setAttribute('color', source.colorAttribute);
  geometry.setIndex((source.indexAttributes[name] ??= new THREE.BufferAttribute(source[name], 1)));
  geometry.setAttribute('crowdSlot', slots);
  geometry.setAttribute('crowdTint', tints);
  geometry.instanceCount = 0;
  geometry.userData.shared = [...Object.keys(source.attributes), 'color'];
  return geometry;
}

/** Let go of what a batch made for itself, never what it shares (the template's attributes and index: they are the men's too). */
function releaseGeometry(geometry) {
  for (const name of geometry.userData.shared ?? []) geometry.deleteAttribute(name);
  geometry.setIndex(null);
  geometry.dispose();
}

/** A body batch of `template`'s far body: its skin and its steel, each one instanced mesh. */
function makeBatch(view, template, paint, rep = null) {
  const state = bodiesOf(view);
  const far = batchBodyOf(template);
  const capacity = CROWD_BATCH.capacity;
  const painted = CROWD_BATCH.looks === 'paint' && Boolean(rep);
  const batch = { template, body: far, capacity, count: 0, meshes: [], materials: [], warm: CROWD_BATCH.warmFrames, painted, paints: painted ? paintsOf(rep.fighter.body.inputs) : null, paintLinear: null };
  if (rep) batch.skinColor = rep.skinColor;
  batch.slots = new THREE.InstancedBufferAttribute(new Float32Array(capacity), 1).setUsage(THREE.DynamicDrawUsage);
  batch.tints = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 3), 3).setUsage(THREE.DynamicDrawUsage);
  const { skin, steel } = paint.make(view, template, (material) => patchBatchMaterial(material, state.uniforms, painted));
  const parts = [['bodyIndex', skin]];
  if (far.steelIndex?.length) {
    if (CROWD_BATCH.steel === 'joined') {
      // (The steel drawn with the cloth, by the cloth's material: one index of the two, the batch's own.)
      if (!far.joinedIndex) {
        far.joinedIndex = new (far.attributes.position.count > 65535 ? Uint32Array : Uint16Array)(far.bodyIndex.length + far.steelIndex.length);
        far.joinedIndex.set(far.bodyIndex);
        far.joinedIndex.set(far.steelIndex, far.bodyIndex.length);
      }
      parts[0][0] = 'joinedIndex';
      steel.dispose();
    } else parts.push(['steelIndex', steel]);
  }
  for (const [name, material] of parts) {
    const mesh = new THREE.Mesh(batchGeometry(far, name, batch.slots, batch.tints), material);
    // (The copies are all over the field: never culled as one; each man was culled on his own, crowdlod.js chooseDraw.)
    mesh.frustumCulled = false;
    mesh.matrixAutoUpdate = false;
    mesh.castShadow = false;
    mesh.userData.crowdBatch = true;
    view.scene.add(mesh);
    batch.meshes.push(mesh);
    batch.materials.push(material);
  }
  if (painted) markPaints(batch, false);
  return batch;
}

const paintColour = new THREE.Color();
/** A paint as the batch's materials draw colours (`linear`: decoded from the display's). */
function paintIn(paint, linear, out) {
  paintColour.setRGB(paint[0], paint[1], paint[2]);
  if (linear) paintColour.convertSRGBToLinear();
  out[0] = paintColour.r;
  out[1] = paintColour.g;
  out[2] = paintColour.b;
  return out;
}

/**
 * A painted batch's vertices marked with their paints (paintSlots), from its first man's colours and paints; `linear`: the
 * shades as ratios of decoded light, where the batch's materials decode their colours (a linear look), so a copy's paint
 * times the shade is the colour the vertex would have had.
 */
function markPaints(batch, linear) {
  const far = batch.body;
  const colour = far.colorAttribute;
  const count = colour.count;
  const scale = colour.normalized ? 1 / 255 : 1;
  const colours = new Float32Array(count * 3);
  for (let at = 0; at < colours.length; at += 1) colours[at] = colour.array[at] * scale;
  const steel = new Uint8Array(count);
  for (const index of far.steelIndex ?? []) steel[index] = 1;
  const skin = far.attributes.wetSkin?.array ?? null;
  const marks = paintSlots(colours, count, batch.paints, (vertex) => (skin && skin[vertex] ? 2 : steel[vertex]));
  if (linear) {
    const from = [0, 0, 0];
    const to = [0, 0, 0];
    for (let vertex = 0; vertex < count; vertex += 1) {
      const slot = marks[vertex * 2] - 1;
      if (slot < 0) continue;
      paintIn(colours.subarray(vertex * 3, vertex * 3 + 3), true, from);
      paintIn(batch.paints[slot], true, to);
      const light = Math.hypot(to[0], to[1], to[2]);
      marks[vertex * 2 + 1] = light > 1e-4 && marks[vertex * 2 + 1] !== 1 ? Math.hypot(from[0], from[1], from[2]) / light : 1;
    }
  }
  const attribute = new THREE.BufferAttribute(marks, 2);
  for (const mesh of batch.meshes) mesh.geometry.setAttribute('crowdPaint', attribute);
  batch.paintLinear = linear;
  batch.paintMarks = attribute;
}

const paintTexel = [0, 0, 0];
/** A copy's paints written at the end of his row (once for a man and a batch): each his own where it differs from the batch's first man's. */
function writePaints(state, batch, fighterView, slot, linear) {
  const held = fighterView.batchPaint;
  if (held?.batch === batch && held.linear === linear) return false;
  fighterView.batchPaint = { batch, linear };
  const own = paintsOf(fighterView.fighter.body.inputs);
  const data = state.texture.image.data;
  const row = (slot * ROW_TEXELS + BONE_TEXELS) * 4;
  for (let at = 0; at < CROWD_PAINT.slots; at += 1) {
    const mine = own[at];
    const theirs = batch.paints[at];
    const differs = Boolean(mine && theirs) && (mine[0] !== theirs[0] || mine[1] !== theirs[1] || mine[2] !== theirs[2]);
    if (differs) paintIn(mine, linear, paintTexel);
    data[row + at * 4] = differs ? paintTexel[0] : 0;
    data[row + at * 4 + 1] = differs ? paintTexel[1] : 0;
    data[row + at * 4 + 2] = differs ? paintTexel[2] : 0;
    data[row + at * 4 + 3] = differs ? 1 : 0;
  }
  return true;
}

function growBatch(batch) {
  batch.capacity *= 2;
  const slots = new THREE.InstancedBufferAttribute(new Float32Array(batch.capacity), 1).setUsage(THREE.DynamicDrawUsage);
  const tints = new THREE.InstancedBufferAttribute(new Float32Array(batch.capacity * 3), 3).setUsage(THREE.DynamicDrawUsage);
  slots.array.set(batch.slots.array);
  tints.array.set(batch.tints.array);
  for (const mesh of batch.meshes) {
    const old = new THREE.BufferGeometry();
    old.setAttribute('crowdSlot', batch.slots);
    old.setAttribute('crowdTint', batch.tints);
    mesh.geometry.setAttribute('crowdSlot', slots);
    mesh.geometry.setAttribute('crowdTint', tints);
    old.dispose();
  }
  batch.slots = slots;
  batch.tints = tints;
}

function disposeBatch(view, batch) {
  for (const mesh of batch.meshes) {
    view.scene.remove(mesh);
    releaseGeometry(mesh.geometry);
  }
  for (const material of batch.materials) material.dispose();
}

/**
 * A head-prop batch: every visible mesh of the first man's worn prop (`worn`), as an instanced mesh of its geometry and
 * material, each placed as it sits in the prop (`local`).
 */
function makePropBatch(view, owner, worn) {
  const parts = [];
  worn.updateMatrixWorld(true);
  const toWorn = new THREE.Matrix4().copy(worn.matrixWorld).invert();
  worn.traverseVisible((mesh) => {
    if (!mesh.isMesh || mesh.userData.outline) return;
    parts.push({ geometry: mesh.geometry, material: mesh.material, local: new THREE.Matrix4().multiplyMatrices(toWorn, mesh.matrixWorld), instanced: null });
  });
  // (Its pieces that differ only in colour joined into one mesh, as a weapon's are: crowdview.js joinedPieces. A hat of a
  // bowl, a brim, a cord and a crest is one or two draw calls. The joined mesh is the batch's own, in the prop's frame.)
  if (CROWD_VIEW.joinPieces && parts.length > 1) {
    const placed = parts.map((part) => ({ geometry: part.geometry.clone().applyMatrix4(part.local), material: part.material, castShadow: false, instanced: null }));
    const joined = joinedPieces(placed);
    if (joined.length < parts.length) {
      parts.length = 0;
      for (const part of joined) parts.push({ geometry: part.geometry, material: part.material, local: new THREE.Matrix4(), instanced: null, own: true });
    } else for (const part of placed) part.geometry.dispose();
  }
  const batch = { owner, headRadius: owner.fighter.body.lengths.headRadius, parts, capacity: 0, count: 0, warm: CROWD_BATCH.warmFrames };
  allocateProps(view, batch, CROWD_BATCH.capacity);
  return batch;
}

function allocateProps(view, batch, capacity) {
  batch.capacity = capacity;
  for (const part of batch.parts) {
    const old = part.instanced;
    part.instanced = new THREE.InstancedMesh(part.geometry, part.material, capacity);
    part.instanced.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    if (old) {
      part.instanced.instanceMatrix.array.set(old.instanceMatrix.array);
      view.scene.remove(old);
      old.dispose?.();
    }
    part.instanced.frustumCulled = false;
    part.instanced.matrixAutoUpdate = false;
    part.instanced.castShadow = false;
    part.instanced.count = 0;
    part.instanced.userData.crowdBatch = true;
    view.scene.add(part.instanced);
  }
}

function disposePropBatch(view, batch) {
  for (const part of batch.parts) {
    view.scene.remove(part.instanced);
    part.instanced.dispose?.();
    if (part.own) {
      part.geometry.dispose();
      part.material.dispose();
    }
  }
}

/** Every batch let go (a new army, a new place: render.js clearCrowdTemplates). */
export function disposeCrowdBodies(view) {
  const state = view.crowdBodies;
  if (!state) return;
  for (const batch of state.batches.values()) disposeBatch(view, batch);
  for (const batch of state.props.values()) disposePropBatch(view, batch);
  state.texture?.dispose();
  view.crowdBodies = null;
}

/** The bone texture with room for `men` rows (the rows already written carried over). */
function ensureRows(state, men) {
  if (state.rows >= men && state.texture) return;
  state.rows = Math.max(CROWD_BATCH.rowsStep, Math.ceil(men / CROWD_BATCH.rowsStep) * CROWD_BATCH.rowsStep);
  const data = new Float32Array(ROW_TEXELS * state.rows * 4);
  if (state.texture) data.set(state.texture.image.data);
  state.texture?.dispose();
  state.texture = new THREE.DataTexture(data, ROW_TEXELS, state.rows, THREE.RGBAFormat, THREE.FloatType);
  state.texture.magFilter = THREE.NearestFilter;
  state.texture.minFilter = THREE.NearestFilter;
  state.texture.generateMipmaps = false;
  state.uniforms.uCrowdBones.value = state.texture;
  state.uniforms.uCrowdBonesSize.value.set(ROW_TEXELS, state.rows);
}

/** A man's bone inverses for a batch's template, as a crowd template's are for his own (made once a template). */
function inversesFor(fighterView, template) {
  const held = fighterView.batchInverses;
  if (held?.template === template) return held.array;
  const body = fighterView.fighter.body;
  const inverses = stretchedInverses(template.frames, boneFrames(bindPoints(body), body), body.lengths.headRadius / template.headRadius);
  const array = new Float32Array(BONES.length * 16);
  inverses.forEach((inverse, bone) => inverse.toArray(array, bone * 16));
  fighterView.batchInverses = { template, array };
  fighterView.batchPosed = null;
  return array;
}

/** His skin's colour over the batch's (each channel's ratio, in the space the material's colours are drawn in). */
function tintFor(fighterView, batch, linear) {
  const held = fighterView.batchTint;
  if (held?.template === batch.template && held.linear === linear) return held.rgb;
  const own = new THREE.Color(fighterView.skinColor ?? 0xffffff);
  const theirs = new THREE.Color(batch.skinColor ?? 0xffffff);
  if (linear) {
    own.convertSRGBToLinear();
    theirs.convertSRGBToLinear();
  }
  const ratio = (a, b) => (b > 1e-3 ? Math.min(4, a / b) : 1);
  const rgb = [ratio(own.r, theirs.r), ratio(own.g, theirs.g), ratio(own.b, theirs.b)];
  fighterView.batchTint = { template: batch.template, linear, rgb };
  return rgb;
}

const batchSkinning = new THREE.Matrix4();

/**
 * `a` times the matrix at `b[at..at+16]`, written at `out[to..to+16]` (column-major, as three keeps them): a man's bone by
 * its inverse, written straight into his row. (Through three's Matrix4 it was 9 ms a frame for 445 men, by the profile.)
 */
function multiplyInto(out, to, a, b, at) {
  for (let column = 0; column < 4; column += 1) {
    const b0 = b[at + column * 4];
    const b1 = b[at + column * 4 + 1];
    const b2 = b[at + column * 4 + 2];
    const b3 = b[at + column * 4 + 3];
    for (let row = 0; row < 4; row += 1) out[to + column * 4 + row] = a[row] * b0 + a[4 + row] * b1 + a[8 + row] * b2 + a[12 + row] * b3;
  }
}
const batchPlaced = new THREE.Matrix4();
const batchSized = new THREE.Matrix4();

/**
 * The frame's batches filled (main.js, once the men are posed and their props placed: after endCrowdBatches): each man on
 * this frame's list still shown has his skinning matrices written into his row and a copy added to his look's batch, and
 * his worn props to theirs. `paint`: render.js's maker of a batch's materials, as a crowd man's are made.
 */
export function fillCrowdBodies(view, paint) {
  const state = view.crowdBodies;
  if (!state) return;
  state.frame += 1;
  for (const batch of [...state.batches.values(), ...state.props.values()]) {
    batch.count = 0;
    batch.warm = Math.max(0, batch.warm - 1);
  }
  if (state.frame % 60 === 0) freeRows(state);
  const men = state.men.filter((fighterView) => fighterView.group.visible && fighterView.layers.skin.visible && !fighterView.disposed);
  // (The rows written this frame, first to last: only those are sent to the card, submitcost.js uploadTextureRows.)
  let first = Infinity;
  let end = -Infinity;
  for (const fighterView of men) {
    const slot = rowFor(state, fighterView);
    const key = (fighterView.batchKey ??= batchKey(fighterView));
    let batch = state.batches.get(key);
    // (A batch whose template no man is drawn from any more is made again from this man's: its arrays may be let go.)
    if (batch && !(batch.template.users > 0)) {
      disposeBatch(view, batch);
      batch = null;
    }
    if (!batch) {
      batch = makeBatch(view, fighterView.template, paint, fighterView);
      state.batches.set(key, batch);
    }
    const inverses = inversesFor(fighterView, batch.template);
    ensureRows(state, state.owners.length);
    const linear = Boolean(batch.materials[0].userData.linearised);
    if (batch.painted) {
      if (batch.paintLinear !== linear) markPaints(batch, linear);
      if (writePaints(state, batch, fighterView, slot, linear)) {
        first = Math.min(first, slot);
        end = Math.max(end, slot + 1);
      }
    }
    // His row written only when he has been posed since (a proxy is posed every other frame, a man lying still not at all).
    if (fighterView.batchPosed !== fighterView.frames) {
      const data = state.texture.image.data;
      const row = slot * ROW_TEXELS * 4;
      for (let bone = 0; bone < BONES.length; bone += 1) multiplyInto(data, row + bone * 16, fighterView.bones[bone].matrixWorld.elements, inverses, bone * 16);
      fighterView.batchPosed = fighterView.frames;
      first = Math.min(first, slot);
      end = Math.max(end, slot + 1);
    }
    if (batch.count === batch.capacity) growBatch(batch);
    // (His slot and tint written where they differ from what the copy before him there had: a batch whose copies are the
    // same men in the same order sends neither up again, submitcost.js sendInstances.)
    const at = batch.count;
    if (batch.slots.array[at] !== slot) {
      batch.slots.array[at] = slot;
      batch.copiesChanged = true;
    }
    const tint = tintFor(fighterView, batch, linear);
    for (let axis = 0; axis < 3; axis += 1) {
      if (batch.tints.array[at * 3 + axis] === Math.fround(tint[axis])) continue;
      batch.tints.array[at * 3 + axis] = tint[axis];
      batch.copiesChanged = true;
    }
    batch.count += 1;
    for (const prop of fighterView.headProps ?? []) addProp(view, state, key, fighterView, prop);
  }
  if (end > first) uploadTextureRows(view.renderer, state.texture, first, end);
  for (const [key, batch] of state.batches) {
    for (const mesh of batch.meshes) {
      mesh.visible = batch.count > 0 || batch.warm > 0;
      mesh.geometry.instanceCount = batch.count;
    }
    sendInstances(batch.slots, batch.count, batch.copiesChanged);
    sendInstances(batch.tints, batch.count, batch.copiesChanged);
    batch.copiesChanged = false;
    // The figure shade of the open air, laid on a batch's materials as on the men's (looks/kit.js), now and then.
    if (batch.count && state.frame % 30 === 1) paint.shade(view, batch.materials);
    if (!batch.count && batch.template.users <= 0) {
      disposeBatch(view, batch);
      state.batches.delete(key);
    }
  }
  for (const [key, batch] of state.props) {
    // (A prop batch whose first man is gone holds his prop's geometry: let go once no copy is drawn from it.)
    if (!batch.count && batch.owner.disposed) {
      disposePropBatch(view, batch);
      state.props.delete(key);
      continue;
    }
    for (const part of batch.parts) {
      part.instanced.count = batch.count;
      part.instanced.visible = batch.count > 0 || batch.warm > 0;
      sendInstances(part.instanced.instanceMatrix, batch.count, true);
    }
  }
}

/**
 * The batches a man will be drawn in once far, made with his view (render.js crowdView), so that their programs are linked
 * while his army loads (CROWD_BATCH.warmFrames). Nothing is drawn of him in them until he is far.
 */
export function warmCrowdBody(view, fighterView, paint) {
  if (!CROWD_BATCH.on || !batchable(fighterView)) return;
  const state = bodiesOf(view);
  const key = (fighterView.batchKey ??= batchKey(fighterView));
  const batch = state.batches.get(key);
  if (!batch || !(batch.template.users > 0)) {
    if (batch) disposeBatch(view, batch);
    state.batches.set(key, makeBatch(view, fighterView.template, paint, fighterView));
  }
  for (const prop of fighterView.headProps ?? []) {
    const propKey = propLookKey(prop);
    if (!state.props.has(propKey) && prop.worn.parent) state.props.set(propKey, makePropBatch(view, fighterView, prop.worn));
  }
}

/**
 * The look a worn prop's batch shares: its kind and what it is drawn of, piece by piece (each piece's vertices, its corners and
 * its material's kind, colour and picture), not the look of the man under it. A painted batch's men differ in their colours,
 * so a kit's crest or plume, the same on every man of it, was a batch for each batch of men wearing it (29 draw calls for some
 * ten props at a hundred-man battle's clash); one prop's men are all drawn in one. Found once a prop (its pieces are made with
 * it and never changed).
 */
function propLookKey(prop) {
  prop.lookKey ??= pieceLookKey(prop.kind, prop.worn);
  return prop.lookKey;
}

/** What an object is drawn of, piece by piece, under `kind` (propLookKey): two objects of one key draw alike but for size. */
export function pieceLookKey(kind, object) {
  const pieces = [];
  object.traverseVisible((mesh) => {
    if (!mesh.isMesh || mesh.userData.outline) return;
    const geometry = mesh.geometry;
    const material = mesh.material;
    // (Colours in its vertices: their sum, to the third place, tells two paintings of one shape apart.)
    const colours = geometry.attributes.color?.array;
    let painted = null;
    if (colours) {
      painted = 0;
      for (let at = 0; at < colours.length; at += 1) painted += colours[at] * ((at % 3) + 1);
      painted = Math.round(painted * 1000);
    }
    pieces.push([geometry.attributes.position?.count ?? 0, geometry.index?.count ?? 0, material?.type, material?.color?.getHexString?.() ?? null, material?.map?.uuid ?? null, painted, material?.metalness ?? null]);
  });
  return JSON.stringify([kind, pieces]);
}

/** A man's worn prop into its batch (by its own look: propLookKey), placed on his head, sized to it. */
function addProp(view, state, key, fighterView, prop) {
  if (!prop.worn.visible || !prop.worn.parent) return;
  const propKey = propLookKey(prop);
  let batch = state.props.get(propKey);
  if (batch && batch.owner.disposed) {
    disposePropBatch(view, batch);
    batch = null;
  }
  if (!batch) {
    batch = makePropBatch(view, fighterView, prop.worn);
    state.props.set(propKey, batch);
  }
  if (batch.count === batch.capacity) allocateProps(view, batch, batch.capacity * 2);
  if (prop.worn.matrixAutoUpdate) prop.worn.updateMatrix();
  const scale = fighterView.fighter.body.lengths.headRadius / batch.headRadius;
  batchPlaced.multiplyMatrices(fighterView.head.group.matrix, prop.worn.matrix).multiply(batchSized.makeScale(scale, scale, scale));
  for (const part of batch.parts) part.instanced.setMatrixAt(batch.count, batchSkinning.multiplyMatrices(batchPlaced, part.local));
  batch.count += 1;
}

// ---- the picture's tier ---------------------------------------------------------------------------------------------------

// The reaches as written (the high tier's, each reasoned where it is written): a tier draws with a share of them.
const PICTURE_WRITTEN = {
  crowd: { lodDistance: CROWD_VIEW.lodDistance, lodMargin: CROWD_VIEW.lodMargin, fallenLodDistance: CROWD_VIEW.fallenLodDistance, shadowDistance: CROWD_VIEW.shadowDistance, fallenShadowDistance: CROWD_VIEW.fallenShadowDistance, inkDistance: CROWD_VIEW.inkDistance },
  batch: { distance: CROWD_BATCH.distance, margin: CROWD_BATCH.margin },
  faces: { promote: NEAR_FACES.promote, demote: NEAR_FACES.demote, most: NEAR_FACES.most },
};

/** The men's picture as it is drawn now ({ tier, reach, rows }), for boxer and the bench. */
export const PICTURE_NOW = { tier: 'high', reach: 1, rows: 0 };

/**
 * Draw a battle's men on `tier` (deviceclass.js PICTURE_TIERS) in a picture of `rows` drawing-buffer rows: the reaches of the
 * far body, the batches, the shadows, the ink and the photo faces are the written ones times the tier's share for those rows
 * (detailReach: the same height in pixels on a small picture as on the screen they were written for), and what casts and
 * what shares a batch are the tier's. On `high` everything is as written. Called every frame; it does nothing while neither
 * the tier nor the share (to a hundredth) has changed. `hold` (the trailer's full models): nothing is touched.
 */
export function applyPictureTier(view, tier, rows, hold = false) {
  if (hold) return PICTURE_NOW;
  const picture = PICTURE_TIERS[tier] ?? PICTURE_TIERS.high;
  const reach = Math.round(detailReach(tier, rows) * 100) / 100;
  if (PICTURE_NOW.tier === tier && PICTURE_NOW.reach === reach && PICTURE_NOW.applied) return PICTURE_NOW;
  const looksChanged = CROWD_BATCH.looks !== picture.batchLooks || CROWD_BATCH.steel !== picture.batchSteel || CROWD_BATCH.body !== picture.batchBody;
  Object.assign(PICTURE_NOW, { tier, reach, rows, applied: true });
  for (const [name, written] of Object.entries(PICTURE_WRITTEN.crowd)) CROWD_VIEW[name] = written * reach;
  CROWD_BATCH.distance = PICTURE_WRITTEN.batch.distance * reach;
  CROWD_BATCH.margin = PICTURE_WRITTEN.batch.margin * reach;
  NEAR_FACES.promote = PICTURE_WRITTEN.faces.promote * reach;
  NEAR_FACES.demote = PICTURE_WRITTEN.faces.demote * reach;
  NEAR_FACES.most = Math.min(PICTURE_WRITTEN.faces.most, picture.nearFaces);
  CROWD_VIEW.armsShadow = picture.armsShadow;
  CROWD_VIEW.looseKit = picture.looseKit;
  CROWD_BATCH.looks = picture.batchLooks;
  CROWD_BATCH.steel = picture.batchSteel;
  CROWD_BATCH.body = picture.batchBody;
  // (Another rule for who shares a batch: every man is keyed again, and the batches made under the old rule let go.)
  if (looksChanged && view) forgetBatchLooks(view);
  return PICTURE_NOW;
}

/** The batches let go and every man's key forgotten (the rule for who shares one has changed): made again as the men are next drawn far. */
function forgetBatchLooks(view) {
  const state = view.crowdBodies;
  if (!state) return;
  for (const batch of state.batches.values()) disposeBatch(view, batch);
  state.batches.clear();
  for (const fighterView of state.owners) {
    if (!fighterView) continue;
    fighterView.batchKey = null;
    fighterView.batchTint = null;
    fighterView.batchPaint = null;
    fighterView.batchInverses = null;
  }
}
