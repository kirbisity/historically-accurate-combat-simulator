// Battle Mode's strength bar on the page (spec goal 7, mock-up E): across the top, the player's side on the left in blue (ours
// blue, theirs red; watched, each its corner's colour) and the enemy's on the right; above the bar each side's name and its men at the start (YOU and ENEMY at the ends),
// under it each side's fit and lost, and the player's own kills under the front. The numbers are battlebar.js's; here only
// the drawing. It is drawn every frame, so each piece of text or width is written only when it has changed: a write to the
// page, even of the same thing, makes the next frame lay the page out again.

import { t } from './i18n.js';
import { uiIconHtml } from './uiicons.js';
import { barLayout } from './battlebar.js';
import { sideHue } from './emblems.js';

const MARKUP = `
  <div class="sb-row sb-ends">
    <span class="sb-mine"><b class="sb-you"></b><span class="sb-name"></span></span>
    <span class="sb-foe"><span class="sb-name"></span><b class="sb-enemy"></b></span>
  </div>
  <div class="sb-track">
    <span class="sb-side sb-left"><i class="sb-dead"></i><i class="sb-hurt"></i><i class="sb-fit"></i></span>
    <span class="sb-side sb-right"><i class="sb-fit"></i><i class="sb-hurt"></i><i class="sb-dead"></i></span>
    <i class="sb-front"></i>
  </div>
  <div class="sb-row sb-counts">
    <span class="sb-mine"></span>
    <span class="sb-kills"></span>
    <span class="sb-foe"></span>
  </div>`;

/**
 * Fill `root` (index.html #strength) with the bar. Returns { update(view), hide() }; `view`: { counts (battlebar.js
 * battleCounts), mineCorner ('red' or 'blue': the player's side, drawn on the left in its colour), names: { mine, theirs },
 * playing (a man played: YOU and the kills shown; watching, neither) }.
 */
export function installBattleBar(root) {
  root.innerHTML = MARKUP;
  const $ = (selector) => root.querySelector(selector);
  const el = {
    you: $('.sb-ends .sb-you'), mineName: $('.sb-ends .sb-mine .sb-name'), foeName: $('.sb-ends .sb-foe .sb-name'), enemy: $('.sb-ends .sb-enemy'),
    left: $('.sb-left'), right: $('.sb-right'), front: $('.sb-front'),
    mineCounts: $('.sb-counts .sb-mine'), foeCounts: $('.sb-counts .sb-foe'), kills: $('.sb-kills'),
  };
  const drawn = new Map();
  // An element's text, style or markup, written only when it differs from what was last written to it.
  const put = (element, key, value, write) => {
    let last = drawn.get(element);
    if (!last) drawn.set(element, (last = {}));
    if (last[key] === value) return;
    last[key] = value;
    write(value);
  };
  const shown = (element, on) => put(element, 'hidden', on, (v) => { element.hidden = !v; });
  const text = (element, value) => put(element, 'text', value, (v) => { element.textContent = v; });
  const html = (element, value) => put(element, 'html', value, (v) => { element.innerHTML = v; });
  const style = (element, name, value) => put(element, name, value, (v) => element.style.setProperty(name, v));
  const pct = (n) => `${+n.toFixed(3)}%`;
  // A side's parts, as shares of the side's own width (its box is its share of the bar); its ticks every ten of its men.
  const paintSide = (box, part) => {
    style(box, 'width', pct(part.width));
    const within = (n) => pct(part.width > 0 ? (n / part.width) * 100 : 0);
    for (const kind of ['fit', 'hurt', 'dead']) style(box.querySelector(`.sb-${kind}`), 'width', within(part[kind]));
    style(box, '--tick', within(part.tick));
  };

  return {
    update({ counts, mineCorner, names, playing }) {
      shown(root, true);
      const { mine, theirs, kills } = counts;
      const theirCorner = mineCorner === 'red' ? 'blue' : 'red';
      // Ours blue and theirs red while a man is played (emblems.js sideHue, as the side rings); watched, each its corner's.
      const us = playing ? mineCorner : null;
      style(root, '--mine', `var(--${sideHue(mineCorner, us)})`);
      style(root, '--theirs', `var(--${sideHue(theirCorner, us)})`);
      text(el.you, playing ? t('bar.you') : '');
      text(el.mineName, `${names.mine} · ${mine.start}`);
      text(el.foeName, `${theirs.start} · ${names.theirs}`);
      text(el.enemy, t('bar.enemy'));
      const layout = barLayout(counts);
      paintSide(el.left, layout.mine);
      paintSide(el.right, layout.theirs);
      style(el.front, 'left', pct(layout.front));
      html(el.mineCounts, `<b>${mine.fit}</b> ${t('bar.fit')} · ${mine.lost} ${t('bar.lost')}`);
      html(el.foeCounts, `${theirs.lost} ${t('bar.lost')} · <b>${theirs.fit}</b> ${t('bar.fit')}`);
      shown(el.kills, playing);
      html(el.kills, `${uiIconHtml('blade')} ${t('bar.byHand', { n: kills })}`);
      style(el.kills, '--front', pct(layout.front));
    },
    hide() {
      shown(root, false);
    },
  };
}
