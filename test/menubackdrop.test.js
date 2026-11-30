import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { MENU_POSTERS, menuPostersFor } from '../src/menubackdrop.js';

test('every poster the menus draw from is a picture in assets/battles', () => {
  for (const [theme, keys] of Object.entries(MENU_POSTERS)) {
    assert.ok(keys.length >= 3, `${theme}: a few to rotate`);
    for (const key of keys) assert.ok(existsSync(`assets/battles/${key}.webp`), `${theme}: ${key}`);
  }
});

test('each screen draws from its own posters, and an unknown one from the home rotation', () => {
  assert.equal(menuPostersFor('levels-screen'), MENU_POSTERS.battles);
  assert.equal(menuPostersFor('versus'), MENU_POSTERS.duels);
  assert.equal(menuPostersFor('lastgate-screen'), MENU_POSTERS.gate);
  assert.equal(menuPostersFor(''), MENU_POSTERS.story);
  assert.equal(menuPostersFor('nowhere'), MENU_POSTERS.home);
});
