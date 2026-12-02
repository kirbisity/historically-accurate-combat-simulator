// Armour sense (ai.js AI.armourSense, harmThrough, senseArmour): a trained man picks his blows by what gets through the kit
// of the man in front of him, an untrained one swings as drilled.
// - an untrained man's weights are his style's whatever the other wears.
// - what gets through is the physics' (edge proof and puncture thresholds; a stopped edge or point lands as a blow), and the
//   drill is rescaled by it, not abandoned (a trained samurai fought worse than an untrained one, 2026-12-01).

import test from 'node:test';
import assert from 'node:assert/strict';
import { PRESETS } from '../src/body.js';
import { armourSense, harmThrough, senseArmour } from '../src/ai.js';
import { MOVES, STYLES } from '../src/moves.js';
import { createWorld } from '../src/physics.js';
import { WARRIORS } from '../src/roster.js';

const bare = (skill = 0.75) => ({ ...structuredClone(PRESETS.knight), outfit: { kind: 'casual', design: 0 }, accessories: [], skill });
const knight = (skill = 0.75) => ({ ...structuredClone(PRESETS.knight), skill });

/** A knight-swordsman at `skill` and the man he faces. */
function pair(skill, him) {
  const world = createWorld([{ inputs: knight(skill), corner: 'red' }, { inputs: him, corner: 'blue' }], { seed: 1 });
  return world.fighters;
}

/** The share of his style's attack weight on thrusts, after his armour sense, against `him`. */
function thrustShare(skill, him) {
  const [me, other] = pair(skill, him);
  const choices = { ...STYLES.longsword.attacks };
  senseArmour(me, other, choices);
  const total = Object.values(choices).reduce((sum, weight) => sum + weight, 0);
  return Object.entries(choices).reduce((sum, [name, weight]) => sum + (MOVES[name].mode === 'thrust' ? weight : 0), 0) / total;
}

test('an untrained man does not read the other\'s kit: his weights are his style\'s', () => {
  const [me] = pair(0.1, knight());
  assert.equal(armourSense(me), 0);
  assert.ok(Math.abs(thrustShare(0.1, knight()) - thrustShare(0.1, bare())) < 1e-9);
});

/** A samurai (tosei, katana) at `skill` against another in the same kit. */
function samurai(skill) {
  const tosei = WARRIORS.find((warrior) => warrior.key === 'tosei').inputs;
  const world = createWorld([{ inputs: { ...structuredClone(tosei), skill }, corner: 'red' }, { inputs: structuredClone(tosei), corner: 'blue' }], { seed: 1 });
  return world.fighters;
}

test('what gets through is reckoned as the physics meets it: a cut on lamellar lands as a blow, a hand thrust stops on mail', () => {
  const [me, him] = samurai(0.7);
  const katana = me.weapon.spec.harm;
  const cut = harmThrough(me, him, MOVES.kesagiri, 'body');
  // (The edge stopped on the lamellar is a blow on it, BLADES.stopped: more than the swing's own blunt share would give.)
  assert.ok(cut > (katana.swing.blunt * 0.3) / (katana.swing.blunt + katana.swing.cut) + 0.03, `a cut on lamellar: ${cut}`);
  // (A hand thrust, tens of joules, comes nowhere near the puncture of the haidate's mail: it lands as its shove, not its point.)
  const thigh = harmThrough(me, him, MOVES.tsuki, 'legs');
  assert.ok(thigh < 0.4, `a thrust at the thigh: ${thigh}`);
});

test('a man who reads armour keeps fighting with what works on it: a samurai cuts at a samurai as drilled, the thrust a little more often at most', () => {
  const [me, him] = samurai(0.9);
  assert.equal(armourSense(me), 1);
  const choices = { ...STYLES.katana.attacks };
  senseArmour(me, him, choices);
  const total = Object.values(choices).reduce((sum, weight) => sum + weight, 0);
  const thrust = choices.tsuki / total;
  assert.ok(thrust < 0.2, `thrust share ${thrust} (drilled ${STYLES.katana.attacks.tsuki})`);
});

test('against plate the long sword drops the blows that glance off: the cuts made less, the point kept as drilled, none raised past it', () => {
  const [me, him] = pair(0.75, knight());
  const choices = { ...STYLES.longsword.attacks };
  senseArmour(me, him, choices);
  for (const [name, weight] of Object.entries(choices)) assert.ok(weight <= STYLES.longsword.attacks[name] + 1e-9, `${name} raised`);
  assert.equal(choices.lunge, STYLES.longsword.attacks.lunge);
  assert.ok(choices.unterhau < 0.8 * STYLES.longsword.attacks.unterhau, 'the rising cut at the breastplate made less');
  assert.ok(thrustShare(0.75, knight()) > thrustShare(0.75, bare()));
});
