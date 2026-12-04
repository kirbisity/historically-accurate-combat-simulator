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

const mbFragment = (taps) => /* glsl */ `
uniform sampler2D uFrom;
uniform sampler2D uDepth;
uniform mat4 uReproject;
uniform vec4 uShutter;
varying vec2 vUv;
void main() {
  float z = texture2D(uDepth, vUv).x;
  vec4 back = uReproject * vec4(vUv * 2.0 - 1.0, z * 2.0 - 1.0, 1.0);
  vec2 v = back.w > 1e-4 ? (vUv - (back.xy / back.w * 0.5 + 0.5)) * uShutter.x : vec2(0.0);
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
  const uniforms = () => ({ uFrom: { value: null }, uDepth: { value: null }, uReproject: { value: new THREE.Matrix4() }, uShutter: { value: new THREE.Vector4() } });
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

/** Whether this frame is streaked; if so, the frame's drawers are pointed at the target (motionBlurEnd after). */
export function motionBlurBegin(view) {
  const motion = view.motion;
  if (!motion) return false;
  const state = (view.motionState ??= mbMake(view.renderer));
  const on = state.able && motionBlurOn(motion.level, { still: !motion.hooks && (!motion.live || motion.held), tier: motion.tier });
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
const mbTemp = () => (mbScratch ??= { eye: new THREE.Vector3(), look: new THREE.Quaternion(), inverse: new THREE.Matrix4(), at: {}, euler: new THREE.Euler(0, 0, 0, 'YXZ'), turn: new THREE.Quaternion(), shift: new THREE.Vector3() });

/** The camera's drift put on for the drawing (now: s); false when this view does not breathe now. breathEnd(view) after. */
export function breathBegin(view, now) {
  const motion = view.motion;
  if (!motion) return false;
  const camera = view.camera;
  const hold = (view.breathState ??= { eye: new THREE.Vector3(), look: new THREE.Quaternion(), time: -1, share: 0, on: false, savedEye: new THREE.Vector3(), savedLook: new THREE.Quaternion() });
  const live = motion.breathe && (motion.hooks || (motion.live && !motion.held));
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
