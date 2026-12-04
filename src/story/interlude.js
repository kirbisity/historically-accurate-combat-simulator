// An interlude of the story played as someone else, on a stage of level mode (chapters/index.js INTERLUDES: "The Last Night", the
// civilian's escape from Pyongyang before chapter 3). It runs the interlude's cards round the stage:
//
//   opening   the title card and its lore (levelmode/story.js showOpening), over whatever was on the screen
//   choice    who is played (showChoice: the father or the daughter, each with what it costs)
//   entered   the stage built with the one chosen as the player (main.js, behind the loading screen: `hooks.enter`)
//   dark      the screen black (showDark), the other one's flight heard: placed along the stage's `decoy.path`, a scream at each point,
//             moving away through the streets and fainter, then silence; the dark lifts on the player in the yard
//   playing   the stage as level mode plays it: its rests are the hiding places, a death is the interlude's own card ("No one left
//             Pyongyang.") and the last hiding place again (levelmode/checkpoints.js)
//   ending    the far bank reached (the stage's goal: levelmode/level.js watchGoal): the lines, by who was played, then what became of the
//             paper and the closing card (showEnding); then `onDone` (the story goes on to its chapter, or the Story screen)
//
// Nothing here decides anything in the world: the decoy is a held man of the stage (spawn.hold) let out into the dark and put back, and
// his screams go through the sound log as any man's cry does (audio/log.js, audio/cries.js: heard within the cries' range, fainter and
// more in the open air's tail as he goes). main.js gives it its hooks: enter(key, inputs, onBuilt, loadInfo), world().

import { soundVoice } from '../audio/log.js';
import { normaliseInputs, P, PRESETS } from '../body.js';
import { placeOnFloor } from '../physics.js';
import { floorAt } from '../physics/terrain.js';
import { LEVEL_PRESETS, levelPreset } from '../levelmode/presets.js';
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

/** How strong the decoy's cry is (audio/log.js voice `strength`; a wound's at 1 is a scream for certain: audio/cries.js CRY_CHANCE.wound). */
const INTERLUDE_SCREAM = 1;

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
    // (The first scream after the line has been read: a beat of the decoy's own `every`.)
    run.decoy = { world, fighter, index: 0, nextAt: world.time + stage.decoy.every, endAt: Infinity, spec: stage.decoy };
  }

  /** Each frame (main.js drainLevel): the decoy's flight while the dark is up. */
  function frame(world) {
    const decoy = run?.decoy;
    if (!decoy || run.phase !== 'dark' || decoy.world !== world) return;
    const { spec, fighter } = decoy;
    if (decoy.index < spec.path.length && world.time >= decoy.nextAt) {
      const [x, z] = spec.path[decoy.index];
      const y = floorAt(world.arena.terrain, x, z, 2);
      const next = spec.path[Math.min(decoy.index + 1, spec.path.length - 1)];
      const yaw = Math.atan2(-(next[1] - z), next[0] - x);
      if (fighter) {
        if (fighter.spawn.held) releaseHeld(world, fighter, { at: [x, y, z], yaw, section: fighter.spawn.section });
        else placeOnFloor(fighter, x, z, y, yaw);
        soundVoice(world, fighter, 'wound', INTERLUDE_SCREAM);
      }
      decoy.index += 1;
      decoy.nextAt = world.time + spec.every;
      if (decoy.index >= spec.path.length) decoy.endAt = world.time + spec.silence;
    }
    if (world.time >= decoy.endAt) {
      // Gone: held out of the world again (never seen), and the dark lifts.
      if (fighter && !fighter.spawn.held) {
        fighter.spawn.held = spec.hold;
        fighter.dormant = true;
      }
      decoy.endAt = Infinity;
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
    state: () => (run ? { id: run.def.id, phase: run.phase, who: run.who, alone: run.alone, decoy: run.decoy ? { index: run.decoy.index, of: run.decoy.spec.path.length, at: run.decoy.fighter ? [run.decoy.fighter.x[P.pelvis * 3], run.decoy.fighter.x[P.pelvis * 3 + 2]] : null } : null } : null),
    /** The choice made by a hook (tests, shots): as its button. */
    pick: (who) => (run?.phase === 'choice' ? (document.querySelector(`.story-choice button[data-choice="${run.def.choice.choices.findIndex((each) => each.who === who)}"]`)?.click(), true) : false),
  };
}
