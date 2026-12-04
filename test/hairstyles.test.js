import test from 'node:test';
import assert from 'node:assert/strict';

// Photo heads' hair styles (hairmass.js HAIR_SHAPES): every style has a shape of its own, read from the real cut; the old keys
// resolve; every style is named in each language; the customs (haircustoms.js) deal only real styles, by history.

import { HAIR_ALIASES, HAIR_SHAPES, HAIR_STYLE_KEYS, hairBundleRadius, hairShapeOf, hairStylesFor } from '../src/hairmass.js';
import { FACTION_HAIR, HAIR_CUSTOMS, KIT_HAIR, hairStyleFor } from '../src/haircustoms.js';
import { hairSwingOf } from '../src/hairswing.js';
import { HAIR_LOCKS, hairFlowOf } from '../src/hairlocks.js';
import { UI_BUILDER } from '../src/i18n/ui-builder.js';
import { OUTFITS } from '../src/outfits.js';

const parts = (style) => (HAIR_SHAPES[style].parts ?? []).map((part) => part.kind);
const OLD = ['spiky', 'cleanShort', 'fade', 'buzz', 'cornrows', 'bun', 'ponytail', 'midLong', 'long', 'dreads', 'topknot', 'sakayaki', 'ringletPigtails', 'ringlets', 'ringletUpdo', 'hime', 'bald'];

test('every style has a shape, no two shapes are the same, and every old key still resolves', () => {
  const drawn = HAIR_STYLE_KEYS.filter((style) => !['buzz', 'bald'].includes(style)).map((style) => JSON.stringify(HAIR_SHAPES[style]));
  assert.equal(new Set(drawn).size, drawn.length, 'each drawn style differs');
  for (const old of OLD) assert.ok(hairShapeOf(old), `${old} resolves`);
  for (const [alias, key] of Object.entries(HAIR_ALIASES)) assert.ok(HAIR_SHAPES[key] && !HAIR_SHAPES[alias], `${alias} is ${key}`);
  // (44: the Joseon topknot let down and the girl's braid added for Pyongyang's last night.)
  assert.equal(HAIR_STYLE_KEYS.length, 44);
  for (const sex of ['male', 'female']) assert.equal(hairStylesFor(sex).length, HAIR_STYLE_KEYS.length, 'every style offered to each sex');
});

test('the silhouettes: crops on the scalp, a fade bare at the sides, lengths where the cuts end', () => {
  assert.equal(HAIR_SHAPES.buzz.cap, undefined, 'a buzz is painted on the scalp');
  assert.ok(HAIR_SHAPES.fade.cap.top < 1.2 && HAIR_SHAPES.fade.cap.crown > HAIR_SHAPES.cleanShort.cap.crown, 'a fade: a raised top, the sides shaved');
  assert.deepEqual(parts('cornrows'), ['rows']);
  assert.deepEqual(parts('ponytail'), ['plait']);
  assert.deepEqual(parts('dreads'), ['ropes']);
  // (Cavalier curls are the hang's own locks, wound: the style's `curl`; the pigtails' ringlets hang from their ties.)
  assert.ok(HAIR_SHAPES.ringlets.curl.radius > 0 && HAIR_SHAPES.ringlets.texture === 'curly' && parts('ringletPigtails').includes('pigtails'));
  assert.ok(HAIR_SHAPES.hime.hang.blunt && HAIR_SHAPES.hime.hang.stepped && HAIR_SHAPES.long.hang.curtain < 0.62, 'a hime cut steps; a long curtain begins before the temple');
  const { pageboy, long, hime } = HAIR_SHAPES;
  assert.ok(pageboy.hang.sides < -0.6 && pageboy.hang.back > -1.2, 'a pageboy ends at the jaw');
  assert.ok(long.hang.back < -3.2, 'long hair reaches the shoulder blades');
  assert.ok(hime.hang.blunt && hime.hang.fringe > 0 && hime.hang.sides > -1.3 && hime.hang.back < -3.2, 'hime: blunt bangs, side locks at the chin, long behind');
  assert.ok(HAIR_SHAPES.queue.cap.shaved && parts('queue').includes('plait'), 'the queue: the front shaved, one plait');
  assert.equal(HAIR_SHAPES.powderedWig.colour, '#e9e6df', 'a powdered wig is white whatever the hair');
});

test('a plait is as thick as the hair in it', () => {
  assert.ok(hairBundleRadius(0.6, 'plait') > 0.012 && hairBundleRadius(0.6, 'plait') < 0.02, 'a queue of most of the hair is some 3 cm across');
  assert.ok(hairBundleRadius(1 / 30, 'plait') < 0.005, 'one of thirty braids is under 1 cm across');
});

test('the swing follows what the hair is: loose long hair the softest and windiest, a plait a stiff heavy rope', () => {
  const loose = hairSwingOf({ bound: 'loose', thickness: 0.005, texture: 'straight' }, 0.3);
  const plait = hairSwingOf({ bound: 'plait', thickness: 0.026, texture: 'straight' }, 0.5);
  const bob = hairSwingOf({ bound: 'loose', thickness: 0.005, texture: 'straight' }, 0.07);
  const curl = hairSwingOf({ bound: 'loose', thickness: 0.005, texture: 'curly' }, 0.3);
  assert.ok(Math.abs(loose.stiffness - 0.006) < 0.002, 'the reference: long loose hair held to its cut below its own pendulum, free to stream in a breeze');
  assert.ok(plait.stiffness > loose.stiffness && plait.drag < loose.drag / 5, 'a plait bends less and catches far less wind');
  assert.ok(bob.stiffness > loose.stiffness, 'short hair holds its cut');
  assert.ok(curl.stiffness > loose.stiffness && curl.damping > loose.damping, 'a curl springs and is damped');
});

test('every style is named in the builder in each language', () => {
  for (const key of [...HAIR_STYLE_KEYS, ...Object.keys(HAIR_ALIASES)]) {
    const entry = UI_BUILDER[`builder.hair.${key}`];
    assert.ok(entry?.en && entry?.zh, `${key} named`);
  }
});

test('the customs deal only real styles, and today\'s cuts only to today\'s fighters', () => {
  const modern = ['mullet', 'mopTop', 'modBob', 'afro', 'twoBlock', 'fingerWave', 'precisionBob', 'topKnotFade', 'spiky', 'fade'];
  for (const [key, custom] of Object.entries(HAIR_CUSTOMS)) {
    for (const sex of ['male', 'female']) {
      for (const style of Object.keys(custom[sex])) {
        assert.ok(HAIR_SHAPES[style], `${key} ${sex}: ${style} is a style`);
        if (!['modern', 'ring', 'law', 'republicChina'].includes(key)) assert.ok(!modern.includes(style), `${key} deals no modern ${style}`);
        assert.ok(!['vikingUndercut', 'mongolBraid'].includes(style), `${key}: the screen inventions are dealt to no one`);
      }
    }
  }
  for (const kind of Object.keys(KIT_HAIR)) assert.ok(OUTFITS[kind], `${kind} is a kit`);
  for (const custom of Object.values(FACTION_HAIR)) assert.ok(HAIR_CUSTOMS[custom], `${custom} is a custom`);
});

test('a dealt fighter is dealt by his people and his own seed; a named one keeps his own', () => {
  const qing = { name: 'Huang Fu', heightCm: 170, age: 30, sex: 'male', outfit: { kind: 'greenStandard', design: 0 }, look: { hairStyle: 'buzz', hairDealt: true } };
  assert.equal(hairStyleFor(qing), 'queue', 'a Qing soldier wears the queue');
  const roman = (name) => hairStyleFor({ name, heightCm: 172, age: 25, sex: 'male', outfit: { kind: 'legionary', design: 0 }, look: { hairStyle: 'long', hairDealt: true } });
  const dealt = new Set(['Gaius', 'Marcus', 'Lucius', 'Titus', 'Quintus', 'Sextus', 'Aulus', 'Decimus', 'Gnaeus', 'Servius'].map(roman));
  assert.ok([...dealt].every((style) => ['caesar', 'cleanShort', 'buzz'].includes(style)) && dealt.size > 1, 'legionaries cropped, and not all alike');
  assert.equal(roman('Gaius'), roman('Gaius'), 'the same man is dealt the same every time');
  assert.equal(hairStyleFor({ name: 'Dave', sex: 'male', outfit: { kind: 'boxing' }, look: { hairStyle: 'mullet' } }), 'mullet', 'a named fighter keeps his own');
  assert.equal(hairStyleFor({ name: 'Old', sex: 'male', look: { hairStyle: 'midLong' } }), 'pageboy', 'an old key resolves');
  assert.equal(hairStyleFor({ name: 'Kit', sex: 'male', outfit: { kind: 'samurai', design: 0 }, look: { hairStyle: 'long' } }), 'sakayaki', 'a kit that dresses every man in it');
  assert.equal(hairStyleFor({ name: 'Monk', sex: 'male', look: { hairStyle: 'long' } }, 'bald'), 'bald', 'the design sets it');
});

test('the locks follow the way each style is combed, from the table alone', () => {
  const flow = (style) => hairFlowOf(HAIR_SHAPES[style]).kind;
  for (const style of ['caesar', 'pageboy', 'mopTop', 'hime', 'twoBlock']) assert.equal(flow(style), 'down', `${style}: a fringe is cut, the hair falls from the crown`);
  for (const style of ['long', 'longWaves', 'sidePart', 'precisionBob', 'fingerWave']) assert.equal(flow(style), 'part', `${style}: away from its parting`);
  for (const style of ['bun', 'topknot', 'ponytail', 'queue', 'sakayaki', 'gibson']) assert.equal(flow(style), 'tie', `${style}: drawn in to its tie`);
  assert.equal(flow('sweptBack'), 'back', 'swept back off the brow');
  assert.equal(flow('afro'), 'out', 'coiled hair is not combed any way');
  const tie = hairFlowOf(HAIR_SHAPES.topknot).towards;
  assert.ok(tie[1] > 0.9, 'a topknot ties on the crown');
  const styled = HAIR_STYLE_KEYS.filter((style) => HAIR_SHAPES[style].cap);
  for (const style of styled) {
    const shape = HAIR_SHAPES[style];
    assert.ok(HAIR_LOCKS.length[shape.length ?? 'short'] > 0, `${style}: its length class has a lock length`);
    assert.ok(HAIR_LOCKS.width[shape.texture ?? 'straight'] > 0, `${style}: its texture has a lock width`);
  }
  assert.ok(HAIR_LOCKS.length.crop < HAIR_LOCKS.length.short && HAIR_LOCKS.length.short < HAIR_LOCKS.length.medium && HAIR_LOCKS.length.medium < HAIR_LOCKS.length.long, 'longer hair, longer locks');
  assert.ok(HAIR_LOCKS.detail.full < HAIR_LOCKS.detail.none && HAIR_LOCKS.detail.least > 0 && HAIR_LOCKS.detail.least < 1, 'the locks thin out with distance');
});
