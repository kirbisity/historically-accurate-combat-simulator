// The yard tutorial rebuilt (spec goal 17): the run's order, each new step's done rule fed as the yard feeds it, words in both
// languages, and the start again from the knight.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createTutorialRun, TUTORIAL, TUTORIAL_STEPS, TUTORIAL_STEPS_ZH } from '../src/tutorial.js';

const keys = TUTORIAL_STEPS.map((step) => step.key);
const at = (key) => {
  const run = createTutorialRun();
  run.restartAt(key);
  return run;
};
const tick = 1 / 60;

test('the run order: the basics, evade, jump and run, the bow, the brawl, the armour, the knight last', () => {
  assert.deepEqual(keys, ['look', 'move', 'lock', 'strike', 'combo', 'shove', 'guard', 'evade', 'pickUp', 'unlock', 'jumpRun', 'bow', 'shoot', 'sidearm', 'brawl', 'armour', 'deflect', 'bigDeflect', 'execute']);
  assert.ok(!keys.includes('crawl'), 'the crawl is gone');
  assert.equal(TUTORIAL.restartFrom, 'deflect', 'a death starts again at the knight');
});

test('every step has its words for a finger and for a mouse, in English and in Chinese', () => {
  for (const step of TUTORIAL_STEPS) {
    assert.ok(step.title && step.touch && step.mouse, `${step.key} in English`);
    const zh = TUTORIAL_STEPS_ZH[step.key];
    assert.ok(zh?.title && zh.touch && zh.mouse, `${step.key} in Chinese`);
  }
});

test('the yard stages what the new steps need as each begins', () => {
  const stage = Object.fromEntries(TUTORIAL_STEPS.filter((step) => step.stage).map((step) => [step.key, step.stage]));
  assert.equal(stage.evade, 'swing', 'Edric swings, to be evaded');
  assert.equal(stage.bow, 'bow', 'the bow laid out');
  assert.equal(stage.brawl, 'brawl');
  assert.equal(stage.armour, 'armour', 'the harness on its stand');
  assert.equal(stage.deflect, 'knight', 'the knight comes on');
  assert.equal(stage.bigDeflect, undefined, 'the knight is not staged again');
});

test('evade: a step out and a forward roll, both', () => {
  const run = at('evade');
  run.observe({ evaded: 1, locked: true, armed: true }, tick);
  assert.equal(run.done, false, 'a step out, no roll yet');
  run.observe({ rolled: 1, locked: true, armed: true }, tick);
  assert.equal(run.done, true);
});

test('jump and run: a few metres at the run and a jump landed', () => {
  const run = at('jumpRun');
  run.observe({ landed: 1 }, tick);
  assert.equal(run.done, false, 'a jump, no run');
  run.observe({ ran: TUTORIAL.runFor / 2 }, tick);
  assert.equal(run.done, false);
  run.observe({ ran: TUTORIAL.runFor / 2 }, tick);
  assert.equal(run.done, true);
});

test('the bow: taken up; shot (one in him, or three loosed); the sidearm drawn', () => {
  const bow = at('bow');
  bow.observe({ bow: false, armed: true }, tick);
  assert.equal(bow.done, false, 'the sword is not the bow');
  bow.observe({ bow: true, armed: true }, tick);
  assert.equal(bow.done, true);
  assert.equal(bow.next().key, 'shoot');
  bow.observe({ bow: true, loosed: 2 }, tick);
  assert.equal(bow.done, false, 'two loosed, none in him');
  bow.observe({ bow: true, loosed: 1 }, tick);
  assert.equal(bow.done, true, 'three loosed');
  const hit = at('shoot');
  hit.observe({ bow: true, loosed: 1, arrowHits: 1 }, tick);
  assert.equal(hit.done, true, 'one into him');
  assert.equal(hit.next().key, 'sidearm');
  hit.observe({ sidearm: false, bow: true }, tick);
  assert.equal(hit.done, false);
  hit.observe({ sidearm: true, armed: true }, tick);
  assert.equal(hit.done, true, 'the bow slung, the sidearm out');
});

test('brawl: the weapon let fall, then two blows bare-handed (blows with it in hand do not count)', () => {
  const run = at('brawl');
  run.observe({ unarmed: false, armed: true, hits: 3 }, tick);
  assert.equal(run.done, false, 'cuts with the short sword');
  run.observe({ unarmed: true, hits: 1 }, tick);
  assert.equal(run.done, false);
  run.observe({ unarmed: true, hits: 1 }, tick);
  assert.equal(run.done, true);
});

test('armour: done when the harness is on him', () => {
  const run = at('armour');
  run.observe({ armoured: false, unarmed: true }, tick);
  assert.equal(run.done, false);
  run.observe({ armoured: true, armed: true }, tick);
  assert.equal(run.done, true);
});

test('the knight: one deflect; then the big deflect (a plain one is not it); then his death by the execution ends the yard', () => {
  const run = at('deflect');
  run.observe({ deflected: 0, armoured: true }, tick);
  assert.equal(run.done, false);
  run.observe({ deflected: 1, armoured: true }, tick);
  assert.equal(run.done, true, 'the small deflect is one step: done after one');
  assert.equal(run.next().key, 'bigDeflect');
  run.observe({ deflected: 1, bigDeflected: 0 }, tick);
  assert.equal(run.done, false, 'a plain deflect is not the big one');
  run.observe({ deflected: 1, bigDeflected: 1 }, tick);
  assert.equal(run.done, true);
  assert.equal(run.next().key, 'execute');
  run.observe({ executed: true, foeOut: false }, tick);
  assert.equal(run.done, false, 'he lived through it: the step stays');
  run.observe({ executed: false, foeOut: true }, tick);
  assert.equal(run.done, false, 'dead some other way is not the execution');
  run.observe({ executed: true, foeOut: true }, tick);
  assert.equal(run.done, true);
  assert.equal(run.next(), null);
  assert.equal(run.finished, true, 'the tutorial complete');
});

test('a death in the knight\'s steps starts the run again at his first, from nothing', () => {
  const run = at('execute');
  run.observe({ executed: true }, tick);
  assert.equal(run.restartAt(TUTORIAL.restartFrom).key, 'deflect');
  assert.equal(run.index, keys.indexOf('deflect'));
  assert.equal(run.progress.deflected, 0);
  assert.equal(run.done, false);
  assert.equal(run.restartAt('nowhere'), null, 'no such step: nothing');
});
