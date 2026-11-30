// The unit editor on the Deadliest Warrior screen (spec goal 14): one fighter edited, his cost, his code copied and pasted.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { manCost } from '../src/armycost.js';
import { customUnitsOf } from '../src/custombattle.js';
import { WARRIORS } from '../src/roster.js';
import { fighterCode, fighterFromCode, setupCode } from '../src/savedsetups.js';
import { armourChoices, boutFighter, draftCode, editFighter, fedOf, kitArmourOf, soundInputs } from '../src/unitedit.js';

const knight = WARRIORS.find((warrior) => warrior.faction === 'england');

test('an edited fighter: fed, armour and sex change him, and his cost moves with them', () => {
  const base = knight.inputs;
  const kits = armourChoices('knights', base);
  const cheapest = kits[0];
  const starved = editFighter(base, { fed: 0, armour: { kind: cheapest.kind, key: cheapest.key }, women: 1 });
  assert.equal(starved.sex, 'female');
  assert.deepEqual(kitArmourOf(starved), { kind: cheapest.kind, key: cheapest.key });
  assert.ok(fedOf(starved) < 0.02);
  assert.ok(manCost(starved).total < manCost(base).total, `${manCost(starved).total} < ${manCost(base).total}`);
  assert.ok(manCost(editFighter(base, { fed: 1 })).food > manCost(editFighter(base, { fed: 0 })).food);
  // (The roster's man is not changed.)
  assert.notEqual(base.sex, 'female');
});

test('the edited fighter reaches the bout as edited: his kit is not re-dressed, his calories and sex kept', () => {
  const kits = armourChoices('knights', knight.inputs);
  const pick = kits[Math.floor(kits.length / 2)];
  const edited = editFighter(knight.inputs, { fed: 0.2, armour: { kind: pick.kind, key: pick.key }, women: 1 });
  for (let roll = 0; roll < 8; roll += 1) {
    const fighter = boutFighter(edited, { ownKit: true, random: () => roll / 8 });
    assert.equal(fighter.calories, edited.calories);
    assert.equal(fighter.sex, 'female');
    assert.deepEqual(fighter.outfit, edited.outfit);
    assert.equal(fighter.mounted, false);
  }
});

test('copy then paste gives back the same fighter, his name and whether he rides', () => {
  const edited = editFighter(knight.inputs, { fed: 0.8, women: 1 });
  const code = fighterCode({ inputs: edited, title: knight.title, faction: 'knights', mounted: true });
  const back = fighterFromCode(code);
  assert.deepEqual(back.inputs, edited);
  assert.equal(back.title, knight.title);
  assert.equal(back.faction, 'england', 'an old key is the faction it stands for now');
  assert.equal(back.mounted, true);
  // (A pasted code with spaces or a line break in it still reads.)
  assert.deepEqual(fighterFromCode(` ${code.slice(0, 9)}\n${code.slice(9)} `).inputs, edited);
});

test('Copy gives the fighter as the editor shows him, Apply or not: the draft, not the card as it was', () => {
  const draft = { fed: 0.1, women: 1 };
  const shown = editFighter(knight.inputs, draft);
  const back = fighterFromCode(draftCode(knight.inputs, draft, { title: knight.title, faction: 'knights', mounted: false }));
  assert.deepEqual(back.inputs, shown, 'the man as set in the editor');
  assert.notDeepEqual(back.inputs, editFighter(knight.inputs, {}), 'not the unedited card');
  assert.equal(back.title, knight.title);
  // Nothing moved: the card's own man.
  assert.deepEqual(fighterFromCode(draftCode(knight.inputs, {}, { title: knight.title })).inputs, editFighter(knight.inputs, {}));
});

test('a bad code is refused without a throw', () => {
  const code = fighterCode({ inputs: knight.inputs, title: knight.title, faction: 'knights' });
  for (const bad of ['', 'hello', 'HS1.', code.slice(0, code.length - 6), `${code}!`, null, undefined, 42]) assert.equal(fighterFromCode(bad), null, String(bad));
  // A setup of nobody, or of a man who is not a fighter (no style the game knows), is no fighter.
  assert.equal(fighterFromCode(setupCode({ faction: 'knights', men: [], edits: {} })), null);
  assert.equal(fighterFromCode(setupCode({ faction: 'knights', men: [{ unit: 'x', inputs: { style: 'no-such' }, at: [0, 0] }], edits: {} })), null);
});

test('a whole side\'s code pasted gives its general (else its first man)', () => {
  const units = customUnitsOf('knights');
  const rank = units.find((unit) => unit.army);
  const named = units.find((unit) => unit.warrior);
  const side = { faction: 'knights', edits: {}, men: [{ unit: rank.id, inputs: rank.make(0), at: [0, 0] }, { unit: named.id, inputs: named.make(0), at: [1, 0], leads: true }] };
  assert.deepEqual(fighterFromCode(setupCode(side)).inputs, named.make(0));
  side.men[1].leads = false;
  assert.deepEqual(fighterFromCode(setupCode(side)).inputs, rank.make(0));
});

test('a pasted fighter with forged numbers is refused, and a good one comes back normalised', () => {
  const good = soundInputs(knight.inputs);
  assert.equal(good.style, knight.inputs.style);
  assert.ok(Number.isFinite(manCost(good).total));
  for (const bad of [{ heightCm: 'tall' }, { heightCm: NaN }, { calories: Infinity }, { skill: {} }, { age: '27; drop' }]) {
    assert.equal(soundInputs({ ...knight.inputs, ...bad }), null, JSON.stringify(bad));
  }
  assert.equal(soundInputs(null), null);
  assert.equal(soundInputs('x'), null);
});
