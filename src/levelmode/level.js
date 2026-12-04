// Level mode, the player's side of a stage run. `startLevel(world)` gives a stage world (stage.js) the
// run's state: the items he carries, what he has taken, read, opened and freed, the rest he wakes at, the
// boss. `levelThink(world, dt)` is its step: actions and tonics go on, a death is noticed, the boss's second
// phase is watched for. The pieces are in items.js (items and actions), loot.js, interact.js (the context
// button), checkpoints.js (rest and death), adapter.js (the awareness AI's seam).
//
// The run lives in `world.stage.level`:
//   inventory { bandage, tonic }   startItems   the counts a rest refills to
//   taken (Set of item ids)  notes  keys  pulled  opened  freed (Sets)   what the run has done to the stage
//   action { kind, label, seconds, t, ... } | null    what holds the man still now
//   tonics []   tonic effects at work
//   checkpoint { id, name, at, facing, section, gear, inventory, comrades }    where, in what, with what he wakes, and the spawn ids of the comrades alive at the rest
//   boss { id, phase } | null
//   minibossDown { fighterId: time (s) }   when each miniboss (Noname) went out: how long his bar holds, empty, after it (bossStatus)
//   ending { phase: 'locked' | 'felled' | 'open' | 'horde' | 'fall' | 'landing' | 'reveal' | 'epilogue' | 'done', since, held?, watched?, ... } | null
//                the boss out, the cutscene, the back room's door, the horde, the chute, the cesspool, the reveal, the new Noname, the cards (ending.js)
//   ui []        what the screen is to be told, in order: { type: 'toast', text } | { type: 'note', key, id }
//                | { type: 'death' } | { type: 'respawned' } | { type: 'rested', name } | { type: 'phase2', id }
//                | { type: 'bossDown' } (the cutscene begins) | { type: 'doorsOpen' } (it is through) | { type: 'horde' } | { type: 'fall' }
//                | { type: 'landed' } | { type: 'reveal' } | { type: 'epilogue' } | { type: 'ending', outcome } (the plot twist's beats, ending.js)
//   attempts []   the failed attempts, one record per death; attempt { since, from, comrades }   the one in hand (attempts.js)
//   team { fallen: Set of spawn ids, gateTold }   the comrades said to have fallen (a death brings back those a rest recorded), and whether the gate has been spoken of (team.js)
//   rebuild Set  fighter ids whose drawing is out of date (their bodies were remade)
//   spawns { id: { def, section } }   spawnInputs { fighterId: inputs }   what the stage made them from
//   flights []   held men let out to run a way in the dark, screaming (startFlight: a story interlude's other one), run in the step
//
// Stage data this reads, beyond stage.js's:
//   stage.start.items        { bandage, tonic }: the start counts (default LEVEL_CONFIG.start)
//   spawn.dead: true         a body that lies where it was put, from the start (weapon dropped); never respawned
//   spawn.boss               { title?, phase2?: { at, foot, accel, work, burst } | false } on a spawn of role 'boss'
//   spawn.miniboss           { title? } on any spawn: the boss's bar (bossStatus) while he is awake and aware of the player; he stays down after a rest (checkpoints.js)
//   spawn.reveal             'text': said (a toast) the first time in a run he comes at the player (a boss kept out of sight until then: the cesspool's Noname)
//   spawn.ambush, spawn.pen  regions: the ground he lies in wait for (awareness.js), and the box he never leaves (stage.js, physics.js keepToPen)
//   spawn.lurk               buried where he lies until the player is near (awareness.js): his bar and the boss's music from the moment he rises
//   section.seals            a boss room's gates shut while its fight is on (stage.js); said as they shut and open (SEAL.text, openText)
//   stage.goal               { area: region, name }: where the stage ends for a man who gets there alive (a way out, not a boss): the screen is
//                            told once ({ type: 'goal' }) and the run is held there (level.goalReached: the time he reached it)
//   (and the items / rest / levers / gates / ladders fields of interact.js)

import { hurtShare } from '../ai.js';
import { P } from '../body.js';
import { advance, boutWinner, knockOut, opponentFor, placeOnFloor, reclothe } from '../physics.js';
import { startScream } from './awareness.js';
import { LEVEL_CONFIG } from './config.js';
import { levelOf, updateAction, updateTonics } from './items.js';
import { noteDeath, playerStands, respawnPlayer, setCheckpoint, spawnDefinitions } from './checkpoints.js';
import { levelAware, levelRoused } from './adapter.js';
import { createStageWorld, regionContains, releaseHeld, SEAL, sealedFight } from './stage.js';
import { endingBusy, endingFinal, endingRelease, endingRespawn, finishEpilogue, watchEnding } from './ending.js';
import { watchTeam } from './team.js';
import { beginAttempt } from './attempts.js';
import { outfitOf } from '../outfits.js';
import { floorAt } from '../physics/terrain.js';
import { STENCH, stageWaters, stenchAt, wadeDrag, waterAt, waterStench, waterViscosity } from './water.js';
import { slogCost } from '../physics/fieldworks.js';
import { drawStamina } from '../physics/overdraft.js';

/** Give a stage world its run. Returns the level. */
export function startLevel(world, { settle = true } = {}) {
  const stage = world.stage.def;
  const startItems = { ...LEVEL_CONFIG.start, ...(stage.start.items ?? {}) };
  const spawns = spawnDefinitions(stage);
  const level = {
    inventory: { ...startItems }, startItems,
    taken: new Set(), notes: new Set(), keys: new Set(), pulled: new Set(), opened: new Set(), freed: new Set(),
    action: null, tonics: [], checkpoint: null, boss: null, dying: false, deaths: 0, rests: 0, attempts: [], attempt: null,
    ui: [], rebuild: new Set(), spawns, spawnInputs: {}, team: { fallen: new Set(), gateTold: false }, ending: stage.ending ? { phase: 'locked' } : null,
    flights: [],
  };
  world.stage.level = level;
  // The operative fights from his guard (the stick within the run threshold); the walk mode's guardless stance is for exploring. A stage
  // whose man is no fighter starts him at ease (`start.walking`: the Last Night's civilian).
  world.fighters[0].walking = Boolean(stage.start.walking);
  for (const fighter of world.fighters) {
    if (!fighter.spawn) continue;
    level.spawnInputs[fighter.id] = structuredClone(fighter.body.inputs);
    if (fighter.spawn.role === 'boss' && !level.boss) level.boss = { id: fighter.id, phase: 1 };
  }
  // The bodies that lie from the start fall where they stood.
  const dead = world.fighters.filter((fighter) => fighter.spawn && spawns[fighter.spawn.id]?.def.dead);
  for (const fighter of dead) knockOut(world, fighter, { time: world.time, effects: [] }, 'lies dead', 'killed');
  if (settle && dead.some((fighter) => !fighter.dormant)) {
    advance(world, 2.5);
    // (What happened before the first step is not the run's history.)
    world.events.length = 0;
  }
  const me = world.fighters[0];
  setCheckpoint(world, { id: null, at: playerStands(me), facing: me.yaw });
  beginAttempt(world);
  return level;
}

/**
 * A stage's world with its run: the player, the men, and what he carries. A stage with a night of its own (`stage.seed`: the Last Night's
 * rounds) is made from it whatever `options.seed` the page asks for: the same night every time.
 */
export function createLevelWorld(stage, playerInputs, options = {}) {
  const world = createStageWorld(stage, playerInputs, { ...options, seed: stage.seed ?? options.seed });
  startLevel(world, options);
  return world;
}

/** Whether the man is held where he stands (an action, a stoop to take something up). */
export function levelBusy(world) {
  const level = levelOf(world);
  return Boolean(level?.action) || Boolean(world.fighters[0].pickup) || endingBusy(world);
}

/**
 * The side the bout banner would name: none in a stage. A level run is not a bout: one enemy falling, or the player
 * standing alone, is not an end; it ends by his death (YOU DIED, then the last rest) or by the ending (ending.js).
 */
export function bannerWinner(world) {
  return world.stage ? null : boutWinner(world);
}

/**
 * The man the player's marker and Lock are on in a stage: the nearest foe, if he is aware of the player and within
 * LEVEL_CONFIG.marker.aware m, or any foe within LEVEL_CONFIG.marker.near m (an unaware man close by can be locked on and
 * struck first); otherwise none (a far, unaware man gets no name over his head).
 */
export function levelOpponent(world, me) {
  const foe = opponentFor(world, me);
  if (!foe || foe.dormant) return null;
  const apart = Math.hypot(foe.x[P.pelvis * 3] - me.x[P.pelvis * 3], foe.x[P.pelvis * 3 + 2] - me.x[P.pelvis * 3 + 2]);
  const { aware, near } = LEVEL_CONFIG.marker;
  return apart <= near || (apart <= aware && levelAware(world, foe)) ? foe : null;
}

/** Each step: the actions and tonics go on, a death is noticed, the boss's second phase is watched for. */
export function levelThink(world, dt) {
  const level = levelOf(world);
  const me = world.fighters[0];
  stepFlights(world, dt);
  watchTeam(world);
  dropHelmets(world);
  giveTemper(world);
  wadeGear(world, dt);
  if (me.state === 'out') {
    // (Past the reveal there is no waking at a rest: a death in the epilogue ends the game, with the cards.)
    if (endingFinal(world)) finishEpilogue(world, 'fell');
    else noteDeath(world);
    return;
  }
  if (level.dying) return;
  updateAction(world, dt);
  updateTonics(world, dt);
  if (level.boss) watchBoss(world, level.boss);
  watchMinibosses(world);
  watchSeals(world);
  watchEnding(world);
  watchGoal(world);
}

// ---- A flight in the dark ----------------------------------------------------------------------------------------

/** The point `along` m down a path of [x, z] points, and the way it goes there (yaw); past its end, its end (`done`). */
function pathAlong(path, along) {
  let left = along;
  for (let k = 1; k < path.length; k += 1) {
    const [ax, az] = path[k - 1];
    const [bx, bz] = path[k];
    const length = Math.hypot(bx - ax, bz - az);
    const yaw = Math.atan2(-(bz - az), bx - ax);
    if (left <= length || k === path.length - 1) {
      const share = length > 0 ? Math.min(1, left / length) : 1;
      return { at: [ax + (bx - ax) * share, az + (bz - az) * share], yaw, done: left >= length && k === path.length - 1 };
    }
    left -= length;
  }
  return { at: path[0], yaw: 0, done: true };
}

/**
 * A held man of the stage (spawn.hold) let out at `startAt` (world s) to run `spec.path` ([x, z] points) at `spec.speed` m/s, heard and
 * not seen: carried along it (placed, not walked), screaming a scream in flight with `spec.breath` s between (awareness.js startScream:
 * each a noise the rounds near it go to look for), and `spec.silence` s after the path's end held out of the world again (`spec.hold`).
 * Run in the step (levelThink), never by the frame, so the same night plays out the same at any frame rate. Returns the flight; its
 * `done` is the time he was gone, null till then.
 */
export function startFlight(world, fighter, spec, startAt = world.time) {
  const flight = { id: fighter.id, spec, startAt, along: 0, nextAt: -Infinity, endAt: Infinity, done: null };
  levelOf(world).flights.push(flight);
  return flight;
}

/** Each step: every flight under way carried on (startFlight). */
function stepFlights(world, dt) {
  for (const flight of levelOf(world).flights) {
    if (flight.done !== null || world.time < flight.startAt) continue;
    const { spec } = flight;
    const fighter = world.fighters[flight.id];
    if (flight.endAt === Infinity) {
      // (The first step of it places him at the start of his way; then on at his speed.)
      if (!fighter.spawn.held) flight.along += spec.speed * dt;
      const { at, yaw, done } = pathAlong(spec.path, flight.along);
      const y = floorAt(world.arena.terrain, at[0], at[1], 3);
      if (fighter.spawn.held) releaseHeld(world, fighter, { at: [at[0], y, at[1]], yaw, section: fighter.spawn.section });
      else placeOnFloor(fighter, at[0], at[1], y, yaw);
      // A scream in flight, a breath between: his take played whole, then the next.
      if (fighter.screaming && world.time >= fighter.screaming.until) {
        fighter.screaming = null;
        flight.nextAt = world.time + spec.breath;
      }
      if (!fighter.screaming && !done && world.time >= flight.nextAt) startScream(world, fighter);
      if (done && !fighter.screaming) flight.endAt = world.time + spec.silence;
    }
    if (world.time >= flight.endAt) {
      // Gone: held out of the world again, never seen.
      fighter.screaming = null;
      fighter.spawn.held = spec.hold;
      fighter.dormant = true;
      flight.done = world.time;
    }
  }
}

/** A stage with a way out (`stage.goal`): the man on his feet in its area has got out. Said once. */
function watchGoal(world) {
  const goal = world.stage.def.goal;
  const level = levelOf(world);
  if (!goal || level.goalReached !== undefined) return;
  const me = world.fighters[0];
  if (me.state === 'out' || !regionContains(goal.area, me.x[P.pelvis * 3], me.x[P.pelvis * 3 + 2], me.x[P.pelvis * 3 + 1])) return;
  level.goalReached = world.time;
  world.events.push({ time: world.time, kind: 'goal', fighter: 0, effects: [`reaches ${goal.name ?? 'the way out'}`] });
  level.ui.push({ type: 'goal' });
}

// ---- Wading ---------------------------------------------------------------------------------------------------

/**
 * A man in water over his ankles is held by it, by how deep it is over his feet and how tall he is (water.js wadeDrag, LEVEL_CONFIG.wade), every step: his footwork and
 * acceleration (gear.foot, gear.accel, the run's and the rise's too: physics/gait.js, rising.js) are scaled down while he is in it and given back as he comes out, and
 * thick water (the cesspool's sludge) slows his punches, dodges and turning besides (`fighter.wading.act`, read by physics.js) and tires him a little as he moves
 * (`dt`). `fighter.wading` = { gear, base: the gear's footwork and acceleration before the water, set: what was last put on it (a gear changed by another hand while
 * he wades, the boss's second phase, is taken as the new base), drag: wadeDrag's last answer, act }, for the gear they were taken from: a rest or a death makes his gear
 * new. One with `wader` in his inputs walks in it as on the stone. A battle has no stage and no waters: nothing here runs there.
 */
export function wadeGear(world, dt = 0) {
  const level = levelOf(world);
  level.waters ??= stageWaters(world.stage.def);
  if (!level.waters.length) return;
  for (const fighter of world.fighters) {
    const gear = fighter.body.gear;
    if (fighter.wading && fighter.wading.gear !== gear) fighter.wading = null;
    const x = fighter.x;
    const feet = Math.min(x[P.lFoot * 3 + 1], x[P.rFoot * 3 + 1]);
    const water = fighter.dormant || fighter.body.inputs.wader ? null : waterAt(level.waters, x[P.pelvis * 3], feet, x[P.pelvis * 3 + 2]);
    const depth = water ? water.at[1] - feet + LEVEL_CONFIG.wade.sole * fighter.body.heightM : 0;
    const drag = depth > 0 ? wadeDrag(water, depth, fighter.body.heightM) : null;
    const held = drag && drag.foot < 1 ? drag : null;
    // Sewage smelt and stood in (physics/afflictions.js: nausea): the smell at his head, and how deep in it he is (to his waist, all of it).
    fighter.stench = fighter.dormant ? 0 : stenchAt(level.waters, x[P.head * 3], x[P.head * 3 + 1], x[P.head * 3 + 2]);
    fighter.steeped = water && depth > 0 ? waterStench(water) * Math.min(1, depth / (STENCH.waist * fighter.body.heightM)) : 0;
    let wading = fighter.wading;
    if (held) {
      if (!wading) wading = fighter.wading = { gear, base: { foot: gear.foot, accel: gear.accel }, set: null, drag: held, act: 1 };
      else if (gear.foot !== wading.set.foot || gear.accel !== wading.set.accel) wading.base = { foot: gear.foot, accel: gear.accel };
      gear.foot = (wading.base.foot ?? 1) * held.foot;
      gear.accel = (wading.base.accel ?? 1) * held.accel;
      wading.set = { foot: gear.foot, accel: gear.accel };
      wading.drag = held;
      wading.act = held.act;
      // Thick (sludge, LEVEL_CONFIG.wade.mire): it is the battlefield's mud (physics/fieldworks.js): each step draws his legs out of it as deep as it
      // is over his feet, at the work his weight and his armour make of it (slogCost), and it takes his footing (`fighter.mired`, checkBalance's: a
      // shove or a press puts him down the sooner). Thin water only tires him a little as he moves.
      const mire = LEVEL_CONFIG.wade.mire;
      const thick = Math.max(0, Math.min(1, (waterViscosity(water) - mire.from) / (mire.full - mire.from)));
      if (thick > 0 && (!fighter.mired || fighter.mired.byWater)) fighter.mired = { sunk: 0, footing: 1 - (1 - mire.footing) * thick, byWater: true };
      if (dt > 0 && fighter.state !== 'out') {
        if (thick > 0) drawStamina(fighter, slogCost(fighter, depth * thick) * dt);
        else {
          const moving = Math.min(1, Math.hypot(fighter.rootVelocity?.[0] ?? 0, fighter.rootVelocity?.[1] ?? 0) / LEVEL_CONFIG.wade.tire.speed);
          fighter.stamina = Math.max(0, fighter.stamina - LEVEL_CONFIG.wade.tire.cost * (1 - held.foot) * moving * dt);
        }
      }
    } else if (wading) {
      if (fighter.mired?.byWater) fighter.mired = null;
      if (gear.foot === wading.set.foot && gear.accel === wading.set.accel) {
        gear.foot = wading.base.foot;
        gear.accel = wading.base.accel;
      }
      fighter.wading = null;
    }
  }
}

// ---- A man's own temper -----------------------------------------------------------------------------------------------

/**
 * A man whose inputs carry a `temperament` ({ work, move, burst, mobility }: ai.js cadenceOf, each round 1) fights with it and not with one drawn at random (the
 * fight AI draws one the first time it needs it, and again after a rest makes him new): the cesspool's Noname works long and in bursts. Set before the AI thinks.
 */
function giveTemper(world) {
  for (const fighter of world.fighters) {
    const own = fighter.body.inputs.temperament;
    if (own && !fighter.temperament) fighter.temperament = { work: 1, move: 1, burst: 1, mobility: 1, ...own };
  }
}

// ---- A helmet off a dead man's head ---------------------------------------------------------------------------------

/**
 * A man whose inputs say `helmetOffOnDeath` (the cesspool's Noname) loses his helmet as he dies: he is made bare-headed (his face shows) and the helmet lies by
 * his head, on the floor or on the sludge over it (`level.dropped`: { id, kind: 'helmet', owner (spawn id), head (the outfit's headgear), at, yaw }, drawn by
 * kitfilth.js). The screen is told ({ type: 'helmetOff', id }) and the history has it. Once only for each man.
 */
export function dropHelmets(world) {
  const level = levelOf(world);
  if (!level) return;
  for (const fighter of world.fighters) {
    const inputs = fighter.body.inputs;
    if (fighter.state !== 'out' || !inputs.helmetOffOnDeath || inputs.outfit?.bareHead) continue;
    const head = outfitOf(inputs).look.head;
    if (!head) continue;
    const x = fighter.x;
    const hx = x[P.head * 3];
    const hy = x[P.head * 3 + 1];
    const hz = x[P.head * 3 + 2];
    // Beside the head, on the side away from the hips: where it rolled.
    const ax = hx - x[P.pelvis * 3];
    const az = hz - x[P.pelvis * 3 + 2];
    const away = Math.hypot(ax, az) || 1;
    const at = [hx + (ax / away) * 0.3 - (az / away) * 0.3, hy, hz + (az / away) * 0.3 + (ax / away) * 0.3];
    const floor = world.arena.terrain ? floorAt(world.arena.terrain, at[0], at[2], hy + 0.5) : -Infinity;
    at[1] = Number.isFinite(floor) ? floor : hy - 0.1;
    // (In the cesspool it does not sink out of sight: it lies half in the sludge.)
    level.waters ??= stageWaters(world.stage.def);
    const water = waterAt(level.waters, at[0], at[1], at[2]);
    if (water) at[1] = Math.max(at[1], water.at[1] - 0.06);
    reclothe(world, fighter, { ...inputs, outfit: { ...inputs.outfit, bareHead: true } });
    level.rebuild.add(fighter.id);
    level.dropped ??= [];
    level.dropped.push({ id: `helmet:${fighter.spawn?.id ?? fighter.id}`, kind: 'helmet', owner: fighter.spawn?.id ?? null, head: { ...head }, at, yaw: Math.atan2(-az, ax) });
    world.events.push({ time: world.time, kind: 'helmetOff', fighter: fighter.id, effects: ['the helmet comes off'] });
    level.ui.push({ type: 'helmetOff', id: fighter.id });
  }
}

// ---- The boss -----------------------------------------------------------------------------------------------

/** The boss spawn's own settings over the config's. */
function phaseTwo(world, boss) {
  const def = levelOf(world).spawns[world.fighters[boss.id].spawn.id].def;
  return def.boss?.phase2 === false ? null : { ...LEVEL_CONFIG.boss.phase2, ...(def.boss?.phase2 ?? {}) };
}

/** At the share of his health gone that the config says, the helm comes off and he is quicker and keener. */
function watchBoss(world, boss) {
  const fighter = world.fighters[boss.id];
  if (boss.phase !== 1 || fighter.state === 'out' || fighter.dormant) return;
  const phase = phaseTwo(world, boss);
  if (!phase || hurtShare(fighter) < phase.at) return;
  boss.phase = 2;
  reclothe(world, fighter, { ...fighter.body.inputs, outfit: { ...fighter.body.inputs.outfit, bareHead: true }, accessories: [] });
  fighter.body.gear.foot = phase.foot;
  fighter.body.gear.accel = phase.accel;
  fighter.temperament = { work: 1, move: 1, burst: 1, mobility: 1, ...fighter.temperament };
  fighter.temperament.work *= phase.work;
  fighter.temperament.burst *= phase.burst;
  levelOf(world).rebuild.add(fighter.id);
  world.events.push({ time: world.time, kind: 'phase2', fighter: fighter.id, effects: ['the helm comes off'] });
  levelOf(world).ui.push({ type: 'phase2', id: fighter.id });
}

/** The minibosses' fall is noted when it happens (their bars hold a moment after it: bossStatus). */
function watchMinibosses(world) {
  const level = levelOf(world);
  for (const fighter of world.fighters) {
    if (!fighter.spawn || fighter.dormant) continue;
    const def = level.spawns[fighter.spawn.id]?.def;
    // A man with a `reveal` (the cesspool's Noname, out of sight until the player is in his hall): the line, once a run, the first time he comes at him.
    if (def?.reveal && !level.revealed?.has(fighter.spawn.id) && levelRoused(world, fighter)) {
      (level.revealed ??= new Set()).add(fighter.spawn.id);
      level.ui.push({ type: 'toast', text: def.reveal });
    }
    if (fighter.state !== 'out' || level.minibossDown?.[fighter.id] !== undefined) continue;
    if (def?.miniboss) (level.minibossDown ??= {})[fighter.id] = world.time;
  }
}

/** A boss room's seals (stage.js), shutting and opening: said once each time ({ type: 'toast' }, and { type: 'sealed' | 'unsealed', id }). */
function watchSeals(world) {
  const level = levelOf(world);
  for (const seal of world.stage.seals ?? []) {
    if (Boolean(level.sealsTold?.[seal.id]) === seal.sealed) continue;
    (level.sealsTold ??= {})[seal.id] = seal.sealed;
    level.ui.push({ type: seal.sealed ? 'sealed' : 'unsealed', id: seal.id });
    // (Opened again by a rest or a death, which put him outside: nothing to say. Opened by the boss's fall: the way on.)
    if (seal.sealed) level.ui.push({ type: 'toast', text: seal.text ?? SEAL.text });
    else if (seal.boss?.state === 'out') level.ui.push({ type: 'toast', text: seal.openText ?? SEAL.openText });
  }
}

/** How far the player is from a fighter (m, on the floor plan). */
function apartFromPlayer(world, fighter) {
  const me = world.fighters[0];
  return Math.hypot(fighter.x[P.pelvis * 3] - me.x[P.pelvis * 3], fighter.x[P.pelvis * 3 + 2] - me.x[P.pelvis * 3 + 2]);
}

/**
 * What the boss's bar says: { show, name, title, fraction, felled } (fraction: what is left of his health, the measure of
 * the health bars: 1 - hurtShare). Shown while he is awake, aware of the player and not far; when he is out it stays, empty and
 * struck through (felled), for as long as the cutscene plays (the ending's phase 'felled'), then goes. A miniboss (a spawn with `miniboss`:
 * Noname) has the same bar while he is awake, aware and within range (the nearest, were there two), and holds it empty for
 * LEVEL_CONFIG.boss.felledSeconds after he is out; the stage boss's own bar comes first if both would show.
 */
export function bossStatus(world) {
  const level = levelOf(world);
  let none = { show: false, name: '', title: '', fraction: 1 };
  if (!level) return none;
  if (level.boss) {
    const fighter = world.fighters[level.boss.id];
    const def = level.spawns[fighter.spawn.id].def;
    const near = apartFromPlayer(world, fighter) <= LEVEL_CONFIG.boss.barRange;
    const felled = fighter.state === 'out' && level.ending?.phase === 'felled';
    const status = { show: felled || (fighter.state !== 'out' && !fighter.dormant && near && levelAware(world, fighter)), name: fighter.body.inputs.name, title: def.boss?.title ?? '', fraction: felled ? 0 : 1 - hurtShare(fighter), felled };
    if (status.show) return status;
    none = status;
  }
  let best = null;
  for (const fighter of world.fighters) {
    const def = fighter.spawn && level.spawns[fighter.spawn.id]?.def;
    if (!def?.miniboss || (fighter.dormant && fighter.state !== 'out')) continue;
    const apart = apartFromPlayer(world, fighter);
    const down = level.minibossDown?.[fighter.id];
    const felled = fighter.state === 'out' && down !== undefined && world.time - down < LEVEL_CONFIG.boss.felledSeconds;
    const engaged = fighter.state !== 'out' && apart <= LEVEL_CONFIG.boss.barRange && levelRoused(world, fighter);
    if ((felled || engaged) && (!best || apart < best.apart)) {
      best = { apart, status: { show: true, name: fighter.body.inputs.name, title: def.miniboss.title ?? '', fraction: felled ? 0 : 1 - hurtShare(fighter), felled } };
    }
  }
  return best ? best.status : none;
}

/**
 * Whether a boss fight is on, for the music: from the moment a boss room's seal shuts on the player (the fight has begun, whether or not the
 * boss has seen him yet) until the boss is out or the encounter begins again; or while a boss's bar shows (a boss with no seal: the yard's dummy).
 */
export function bossFightOn(world) {
  if (!levelOf(world)) return false;
  if (sealedFight(world)) return true;
  const boss = bossStatus(world);
  return boss.show && !boss.felled;
}

// ---- What the screen is told ------------------------------------------------------------------------------------

/** The messages for the screen since last asked (and forget them). */
export function drainUi(world) {
  const level = levelOf(world);
  return level.ui.splice(0);
}

/** The fighters whose drawing is out of date since last asked (and forget them). */
export function drainRebuilds(world) {
  const level = levelOf(world);
  const ids = [...level.rebuild];
  level.rebuild.clear();
  return ids;
}

/**
 * Begin again from the last rest he reached (no YOU DIED): false if he has reached none (the caller begins the stage over).
 * A scene half-played is put back to its door being open.
 */
export function restartFromRest(world) {
  const level = levelOf(world);
  if (!level.rests) return false;
  // Past the reveal there is no going back.
  if (level.ending && ['reveal', 'epilogue', 'done'].includes(level.ending.phase)) return false;
  // A cutscene half-played: it is over, and the door is open; the horde or the cesspool: the back room as he first found it.
  endingRelease(world);
  endingRespawn(world);
  level.ui.length = 0;
  respawnPlayer(world);
  level.ui.length = 0;
  return true;
}

export { livingComrades, respawnPlayer, restAtPoint } from './checkpoints.js';
export { attemptCount, attemptLog, attemptStory, beginAttempt } from './attempts.js';
export { contextFor, interact, interactions, hostileNear } from './interact.js';
export { useItem } from './items.js';
export { dropDown, endingBusy, endingDone, endingFinal, endingHold, endingOf, endingRelease, endingWatched, guideOf, killBoss, killNoname, nonameOf } from './ending.js';
