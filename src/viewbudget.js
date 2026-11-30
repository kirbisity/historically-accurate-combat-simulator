// What drawing each man costs each frame, kept within a budget: pure decisions, no drawing (main.js drawWorld asks these for
// every man and horse it draws; render.js and horseview.js do less for a man the budget lets rest).
//
// A battle of a hundred men on a phone has some 8 ms a frame for everything that makes the men look as they do: each man's
// bones laid over his particles (rig.js boneFrames), his weapon, shield and banner placed, his face, hair and cloth stepped,
// his horse posed. Measured (tools: the perfviews bench, a 50 a side custom battle in Chrome at a quarter of an M1 core's speed,
// 2026-11-30) it was 22 ms at the median: every man posed every frame, the men 40 m off and 30 px tall as finely as the man
// played. Engines spend this the way the eye does: by how big a thing is on the screen. A man a few dozen pixels tall posed
// fifteen times a second instead of thirty moves a pixel or two further between poses, which is under what the eye follows in a
// crowd; the men near the camera, the man played and the men he fights are posed every frame as before.
//
// Each knob is kept per quality tier (levelmode/quality.js: high, medium, low; main.js reads a battle's from the device's picture
// tier, deviceclass.js, a phone starting on low; a stage's as its blood and marks do), and is data a native port reads as it is (the Unity side: an Animator's culling mode and update rate by screen
// size, the skinned mesh's LOD, the cloth and hair simulation's distance culling).

import { NEAR_FACES } from './nearfaces.js';

export const VIEW_BUDGET = {
  high: {
    // How often a man is posed, by his height on the screen (CSS px: the canvas's own height, not its device pixels, which on a
    // phone are finer than the eye can tell): bands best first, a man at or over `px` posed every `every` frames, the last band
    // from 0. 80 px: a man about 9 m off on a phone held sideways (390 px tall, the game's lens), 20 m on a desktop's 860 px,
    // where his hands and feet are a few pixels each and a missed frame of a swing shows: every frame. 36 px (some 20 m on the
    // phone): a stride's step between two poses is a pixel or two: every other frame. 16 px (45 m): a figure, every third; under
    // that, a mark in the mass, every fourth.
    pose: [{ px: 80, every: 1 }, { px: 36, every: 2 }, { px: 16, every: 3 }, { px: 0, every: 4 }],
    // A man lying still on the ground who is posed at all (the crowd's still fallen are not: render.js) is posed no more often
    // than this: a body sprawled is moved only by a blow or the press, slowly.
    fallenEvery: 3,
    // A face's expression (faceexpr.js) is stepped only while his head is at least this tall on the screen (CSS px): under 10 px
    // a brow moved by a twentieth of a head is under a pixel. (faceexpr.js FACE_EXPRESSION.near, 12 m, still holds as well.)
    expressionPx: 10,
    // Hair, cloth, a fat belly's slosh and the soft flesh's dents (a man drawn in full: dangle.js, hairswing.js, clothsway.js,
    // fatslosh.js, soft.js) stepped only for the `soft` nearest men drawn in full whose height on the screen is at least `softPx`;
    // the rest keep the hang they had, settled. 4: the man played, his man and the two nearest besides; a full man under 60 px is a
    // lead seen across the field, whose plume's swing is a pixel.
    soft: 4,
    softPx: 60,
    // Crowd men near the camera given photo heads (nearfaces.js): at most `most`, a build no sooner than `every` s after the last.
    // High is NEAR_FACES as measured (16, 0.15 s).
    faces: { most: NEAR_FACES.most, every: NEAR_FACES.every },
    // A horse's own hanging parts (horseview.js: mane, tail, the bard's skirts, stirrups and reins) are swung for the `horseHang`
    // nearest horses at least `horseHangPx` tall on the screen; the others hang still under the horse as it moves.
    horseHang: 4,
    horseHangPx: 70,
    // Spent arrows lying on the ground are placed again (their sight scale for the camera's distance, arrowsight.js) every this
    // many frames: they do not move, and the camera's distance to them changes slowly.
    restingArrowsEvery: 8,
  },
  medium: {
    // A step coarser: a phone's best (deviceclass.js) or a desk that has been dropped to medium. The near men are what it is
    // looked at for: every frame from 90 px (some 8 m on a phone held sideways).
    pose: [{ px: 90, every: 1 }, { px: 40, every: 2 }, { px: 18, every: 3 }, { px: 0, every: 5 }],
    fallenEvery: 4,
    expressionPx: 12,
    soft: 3,
    softPx: 80,
    // Ten heads (the front rank facing the camera) and a build at most four a second: each build is a 14-19 ms hitch.
    faces: { most: 10, every: 0.25 },
    horseHang: 3,
    horseHangPx: 90,
    restingArrowsEvery: 12,
  },
  low: {
    // A phone's start (deviceclass.js), the cheapest that still reads as men fighting: the men near the camera (100 px, some
    // 7 m on a phone held sideways, the front rank of a fight it follows) posed every frame, the field at half rate or less,
    // the far mass a few times a second.
    pose: [{ px: 100, every: 1 }, { px: 50, every: 2 }, { px: 24, every: 4 }, { px: 0, every: 6 }],
    fallenEvery: 6,
    expressionPx: 16,
    soft: 2,
    softPx: 110,
    // Six heads, a build at most every 0.4 s.
    faces: { most: 6, every: 0.4 },
    horseHang: 2,
    horseHangPx: 120,
    restingArrowsEvery: 16,
  },
};

/** The budget off (`boxer.viewBudget(false)`, for before/after comparison): every man posed and stepped every frame, as before. */
export const viewBudgetSwitch = { on: true };

/** The budget of a tier by name (anything unknown is `high`). */
export const viewBudgetOf = (tier) => VIEW_BUDGET[tier] ?? VIEW_BUDGET.high;

// (nearfaces.js reads its own config: one per tier, made once, so no frame makes one.)
const FACE_CONFIGS = Object.fromEntries(Object.entries(VIEW_BUDGET).map(([name, tier]) => [name, { ...NEAR_FACES, ...tier.faces }]));

/** NEAR_FACES with a tier's cap and build rate (the same object each call); NEAR_FACES itself while the budget is off. */
export function nearFacesConfig(tier) {
  if (!viewBudgetSwitch.on) return NEAR_FACES;
  const config = FACE_CONFIGS[tier] ?? FACE_CONFIGS.high;
  // (Turned off or retuned in NEAR_FACES at run time, the tier follows: `on` and the distances are NEAR_FACES' own.)
  config.on = NEAR_FACES.on;
  config.promote = NEAR_FACES.promote;
  config.demote = NEAR_FACES.demote;
  return config;
}

/** Pixels (CSS) one metre spans one metre from a camera of vertical field of view `fovDeg` on a view `heightPx` tall. */
export function screenScale(heightPx, fovDeg) {
  return Math.max(1, heightPx) / (2 * Math.tan((fovDeg * Math.PI) / 360));
}

/** How tall (CSS px) a thing `size` m tall is at `distance` m, for a `scale` from screenScale. */
export function screenPx(scale, size, distance) {
  return (scale * size) / Math.max(0.05, distance);
}

/** Every how many frames a man `px` tall on the screen is posed (the tier's `pose` bands). */
export function poseEvery(budget, px) {
  const bands = budget.pose;
  for (let band = 0; band < bands.length; band += 1) if (px >= bands[band].px) return bands[band].every;
  return bands[bands.length - 1].every;
}

/**
 * Whether a thing posed every `every` frames is posed on frame `frame`: on its own beat, `phase` (his id), so the men of a band are
 * spread over its frames and not all posed on one.
 */
export function poseDue(every, frame, phase) {
  return every <= 1 || (frame + phase) % every === 0;
}

/**
 * The `count` nearest of `candidates` (each { distance, ... }, the array reordered in place, nearest first) marked `soft = true`,
 * the rest `soft = false`. A few men at most (the men drawn in full, the horses): a plain insertion sort.
 */
export function markNearest(candidates, length, count) {
  for (let at = 1; at < length; at += 1) {
    const item = candidates[at];
    let to = at - 1;
    while (to >= 0 && candidates[to].distance > item.distance) {
      candidates[to + 1] = candidates[to];
      to -= 1;
    }
    candidates[to + 1] = item;
  }
  for (let at = 0; at < length; at += 1) candidates[at].soft = at < count;
}
