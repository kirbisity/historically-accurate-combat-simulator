// The in-game roster page: a list of entries (armour sets, and later weapons and units), each a small card, with filters over
// it and an entry's full details in a pop-up (infopop.js). Opened over whatever screen is up (the home screen's bottom links,
// the builder), it is its own single scroll; Back or Escape closes it. In picker mode (`onPick`) a tap picks the entry and
// closes the page; otherwise a tap opens its details.
//
// A roster is data handed in, so one page serves every roster:
//   openRoster({
//     title, lede,                            the page's heading and the line under it (already in the language in force)
//     more,                                   an element under the lede, a link say (optional)
//     entries: [{ id, filters: { key: value } , ... }],   anything else on an entry is the roster's own
//     filters: [{ key, label, options: [[value, label], ...] }],   a select per filter, 'all' first; entries match on entry.filters[key]
//     tile(entry) -> Element,                 the entry's card in the list (a button is made round it)
//     detail(entry) -> Element,               its full card, for the pop-up
//     detailLabel(entry) -> string,           the pop-up's accessible name (optional)
//     chosen,                                 the id now worn or held (marked; picker mode scrolls to it)
//     onPick(entry),                          picker mode: called with the entry tapped, then the page closes
//     onClose(),                              called when the page closes, however it is closed
//     test: { label, title, run(entry) },     a Test button in an entry's pop-up (testbench.js): the pop-up and the page
//                                             closed, then `run` (browsing only, not in picker mode)
//   }) -> close

import { t } from './i18n.js';
import { openInfoPop, withInfo } from './infopop.js';

const rosterEl = (tag, props = {}, ...children) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children.filter((child) => child !== null && child !== undefined));
  return node;
};

/** The entries that pass every filter (`picked`: { key: value }, 'all' passing everything). */
export function filterEntries(entries, picked) {
  return entries.filter((entry) => Object.entries(picked).every(([key, value]) => value === 'all' || entry.filters?.[key] === value));
}

let openRosterPage = null;

/** Open a roster page (see the head of this file); returns the function that closes it. */
export function openRoster({ title, lede = '', more = null, entries, filters = [], tile, detail, detailLabel = null, chosen = null, onPick = null, onClose = null, test = null }) {
  openRosterPage?.();
  const picked = Object.fromEntries(filters.map((filter) => [filter.key, 'all']));
  const root = rosterEl('div', { className: `screen roster-screen${onPick ? ' picking' : ''}`, role: 'dialog', ariaModal: 'true', ariaLabel: title });
  const close = () => {
    if (openRosterPage !== close) return;
    openRosterPage = null;
    window.removeEventListener('keydown', onKey, true);
    root.remove();
    onClose?.();
  };
  // Escape closes the page, unless a pop-up over it takes the key first (infopop.js listens in the capture phase too, and later).
  const onKey = (press) => {
    if (press.key !== 'Escape' || document.querySelector('.info-pop')) return;
    press.preventDefault();
    press.stopImmediatePropagation();
    close();
  };
  const head = rosterEl('header', { className: 'screen-head' },
    rosterEl('button', { className: 'back', type: 'button', textContent: t('common.back'), onclick: close }),
    rosterEl('div', { className: 'titles' }, rosterEl('h1', { textContent: title }), lede ? rosterEl('p', { className: 'lede', textContent: lede }) : null, more));
  const count = rosterEl('span', { className: 'roster-count' });
  const list = rosterEl('div', { className: 'roster-list' });
  const bar = rosterEl('div', { className: 'roster-filters' }, ...filters.map((filter) => {
    const select = rosterEl('select', { ariaLabel: filter.label },
      rosterEl('option', { value: 'all', textContent: t('roster.all', { what: filter.label }) }),
      ...filter.options.map(([value, label]) => rosterEl('option', { value, textContent: label })));
    select.onchange = () => { picked[filter.key] = select.value; fill(); };
    return rosterEl('label', { className: 'roster-filter' }, rosterEl('span', { textContent: filter.label }), select);
  }), count);
  const open = (entry) => {
    const card = detail(entry);
    let closePop = null;
    if (test && !onPick) {
      const button = rosterEl('button', { type: 'button', className: 'roster-test', textContent: test.label, title: test.title ?? '' });
      button.dataset.test = entry.id;
      button.onclick = () => {
        closePop?.();
        close();
        test.run(entry);
      };
      (card.querySelector('.set-text') ?? card).append(button);
    }
    closePop = openInfoPop(card, { label: detailLabel?.(entry) ?? t('cards.details') });
    return closePop;
  };
  function fill() {
    const shown = filterEntries(entries, picked);
    count.textContent = t('roster.count', { n: shown.length });
    list.replaceChildren(...shown.map((entry) => {
      const button = rosterEl('button', { type: 'button', className: `roster-entry${entry.id === chosen ? ' chosen' : ''}` }, tile(entry));
      button.dataset.id = entry.id;
      button.onclick = () => {
        if (!onPick) return open(entry);
        onPick(entry);
        close();
      };
      // Picking: the details behind the info button; browsing: the tap itself opens them.
      return onPick ? withInfo(button, () => detail(entry), detailLabel?.(entry)) : button;
    }));
    if (!shown.length) list.append(rosterEl('p', { className: 'roster-empty', textContent: t('roster.none') }));
  }
  fill();
  root.append(head, rosterEl('div', { className: 'screen-body roster-body' }, bar, list));
  window.addEventListener('keydown', onKey, true);
  document.body.append(root);
  openRosterPage = close;
  if (chosen) list.querySelector(`[data-id="${CSS.escape(chosen)}"]`)?.scrollIntoView({ block: 'center' });
  root.querySelector('.back').focus({ preventScroll: true });
  return close;
}
