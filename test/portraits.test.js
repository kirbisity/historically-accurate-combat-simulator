import test from 'node:test';
import assert from 'node:assert/strict';
import { CARDS, WARRIORS } from '../src/roster.js';
import { ARMIES } from '../src/scenarios.js';
import { OUTFITS, outfitOf, pickableSets } from '../src/outfits.js';
import { STYLES } from '../src/moves.js';
import { WEAPONS } from '../src/weapons.js';
import { PORTRAIT_INDEX } from '../src/portraits-data.js';
import { portraitFor, portraitPrint, printMatches, rankModel } from '../src/portraits.js';

const keysOf = (size) => new Set(PORTRAIT_INDEX[size].keys);

test('the small sheet holds every warrior, every army rank and every armour set', () => {
  const small = keysOf('small');
  for (const warrior of WARRIORS) assert.ok(small.has(warrior.key), warrior.key);
  for (const set of pickableSets()) assert.ok(small.has(`set:${set.kind}/${set.key}`), `set:${set.kind}/${set.key}`);
  for (const [army, { ranks }] of Object.entries(ARMIES)) for (const rank of Object.keys(ranks)) assert.ok(small.has(`rank:${army}/${rank}`), `rank:${army}/${rank}`);
});

test('the card sheet holds every Deadliest Warrior card, each faction\'s look of a shared unit among them, each still its man', () => {
  const card = keysOf('card');
  for (const warrior of WARRIORS) assert.ok(card.has(warrior.key), warrior.key);
  for (const each of CARDS) {
    assert.ok(card.has(each.key), each.key);
    assert.ok(printMatches(each.key, each.inputs), `${each.key}: drawn as he is`);
  }
});

test('portraitFor gives a known key its cell in the sheet and an unknown one null', () => {
  const { url, x, y, w, h } = portraitFor(WARRIORS[0].key, 'card');
  assert.match(url, /card\.webp$/);
  assert.deepEqual([w, h], [PORTRAIT_INDEX.card.w, PORTRAIT_INDEX.card.h]);
  assert.ok(x >= 0 && y >= 0 && x + w <= PORTRAIT_INDEX.card.width && y + h <= PORTRAIT_INDEX.card.height);
  const second = portraitFor(WARRIORS[1].key, 'card');
  assert.notDeepEqual([second.x, second.y], [x, y]);
  assert.equal(portraitFor('no-such-man', 'small'), null);
  assert.equal(portraitFor(WARRIORS[0].key, 'huge'), null);
});

test('a man drawn as the sheet has him matches its print; one changed does not', () => {
  const warrior = WARRIORS[0];
  assert.equal(portraitPrint(warrior.inputs), PORTRAIT_INDEX.prints[warrior.key]);
  assert.notEqual(portraitPrint({ ...warrior.inputs, heightCm: warrior.inputs.heightCm + 9 }), PORTRAIT_INDEX.prints[warrior.key]);
  const [army, { ranks }] = Object.entries(ARMIES)[0];
  const [rank, spec] = Object.entries(ranks)[0];
  assert.equal(portraitPrint(rankModel(spec)), PORTRAIT_INDEX.prints[`rank:${army}/${rank}`]);
});

test('a kit or a weapon re-made changes the print of the men drawn in it, and puts back gives the same print again', () => {
  const warrior = WARRIORS.find((each) => STYLES[each.inputs.style]?.weapon);
  const before = portraitPrint(warrior.inputs);
  assert.equal(portraitPrint(structuredClone(warrior.inputs)), before);
  // A colour of his design, changed in place (as an edit to outfits.js would), then put back.
  const { kind, design } = outfitOf(warrior.inputs);
  const designs = OUTFITS[kind].designs;
  const kept = designs[design];
  const piece = Object.keys(kept).find((key) => kept[key]?.color);
  designs[design] = { ...kept, [piece]: { ...kept[piece], color: '#ff00ff' } };
  try {
    assert.notEqual(portraitPrint(warrior.inputs), before);
  } finally {
    designs[design] = kept;
  }
  assert.equal(portraitPrint(warrior.inputs), before);
  // A design added to his kit that he does not wear (as Level Mode's black samurai was to the tōsei gusoku): he is drawn as he was.
  designs.push({ ...kept, label: 'Another', [piece]: { ...kept[piece], color: '#00ff00' } });
  try {
    assert.equal(portraitPrint(warrior.inputs), before);
  } finally {
    designs.pop();
  }
  // His weapon made longer, then put back.
  const weapon = WEAPONS[STYLES[warrior.inputs.style].weapon];
  const length = weapon.length;
  weapon.length = (length ?? 1) + 0.1;
  try {
    assert.notEqual(portraitPrint(warrior.inputs), before);
  } finally {
    weapon.length = length;
  }
  assert.equal(portraitPrint(warrior.inputs), before);
});
