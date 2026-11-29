// The crowd men near the camera given faces (src/nearfaces.js): who, how many, and that a man on the line is not given one
// and taken back by turns.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createNearFaces, NEAR_FACES, nearFaceStep } from '../src/nearfaces.js';

const man = (id, distance, extra = {}) => ({ id, distance, ahead: 1, crowd: true, gone: false, ...extra });
/** Run the steps for `seconds` at 60 a second from `from`; returns the changes made, in order. */
function run(state, men, from, seconds, config = NEAR_FACES) {
  const changes = [];
  for (let frame = 0; frame < seconds * 60; frame += 1) {
    const change = nearFaceStep(state, typeof men === 'function' ? men(frame / 60) : men, from + frame / 60, config);
    if (change.promote !== null || change.demote !== null) changes.push(change);
  }
  return changes;
}

test('the nearest crowd men in front of the camera are given faces, one at a time, nearest first, up to the cap', () => {
  const state = createNearFaces();
  const men = Array.from({ length: 30 }, (_, n) => man(n, 1 + n * 0.15));
  men.push(man(100, 2, { ahead: -0.5 }), man(101, 2, { crowd: false }), man(102, 2, { gone: true }), man(103, NEAR_FACES.promote + 0.5));
  const first = nearFaceStep(state, men, 10);
  assert.deepEqual(first, { demote: null, promote: 0 });
  // (Not another in the same breath.)
  assert.deepEqual(nearFaceStep(state, men, 10 + NEAR_FACES.every / 2), { demote: null, promote: null });
  const changes = run(state, men, 11, 5);
  assert.equal(state.near.size, NEAR_FACES.most);
  assert.deepEqual([...state.near].sort((a, b) => a - b), Array.from({ length: NEAR_FACES.most }, (_, n) => n));
  assert.ok(changes.every((change) => change.demote === null));
  for (const id of [100, 101, 102, 103]) assert.ok(!state.near.has(id));
});

test('a man keeps his face until he is well past the line, and one who sways on it is not built and unbuilt', () => {
  const state = createNearFaces();
  // In and out across the promote line twice a second, never as far as the demote line.
  const swaying = (t) => [man(1, NEAR_FACES.promote + 0.8 * Math.sin(t * Math.PI * 4))];
  const changes = run(state, swaying, 0, 6);
  assert.equal(changes.length, 1);
  assert.equal(changes[0].promote, 1);
  // Walked off: given back once, past the demote line.
  const leaving = (t) => [man(1, NEAR_FACES.promote + t)];
  const gone = run(state, leaving, 10, 6);
  assert.deepEqual(gone, [{ demote: 1, promote: null }]);
  assert.equal(state.near.size, 0);
});

test('the cap full, a nearer man takes the furthest man\'s place only when he is clearly nearer', () => {
  const state = createNearFaces();
  const config = { ...NEAR_FACES, most: 2 };
  run(state, [man(1, 3), man(2, 4)], 0, 2, config);
  assert.deepEqual([...state.near].sort(), [1, 2]);
  assert.deepEqual(run(state, [man(1, 3), man(2, 4), man(3, 4 - config.swap / 2)], 5, 2, config), []);
  assert.deepEqual(run(state, [man(1, 3), man(2, 4), man(3, 1)], 10, 2, config), [{ demote: 2, promote: 3 }]);
});

test('a man who is gone gives his face back, a man who has become a lead keeps what he is drawn with, and off gives all back', () => {
  const state = createNearFaces();
  run(state, [man(1, 2), man(2, 3), man(3, 4)], 0, 2);
  assert.equal(state.near.size, 3);
  assert.deepEqual(nearFaceStep(state, [man(1, 2, { gone: true }), man(2, 3), man(3, 4)], 5), { demote: 1, promote: null });
  assert.deepEqual(nearFaceStep(state, [man(2, 3, { crowd: false }), man(3, 4)], 6), { demote: null, promote: null });
  assert.deepEqual([...state.near], [3]);
  assert.deepEqual(nearFaceStep(state, [man(3, 4)], 7, { ...NEAR_FACES, on: false }), { demote: 3, promote: null });
});
