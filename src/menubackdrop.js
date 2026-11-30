// The picture behind the menus: the battle posters (assets/battles/*.webp, tools/battle-posters.mjs) one after another, full
// screen, each drifting slowly in and across (a Ken Burns pan) and crossfading into the next, under a dark warm ground and a
// vignette so the gilt reads over it, with a few embers rising. No 3D world is built or drawn behind a menu (main.js
// menuIdle: the frame loop draws and steps nothing there); this costs only the compositor's crossfade and pan.
//
// Each screen prefers posters that fit it (MENU_POSTERS: Story its story's battles, Battle Mode the set battles, Deadliest
// Warrior its duels, the Last Gate its forts), else the home's rotation. prefers-reduced-motion: one still poster, no
// drift, no embers. A page without the posters (a test page left without them: battlethumbs.js battleThumbUrl) shows only
// the dark ground.

import { battleThumbUrl } from './battlethumbs.js';

// The posters each screen draws from (battle keys in assets/battles), by the menu's overlay (menu.js show; '' with the
// story's own screen up). A screen not listed takes `home`.
export const MENU_POSTERS = {
  home: ['agincourt', 'carrhae', 'catalaunian', 'cerignola', 'legion', 'mobei', 'sekigahara', 'sarhu', 'pyongyang', 'cajamarca', 'rhodes', 'zeelandia', 'rebellion', 'dunnottar'],
  battles: ['agincourt', 'carrhae', 'catalaunian', 'cerignola', 'sekigahara', 'cajamarca', 'mobei', 'rhodes', 'zeelandia', 'pyongyang', 'sarhu', 'legion'],
  duels: ['legion', 'carrhae', 'mobei', 'qiJiguang', 'wokou', 'rebellion', 'pride', 'subway', 'port'],
  gate: ['dunnottar', 'zeelandia', 'rhodes', 'cajamarca'],
  story: ['sarhu', 'pyongyang', 'wokou', 'qiJiguang', 'mobei'],
};
const SCREEN_POSTERS = {
  home: 'home', 'settings-screen': 'home', 'face-screen': 'home',
  'levels-screen': 'battles', 'muster-screen': 'battles', 'custom-screen': 'battles',
  versus: 'duels', wizard: 'duels',
  'lastgate-screen': 'gate',
  'stages-screen': 'story', '': 'story',
};

// The pace (s): a poster held this long, crossfaded over `fade`; its drift runs `drift` (longer than it is held, so it never stops while seen).
export const MENU_BACKDROP_PACE = { hold: 9, fade: 2.4, drift: 16, embers: 14 };

/** The posters for the screen `overlay` (menu.js show's id). */
export const menuPostersFor = (overlay) => MENU_POSTERS[SCREEN_POSTERS[overlay ?? ''] ?? 'home'];

/**
 * The backdrop on the page, behind the menus (`root`: the element it goes into, first, under everything else). `shown()`: whether a menu
 * is up with no world drawn (main.js menuIdle), asked whenever the body's game or overlay changes. Returns { update }.
 */
export function installMenuBackdrop(root, { shown }) {
  const still = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const box = document.createElement('div');
  box.id = 'menu-backdrop';
  box.setAttribute('aria-hidden', 'true');
  const slides = [0, 1].map(() => {
    const image = document.createElement('img');
    image.className = 'mb-slide';
    image.alt = '';
    image.draggable = false;
    image.decoding = 'async';
    box.append(image);
    return image;
  });
  const veil = document.createElement('div');
  veil.className = 'mb-veil';
  box.append(veil);
  if (!still) {
    const embers = document.createElement('div');
    embers.className = 'mb-embers';
    for (let index = 0; index < MENU_BACKDROP_PACE.embers; index += 1) {
      const ember = document.createElement('i');
      // (Spread across the width, each its own pace and start: a loose drift, not a row.)
      ember.style.cssText = `left:${(index * 37 + 11) % 100}%;--mb-rise:${11 + (index * 7) % 9}s;--mb-delay:-${(index * 2.3) % 13}s;--mb-sway:${(index % 2 ? 1 : -1) * (14 + (index * 5) % 22)}px;--mb-size:${2 + (index % 3)}px`;
      embers.append(ember);
    }
    box.append(embers);
  }
  root.prepend(box);

  let front = 0;
  let current = null;
  let theme = null;
  let timer = null;
  let turn = 0;
  const pick = (list) => {
    const others = list.filter((key) => key !== current && battleThumbUrl(key));
    return others.length ? others[Math.floor(Math.random() * others.length)] : null;
  };
  // A poster put in front once it has loaded (never a half-drawn one), drifting its own way; the one behind fades out.
  const showPoster = (key) => {
    const url = key && battleThumbUrl(key);
    if (!url) return;
    current = key;
    const next = slides[1 - front];
    const loaded = new Image();
    loaded.onload = () => {
      if (current !== key) return;
      next.src = url;
      turn += 1;
      if (!still) {
        // (The drift: from a little zoomed to more, across one of four ways; the animation restarted by being taken off for a frame.)
        const ways = [[-2, -1, 3, 1], [2, 1, -3, -1], [-3, 1, 2, -1], [3, -1, -2, 1]];
        const [x0, y0, x1, y1] = ways[turn % ways.length];
        next.style.setProperty('--kb-from', `scale(1.08) translate(${x0}%, ${y0}%)`);
        next.style.setProperty('--kb-to', `scale(1.2) translate(${x1}%, ${y1}%)`);
        next.classList.remove('drift');
        void next.offsetWidth;
        next.classList.add('drift');
      }
      next.classList.add('on');
      slides[front].classList.remove('on');
      front = 1 - front;
    };
    loaded.src = url;
  };
  const advance = () => showPoster(pick(menuPostersFor(document.body.dataset.overlay)));

  function update() {
    const on = shown();
    box.classList.toggle('on', on);
    if (!on) {
      clearInterval(timer);
      timer = null;
      return;
    }
    const wanted = SCREEN_POSTERS[document.body.dataset.overlay ?? ''] ?? 'home';
    // A new screen with posters of its own: one of them now (the one shown kept when it is one of them).
    if (wanted !== theme) {
      theme = wanted;
      if (!current || !MENU_POSTERS[wanted].includes(current)) advance();
    }
    if (!timer && !still) timer = setInterval(advance, MENU_BACKDROP_PACE.hold * 1000);
  }
  new MutationObserver(update).observe(document.body, { attributes: true, attributeFilter: ['data-game', 'data-overlay'] });
  update();
  return { update };
}
