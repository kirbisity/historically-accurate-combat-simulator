// The fight's controls on screen, for a finger or a mouse: the game surface
// (the movement stick, a fixed pad low at the left drawn faintly at rest: a
// drag begun on it moves; a drag begun anywhere else turns the view, two
// fingers there zoom; a mouse's right button always turns the view; press
// and hold to shove, or to hold down a man on the floor), the attack controls
// the player chose (fightui/: a tap on his man himself where to hit, or a
// button for each kind of blow, with the name of each attack he makes and how
// it went), a big Guard button with Crawl (or Stand) under it, Lock to the
// left of the two (low, under the right thumb), Jump over the Guard, one
// special button in a fixed place, the weapon art's own
// button (shown while the art is charged, weaponarts.js), and the fight-mode
// HUD (the player's status low down, his man's over his head); in a battle,
// a small column of orders to his men at the top left (fightui/command.js).
// Only this surface takes the browser's gestures from it: menus and text
// elsewhere stay selectable and scroll as usual.

import { P } from './body.js';
import { hurtShare } from './ai.js';
import { paintHealth } from './healthbar.js';
import { ACTIONS, askExecution, CONTROL, contextAction, crawlReady, horseAction, lockCandidate, moveName, toggleCrawl } from './control.js';
import { createRecognizer, stickZone } from './gesture.js';
import { inFight, jumpNow, opponentFor, point, reachOf, sidearmSwapReady } from './physics.js';
import { fightUiInstall } from './fightui/index.js';
import { FIGHT_UI_CONTROL_ICONS } from './fightui/icons.js';
import { fightUiCommandBar } from './fightui/command.js';
import { paintStamina } from './overdraftview.js';
import { paintAfflictions } from './afflictview.js';
import { ARTS, artBlocked, artLabel, artPrimed } from './weaponarts.js';
import { throwableOf } from './physics/throwable.js';
import { deflectWindow, deflectsWith, guardHold } from './physics/deflect.js';
import { bleedingFast } from './maiming.js';
import { horseHealth } from './physics/mounted.js';
import { getLang, t, tname } from './i18n.js';
import { uiIconHtml, uiIconMarkup } from './uiicons.js';
import { emblemHtml } from './emblems.js';
import { isCommander } from './battlegeneral.js';

// A button's mark by the name of its drawn icon (uiicons.js): set again only when the name changes (this is asked every frame).
// With no drawing of that name, `plain` (a typographic mark) or nothing.
const drawMark = (node, name, plain = '') => {
  if (node.dataset.drawn === name) return;
  node.dataset.drawn = name;
  const drawn = uiIconMarkup(name);
  if (drawn) node.innerHTML = drawn;
  else node.textContent = plain;
};

export const TOUCH = {
  // A tap's line of sight passing within this (m) of a man's body is aimed at him.
  manWithin: 0.35,
  // Otherwise it strikes the air this share of his reach before him, where the line of sight crosses it.
  airReach: 0.9,
  // A press on the guard shorter than this (s) is a tap: an evasion, not a block.
  guardTap: 0.18,
  // The marker over his man fades to this, this long (s) after anything last happened to either.
  markerIdle: 0.3,
  markerAwake: 2.5,
  // The ring where a tap or press landed fades over this (s).
  markSeconds: 0.35,
  // rad the view turns for each px dragged, across and up.
  lookYaw: 0.008,
  lookPitch: 0.005,
  // The man's attack, small over his head, this long (s).
  incomingSeconds: 0.7,
  // The look and move hints fade this long (s) after both have been used.
  hintFade: 1.5,
};

const uiElement = (tag, className, text) => Object.assign(document.createElement(tag), { className, ...(text ? { textContent: text } : {}) });

/**
 * Put the fight's controls in `root`. `hooks`: world(), player(), orders(),
 * project([x, y, z]) → [px, py, inFront], ray(px, py) → { origin, dir } (the
 * line of sight through a point on the screen), floorAxes() → { ahead, right }
 * (the camera's on the floor), now() (s), marks() (the marks of a blow in the
 * fight: fightui/marker.js), order(kind) (an order to his side: command.js), act(action) (a change to the world between
 * steps, the crawl's, through the simulation's actions: sim.js applyAction, recorded). Returns { update, setActive, reset, ... }.
 */
export function installFightControls(root, hooks) {
  const surface = root.appendChild(uiElement('div', 'touch-surface'));
  surface.setAttribute('aria-label', t('touch.surface'));
  surface.dataset.i18nAria = 'touch.surface';
  // The movement stick: a fixed pad, low at the left, its ring and knob drawn faintly at rest.
  const stick = root.appendChild(uiElement('div', 'stick'));
  stick.setAttribute('aria-hidden', 'true');
  const knob = stick.appendChild(uiElement('i', 'knob'));
  const stickPad = () => {
    const box = stick.getBoundingClientRect();
    return box.width > 0 ? { centre: [box.left + box.width / 2, box.top + box.height / 2], radius: box.width / 2 } : null;
  };
  const gestures = createRecognizer(undefined, {
    zoneOf: (at) => {
      const pad = stickPad();
      return pad ? stickZone(at, pad.centre, pad.radius) : 'look';
    },
    stickPad,
  });
  // What the stick and the rest of the screen do, named faintly until each has been used.
  const hints = root.appendChild(uiElement('div', 'zone-hints'));
  hints.setAttribute('aria-hidden', 'true');
  hints.innerHTML = '<span class="look"></span>';
  const hintOf = { look: hints.querySelector('.look'), move: stick.appendChild(uiElement('span', 'move')) };
  const used = { look: false, move: false, at: null };
  const mark = root.appendChild(uiElement('div', 'tap-mark'));
  mark.hidden = true;
  const guard = root.appendChild(uiElement('button', 'fight-button guard-button'));
  guard.innerHTML = `<b>${uiIconMarkup('shield') ?? ''}</b><span data-i18n="touch.guard">${t('touch.guard')}</span>`;
  const action = root.appendChild(uiElement('button', 'fight-button action-button'));
  action.innerHTML = '<b></b><span></span>';
  // The weapon art's own button (weaponarts.js): shown, glowing, from the moment the art is charged until it is made; dimmed
  // (and saying why, small) while he has not the stamina for it.
  const art = root.appendChild(uiElement('button', 'fight-button art-button'));
  art.innerHTML = `<b>✦</b><span class="label">${t('touch.art')}</span><span class="why"></span><kbd>P</kbd>`;
  art.hidden = true;
  // The sidearm (the bow slung for it, and back: physics.js swapSidearm) and the horse (down from it, up onto one beside him:
  // physics/mounted.js): small, beside the right-hand stack, there only while they can be pressed.
  const swap = root.appendChild(uiElement('button', 'fight-button swap-button'));
  swap.innerHTML = '<b></b><span class="label">Sidearm</span><kbd>.</kbd>';
  drawMark(swap.querySelector('b'), 'blade');
  swap.hidden = true;
  const horseButton = root.appendChild(uiElement('button', 'fight-button horse-button'));
  horseButton.innerHTML = `<b>${uiIconMarkup('horse') ?? ''}</b><span class="label">Dismount</span><kbd>/</kbd>`;
  horseButton.hidden = true;
  const lock = root.appendChild(uiElement('button', 'fight-button lock-button'));
  lock.innerHTML = `<b>${FIGHT_UI_CONTROL_ICONS.lock}</b><span class="label">Lock</span><span class="who"></span><kbd>Tab</kbd>`;
  lock.setAttribute('aria-label', t('touch.lockOn'));
  // Jump (over the Guard) and Crawl (under it; Stand while he crawls: the one button both ways): round, in the right-hand stack.
  const jump = root.appendChild(uiElement('button', 'fight-button jump-button'));
  jump.innerHTML = `<b>${FIGHT_UI_CONTROL_ICONS.jump}</b><span data-i18n="touch.jump">${t('touch.jump')}</span><kbd>Space</kbd>`;
  jump.setAttribute('aria-label', t('touch.jump'));
  jump.dataset.i18nAria = 'touch.jump';
  // Step out (beside the stick, under the left thumb): the body taken out of the blow's way, off its line or back out of its
  // arc (control.js evasionFor), for a blow too heavy to stop; a deflect is the Guard's.
  const stepOut = root.appendChild(uiElement('button', 'fight-button step-button'));
  stepOut.innerHTML = `<b>${FIGHT_UI_CONTROL_ICONS.stepOut}</b><span data-i18n="touch.stepOut">${t('touch.stepOut')}</span><kbd>E</kbd>`;
  stepOut.setAttribute('aria-label', t('touch.stepOut'));
  stepOut.dataset.i18nAria = 'touch.stepOut';
  const crawl = root.appendChild(uiElement('button', 'fight-button crawl-button'));
  crawl.innerHTML = `<b>${FIGHT_UI_CONTROL_ICONS.crawl}</b><span class="label">Crawl</span><kbd>C</kbd>`;
  crawl.setAttribute('aria-label', t('touch.crawl'));
  crawl.dataset.i18nAria = 'touch.crawl';
  const status = root.appendChild(uiElement('div', 'player-status'));
  status.innerHTML = `<div class="top"><span class="name"></span><span class="gen" hidden><span class="gen-mark">${uiIconHtml('crown')}</span><span></span></span><span class="tag"></span></div><div class="bar health"><i></i><b class="due" hidden></b></div><div class="bar stamina"><i></i></div><div class="bar nausea" hidden data-i18n-title="page.nausea" title="${t('page.nausea')}"><i></i></div><div class="bar chill" hidden data-i18n-title="page.chill" title="${t('page.chill')}"><i></i></div><div class="bar adrenaline" data-i18n-title="touch.adrenaline" title="${t('touch.adrenaline')}"><i></i></div><div class="horse-row" hidden title="${t('touch.horse')}">${uiIconHtml('horse', 'glyph')}<div class="bar horse-bar"><i></i></div></div><div class="bar horse-wind" hidden data-i18n-title="touch.horseWind" title="${t('touch.horseWind')}"><i></i></div>`;
  // Adrenaline: a hair-thin line under stamina, a tick where his weapon's art comes within reach (weaponarts.js ARTS.ready).
  status.querySelector('.adrenaline').style.setProperty('--ready', `${ARTS.ready * 100}%`);
  const marker = root.appendChild(uiElement('div', 'target-marker'));
  marker.innerHTML = `<span class="incoming"></span><span class="name"></span><div class="bar health"><i></i></div><div class="horse-row" hidden title="${t('touch.horse')}">${uiIconHtml('horse', 'glyph')}<div class="bar horse-bar"><i></i></div></div>`;
  let incoming = null;
  const touches = new Map();
  let stickId = null;
  let guardDown = null;
  let lastAction = null;
  // The language the words set on a change were set in, and whether the hints speak to a mouse.
  let labelledIn = getLang();
  let hintMouse = false;
  let markAt = -Infinity;
  const awake = new Map();
  let active = false;
  // The attack controls (fightui/): tapping his man himself, or the buttons, as the player chose.
  const fightUi = fightUiInstall(root, hooks);
  // Orders to his side, in a battle (fightui/command.js).
  const commandBar = fightUiCommandBar(root, hooks);

  /**
   * The place in the world a point on the screen means: on a man if the line
   * of sight passes by his body, else in the air at striking distance before
   * the player, where the line of sight crosses it.
   */
  function aimAt(x, y) {
    const world = hooks.world();
    const me = hooks.player();
    const { origin, dir } = hooks.ray(x, y);
    let best = null;
    let bestDistance = TOUCH.manWithin;
    for (const other of world?.fighters ?? []) {
      if (!me || other === me || !inFight(other)) continue;
      const near = rayToSegment(origin, dir, point(other.x, P.pelvis), point(other.x, P.head));
      if (near.distance < bestDistance) {
        bestDistance = near.distance;
        best = near.onSegment;
      }
    }
    if (best) return best;
    // The air before him: where the line of sight comes within his reach of him, at its far side.
    const hips = point(me.x, P.pelvis);
    const radius = reachOf(me) * TOUCH.airReach;
    const flat = [dir[0], dir[2]];
    const flatLength = Math.hypot(flat[0], flat[1]) || 1e-6;
    const unit = [flat[0] / flatLength, flat[1] / flatLength];
    const along = (hips[0] - origin[0]) * unit[0] + (hips[2] - origin[2]) * unit[1];
    const across = Math.hypot(origin[0] + unit[0] * along - hips[0], origin[2] + unit[1] * along - hips[2]);
    const beyond = Math.sqrt(Math.max(0, radius * radius - across * across));
    const run = Math.max(0, along + beyond) / flatLength;
    const at = [origin[0] + dir[0] * run, origin[1] + dir[1] * run, origin[2] + dir[2] * run];
    // A tap off past the edge of his reach is still struck within it.
    const off = [at[0] - hips[0], at[2] - hips[2]];
    const offLength = Math.hypot(off[0], off[1]) || 1;
    const scale = Math.min(1, radius / offLength);
    const top = me.x[P.head * 3 + 1] + 0.1;
    return [hips[0] + off[0] * scale, Math.max(0.15, Math.min(top, at[1])), hips[2] + off[1] * scale];
  }

  /** The stick's screen way, as a way on the floor: up the screen is where the camera looks. */
  function floorWay(dx, dy) {
    const { ahead, right } = hooks.floorAxes();
    const way = [right[0] * dx - ahead[0] * dy, right[1] * dx - ahead[1] * dy];
    const length = Math.hypot(way[0], way[1]) || 1;
    return [way[0] / length, way[1] / length];
  }

  function showMark(at, kind) {
    mark.hidden = false;
    mark.className = `tap-mark ${kind}`;
    mark.style.transform = `translate(${at[0]}px, ${at[1]}px) translate(-50%, -50%)`;
    markAt = hooks.now();
  }

  const signal = (kind, detail) => hooks.signal?.(kind, detail);

  function handle(events) {
    const orders = hooks.orders();
    const world = hooks.world();
    for (const event of events) {
      if (event.type === 'stick') {
        if (stickId === null) stickId = event.id;
        if (stickId !== event.id) continue;
        orders.stick = event.amount > 0 ? { dir: floorWay(event.dx, event.dy), amount: event.amount } : null;
        showStick(event);
        markUsed('move');
        signal('move', event.amount);
      } else if (event.type === 'look') {
        hooks.look?.(event.dx * TOUCH.lookYaw, event.dy * TOUCH.lookPitch);
        markUsed('look');
        signal('look', Math.abs(event.dx * TOUCH.lookYaw) + Math.abs(event.dy * TOUCH.lookPitch));
      } else if (event.type === 'zoom') {
        hooks.zoom?.(event.ratio);
        signal('zoom', event.ratio);
      } else if (event.type === 'stickEnd') {
        if (stickId !== event.id) continue;
        stickId = null;
        orders.stick = null;
        restStick();
      } else if (event.type === 'tap') {
        // (With a man broken open before him by his big deflect, a tap anywhere is the execution, on the man or off him: the
        // view closing in and shaking with the slow motion moves him under the finger. Else, with Body, a tap on his man strikes there.)
        if (!(world && hooks.player() && askExecution(world, hooks.player(), orders))) fightUi.tap(event);
        const target = orders.lock ?? foeFor(world, hooks.player())?.id;
        if (target !== undefined && target !== null) awake.set(target, hooks.now());
      } else if (event.type === 'hold') {
        const aim = aimAt(event.at[0], event.at[1]);
        (orders.holds ??= []).push(aim);
        showMark(event.at, 'press');
        navigator.vibrate?.(12);
        wakeNear(aim);
        signal('hold');
      }
    }
  }

  /** The stick or the look has been used: once both have, the hints fade. */
  function markUsed(zone) {
    if (used[zone]) return;
    used[zone] = true;
    hintOf[zone].classList.add('used');
    if (used.look && used.move) used.at = hooks.now();
  }

  /** The hints in the words of the hand in use: a finger, or a mouse and keys. */
  function wordHints(mouse) {
    hintMouse = mouse;
    hintOf.look.textContent = mouse ? t('touch.lookMouse') : t('touch.lookTouch');
    hintOf.move.textContent = mouse ? 'WASD' : t('touch.moveTouch');
  }

  /** The knob follows the thumb, out to the ring. */
  function showStick(event) {
    const radius = stick.offsetWidth / 2 || 1;
    const length = Math.hypot(event.dx, event.dy) || 1;
    const reach = Math.min(radius, length);
    knob.style.transform = `translate(${(event.dx / length) * reach}px, ${(event.dy / length) * reach}px)`;
    stick.classList.add('held');
    stick.classList.toggle('running', event.amount >= CONTROL.stick.runFrom);
  }

  /** Let go: the knob back in the middle, the pad faint again. */
  function restStick() {
    knob.style.transform = '';
    stick.classList.remove('held', 'running');
  }

  // The surface's own touches: captured, so a finger that strays over a button or off the edge keeps its gesture.
  surface.addEventListener('pointerdown', (press) => {
    if (!active) return;
    press.preventDefault();
    capture(surface, press.pointerId);
    touches.set(press.pointerId, true);
    setDevice(press.pointerType === 'mouse' ? 'mouse' : 'touch');
    // The right (or middle) button turns the view wherever it is pressed; it never strikes.
    const at = [press.clientX, press.clientY];
    handle(press.button > 0 ? gestures.down(press.pointerId, at, hooks.now(), 'look') : gestures.down(press.pointerId, at, hooks.now()));
    if (press.button > 0) rightButtons.add(press.pointerId);
  });
  const rightButtons = new Set();
  // The wheel zooms.
  surface.addEventListener('wheel', (wheel) => {
    if (!active) return;
    wheel.preventDefault();
    hooks.zoom?.(Math.exp(-wheel.deltaY * 0.001));
  }, { passive: false });
  surface.addEventListener('pointermove', (move) => {
    if (!touches.has(move.pointerId)) return;
    handle(gestures.move(move.pointerId, [move.clientX, move.clientY]));
  });
  surface.addEventListener('pointerup', (up) => {
    if (!touches.has(up.pointerId)) return;
    touches.delete(up.pointerId);
    const events = gestures.up(up.pointerId, [up.clientX, up.clientY], hooks.now());
    // A right-button click is not a tap: only its drag counts.
    const right = rightButtons.delete(up.pointerId);
    handle(right ? events.filter((event) => event.type !== 'tap' && event.type !== 'hold') : events);
  });
  const drop = (cancel) => {
    if (!touches.has(cancel.pointerId)) return;
    touches.delete(cancel.pointerId);
    handle(gestures.cancel(cancel.pointerId));
  };
  surface.addEventListener('pointercancel', drop);
  surface.addEventListener('lostpointercapture', drop);
  // No callout, selection, context menu or page zoom from the fight.
  for (const kind of ['contextmenu', 'selectstart', 'dragstart', 'gesturestart', 'dblclick']) {
    for (const target of [surface, guard, action, art, swap, horseButton, lock, jump, stepOut, crawl]) target.addEventListener(kind, (event) => event.preventDefault());
  }

  // Guard: held, the block; tapped, an evasion. With a weapon in hand it is the deflect (physics/deflect.js): up from the
  // moment it is pressed (the window starts there), and a tap is a deflect, not an evasion.
  guard.addEventListener('pointerdown', (press) => {
    if (!active) return;
    press.preventDefault();
    capture(guard, press.pointerId);
    guardDown = { id: press.pointerId, at: hooks.now() };
    if (deflectsWith(hooks.player())) hooks.orders().guard = true;
    guard.classList.add('on');
  });
  const guardUp = (up, cancelled) => {
    if (!guardDown || guardDown.id !== up.pointerId) return;
    const orders = hooks.orders();
    if (!cancelled && hooks.now() - guardDown.at < TOUCH.guardTap && !deflectsWith(hooks.player())) {
      (orders.evasions ??= []).push(1);
      signal('evade');
    }
    orders.guard = false;
    guardDown = null;
    guard.classList.remove('on');
  };
  guard.addEventListener('pointerup', (up) => guardUp(up, false));
  guard.addEventListener('pointercancel', (up) => guardUp(up, true));

  action.addEventListener('pointerdown', (press) => {
    press.preventDefault();
    if (!active || !lastAction) return;
    (hooks.orders().actions ??= []).push(lastAction);
    navigator.vibrate?.(10);
    signal('action', lastAction);
  });
  // The art: asked for with the orders (control.js directFighter keeps it a moment if he is still busy).
  art.addEventListener('pointerdown', (press) => {
    press.preventDefault();
    if (!active || art.hidden) return;
    askArt();
    navigator.vibrate?.(18);
  });
  // Lock: on the man he is on (the nearest), or off.
  lock.addEventListener('pointerdown', (press) => {
    press.preventDefault();
    if (!active) return;
    toggleLock();
    navigator.vibrate?.(15);
  });

  // Jump: a press is a jump (as Space), if his body can (physics/jump.js; the button dims when not).
  jump.addEventListener('pointerdown', (press) => {
    press.preventDefault();
    if (!active) return;
    askJump();
    navigator.vibrate?.(12);
  });
  // Step out: a press is an evasion (as E), the same as a tap of the Guard without a weapon in hand.
  stepOut.addEventListener('pointerdown', (press) => {
    press.preventDefault();
    if (!active) return;
    askStepOut();
    navigator.vibrate?.(12);
  });
  // Crawl: down on his knees, or up again (as C); not while locked on.
  crawl.addEventListener('pointerdown', (press) => {
    press.preventDefault();
    if (!active) return;
    pressCrawl();
    navigator.vibrate?.(12);
  });

  // The sidearm and the horse: asked for with the orders, as the art is.
  swap.addEventListener('pointerdown', (press) => {
    press.preventDefault();
    if (active && !swap.hidden) askKit('swapWeapon');
  });
  horseButton.addEventListener('pointerdown', (press) => {
    press.preventDefault();
    const name = horseAction(hooks.world(), hooks.player());
    if (active && name) askKit(name);
  });

  /** The sidearm or the horse asked for (their buttons, or . and /): carried out with the orders (control.js doAction). */
  function askKit(name) {
    if (!name) return false;
    (hooks.orders().actions ??= []).push(name);
    signal('action', name);
    navigator.vibrate?.(12);
    return true;
  }

  /** His weapon's art asked for (its button, or P): carried out with the orders, if it is charged (weaponarts.js). */
  function askArt() {
    const me = hooks.player();
    if (!me || !artPrimed(me)) return false;
    (hooks.orders().actions ??= []).push('art');
    signal('action', 'art');
    return true;
  }

  /** A step out of the blow's way asked for (the button or E): carried out with the orders (control.js defend). */
  function askStepOut() {
    hooks.orders().stepOut = true;
    signal('evade');
  }

  /** A jump asked for (the button or Space): carried out with the orders (control.js directFighter). */
  function askJump() {
    hooks.orders().jump = true;
    signal('jump');
  }

  /** Down to crawl, or up (the button or C): control.js toggleCrawl, which refuses while locked on. */
  function pressCrawl() {
    const me = hooks.player();
    const world = hooks.world();
    if (!me || !world) return false;
    const was = Boolean(me.crawling);
    const done = hooks.act ? hooks.act({ kind: 'crawl', fighter: me.id }) : toggleCrawl(world, me, hooks.orders());
    if (done) signal(was ? 'stand' : 'crawl');
    return done;
  }

  // The man he is on: the nearest foe, or whoever the page says (a stage run: only one near or aware of him).
  const foeFor = (world, me) => (hooks.opponent ? hooks.opponent(world, me) : opponentFor(world, me));

  /** Lock on the man he is on (the nearest), or let go. */
  function toggleLock() {
    const orders = hooks.orders();
    if (orders.lock !== null) {
      orders.lock = null;
      signal('unlock');
      return;
    }
    // The man he is on; with none, whoever is nearest, enemy or not (a civilian, a prisoner, a team-mate): Lock takes any man.
    const me = hooks.player();
    const target = lockCandidate(hooks.world(), me, foeFor(hooks.world(), me));
    if (!target) return;
    orders.lock = target.id;
    awake.set(target.id, hooks.now());
    signal('lock', target.id);
  }

  let device = null;
  /** The hand in use, for the words on screen: 'touch' or 'mouse' (a key pressed counts as the mouse). */
  function setDevice(kind) {
    if (kind === device) return;
    device = kind;
    root.dataset.device = kind;
    wordHints(kind === 'mouse');
    hooks.onDevice?.(kind);
  }
  setDevice(globalThis.matchMedia?.('(pointer: coarse)').matches ? 'touch' : 'mouse');

  /** The man's own attack, small over his head as it begins. */
  function callIncoming(target, now) {
    const punch = target.punch;
    const label = marker.querySelector('.incoming');
    if (punch && punch !== incoming?.punch && punch.spec?.kind === 'strike') {
      incoming = { punch, start: now };
      label.textContent = tname(moveName(punch.type).name);
      label.classList.add('show');
    }
    if (incoming && now - incoming.start > TOUCH.incomingSeconds) {
      label.classList.remove('show');
      incoming = null;
    }
  }

  /** Anything aimed near a man wakes his marker. */
  function wakeNear(at) {
    for (const other of hooks.world()?.fighters ?? []) if (Math.hypot(other.x[P.pelvis * 3] - at[0], other.x[P.pelvis * 3 + 2] - at[2]) < 1.2) awake.set(other.id, hooks.now());
  }

  /** Each frame: held touches age, the buttons and the HUD follow the fight. */
  function update() {
    if (!active) return;
    const now = hooks.now();
    handle(gestures.tick(now));
    if (now - markAt > TOUCH.markSeconds) mark.hidden = true;
    const faded = used.at !== null && now - used.at > TOUCH.hintFade;
    hints.classList.toggle('gone', faded);
    hintOf.move.classList.toggle('gone', faded);
    const world = hooks.world();
    const me = hooks.player();
    const orders = hooks.orders();
    if (!world || !me) return;
    fightUi.update();
    commandBar.update();
    if (guardDown && now - guardDown.at >= TOUCH.guardTap) orders.guard = true;
    // A man running does not guard (control.js): the button is greyed.
    guard.classList.toggle('blocked', Boolean(me.runMode));
    // Deflect with a weapon in hand, Guard with a shield or the fists; held, how much of the guard is left (guardHold): bright
    // in its window, fading as it is held, dark when his arms come down.
    const deflect = deflectsWith(me);
    if (guard.dataset.mode !== (deflect ? 'deflect' : 'guard')) {
      guard.dataset.mode = deflect ? 'deflect' : 'guard';
      const word = guard.querySelector('span');
      word.dataset.i18n = deflect ? 'touch.deflect' : 'touch.guard';
      word.textContent = t(word.dataset.i18n);
    }
    const holding = deflect && me.guardUp;
    guard.style.setProperty('--hold', holding ? guardHold(me, world.time).toFixed(2) : '1');
    guard.classList.toggle('holding', Boolean(holding));
    guard.classList.toggle('deflect-window', Boolean(holding && me.guardFresh && world.time - me.guardSince <= deflectWindow(me)));
    // The special button: one place, its label what it would do now.
    // A switch of language (src/i18n.js): the words that are set only on a change are set again.
    if (labelledIn !== getLang()) {
      labelledIn = getLang();
      lastAction = undefined;
      wordHints(hintMouse);
    }
    const name = contextAction(world, me);
    if (name !== lastAction) {
      lastAction = name;
      action.disabled = !name;
      action.classList.toggle('idle', !name);
      drawMark(action.querySelector('b'), name ? ACTIONS[name].icon : '', '·');
      action.querySelector('span').textContent = name ? t(`action.${name}`) : t('touch.action');
      // (Set for horse and up out of it say what they do: physics/setpoint.js.)
      action.title = name === 'brace' || name === 'unbrace' ? t(`action.${name}.tip`) : '';
    }
    // The art's own button: there while charged, named for his weapon's art; dimmed, with a word why, while winded.
    const charged = artPrimed(me);
    if (art.hidden === charged) art.hidden = !charged;
    if (charged) {
      const label = tname(artLabel(me, world));
      if (art.querySelector('.label').textContent !== label) art.querySelector('.label').textContent = label;
      const winded = artBlocked(me) === 'winded';
      // (A grenade carried has the button first: its own mark, no adrenaline asked: physics/throwable.js.)
      const grenade = Boolean(throwableOf(me));
      drawMark(art.querySelector('b'), grenade ? 'bomb' : '', '✦');
      art.classList.toggle('winded', winded);
      art.querySelector('.why').textContent = winded ? t('touch.winded') : '';
      art.setAttribute('aria-label', t(grenade ? 'touch.artThrow' : winded ? 'touch.artWinded' : 'touch.artReady', { label }));
    }
    // The sidearm button: while the bow can be slung for it (or taken up again); the horse button: while he can get down or up.
    const swapping = sidearmSwapReady(me);
    if (swap.hidden === swapping) swap.hidden = !swapping;
    if (swapping) {
      const label = me.stowed ? (me.stowed.weapon?.spec.label ? tname(me.stowed.weapon.spec.label) : t('touch.bow')) : t('touch.sidearm');
      if (swap.querySelector('.label').textContent !== label) swap.querySelector('.label').textContent = label;
      drawMark(swap.querySelector('b'), me.stowed ? 'bow' : 'blade');
    }
    const riding = horseAction(world, me);
    if (horseButton.hidden === Boolean(riding)) horseButton.hidden = !riding;
    if (riding) horseButton.querySelector('.label').textContent = t(`action.${riding}`);
    const locked = orders.lock !== null ? world.fighters[orders.lock] : null;
    // Lock: a target sight; locked, lit, saying so and on whom.
    lock.classList.toggle('on', Boolean(locked));
    const who = locked ? firstNameOf(locked) : '';
    const lockWord = locked ? t('touch.locked') : t('touch.lock');
    if (lock.querySelector('.who').textContent !== who || lock.querySelector('.label').textContent !== lockWord) {
      lock.querySelector('.label').textContent = lockWord;
      lock.querySelector('.who').textContent = who;
      lock.setAttribute('aria-label', locked ? t('touch.lockedOn', { who }) : t('touch.lockOn'));
    }
    // Crawl lit while he crawls, dimmed while it cannot be pressed (locked on, down, mounted); its word is what a press does.
    crawl.classList.toggle('on', Boolean(me.crawling));
    crawl.classList.toggle('blocked', !crawlReady(world, me, orders));
    crawl.querySelector('.label').textContent = me.crawling ? t('touch.stand') : t('touch.crawl');
    // Jump dimmed while he cannot (in the air, crawling, down, hurt, too weak, getting his legs back after a landing).
    const canJump = !jumpNow(world, me).blocked;
    jump.classList.toggle('blocked', !canJump);
    jump.classList.toggle('on', Boolean(me.jump || me.mount?.air));
    // Step out dimmed while he cannot (down, on a horse, carried on by a stroke that met nothing: physics.js overswing).
    stepOut.classList.toggle('blocked', me.state !== 'up' || Boolean(me.mount) || me.committed > 0);
    // The player's own status, compact, low down.
    status.querySelector('.name').textContent = firstNameOf(me);
    // (A great vessel open, a limb lost: maiming.js. The bar drains and pulses; BLEEDING when nothing else is to say.)
    const bleeding = bleedingFast(me);
    const tag = me.state === 'down' ? 'down' : me.pin ? 'holding' : me.dazed > 0 ? 'dazed' : me.stagger > 0 ? 'reeling' : me.reloading ? 'loading' : bleeding ? 'bleeding' : null;
    status.querySelector('.tag').textContent = tag ? t(`touch.tag.${tag}`) : '';
    // Battle Mode: the GENERAL crown while the man he plays commands his side (battlegeneral.js isCommander).
    const general = status.querySelector('.gen');
    const commands = Boolean(world.battleMode) && isCommander(world, me);
    if (general.hidden === commands) general.hidden = !commands;
    if (commands && general.lastElementChild.textContent !== t('bar.general')) general.lastElementChild.textContent = t('bar.general');
    // (His faction's emblem in our blue ring where the crown was: emblems.js; the crown where his faction is not known.)
    const faction = commands ? hooks.ownFaction?.() ?? null : null;
    if (commands && general.dataset.faction !== String(faction)) {
      general.dataset.faction = String(faction);
      general.firstElementChild.innerHTML = emblemHtml(faction, { ring: 'blue' }) || uiIconHtml('crown');
    }
    // (With its ghost: how far his health is still falling, from the blows he has taken: paintHealth.)
    paintHealth(status.querySelector('.health'), me, true);
    status.querySelector('.health').classList.toggle('bleeding', bleeding);
    paintStamina(status.querySelector('.stamina'), me.stamina);
    paintAfflictions(status, me);
    const adrenaline = status.querySelector('.adrenaline');
    adrenaline.querySelector('i').style.width = `${Math.round(Math.min(1, me.adrenaline ?? 0) * 100)}%`;
    // (Lit for the art's charge, not for a grenade, which asks none.)
    adrenaline.classList.toggle('primed', artPrimed(me) && !throwableOf(me));
    paintHorse(status, me);
    // His man: the one locked, or the one he is on; a marker over his head.
    const target = locked ?? foeFor(world, me);
    for (const event of world.events.slice(-6)) if (event.time > world.time - 0.1 && event.defender !== undefined) awake.set(event.defender, now);
    if (!target) {
      marker.hidden = true;
      return;
    }
    const at = hooks.project([target.x[P.head * 3], target.x[P.head * 3 + 1] + 0.42, target.x[P.head * 3 + 2]]);
    marker.hidden = !at[2];
    if (!at[2]) return;
    marker.style.transform = `translate(${at[0]}px, ${at[1]}px) translate(-50%, -100%)`;
    callIncoming(target, now);
    marker.querySelector('.name').textContent = firstNameOf(target);
    marker.querySelector('.health i').style.width = `${Math.round((1 - hurtShare(target)) * 100)}%`;
    marker.querySelector('.health').classList.toggle('bleeding', bleedingFast(target));
    paintHorse(marker, target);
    marker.classList.toggle('locked', Boolean(locked));
    const fresh = now - (awake.get(target.id) ?? -Infinity) < TOUCH.markerAwake;
    marker.style.opacity = locked || fresh ? '1' : String(TOUCH.markerIdle);
  }

  /** The horse's bar in `box` (the player's status, the marker): shown while `man` rides, its health (horseHealth). */
  function paintHorse(box, man) {
    const row = box.querySelector('.horse-row');
    const health = man.mount ? horseHealth(man.mount) : null;
    row.hidden = !health;
    if (!health) {
      const wind = box.querySelector('.horse-wind');
      if (wind) wind.hidden = true;
      return;
    }
    row.querySelector('i').style.width = `${Math.round((1 - health.harm) * 100)}%`;
    row.querySelector('.bar').classList.toggle('bleeding', health.bleeding);
    row.classList.toggle('down', health.down);
    row.title = t(health.down ? 'touch.horseDown' : health.lame ? 'touch.horseLame' : health.bleeding ? 'touch.horseBleeding' : 'touch.horse');
    // (Its wind, apart from his stamina, in the player's status only: a hair-thin bar under the horse's, physics/mounted.js horseTiring.)
    const wind = box.querySelector('.horse-wind');
    if (wind) {
      wind.hidden = health.down;
      wind.querySelector('i').style.width = `${Math.round((1 - (man.mount.tire ?? 0)) * 100)}%`;
    }
  }

  function setActive(on) {
    active = on;
    root.hidden = !on;
    if (!on) reset();
  }

  function reset() {
    gestures.reset();
    touches.clear();
    stickId = null;
    guardDown = null;
    lastAction = undefined;
    restStick();
    mark.hidden = true;
    guard.classList.remove('on');
    jump.classList.remove('on', 'blocked');
    stepOut.classList.remove('blocked');
    art.hidden = true;
    art.classList.remove('winded');
    crawl.classList.remove('on', 'blocked');
    awake.clear();
    incoming = null;
    rightButtons.clear();
    fightUi.reset();
    commandBar.reset();
  }

  return { update, setActive, reset, toggleLock, jump: askJump, stepOut: askStepOut, toggleFormation: () => commandBar.toggleFormation(), toggleCrawl: pressCrawl, art: askArt, swapWeapon: () => (sidearmSwapReady(hooks.player()) ? askKit('swapWeapon') : false), horse: () => askKit(horseAction(hooks.world(), hooks.player())), setDevice, get device() { return device; }, fightUi: fightUi.choose };
}

/** Keep a pointer's events coming here even off the element (a pointer the browser no longer knows is let be). */
function capture(element, pointerId) {
  try {
    element.setPointerCapture(pointerId);
  } catch {
    // Already lifted, or not a live pointer: its events still come while it is over the element.
  }
}

/** A man's first name; a rank or title ("Sir Edric", "Sgt. Cole") gives way to the name after it. */
const firstNameOf = (fighter) => {
  const full = fighter.body.inputs.name;
  if (tname(full) !== full) return tname(full);
  const words = full.split(' ');
  // "The Forger": the article is part of it (a bare "The" says nothing).
  if (words[0] === 'The' && words[1]) return `The ${words[1]}`;
  return (/\.$/.test(words[0]) || ['Sir', 'Officer'].includes(words[0])) && words[1] ? words[1] : words[0];
};

/** The nearest approach of a line of sight (origin + t·dir, t ≥ 0) to a segment a–b: how far, and the point on the segment. */
function rayToSegment(origin, dir, a, b) {
  const u = dir;
  const v = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const w = [origin[0] - a[0], origin[1] - a[1], origin[2] - a[2]];
  const dot = (p, q) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2];
  const uu = dot(u, u);
  const uv = dot(u, v);
  const vv = dot(v, v) || 1e-9;
  const uw = dot(u, w);
  const vw = dot(v, w);
  const denominator = uu * vv - uv * uv;
  let s = denominator > 1e-9 ? (uv * vw - vv * uw) / denominator : 0;
  s = Math.max(0, s);
  const t = Math.max(0, Math.min(1, (vw + s * uv) / vv));
  const onRay = [origin[0] + u[0] * s, origin[1] + u[1] * s, origin[2] + u[2] * s];
  const onSegment = [a[0] + v[0] * t, a[1] + v[1] * t, a[2] + v[2] * t];
  return { distance: Math.hypot(onRay[0] - onSegment[0], onRay[1] - onSegment[1], onRay[2] - onSegment[2]), onSegment };
}
