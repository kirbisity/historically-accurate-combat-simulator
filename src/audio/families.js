// Which synth family plays each recorded event (audio/log.js's types), and the ear's gathering of one tick's events into candidates:
// each with its family's parameters (its level at 1 m among them), its distance and direction from the ear, its level there, and
// whether the 10-20 m rule keeps it. (Where a recorded take fits an event, sfx/sampled.js plays it instead of, or beside, the family.) Pure (the parameters need no context): Node tests and the timing tool run it.

import { circleDistance, earDirection, isMapWide, levelAtEar, levelHeard, limitPerTick, thinningKeeps } from './ear.js';
import { clashParams, playClash } from './sfx/clash.js';
import { clatterParams, fallParams, playClatter, playFall } from './sfx/fall.js';
import { horseParams, playHorse } from './sfx/horse.js';
import { arrowHitParams, impactParams, playImpact } from './sfx/impact.js';
import { drawParams, nearMissParams, playNearMiss, playShot, shotParams } from './sfx/ranged.js';
import { playSpark, sparkParams } from './sfx/spark.js';
import { playStep, stepParams } from './sfx/step.js';
import { playSwing, swingParams } from './sfx/swing.js';
import { cryLevel, cryOfEvent, playVoice, voiceParams } from './sfx/voice.js';
import { mechParams, playMech, playThunder, thunderParams } from './sfx/world.js';
import { playWound, woundParams } from './sfx/wound.js';

/**
 * Each event type: its parameters, its player, the bus it goes to ('effects' or 'voices'), `boost` (dB over its level, the user's
 * choice: the weapon's work, on armour, on flesh, on another weapon, and the guns, are what a fight is heard as), `silent` (logged
 * but not played) and `sampledOnly` (played only from its recordings: the synth's cries and grunts sounded wrong, the user said; the
 * cries are now the recorded ones, rationed by audio/cries.js, and an effort, which has no recording, is silent).
 */
// A weapon art's mortal blow (dB at 1 m): over the clash of steel at a hand's breadth, dramatic, his own.
const MORTAL_LEVEL = 86;

export const SOUND_FAMILIES = {
  hit: { params: impactParams, play: playImpact, bus: 'effects', boost: 6 },
  wound: { params: woundParams, play: playWound, bus: 'effects', boost: 4 },
  clash: { params: clashParams, play: playClash, bus: 'effects', boost: 6 },
  swing: { params: swingParams, play: playSwing, bus: 'effects' },
  step: { params: stepParams, play: playStep, bus: 'effects' },
  fall: { params: (event) => fallParams(event, 'fall'), play: playFall, bus: 'effects' },
  land: { params: (event) => fallParams(event, 'land'), play: playFall, bus: 'effects' },
  clatter: { params: clatterParams, play: playClatter, bus: 'effects' },
  voice: { params: voiceFamilyParams, play: playVoice, bus: 'voices', sampledOnly: true },
  horse: { params: horseParams, play: playHorse, bus: 'effects' },
  shot: { params: shotParams, play: playShot, bus: 'effects', boost: 4 },
  arrowhit: { params: arrowHitParams, play: playImpact, bus: 'effects', boost: 4 },
  // A ball or an arrow close past the man played (physics/suppression.js): its crack or its whizz.
  whizz: { params: nearMissParams, play: playNearMiss, bus: 'effects' },
  mech: { params: mechParams, play: playMech, bus: 'effects' },
  thunder: { params: thunderParams, play: playThunder, bus: 'ambience' },
  // A robot shorting out (machinefx.js): the recorded shock.
  robotSpark: { params: sparkParams, play: playSpark, bus: 'effects' },
  // A bow bent as its string is drawn (physics.js, at the draw's start): the recorded creak only (the synth has none: silent until it loads).
  draw: { params: drawParams, play: playShot, bus: 'effects', sampledOnly: true },
  // A weapon art begun by the man played (weaponarts.js): the recorded mortal blow over the weapon's own sound (none in the synth).
  mortal: { params: () => ({ level: MORTAL_LEVEL }), play: playShot, bus: 'effects', sampledOnly: true },
};

/** A voice event's params: the synth's, at its cry's level where it is one (cryOfEvent), else silent (an effort: no recording). */
function voiceFamilyParams(event) {
  const params = voiceParams(event);
  const cry = cryOfEvent(event);
  return { ...params, level: cry ? cryLevel(cry) : -Infinity };
}

/**
 * One tick's events as candidates for voices: { event, family, params, distance, reach, azimuth, elevation, atEar, mapWide }, those the
 * circle and the 10-20 m rule keep, limited per kind. `distance` and the direction are the listener's (what the sound is like: its
 * level `atEar`, its dulling, its tail), `reach` the distance from the circle's centre (whether it is kept: the thinning judges the level
 * there, as the circle always has, so watching from far back keeps the same sounds as from close in). Thunder is heard at its own
 * distance (the bolt is far over the sea; the event's point is only where to pan it).
 */
export function soundCandidates(events, listener) {
  const out = [];
  // (An event with no point is at the circle's centre: the head, or the focus watched.)
  const centre = listener.circle ?? listener;
  for (const event of mergeVoices(events)) {
    const family = SOUND_FAMILIES[event.type];
    if (!family || family.silent) continue;
    const mapWide = isMapWide(event);
    const x = event.x ?? centre.x;
    const y = event.y ?? centre.y;
    const z = event.z ?? centre.z;
    const direction = earDirection(listener, x, y, z, { distance: 0, azimuth: 0, elevation: 0 });
    const far = event.type === 'thunder' ? (event.distance ?? 2000) : 0;
    const distance = Math.max(direction.distance, far);
    const reach = Math.max(circleDistance(listener, x, y, z), far);
    const params = family.params(event);
    if (params.level === -Infinity) continue;
    const level = params.level + (family.boost ?? 0);
    if (!thinningKeeps(levelAtEar(level, reach, mapWide), reach, mapWide)) continue;
    const atEar = levelHeard(listener, level, distance, reach, mapWide);
    out.push({ event, family, params, distance, reach, azimuth: direction.azimuth, elevation: direction.elevation, atEar, mapWide });
  }
  return limitPerTick(out);
}

/**
 * A blow that wounds is logged as two voices of the same man at the same instant (the cry of the wound and the grunt of being struck):
 * one throat makes one sound, so only the stronger is kept. Returns `events` itself when there is nothing to merge.
 */
export function mergeVoices(events) {
  let strongest = null;
  for (const event of events) {
    if (event.type !== 'voice' || event.who === undefined || event.who < 0) continue;
    strongest ??= new Map();
    const key = `${event.who}:${event.t}`;
    const kept = strongest.get(key);
    if (!kept || (event.strength ?? 0) > (kept.strength ?? 0)) strongest.set(key, event);
  }
  if (!strongest) return events;
  return events.filter((event) => event.type !== 'voice' || event.who === undefined || event.who < 0 || strongest.get(`${event.who}:${event.t}`) === event);
}
