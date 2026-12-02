import test from 'node:test';
import assert from 'node:assert/strict';
import { armourRoster, priceText } from '../src/armourroster.js';
import { armourCost } from '../src/armycost.js';
import { PRESETS } from '../src/body.js';
import { ARMOUR_TIERS, firstDesignOf, pickableSets } from '../src/outfits.js';
import { filterEntries, openRoster } from '../src/rosterview.js';
import { UI_TABLES } from '../src/i18n/ui.js';
import { setCardElement, setRadarSvg, setStatsHtml } from '../src/setcard.js';

test('the armour roster lists every set the builders offer, once', () => {
  const ids = armourRoster().map((entry) => entry.id);
  assert.deepEqual(ids, pickableSets().map((set) => `${set.kind}/${set.key}`));
  assert.equal(new Set(ids).size, ids.length);
});

test('every entry has its description, a tier, a period and its card figures', () => {
  for (const entry of armourRoster()) {
    assert.ok(entry.blurb?.en || typeof entry.blurb === 'string', `${entry.id} has a description`);
    assert.ok(ARMOUR_TIERS.includes(entry.tier), `${entry.id} tier ${entry.tier}`);
    assert.ok(entry.era, `${entry.id} has a period`);
    for (const part of ['torso', 'head', 'arm']) assert.equal(entry[part], entry.card[part]);
    assert.equal(entry.kg, entry.card.kg);
  }
});

test('the price is armycost.js armourCost on the default man in the set, in silver PPP', () => {
  for (const entry of armourRoster()) {
    const inputs = { ...structuredClone(PRESETS.contender), outfit: { kind: entry.kind, design: firstDesignOf(entry.kind, entry.key) } };
    assert.equal(entry.price, armourCost(inputs), entry.id);
    assert.ok(Number.isFinite(entry.price) && entry.price >= 0, entry.id);
  }
  const of = (id) => armourRoster().find((entry) => entry.id === id);
  // A knight's harness costs far more than a mail shirt, and street clothes nothing.
  assert.ok(of('knight/sallet').price > 4 * of('footman/mail').price);
  assert.equal(of('boxing/own').price, 0);
  assert.equal(of('knight/sallet').tier, 'plate');
  assert.equal(of('footman/mail').tier, 'mail');
  assert.equal(of('boxing/own').tier, 'none');
  assert.equal(priceText(3.14), '3.1');
  assert.equal(priceText(59.4), '59');
});

test('the roster words are in English and Chinese', () => {
  const keys = Object.values(UI_TABLES).flatMap((table) => Object.entries(table)).filter(([key]) => key.startsWith('roster.') || key.startsWith('builder.tier.'));
  assert.ok(keys.length > 10);
  for (const [key, words] of keys) assert.ok(words.en && words.zh, key);
  for (const tier of ARMOUR_TIERS) assert.ok(keys.some(([key]) => key === (tier === 'none' ? 'roster.armour.tier.none' : `builder.tier.${tier}`)), tier);
  for (const era of new Set(armourRoster().map((entry) => entry.era))) assert.ok(keys.some(([key]) => key === `roster.armour.era.${era}`), era);
});

test('filters pass entries matching every chosen value', () => {
  const entries = [{ id: 'a', filters: { tier: 'plate', people: 'x' } }, { id: 'b', filters: { tier: 'mail', people: 'x' } }];
  assert.deepEqual(filterEntries(entries, { tier: 'all', people: 'x' }).map((e) => e.id), ['a', 'b']);
  assert.deepEqual(filterEntries(entries, { tier: 'mail', people: 'all' }).map((e) => e.id), ['b']);
});

// Just enough DOM for the roster page: elements with children, classes, datasets, clicks and a querySelector by class or data-id.
function fakeDom() {
  const make = (tag) => {
    const node = {
      tag, children: [], className: '', dataset: {}, style: {}, parent: null, textContent: '', value: '',
      append(...items) { for (const item of items) { if (item && typeof item === 'object') item.parent = node; node.children.push(item); } },
      replaceChildren(...items) { node.children = []; node.append(...items); },
      remove() { if (node.parent) node.parent.children = node.parent.children.filter((child) => child !== node); node.parent = null; },
      addEventListener() {}, focus() {}, scrollIntoView() {},
      all(match, found = []) { if (match(node)) found.push(node); node.children.forEach((child) => child?.all?.(match, found)); return found; },
      querySelector(selector) {
        const id = selector.match(/^\[data-id="(.*)"\]$/)?.[1];
        const match = id ? (each) => each.dataset.id === id : (each) => String(each.className).split(' ').includes(selector.slice(1));
        return node.children.flatMap((child) => child?.all?.(match) ?? [])[0] ?? null;
      },
    };
    return node;
  };
  const body = make('body');
  return { document: { body, createElement: make, querySelector: (selector) => body.querySelector(selector) }, body };
}

test('the roster as a picker: tapping an entry hands it to onPick and closes the page', () => {
  const kept = { document: globalThis.document, window: globalThis.window, CSS: globalThis.CSS };
  const dom = fakeDom();
  globalThis.document = dom.document;
  globalThis.window = { addEventListener() {}, removeEventListener() {} };
  globalThis.CSS = { escape: (text) => text };
  try {
    const entries = armourRoster().slice(0, 5).map((entry) => ({ ...entry, filters: { tier: entry.tier } }));
    let picked = null;
    let closed = false;
    openRoster({
      title: 'Armour', entries, filters: [{ key: 'tier', label: 'Tier', options: [['plate', 'Plate']] }],
      tile: (entry) => Object.assign(document.createElement('div'), { textContent: entry.id }), detail: () => document.createElement('div'),
      chosen: entries[0].id, onPick: (entry) => { picked = entry; }, onClose: () => { closed = true; },
    });
    const page = dom.body.children[0];
    assert.ok(page.className.includes('roster-screen') && page.className.includes('picking'));
    const buttons = page.all((node) => String(node.className).startsWith('roster-entry'));
    assert.equal(buttons.length, entries.length);
    assert.ok(buttons[0].className.includes(' chosen'), 'the worn set is marked');
    buttons[2].onclick();
    assert.equal(picked.id, entries[2].id);
    assert.ok(closed);
    assert.equal(dom.body.children.length, 0);
  } finally {
    Object.assign(globalThis, kept);
  }
});

test('the roster shows no protection figures: the radar a shape only, no bars, no trunk or head shares', () => {
  const kept = { document: globalThis.document };
  globalThis.document = fakeDom().document;
  try {
    const card = armourRoster().find((entry) => entry.id === 'knight/sallet').card;
    const label = (svg) => svg.match(/aria-label="([^"]*)"/)[1];
    assert.match(label(setRadarSvg(card)), /\d/, 'the builder\'s radar keeps its figures');
    assert.doesNotMatch(label(setRadarSvg(card, { plain: true })), /\d/);
    assert.doesNotMatch(setStatsHtml(card, { plain: true }), /set-bars|%/);
    const compact = setCardElement(card, null, { compact: true, plain: true }).children[1].innerHTML;
    const full = setCardElement(card, null, { plain: true }).children[1].innerHTML;
    for (const html of [compact, full]) {
      assert.match(html, /set-radar/);
      assert.doesNotMatch(html, /set-bars|\d+\/\d+\/\d+/);
      assert.match(html, /kg/);
    }
  } finally {
    Object.assign(globalThis, kept);
  }
  assert.ok(UI_TABLES && Object.values(UI_TABLES).some((table) => table['roster.armour.priceNote']?.en.length < 80));
});
