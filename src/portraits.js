// The pre-drawn portraits: every Deadliest Warrior man, every army rank's sample man and every armour set's model, drawn
// once in his guard (main.js drawPortrait) by tools/portraits.mjs into two sheets in assets/portraits/: `small` (64×80,
// for the armour cards and the unit strips) and `card` (150×190, the Deadliest Warrior card in the middle). A card then
// shows its picture at once instead of drawing it live. The bundle puts the sheets in PORTRAIT_SHEET_EMBED as data URLs
// (tools/bundle.js); unbundled they are fetched. Where they lie is PORTRAIT_INDEX (portraits-data.js, the tool's too).
// Each man's print (portraitPrint, of his inputs) is kept with him: a man changed since (the player's own, or a kit
// re-made without the tool run again) no longer matches, and is drawn live as before.

import { PORTRAIT_INDEX } from './portraits-data.js';
import { seededRandom } from './physics.js';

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

/** A short print of a man's inputs (FNV-1a over their JSON): the same man, the same print. */
export function portraitPrint(inputs) {
  const text = JSON.stringify(inputs);
  let hash = 0x811c9dc5;
  for (let at = 0; at < text.length; at += 1) hash = Math.imul(hash ^ text.charCodeAt(at), 0x01000193) >>> 0;
  return hash.toString(36);
}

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
  if (typeof Image === 'undefined' || PORTRAIT_INDEX.prints[key] !== portraitPrint(inputs)) return null;
  const size = cellsOf.card.has(key) ? 'card' : 'small';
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
