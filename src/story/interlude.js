// An interlude of the story played as someone else, on a stage of level mode (chapters/index.js INTERLUDES: "The Last Night", the
// civilian's escape from Pyongyang before chapter 3). It runs the interlude's cards round the stage:
//
//   opening   the title card and its lore (levelmode/story.js showOpening), over whatever was on the screen
//   choice    who is played (showChoice: the father or the daughter, each with what it costs)
//   entered   the stage built with the one chosen as the player (main.js, behind the loading screen: `hooks.enter`)
//   dark      the screen black (showDark), the other one's flight heard: carried along the stage's `decoy.path` at its `speed`, screaming
//             (a scream in flight, a breath between), away through the streets and fainter, then silence (levelmode/level.js startFlight:
//             run in the world's own step, so the same night plays the same at any frame rate); the dark lifts on the player a short way
//             into it (the stage's `decoy.lift`: interludeLiftAt), the screams still going away down the street
//   playing   the stage as level mode plays it: its rests are the hiding places, a death is the interlude's own card ("No one left
//             Pyongyang.") and the last hiding place again (levelmode/checkpoints.js)
//   ending    the far bank reached (the stage's goal: levelmode/level.js watchGoal): the lines, by who was played, then what became of the
//             paper and the closing card (showEnding); then `onDone` (the story goes on to its chapter, or the Story screen)
//
// Nothing here decides anything in the world: the decoy is a held man of the stage (spawn.hold) let out into the dark, carried along his
// way (unseen: placed, not walked) and put back, and his screams are a scream in flight (levelmode/awareness.js startScream: held at his
// head by the sound engine, heard across the town, fainter and more of it the open air's echo as he goes), each a noise the rounds near
// it go to look for, as any man's scream is (awareness.js screamNoises: so the patrol is drawn off); all of it the level's step
// (level.js startFlight), this only starts it and lifts the dark when it is over. Who is played, and who runs out, are the interlude's
// data (`cast`: each one's preset and the held man of the stage who runs when they are played). main.js gives it its hooks:
// enter(key, inputs, onBuilt, loadInfo), world(); and calls stop() when the game leaves the stage (the menu, the Story screen, another
// stage), which tells the story it was left (`onLeft`: it goes on to its chapter, never locked behind it).

import { normaliseInputs, P, PRESETS } from '../body.js';
import { LEVEL_PRESETS, levelPreset } from '../levelmode/presets.js';
import { startFlight } from '../levelmode/level.js';
import { heldMen } from '../levelmode/stage.js';
import { STAGES } from '../levelmode/stages.js';
import { showChoice, showDark, showEnding, showOpening } from '../levelmode/story.js';
import { storyPick } from './language.js';

/** A preset key as a player's inputs: the level cast's (normalised) or the game's. */
function interludeInputs(key) {
  return LEVEL_PRESETS[key] ? levelPreset(key) : normaliseInputs(structuredClone(PRESETS[key]));
}

/**
 * The held man of an interlude's stage who runs out into the dark when `who` is played (its `cast[who].decoy`: a spawn id of the stage's
 * `decoy.hold`), or null.
 */
export function interludeDecoy(world, def, who) {
  const stage = STAGES[def.stage];
  const id = def.cast?.[who]?.decoy;
  return (stage?.decoy && id && heldMen(world, stage.decoy.hold).find((man) => man.spawn.id === id)) || null;
}

/** The decoy's flight begun (level.js startFlight), a breath of its own after the dark comes down: null if the interlude has none. */
export function interludeFlight(world, def, who) {
  const stage = STAGES[def.stage];
  const fighter = interludeDecoy(world, def, who);
  return fighter ? startFlight(world, fighter, stage.decoy, world.time + stage.decoy.breath * 2) : null;
}

/**
 * The world time the dark lifts: `decoy.lift` s into the flight (the screams go on as the player takes over; without a `lift`, at the
 * flight's end), or, with no one to run, the decoy's silence's length from now.
 */
export function interludeLiftAt(world, def, flight) {
  const decoy = STAGES[def.stage].decoy;
  return flight ? flight.startAt + (decoy.lift ?? Infinity) : world.time + (decoy?.silence ?? 0);
}

export function createInterlude(hooks) {
  // The one in hand: { def, who, alone, onDone, onLeft, phase, dark, world, flight, liftAt }.
  let run = null;
  const say = (text) => storyPick(text);

  /**
   * Begin `def` (an INTERLUDES entry): its cards, the choice, the stage. `alone`: played from the Story screen (onDone goes back there).
   * `onLeft`: the game left its stage before its end (stop).
   */
  function begin(def, { alone = false, onDone = null, onLeft = null } = {}) {
    run = { def, who: null, alone, onDone, onLeft, phase: 'opening', dark: null, world: null, flight: null, liftAt: null };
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
    hooks.enter(run.def.stage, interludeInputs(run.def.cast[who].preset), () => {
      if (run !== mine) return;
      startDark(hooks.world());
    }, { kicker: say(run.def.kicker), title: say(run.def.title) });
  }

  /** The screen black, the line said, and the other one let out into the streets to be heard going (in the world's step: startFlight). */
  function startDark(world) {
    run.phase = 'dark';
    run.world = world;
    run.dark = showDark({ lines: (run.def.decoy[run.who] ?? []).map(say) }, () => {
      if (run) run.phase = 'playing';
    });
    run.flight = interludeFlight(world, run.def, run.who);
    run.liftAt = interludeLiftAt(world, run.def, run.flight);
  }

  /** Each frame (main.js drainLevel): the dark lifted at its time (interludeLiftAt), or once the flight is over (the flight is the world's step). */
  function frame(world) {
    if (!run || run.phase !== 'dark' || run.world !== world || run.liftAt === -Infinity) return;
    const over = world.time >= run.liftAt || (run.flight !== null && run.flight.done !== null);
    if (!over) return;
    run.liftAt = -Infinity;
    run.dark?.lift();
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

  /**
   * The game leaves the stage (main.js: out of level mode, or into another stage; `next` the stage entered, if one): once on its stage,
   * nothing more is shown for it and the story is told it was left (`onLeft`: it goes on). Its own way onto its stage, or a retry of it,
   * leaves it be. True if it stopped.
   */
  function stop(next = null) {
    if (!run || !run.world || next === run.def.stage) return false;
    const left = run;
    run.dark?.close();
    run = null;
    left.onLeft?.();
    return true;
  }

  return {
    begin, frame, deathText, goal, stop,
    /** What the interlude is doing (test hooks). */
    state: () => {
      if (!run) return null;
      const decoy = run.flight && run.world ? run.world.fighters[run.flight.id] : null;
      return { id: run.def.id, phase: run.phase, who: run.who, alone: run.alone, decoy: run.flight ? { along: Math.round(run.flight.along), screaming: Boolean(decoy?.screaming), at: decoy ? [decoy.x[P.pelvis * 3], decoy.x[P.pelvis * 3 + 2]] : null, done: run.flight.done } : null };
    },
    /** The choice made by a hook (tests, shots): as its button. */
    pick: (who) => (run?.phase === 'choice' ? (document.querySelector(`.story-choice button[data-choice="${run.def.choice.choices.findIndex((each) => each.who === who)}"]`)?.click(), true) : false),
  };
}
