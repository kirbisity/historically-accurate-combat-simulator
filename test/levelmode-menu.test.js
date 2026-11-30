import test from 'node:test';
import assert from 'node:assert/strict';

// The menu is built from the page's DOM; this is just enough of one for menu.js (elements that hold
// children, classes, text and clicks) and a THREE that answers anything, since render.js is imported.

function fakeDocument(ids) {
  const make = (tag) => {
    const node = {
      tag, children: [], className: '', hidden: false, dataset: {}, style: {}, onclick: null, textContent: '', parent: null,
      classList: { add(name) { node.className += ` ${name}`; }, remove() {}, contains: (name) => node.className.split(' ').includes(name) },
      append(...items) { for (const item of items) { if (item && typeof item === 'object') item.parent = node; node.children.push(item); } },
      prepend(...items) { for (const item of items) if (item && typeof item === 'object') item.parent = node; node.children.unshift(...items); },
      replaceChildren(...items) { node.children = []; node.append(...items); },
      addEventListener() {},
      get parentElement() { return node.parent ?? node; },
      get text() { return [node.textContent, ...node.children.map((child) => child?.text ?? (typeof child === 'string' ? child : ''))].join(' '); },
      all(test, found = []) { if (test(node)) found.push(node); node.children.forEach((child) => child?.all?.(test, found)); return found; },
    };
    return node;
  };
  const byId = Object.fromEntries(ids.map((id) => [id, make('div')]));
  return { byId, document: { body: make('body'), createElement: make, getElementById: (id) => byId[id] } };
}

const stub = new Proxy(function stand() {}, { get: (_, key) => (key === Symbol.toPrimitive ? () => 0 : stub), apply: () => stub, construct: () => stub });

async function withPage(run) {
  const kept = { THREE: globalThis.THREE, document: globalThis.document };
  const page = fakeDocument(['home', 'lastgate-screen', 'levels-screen', 'muster-screen', 'custom-screen', 'stages-screen', 'versus', 'wizard', 'settings-screen', 'face-screen']);
  globalThis.THREE = stub;
  globalThis.document = page.document;
  try {
    const { installMenus } = await import('../src/menu.js');
    await run(installMenus, page.byId);
  } finally {
    globalThis.THREE = kept.THREE;
    globalThis.document = kept.document;
  }
}

const cards = (root) => root.all((node) => node.tag === 'button' && node.children.some((child) => child.className === 'words'));
const titleOf = (button) => button.all((node) => node.tag === 'b')[0].textContent;
const cardTitled = (root, title) => cards(root).find((button) => titleOf(button) === title);

test('Story mode holds both stories (no Level Mode card): the soldier\'s life and Dunnottar, each started its own way', async () => {
  await withPage((installMenus, byId) => {
    const started = [];
    let lives = 0;
    const menus = installMenus({ onMenu() {}, attract() {}, onStage: (key) => started.push(key), story: () => { lives += 1; }, level() {}, tutorial() {} });
    menus.home();
    const titles = cards(byId.home).map(titleOf);
    assert.deepEqual(titles, ['Story', 'Battle Mode', 'Deadliest Warrior', 'Last Stand Squad'], 'four modes; Career, the sandbox and the rest are not on the home screen');
    const links = byId.home.all((node) => node.tag === 'button' && !cards(byId.home).includes(node)).map((node) => node.text.trim());
    assert.deepEqual(links.filter((text) => /Settings/.test(text)), ['Settings'], 'Settings is the one link below the modes');
    cardTitled(byId.home, 'Story').onclick();
    assert.equal(byId['stages-screen'].hidden, false);
    assert.equal(byId.home.hidden, true);
    assert.deepEqual(cards(byId['stages-screen']).map(titleOf), ['A Soldier\'s Life', 'Memories of Dunnottar'], 'stages not open yet are left off');
    cardTitled(byId['stages-screen'], 'Memories of Dunnottar').onclick();
    assert.deepEqual(started, ['dunnottar']);
    menus.stories();
    cardTitled(byId['stages-screen'], 'A Soldier\'s Life').onclick();
    assert.equal(lives, 1);
  });
});

test('Battle Mode opens on the custom battle, then the tutorial and the historical battles, each card just its title', async () => {
  await withPage((installMenus, byId) => {
    const menus = installMenus({ onMenu() {}, attract() {}, level() {}, tutorial() {} });
    menus.home();
    cardTitled(byId.home, 'Battle Mode').onclick();
    assert.equal(byId['levels-screen'].hidden, false);
    const titles = cards(byId['levels-screen']).map(titleOf);
    assert.deepEqual(titles.slice(0, 2), ['Custom Battle', 'Tutorial']);
    assert.ok(titles.length > 5, titles.join());
    // No paragraph of story on a card (it is behind the card's ⓘ): the kicker and the title only.
    for (const card of cards(byId['levels-screen'])) {
      const words = card.children.find((child) => child.className === 'words');
      assert.ok(words.children.every((child) => child.tag === 'em' || child.tag === 'b'), titleOf(card));
    }
    assert.match(byId['levels-screen'].text, /Battle Mode/);
  });
});

test('an unwired stage hook breaks nothing', async () => {
  await withPage((installMenus, byId) => {
    const menus = installMenus({ onMenu() {}, attract() {} });
    menus.stories();
    const stage1 = cardTitled(byId['stages-screen'], 'Memories of Dunnottar');
    assert.doesNotThrow(() => stage1.onclick());
    assert.equal(byId['stages-screen'].hidden, false, 'the stage list stays up when nothing can start the stage');
  });
});

test('Settings reaches the sound, the face customizer, the controls and Level Mode; the home links the Sandbox and the tutorials', async () => {
  await withPage((installMenus, byId) => {
    const calls = [];
    const menus = installMenus({ onMenu() {}, attract() {}, tutorial() {}, sandbox: () => calls.push('sandbox'), audio: null });
    menus.home();
    const settings = byId.home.all((node) => node.tag === 'button' && /Settings/.test(node.text))[0];
    settings.onclick();
    const screen = byId['settings-screen'];
    assert.equal(screen.hidden, false);
    const buttons = (text) => screen.all((node) => node.tag === 'button' && node.text.trim() === text);
    assert.ok(screen.all((node) => node.className?.includes?.('controls-seg')).length, 'the controls choice');
    assert.equal(buttons('Body').length + buttons('Buttons').length, 2);
    assert.equal(buttons('Face').length, 1, 'the face customizer');
    assert.equal(buttons('Sandbox').length, 0, 'the Sandbox is on the home, not in Settings');
    menus.home();
    const homeButton = (text) => byId.home.all((node) => node.tag === 'button' && node.text.trim() === text);
    assert.equal(homeButton('Tutorial').length + homeButton('Battle tutorial').length, 2, 'the tutorials linked on the home');
    homeButton('Sandbox')[0].onclick();
    assert.deepEqual(calls, ['sandbox']);
    menus.home();
    byId.home.all((node) => node.tag === 'button' && /Settings/.test(node.text))[0].onclick();
    buttons('Level Mode')[0].onclick();
    assert.equal(byId['stages-screen'].hidden, false, 'Level Mode opens the stage list');
    // Its Back goes to Settings, where it was opened from, not home.
    byId['stages-screen'].all((node) => node.tag === 'button' && node.className === 'back')[0].onclick();
    assert.equal(byId['settings-screen'].hidden, false, 'Back from Level Mode lands on Settings');
  });
});
