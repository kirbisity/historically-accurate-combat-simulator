import { test } from 'node:test';
import assert from 'node:assert/strict';
import { boxFill, inZone, MUSTER, zoneOf } from '../src/muster.js';

// A plain level: a 90 x 60 m floor, red's ground x from -44.4 to -3, z from -29.4 to 29.4.
const LEVEL = { arena: { halfX: 45, halfZ: 30 }, caps: { side: 500, total: 500 } };
const FOOT = { id: 'foot', mounted: false };
const HORSE = { id: 'horse', mounted: true };

test('a 4 m wide, 3 m deep box at 1 m files by 1.2 m ranks holds 12 men, each inside the box', () => {
  assert.equal(MUSTER.box.spacing, 1);
  assert.equal(MUSTER.box.rowSpacing, 1.2);
  const spots = boxFill(LEVEL, 'red', [-10, -2], [-7, 2], FOOT);
  assert.equal(spots.length, 12);
  for (const [x, z] of spots) {
    assert.ok(x >= -10 && x <= -7 && z >= -2 && z <= 2, `${x}, ${z} inside the box`);
  }
  // The front rank (nearest the enemy, red's highest x) comes first.
  assert.ok(spots[0][0] > spots[11][0]);
});

test('the box is the same whichever corner the drag starts from', () => {
  assert.deepEqual(boxFill(LEVEL, 'red', [-7, 2], [-10, -2], FOOT), boxFill(LEVEL, 'red', [-10, -2], [-7, 2], FOOT));
});

test('a box over the edge of the side\'s ground is cut to it; a box wholly off it holds nobody', () => {
  const zone = zoneOf(LEVEL, 'red');
  const spots = boxFill(LEVEL, 'red', [-6, -2], [2, 2], FOOT);
  assert.ok(spots.length > 0);
  for (const spot of spots) assert.ok(inZone(LEVEL, 'red', spot), `${spot} in red's ground`);
  // Only the part from -6 to the zone's front at -3 is filled: 3 m deep, 4 m wide.
  assert.equal(zone.x[1], -3);
  assert.equal(spots.length, 12);
  assert.deepEqual(boxFill(LEVEL, 'red', [5, -2], [9, 2], FOOT), []);
});

test('the side\'s cap and the total cap cut a box short', () => {
  const capped = { ...LEVEL, caps: { side: 20, total: 30 } };
  assert.equal(boxFill(capped, 'red', [-20, -5], [-10, 5], FOOT, { red: 15, blue: 0 }).length, 5);
  assert.equal(boxFill(capped, 'red', [-20, -5], [-10, 5], FOOT, { red: 0, blue: 26 }).length, 4);
  assert.equal(boxFill(capped, 'red', [-20, -5], [-10, 5], FOOT, { red: 20, blue: 0 }).length, 0);
});

test('riders take more room than men on foot; a tiny box still holds one', () => {
  const foot = boxFill(LEVEL, 'blue', [10, -5], [20, 5], FOOT).length;
  const horse = boxFill(LEVEL, 'blue', [10, -5], [20, 5], HORSE).length;
  assert.ok(horse > 0 && horse < foot / 4, `${horse} riders against ${foot} foot`);
  assert.equal(boxFill(LEVEL, 'blue', [10, 0], [10.2, 0.2], FOOT).length, 1);
});
