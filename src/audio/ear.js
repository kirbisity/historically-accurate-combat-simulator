// The ear: the listener and what it hears. Sounds are not emitted by the things that make them; each audio tick the ear takes what the
// simulation recorded inside its circle (audio/log.js: 20 m round the player's head) and decides which of it becomes sound: how loud
// each event is where the ear is, whether it is worth a voice, which voices it may take from quieter sounds.
//
// Two jobs, kept apart:
//   - The circle (`listener.circle`, what the simulation is told as `world.ear`) says what is heard at all: the sound log keeps only what
//     falls inside it, the 10-20 m thinning is by the distance from its centre, and the far field (farfield.js) counts the men past it.
//     Its centre is the played man's head, or where nobody is played (a battle watched, a duel spectated) the camera's focus. Its size
//     is fixed: the simulation and its worker pay for what it holds.
//   - The listener (`listener.x, y, z` and its axes) says how what is heard sounds: its distance gives the level, the air's dulling and
//     the open-air tail, its direction the panning. Playing, it is a hybrid (the user's choice): the distance from his head (a fight
//     3 m from him is 3 m away however far the camera has pulled back), the direction the camera's (what is on the left of the screen
//     is heard on the left). Watching, it is the camera itself (the user's call, 2026-12-02), so that pulling the camera back makes the
//     fight sound further off, and a man nearer the camera than the focus is louder and drier, one behind it fainter and wetter.
//     The level is then brought up by one makeup gain (`listener.makeup`, the square root of how far back the camera is) so that the
//     focus fades as the view widens but does not fall silent; the dulling and the tail are by the true distance, so a wide view still
//     sounds far.
//
// The distance model is one pure function, heardAt(r) → { gain, cutoff, tail } (the user's call, 2026-12-02: far sounds faint, dull,
// echoing and dragged out):
//   - gain: inverse distance from 1 m (-6 dB a doubling), times the makeup, never above the level at 1 m, and with a floor inside the
//     circle so that a fight 15 m away still carries;
//   - cutoff: the air takes the highs as the way grows longer (ISO 9613: about 0.1 dB/m at 8 kHz, rising as the square of the frequency);
//   - tail: the share of the sound sent to the open-air tail (acoustics.js createOpenAirTail), r / (r + OPEN_AIR_SOUND.half): near sounds
//     dry and crisp, far ones mostly the long dark wash and the echo off the tree line that follow them.
// Between 10 and 20 m quiet events thin out first (a footstep there is lost, a clang or a cry is not); past 20 m only thunder and gunfire
// are heard one by one, the rest is the far field's din (farfield.js).
//
// All pure: Node tests run it.

/** The ear's numbers. */
export const EAR = {
  radius: 20,
  // Full detail inside this; between it and the radius quiet events thin out.
  full: 10,
  // The least the inverse distance comes to inside the circle (-23 dB: reached at 14 m), so a fight at the edge stays audible.
  floor: 0.07,
  // The level at the ear (dB SPL) an event must reach to be played at the full distance, rising to `thinTo` at the radius.
  thinFrom: 35,
  thinTo: 60,
  // The voices at once: a desktop's, and a phone's (a slower machine, a small speaker).
  budget: 24,
  phoneBudget: 14,
  // A new sound takes a playing voice only if it is this much louder (dB) than the quietest one.
  stealMargin: 3,
  // A held voice (a scream in flight: engine.js holdVoices) is heard by the inverse distance against where it began, so a man
  // coming nearer grows louder; at most this many times (+12 dB). Its level was set where it began (gainOfLevel), so a scream begun
  // 20 or 30 m off and run up to the ear would otherwise come 20 or 30 times louder (+26 to +30 dB) and clip the mix.
  heldNearer: 4,
  // A wall between: what gets round it (diffraction carries the lows) is this much quieter (dB) and low-passed to `blockedCutoff` Hz.
  blockedLoss: 12,
  blockedCutoff: 900,
  // Speakers (no head-related filtering): a sound behind is dulled as the outer ear shadows it (from 90° off the nose to straight behind).
  behindCutoff: 4500,
  // The most of each kind started in one tick (the rest merged or dropped): the steps of many men at once are a single patter.
  perTick: { step: 6, swing: 5, voice: 4, hit: 8, wound: 6, clash: 6, fall: 4, land: 4, clatter: 3, horse: 6, shot: 6, arrowhit: 6, whizz: 3, mech: 4, thunder: 2, robotSpark: 3, draw: 4 },
};

/**
 * The distance model's numbers (the user's call, 2026-12-02: far sounds faint, a little echoing, dragged out and fading). The tail's
 * own sound (its length, colour, the echo) is here too: what is far is made of it.
 */
export const OPEN_AIR_SOUND = {
  // The distance (m) at which half of a sound goes to the tail: past it the field scattered off the ground, the grass and the men
  // round about outgrows what comes straight (about 0.1 of it at 3 m, 0.6 at 40 m).
  half: 25,
  // The tail's length (s, to -60 dB): open country rings on longer than a room but low and soft, off far slopes and woods.
  seconds: 2.6,
  // The scattered field's build (s): it comes from all round, the nearest scatterers first, so it swells rather than starts.
  attack: 0.06,
  // The tail's top (Hz): what returns has crossed tens of metres more air than the sound itself.
  cutoff: 2600,
  // The tail's level against what is sent into it (the convolver's own scaling is the browser's: tuned by ear and by measure).
  level: 1.2,
  // One echo (s): off a tree line or a hillside some 60 m off (2 × 60 / 343).
  echo: 0.35,
  // Each return of the echo this much of the last (a second, fainter one; no more), and duller (Hz): the leaves take the highs.
  echoFeedback: 0.22,
  echoCutoff: 2000,
  // The echo's level against what is sent: enough to stand a few dB over the wash where it lands, a slap heard after a far clang.
  echoLevel: 0.6,
  // Watching, the camera c m from its focus: the makeup is √(c / watchHeard), so the focus is heard as from √(c × watchHeard) m (from
  // 48 m back, as from 12 m): half the distance's loss made up, 3 dB a doubling instead of 6, so a wide view is fainter but never
  // silent. (A full makeup, the focus kept as from a set distance, made a wide view of a battle some 8 dB louder than a close one: it
  // lifts every man in the circle and the din past it as well; this way the whole battle stays within some 4 dB of a close view.)
  watchHeard: 3,
  // The most makeup (+16 dB, the camera 108 m off): past it the view is the whole field and the fight falls away as it would.
  watchMakeupMax: 6,
};

/** The share of a sound at `distance` m that goes to the open-air tail (0..1, rising with the distance). */
export const tailShare = (distance) => 1 - OPEN_AIR_SOUND.half / (Math.max(0, distance) + OPEN_AIR_SOUND.half);
// (Written as 1 - half / (r + half), the same r / (r + half), so that a sector with nobody in it, at an infinite distance, is all tail, not NaN.)

/**
 * The gain of a sound `distance` m from the listener: 1/r from 1 m, times the watching makeup, never more than at 1 m, and never below
 * the circle's floor when `floored` (a sound inside the circle; not a map-wide one past it).
 */
export function heardGain(distance, makeup = 1, floored = true) {
  return Math.min(1, Math.max(floored ? EAR.floor : 0, makeup / Math.max(1, distance)));
}

/** How a sound `distance` m off is heard: { gain, cutoff (Hz: the air's low-pass), tail (its share sent to the open-air tail) }. */
export function heardAt(distance, { makeup = 1, floored = true } = {}) {
  return { gain: heardGain(distance, makeup, floored), cutoff: airCutoff(distance), tail: tailShare(distance) };
}

/** The makeup when watching with the camera `c` m from its focus: √(c / watchHeard), within its bounds (OPEN_AIR_SOUND). */
export const watchMakeup = (c) => Math.max(1, Math.min(OPEN_AIR_SOUND.watchMakeupMax, Math.sqrt(c / OPEN_AIR_SOUND.watchHeard)));

/**
 * A listener: where distance is measured from (x, y, z), how the camera faces (its right, up and forward, unit vectors in the world),
 * the circle's centre (what the simulation keeps sounds round) and the makeup gain.
 */
export function createListener() {
  return { x: 0, y: 1.6, z: 0, right: [1, 0, 0], up: [0, 1, 0], forward: [0, 0, -1], circle: { x: 0, y: 1.6, z: 0 }, makeup: 1 };
}

/**
 * Put the listener at the head (`head`: [x, y, z]) facing as the camera does. `camera`: a three.js camera's `matrixWorld.elements`
 * (column-major: its x axis is the screen's right, its y the screen's up, its z points back out of the screen, its translation the eye).
 * `watching` (nobody played): the head is the camera's focus, the circle's centre; the listener is the camera's eye, with the makeup.
 */
export function placeListener(listener, head, camera, watching = false) {
  listener.circle ??= { x: 0, y: 0, z: 0 };
  listener.circle.x = head[0];
  listener.circle.y = head[1];
  listener.circle.z = head[2];
  listener.x = head[0];
  listener.y = head[1];
  listener.z = head[2];
  listener.makeup = 1;
  if (!camera) return listener;
  if (watching) {
    listener.x = camera[12];
    listener.y = camera[13];
    listener.z = camera[14];
    listener.makeup = watchMakeup(Math.hypot(camera[12] - head[0], camera[13] - head[1], camera[14] - head[2]));
  }
  const length = (x, y, z) => Math.hypot(x, y, z) || 1;
  const r = length(camera[0], camera[1], camera[2]);
  listener.right[0] = camera[0] / r; listener.right[1] = camera[1] / r; listener.right[2] = camera[2] / r;
  const u = length(camera[4], camera[5], camera[6]);
  listener.up[0] = camera[4] / u; listener.up[1] = camera[5] / u; listener.up[2] = camera[6] / u;
  const b = length(camera[8], camera[9], camera[10]);
  listener.forward[0] = -camera[8] / b; listener.forward[1] = -camera[9] / b; listener.forward[2] = -camera[10] / b;
  return listener;
}

/** How far a point is from the circle's centre (m): what the circle keeps and thins by. */
export function circleDistance(listener, x, y, z) {
  const centre = listener.circle ?? listener;
  return Math.hypot(x - centre.x, y - centre.y, z - centre.z);
}

/**
 * Where a point is from the ear: { distance (m), azimuth (rad: 0 ahead on screen, +π/2 to the right, ±π behind the camera), elevation
 * (rad, up the screen positive) }. Written into `out` (no allocation in a loop).
 */
export function earDirection(listener, x, y, z, out = { distance: 0, azimuth: 0, elevation: 0 }) {
  const dx = x - listener.x;
  const dy = y - listener.y;
  const dz = z - listener.z;
  const distance = Math.hypot(dx, dy, dz);
  const right = dx * listener.right[0] + dy * listener.right[1] + dz * listener.right[2];
  const up = dx * listener.up[0] + dy * listener.up[1] + dz * listener.up[2];
  const front = dx * listener.forward[0] + dy * listener.forward[1] + dz * listener.forward[2];
  out.distance = distance;
  out.azimuth = Math.atan2(right, front);
  out.elevation = distance > 1e-6 ? Math.asin(Math.max(-1, Math.min(1, up / distance))) : 0;
  return out;
}

/** The gain of distance with no makeup (the man played): 1/d from 1 m, never below the floor inside the circle; past it (a map-wide sound) the plain inverse distance. */
export function distanceGain(distance, mapWide = false) {
  return heardGain(distance, 1, !(mapWide && distance > EAR.radius));
}

/** The air's low-pass at a distance (Hz): where its absorption reaches 3 dB (0.1 dB/m at 8 kHz, as f²). No cut within a few metres. */
export function airCutoff(distance) {
  return Math.max(250, Math.min(20000, 8000 * Math.sqrt(30 / Math.max(1, distance))));
}

/** The low-pass of a sound behind (Speakers mode: no head filter to say it): open in front, closing to EAR.behindCutoff straight behind. */
export function behindCutoff(azimuth) {
  const behind = Math.max(0, -Math.cos(azimuth));
  return 20000 * (EAR.behindCutoff / 20000) ** behind;
}

/** Whether an event is heard over the whole map (thunder, a gun, a cannon, a grenade): never thinned, never cut off by the circle. */
export function isMapWide(event) {
  // (A scream in flight too: audio/cries.js FLIGHT_SCREAM, heard across a night town, faint and echoing far off.)
  return event.type === 'thunder' || (event.type === 'shot' && (event.kind === 'matchlock' || event.kind === 'cannon' || event.kind === 'frag' || event.kind === 'flashbang')) || (event.type === 'voice' && event.kind === 'flee');
}

/** The level at the ear (dB SPL) of a level at 1 m heard `distance` m off (with the circle's floor). */
export function levelAtEar(level, distance, mapWide = false) {
  return level + 20 * Math.log10(distanceGain(distance, mapWide));
}

/**
 * The level heard by `listener` (dB SPL) of a level at 1 m `distance` m from it, `reach` m from the circle's centre: with its makeup,
 * floored inside the circle (a map-wide sound past the circle is not).
 */
export function levelHeard(listener, level, distance, reach = distance, mapWide = false) {
  return level + 20 * Math.log10(heardGain(distance, listener.makeup ?? 1, !(mapWide && reach > EAR.radius)));
}

/**
 * The 10-20 m rule: inside `full` everything is kept; between it and the radius only what is loud enough at the ear (the bar rising with
 * the distance); past the radius only a map-wide sound.
 */
export function thinningKeeps(atEar, distance, mapWide = false) {
  if (mapWide) return true;
  if (distance <= EAR.full) return true;
  if (distance > EAR.radius) return false;
  const share = (distance - EAR.full) / (EAR.radius - EAR.full);
  return atEar >= EAR.thinFrom + share * (EAR.thinTo - EAR.thinFrom);
}

/**
 * Which candidates start, and which playing voices they take: `active` the voices playing ({ atEar }), `candidates` this tick's sounds
 * ({ atEar }), `budget` the voices allowed. Loudest first; a candidate past the budget takes the quietest playing voice if it is louder by
 * the margin. Returns { start: [candidates], steal: [voices] } (fresh arrays: a few entries a tick).
 */
export function allocateVoices(active, candidates, budget) {
  const ranked = candidates.slice().sort((a, b) => b.atEar - a.atEar);
  const playing = active.slice().sort((a, b) => a.atEar - b.atEar);
  const start = [];
  const steal = [];
  let free = Math.max(0, budget - active.length);
  for (const candidate of ranked) {
    if (free > 0) {
      start.push(candidate);
      free -= 1;
      continue;
    }
    const quietest = playing[0];
    if (quietest && candidate.atEar > quietest.atEar + EAR.stealMargin) {
      steal.push(playing.shift());
      start.push(candidate);
    }
  }
  return { start, steal };
}

/**
 * The per-tick limits (EAR.perTick): of each kind, the loudest few. Far steps (past `full` from the circle's centre) of one tick are merged into the loudest of
 * them, carrying their summed energy (n steps together are 10 log10 n dB louder than one): a patter, not a voice each.
 * `candidates` sorted or not; returns a new list.
 */
export function limitPerTick(candidates) {
  const byType = new Map();
  for (const candidate of candidates) {
    const list = byType.get(candidate.event.type);
    if (list) list.push(candidate);
    else byType.set(candidate.event.type, [candidate]);
  }
  const kept = [];
  for (const [type, list] of byType) {
    list.sort((a, b) => b.atEar - a.atEar);
    let pool = list;
    if (type === 'step' || type === 'horse') {
      const near = list.filter((candidate) => (candidate.reach ?? candidate.distance) <= EAR.full);
      const far = list.filter((candidate) => (candidate.reach ?? candidate.distance) > EAR.full);
      if (far.length > 1) {
        const loudest = far[0];
        const energy = far.reduce((sum, candidate) => sum + 10 ** (candidate.atEar / 10), 0);
        loudest.atEar = 10 * Math.log10(energy);
        loudest.merged = far.length;
        pool = [...near, loudest].sort((a, b) => b.atEar - a.atEar);
      }
    }
    kept.push(...pool.slice(0, EAR.perTick[type] ?? 6));
  }
  return kept;
}

/** Whether this machine is a phone (a coarse pointer, or a small screen): stereo by default, and the smaller voice budget. */
export function isPhone(env = globalThis) {
  try {
    if (env.matchMedia?.('(pointer: coarse)').matches) return true;
    const width = Math.min(env.screen?.width ?? 1e9, env.screen?.height ?? 1e9);
    return width < 600;
  } catch {
    return false;
  }
}
