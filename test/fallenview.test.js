// The fallen baked still (fallenview.js): a body baked without a cut-off limb leaves out what rode rigid on the limb's bones (a hand, a
// boot), and the limb alone takes them with it and nothing of the rest of him: the bones filter holds for a full model's rigid pieces
// (render.js FULL_MODELS) as it does for skinned triangles.

import test from 'node:test';
import assert from 'node:assert/strict';
import { traverseKept } from '../src/fallenview.js';
import { BONE } from '../src/rig.js';

/** A plain object in place of a three Object3D: a name, its children, visible unless said. */
const node = (name, children = [], visible = true) => ({ name, children, visible });

/** A full model's fighter view: his skin, his hands on the forearms, his boots on the feet, the collar on the chest, his head. */
function fullModel() {
  const rightHand = node('rHand', [node('rFist'), node('rThumb')]);
  const leftHand = node('lHand', [node('lFist')]);
  const rightBoot = node('rBoot');
  const leftBoot = node('lBoot');
  const collar = node('collar');
  const head = node('head', [node('hat')]);
  const skin = node('skin', [node('body'), rightHand, leftHand, rightBoot, leftBoot, collar, head, node('hidden', [], false)]);
  return {
    group: node('man', [skin]),
    head: { group: head },
    attachments: [
      { object: rightHand, bone: BONE.rForearm }, { object: leftHand, bone: BONE.lForearm },
      { object: rightBoot, bone: BONE.rFoot }, { object: leftBoot, bone: BONE.lFoot },
      { object: collar, bone: BONE.chest },
    ],
  };
}

const drawn = (view, bones) => {
  const names = [];
  traverseKept(view, bones, (object) => names.push(object.name));
  return names;
};

test('with no filter every visible piece is drawn, the hidden left out, as three\'s traverseVisible', () => {
  const names = drawn(fullModel(), null);
  for (const name of ['body', 'rFist', 'lFist', 'rBoot', 'collar', 'hat']) assert.ok(names.includes(name), name);
  assert.ok(!names.includes('hidden'));
});

test('a right forearm cut off: the body keeps no right hand; the forearm alone has its hand and nothing else rigid', () => {
  const cut = new Set([BONE.rForearm]);
  const body = drawn(fullModel(), (bone) => !cut.has(bone));
  assert.ok(!body.includes('rHand') && !body.includes('rFist') && !body.includes('rThumb'), body.join());
  for (const name of ['lFist', 'rBoot', 'lBoot', 'collar', 'hat']) assert.ok(body.includes(name), name);
  const limb = drawn(fullModel(), (bone) => cut.has(bone));
  for (const name of ['rFist', 'rThumb']) assert.ok(limb.includes(name), name);
  for (const name of ['lFist', 'rBoot', 'lBoot', 'collar', 'head', 'hat']) assert.ok(!limb.includes(name), name);
});

test('a leg cut off at the knee takes its boot; the head goes with the head bone', () => {
  const cut = new Set([BONE.lShin, BONE.lFoot]);
  assert.ok(!drawn(fullModel(), (bone) => !cut.has(bone)).includes('lBoot'));
  assert.ok(drawn(fullModel(), (bone) => cut.has(bone)).includes('lBoot'));
  const beheaded = new Set([BONE.head]);
  assert.ok(!drawn(fullModel(), (bone) => !beheaded.has(bone)).includes('hat'));
});
