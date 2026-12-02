import { test } from 'node:test';
import assert from 'node:assert/strict';
import { STYLES } from '../src/moves.js';
import { seededRandom } from '../src/physics.js';
import { battleOf, SCENARIOS } from '../src/scenarios.js';
import { battleBranches } from '../src/battlebranches.js';
import { unitOf, unitsOf } from '../src/muster.js';

const count = (men, test) => men.filter(test).length;

test('Pavia: the king and his gendarmes, the Swiss and the Black Band against the Landsknechts, the Spanish arquebusiers and a few horse', () => {
  const { red, blue } = battleOf('pavia').cast(seededRandom(3));
  const leaders = (men) => men.filter((man) => man.leads).map((man) => man.name);
  assert.deepEqual(leaders(red), ['Francis I']);
  assert.deepEqual(leaders(blue), ['Charles de Lannoy']);
  assert.ok(red.find((man) => man.leads).mounted, 'the king rides with his gendarmes');
  assert.equal(count(red, (man) => man.mounted), 6);
  assert.equal(count(red, (man) => man.style === 'pike'), 24);
  // The French that fought the fewer: Alençon's rearguard drew off without engaging.
  assert.ok(red.length < blue.length);
  assert.equal(count(blue, (man) => man.style === 'matchlock'), 14);
  assert.equal(count(blue, (man) => man.style === 'zweihander' && man.outfit.kind === 'landsknecht'), 4);
  assert.ok(count(blue, (man) => man.mounted) < count(red, (man) => man.mounted), 'the Imperial horse the fewer');
  // The Swiss and the Black Band told apart by the Black Band's black (each its own unit on the setup screen).
  const units = unitsOf(battleOf('pavia'), 'red');
  const ranks = new Set(red.filter((man) => man.style === 'pike').map((man) => unitOf(units, man).rank));
  assert.deepEqual([...ranks].sort(), ['blackBand', 'swiss']);
});

test('Otumba: a few Spaniards, five of them horse, and their Tlaxcalans against a Mexica army under its standard-bearing general', () => {
  const { red, blue } = battleOf('otumba').cast(seededRandom(3));
  assert.equal(red.find((man) => man.leads).name, 'Hernán Cortés');
  const general = blue.find((man) => man.leads);
  assert.equal(general.name, 'Matlatzincatzin');
  assert.equal(general.outfit.kind, 'mexicaElite');
  assert.equal(count(red, (man) => man.mounted), 5);
  assert.ok(red.some((man) => man.name === 'Juan de Salamanca'));
  assert.equal(count(red, (man) => man.outfit.kind === 'mexicaWarrior'), 11, 'the Tlaxcalans');
  // Outnumbered, the Mexica without horse or powder.
  assert.ok(blue.length > 1.5 * red.length);
  assert.ok(blue.every((man) => !man.mounted && !['matchlock', 'crossbow'].includes(man.style)));
  assert.ok(count(blue, (man) => STYLES[man.style]?.ranged) > 0, 'the Mexica bows');
  // No rule of its own: the general's fall is the morale's (ai.js generalFear), as in any battle.
  assert.equal(SCENARIOS.otumba.rules, undefined);
});

test('both are listed in Battle Mode under their wars', () => {
  const branchOf = (key) => battleBranches().find((branch) => branch.battles.includes(key))?.key;
  assert.equal(branchOf('pavia'), 'europe');
  assert.equal(branchOf('otumba'), 'americas');
});
