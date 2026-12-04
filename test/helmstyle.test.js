import test from 'node:test';
import assert from 'node:assert/strict';
import { helmStyleFrom, HELM_STYLE, setHelmStyle } from '../src/helmstyle.js';
import { HELM_MAP_DATA } from '../src/helmmaps-data.js';
import { HELM_FORMS } from '../src/helmforms.js';

test('the helmets are the remodelled ones unless the address asks for the old; each kit\'s own mask unless asked', () => {
  assert.deepEqual(helmStyleFrom(''), { helmets: 'new', masks: 'own', kettle: 'own', knight: 'own', eyes: 'dark' });
  assert.deepEqual(helmStyleFrom('#helmets=now&masks=now&kettle=b'), { helmets: 'now', masks: 'now', kettle: 'b', knight: 'own', eyes: 'dark' });
  assert.deepEqual(helmStyleFrom('#maps=off&helmets=now&kettle=now'), { helmets: 'now', masks: 'own', kettle: 'now', knight: 'own', eyes: 'dark' });
  assert.deepEqual(helmStyleFrom('#helmets=b&masks=kabuki&kettle=x'), { helmets: 'new', masks: 'own', kettle: 'own', knight: 'own', eyes: 'dark' });
  assert.deepEqual(helmStyleFrom('#kettle=d'), { helmets: 'new', masks: 'own', kettle: 'own', knight: 'own', eyes: 'dark' }, 'the barbute is not offered');
  assert.deepEqual(HELM_STYLE, { helmets: 'new', masks: 'own', kettle: 'own', knight: 'own', eyes: 'dark' });
  assert.deepEqual(setHelmStyle({ helmets: 'now', masks: 'nope', kettle: 'c', knight: 'own' }), { helmets: 'now', masks: 'own', kettle: 'c', knight: 'own', eyes: 'dark' });
  assert.deepEqual(setHelmStyle({ kettle: 'd', knight: 'own' }).kettle, 'c');
  setHelmStyle({ helmets: 'new', kettle: 'own', knight: 'own' });
});

test('the demon samurai\'s eyes stay dark unless the address or the switch asks for the glow', () => {
  assert.equal(helmStyleFrom('').eyes, 'dark');
  assert.equal(helmStyleFrom('#eyes=glow').eyes, 'glow');
  assert.equal(helmStyleFrom('#eyes=red').eyes, 'dark', 'only the named values');
  assert.equal(setHelmStyle({ eyes: 'glow' }).eyes, 'glow');
  assert.equal(setHelmStyle({ eyes: 'bright' }).eyes, 'glow', 'an unknown value is ignored');
  assert.equal(setHelmStyle({ eyes: 'dark' }).eyes, 'dark');
});

test('every helmet kind and mask has its sheet baked; a mask carries its mesh relief', () => {
  const sheets = [...Object.values(HELM_FORMS).map((form) => form.sheet), 'maskMenpo', 'maskTiemian', 'maskShoumian', 'maskKipchak', 'maskHorde', 'maskVentail', 'formTurbanTurkman'];
  for (const name of sheets) {
    const sheet = HELM_MAP_DATA[name];
    assert.ok(sheet && sheet.albedo && sheet.normal && sheet.orm, name);
    if (name.startsWith('mask')) assert.equal(sheet.grid.heights.length, sheet.grid.size ** 2, name);
  }
});
