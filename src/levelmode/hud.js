// Level mode, the player's part of the screen (styled under "Level Mode: the player" in fightui.css):
//  - the context pill, bottom centre above the controls: shown only where something can be done and no
//    enemy is near; an icon, a word, and E for the key;
//  - the item row, top left: a bandage and a tonic, each a button with its count and its key (1, 2);
//  - the action bar, over the pill's place, while a bandage goes on or a harness is changed;
//  - a toast line for what just happened (the look hint under the clock makes way while it shows: the two share the top);
//  - the boss's bar (story.js) kept at his health, while he is in the fight;
//  - the kit button beside them (I): a sheet of what the player wears, its card and charts (setcard.js), over the fight;
//  - the team (teamview.js): the comrades' names and health above the player's card, a pip over each one's head;
//  - which parts of the fight's screen the stage goes without (its `hud`: LEVEL_HUD.parts), on the page as data-hud-off.
// Plain DOM over the fight; nothing here knows the physics beyond level.js's answers.

import { bossStatus, contextFor, interact, useItem } from './level.js';
import { bossBar, storyBusy } from './story.js';
import { createTeamView } from './teamview.js';
import { wornCard } from '../outfits.js';
import { setCardElement } from '../setcard.js';
import { getLang, onLangChange, t, tname } from '../i18n.js';

export const LEVEL_HUD = {
  // The toast stays this long (s).
  toastSeconds: 2.6,
  // The keys: E the context button, 1 a bandage, 2 a tonic.
  keys: { context: 'e', bandage: '1', tonic: '2', kit: 'i' },
  // The parts of the screen a stage may go without (its `hud`, levelmode/stage.js), each shown unless the stage turns it off: a stage
  // whose player is no fighter (the Last Night's starving civilian) shows only what he uses. A part off is not drawn (fightui.css,
  // under "a stage's parts"); its keys stay bound (the body can still throw its weak punch).
  //   combat  the fighting controls: Guard, Lock, Jump, Step out, the Action button, the attack controls (fightui/) and their switch
  //           in the footer, the art, sidearm and horse buttons, the marker over the man he is on, the adrenaline line, the deflect's flash
  //   timer   the run's clock at the top
  //   items   the item row at the top left (a bandage, a tonic, the kit)
  parts: { combat: true, timer: true, items: true },
};

/** The parts a stage turns off (LEVEL_HUD.parts, its `hud` laid over them), by name, as the page's data-hud-off says them: '' for none. */
export function levelHudOff(stage) {
  const parts = { ...LEVEL_HUD.parts, ...(stage?.hud ?? {}) };
  return Object.keys(parts).filter((part) => !parts[part]).join(' ');
}

// Each icon: plain strokes in the control's colour (16 px).
const LEVEL_ICONS = {
  hand: '<path d="M5 8V3.5a1 1 0 012 0V7m0-2.5a1 1 0 012 0V8m0-2a1 1 0 012 0v4c0 2.5-2 4.5-4.5 4.5S4.5 13 3.5 11L2 8.5a1 1 0 011.5-.8L5 9"/>',
  bandage: '<rect x="1.5" y="5.5" width="13" height="5" rx="2.5"/><path d="M8 5.5v5M5.5 8h5"/>',
  tonic: '<path d="M6 2h4M7 2v4L3.5 13a1 1 0 00.9 1.4h7.2a1 1 0 00.9-1.4L9 6V2"/><path d="M5 10h6"/>',
  key: '<circle cx="4.8" cy="8" r="2.6"/><path d="M7.4 8H14M12 8v2.5M10 8v1.6"/>',
  note: '<path d="M3.5 1.5h6l3 3v10h-9z"/><path d="M6 8h4.5M6 11h4.5"/>',
  lever: '<path d="M3.5 14h9M8 14V6.5l3.5-3.5"/><circle cx="12" cy="2.8" r="1.3"/>',
  gate: '<path d="M3 14.5V2.5M8 14.5V2.5M13 14.5V2.5M1.5 6h13M1.5 11h13"/>',
  lock: '<rect x="3.5" y="7" width="9" height="7" rx="1"/><path d="M5.5 7V5a2.5 2.5 0 015 0v2"/>',
  ladder: '<path d="M5 1.5v13M11 1.5v13M5 4.5h6M5 8h6M5 11.5h6"/>',
  rest: '<path d="M8 1.5c1 3 4 4 4 8a4 4 0 01-8 0c0-2 1-3 2-4 0 1 1 2 2 2 0-2-1-4 0-6z"/>',
  weapon: '<path d="M3 13l8-8M10 3.5l2.5-1.5-1.5 2.5zM4.5 10.5l2 2M2 14l2.5-2.5"/>',
  shield: '<path d="M8 2l5 2v4c0 3-2.5 5-5 6-2.5-1-5-3-5-6V4z"/>',
  outfit: '<path d="M5.5 2L2 4l1.5 3L5 6.2V14h6V6.2L12.5 7 14 4l-3.5-2c-.4 1.2-1.4 1.8-2.5 1.8S5.9 3.2 5.5 2z"/>',
};
const levelIcon = (name) => `<svg class="lv-icon" viewBox="0 0 16 16" aria-hidden="true">${LEVEL_ICONS[name] ?? LEVEL_ICONS.hand}</svg>`;

const levelElement = (tag, className, html = '') => Object.assign(document.createElement(tag), { className, innerHTML: html });

/**
 * Put the level's controls in `root` (the fight's, so they show only while the fight does). `hooks`:
 * world(), active() (a stage run is being played), now() (s), camera() (the scene's, for the pips), act(action) (an item or the
 * thing at hand used through the simulation's actions, sim.js applyAction: recorded; without it, used directly). Returns { update, reset, toast, destroy }.
 */
export function installLevelHud(root, hooks) {
  const pill = root.appendChild(levelElement('button', 'lv-context', `${levelIcon('hand')}<span class="lv-label"></span><kbd>E</kbd>`));
  pill.type = 'button';
  pill.hidden = true;
  const items = root.appendChild(levelElement('div', 'lv-items'));
  items.hidden = true;
  const buttons = Object.fromEntries(['bandage', 'tonic'].map((kind) => {
    const button = items.appendChild(levelElement('button', 'lv-item', `${levelIcon(kind)}<b class="lv-count"></b><kbd>${LEVEL_HUD.keys[kind]}</kbd>`));
    button.type = 'button';
    button.dataset.item = kind;
    button.setAttribute('aria-label', t(kind === 'bandage' ? 'level.bandage' : 'level.tonic'));
    button.addEventListener('pointerdown', (press) => {
      press.preventDefault();
      press.stopPropagation();
      if (!hooks.active()) return;
      if (hooks.act) hooks.act({ kind: 'item', item: kind });
      else useItem(hooks.world(), kind);
    });
    return [kind, button];
  }));
  // What he wears, its card (setcard.js): opened from the item row, closed by a tap anywhere on it.
  const kitButton = items.appendChild(levelElement('button', 'lv-item', `${levelIcon('outfit')}<kbd>${LEVEL_HUD.keys.kit.toUpperCase()}</kbd>`));
  kitButton.type = 'button';
  kitButton.dataset.item = 'kit';
  kitButton.setAttribute('aria-label', t('level.yourKit'));
  const sheet = root.appendChild(levelElement('div', 'lv-kit'));
  sheet.hidden = true;
  const toggleKit = () => {
    if (!sheet.hidden) { sheet.hidden = true; return; }
    const me = hooks.world()?.fighters?.[0];
    if (!me?.body?.inputs) return;
    const card = setCardElement(wornCard(me.body.inputs, me.body.bodyMassKg ?? 75), null);
    card.querySelector('.set-portrait').remove();
    card.classList.add('lv-kit-card');
    sheet.replaceChildren(levelElement('b', 'lv-kit-title', t('level.yourKit')), card, levelElement('span', 'lv-kit-close', t('level.tapToClose')));
    sheet.hidden = false;
  };
  kitButton.addEventListener('pointerdown', (press) => {
    press.preventDefault();
    press.stopPropagation();
    if (hooks.active()) toggleKit();
  });
  sheet.addEventListener('pointerdown', (press) => {
    press.preventDefault();
    press.stopPropagation();
    sheet.hidden = true;
  });
  const bar = root.appendChild(levelElement('div', 'lv-action', '<span class="lv-action-label"></span><i><b></b></i>'));
  bar.hidden = true;
  const team = createTeamView(root, hooks);
  // A language switch while the HUD is up: its fixed words again (the rest is redrawn as it changes).
  const offLang = onLangChange(() => {
    for (const [kind, button] of Object.entries(buttons)) button.setAttribute('aria-label', t(kind === 'bandage' ? 'level.bandage' : 'level.tonic'));
    kitButton.setAttribute('aria-label', t('level.yourKit'));
    sheet.hidden = true;
  });
  const toastLine = root.appendChild(levelElement('div', 'lv-toast'));
  toastLine.hidden = true;
  let toastUntil = -Infinity;
  let shown = null;
  let bossShown = false;

  pill.addEventListener('pointerdown', (press) => {
    press.preventDefault();
    press.stopPropagation();
    if (!hooks.active()) return;
    navigator.vibrate?.(10);
    if (hooks.act) hooks.act({ kind: 'interact' });
    else interact(hooks.world());
  });
  for (const kind of ['contextmenu', 'dblclick']) for (const control of [pill, ...Object.values(buttons)]) control.addEventListener(kind, (event) => event.preventDefault());

  // The keys, taken first (the attack buttons also use 1 and 2): only while a stage run is on, and no card is up.
  const onKey = (event) => {
    if (event.repeat || event.metaKey || event.ctrlKey || event.altKey || !hooks.active() || storyBusy() || event.target.closest?.('input, select, textarea')) return;
    const key = event.key.toLowerCase();
    const world = hooks.world();
    if (key === LEVEL_HUD.keys.bandage || key === LEVEL_HUD.keys.tonic) {
      event.preventDefault();
      event.stopImmediatePropagation();
      const item = key === LEVEL_HUD.keys.bandage ? 'bandage' : 'tonic';
      if (hooks.act) hooks.act({ kind: 'item', item });
      else useItem(world, item);
    } else if (key === LEVEL_HUD.keys.kit) {
      event.preventDefault();
      event.stopImmediatePropagation();
      toggleKit();
    } else if (key === LEVEL_HUD.keys.context && contextFor(world)) {
      // Only with something to do: otherwise E is the parry key as ever.
      event.preventDefault();
      event.stopImmediatePropagation();
      if (hooks.act) hooks.act({ kind: 'interact' });
      else interact(world);
    }
  };
  window.addEventListener('keydown', onKey, true);

  // (Words from the stage's data come English and are put into the language here, at the screen: i18n.js tname.)
  function toast(text) {
    toastLine.textContent = tname(text);
    toastLine.hidden = false;
    toastLine.classList.remove('lv-toast-in');
    void toastLine.offsetWidth;
    toastLine.classList.add('lv-toast-in');
    toastUntil = hooks.now() + LEVEL_HUD.toastSeconds;
  }

  /** The parts its stage turns off, on the page for the stylesheet (the clock and the footer are outside `root`); written only when they change. */
  function showParts(off) {
    if ((document.body.dataset.hudOff ?? '') === off) return;
    if (off) document.body.dataset.hudOff = off;
    else delete document.body.dataset.hudOff;
  }

  function update() {
    const world = hooks.world();
    const on = hooks.active() && Boolean(world?.stage?.level);
    // (Kept while the stage's world is up, paused or between cards, not only while it is played.)
    showParts(levelHudOff(world?.stage?.level ? world.stage.def : null));
    team.update();
    if (!on) {
      if (pill.hidden === false || items.hidden === false || bar.hidden === false) reset();
      return;
    }
    const level = world.stage.level;
    items.hidden = false;
    for (const [kind, button] of Object.entries(buttons)) {
      const count = level.inventory[kind] ?? 0;
      button.querySelector('.lv-count').textContent = `×${count}`;
      button.classList.toggle('empty', count === 0);
    }
    const action = level.action;
    bar.hidden = !action;
    if (action) {
      bar.querySelector('.lv-action-label').textContent = tname(action.label);
      bar.querySelector('b').style.width = `${Math.round(Math.min(1, action.t / action.seconds) * 100)}%`;
    }
    const choice = action || level.dying ? null : contextFor(world);
    pill.hidden = !choice;
    // (Keyed by the language and the word too: a switch mid-run redraws the pill.)
    if (choice && `${choice.id}|${getLang()}|${choice.label}` !== shown) {
      shown = `${choice.id}|${getLang()}|${choice.label}`;
      pill.querySelector('.lv-label').textContent = tname(choice.label);
      pill.querySelector('.lv-icon').outerHTML = levelIcon(choice.icon);
      pill.classList.toggle('disabled', Boolean(choice.disabled));
    }
    if (!choice) shown = null;
    if (toastLine.hidden === false && hooks.now() > toastUntil) toastLine.hidden = true;
    const boss = bossStatus(world);
    // (The bar of a boss who is out stays only if it was up: it empties and fades, and the cutscene's title takes over.)
    if (boss.show && !bossShown && !boss.felled) {
      bossBar.show(tname(boss.name), tname(boss.title));
      bossShown = true;
    } else if (!boss.show && bossShown) {
      bossBar.hide();
      bossShown = false;
    }
    if (bossShown) {
      if (boss.felled) bossBar.fell();
      else bossBar.set(boss.fraction);
    }
  }

  function reset() {
    team.reset();
    pill.hidden = true;
    items.hidden = true;
    sheet.hidden = true;
    bar.hidden = true;
    toastLine.hidden = true;
    shown = null;
    if (bossShown) {
      bossBar.hide();
      bossShown = false;
    }
  }

  return { update, reset, toast, destroy: () => { offLang(); window.removeEventListener('keydown', onKey, true); team.destroy(); showParts(''); for (const node of [pill, items, bar, toastLine]) node.remove(); } };
}
