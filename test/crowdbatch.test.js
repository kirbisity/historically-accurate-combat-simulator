// The far men's batches (crowdbatch.js): who is drawn in one and when, and which men share one. The drawing itself is
// checked in the browser (before/after frames); here only the choices, with an inert stand-in for three.
import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.THREE ??= new Proxy({}, { get: () => class { set() { return this; } } });
const { CROWD_BATCH, batchKey, batchMan, beginCrowdBodies, unbatchMan } = await import('../src/crowdbatch.js');

/** A crowd man's view as the batches read it: baked, in skin, whole, his head's group shown. */
const manView = (inputs = {}, { helmed = true, corner = 'red', bmi = 23 } = {}) => ({
  baked: true, layer: 'skin', template: { far: {}, bare: helmed ? {} : null }, head: { group: { visible: true } }, draw: { culled: false },
  fighter: { corner, body: { composition: { bmi }, inputs: { name: 'A', heightCm: 175, training: 0.7, bodyFat: 0.1, outfit: { kind: 'ashigaru' }, look: { hairStyle: 'bald', facialHair: 'none', skinTone: 2 }, ...inputs } } },
});

test('a man is batched past the distance and stays batched until the margin inside it', () => {
  const view = {};
  const man = manView();
  beginCrowdBodies(view);
  assert.equal(batchMan(view, man, man.draw, CROWD_BATCH.distance - 0.1, false), false);
  assert.equal(batchMan(view, man, man.draw, CROWD_BATCH.distance + 0.1, false), true);
  assert.equal(man.head.group.visible, false, 'his worn props are drawn in their batch, not on him');
  assert.equal(batchMan(view, man, man.draw, CROWD_BATCH.distance - CROWD_BATCH.margin + 0.1, false), true);
  assert.equal(batchMan(view, man, man.draw, CROWD_BATCH.distance - CROWD_BATCH.margin - 0.1, false), false);
  assert.equal(man.head.group.visible, true);
  assert.equal(view.crowdBodies.men.length, 2, 'the two frames he was batched in put him on the list');
});

test('a protected, culled, cut or bare-headed man is never batched', () => {
  const far = CROWD_BATCH.distance * 3;
  const cases = [
    [manView(), true, {}],
    [manView(), false, { culled: true }],
    [Object.assign(manView(), { severedBones: new Set([3]) }), false, {}],
    [Object.assign(manView(), { bareHead: true }), false, {}],
    [Object.assign(manView(), { layer: 'muscle' }), false, {}],
  ];
  for (const [man, safe, draw] of cases) {
    Object.assign(man.draw, draw);
    assert.equal(batchMan({}, man, man.draw, far, safe), false);
  }
});

test('once out of the batches (the lod off, another layer) his head is shown again', () => {
  const man = manView();
  batchMan({}, man, man.draw, CROWD_BATCH.distance * 2, false);
  unbatchMan(man);
  assert.equal(man.draw.batched, false);
  assert.equal(man.head.group.visible, true);
});

test('men of one outfit and build share a batch whatever their height, training, fat or hair under a helmet', () => {
  const a = manView({ heightCm: 168, training: 0.71, bodyFat: 0.08, look: { hairStyle: 'dreads', facialHair: 'beard', skinTone: 1 } });
  const b = manView({ heightCm: 181, training: 0.86, bodyFat: 0.14, look: { hairStyle: 'bald', facialHair: 'none', skinTone: 4 } });
  assert.equal(batchKey(a), batchKey(b));
});

test('the side, the outfit, the build and a bare head’s hair keep men apart', () => {
  const base = batchKey(manView());
  assert.notEqual(batchKey(manView({}, { corner: 'blue' })), base);
  assert.notEqual(batchKey(manView({ outfit: { kind: 'mingElite' } })), base);
  assert.notEqual(batchKey(manView({}, { bmi: 32 })), base);
  const bare = (hairStyle) => batchKey(manView({ look: { hairStyle, facialHair: 'none' } }, { helmed: false }));
  assert.notEqual(bare('dreads'), bare('bald'));
});

// ---- painted batches (CROWD_BATCH.looks 'paint'), and the picture's tier ---------------------------------------------------------

const { CROWD_PAINT, PICTURE_NOW, applyPictureTier, paintSlots } = await import('../src/crowdbatch.js');
const { CROWD_VIEW } = await import('../src/crowdview.js');
const { NEAR_FACES } = await import('../src/nearfaces.js');

test('painted: men of one cut share a batch whatever their colours, hair and beard; not men of another cut, side or steel', () => {
  CROWD_BATCH.looks = 'paint';
  try {
    const dressed = (colors, look = {}, more = {}, options = {}) => {
      const man = manView({ outfit: { kind: 'peasant', colors }, ...more }, { helmed: false, ...options });
      Object.assign(man.fighter.body.inputs.look, look);
      return man;
    };
    const one = batchKey(dressed({ top: '#6a4a30', bottom: '#6b6e74' }, { hairStyle: 'short', facialHair: 'beard', hairColor: '#120d0a' }));
    assert.equal(batchKey(dressed({ top: '#2f5a3a', bottom: '#4a5560' }, { hairStyle: 'medium', facialHair: 'none', hairColor: '#c9a25e' }, { accessories: ['headWrap'] })), one);
    assert.notEqual(batchKey(dressed({ top: '#2f5a3a', bottom: '#2f5a3a' })), one, 'a man whose two colours are one colour: a vertex of it could be either\'s');
    assert.notEqual(batchKey(dressed({ top: '#2f5a3a' })), one, 'another set of colours is another outfit');
    assert.notEqual(batchKey(dressed({ top: '#6a4a30', bottom: '#6b6e74' }, {}, { outfit: { kind: 'ashigaru', colors: { top: '#6a4a30', bottom: '#6b6e74' } } })), one);
    assert.notEqual(batchKey(dressed({ top: '#6a4a30', bottom: '#6b6e74' }, {}, {}, { corner: 'blue' })), one);
    assert.notEqual(batchKey(dressed({ top: '#6a4a30', bottom: '#6b6e74' }, {}, {}, { bmi: 23 + CROWD_PAINT.bmiStep * 2 })), one);
    assert.equal(batchKey(dressed({ top: '#6a4a30', bottom: '#6b6e74' }, {}, { outfit: { kind: 'peasant', design: 2, colors: { top: '#111111', bottom: '#222222' } } })),
      batchKey(dressed({ top: '#6a4a30', bottom: '#6b6e74' }, {}, { outfit: { kind: 'peasant', design: 0, colors: { top: '#6a4a30', bottom: '#6b6e74' } } })), 'the designs of one kit are one batch');
    const lacquered = dressed({ top: '#6a4a30', bottom: '#6b6e74' });
    lacquered.template.lacquer = { color: 0x8a1c1c };
    assert.notEqual(batchKey(lacquered), one, 'the steel\'s lacquer is the batch\'s material: not painted');
  } finally {
    CROWD_BATCH.looks = 'exact';
  }
});

test('painted: a vertex is of the paint whose hue it has, at its own shade; skin is never painted, steel only when it is the paint itself', () => {
  const paints = [[0.42, 0.29, 0.19], [0.42, 0.43, 0.45], null, [0.02, 0.02, 0.02]];
  const colours = Float32Array.from([
    0.42, 0.29, 0.19, // the top's paint itself
    0.21, 0.145, 0.095, // a fold of it, half as bright
    0.42, 0.43, 0.45, // the bottom's
    0.9, 0.1, 0.1, // a red sash: nobody's
    0.42, 0.29, 0.19, // bare skin of the same colour
    0.40, 0.41, 0.43, // steel near the bottom's grey: not it
    0.42, 0.43, 0.45, // steel lacquered in the bottom's colour
    0.03, 0.03, 0.03, // black hair
    0.06, 0.04, 0.03, // the top's hue, but a seventh as bright: past the shade
  ]);
  const kinds = [0, 0, 0, 0, 2, 1, 1, 0, 0];
  const marks = paintSlots(colours, 9, paints, (vertex) => kinds[vertex]);
  const slot = (vertex) => marks[vertex * 2];
  const shade = (vertex) => marks[vertex * 2 + 1];
  assert.equal(slot(0), 1);
  assert.ok(Math.abs(shade(0) - 1) < 1e-6);
  assert.equal(slot(1), 1);
  assert.ok(Math.abs(shade(1) - 0.5) < 1e-3);
  assert.equal(slot(2), 2);
  assert.equal(slot(3), 0);
  assert.equal(slot(4), 0);
  assert.equal(slot(5), 0);
  assert.equal(slot(6), 2);
  assert.equal(slot(7), 4, 'a paint too dark to have a hue is matched by nearness');
  assert.equal(shade(7), 1, 'and drawn as the copy\'s paint itself');
  assert.equal(slot(8), 0);
});

test('the picture\'s tier: high leaves every reach as written; a lower tier scales them by the rows and puts them back', () => {
  const written = { lod: CROWD_VIEW.lodDistance, shadow: CROWD_VIEW.shadowDistance, ink: CROWD_VIEW.inkDistance, batch: CROWD_BATCH.distance, promote: NEAR_FACES.promote, most: NEAR_FACES.most };
  applyPictureTier(null, 'high', 585);
  assert.deepEqual({ lod: CROWD_VIEW.lodDistance, shadow: CROWD_VIEW.shadowDistance, ink: CROWD_VIEW.inkDistance, batch: CROWD_BATCH.distance, promote: NEAR_FACES.promote, most: NEAR_FACES.most }, written);
  assert.equal(CROWD_VIEW.armsShadow, 'all');
  assert.equal(CROWD_BATCH.looks, 'exact');
  applyPictureTier(null, 'low', 585);
  assert.equal(PICTURE_NOW.reach, 0.54);
  assert.ok(Math.abs(CROWD_VIEW.lodDistance - written.lod * 0.54) < 1e-9);
  assert.ok(Math.abs(CROWD_BATCH.distance - written.batch * 0.54) < 1e-9);
  assert.ok(Math.abs(NEAR_FACES.promote - written.promote * 0.54) < 1e-9);
  assert.ok(NEAR_FACES.most < written.most);
  assert.equal(CROWD_VIEW.armsShadow, 'withMan');
  assert.equal(CROWD_BATCH.looks, 'paint');
  assert.equal(CROWD_BATCH.body, 'farther');
  assert.equal(CROWD_BATCH.steel, 'joined');
  applyPictureTier(null, 'medium', 1080);
  assert.equal(CROWD_BATCH.steel, 'apart', 'the middle tier keeps the steel its shine');
  assert.equal(CROWD_VIEW.lodDistance, written.lod, 'a full-size picture on the middle tier has the written reaches');
  applyPictureTier(null, 'low', 585, true);
  applyPictureTier(null, 'high', 585);
  assert.equal(CROWD_VIEW.lodDistance, written.lod);
  assert.equal(CROWD_BATCH.distance, written.batch);
  assert.equal(NEAR_FACES.most, written.most);
  assert.equal(CROWD_BATCH.looks, 'exact');
  assert.equal(CROWD_BATCH.body, 'far');
  assert.equal(CROWD_BATCH.steel, 'apart');
});
