// An interlude of the story played as someone else, on a stage of level mode (chapters/index.js INTERLUDES: "The Last Night", the
// civilian's escape from Pyongyang before chapter 3). It runs the interlude's cards round the stage:
//
//   opening   the title card and its lore (levelmode/story.js showOpening), over whatever was on the screen
//   choice    who is played (showChoice: the father or the daughter, each with what it costs)
//   entered   the stage built with the one chosen as the player (main.js, behind the loading screen: `hooks.enter`)
//   dark      the screen black (showDark), the other one's flight heard: carried along the stage's `decoy.path` at its `speed`, screaming
//             (a scream in flight, a breath between), away through the streets and fainter, then silence; the dark lifts on the player
//   playing   the stage as level mode plays it: its rests are the hiding places, a death is the interlude's own card ("No one left
//             Pyongyang.") and the last hiding place again (levelmode/checkpoints.js)
//   ending    the far bank reached (the stage's goal: levelmode/level.js watchGoal): the lines, by who was played, then what became of the
//             paper and the closing card (showEnding); then `onDone` (the story goes on to its chapter, or the Story screen)
//
// Nothing here decides anything in the world: the decoy is a held man of the stage (spawn.hold) let out into the dark, carried along his
// way (unseen: placed, not walked) and put back, and his screams are a scream in flight (levelmode/awareness.js startScream: held at his
// head by the sound engine, heard across the town, fainter and more of it the open air's echo as he goes), each a noise the rounds near
// it go to look for, as any man's scream is (awareness.js screamNoises: so the patrol is drawn off). main.js gives it its hooks:
// enter(key, inputs, onBuilt, loadInfo), world().

import { normaliseInputs, P, PRESETS } from '../body.js';
import { placeOnFloor } from '../physics.js';
import { floorAt } from '../physics/terrain.js';
import { LEVEL_PRESETS, levelPreset } from '../levelmode/presets.js';
import { startScream } from '../levelmode/awareness.js';
import { heldMen, releaseHeld } from '../levelmode/stage.js';
import { STAGES } from '../levelmode/stages.js';
import { NIGHT_CAST, nightOther } from '../levelmode/stages/pyongyang-night.js';
import { showChoice, showDark, showEnding, showOpening } from '../levelmode/story.js';
import { storyPick } from './language.js';

/** A preset key as a player's inputs: the level cast's (normalised) or the game's. */
function interludeInputs(key) {
  return LEVEL_PRESETS[key] ? levelPreset(key) : normaliseInputs(structuredClone(PRESETS[key]));
}

/** The decoy's spawn id by who he or she is (levelmode/stages/pyongyang-night.js: decoyFather, decoyDaughter). */
const INTERLUDE_DECOY_ID = { father: 'decoyFather', daughter: 'decoyDaughter' };

/** The point `along` m down a path of [x, z] points, and the way it goes there (yaw); past its end, its end. */
function interludeAlong(path, along) {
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

export function createInterlude(hooks) {
  // The one in hand: { def, who, alone, onDone, phase, dark, decoy: { fighter, index, nextAt, endAt } }.
  let run = null;
  const say = (text) => storyPick(text);

  /** Begin `def` (an INTERLUDES entry): its cards, the choice, the stage. `alone`: played from the Story screen (onDone goes back there). */
  function begin(def, { alone = false, onDone = null } = {}) {
    run = { def, who: null, alone, onDone, phase: 'opening', dark: null, decoy: null };
    const mine = run;
    showOpening(() => {
      if (run !== mine) return;
      choose();
    }, { chapter: say(def.kicker), title: say(def.title), lore: def.lore.map(say), prompt: say(def.begin) });
    return run;
  }

  /** The choice card; a pick enters the stage. */
  function choose() {
    const mine = run;
    run.phase = 'choice';
    const { choice } = run.def;
    showChoice({ chapter: say(run.def.kicker), title: say(run.def.title), text: choice.text.map(say), choices: choice.choices.map((each) => ({ label: say(each.label), note: say(each.note) })) }, (index) => {
      if (run !== mine) return;
      picked(choice.choices[index].who);
    });
  }

  /** Who is played: the stage built with them, and the dark begun on it before the loading screen lifts. */
  function picked(who) {
    const mine = run;
    run.who = who;
    run.phase = 'entered';
    hooks.enter(run.def.stage, interludeInputs(NIGHT_CAST[who]), () => {
      if (run !== mine) return;
      startDark(hooks.world());
    }, { kicker: say(run.def.kicker), title: say(run.def.title) });
  }

  /** The screen black, the line said, and the other one let out into the streets to be heard going. */
  function startDark(world) {
    const stage = STAGES[run.def.stage];
    run.phase = 'dark';
    run.dark = showDark({ lines: (run.def.decoy[run.who] ?? []).map(say) }, () => {
      if (run) run.phase = 'playing';
    });
    const id = INTERLUDE_DECOY_ID[nightOther(run.who)];
    const fighter = heldMen(world, stage.decoy.hold).find((man) => man.spawn.id === id) ?? null;
    // (He goes after the line has been read: a breath of the decoy's own.)
    run.decoy = { world, fighter, along: 0, last: null, startAt: world.time + stage.decoy.breath * 2, nextAt: -Infinity, endAt: Infinity, spec: stage.decoy };
  }

  /** Each frame (main.js drainLevel): the decoy's flight while the dark is up. */
  function frame(world) {
    const decoy = run?.decoy;
    if (!decoy || run.phase !== 'dark' || decoy.world !== world || world.time < decoy.startAt) return;
    const { spec, fighter } = decoy;
    const dt = decoy.last === null ? 0 : Math.max(0, world.time - decoy.last);
    decoy.last = world.time;
    if (decoy.endAt === Infinity && fighter) {
      decoy.along += spec.speed * dt;
      const { at, yaw, done } = interludeAlong(spec.path, decoy.along);
      const y = floorAt(world.arena.terrain, at[0], at[1], 3);
      if (fighter.spawn.held) releaseHeld(world, fighter, { at: [at[0], y, at[1]], yaw, section: fighter.spawn.section });
      else placeOnFloor(fighter, at[0], at[1], y, yaw);
      // A scream in flight, a breath between: his take played whole, then the next.
      if (fighter.screaming && world.time >= fighter.screaming.until) {
        fighter.screaming = null;
        decoy.nextAt = world.time + spec.breath;
      }
      if (!fighter.screaming && !done && world.time >= decoy.nextAt) startScream(world, fighter);
      if (done && !fighter.screaming) decoy.endAt = world.time + spec.silence;
    } else if (decoy.endAt === Infinity) decoy.endAt = world.time + spec.silence;
    if (world.time >= decoy.endAt) {
      // Gone: held out of the world again (never seen), and the dark lifts.
      if (fighter && !fighter.spawn.held) {
        fighter.screaming = null;
        fighter.spawn.held = spec.hold;
        fighter.dormant = true;
      }
      decoy.endAt = -Infinity;
      run.dark?.lift();
    }
  }

  /** Whether `world` is the interlude's stage in play. */
  const isOurs = (world) => Boolean(run && world?.stage?.def?.id === run.def.stage);

  /** The death card's words for this world, if it is the interlude's (else null: the stage's own YOU DIED). */
  const deathText = (world) => (isOurs(world) ? say(run.def.death) : null);

  /** The far bank reached: the ending's lines, then onDone. True if it was the interlude's. */
  function goal(world) {
    if (!isOurs(world) || run.phase === 'ending') return false;
    run.phase = 'ending';
    const def = run.def;
    const lines = [...def.endings[run.who], ...def.paper, ...def.closing, def.end].map(say);
    const done = run.onDone;
    const finished = run;
    showEnding({ lines, over: false, prompt: say(def.tap) }, () => {
      if (run === finished) run = null;
      done?.();
    });
    return true;
  }

  /** Leave it (the game went elsewhere): nothing more is shown for it. */
  const stop = () => { run?.dark?.close(); run = null; };

  return {
    begin, frame, deathText, goal, stop,
    /** What the interlude is doing (test hooks). */
    state: () => (run ? { id: run.def.id, phase: run.phase, who: run.who, alone: run.alone, decoy: run.decoy ? { along: Math.round(run.decoy.along), screaming: Boolean(run.decoy.fighter?.screaming), at: run.decoy.fighter ? [run.decoy.fighter.x[P.pelvis * 3], run.decoy.fighter.x[P.pelvis * 3 + 2]] : null } : null } : null),
    /** The choice made by a hook (tests, shots): as its button. */
    pick: (who) => (run?.phase === 'choice' ? (document.querySelector(`.story-choice button[data-choice="${run.def.choice.choices.findIndex((each) => each.who === who)}"]`)?.click(), true) : false),
  };
}
