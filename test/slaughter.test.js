// Pyongyang's dead the night after the slaughter (src/slaughter.js): laid down as the fallen are, carried to where the
// list says they lie, low on the town's floor; a limb off is the same body's limb laid apart.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { P } from '../src/body.js';

// (The kit's modules name THREE only inside the functions that make meshes: none is called here.)
globalThis.THREE ??= {};
const { PY_SLAUGHTER, pySlaughterFloor } = await import('../src/places/pyongyang-slaughter.js');
const { pyongyangPlan } = await import('../src/places/pyongyang.js');
const { slaughterCutBones, slaughterFigures } = await import('../src/slaughter.js');
const { BONE } = await import('../src/rig.js');

const floor = pySlaughterFloor(pyongyangPlan());
const figures = slaughterFigures('high', floor);

test('each of the dead lies where the list says, within a hand\'s breadth of the floor: low enough to crawl over', () => {
  const dead = figures.slice(0, PY_SLAUGHTER.dead.length);
  dead.forEach(({ pieces }, index) => {
    const { points } = pieces[0];
    const at = PY_SLAUGHTER.dead[index].at;
    assert.ok(Math.hypot(points[P.pelvis * 3] - at[0], points[P.pelvis * 3 + 2] - at[1]) < 0.3, `${at}: his hips where he lies`);
    for (let k = 0; k < points.length / 3; k += 1) {
      const over = points[k * 3 + 1] - floor(points[k * 3], points[k * 3 + 2]);
      assert.ok(Number.isFinite(over) && over > -0.05 && over < 0.35, `${at}: point ${k} ${over.toFixed(2)} m over the floor`);
    }
  });
});

test('a limb off: the body without it and the limb alone, apart; the lone limbs where they lie', () => {
  const cut = PY_SLAUGHTER.dead.findIndex((one) => one.cut);
  const { pieces } = figures[cut];
  assert.equal(pieces.length, 2);
  const bones = slaughterCutBones(PY_SLAUGHTER.dead[cut].cut);
  assert.ok(bones.size > 0);
  for (const bone of bones) {
    assert.equal(pieces[0].bones(bone), false, 'the body is drawn without it');
    assert.equal(pieces[1].bones(bone), true, 'the limb is drawn alone');
  }
  assert.equal(pieces[1].bones(BONE.chest), false);
  assert.ok(pieces.every((piece) => piece.faces.length === 1), 'a raw face at each cut end');
  const lone = figures.slice(PY_SLAUGHTER.dead.length);
  assert.equal(lone.length, PY_SLAUGHTER.limbs.length);
  for (const { pieces: [piece] } of lone) assert.equal(piece.only, true);
});

test('the same each time; the low tier lays fewer', () => {
  const again = slaughterFigures('high', floor);
  assert.deepEqual(Array.from(again[0].pieces[0].points), Array.from(figures[0].pieces[0].points));
  assert.equal(slaughterFigures('low', floor).length, PY_SLAUGHTER.low + PY_SLAUGHTER.limbs.length);
});
