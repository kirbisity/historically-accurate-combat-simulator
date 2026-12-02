// The weapon roster (weaponroster.js entries) on the generic roster page (rosterview.js): each weapon and shield as a compact
// card (its kind's glyph, name, the first line of its description, its length, weight and hands) with a line of its kind,
// people, period and price; its full figures in the pop-up (the harm of its swing and thrust, its shots, the styles that fight
// with it). Opened from the home screen's bottom links, and as a picker from the builders' weapon choices ("Browse weapons").

import { priceText } from './armourroster.js';
import { FACTION_KEYS, FACTIONS } from './outfits.js';
import { STYLES } from './moves.js';
import { openRoster } from './rosterview.js';
import { uiIcon } from './uiicons.js';
import { WEAPON_ROSTER_KINDS, weaponRoster } from './weaponroster.js';
import { SEP, pick, t, tname } from './i18n.js';

/** A kind's name: the builder's weapon-kind words (builder.kind.*), and the roster's own for shields. */
const weaponKindName = (kind) => (kind === 'shield' ? t('roster.weapons.kind.shield') : t(`builder.kind.${kind}`));
const WEAPON_GLYPHS = { sword: 'blade', polearm: 'spear', blunt: 'axe', bow: 'bow', firearm: 'gun', shield: 'shield' };

const weaponEl = (tag, props = {}, ...children) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children.filter(Boolean));
  return node;
};

/** The line under a weapon's card: its kind, people, period and price. */
function weaponMetaLine(entry) {
  const bits = [weaponKindName(entry.kind), tname(FACTIONS[entry.faction]?.label ?? entry.faction), t(`roster.armour.era.${entry.era}`)];
  return weaponEl('div', { className: 'roster-meta' }, ...bits.map((text) => weaponEl('span', { textContent: text })),
    weaponEl('b', { className: 'roster-price', textContent: t('roster.armour.price', { n: priceText(entry.price) }) }));
}

/** Its size and heft: its length (a shield's across) and reach, its weight, its hands. */
function weaponSizeLine(entry) {
  const size = entry.shield ? t('roster.weapons.across', { m: entry.length.toFixed(2) }) : t('roster.weapons.length', { m: entry.length.toFixed(2) });
  const bits = [size, entry.reach ? t('roster.weapons.reach', { m: entry.reach.toFixed(2) }) : null, t('roster.weapons.kg', { kg: entry.kg.toFixed(entry.kg < 10 ? 2 : 1) }), t(`roster.weapons.hands.${entry.hands}`)];
  return weaponEl('span', { className: 'set-sum', textContent: bits.filter(Boolean).join(' · ') });
}

/** The harm of a blow (weapons.js `harm`: its share of each kind), as the armour cards name the kinds. */
function weaponHarmTable(harm) {
  const rows = ['swing', 'thrust'].filter((blow) => harm?.[blow]);
  if (!rows.length) return null;
  const kinds = ['cut', 'pierce', 'blunt'];
  const head = weaponEl('tr', {}, weaponEl('th'), ...kinds.map((kind) => weaponEl('th', { textContent: t(`cards.${kind}`) })));
  return weaponEl('table', { className: 'weapon-harm' }, head, ...rows.map((blow) => weaponEl('tr', {}, weaponEl('th', { textContent: t(`roster.weapons.${blow}`) }),
    ...kinds.map((kind) => weaponEl('td', { textContent: harm[blow][kind] ? harm[blow][kind].toFixed(2) : '–' })))));
}

/** A weapon's card: compact (the list's) or full (the pop-up's). */
function weaponCard(entry, { compact = false } = {}) {
  const lines = entry.blurb ? pick(entry.blurb).split('\n').filter(Boolean) : [];
  const text = weaponEl('div', { className: 'set-text' }, weaponEl('b', { textContent: tname(entry.name) }),
    ...(compact ? lines.slice(0, 1) : lines).map((line) => weaponEl('span', { className: 'set-blurb', textContent: line })),
    weaponSizeLine(entry));
  if (!compact) {
    text.append(...[
      weaponHarmTable(entry.harm),
      entry.rounds ? weaponEl('span', { className: 'set-sum', textContent: t('roster.weapons.rounds', { n: entry.rounds, s: entry.reload }) }) : null,
      entry.styles.length ? weaponEl('span', { className: 'set-sum', textContent: t('roster.weapons.styles', { list: entry.styles.map((style) => tname(STYLES[style].label)).join(SEP) }) }) : null,
    ].filter(Boolean));
  }
  text.append(weaponMetaLine(entry));
  if (!compact) text.append(weaponEl('p', { className: 'roster-note', textContent: t('roster.weapons.priceNote') }));
  return weaponEl('div', { className: `set-card weapon-card${compact ? ' compact' : ''}` }, weaponEl('span', { className: 'set-portrait weapon-glyph' }, uiIcon(WEAPON_GLYPHS[entry.kind])), text);
}

/**
 * Open the weapon roster. With `onPick(entry)` it is a picker: `only` the ids it offers (the builder's choices), `chosen` the id
 * held; returns the function that closes it.
 */
export function openWeaponRoster({ only = null, chosen = null, onPick = null, onClose = null, onTest = null } = {}) {
  const entries = weaponRoster().filter((entry) => !only || only.includes(entry.id)).map((entry) => ({ ...entry, filters: { kind: entry.kind, people: entry.faction } }));
  const kinds = WEAPON_ROSTER_KINDS.filter((kind) => entries.some((entry) => entry.kind === kind));
  const factions = FACTION_KEYS.filter((faction) => entries.some((entry) => entry.faction === faction));
  return openRoster({
    title: t('roster.weapons.title'),
    lede: onPick ? t('roster.weapons.pickLede') : t('roster.weapons.lede'),
    entries,
    filters: [
      { key: 'kind', label: t('roster.weapons.kind'), options: kinds.map((kind) => [kind, weaponKindName(kind)]) },
      { key: 'people', label: t('roster.armour.people'), options: factions.map((faction) => [faction, tname(FACTIONS[faction].label)]) },
    ],
    tile: (entry) => weaponCard(entry, { compact: true }),
    detail: (entry) => weaponCard(entry),
    detailLabel: (entry) => tname(entry.name),
    chosen, onPick, onClose,
    // Browsing: the pop-up's Test weapon (testbench.js, main.js testBench).
    test: onTest ? { label: t('bench.weapon'), title: t('bench.weaponTitle'), run: onTest } : null,
  });
}
