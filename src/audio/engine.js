// The sound engine: the AudioContext and its buses, the mixer's settings, and the audio tick that turns what the ear hears into voices.
//
//   voice:  [synth family, or a recorded take: sfx/sampled.js] → gain → low-pass (the air, a wall between, behind on speakers) → panner (HRTF, or stereo on speakers)
//                                 ↘ send (by the voice's distance and the room) → the reverb
//                                 ↘ send (by the voice's distance, less the room's: acoustics.js openAirSend) → the open-air tail
//   buses:  effects | voices | ambience | music → master → compressor → mute → out;  the reverb (probed: acoustics.js) and the open-air
//           tail (one convolver and one echo for the whole mix: acoustics.js createOpenAirTail) → master
//
// How a voice sounds is the ear's distance model (ear.js heardAt: its level, the air's dulling, its share of the tail), by its distance
// from the listener: playing, the man's head; watching, the camera, with a makeup gain (ear.js). What is heard at all is the circle's
// (world.ear: the head, or the focus watched), which does not move with the camera.
//
// The context exists only after the first tap, click or key (browsers allow no sound before one); it sleeps while the page is hidden and
// is woken when it comes back, by the next gesture if the browser wants one, built anew if it will not wake (wake.js).
// Until then, and in Node where there is no AudioContext at all, every call is a no-op; the one thing done every frame
// regardless is telling the simulation where the ear is (`world.ear`), so that the sound log keeps only what it can hear.
//
// main.js calls `frame(info, dt)` from its render frame; the work is done at ~30 Hz: the ear placed (the camera's orientation, the
// player's head), the new events gathered, ranked and given voices (24, 14 on a phone; the quietest stolen by a louder one), the long
// voices' occlusion looked at again at 5 Hz, the room probed at 4 Hz, breathing and arrows going past, the far field's sectors, the
// ambience and the music.

import { sweepReach } from '../physics/terrain.js';
import { P } from '../body.js';
import { overdraftDepth } from '../physics/overdraft.js';
import { readSounds } from './log.js';
import { EAR, airCutoff, allocateVoices, behindCutoff, circleDistance, createListener, earDirection, heardGain, isMapWide, isPhone, levelHeard, placeListener } from './ear.js';
import { OPEN_ROOM, PROBE, copyRoom, createOpenAirTail, createReverb, openAirSend, probeRays, reverbSend, roomFromProbe, smoothRoom } from './acoustics.js';
import { countSectors, createFarField, createSectors } from './farfield.js';
import { ambienceTargets, createAmbience } from './ambience.js';
import { createMusic, musicMoment } from './music.js';
import { SOUND_FAMILIES, soundCandidates } from './families.js';
import { gainOfLevel, sfxVoice } from './synth.js';
import { createSampleBank } from './samples.js';
import { breathHeard, breathPlan, playPlan, playWithSamples, uiSamplePlan } from './sfx/sampled.js';
import { breathParams, CRY_KINDS, cryRate, playBreath, voiceOfBody } from './sfx/voice.js';
import { playWhizz, whizzParams } from './sfx/ranged.js';
import { CRIES, createCryDirector, voiceOfFighter } from './cries.js';
import { FACE_EXPRESSION, noteVoice } from '../faceexpr.js';
import { CHARGE, chargeOf } from './charge.js';
import { FIRE_CALL, createFireCallWatcher, fireCallDin, fireCallDinAdd, fireCallDinEase, fireCallMasked, fireCallRank, fireCallStanding } from './firecall.js';
import { createFlameSound } from './flamesound.js';
import { CHARGE_CRY, chargeCryAnswerLevel, createChargeCryWatcher } from './chargecry.js';
import { createWake } from './wake.js';
import { playUi, uiParams } from './sfx/ui.js';
import { playThump, thumpParams } from './sfx/thump.js';
import { beatParams, playBeat } from './sfx/beat.js';
import { artDrawParams, artImpactParams, playArtDraw, playArtImpact } from './sfx/art.js';

/** The mixer's settings: the five levels (0..1), the Speakers toggle (null: the machine's default), mute. Kept in this browser. */
/**
 * Deafened by a blast (engine `deafen`): the mix's low-pass from `open` Hz down toward `muffled` Hz at full strength, its level
 * ducked by `duck`, both back over `seconds` (the least, the most: a flashbang at its foot leaves a man half deaf for some
 * seconds), and the ringing: a tone of `ring` Hz at `ringLevel`.
 */
export const DEAFEN = { open: 20000, muffled: 500, duck: 0.6, seconds: [1.5, 7], ring: 3800, ringLevel: 0.06 };

/**
 * The man played dazed or staggered by a blow (physics daze, stagger: near a knockout), `strength` 0..1 by how long it holds: his ears
 * ring, faint but heard (the recorded ring, samples.js RING_LOOP, at `ringLevel` × strength), and the mix goes thick, low-passed toward
 * `muffled` and ducked by `duck` × strength, each easing in over `fadeIn` s and out over the last `fadeOut` s of it. Gentler than a
 * blast's deafening (DEAFEN): the head swims, it is not struck deaf. The user's call, 2026-11-10.
 */
export const STUN = { muffled: 900, duck: 0.3, ringLevel: 0.035, fadeIn: 0.4, fadeOut: 1.5 };

export const AUDIO_SETTINGS = { key: 'gladiator-audio', defaults: { master: 0.8, effects: 1, ambience: 0.8, music: 0.6, voices: 1, speakers: null, muted: false } };

/** The settings kept in `storage` (localStorage, or null where it is denied), over the defaults. */
export function loadAudioSettings(storage) {
  try {
    const kept = JSON.parse(storage?.getItem(AUDIO_SETTINGS.key) ?? 'null');
    return { ...AUDIO_SETTINGS.defaults, ...(kept && typeof kept === 'object' ? kept : {}) };
  } catch {
    return { ...AUDIO_SETTINGS.defaults };
  }
}

/** Keep the settings in `storage` (quietly nothing where it is denied). */
export function saveAudioSettings(storage, settings) {
  try {
    storage?.setItem(AUDIO_SETTINGS.key, JSON.stringify(settings));
  } catch {
    // A private window or blocked storage: the settings last this visit.
  }
}

/** How often the tick runs, the occlusion of long voices is looked at again, the room probed, the ambience moved (Hz). */
const RATES = { tick: 30, occlusion: 5, probe: PROBE.rate, ambience: 4 };
/** The breathers heard at once beside the player, and how near (m). */
const BREATH = { others: 2, near: 7 };

/** A fighter's mass (kg), summed once. */
const MASSES = new WeakMap();
/** A cry let through (cries.js: its kind, its delay and rate), given with the man's face from when it starts for as long as it sounds. */
function noteCry(world, event) {
  const listed = world.fighters?.[event.who];
  const fighter = listed?.id === event.who ? listed : world.fighters?.find((man) => man.id === event.who);
  const kind = CRY_KINDS[event.cry.kind];
  // (A held cry, a scream in flight, is on his face by the simulation's own `screaming`: faceexpr.js.)
  if (!fighter || !kind || event.cry.held) return;
  noteVoice(fighter, event.cry.kind, (world.time ?? 0) + (event.cry.delay ?? 0), kind.seconds / (event.cry.rate || 1));
}

function fighterMass(fighter) {
  let mass = MASSES.get(fighter);
  if (mass === undefined) {
    mass = fighter.body?.masses?.reduce((sum, value) => sum + value, 0) ?? 80;
    MASSES.set(fighter, mass);
  }
  return mass;
}
const fighterHeight = (fighter) => (fighter.body?.inputs?.heightCm ?? 178) / 100;

/** How hard a man is working, for his breath: 0 rested .. 1 spent, past 1 in the overdraft. */
export function exertionOf(fighter) {
  const stamina = fighter.stamina ?? 1;
  return stamina < 0 ? 1 + overdraftDepth(stamina) * 0.5 : 1 - Math.max(0, Math.min(1, stamina));
}

/**
 * The engine. `env`: the page (window), or nothing in Node (then everything is a no-op). Returns the controls main.js, the menus and the
 * bench use.
 */
export function createAudioEngine(env = typeof window === 'undefined' ? null : window) {
  const storage = (() => {
    try {
      return env?.localStorage ?? null;
    } catch {
      return null;
    }
  })();
  const settings = loadAudioSettings(storage);
  const phone = env ? isPhone(env) : false;
  const listener = createListener();
  const sectors = createSectors();
  const listeners = new Set();
  const state = {
    ctx: null, samples: null, buses: null, master: null, mute: null, reverb: null, music: null, ambience: null, farField: null, farMode: null, deafFilter: null, deafGain: null, compressor: null,
    // `trace`: a function told each tick what was heard (tools and measurements: the events, the candidates, which got a voice), or null.
    active: [], world: null, cursor: 0, clock: 0, trace: null, occlusionClock: 0, probeClock: 0, ambienceClock: 0,
    room: copyRoom(OPEN_ROOM), probeHits: new Array(12), terrain: null, roomTest: null,
    breaths: new Map(), whizzed: new WeakSet(), excitement: 0, loud: 0, loudNow: 0, worldBorn: 0,
    // The cries rationed (cries.js), and each side's charge roar (charge.js): { sides (chargeOf's last), beds: corner → { source, gain, chain } }.
    cries: createCryDirector(), charge: { sides: null, beds: new Map() },
    // The word to fire (firecall.js): the sides' fire orders watched, and the last few calls heard (for tools: status().fireCalls).
    // (`din`: the energy of what was heard lately, firecall.js fireCallDin; `dinBefore` its level before this tick's sounds.)
    // (`calledAt`: when each side was last heard calling, by the context's clock: a level rebuilt in its first moments is a new world
    // to the watcher, and its side's opening must not be called twice.)
    fireCall: createFireCallWatcher(), fireCalls: [], din: 0, dinBefore: -Infinity, calledAt: {},
    // A people's charge cry (chargecry.js): the sides' charges watched, and the cries heard (for tools: status().chargeCries).
    chargeCry: createChargeCryWatcher(), chargeCries: [],
    // The flamethrower's roar and what burns (flamesound.js).
    flame: createFlameSound(),
    bench: { room: null, ambience: null, far: null, open: false },
  };
  const speakers = () => (settings.speakers === null ? phone : Boolean(settings.speakers));
  const budget = () => (phone ? EAR.phoneBudget : EAR.budget);

  function changed() {
    saveAudioSettings(storage, settings);
    applyLevels();
    for (const callback of listeners) callback(settings);
  }

  function applyLevels() {
    if (!state.ctx) return;
    const now = state.ctx.currentTime;
    for (const name of ['effects', 'voices', 'ambience', 'music']) {
      state.buses[name].dry.gain.setTargetAtTime(settings[name], now, 0.05);
      state.buses[name].wet.gain.setTargetAtTime(settings[name], now, 0.05);
      state.buses[name].tail.gain.setTargetAtTime(settings[name], now, 0.05);
    }
    state.master.gain.setTargetAtTime(settings.master, now, 0.05);
    state.mute.gain.setTargetAtTime(settings.muted ? 0 : 1, now, 0.03);
    if (state.farMode !== speakers()) buildFarField();
  }

  // ---- The context and its graph ------------------------------------------------------------------------------------------------------

  /** Make the context and its graph (the first gesture, or a dead context replaced: wake.js). */
  function unlock() {
    if (state.ctx) {
      wake.gesture();
      return;
    }
    const Context = env?.AudioContext ?? env?.webkitAudioContext;
    if (!Context) return;
    // An iPhone or iPad keeps Web Audio silent while the ring switch is on silent, unless the page says its sound is playback (as a
    // video's is), not an alert's.
    try {
      if (env.navigator?.audioSession) env.navigator.audioSession.type = 'playback';
    } catch {}
    try {
      state.ctx = new Context({ latencyHint: 'interactive' });
    } catch {
      return;
    }
    const ctx = state.ctx;
    ctx.onstatechange = () => wake.stateChanged(ctx);
    build();
    ctx.resume().catch(() => {});
  }

  /** A context that will not wake let go, and everything played through it with it; a new one made in its place. */
  function rebuild() {
    const old = state.ctx;
    stopCharges();
    state.flame.stop(old.currentTime);
    state.active = [];
    state.breaths.clear();
    state.cries.reset();
    state.farField = null;
    state.ctx = null;
    old.onstatechange = null;
    old.close().catch(() => {});
    unlock();
  }

  /** A sample of silence (inside a gesture): what wakes iOS's output after the page was away. */
  function prime(ctx) {
    try {
      const source = ctx.createBufferSource();
      source.buffer = ctx.createBuffer(1, 1, ctx.sampleRate);
      source.connect(ctx.destination);
      source.start(0);
    } catch {}
  }

  const wake = createWake({
    context: () => state.ctx,
    create: unlock,
    rebuild,
    prime,
    wall: () => performance.now() / 1000,
    later: (fn, seconds) => setTimeout(fn, seconds * 1000),
  });

  function build() {
    const ctx = state.ctx;
    const compressor = ctx.createDynamicsCompressor();
    // A limiter's settings: the mix is left alone until it nears full scale (a gun at arm's length is not).
    compressor.threshold.value = -10;
    compressor.knee.value = 8;
    compressor.ratio.value = 12;
    compressor.attack.value = 0.002;
    compressor.release.value = 0.25;
    state.mute = ctx.createGain();
    compressor.connect(state.mute);
    state.mute.connect(ctx.destination);
    state.master = ctx.createGain();
    // The man played's ears after a blast (deafen): the whole mix through a low-pass and a gain, wide open and at 1 until then.
    state.deafFilter = ctx.createBiquadFilter();
    state.deafFilter.type = 'lowpass';
    state.deafFilter.frequency.value = DEAFEN.open;
    state.deafGain = ctx.createGain();
    state.master.connect(state.deafFilter);
    state.deafFilter.connect(state.deafGain);
    state.deafGain.connect(compressor);
    state.compressor = compressor;
    const reverbIn = ctx.createGain();
    const reverbOut = ctx.createGain();
    reverbOut.connect(state.master);
    state.reverb = createReverb(ctx, reverbIn, reverbOut);
    const tailIn = ctx.createGain();
    // (A phone's tail is mono: half the convolving, on the machine that can least spare it.)
    createOpenAirTail(ctx, tailIn, state.master, { mono: phone });
    state.buses = {};
    for (const name of ['effects', 'voices', 'ambience', 'music']) {
      // Each bus: dry to the master, and returns to the reverb and to the open-air tail that each voice's own sends feed; all at the
      // bus's level (a voice sent to the reverb with its bus turned down is turned down in the reverb too).
      const dry = ctx.createGain();
      dry.connect(state.master);
      const wet = ctx.createGain();
      wet.connect(reverbIn);
      const tail = ctx.createGain();
      tail.connect(tailIn);
      state.buses[name] = { dry, wet, tail };
    }
    state.music = createMusic(ctx, state.buses.music.dry, { onMissing: (moment) => ui(moment) });
    // The recorded takes (samples.js), decoded in the background: until they are, the synth plays everything.
    state.samples = createSampleBank(ctx);
    state.ambience = createAmbience(ctx, state.buses.ambience.dry, (at, bus, mapWide) => placeVoice(at, bus, { mapWide, priority: -Infinity }), state.samples);
    buildFarField();
    applyLevels();
    state.reverb.set(state.room, ctx.currentTime);
  }

  function buildFarField() {
    if (!state.ctx) return;
    // (The charge's panners are the far field's kind: rebuilt with them, their roars begun again on the next update.)
    stopCharges();
    for (const bed of state.farField?.beds ?? []) bed.panner.disconnect();
    for (const chain of state.farPanners ?? []) chain.tail?.disconnect();
    state.farMode = speakers();
    state.farPanners = [];
    state.farField = createFarField(state.ctx, state.buses.ambience.dry, (azimuth, out) => {
      const chain = makePanner(azimuth, out);
      state.farPanners.push(chain);
      return chain.input;
    }, state.samples);
  }

  /** A far chain's send to the open-air tail (the far field's sectors, a charge): it is all far, and sent by how far (openAirSend). */
  function farTail(chain) {
    chain.tail = state.ctx.createGain();
    chain.tail.gain.value = 0;
    chain.input.connect(chain.tail);
    chain.tail.connect(state.buses.ambience.tail);
    return chain;
  }

  /** A panner into `out` for a side (far field): HRTF placed 30 m off on that side, or stereo with the behind-dulling. */
  function makePanner(azimuth, out) {
    const ctx = state.ctx;
    if (!speakers()) {
      const panner = ctx.createPanner();
      panner.panningModel = 'HRTF';
      panner.distanceModel = 'linear';
      panner.rolloffFactor = 0;
      panner.connect(out);
      return farTail({ input: panner, panner, azimuth });
    }
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = behindCutoff(azimuth);
    const panner = ctx.createStereoPanner();
    panner.pan.value = Math.sin(azimuth);
    filter.connect(panner);
    panner.connect(out);
    return farTail({ input: filter, panner, azimuth });
  }

  // ---- Voices ---------------------------------------------------------------------------------------------------------------------------

  /** Whether a line from the ear to `at` meets a solid of the terrain (a wall, a floor in the way). */
  function blocked(at) {
    if (!state.terrain) return false;
    const dx = at[0] - listener.x;
    const dy = at[1] - listener.y;
    const dz = at[2] - listener.z;
    const length = Math.hypot(dx, dy, dz);
    if (length < 0.8) return false;
    const dir = [dx / length, dy / length, dz / length];
    return sweepReach(state.terrain, [listener.x, listener.y, listener.z], dir, length, 0.02) < length - 0.4;
  }

  /** The low-pass of a voice: the air's, a wall's, the speakers' behind. */
  function cutoffFor(chain) {
    let cutoff = airCutoff(chain.distance);
    if (chain.blocked) cutoff = Math.min(cutoff, EAR.blockedCutoff);
    if (speakers()) cutoff = Math.min(cutoff, behindCutoff(chain.azimuth));
    return cutoff;
  }

  /**
   * A placed voice at `at` into a bus: its chain built (and the voice budget kept: a voice is taken from a quieter one if need be,
   * or null if this one is the quietest), its synth voice returned to play into. `atEar`: the level at the ear (dB SPL) for ranking.
   */
  function placeVoice(at, bus, { mapWide = false, atEar = 40, priority = 0, direction = null } = {}) {
    const ctx = state.ctx;
    if (!ctx) return null;
    if (state.active.length >= budget()) {
      if (priority === -Infinity) return null;
      const quietest = state.active.reduce((low, chain) => (!low || chain.atEar < low.atEar ? chain : low), null);
      if (!quietest || atEar <= quietest.atEar + EAR.stealMargin) return null;
      silence(quietest);
    }
    const seen = direction ?? earDirection(listener, at[0], at[1], at[2]);
    const chain = { at, bus, mapWide, atEar, distance: seen.distance, azimuth: seen.azimuth, elevation: seen.elevation, blocked: false, ends: ctx.currentTime + 0.5, nodes: [] };
    chain.blocked = blocked(at);
    const occlusion = ctx.createGain();
    occlusion.gain.value = chain.blocked ? 10 ** (-EAR.blockedLoss / 20) : 1;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = cutoffFor(chain);
    occlusion.connect(filter);
    let panner;
    if (speakers()) {
      panner = ctx.createStereoPanner();
      panner.pan.value = Math.sin(chain.azimuth) * Math.cos(chain.elevation);
    } else {
      panner = ctx.createPanner();
      panner.panningModel = 'HRTF';
      panner.distanceModel = 'linear';
      panner.rolloffFactor = 0;
      setPosition(panner, at);
    }
    filter.connect(panner);
    panner.connect(state.buses[bus].dry);
    const send = ctx.createGain();
    send.gain.value = bus === 'music' ? 0 : reverbSend(state.room, chain.distance);
    filter.connect(send);
    send.connect(state.buses[bus].wet);
    // The open-air tail: far voices faint, dull and dragged out (the user's call, 2026-12-02); in a closed room its reverb instead.
    const tail = ctx.createGain();
    tail.gain.value = bus === 'music' ? 0 : openAirSend(state.room, chain.distance);
    filter.connect(tail);
    tail.connect(state.buses[bus].tail);
    chain.nodes.push(occlusion, filter, panner, send, tail);
    chain.panner = panner;
    chain.send = send;
    chain.tail = tail;
    chain.occlusion = occlusion;
    chain.filter = filter;
    const voice = sfxVoice(ctx, occlusion);
    voice.done = () => release(chain);
    voice.chain = chain;
    chain.voice = voice;
    state.active.push(chain);
    return voice;
  }

  function setPosition(panner, at) {
    if (panner.positionX) {
      panner.positionX.value = at[0];
      panner.positionY.value = at[1];
      panner.positionZ.value = at[2];
    } else panner.setPosition(at[0], at[1], at[2]);
  }

  /** A voice ended: its chain taken down. */
  function release(chain) {
    for (const node of chain.nodes) {
      try {
        node.disconnect();
      } catch {
        // Already gone.
      }
    }
    chain.nodes.length = 0;
    const at = state.active.indexOf(chain);
    if (at >= 0) state.active.splice(at, 1);
  }

  /** A voice taken for a louder one: faded out in 30 ms, its sources stopped. */
  function silence(chain) {
    const now = state.ctx.currentTime;
    chain.occlusion.gain.cancelScheduledValues(now);
    chain.occlusion.gain.setTargetAtTime(0, now, 0.01);
    for (const node of chain.voice.nodes) if (typeof node.stop === 'function') {
      try {
        node.stop(now + 0.05);
      } catch {
        // Not started or already stopped.
      }
    }
    const at = state.active.indexOf(chain);
    if (at >= 0) state.active.splice(at, 1);
  }

  /** Play one candidate (families.js) now (after the time the sound takes to arrive). */
  function playCandidate(candidate) {
    const { event, family, params, distance } = candidate;
    const at = [event.x ?? listener.x, event.y ?? listener.y, event.z ?? listener.z];
    const voice = placeVoice(at, family.bus, { mapWide: candidate.mapWide, atEar: candidate.atEar, direction: candidate });
    if (!voice) return;
    if (state.trace) candidate.played = true;
    const chain = voice.chain;
    // Thunder far over the sea: placed at the strike's bearing, heard at its own distance.
    if (event.type === 'thunder') {
      chain.distance = distance;
      chain.filter.frequency.value = cutoffFor(chain);
      chain.send.gain.value = reverbSend(state.room, distance);
      chain.tail.gain.value = openAirSend(state.room, distance);
    }
    // A cry: after its reaction's delay, ducked under a louder sound just heard (the blow first: cries.js).
    const cry = event.cry;
    const when = state.ctx.currentTime + 0.01 + distance / 343 + (cry?.delay ?? 0);
    const gain = gainOfLevel(candidate.atEar) * (cry && state.loudNow > candidate.atEar + CRIES.duckOver ? 10 ** (-CRIES.duckDb / 20) : 1);
    chain.ends = playWithSamples(state.samples, voice, family, event, params, when, gain);
    // A held cry (a scream in flight): kept at his head and cut short with his scream (holdVoices).
    if (cry?.held) {
      chain.follow = event.who;
      chain.from = Math.max(1, distance);
    }
  }

  /**
   * The held voices (a scream in flight: cries.js FLIGHT_SCREAM), each tick: kept at its man's head as he runs, heard by his distance now
   * (fainter as he gets away, by the inverse-square law against where it began, and more of it the open air's tail), and cut short (30 ms)
   * the moment his `screaming` ends early: he is out, or no one is after him (levelmode/awareness.js).
   */
  function holdVoices(world, now) {
    for (const chain of state.active.slice()) {
      if (chain.follow === undefined) continue;
      const listed = world.fighters?.[chain.follow];
      const fighter = listed?.id === chain.follow ? listed : world.fighters?.find((man) => man.id === chain.follow);
      if (!fighter?.x || fighter.state === 'out' || !fighter.screaming) {
        silence(chain);
        continue;
      }
      chain.at = [fighter.x[P.head * 3], fighter.x[P.head * 3 + 1], fighter.x[P.head * 3 + 2]];
      const seen = earDirection(listener, chain.at[0], chain.at[1], chain.at[2]);
      chain.distance = seen.distance;
      chain.azimuth = seen.azimuth;
      chain.blocked = blocked(chain.at);
      if (chain.panner.pan) chain.panner.pan.setTargetAtTime(Math.sin(seen.azimuth) * Math.cos(seen.elevation), now, 0.03);
      else setPosition(chain.panner, chain.at);
      const loss = chain.blocked ? 10 ** (-EAR.blockedLoss / 20) : 1;
      chain.occlusion.gain.setTargetAtTime(loss * Math.min(EAR.heldNearer, chain.from / Math.max(1, chain.distance)), now, 0.03);
      chain.filter.frequency.setTargetAtTime(cutoffFor(chain), now, 0.05);
      chain.send.gain.setTargetAtTime(reverbSend(state.room, chain.distance), now, 0.1);
      chain.tail.gain.setTargetAtTime(openAirSend(state.room, chain.distance), now, 0.1);
    }
  }

  // ---- The tick -----------------------------------------------------------------------------------------------------------------------

  /** Every frame: the ear told to the world; at the tick's rate, the sound. */
  function frame(info, dt) {
    const world = info.world;
    // (While the bench is open it holds the ear and runs the tick itself.)
    if (!world || state.bench.open) return;
    // (Watching, nobody played: the listener is the camera, the circle stays at its focus: ear.js.)
    if (info.head) placeListener(listener, info.head, info.camera, Boolean(info.watching));
    world.ear ??= { x: 0, y: 0, z: 0, radius: EAR.radius };
    world.ear.x = listener.circle.x;
    world.ear.y = listener.circle.y;
    world.ear.z = listener.circle.z;
    world.ear.radius = EAR.radius;
    // (The place a flat fight's ground is read by, audio/surface.js, is the world's own, set as it is made: physics.js createWorld. The
    // ear never writes it, so the ground is the same heard or not.)
    if (world !== state.world) {
      // A new world: what was recorded before the ear came to it is not played.
      state.world = world;
      state.cursor = readSounds(world, 0).cursor;
      state.worldBorn = performance.now() / 1000;
      state.breaths.clear();
      state.cries.reset();
      stopCharges();
      state.flame.stop(state.ctx?.currentTime ?? 0);
      state.strikeCount = info.strike?.count ?? 0;
    }
    // The storm's lightning (levelmode/storm.js): each new strike is thunder, heard at its distance (after distance / 343 s: playCandidate).
    const strike = info.strike;
    let thunder = null;
    if (strike && strike.count !== state.strikeCount) {
      state.strikeCount = strike.count;
      const distance = Math.hypot(strike.at[0] - listener.circle.x, strike.at[1] - listener.circle.z);
      thunder = { type: 'thunder', t: world.time ?? 0, x: strike.at[0], y: listener.y + 60, z: strike.at[1], distance };
    }
    state.clock += dt;
    if (state.clock < 1 / RATES.tick) return;
    const step = state.clock;
    state.clock = 0;
    const read = readSounds(world, state.cursor);
    state.cursor = read.cursor;
    // (The fire orders watched even while the context sleeps, so an order given then is not called late when it wakes.)
    const calls = state.fireCall.tick(world, world.time ?? 0);
    // (Each call's giver shouts it with his face too, heard or not: faceexpr.js.)
    for (const call of calls) noteVoice(call.by, 'call', world.time ?? 0, FACE_EXPRESSION.voice.callSeconds);
    wake.watch();
    if (!state.ctx || state.ctx.state !== 'running') return;
    tick(info, thunder ? [...read.events, thunder] : read.events, step);
    for (const call of calls) fireCall(call, info);
  }

  function tick(info, events, dt) {
    const ctx = state.ctx;
    const now = ctx.currentTime;
    const world = info.world;
    state.terrain = info.terrain ?? null;
    state.roomTest = info.room ?? null;
    if (ctx.listener.positionX) {
      ctx.listener.positionX.value = listener.x;
      ctx.listener.positionY.value = listener.y;
      ctx.listener.positionZ.value = listener.z;
      ctx.listener.forwardX.value = listener.forward[0];
      ctx.listener.forwardY.value = listener.forward[1];
      ctx.listener.forwardZ.value = listener.forward[2];
      ctx.listener.upX.value = listener.up[0];
      ctx.listener.upY.value = listener.up[1];
      ctx.listener.upZ.value = listener.up[2];
    } else {
      ctx.listener.setPosition(listener.x, listener.y, listener.z);
      ctx.listener.setOrientation(...listener.forward, ...listener.up);
    }
    // The events of this tick, the voices among them rationed into cries (cries.js): gathered, limited, ranked against the playing voices, played.
    // (Which cries are near enough is the circle's question: round its centre.)
    const voiced = state.cries.tick(events, world.fighters ?? [], listener.circle, now);
    // (A cry let through is given with the face as well, for as long as it sounds: faceexpr.js.)
    for (const event of voiced) if (event.cry) noteCry(world, event);
    const candidates = soundCandidates(voiced, listener);
    // The din a call is heard through (firecall.js): as it was before this tick's sounds (a side's call comes with its first shot,
    // which it gave the word for, so that shot does not drown it), then this tick's added.
    state.din = fireCallDinEase(state.din, dt);
    state.dinBefore = fireCallDin(state.din);
    for (const candidate of candidates) state.din = fireCallDinAdd(state.din, candidate.atEar);
    if (candidates.length) {
      state.loudNow = state.loud;
      for (const candidate of candidates) if (candidate.family.bus !== 'voices') state.loudNow = Math.max(state.loudNow, candidate.atEar);
      const { start } = allocateVoices(state.active, candidates, budget());
      for (const candidate of start) playCandidate(candidate);
      for (const candidate of candidates) {
        if (candidate.atEar > state.loud) state.loud = candidate.atEar;
        // An arena's crowd rises to a heavy blow, a bad wound, a man going down.
        const e = candidate.event;
        if ((e.type === 'hit' && e.energy > 150) || (e.type === 'wound' && e.severity > 0.5) || e.type === 'fall' || (e.type === 'voice' && e.kind === 'death')) state.excitement = Math.min(1, state.excitement + 0.35);
      }
    }
    state.trace?.({ now, events, candidates, voices: state.active.length, budget: budget() });
    state.loud = Math.max(0, state.loud - 25 * dt);
    state.excitement = Math.max(0, state.excitement - 0.25 * dt);
    // The long voices' walls looked at again as the ear moves (and their pan, on speakers, as the camera turns).
    state.occlusionClock -= dt;
    if (state.occlusionClock <= 0) {
      state.occlusionClock = 1 / RATES.occlusion;
      for (const chain of state.active) {
        // (A held voice is placed every tick: holdVoices.)
        if (chain.ends - now < 0.4 || chain.follow !== undefined) continue;
        const was = chain.blocked;
        const seen = earDirection(listener, chain.at[0], chain.at[1], chain.at[2]);
        if (chain.mapWide && chain.distance > seen.distance) seen.distance = chain.distance;
        chain.azimuth = seen.azimuth;
        chain.blocked = blocked(chain.at);
        if (was !== chain.blocked) chain.occlusion.gain.setTargetAtTime(chain.blocked ? 10 ** (-EAR.blockedLoss / 20) : 1, now, 0.05);
        chain.filter.frequency.setTargetAtTime(cutoffFor(chain), now, 0.05);
      }
    }
    holdVoices(world, now);
    breathe(info, now);
    whizz(world, now);
    state.flame.update(world, now, { ctx, samples: state.samples, out: state.buses.effects.dry, listener });
    // The room: probed a few times a second (or the bench's place), eased. Probed round the circle's centre, the head or the focus
    // watched: the room the fight is in (a camera pulled back may be in a wall or over the roof).
    state.probeClock -= dt;
    if (state.probeClock <= 0) {
      state.probeClock = 1 / RATES.probe;
      const centre = listener.circle;
      const target = state.bench.room ?? (state.terrain || state.roomTest ? roomFromProbe(probeRays(state.terrain, state.roomTest, [centre.x, centre.y, centre.z], state.probeHits)) : OPEN_ROOM);
      state.roomTarget = target;
    }
    if (state.roomTarget) {
      smoothRoom(state.room, state.roomTarget, dt);
      state.reverb.set(state.room, now);
    }
    // The far field: one pass over the fighters (or the bench's counts).
    const far = state.bench.far ?? countSectors(world.fighters, listener, sectors);
    state.farField.update(far, now);
    // (Each sector's din sent to the tail by its nearest man's distance: a far roar is mostly the wash.)
    state.farField.beds.forEach((bed, sector) => {
      const chain = state.farPanners.find((each) => each.input === bed.panner);
      chain?.tail.gain.setTargetAtTime(openAirSend(state.room, Math.max(EAR.radius, far.nearest?.[sector] ?? Infinity)), now, 0.5);
    });
    placeFarPanners();
    // The ambience and the music, a few times a second.
    state.ambienceClock -= dt;
    if (state.ambienceClock <= 0) {
      const step = 1 / RATES.ambience;
      state.ambienceClock = step;
      // (The beds duck under a loud fight as the music does.)
      const scene = { ...info.ambience, room: state.room, ear: [listener.circle.x, listener.circle.y, listener.circle.z], excitement: state.excitement, duck: Math.max(0, (state.loud - 78) / 20), ...state.bench.ambience };
      state.ambience.update(ambienceTargets(scene), scene, now, step);
      charges(world, now);
      for (const cry of state.chargeCry.tick(world, state.charge.sides ?? chargeOf(world.fighters ?? [], listener, null, world.time ?? null))) chargeCry(cry, info);
    }
    if (state.bench.open) state.music.maintain(now);
    else {
      const moment = musicMoment({ ...info.music, worldId: worldId(world), worldAge: performance.now() / 1000 - state.worldBorn });
      state.music.update({ ...moment, scene: info.music?.scene, place: info.music?.place ?? null, duck: Math.max(0, (state.loud - 78) / 20) }, now);
    }
  }

  /** The charge roars: each side charging (charge.js) its loop, panned to where its men are, eased to its level; faded out after. */
  function charges(world, now) {
    const take = state.samples?.pick('charge');
    if (!take || !state.farField) return;
    const sides = chargeOf(world.fighters ?? [], listener, state.charge.sides, world.time ?? null);
    state.charge.sides = sides;
    for (const [corner, side] of Object.entries(sides)) {
      let bed = state.charge.beds.get(corner);
      if (!bed && !(side.charging && Number.isFinite(side.level))) continue;
      if (!bed) {
        const ctx = state.ctx;
        const chain = makePanner(0, state.buses.ambience.dry);
        state.farPanners.push(chain);
        const gain = ctx.createGain();
        gain.gain.value = 0;
        gain.connect(chain.input);
        const source = ctx.createBufferSource();
        source.buffer = take.buffer;
        source.loop = true;
        // (The loop's own seconds from its first sound: the decoder's padding at either end left out.)
        source.loopStart = take.offset;
        source.loopEnd = Math.min(take.buffer.duration, take.offset + CHARGE.loopSeconds);
        source.playbackRate.value = 0.95 + 0.1 * Math.random();
        source.connect(gain);
        source.start(now, take.offset + Math.random() * CHARGE.loopSeconds);
        bed = { source, gain, chain };
        state.charge.beds.set(corner, bed);
      }
      if (side.at) {
        const seen = earDirection(listener, side.at[0], listener.y, side.at[1]);
        bed.chain.azimuth = seen.azimuth;
        if (bed.chain.panner.pan) bed.chain.panner.pan.value = Math.sin(seen.azimuth);
        bed.chain.tail.gain.setTargetAtTime(openAirSend(state.room, seen.distance), now, CHARGE.ease / 3);
      }
      // (Watching, with the makeup: chargeOf's level is by the distance from the listener, the camera.)
      const level = side.charging && Number.isFinite(side.level) ? gainOfLevel(side.level) * listener.makeup : 0;
      bed.gain.gain.setTargetAtTime(level, now, CHARGE.ease / 3);
      // Over (the lines met, the men stopped): faded, then taken down.
      if (!level) {
        bed.idle = (bed.idle ?? 0) + 1 / RATES.ambience;
        if (bed.idle > CHARGE.ease * 3) stopCharge(corner, bed);
      } else bed.idle = 0;
    }
  }

  function stopCharge(corner, bed) {
    try {
      bed.source.stop();
    } catch {}
    bed.gain.disconnect();
    bed.chain.input.disconnect();
    bed.chain.panner.disconnect();
    bed.chain.tail.disconnect();
    state.farPanners = (state.farPanners ?? []).filter((chain) => chain !== bed.chain);
    state.charge.beds.delete(corner);
  }

  function stopCharges() {
    for (const [corner, bed] of [...state.charge.beds]) stopCharge(corner, bed);
    state.charge.sides = null;
  }

  const worldIds = new WeakMap();
  let nextWorldId = 1;
  function worldId(world) {
    if (!worldIds.has(world)) worldIds.set(world, nextWorldId++);
    return worldIds.get(world);
  }

  /** The far field's panners kept on their sides of the camera as it turns (HRTF: 30 m off the ear that way). */
  function placeFarPanners() {
    for (const chain of state.farPanners ?? []) {
      if (!chain.panner.positionX) continue;
      const c = Math.cos(chain.azimuth);
      const s = Math.sin(chain.azimuth);
      const fx = listener.forward[0];
      const fz = listener.forward[2];
      const fl = Math.hypot(fx, fz) || 1;
      setPosition(chain.panner, [listener.x + 30 * ((fx / fl) * c + listener.right[0] * s), listener.y, listener.z + 30 * ((fz / fl) * c + listener.right[2] * s)]);
    }
  }

  /**
   * Breathing: the player always, and the nearest few others, each breath scheduled from his exertion; heard only when he is all but
   * spent (sampled.js BREATH_TAKES), the recorded breath of his sex at his voice's pitch (the synth's until it has loaded). A machine
   * does not breathe.
   */
  function breathe(info, now) {
    const world = info.world;
    const wanted = [];
    const player = info.player;
    if (player && player.state !== 'out') wanted.push(player);
    const others = [];
    for (const fighter of world.fighters) {
      if (fighter === player || fighter.dormant || fighter.state === 'out') continue;
      const head = P.head * 3;
      // (The few near the circle's centre: the head, or the focus watched.)
      const d = circleDistance(listener, fighter.x[head], fighter.x[head + 1], fighter.x[head + 2]);
      if (d < BREATH.near) others.push({ fighter, d });
    }
    others.sort((a, b) => a.d - b.d);
    for (const { fighter } of others.slice(0, BREATH.others)) wanted.push(fighter);
    for (const fighter of wanted) {
      let breather = state.breaths.get(fighter);
      if (!breather) {
        breather = { next: now + Math.random(), inhale: true };
        state.breaths.set(fighter, breather);
      }
      if (now < breather.next) continue;
      const exertion = exertionOf(fighter);
      const breath = breathParams(exertion, fighterHeight(fighter));
      const inhale = breather.inhale;
      breather.next = now + (inhale ? breath.inSeconds : breath.outSeconds) + 0.05;
      breather.inhale = !inhale;
      if (!breathHeard(exertion) || fighter.body?.gear?.machine) continue;
      const head = P.head * 3;
      const at = [fighter.x[head], fighter.x[head + 1], fighter.x[head + 2]];
      // His own mouth is a hand from his ears: the nearest a breath is heard from.
      const d = Math.max(0.3, Math.hypot(at[0] - listener.x, at[1] - listener.y, at[2] - listener.z));
      // (Nearer than 1 m his own breath is louder still: not capped at the level at 1 m as other sounds are.)
      const atEar = breath.level + 20 * Math.log10(Math.max(EAR.floor, listener.makeup / d));
      const voice = placeVoice(at, 'voices', { atEar, priority: fighter === player ? 0 : -Infinity });
      if (!voice) continue;
      const own = voiceOfFighter(fighter);
      const recorded = playPlan(state.samples, voice, breathPlan(breath, inhale, exertion, own.sex, cryRate(own)), now + 0.01, gainOfLevel(atEar));
      voice.chain.ends = recorded ?? playBreath(voice, voice.out, breath, now + 0.01, gainOfLevel(atEar), inhale);
    }
    for (const fighter of state.breaths.keys()) if (!wanted.includes(fighter)) state.breaths.delete(fighter);
  }

  /**
   * The word to fire (firecall.js), shouted by the man who gave it: a voice at his head, at a bellowed order's level at the ear, at
   * his own pitch (FIRE_CALL.pitch); a take of his language's, or the fallback's while his has not decoded.
   */
  function fireCall(call, info) {
    const now = state.ctx.currentTime;
    if (now < (state.calledAt[call.corner] ?? -Infinity) + FIRE_CALL.cooldown) return;
    state.calledAt[call.corner] = now;
    const seen = earDirection(listener, call.at[0], call.at[1], call.at[2]);
    // Its level at the ear, a wall between taken off it (placeVoice dulls it the same): drowned in the din, it is not played.
    const walled = blocked(call.at);
    const atEar = levelHeard(listener, FIRE_CALL.level + call.db, seen.distance, circleDistance(listener, ...call.at)) - (walled ? EAR.blockedLoss : 0);
    const standing = fireCallStanding(info.world, call, info.player);
    const masked = fireCallMasked(atEar, state.dinBefore, standing);
    // Its rank for a voice (FIRE_CALL.priority): the level and its bonuses; would it have had one by its level alone (for tools).
    const rank = fireCallRank(atEar, standing);
    const quietest = state.active.reduce((low, chain) => (!low || chain.atEar < low.atEar ? chain : low), null);
    const byLevel = state.active.length < budget() || atEar > (quietest?.atEar ?? -Infinity) + EAR.stealMargin;
    const set = [call.set, ...call.fallbacks].find((each) => state.samples?.pick(each)) ?? call.set;
    const rate = call.rate;
    const voice = masked ? null : placeVoice(call.at, 'voices', { atEar: rank, direction: seen });
    const ends = voice ? playPlan(state.samples, voice, { set, trim: 1, rate, seconds: null, fade: FIRE_CALL.fade, skip: 0, synth: null, synthGain: 0 }, now + 0.01 + seen.distance / 343, gainOfLevel(atEar)) : null;
    if (voice && ends !== null) voice.chain.ends = ends;
    else voice?.done();
    const round = (value, places = 100) => Math.round(value * places) / places;
    state.fireCalls.push({ t: round(now), worldTime: round(info.world.time ?? 0), why: call.why, corner: call.corner, by: call.by.id, outfit: call.by.body?.inputs?.outfit?.kind, language: call.language, set, female: set.endsWith('-f'), at: call.at.map((v) => round(v)), distance: round(seen.distance), atEar: Math.round(atEar), rank: Math.round(rank), din: Math.round(state.dinBefore), loud: Math.round(state.loud), walled, masked, ...standing, voices: state.active.length, byLevel, played: ends !== null });
    if (state.fireCalls.length > 24) state.fireCalls.shift();
  }

  /**
   * A people's charge cry (chargecry.js): the lead's take from the man who leads the side, the crowd's from the middle of the
   * line `answerAt` of the way through the lead; each a voice at its level at the ear, ranked up by CHARGE_CRY.priority.
   */
  function chargeCry(cry, info) {
    const now = state.ctx.currentTime;
    const spec = CHARGE_CRY;
    const lead = state.samples?.pick(cry.cry.lead);
    const leadSeconds = lead ? lead.buffer.duration - lead.offset : spec.leadSeconds;
    const parts = [
      { set: cry.cry.lead, at: cry.leadAt, level: spec.level.lead, delay: 0, nearest: 0.3 },
      { set: cry.cry.answer, at: cry.answerAt, level: chargeCryAnswerLevel(cry.men), delay: leadSeconds * spec.answerAt, nearest: spec.level.nearest },
    ];
    const heard = [];
    for (const part of parts) {
      const seen = earDirection(listener, part.at[0], part.at[1], part.at[2]);
      const atEar = levelAtEar(part.level, Math.max(part.nearest, seen.distance)) - (blocked(part.at) ? EAR.blockedLoss : 0);
      const voice = placeVoice(part.at, 'voices', { atEar: atEar + spec.priority, direction: seen });
      const ends = voice ? playPlan(state.samples, voice, { set: part.set, trim: 1, rate: 1, seconds: null, fade: 0.06, skip: 0, synth: null, synthGain: 0 }, now + 0.01 + part.delay + seen.distance / 343, gainOfLevel(atEar)) : null;
      if (voice && ends !== null) voice.chain.ends = ends;
      else voice?.done();
      heard.push({ set: part.set, atEar: Math.round(atEar), played: ends !== null });
    }
    state.chargeCries.push({ t: Math.round(now * 100) / 100, worldTime: Math.round((info.world.time ?? 0) * 100) / 100, corner: cry.corner, why: cry.why, by: cry.by?.id ?? null, men: cry.men, heard });
    if (state.chargeCries.length > 8) state.chargeCries.shift();
    if (cry.by) noteVoice(cry.by, 'call', info.world.time ?? 0, FACE_EXPRESSION.voice.callSeconds);
  }

  /** Arrows and bolts in the air: one going past within a few metres of the head whizzes, once, as it comes by. */
  function whizz(world, now) {
    for (const arrow of world.arrows ?? []) {
      if (arrow.done || arrow.landed || state.whizzed.has(arrow)) continue;
      const v = arrow.v;
      const speed = Math.hypot(v[0], v[1], v[2]);
      if (speed < 5) continue;
      const rx = listener.x - arrow.x[0];
      const ry = listener.y - arrow.x[1];
      const rz = listener.z - arrow.x[2];
      // Its closest approach to the head: the time to it along its flight, and how near.
      const t = (rx * v[0] + ry * v[1] + rz * v[2]) / (speed * speed);
      if (t < 0 || t > 0.15) continue;
      const cx = arrow.x[0] + v[0] * t - listener.x;
      const cy = arrow.x[1] + v[1] * t - listener.y;
      const cz = arrow.x[2] + v[2] * t - listener.z;
      const closest = Math.hypot(cx, cy, cz);
      if (closest > 4) continue;
      state.whizzed.add(arrow);
      const params = whizzParams(speed, closest);
      const at = [listener.x + cx, listener.y + cy, listener.z + cz];
      const atEar = levelHeard(listener, params.level, closest);
      const voice = placeVoice(at, 'effects', { atEar });
      if (voice) voice.chain.ends = playWhizz(voice, voice.out, params, now + t - params.seconds * 0.5 + 0.01, gainOfLevel(atEar));
    }
  }

  // ---- The menus' sounds and the bench -------------------------------------------------------------------------------------------------

  /** A UI sound (click, confirm, back, victory, defeat), straight into the effects bus (its slider and the master's). */
  function ui(kind) {
    if (!state.ctx || state.ctx.state !== 'running') return;
    const voice = sfxVoice(state.ctx, state.buses.effects.dry);
    // The recorded tap and chime (sampled.js uiSamplePlan); victory and defeat, or before they load, the synth's notes.
    const when = state.ctx.currentTime + 0.005;
    if (playPlan(state.samples, voice, uiSamplePlan(kind), when, 0.8) === null) playUi(voice, voice.out, uiParams(kind), when, 0.8);
  }

  /**
   * The man played deafened by a blast near him (blastview.js: a flashbang he took, `strength` 0..1 by how near and how
   * much of it; a frag near him, less): the mix muffled (low-passed down toward DEAFEN.muffled) and ducked, coming back over
   * a few seconds as the ear recovers, and a high ringing (tinnitus) over it, fading as long. Not through the buses: it is in
   * his head, under the master's level only (and the mute).
   */
  function deafen(strength) {
    if (!state.ctx || state.ctx.state !== 'running' || !state.deafFilter || !(strength > 0)) return;
    const ctx = state.ctx;
    const now = ctx.currentTime;
    const k = Math.min(1, strength);
    const seconds = DEAFEN.seconds[0] + (DEAFEN.seconds[1] - DEAFEN.seconds[0]) * k;
    const low = DEAFEN.open * (DEAFEN.muffled / DEAFEN.open) ** k;
    const frequency = state.deafFilter.frequency;
    frequency.cancelScheduledValues(now);
    frequency.setValueAtTime(Math.min(frequency.value, low), now);
    frequency.exponentialRampToValueAtTime(DEAFEN.open, now + seconds);
    const gain = state.deafGain.gain;
    gain.cancelScheduledValues(now);
    gain.setValueAtTime(Math.min(gain.value, 1 - DEAFEN.duck * k), now);
    gain.linearRampToValueAtTime(1, now + seconds);
    // The ringing, fading out with the muffling.
    ring(now, DEAFEN.ringLevel * k, 0.05, seconds, 0);
  }

  /**
   * The ears ringing from `now`: up to `peak` over `fadeIn` s, held, and gone by `seconds` (fading from `seconds - fadeOut`, or all the
   * way when `fadeOut` is 0). The recorded ring once decoded (samples.js RING_LOOP), else a pure high tone, a little unsteady.
   */
  function ring(now, peak, fadeIn, seconds, fadeOut) {
    const ctx = state.ctx;
    const level = ctx.createGain();
    const top = Math.max(0.0002, peak * settings.master);
    level.gain.setValueAtTime(0.0001, now);
    level.gain.exponentialRampToValueAtTime(top, now + fadeIn);
    if (fadeOut > 0) level.gain.setValueAtTime(top, now + Math.max(fadeIn, seconds - fadeOut));
    level.gain.exponentialRampToValueAtTime(0.0001, now + seconds);
    level.connect(state.compressor);
    const loop = state.samples?.loop?.('ring');
    let source;
    if (loop) {
      source = ctx.createBufferSource();
      source.buffer = loop.buffer;
      source.loop = true;
      source.loopStart = loop.loopStart;
      source.loopEnd = loop.loopEnd;
      source.playbackRate.value = 0.95 + Math.random() * 0.1;
      source.start(now, loop.loopStart + Math.random() * (loop.loopEnd - loop.loopStart));
    } else {
      source = ctx.createOscillator();
      source.type = 'sine';
      source.frequency.value = DEAFEN.ring * (0.95 + Math.random() * 0.1);
      source.start(now);
    }
    source.connect(level);
    source.stop(now + seconds + 0.05);
    source.onended = () => level.disconnect();
  }

  /** The man played dazed or staggered (STUN): the mix thick and his ears ringing for `seconds`, by `strength` (0..1). */
  function stun(strength, seconds) {
    if (!state.ctx || state.ctx.state !== 'running' || !state.deafFilter || !(strength > 0) || !(seconds > 0)) return;
    const now = state.ctx.currentTime;
    const k = Math.min(1, strength);
    const fadeIn = Math.min(STUN.fadeIn, seconds / 3);
    const fadeOut = Math.min(STUN.fadeOut, seconds / 2);
    const hold = now + Math.max(fadeIn, seconds - fadeOut);
    const low = DEAFEN.open * (STUN.muffled / DEAFEN.open) ** k;
    const frequency = state.deafFilter.frequency;
    frequency.cancelScheduledValues(now);
    frequency.setValueAtTime(frequency.value, now);
    frequency.exponentialRampToValueAtTime(Math.min(frequency.value, low), now + fadeIn);
    frequency.setValueAtTime(Math.min(frequency.value, low), hold);
    frequency.exponentialRampToValueAtTime(DEAFEN.open, now + seconds);
    const gain = state.deafGain.gain;
    gain.cancelScheduledValues(now);
    gain.setValueAtTime(gain.value, now);
    gain.linearRampToValueAtTime(Math.min(gain.value, 1 - STUN.duck * k), now + fadeIn);
    gain.setValueAtTime(Math.min(gain.value, 1 - STUN.duck * k), hold);
    gain.linearRampToValueAtTime(1, now + seconds);
    ring(now, STUN.ringLevel * k, fadeIn, seconds, fadeOut);
  }

  /** The hit feel's thump (hitfeel.js) of a blow the player felt, at `gain` (0..1), a blow of `strength` (0..1: lower and longer the heavier), straight into the effects bus. */
  function thump(gain, strength = gain) {
    if (!state.ctx || state.ctx.state !== 'running' || !(gain > 0)) return;
    const voice = sfxVoice(state.ctx, state.buses.effects.dry);
    playThump(voice, voice.out, thumpParams(strength), state.ctx.currentTime + 0.002, Math.min(1, gain));
  }

  /** A combat beat's own sound (hitfeel.js, sfx/beat.js): a block's 'knock', a deflect's 'ring', an execution's 'boom', at `gain` (0..1), by `strength` (0..1). */
  function beat(kind, gain, strength = 1) {
    if (!state.ctx || state.ctx.state !== 'running' || !(gain > 0)) return;
    const voice = sfxVoice(state.ctx, state.buses.effects.dry);
    playBeat(voice, voice.out, beatParams(kind, strength), state.ctx.currentTime + 0.002, Math.min(1, gain));
  }

  /**
   * A weapon art's own layer (artdrama.js), straight into the effects bus: 'draw' at its start (`blade`: with the steel's ring),
   * 'impact' at its contact, by `strength` (0..1; `metal`: with a ring of steel), at `gain` (0..1).
   */
  function art(kind, gain, { strength = 1, metal = false, blade = true } = {}) {
    if (!state.ctx || state.ctx.state !== 'running' || !(gain > 0)) return;
    const voice = sfxVoice(state.ctx, state.buses.effects.dry);
    const when = state.ctx.currentTime + 0.002;
    if (kind === 'draw') playArtDraw(voice, voice.out, artDrawParams(blade), when, Math.min(1, gain));
    else playArtImpact(voice, voice.out, artImpactParams(strength, metal), when, Math.min(1, gain));
  }

  /**
   * Play an event as the bench asks: `event` (its type and fields) at `at` ([x, y, z], round a listener at the origin facing -z), now.
   * `floored`: false to hear it by the plain inverse distance (the distance model alone, without the circle's floor: a measurement).
   * Returns { params, atEar, distance } (what was played), or null without a context.
   */
  function playEventAt(event, at, { floored = true } = {}) {
    if (!state.ctx) return null;
    const family = SOUND_FAMILIES[event.type];
    if (!family) return null;
    const full = { t: 0, ...event, x: at[0], y: at[1], z: at[2] };
    const direction = earDirection(listener, at[0], at[1], at[2]);
    const params = family.params(full);
    const distance = event.type === 'thunder' ? Math.max(direction.distance, event.distance ?? 2000) : direction.distance;
    const atEar = params.level + 20 * Math.log10(heardGain(distance, listener.makeup, floored && !(isMapWide(full) && distance > EAR.radius)));
    playCandidate({ event: full, family, params, distance, azimuth: direction.azimuth, elevation: direction.elevation, atEar, mapWide: true });
    return { params, atEar, distance, azimuth: direction.azimuth };
  }

  /** Breath of an exertion and size at `at` (the bench). */
  function playBreathAt(exertion, size, at, inhale = false) {
    if (!state.ctx) return null;
    const breath = breathParams(exertion, size);
    const d = Math.max(0.3, Math.hypot(at[0] - listener.x, at[1] - listener.y, at[2] - listener.z));
    const atEar = levelHeard(listener, breath.level, d);
    const voice = placeVoice(at, 'voices', { atEar: 200 });
    if (voice) playBreath(voice, voice.out, breath, state.ctx.currentTime + 0.01, gainOfLevel(atEar), inhale);
    return breath;
  }

  if (env?.addEventListener) {
    // The first gesture starts the sound (sound is on by default); a later one wakes a context the browser would not resume alone.
    // (A touch is a gesture only when it ends: pointerup and touchend; a mouse's or pen's when pressed.)
    // (A click the page gives itself, element.click(), is no gesture.)
    const gesture = (event) => {
      if (event.isTrusted !== false) unlock();
    };
    for (const kind of ['pointerdown', 'pointerup', 'mousedown', 'touchend', 'click', 'keydown']) env.addEventListener(kind, gesture, { capture: true, passive: true });
    // (A page loaded after a tap already given, a reload, may start at once.)
    if (env.navigator?.userActivation?.hasBeenActive) unlock();
    const doc = env.document;
    doc?.addEventListener('visibilitychange', () => (doc.hidden ? wake.hide() : wake.show()));
    // A page put away whole (the back-forward cache) and brought back.
    env.addEventListener('pagehide', () => wake.hide());
    env.addEventListener('pageshow', () => {
      if (!doc?.hidden) wake.show();
    });
  }

  return {
    settings,
    phone,
    listener,
    frame,
    ui,
    thump,
    beat,
    art,
    deafen,
    stun,
    unlock,
    /** Set a mixer level or toggle (name: master, effects, ambience, music, voices, speakers, muted); kept. */
    set(name, value) {
      settings[name] = value;
      changed();
    },
    toggleMute() {
      settings.muted = !settings.muted;
      changed();
      return settings.muted;
    },
    /** Whether the output is stereo panning (Speakers) rather than HRTF. */
    speakers,
    onChange(callback) {
      listeners.add(callback);
      return () => listeners.delete(callback);
    },
    /** What is going on (the bench, tests): the context's state, voices playing, the room, the far field's sums. */
    status: () => ({ running: state.ctx?.state === 'running', voices: state.active.length, budget: budget(), room: { ...state.room }, sectors, mode: speakers() ? 'stereo' : 'hrtf', music: state.music?.status() ?? null, samples: state.samples?.count() ?? 0, fireCalls: state.fireCalls.slice(), chargeCries: state.chargeCries.slice(), loops: Object.keys(state.ambience?.recorded ?? {}) }),
    context: () => state.ctx,
    /** Be told each tick what was heard (`fn({ now, events, candidates, voices, budget })`, a candidate `played` if it got a voice); null to stop. */
    trace(fn) {
      state.trace = fn ?? null;
    },
    bench: {
      open(on) {
        state.bench.open = on;
        if (!on) {
          state.bench.room = null;
          state.bench.ambience = null;
          state.bench.far = null;
          state.music?.stop();
        }
      },
      /** Hold the listener at a point facing a way (the bench's circle: at the origin, facing -z). */
      listen(head, camera) {
        placeListener(listener, head, camera);
      },
      playEventAt,
      playBreathAt,
      /** An arrow at `speed` m/s going past at `at` (its closest point to the ear). */
      playWhizzAt(speed, at) {
        if (!state.ctx) return null;
        const closest = Math.hypot(at[0] - listener.x, at[1] - listener.y, at[2] - listener.z);
        const params = whizzParams(speed, closest);
        const atEar = levelHeard(listener, params.level, closest);
        const voice = placeVoice(at, 'effects', { atEar: 200 });
        if (voice) voice.chain.ends = playWhizz(voice, voice.out, params, state.ctx.currentTime + 0.01, gainOfLevel(atEar));
        return params;
      },
      room(room) {
        state.bench.room = room;
      },
      ambience(override) {
        state.bench.ambience = override;
      },
      far(counts) {
        state.bench.far = counts;
      },
      music: (id) => state.music?.play(id),
      stopMusic: () => state.music?.stop(),
      /** Run the tick with a still world (the bench's own: no fighters) so the room, the beds and the far field move. */
      tick(dt) {
        if (!state.ctx) return;
        tick({ world: { fighters: [], arrows: [] }, ambience: {}, music: {} }, [], dt);
      },
    },
  };
}
