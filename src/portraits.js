// The pre-drawn portraits: every Deadliest Warrior man, every army rank's sample man and every armour set's model, drawn
// once in his guard (main.js drawPortrait) by tools/portraits.mjs into two sheets in assets/portraits/: `small` (64×80,
// for the armour cards and the unit strips) and `card` (300×380, the Deadliest Warrior card in the middle). A card then
// shows its picture at once instead of drawing it live. The bundle puts the sheets in PORTRAIT_SHEET_EMBED as data URLs
// (tools/bundle.js; a custom page, none: its cards drawn live); unbundled they are fetched. Where they lie is
// PORTRAIT_INDEX (portraits-data.js, the tool's too).
// Each man's print (portraitPrint: his inputs and the kit, headgear, style and weapons they resolve to) is kept with him:
// a man changed since (the player's own, or a kit or weapon re-made without the tool run again) no longer matches, and
// is drawn live as before. A change to the drawing code alone it cannot see: run the tool again after one.

import { PORTRAIT_INDEX } from './portraits-data.js';
import { seededRandom } from './physics.js';
import { HEADGEAR, outfitOf } from './outfits.js';
import { STYLES } from './moves.js';
import { SHIELDS, WEAPONS } from './weapons.js';

const PORTRAIT_SHEET_EMBED = null;

// The seed a rank's sample man is made with, here and in the tool, so the man drawn is the man asked for.
const RANK_SEED = 1;

const cellsOf = Object.fromEntries(['small', 'card'].map((size) => [size, new Map(PORTRAIT_INDEX[size].keys.map((key, at) => [key, at]))]));
const sheetUrl = (size) => PORTRAIT_SHEET_EMBED?.[size] ?? `assets/portraits/${PORTRAIT_INDEX[size].file}`;

/** Where a man's picture lies in a sheet (`size` 'small' or 'card'), for a CSS background: { url, x, y, w, h } in the sheet's pixels; null when the sheet has no such man. */
export function portraitFor(key, size) {
  const at = cellsOf[size]?.get(key);
  if (at === undefined) return null;
  const { w, h, columns } = PORTRAIT_INDEX[size];
  return { url: sheetUrl(size), x: (at % columns) * w, y: Math.floor(at / columns) * h, w, h };
}

/**
 * What a man's picture is drawn from: his inputs, the kit they resolve to (outfits.js outfitOf: the set's traits and the
 * design's colours and pieces as drawn), his headgear, his style and every weapon and shield it names (one level down too,
 * as a paired weapon is), so a kit or a weapon re-made changes it as surely as the man himself changing.
 * The kit's traits are taken without its list of designs: his own is in `look`, and a design added to his kit that he does not
 * wear (Level Mode's black samurai in the tōsei gusoku) leaves him as he was drawn.
 */
function drawnFrom(inputs) {
  const style = STYLES[inputs.style] ?? null;
  const outfit = outfitOf(inputs);
  const traits = Object.fromEntries(Object.entries(outfit.spec).filter(([key]) => key !== 'designs'));
  const named = new Set();
  const gather = (value, depth) => {
    for (const each of Object.values(value ?? {})) {
      if (typeof each === 'string' && (WEAPONS[each] || SHIELDS[each])) named.add(each);
      else if (depth && each && typeof each === 'object') gather(each, depth - 1);
    }
  };
  gather(style, 1);
  return { inputs, outfit: { ...outfit, spec: traits }, headgear: (inputs.accessories ?? []).map((key) => HEADGEAR[key] ?? key), style, arms: [...named].sort().map((key) => [key, WEAPONS[key] ?? SHIELDS[key]]) };
}

/** A short print of what a man's picture is drawn from (FNV-1a over its JSON): the same man in the same kit, the same print. */
export function portraitPrint(inputs) {
  const text = JSON.stringify(drawnFrom(inputs));
  let hash = 0x811c9dc5;
  for (let at = 0; at < text.length; at += 1) hash = Math.imul(hash ^ text.charCodeAt(at), 0x01000193) >>> 0;
  return hash.toString(36);
}

/** Whether the sheet's picture of `key` is still of this man (`inputs`): his print the one he was drawn with. */
export const printMatches = (key, inputs) => PORTRAIT_INDEX.prints[key] === portraitPrint(inputs);

/** A rank's sample man (scenarios.js ARMIES ranks): the one its picture shows, in its first style. */
export function rankModel(rank) {
  return rank.make(seededRandom(RANK_SEED), rank.styles[0]);
}

const sheets = new Map();
/** A sheet's picture, loaded once. */
function sheetImage(size) {
  if (!sheets.has(size)) {
    sheets.set(size, new Promise((done, failed) => {
      const image = new Image();
      image.onload = () => done(image);
      image.onerror = failed;
      image.src = sheetUrl(size);
    }));
  }
  return sheets.get(size);
}

/**
 * A man's pre-drawn picture as a URL of its own (a promise), cut from the card sheet where he is in it, else the small
 * one; null when he is in neither, or has changed since he was drawn (his print). It fails if the sheet will not load.
 */
export function sheetPortrait(key, inputs) {
  if (typeof Image === 'undefined' || !printMatches(key, inputs)) return null;
  const size = cellsOf.card.has(key) ? 'card' : 'small';
  // (A bundled page without this sheet, a custom page's: nothing to fetch, drawn live.)
  if (PORTRAIT_SHEET_EMBED && !PORTRAIT_SHEET_EMBED[size]) return null;
  const cell = portraitFor(key, size);
  if (!cell) return null;
  return sheetImage(size).then((image) => {
    const canvas = document.createElement('canvas');
    canvas.width = cell.w;
    canvas.height = cell.h;
    canvas.getContext('2d').drawImage(image, cell.x, cell.y, cell.w, cell.h, 0, 0, cell.w, cell.h);
    return canvas.toDataURL('image/png');
  });
}
