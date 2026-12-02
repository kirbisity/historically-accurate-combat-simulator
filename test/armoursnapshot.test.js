// Every kit worn whole keeps exactly the armour it had before the arm slot (outfits.js armChoices) was added: protection at
// each struck part along it, weight, gaps and cover (test/data/armour-snapshot.json, written by tools/armour-snapshot.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { armourSnapshot } from '../tools/armour-snapshot.js';

test('every whole kit keeps its armour figures, weight and gaps exactly', () => {
  const before = JSON.parse(readFileSync(new URL('./data/armour-snapshot.json', import.meta.url), 'utf8'));
  const now = armourSnapshot();
  for (const key of Object.keys(before)) assert.deepEqual(now[key], before[key], key);
});
