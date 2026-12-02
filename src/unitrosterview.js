// The unit roster (unitroster.js entries) on the generic roster page (rosterview.js): each fighter and Battle Mode unit as a
// compact card (his portrait, name, how he fights and what he wears, the first line of his description) with a line of his
// type, faction, period, rating and cost; his full card in the pop-up (his kit by slot, his period). Opened from the home
// screen's bottom links, and as a picker from the character builders ("Copy a unit"): his build copied into the fighter.

import { priceText } from './armourroster.js';
import { POLITIES, POLITY_KEYS } from './factions.js';
import { lineShown } from './roster.js';
import { openRoster } from './rosterview.js';
import { STYLE_NOTES } from './stylenotes.js';
import { UNIT_TYPES, unitRoster } from './unitroster.js';
import { SHIELDS, WEAPONS } from './weapons.js';
import { pick, SEP, t, tname } from './i18n.js';

const ERA_ORDER = ['ancient', 'medieval', 'eastAsia', 'qing', 'industrial', 'modern'];

const unitEl = (tag, props = {}, ...children) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children.filter(Boolean));
  return node;
};

/** A unit's name in the language in force (a rank's two parts each looked up). */
export const unitName = (entry) => (Array.isArray(entry.name) ? entry.name.map((part) => tname(part)).join(' · ') : tname(entry.name));

/** His description: his note (unitnotes.js), else his legend's line, else his style's note. */
const unitBlurb = (entry) => (entry.note ? pick(entry.note) : entry.legend?.line ? pick(entry.legend.line) : STYLE_NOTES[entry.style] ? pick(STYLE_NOTES[entry.style]) : '');

/** His period: his faction's period's name and years. */
function unitPeriodWords(entry) {
  const period = POLITIES[entry.faction]?.periods.find((each) => each.key === entry.period);
  return period ? `${tname(period.label)}${period.years ? ` ${period.years}` : ''}` : t(`roster.armour.era.${entry.era}`);
}

/** The line under his card: type, faction, period, rating and cost. */
function unitMetaLine(entry) {
  const bits = [t(`roster.units.type.${entry.type}`), tname(POLITIES[entry.faction]?.label ?? entry.faction), t(`roster.armour.era.${entry.era}`), entry.rating ? t('roster.units.rating', { n: entry.rating }) : null];
  return unitEl('div', { className: 'roster-meta' }, ...bits.filter(Boolean).map((text) => unitEl('span', { textContent: text })),
    unitEl('b', { className: 'roster-price', textContent: t('roster.units.price', { n: priceText(entry.price) }) }));
}

/** His kit by slot: his armour's set, his weapons, his shield. */
function unitKitList(entry) {
  const weapons = [...entry.kit.weapons.map((key) => tname(WEAPONS[key].label)), ...(entry.kit.shield ? [tname(SHIELDS[entry.kit.shield].label)] : [])];
  return unitEl('div', { className: 'unit-kit' },
    entry.kit.armour ? unitEl('span', {}, unitEl('b', { textContent: `${t('roster.units.kit')}: ` }), tname(entry.kit.armour)) : null,
    weapons.length ? unitEl('span', {}, unitEl('b', { textContent: `${t('roster.units.weapons')}: ` }), weapons.join(SEP)) : null);
}

/** A unit's card: compact (the list's) or full (the pop-up's). `portrait(key, inputs)`: a promise of his picture's URL. */
function unitCard(entry, portrait, { compact = false } = {}) {
  const image = unitEl('img', { alt: '', draggable: false, className: 'set-portrait' });
  const blurb = unitBlurb(entry);
  const text = unitEl('div', { className: 'set-text' }, unitEl('b', { textContent: unitName(entry) }),
    unitEl('span', { className: 'set-sum', textContent: lineShown(entry.inputs) }),
    blurb ? unitEl('span', { className: 'set-blurb', textContent: blurb }) : null,
    compact ? null : unitKitList(entry),
    compact ? null : unitEl('span', { className: 'set-sum', textContent: unitPeriodWords(entry) }),
    unitMetaLine(entry),
    compact ? null : unitEl('p', { className: 'roster-note', textContent: t('roster.units.priceNote') }));
  const card = unitEl('div', { className: `set-card unit-card${compact ? ' compact' : ''}` }, image, text);
  // Drawn when it scrolls into view (a portrait takes a frame's work).
  const draw = () => portrait?.(`unit:${entry.id}`, entry.inputs)?.then((url) => { image.src = url; }).catch(() => {});
  if (typeof IntersectionObserver === 'undefined') draw();
  else {
    const watch = new IntersectionObserver((seen) => {
      if (!seen.some((each) => each.isIntersecting)) return;
      watch.disconnect();
      draw();
    });
    watch.observe(card);
  }
  return card;
}

/**
 * Open the unit roster. `portrait(key, inputs)`: a promise of a man's portrait URL (main.js's portrait), or none. With
 * `onPick(entry)` it is a picker (`only(entry)`: which it offers); returns the function that closes it.
 */
export function openUnitRoster({ portrait = null, only = null, chosen = null, onPick = null, onClose = null, onTest = null } = {}) {
  const entries = unitRoster().filter((entry) => !only || only(entry))
    .map((entry) => ({ ...entry, filters: { source: entry.source, faction: entry.faction, era: entry.era, type: entry.type } }));
  const factions = POLITY_KEYS.filter((faction) => entries.some((entry) => entry.faction === faction));
  const eras = ERA_ORDER.filter((era) => entries.some((entry) => entry.era === era));
  return openRoster({
    title: t('roster.units.title'),
    lede: onPick ? t('roster.units.pickLede') : t('roster.units.lede'),
    entries,
    filters: [
      { key: 'source', label: t('roster.units.source'), options: ['fighter', 'army'].map((source) => [source, t(`roster.units.source.${source}`)]) },
      { key: 'faction', label: t('roster.units.faction'), options: factions.map((faction) => [faction, tname(POLITIES[faction].label)]) },
      { key: 'era', label: t('roster.units.period'), options: eras.map((era) => [era, t(`roster.armour.era.${era}`)]) },
      { key: 'type', label: t('roster.units.type'), options: UNIT_TYPES.map((type) => [type, t(`roster.units.type.${type}`)]) },
    ],
    tile: (entry) => unitCard(entry, portrait, { compact: true }),
    detail: (entry) => unitCard(entry, portrait),
    detailLabel: (entry) => unitName(entry),
    chosen, onPick, onClose,
    // Browsing: the pop-up's Test unit (testbench.js, main.js testBench).
    test: onTest ? { label: t('bench.unit'), title: t('bench.unitTitle'), run: onTest } : null,
  });
}
