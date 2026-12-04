// What kind of device the game is on, and what picture it starts with: pure data and decisions (no drawing, no DOM: the page's
// signals are handed in). A device is a phone, a tablet or a desktop by how it is pointed at and how big its screen is; its class
// gives the quality tier a battle's picture starts on (levelmode/quality.js: high, medium, low), the best tier it is ever given,
// and the caps on pixels that go with a screen held in the hand. main.js reads the class once (`readDeviceSignals`,
// `deviceClassOf`), `?device=phone` in the address or `boxer.deviceClass('phone')` puts one on by hand, and every system keeps its
// own table by tier (PICTURE_TIERS below for the men, their shadows and their batches; env/config.js ENV.quality for the open air;
// levelmode/quality.js for a stage). The processor's speed is not asked: no browser tells it, and the frame times do (adaptres.js
// for the pixels, env/index.js envAdapt for the grass), from the start this class gives them.
//
// Every table here is engine-neutral (names, metres, texels, counts): a native build reads the same tables into its own quality
// levels.

import { TIER_NAMES } from './levelmode/quality.js';

/** The classes, and what each starts with. */
export const DEVICE_CLASSES = {
  // A phone: a screen of a hand's width, its processor a third to a half of a desk's and held there by its heat. It starts on the
  // cheapest picture and is never given the dearest (the walk of the air's shade along every sight line, the far ink, a second
  // rank of photo faces: none of them shows on six inches).
  phone: {
    start: 'low', best: 'medium',
    // A battle is drawn at no more than this pixel ratio (a duel keeps the screen's own, up to the renderer's 2): at 1.5 an
    // 844 x 390 screen is 1266 x 585, 0.74 million pixels, a quarter of a 1440 x 900 desk at the same ratio; a phone's card
    // is about that much weaker than a laptop's, so the two wait on their cards alike. With the screen's own smoothing of
    // edges (the renderer's antialias) left on, as on a desk (both the user's call, 2026-11-30).
    battleRatioMost: 1.5,
    // The fewest rows the adaptive resolution may come down to (adaptres.js minRows, a desk's 540): a phone's 390 rows of
    // screen are under three inches high, so its own rows (ratio 1, 330 thousand pixels in landscape) are as fine to the eye
    // as 540 on a monitor, and a card that cannot keep up has somewhere to go.
    minRows: 390,
    // The share of each side of the detail pictures (the cloth atlas, the armour tiles: detailmaps.js `sideShare`) the card
    // is given: half, a quarter of their memory. A phone's picture shows a tile at a quarter of the pixels a desk's does,
    // and its browser tab is closed by the system somewhere past a gigabyte.
    detailSide: 0.5,
    // The sets of the cloth's folds drawn (detailmaps.js DETAIL_MAPS `folds`): the drape's ripples and the creases at the joints,
    // without the finer ripples within them (under a phone's coarser pixel, and a shader's worth of noise saved).
    clothFolds: 1,
  },
  // A tablet: a phone's processor behind a screen as big as a small laptop's. The middle picture, and the best where it keeps up.
  tablet: { start: 'medium', best: 'high', battleRatioMost: 1.5, minRows: 540, detailSide: 1, clothFolds: 2 },
  // A desk or a laptop: the picture as designed.
  desktop: { start: 'high', best: 'high', battleRatioMost: 1.5, minRows: 540, detailSide: 1, clothFolds: 2 },
};

export const DEVICE_KINDS = Object.keys(DEVICE_CLASSES);

export const DEVICE_RULES = {
  // A touch device whose screen's shorter side is under this many CSS pixels is a phone, else a tablet: the largest phones are
  // 430 to 480 wide, the smallest tablets 600 (approximate figures for current devices; 600 is also Android's own boundary
  // between a phone's and a tablet's layout).
  tabletFrom: 600,
  // A desk with no more memory (GB, navigator.deviceMemory where the browser tells it) or logical cores than these starts on the
  // middle tier: an old or cheap laptop. A machine that does not say is taken at its word as a desk.
  weakMemoryGb: 4,
  weakCores: 4,
};

/**
 * The signals a page has of its device, read from `scope` (the window): whether the first pointer is coarse (a finger), how many
 * touch points, the screen's size in CSS pixels, its pixel ratio, the memory and cores the browser admits to, and an override in
 * the address (`?device=phone`). Never throws; anything not told is null.
 */
export function readDeviceSignals(scope = globalThis) {
  const ask = (query) => {
    try {
      return typeof scope.matchMedia === 'function' ? scope.matchMedia(query).matches : null;
    } catch {
      return null;
    }
  };
  let asked = null;
  try {
    asked = new URLSearchParams(scope.location?.search ?? '').get('device');
  } catch {
    // (No address to read: nothing asked.)
  }
  const screen = scope.screen ?? {};
  return {
    coarse: ask('(pointer: coarse)'),
    touchPoints: scope.navigator?.maxTouchPoints ?? null,
    screen: Number.isFinite(screen.width) && Number.isFinite(screen.height) ? [screen.width, screen.height] : null,
    pixelRatio: scope.devicePixelRatio ?? null,
    memoryGb: scope.navigator?.deviceMemory ?? null,
    cores: scope.navigator?.hardwareConcurrency ?? null,
    asked: DEVICE_KINDS.includes(asked) ? asked : null,
  };
}

/**
 * The device's class from its signals: { kind, start, best, ...caps, why }. `asked` (the address's, or `override`: boxer's) wins;
 * else a coarse first pointer is a phone or a tablet by the screen's shorter side, anything else a desk, which starts a tier
 * down where it admits to little memory or few cores.
 */
export function deviceClassOf(signals = {}, override = null, rules = DEVICE_RULES) {
  const asked = DEVICE_KINDS.includes(override) ? override : signals.asked ?? null;
  if (asked) return { kind: asked, ...DEVICE_CLASSES[asked], why: 'asked' };
  if (signals.coarse) {
    const short = signals.screen ? Math.min(...signals.screen) : 0;
    const kind = short >= rules.tabletFrom ? 'tablet' : 'phone';
    return { kind, ...DEVICE_CLASSES[kind], why: `a finger's pointer, the screen's shorter side ${short || 'unknown'}` };
  }
  const weak = (signals.memoryGb !== null && signals.memoryGb !== undefined && signals.memoryGb <= rules.weakMemoryGb)
    || (signals.cores !== null && signals.cores !== undefined && signals.cores <= rules.weakCores);
  return { kind: 'desktop', ...DEVICE_CLASSES.desktop, ...(weak ? { start: 'medium' } : null), why: weak ? 'a desk of little memory or few cores' : 'a desk' };
}

/** The better of two tiers no better than `best` (a tier asked for, held under a class's cap). */
export function tierUnder(tier, best) {
  const at = Math.max(TIER_NAMES.indexOf(tier), TIER_NAMES.indexOf(best), 0);
  return TIER_NAMES[at];
}

/**
 * The tier a battle's men are drawn on: the quality held in the settings ('high' or 'low': levelmode/quality.js QUALITY_MODES),
 * else ('auto') the class's start.
 */
export const pictureTierOf = (device, mode) => (mode === 'high' || mode === 'low' ? mode : device.start);

// ---- the men's picture by tier ------------------------------------------------------------------------------------------------
//
// How a battle's men are drawn on each tier: how far the full body, the ink, the shadow and the photo faces reach, what casts,
// and how alike two men must look to be drawn as copies of one body. `high` is the picture as designed: every figure is the
// one written where the thing is drawn (crowdview.js CROWD_VIEW, crowdbatch.js CROWD_BATCH, nearfaces.js NEAR_FACES), untouched.

export const PICTURE_TIERS = {
  high: {
    // The reaches (m) written in CROWD_VIEW, CROWD_BATCH and NEAR_FACES were set for a man's height in pixels on a desk's
    // screen (a man of a hundred pixels at 12 m, of ninety at 30 m on 1440 rows). `detailRows` null: used as written.
    detailRows: null, reachLeast: 1,
    nearFaces: 16,
    // What a crowd's weapons, shields and banners cast: 'all' every one of them, wherever its man is.
    armsShadow: 'all',
    // What lies or flies loose (a weapon dropped, a shield, a helmet knocked off): 'own', each its own model with its ink.
    looseKit: 'own',
    // How alike two men must be for one batch (crowdbatch.js batchKey): 'exact', in everything a far body shows.
    batchLooks: 'exact',
    // Who of a battle is a model of his own from the start (main.js rebuildViews): 'both' sides' leading men.
    leads: 'both',
    // A far batch's steel: 'apart', its own mesh with its shine.
    batchSteel: 'apart',
    // The body a far batch draws: 'far', the far body itself.
    batchBody: 'far',
  },
  medium: {
    // The same reaches kept at the same height in pixels: scaled by the picture's rows over `detailRows`, the rows the figures
    // were written for (a 1080-row picture, the smaller of the two they name), and never under `reachLeast` of what is
    // written. A 768-row tablet picture draws the far body from 8.5 m, where a man is as tall in pixels as at 12 m on a desk.
    detailRows: 1080, reachLeast: 0.6,
    // Photo faces at once (nearfaces.js `most`): the front rank and a few behind it.
    nearFaces: 10,
    // 'withMan': a weapon casts where its man does (within his shadow's reach and the shadow map), not past it: a spear's
    // shadow with no man's under it was two draw calls for a line a pixel wide.
    armsShadow: 'withMan',
    // 'batch': each a copy in its kind's batch (crowdview.js CrowdBatch, as a resting weapon already was), in flight as at rest,
    // casting within the men's shadow reach: a dropped matchlock in the air was ten draw calls and ten more in each shadow map,
    // a bow fifty, a helmet a dozen; a kind's copies are one or two however many fly. What is lost is their ink, which a crowd's
    // arms in the hand have never had.
    looseKit: 'batch',
    // 'paint': men of one cut and build are one batch whatever their colours; each copy is tinted to its own cloth, hair
    // and skin (crowdbatch.js paint slots). What is lost is a far man's own beard, the cut of his hair and his own girth:
    // the batch's first man's are drawn (the user's call, 2026-11-30).
    batchLooks: 'paint',
    // 'played': only the man played, once a man is taken; a battle watched has none (a full model is fifty to a hundred
    // draw calls at any distance, and has no far body; the nearest men are given faces by distance all the same) (the user's
    // call, 2026-11-30).
    leads: 'played',
    batchSteel: 'apart',
    // 'farther': a coarser body for the batches, a third of the far body's triangles (crowdbatch.js CROWD_BATCH.fartherCells).
    batchBody: 'farther',
  },
  low: {
    // A phone's 585 rows (844 x 390 at 1.5) are 0.54 of the 1080: the far body from 6.5 m, the batch from 16 m, the shadow to
    // 11 m, the ink to 9 m. Never under 0.45: nearer than 5.4 m the far body's merged cells (10 cm) would show at any size.
    detailRows: 1080, reachLeast: 0.45,
    // The nearest rank: six faces are what a phone's picture shows large enough to read (each is a model of its own, some
    // 3 MB and ten draw calls).
    nearFaces: 6,
    armsShadow: 'withMan',
    looseKit: 'batch',
    batchLooks: 'paint',
    leads: 'played',
    // 'joined': drawn with the cloth, in the cloth's material: a helmet sixteen metres off on a phone is a dozen pixels,
    // whose glint is not worth a second draw call for every batch (the user's call, 2026-11-30).
    batchSteel: 'joined',
    batchBody: 'farther',
  },
};

/** The share of the written reaches a picture of `rows` drawing-buffer rows is drawn with on `tier` (1: as written). */
export function detailReach(tier, rows) {
  const picture = PICTURE_TIERS[tier] ?? PICTURE_TIERS.high;
  if (!picture.detailRows || !(rows > 0)) return 1;
  return Math.max(picture.reachLeast, Math.min(1, rows / picture.detailRows));
}
