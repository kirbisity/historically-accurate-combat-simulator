// The factions' emblems (the user's sheet, 2026-11-30), shown small wherever a faction is picked or named, and the rule for
// a side's colour in Battle Mode: ours blue, theirs red.
//
// The emblems are packed into one sheet (assets/factions/emblems.webp, 96 px cells: 48 CSS px at 2x; tools/emblems.py
// writes it and its layout, emblems-data.js). Each faction and region names its cell in factions.js (`emblem`), with its
// accent `colour`. A faction with no emblem yet (Russia) is drawn as a plain shield in its colour with a simple charge on it;
// so is every faction where the sheet is absent: a custom page leaves it out (tools/bundle.js EMBLEM_SHEET_EMBED '').
// The bundle puts the sheet in as a data URL; unbundled it is fetched.

import { EMBLEM_INDEX } from './emblems-data.js';
import { FACTION_REGIONS, POLITIES, polityKey, polityOfMan, regionKey } from './factions.js';

const EMBLEM_SHEET_EMBED = null;

const emblemSheetUrl = () => EMBLEM_SHEET_EMBED ?? `assets/factions/${EMBLEM_INDEX.file}`;
const emblemCells = new Map(EMBLEM_INDEX.keys.map((key, at) => [key, at]));

/** The HUD's side colours (boxer.css --red, --blue as the side rings and crowns draw them). */
export const SIDE_COLOURS = { red: '#ff6a5c', blue: '#79a6ff' };

/**
 * The colour a side is drawn in: with a side played (`us`, 'red' or 'blue'), ours blue and theirs red whichever corner the
 * player took; with none (null: a battle watched), its own corner's.
 */
export const sideHue = (corner, us = null) => (us === 'red' || us === 'blue' ? (corner === us ? 'blue' : 'red') : corner === 'blue' ? 'blue' : 'red');

/**
 * What a key's emblem is: { cell (its key in the sheet, or null), colour, charge, label }. `key` a faction's (or an old
 * one), or 'region:<key>' for a region; `period` a period key of the faction, for a period's own emblem (the wokou's).
 */
export function emblemSpec(key, period = null) {
  if (typeof key === 'string' && key.startsWith('region:')) {
    const region = FACTION_REGIONS[regionKey(key.slice(7))];
    return region ? { cell: region.emblem ?? null, colour: region.colour ?? '#777777', charge: null, label: region.label } : null;
  }
  const spec = POLITIES[polityKey(key)];
  if (!spec) return null;
  const own = period ? spec.periods.find((each) => each.key === period)?.emblem : null;
  return { cell: own ?? spec.emblem ?? null, colour: spec.colour ?? '#777777', charge: spec.charge ?? null, label: spec.label };
}

/** Where a cell lies in the sheet, for a CSS background that scales with its box: { size, position } (percentages). */
function emblemCellBackground(cell) {
  const at = emblemCells.get(cell);
  if (at === undefined || !emblemSheetUrl()) return null;
  const { columns, keys } = EMBLEM_INDEX;
  const rows = Math.ceil(keys.length / columns);
  const x = columns > 1 ? ((at % columns) / (columns - 1)) * 100 : 0;
  const y = rows > 1 ? (Math.floor(at / columns) / (rows - 1)) * 100 : 0;
  return { size: `${columns * 100}% ${rows * 100}%`, position: `${+x.toFixed(4)}% ${+y.toFixed(4)}%` };
}

// The plain shield: a heater in the colour, a dark edge, and its charge (a saltire, or a chevron for none named).
const EMBLEM_SHIELD_PATH = 'M12 2.6l8.2 2.7v5.9c0 5-3.4 8.7-8.2 10.6-4.8-1.9-8.2-5.6-8.2-10.6V5.3z';
const EMBLEM_CHARGES = {
  // St Andrew's saltire, blue on white (the Russian navy's ensign, from Peter the Great): the field white, the cross the colour.
  saltire: (colour) => ({ field: '#efeae0', mark: `<path d="M5 5.4l14 14M19 5.4l-14 14" stroke="${colour}" stroke-width="3.1"/>` }),
  // Kirbisity's plumb bob (factions.js optimal): a gold line and bob on black, true and straight.
  plumb: () => ({ field: '#16161a', mark: '<path d="M12 4.2v7.6" stroke="#d4a640" stroke-width="1.3"/><path d="M12 11.2l-3 3.4 3 4.6 3-4.6z" fill="#d4a640"/><path d="M10.2 5.2h3.6" stroke="#d4a640" stroke-width="1.3"/>' }),
  chevron: () => ({ field: null, mark: '<path d="M6 15.5l6-6 6 6" stroke="rgba(255,255,255,0.78)" stroke-width="2.4" stroke-linejoin="round" fill="none"/>' }),
};

/** The plain shield as SVG markup, in `colour` with its `charge`. */
export function shieldMarkup(colour, charge = null) {
  const drawn = (EMBLEM_CHARGES[charge] ?? EMBLEM_CHARGES.chevron)(colour);
  const id = `es${Math.random().toString(36).slice(2, 8)}`;
  return `<svg viewBox="0 0 24 24" width="100%" height="100%" aria-hidden="true"><defs><clipPath id="${id}"><path d="${EMBLEM_SHIELD_PATH}"/></clipPath></defs>`
    + `<path d="${EMBLEM_SHIELD_PATH}" fill="${drawn.field ?? colour}"/><g clip-path="url(#${id})" fill="none">${drawn.mark}</g>`
    + `<path d="${EMBLEM_SHIELD_PATH}" fill="none" stroke="#1d1a14" stroke-width="1.1" stroke-linejoin="round"/></svg>`;
}

/** An emblem as markup (`span.emblem`), for a line built as HTML; '' for a key with none. `className` adds classes. */
export function emblemHtml(key, { className = '', period = null, ring = null } = {}) {
  const spec = emblemSpec(key, period);
  if (!spec) return '';
  const back = spec.cell ? emblemCellBackground(spec.cell) : null;
  const classes = ['emblem', back ? '' : 'drawn-shield', ring ? `ringed ring-${ring}` : '', className].filter(Boolean).join(' ');
  const inner = back
    ? `<i style="background-image:url('${emblemSheetUrl()}');background-size:${back.size};background-position:${back.position}"></i>`
    : `<i>${shieldMarkup(spec.colour, spec.charge)}</i>`;
  return `<span class="${classes}" style="--faction:${spec.colour}" aria-hidden="true">${inner}</span>`;
}

/** An emblem as an element (`span.emblem`), or null for a key with none (or with no page). */
export function emblemEl(key, options = {}) {
  const html = emblemHtml(key, options);
  if (!html || typeof document === 'undefined') return null;
  const box = document.createElement('span');
  box.innerHTML = html;
  return box.firstElementChild;
}

/** A faction's emblem element. */
export const factionEmblem = (key, options) => emblemEl(key, options);
/** A region's emblem element. */
export const regionEmblem = (key, options) => emblemEl(`region:${key}`, options);

/** A faction's accent colour ('#rrggbb'), or null. */
export const factionColour = (key) => emblemSpec(key)?.colour ?? null;

let emblemSheetLoad = null;
/** The sheet as an image, loaded once (null where it is absent). */
function loadEmblemSheet() {
  if (emblemSheetLoad) return emblemSheetLoad;
  const url = emblemSheetUrl();
  emblemSheetLoad = !url || typeof Image === 'undefined' ? Promise.resolve(null) : new Promise((done) => {
    const image = new Image();
    image.onload = () => done(image);
    image.onerror = () => done(null);
    image.src = url;
  });
  return emblemSheetLoad;
}

/**
 * An emblem drawn onto `context` in the square (x, y, size): the sheet's cell, or the plain shield where it has none or the
 * sheet is absent. Resolves once drawn (the sheet loads once).
 */
export async function drawEmblem(context, key, x, y, size) {
  const spec = emblemSpec(key);
  if (!spec) return;
  const sheet = spec.cell && emblemCells.has(spec.cell) ? await loadEmblemSheet() : null;
  if (sheet) {
    const at = emblemCells.get(spec.cell);
    const { cell, columns } = EMBLEM_INDEX;
    context.drawImage(sheet, (at % columns) * cell, Math.floor(at / columns) * cell, cell, cell, x, y, size, size);
    return;
  }
  if (typeof Image === 'undefined') return;
  const svg = shieldMarkup(spec.colour, spec.charge).replace('width="100%" height="100%"', `width="${size}" height="${size}" xmlns="http://www.w3.org/2000/svg"`);
  const image = await new Promise((done) => {
    const each = new Image();
    each.onload = () => done(each);
    each.onerror = () => done(null);
    each.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  });
  if (image) context.drawImage(image, x, y, size, size);
}

/** The faction most of a side's men are of (factions.js polityOfMan of each), the general's first where given; null for none. */
export function sideFactionOf(men, polityOf = polityOfMan) {
  const count = new Map();
  for (const inputs of men ?? []) {
    const polity = inputs ? polityOf(inputs) : null;
    if (polity) count.set(polity, (count.get(polity) ?? 0) + 1);
  }
  let best = null;
  for (const [polity, n] of count) if (!best || n > count.get(best)) best = polity;
  return best;
}
