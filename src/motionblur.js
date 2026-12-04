// The camera's shutter and its hand: pure decisions, no drawing (motionblurview.js draws). A real camera's shutter stays open
// a while, and whatever moves across the picture in that while is drawn out along its way: the land swept past a panning
// camera, the jolt of a shake, a body falling. And a camera held by a man is never quite still: it drifts with his breath.
//
//   MOTION_BLUR                 the levels (off, subtle, cinematic): each a shutter time and the longest streak
//   motionBlurDefault(device, reducedMotion)   the level a device starts on: off on a phone or tablet, subtle on a desk
//   motionBlurLevelOf(stored, device)          the level in force: the one the player chose, else the device's default
//   shutterScale(level, dt)     the share of a frame's motion drawn: the shutter time over the frame's (s), the same streak at any fps
//   motionBlurOn(level, frame)  whether to blur this frame: never a still (a poster, a portrait, a capture, a test hook's frame)
//   breathOffset(t, out)        the hand's drift at time t (s): metres and radians, slow (0.1 to 0.3 Hz) and very small
//   breathFade(speed, turn)     how much of the drift shows while the camera itself moves (m/s, rad/s): none in a fast move
//
// Render-only: nothing here reaches the simulation, the aim or the controls.

export const MOTION_BLUR = {
  // The shutter's time (s) at each level, whatever the frame rate: subtle, a 180-degree shutter at 60 fps (1/120 s);
  // cinematic, film's 180 degrees at 24 fps (1/48 s). `most`: the longest streak, a share of the picture's height;
  // `taps`: the samples along it; `movers`: the nearest men (each with his horse) whose own motion is drawn, the rest
  // streaked by the camera alone.
  levels: {
    off: { shutter: 0, most: 0, taps: 0, movers: 0 },
    subtle: { shutter: 1 / 120, most: 0.025, taps: 8, movers: 6 },
    cinematic: { shutter: 1 / 48, most: 0.05, taps: 12, movers: 12 },
  },
  // A camera that jumps further than this in a frame (m, rad: a cut to another shot) is not streaked across the jump.
  cutMove: 4,
  cutTurn: 0.6,
  // The longest frame a streak is measured over (s): after a stall the motion is not one sweep.
  longestFrame: 0.1,
  storageKey: 'hacs.motionBlur',
  breathKey: 'hacs.cameraBreath',
};

export const MOTION_BLUR_LEVELS = ['off', 'subtle', 'cinematic'];

/** The level a device starts on: a desk's picture is streaked a little; a phone's or a tablet's, or the lowest tier, not at all. */
export function motionBlurDefault(device) {
  if (!device || device.kind === 'phone' || device.kind === 'tablet') return 'off';
  if (device.start === 'low') return 'off';
  return 'subtle';
}

/** The level in force: what the player chose (kept), else the device's default. */
export function motionBlurLevelOf(stored, device) {
  return MOTION_BLUR_LEVELS.includes(stored) ? stored : motionBlurDefault(device);
}

/** The share of a frame's motion on the screen that the shutter draws out: its time over the frame's, at any frame rate. */
export function shutterScale(level, dt) {
  const spec = MOTION_BLUR.levels[level] ?? MOTION_BLUR.levels.off;
  if (!spec.shutter || !(dt > 0)) return 0;
  return spec.shutter / Math.min(dt, MOTION_BLUR.longestFrame);
}

/**
 * Whether this frame is streaked. `frame`: { still } a picture taken as a still (a poster, a portrait, a capture, a frame a test
 * hook played), { tier } the picture's tier now ('low': none, the card is short of time already).
 */
export function motionBlurOn(level, frame = {}) {
  if (!MOTION_BLUR.levels[level]?.shutter) return false;
  if (frame.still) return false;
  if (frame.tier === 'low') return false;
  return true;
}

/** Whether the camera breathes on a device, unless the player said: not for a visitor who asks for less motion, nor on a phone. */
export function breathDefault(device, reducedMotion) {
  if (reducedMotion) return false;
  return !(device && device.kind === 'phone');
}

export const CAMERA_BREATH = {
  // Each a sum of slow sines (Hz, amplitude): a few centimetres of drift, a fifth of a degree of turn, next to no roll.
  x: [[0.13, 0.012], [0.29, 0.005]],
  y: [[0.21, 0.010], [0.11, 0.004]],
  z: [[0.17, 0.008]],
  yaw: [[0.11, 0.0022], [0.23, 0.0009]],
  pitch: [[0.19, 0.0018], [0.27, 0.0007]],
  roll: [[0.15, 0.0004]],
  // The drift fades out while the camera itself moves faster than these (m/s, rad/s): it is gone by twice them.
  fadeSpeed: 1.5,
  fadeTurn: 0.6,
  // How quickly the drift comes back or goes (s, its time constant).
  settle: 0.6,
};

const CAMERA_BREATH_PHASES = { x: 0.3, y: 1.7, z: 2.9, yaw: 4.1, pitch: 5.3, roll: 0.9 };

/** The hand's drift at time `t` (s): { x, y, z } m in the camera's own frame, { yaw, pitch, roll } rad. */
export function breathOffset(t, out = {}) {
  for (const key of ['x', 'y', 'z', 'yaw', 'pitch', 'roll']) {
    let sum = 0;
    for (const [hz, amplitude] of CAMERA_BREATH[key]) sum += amplitude * Math.sin(2 * Math.PI * hz * t + CAMERA_BREATH_PHASES[key] * (1 + hz));
    out[key] = sum;
  }
  return out;
}

/** The share of the drift shown while the camera moves at `speed` m/s and turns at `turn` rad/s: 1 still, 0 at twice the limits. */
export function breathFade(speed, turn) {
  const over = Math.max(speed / CAMERA_BREATH.fadeSpeed, turn / CAMERA_BREATH.fadeTurn);
  return Math.max(0, Math.min(1, 2 - over));
}
