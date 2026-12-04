// The shutter drawn (motionblur.js decides): the frame is drawn to a target with its depth, and a last pass draws each
// point of it out along the way it crossed the screen while the shutter was open. The camera's own motion is read from the
// depth and the last frame's view (each point put back where the last frame's camera saw it); `view.frameTarget` tells the
// frame's drawers (looks.js drawFrame, env/post.js) where to draw, and `view.frameDepth` is the depth they leave.
// The camera's breath (motionblur.js breathOffset) is put on the camera for the drawing only, and taken off after: nothing the
// game reads of the camera (the aim, the controls, the physics) ever has it.
//
//   motionBlurBegin(view)   before the frame is drawn: true when this frame is drawn to the target (then motionBlurEnd after)
//   motionBlurEnd(view)     the frame streaked onto the canvas
//   breathBegin(view, now)  the drift put on the camera (now: s); breathEnd(view) takes it off
//
// `view.motion`: { level, breathe, live, hooks, dt, tier }, kept by main.js; a view without it (a portrait, the creator's
// preview, a poster's stage) is never streaked and never breathes.

/* global THREE */

import { CAMERA_BREATH, MOTION_BLUR, breathFade, breathOffset, motionBlurOn, shutterScale } from './motionblur.js';

const MB_VERTEX = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`;

// What moves of itself (a man's body and limbs, a horse): each point's place on the screen now and a frame ago, from his
// pieces' last placing and their bones' (skinned linearly here, where his own materials may blend the bones as dual
// quaternions: near enough for a streak). rg: the motion on the screen (uv) this frame; b: the depth drawn; a: 1.
const MB_MOVER_VERTEX = /* glsl */ `
#include <common>
#include <skinning_pars_vertex>
uniform mat4 uThenModel;
uniform mat4 uThenSeen;
#if defined(USE_SKINNING) && defined(BONE_TEXTURE)
uniform sampler2D uThenBones;
mat4 thenBone(const in float i) {
  float j = i * 4.0;
  float x = mod(j, float(boneTextureSize));
  float y = floor(j / float(boneTextureSize));
  float dx = 1.0 / float(boneTextureSize);
  float dy = 1.0 / float(boneTextureSize);
  y = dy * (y + 0.5);
  return mat4(texture2D(uThenBones, vec2(dx * (x + 0.5), y)), texture2D(uThenBones, vec2(dx * (x + 1.5), y)),
    texture2D(uThenBones, vec2(dx * (x + 2.5), y)), texture2D(uThenBones, vec2(dx * (x + 3.5), y)));
}
#elif defined(USE_SKINNING)
mat4 thenBone(const in float i) { return getBoneMatrix(i); }
#endif
varying vec4 vNow;
varying vec4 vThen;
void main() {
  #include <skinbase_vertex>
  #include <begin_vertex>
  vec3 then = transformed;
  #include <skinning_vertex>
  #ifdef USE_SKINNING
    vec4 bound = bindMatrix * vec4(then, 1.0);
    vec4 moved = thenBone(skinIndex.x) * bound * skinWeight.x + thenBone(skinIndex.y) * bound * skinWeight.y
      + thenBone(skinIndex.z) * bound * skinWeight.z + thenBone(skinIndex.w) * bound * skinWeight.w;
    then = (bindMatrixInverse * moved).xyz;
  #endif
  vNow = projectionMatrix * modelViewMatrix * vec4(transformed, 1.0);
  vThen = uThenSeen * uThenModel * vec4(then, 1.0);
  gl_Position = vNow;
}`;

const MB_MOVER_FRAGMENT = /* glsl */ `
varying vec4 vNow;
varying vec4 vThen;
void main() {
  vec2 now = vNow.xy / vNow.w;
  vec2 then = vThen.w > 1e-4 ? vThen.xy / vThen.w : now;
  gl_FragColor = vec4((now - then) * 0.5, gl_FragCoord.z, 1.0);
}`;

const mbFragment = (taps) => /* glsl */ `
uniform sampler2D uFrom;
uniform sampler2D uDepth;
uniform sampler2D uMovers;
uniform mat4 uReproject;
uniform vec4 uShutter;
uniform vec3 uRange;
varying vec2 vUv;
float mbMetres(float z) { return uRange.x * uRange.y / (uRange.y - z * (uRange.y - uRange.x)); }
void main() {
  float z = texture2D(uDepth, vUv).x;
  vec4 back = uReproject * vec4(vUv * 2.0 - 1.0, z * 2.0 - 1.0, 1.0);
  vec2 v = back.w > 1e-4 ? (vUv - (back.xy / back.w * 0.5 + 0.5)) * uShutter.x : vec2(0.0);
  // (Where a moving thing is what is seen here, not something standing before it: its own motion.)
  if (uRange.z > 0.0) {
    vec4 mover = texture2D(uMovers, vUv);
    if (mover.a > 0.5) {
      float here = mbMetres(z);
      if (abs(mbMetres(mover.b) - here) < 0.12 + 0.02 * here) v = mover.rg * uShutter.x;
    }
  }
  vec2 tall = v * vec2(uShutter.w, 1.0);
  float span = length(tall);
  if (span > uShutter.y) v *= uShutter.y / span;
  vec4 here = texture2D(uFrom, vUv);
  if (span * uShutter.z < 0.5) { gl_FragColor = vec4(here.rgb, 1.0); return; }
  float jitter = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
  vec3 sum = vec3(0.0);
  for (int i = 0; i < ${taps}; i++) {
    float t = (float(i) + 0.5 + jitter) / ${taps.toFixed(1)} - 0.5;
    sum += texture2D(uFrom, clamp(vUv + v * t, vec2(0.0), vec2(1.0))).rgb;
  }
  gl_FragColor = vec4(sum / ${taps.toFixed(1)}, 1.0);
}`;

function mbMake(renderer) {
  const able = renderer.capabilities.isWebGL2;
  const uniforms = () => ({ uFrom: { value: null }, uDepth: { value: null }, uMovers: { value: null }, uReproject: { value: new THREE.Matrix4() }, uShutter: { value: new THREE.Vector4() }, uRange: { value: new THREE.Vector3() } });
  const pass = (taps) => new THREE.ShaderMaterial({ vertexShader: MB_VERTEX, fragmentShader: mbFragment(taps), uniforms: uniforms(), depthTest: false, depthWrite: false, toneMapped: false, fog: false });
  const passes = {};
  for (const [name, spec] of Object.entries(MOTION_BLUR.levels)) if (spec.taps) passes[name] = pass(spec.taps);
  const state = {
    able,
    passes,
    target: null,
    width: 0,
    height: 0,
    size: new THREE.Vector2(),
    scene: new THREE.Scene(),
    camera: new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1),
    quad: new THREE.Mesh(new THREE.PlaneGeometry(2, 2), passes.subtle),
    seen: new THREE.Matrix4(),
    seenBefore: new THREE.Matrix4(),
    eye: new THREE.Vector3(),
    look: new THREE.Quaternion(),
    valid: false,
  };
  state.quad.frustumCulled = false;
  state.scene.add(state.quad);
  return state;
}

function mbSize(state, renderer, width, height) {
  if (state.target && state.width === width && state.height === height && state.encoding === renderer.outputEncoding) return;
  state.target?.depthTexture?.dispose();
  state.target?.dispose();
  const target = new THREE.WebGLMultisampleRenderTarget(width, height, { format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: true, stencilBuffer: false });
  target.texture.generateMipmaps = false;
  // (The scene's materials write what they write to the canvas: its colour encoding.)
  target.texture.encoding = renderer.outputEncoding;
  target.depthTexture = new THREE.DepthTexture(width, height, THREE.UnsignedIntType);
  state.target = target;
  state.width = width;
  state.height = height;
  state.encoding = renderer.outputEncoding;
}

// The moving things' last placing, by mesh (its world matrix) and by skeleton (its bones' matrices, as a texture), and the
// frame each was kept in: a thing not drawn last frame starts again from where it is (no streak across the gap).
const mbThen = new WeakMap();
let mbFrame = 0;
const mbMoverHook = () => {};

function mbMoverMaterial(mesh) {
  const kept = mbThen.get(mesh);
  if (kept?.material) return kept.material;
  const material = new THREE.ShaderMaterial({
    vertexShader: MB_MOVER_VERTEX, fragmentShader: MB_MOVER_FRAGMENT, skinning: Boolean(mesh.isSkinnedMesh), toneMapped: false, fog: false, side: THREE.DoubleSide,
    uniforms: { uThenModel: { value: new THREE.Matrix4() }, uThenSeen: { value: new THREE.Matrix4() }, uThenBones: { value: null } },
  });
  return material;
}

function mbBonesThen(skeleton) {
  let kept = mbThen.get(skeleton);
  if (!kept || kept.data.length !== skeleton.boneMatrices.length) {
    kept?.texture?.dispose();
    const size = skeleton.boneTextureSize || Math.max(4, Math.ceil(Math.sqrt(skeleton.boneMatrices.length / 4)));
    const data = new Float32Array(size * size * 4);
    kept = { data, texture: new THREE.DataTexture(data, size, size, THREE.RGBAFormat, THREE.FloatType), frame: -1 };
    mbThen.set(skeleton, kept);
  }
  return kept;
}

/**
 * The moving things' own motion drawn to the movers' target: each of `motion.movers` (a root: a man's or a horse's group),
 * its meshes drawn with their last placing and this one. Returns whether anything was drawn.
 */
function mbDrawMovers(view, state, cut) {
  const roots = view.motion.movers;
  if (!roots?.length) return false;
  const renderer = view.renderer;
  const camera = view.camera;
  mbFrame += 1;
  if (!state.movers || state.movers.width !== state.width || state.movers.height !== state.height) {
    state.movers?.dispose();
    state.movers = new THREE.WebGLRenderTarget(state.width, state.height, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: true, stencilBuffer: false });
    state.movers.texture.generateMipmaps = false;
  }
  const meshes = state.moverMeshes ?? (state.moverMeshes = []);
  meshes.length = 0;
  // (What is not drawn with the motion's material is hidden for the pass: a weapon, whose streak is its trail's (combatfx.js),
  // and anything drawn as points, lines or copies.)
  const hidden = state.moverHidden ?? (state.moverHidden = []);
  hidden.length = 0;
  const skip = view.motion.moverSkip;
  const walk = (object) => {
    if (!object.visible) return;
    if (skip?.has(object) || object.isInstancedMesh || object.isPoints || object.isLine || object.isSprite || (object.isMesh && !object.material)) {
      object.visible = false;
      hidden.push(object);
      return;
    }
    if (object.isMesh) meshes.push(object);
    for (const child of object.children) walk(child);
  };
  for (const root of roots) if (root?.visible) walk(root);
  const swapped = state.moverSwapped ?? (state.moverSwapped = []);
  swapped.length = 0;
  for (const mesh of meshes) {
    const material = mbMoverMaterial(mesh);
    let kept = mbThen.get(mesh);
    if (!kept) mbThen.set(mesh, (kept = { material, model: new THREE.Matrix4(), frame: -1 }));
    const u = material.uniforms;
    const fresh = cut || kept.frame !== mbFrame - 1;
    u.uThenModel.value.copy(fresh ? mesh.matrixWorld : kept.model);
    u.uThenSeen.value.copy(fresh ? state.seen : state.seenBefore);
    if (mesh.isSkinnedMesh) {
      const bones = mbBonesThen(mesh.skeleton);
      if (bones.frame !== mbFrame - 1 && bones.frame !== mbFrame) bones.data.set(mesh.skeleton.boneMatrices);
      bones.texture.needsUpdate = bones.frame !== mbFrame;
      u.uThenBones.value = bones.texture;
    }
    swapped.push(mesh, mesh.material, mesh.onBeforeRender, mesh.castShadow);
    mesh.material = material;
    mesh.onBeforeRender = mbMoverHook;
  }
  const clear = renderer.getClearColor(mbTemp().clear);
  const alpha = renderer.getClearAlpha();
  const autoClear = renderer.autoClear;
  renderer.setRenderTarget(state.movers);
  renderer.setClearColor(0x000000, 0);
  renderer.clear(true, true, false);
  renderer.autoClear = false;
  for (const root of roots) if (root?.visible) renderer.render(root, camera);
  renderer.autoClear = autoClear;
  renderer.setClearColor(clear, alpha);
  for (const object of hidden) object.visible = true;
  for (let at = 0; at < swapped.length; at += 4) {
    const mesh = swapped[at];
    mesh.material = swapped[at + 1];
    mesh.onBeforeRender = swapped[at + 2];
    const kept = mbThen.get(mesh);
    kept.model.copy(mesh.matrixWorld);
    kept.frame = mbFrame;
    if (mesh.isSkinnedMesh) {
      const bones = mbThen.get(mesh.skeleton);
      // (Kept once a frame, after every mesh of the skeleton has read last frame's.)
      if (bones.frame !== mbFrame) {
        bones.next = true;
        bones.frame = mbFrame;
      }
    }
  }
  for (let at = 0; at < swapped.length; at += 4) {
    const mesh = swapped[at];
    if (!mesh.isSkinnedMesh) continue;
    const bones = mbThen.get(mesh.skeleton);
    if (bones.next) {
      bones.data.set(mesh.skeleton.boneMatrices);
      bones.next = false;
    }
  }
  return meshes.length > 0;
}

/** Whether this frame is streaked; if so, the frame's drawers are pointed at the target (motionBlurEnd after). */
export function motionBlurBegin(view) {
  const motion = view.motion;
  if (!motion) return false;
  const state = (view.motionState ??= mbMake(view.renderer));
  const on = state.able && motionBlurOn(motion.level, { still: !motion.hooks && (!motion.live || motion.held || motion.automated), tier: motion.tier });
  if (!on) {
    state.valid = false;
    return false;
  }
  view.renderer.getDrawingBufferSize(state.size);
  mbSize(state, view.renderer, state.size.x, state.size.y);
  view.frameTarget = state.target;
  view.frameDepth = null;
  return true;
}

/** The frame on the target streaked onto the canvas, by the camera's motion since the last frame. */
export function motionBlurEnd(view) {
  const state = view.motionState;
  const motion = view.motion;
  const renderer = view.renderer;
  const camera = view.camera;
  view.frameTarget = null;
  state.seen.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
  const eye = camera.getWorldPosition(mbTemp().eye);
  const look = camera.getWorldQuaternion(mbTemp().look);
  // (A cut to another shot is not one sweep: nothing streaked across it.)
  const cut = !state.valid || eye.distanceTo(state.eye) > MOTION_BLUR.cutMove || 2 * Math.acos(Math.min(1, Math.abs(look.dot(state.look)))) > MOTION_BLUR.cutTurn;
  const pass = state.passes[motion.level] ?? state.passes.subtle;
  const u = pass.uniforms;
  u.uFrom.value = state.target.texture;
  u.uDepth.value = view.frameDepth ?? state.target.depthTexture;
  if (cut) u.uReproject.value.identity();
  else u.uReproject.value.copy(state.seenBefore).multiply(mbTemp().inverse.copy(state.seen).invert());
  u.uShutter.value.set(shutterScale(motion.level, motion.dt), MOTION_BLUR.levels[motion.level].most, state.height, state.width / Math.max(1, state.height));
  // (The moving things' own motion, where the level has it: motionblur.js `movers`.)
  const movers = MOTION_BLUR.levels[motion.level].movers && mbDrawMovers(view, state, cut);
  u.uMovers.value = movers ? state.movers.texture : null;
  u.uRange.value.set(camera.near, camera.far, movers ? 1 : 0);
  state.quad.material = pass;
  renderer.setRenderTarget(null);
  renderer.render(state.scene, state.camera);
  state.seenBefore.copy(state.seen);
  state.eye.copy(eye);
  state.look.copy(look);
  state.valid = true;
  view.frameDepth = null;
}

// (Scratch, made at first use: this file is read where there is no THREE, the tests.)
let mbScratch = null;
const mbTemp = () => (mbScratch ??= { eye: new THREE.Vector3(), look: new THREE.Quaternion(), inverse: new THREE.Matrix4(), at: {}, euler: new THREE.Euler(0, 0, 0, 'YXZ'), turn: new THREE.Quaternion(), shift: new THREE.Vector3(), clear: new THREE.Color() });

/** The camera's drift put on for the drawing (now: s); false when this view does not breathe now. breathEnd(view) after. */
export function breathBegin(view, now) {
  const motion = view.motion;
  if (!motion) return false;
  const camera = view.camera;
  const hold = (view.breathState ??= { eye: new THREE.Vector3(), look: new THREE.Quaternion(), time: -1, share: 0, on: false, savedEye: new THREE.Vector3(), savedLook: new THREE.Quaternion() });
  const live = motion.breathe && (motion.hooks || (motion.live && !motion.held && !motion.automated));
  // How fast the camera moves on its own (its rig, the player's turn of it): the drift stands aside for that.
  const dt = hold.time < 0 ? 0 : Math.min(0.1, now - hold.time);
  let want = live ? 1 : 0;
  if (live && dt > 0) {
    const speed = camera.position.distanceTo(hold.eye) / dt;
    const turn = (2 * Math.acos(Math.min(1, Math.abs(camera.quaternion.dot(hold.look))))) / dt;
    want = breathFade(speed, turn) * (1 - (motion.aiming ?? 0));
  }
  hold.share = live ? hold.share + (want - hold.share) * (dt > 0 ? 1 - Math.exp(-dt / CAMERA_BREATH.settle) : 0) : 0;
  hold.eye.copy(camera.position);
  hold.look.copy(camera.quaternion);
  hold.time = now;
  if (hold.share < 1e-3) return false;
  hold.savedEye.copy(camera.position);
  hold.savedLook.copy(camera.quaternion);
  const drift = breathOffset(now, mbTemp().at);
  const share = hold.share;
  mbTemp().shift.set(drift.x * share, drift.y * share, drift.z * share).applyQuaternion(camera.quaternion);
  camera.position.add(mbTemp().shift);
  mbTemp().euler.set(drift.pitch * share, drift.yaw * share, drift.roll * share, 'YXZ');
  camera.quaternion.multiply(mbTemp().turn.setFromEuler(mbTemp().euler));
  camera.updateMatrixWorld();
  hold.on = true;
  return true;
}

/** The camera as the game left it. */
export function breathEnd(view) {
  const hold = view.breathState;
  if (!hold?.on) return;
  view.camera.position.copy(hold.savedEye);
  view.camera.quaternion.copy(hold.savedLook);
  view.camera.updateMatrixWorld();
  hold.on = false;
}
