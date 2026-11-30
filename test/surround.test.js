import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AI, attackPlaces } from '../src/ai.js';
import { ringFight } from '../tools/surround.js';

const man = (reach) => ({ body: { reach: 0.7, lengths: { headRadius: 0.11 } }, weapon: { held: true, spec: { reach } } });

test('the places round a man grow with the reach he is struck from, never past five', () => {
  const sword = attackPlaces(man(0.5), man(0.5));
  const spear = attackPlaces(man(1.2), man(0.5));
  assert.ok(sword >= 1 && sword < spear, `sword ${sword}, spear ${spear}`);
  assert.equal(attackPlaces(man(20), man(0.5)), AI.attackRing.most);
  assert.equal(AI.attackRing.most, 5);
});

test('a man ringed by sixteen is struck at by five at the most at once; the rest wait out of reach', () => {
  const result = ringFight({ ring: 16, seconds: 10 });
  assert.ok(result.max <= 5, `at most ${result.max} at him at once`);
  assert.ok(result.mean >= 1, `${result.mean.toFixed(2)} at him on average: he is fought`);
  assert.ok(result.waitersInReach / Math.max(1, result.waiterSteps) < 0.05, `${result.waitersInReach}/${result.waiterSteps} waiting in reach`);
});
