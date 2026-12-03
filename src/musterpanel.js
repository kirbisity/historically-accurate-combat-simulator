// The setup screen's panel (musterview.js is the screen and its map): the tools under the map, the strip of unit
// pictures under them, and the two sheets that rise over the screen, the unit editor (unitedit.js) and the saved setups
// (savedsetups.js). Mock-up A (spec goal 11), with the editor of mock-up C changed as the user asked: fed and the share
// of women are sliders, armour a choice among the faction's kits.
//
// A unit card is the unit's pre-drawn portrait (portraits.js: the same guard pose and full kit as the Deadliest Warrior
// cards, so who he is, his tier and his weapon read at a glance), with small line icons over it: his arm (bow, crossbow,
// firearm, spear or polearm, other hand weapon), a horse for cavalry, how many of him are on the field, and a crown on the
// general's unit; what one man costs (armycost.js, silver oz) under it.
//
// Everything here works on the screen's state handed in as `ctx` (musterview.js): its sides, its view, and the changes it
// may make (own, replaceMen, adopt, clearSide...). Nothing here touches the map.

import { ARMY_COST, manCost } from './armycost.js';
import { formationsOf } from './muster.js';
import { POLITIES, polityKey, polityOfMan } from './factions.js';
import { factionEmblem } from './emblems.js';
import { kitKindsOf } from './custombattle.js';
import { PORTRAIT_INDEX } from './portraits-data.js';
import { portraitFor, printMatches, rankModel } from './portraits.js';
import { cardByKey } from './roster.js';
import { musteredByPromotion } from './randomarmy.js';
import { ARMIES } from './scenarios.js';
import { getLang, SEP, t, tname } from './i18n.js';
import { uiIcon } from './uiicons.js';
import { applyUnitEdit, armOf, armourChoices, editFighter, kitArmourOf, fedOf, fedRange, womenOf } from './unitedit.js';
import { deleteSetup, loadSavedSetup, savedSetups, saveSetup, setupCode, setupFromCode } from './savedsetups.js';

const panelEl = (tag, props = {}, ...children) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children.filter((child) => child !== null && child !== undefined));
  return node;
};
/** A label kept English in the data, each part in the language in force. */
const panelWords = (line) => String(line ?? '').split(SEP).map(tname).join(SEP);
const ounces = (value) => Math.round(value).toLocaleString();

// ---- Costs -----------------------------------------------------------------------------------

// A man's cost, reckoned once for each man (his inputs object): the switch's totals are summed at every change.
const panelCosts = new WeakMap();
/** What one man costs to field (silver oz: armycost.js manCost's total). */
export function manTotal(inputs) {
  if (!panelCosts.has(inputs)) panelCosts.set(inputs, manCost(inputs).total);
  return panelCosts.get(inputs);
}
/** What a side's men cost to field (silver oz). */
export const sideCostOf = (men) => men.reduce((sum, inputs) => sum + manTotal(inputs), 0);

/** A man of a unit as the side has him: the first on the field, else one made (kept) with the unit's edits. */
function unitSample(ctx, corner, unit) {
  const found = ctx.sides[corner].men.find((inputs) => ctx.unitIdOf(corner, inputs) === unit.id);
  if (found) return found;
  const edit = ctx.sides[corner].edits?.[unit.id];
  const key = `${corner}|${unit.id}|${JSON.stringify(edit ?? {})}`;
  ctx.samples ??= new Map();
  if (!ctx.samples.has(key)) {
    const made = ctx.makeMan(unit, 0);
    ctx.samples.set(key, edit ? applyUnitEdit([made], unit.id, edit, () => unit.id)[0] : made);
  }
  return ctx.samples.get(key);
}

/** How many of each unit a side has on the field: { [unit id]: count }. */
function unitCounts(ctx, corner) {
  const counts = {};
  for (const inputs of ctx.sides[corner].men) {
    const id = ctx.unitIdOf(corner, inputs);
    counts[id] = (counts[id] ?? 0) + 1;
  }
  return counts;
}

// ---- The unit strip --------------------------------------------------------------------------

/** A unit's pre-drawn portrait key (portraits.js): a named fighter's roster key, a rank's "rank:army/rank". */
const portraitKeyOf = (unit) => unit.warrior ?? (unit.army && unit.rank ? `rank:${unit.army}/${unit.rank}` : null);

// Whether each key's picture in the sheet is still of the man it stands for, reckoned once a key.
const sheetCurrent = new Map();
/**
 * Whether the small sheet's picture of a unit is still its man: the roster's fighter or the rank's sample man (rankModel)
 * with the print he was drawn with, as sheetPortrait checks. A kit, weapon or hair change since the tool last ran leaves
 * the old picture in the sheet, so the strip draws him live instead of showing a man he no longer is.
 */
function sheetStillCurrent(unit, key) {
  if (!sheetCurrent.has(key)) {
    const model = unit.warrior ? cardByKey(unit.warrior)?.inputs : ARMIES[unit.army]?.ranks?.[unit.rank] && rankModel(ARMIES[unit.army].ranks[unit.rank]);
    sheetCurrent.set(key, Boolean(model) && printMatches(key, model));
  }
  return sheetCurrent.get(key);
}

/**
 * A unit's picture painted into `pic`: cut from the small sheet (a CSS sprite, sized by percentages so any card size shows
 * the whole cell); a unit not in the sheet, changed since it was drawn there, or put in another kit by the editor, drawn live where the screen can (main.js
 * portrait), else left plain.
 */
function paintPortrait(ctx, pic, unit, sample, corner) {
  const armour = ctx.sides[corner].edits?.[unit.id]?.armour;
  const key = portraitKeyOf(unit);
  const cell = key && !armour && sheetStillCurrent(unit, key) ? portraitFor(key, 'small') : null;
  if (cell) {
    const sheet = PORTRAIT_INDEX.small;
    pic.style.backgroundImage = `url("${cell.url}")`;
    pic.style.backgroundSize = `${(sheet.width / cell.w) * 100}% ${(sheet.height / cell.h) * 100}%`;
    pic.style.backgroundPosition = `${(cell.x / Math.max(1, sheet.width - cell.w)) * 100}% ${(cell.y / Math.max(1, sheet.height - cell.h)) * 100}%`;
    return;
  }
  const drawn = ctx.portrait?.(`setup:${unit.id}:${armour ? `${armour.kind}/${armour.key}` : 'own'}`, sample);
  drawn?.then?.((url) => {
    if (!url) return;
    pic.style.backgroundImage = `url("${url}")`;
    pic.style.backgroundSize = 'cover';
    pic.style.backgroundPosition = 'center 20%';
  }).catch?.(() => {});
}

/**
 * The group a unit is shown in: its faction (custombattle.js customUnitsOf; a set battle's army's, muster.js unitsOf), else
 * a set battle's army of no faction's by itself (`army:key`), else its man's faction (factions.js polityOfMan); null if none.
 */
const stripFaction = (ctx, corner, unit) => unit.faction ?? (unit.army ? `army:${unit.army}` : polityOfMan(unitSample(ctx, corner, unit))) ?? null;

/**
 * The strip's units for a side, in the order kept while it is set up: faction by faction (a side of several: a custom
 * battle's allies, a set battle's armies of more than one people), and in each those on the field first, then the rest,
 * each group as the faction lists them.
 */
function stripUnits(ctx, corner, counts) {
  const units = ctx.units[corner];
  if (!ctx.view.order[corner]) {
    const factionOf = (unit) => stripFaction(ctx, corner, unit);
    ctx.view.order[corner] = [...new Set(units.map(factionOf))].flatMap((faction) => {
      const own = units.filter((unit) => factionOf(unit) === faction);
      return [...own.filter((unit) => counts[unit.id]), ...own.filter((unit) => !counts[unit.id])];
    }).map((unit) => unit.id);
  }
  const placed = new Set(ctx.view.order[corner]);
  return [...ctx.view.order[corner].map((id) => units.find((unit) => unit.id === id)).filter(Boolean), ...units.filter((unit) => !placed.has(unit.id))];
}

/** The strip of unit cards under the tools (Last Stand Squad's placing has none: its men are chosen). Drawn again only when what it shows changes. */
export function drawStrip(ctx) {
  const { view, strip } = ctx;
  const corner = view.corner;
  strip.hidden = ctx.locked;
  if (ctx.locked) return;
  // A side mustered by promotion (Kirbisity: randomarmy.js musteredByPromotion) has its mix fixed: no cards to place, only its size.
  if (promotionLocked(ctx, corner)) {
    drawPyramidStrip(ctx, corner);
    return;
  }
  const counts = unitCounts(ctx, corner);
  const general = ctx.generalOf(corner);
  const generalUnit = general ? ctx.unitIdOf(corner, general) : null;
  const signature = JSON.stringify([corner, view.brush[corner], counts, ctx.sides[corner].edits, generalUnit, view.order[corner], getLang()]);
  if (strip.dataset.signature === signature) return;
  strip.dataset.signature = signature;
  const scrolled = strip.dataset.corner === corner ? strip.scrollLeft : 0;
  const scrolledDown = strip.dataset.corner === corner ? strip.scrollTop : 0;
  strip.dataset.corner = corner;
  const shown = stripUnits(ctx, corner, counts);
  // A side of more than one faction: each faction's units under its emblem and name.
  const several = new Set(shown.map((unit) => stripFaction(ctx, corner, unit))).size > 1;
  let lastFaction;
  strip.replaceChildren(...shown.flatMap((unit) => {
    const faction = stripFaction(ctx, corner, unit);
    const head = several && faction !== lastFaction ? stripFactionHead(faction) : null;
    lastFaction = faction;
    return head ? [head, stripCard(ctx, corner, unit, counts, generalUnit)] : [stripCard(ctx, corner, unit, counts, generalUnit)];
  }));
  strip.scrollLeft = scrolled;
  strip.scrollTop = scrolledDown;
}

/** Whether this side's mix is fixed by promotion (every faction it holds musters so), in a custom battle. */
function promotionLocked(ctx, corner) {
  if (!ctx.army) return false;
  const held = ctx.army.factions?.(corner) ?? [ctx.army.faction(corner)];
  return held.length > 0 && held.every((faction) => musteredByPromotion(faction));
}

/** The strip of a side mustered by promotion: the note, and on the player's own side its size, fewer or more men (rolled again). */
function drawPyramidStrip(ctx, corner) {
  const { view, strip, army } = ctx;
  const men = ctx.sides[corner].men.length;
  const own = corner === ctx.playerCorner();
  const signature = JSON.stringify(['pyramid', corner, men, own, getLang()]);
  if (strip.dataset.signature === signature) return;
  strip.dataset.signature = signature;
  view.brush[corner] = null;
  const size = (to) => {
    ctx.adopt(army.roll(corner, { tier: view.tier, budgetScale: view.budgetScale, rollMen: Math.max(PYRAMID_STEP, to) }));
    ctx.matched();
    ctx.refresh();
  };
  const step = (sign, icon) => panelEl('button', { type: 'button', className: 'setup-pyramid-step', title: t(sign < 0 ? 'muster.pyramidFewer' : 'muster.pyramidMore'), ariaLabel: t(sign < 0 ? 'muster.pyramidFewer' : 'muster.pyramidMore'), onclick: () => size(men + sign * PYRAMID_STEP) }, panelEl('span', { textContent: icon }));
  strip.replaceChildren(panelEl('div', { className: 'setup-pyramid' },
    panelEl('span', { className: 'setup-tools-note', textContent: t('muster.pyramidNote') }),
    own ? step(-1, '−') : null,
    own ? panelEl('b', { textContent: t('muster.pyramidMen', { n: men }) }) : null,
    own ? step(1, '+') : null));
}

// How many men a press of the pyramid's fewer or more takes away or adds.
const PYRAMID_STEP = 5;

/** The head of a faction's units in the strip: its emblem and its name (an army of no faction's, its name without its year). */
function stripFactionHead(group) {
  const army = String(group ?? '').startsWith('army:') ? ARMIES[group.slice(5)] : null;
  const name = army ? tname(String(army.label ?? '').replace(/, \d{3,4}$/, '')) : group ? tname(POLITIES[group]?.label ?? group) : '';
  return panelEl('div', { className: 'setup-strip-faction', title: name, role: 'heading', ariaLevel: '3', ariaLabel: name }, POLITIES[group] ? factionEmblem(group) : null, panelEl('span', { textContent: name }));
}

/** A unit's card in the strip: its picture, its badges and what one man costs; picked, his name and the editor's button. */
function stripCard(ctx, corner, unit, counts, generalUnit) {
  const { view } = ctx;
  const on = view.brush[corner] === unit.id;
  const sample = unitSample(ctx, corner, unit);
  const name = panelWords(unit.label);
  const cost = ounces(manTotal(sample));
  const count = counts[unit.id] ?? 0;
  const arm = armOf(sample);
  const pic = panelEl('span', { className: 'pic' },
    count ? panelEl('span', { className: 'n', textContent: String(count) }) : null,
    panelEl('span', { className: 'arm', title: t(`muster.arm.${arm}`) }, uiIcon(arm)),
    unit.mounted ? panelEl('span', { className: 'horse', title: t('muster.horse') }, uiIcon('horse')) : null,
    generalUnit === unit.id ? panelEl('span', { className: 'crown', title: t('muster.isGeneral') }, uiIcon('crown')) : null);
  paintPortrait(ctx, pic, unit, sample, corner);
  const card = panelEl('div', { className: `setup-card${on ? ' on' : ''}${count ? '' : ' none'}` },
    panelEl('button', {
      type: 'button', className: 'setup-card-pick', title: name, ariaPressed: String(on),
      ariaLabel: t('muster.unitCard', { unit: name, n: count, cost }),
      // (Tapped again, the unit is put down: with none picked, a tap on a man takes him out.)
      onclick: () => { view.brush[corner] = on ? null : unit.id; ctx.refresh(); },
    // (The card picked shows his name beside his picture: boxer.css widens it.)
    }, pic, on ? panelEl('span', { className: 'nm', textContent: name }) : null, panelEl('span', { className: 'c', title: t('muster.ppp') }, panelEl('b', { textContent: cost }), panelEl('small', { textContent: t('muster.ozUnit') }))));
  if (on && ctx.army) card.append(panelEl('button', { type: 'button', className: 'setup-card-edit', title: t('muster.editUnit', { unit: name }), ariaLabel: t('muster.editUnit', { unit: name }), onclick: () => openEditor(ctx, corner, unit) }, uiIcon('pencil')));
  return card;
}

// ---- The tools -------------------------------------------------------------------------------

/** A slider with words at its ends and in its middle (the tier's levies / tier / elite). */
function panelSlider({ className, min, max, step, value, words, label, title, oninput, onchange }) {
  const input = panelEl('input', { type: 'range', min: String(min), max: String(max), step: String(step), value: String(value), ariaLabel: label });
  input.addEventListener('input', () => oninput?.(Number(input.value)));
  input.addEventListener('change', () => onchange?.(Number(input.value)));
  return panelEl('label', { className: `setup-slider ${className}`, ...(title ? { title } : {}) }, panelEl('span', { className: 'lab' }, ...words.map((word) => (word instanceof Node ? word : panelEl('span', { textContent: word })))), input);
}

/**
 * The tools under the map: Clear all, and in a custom battle Random, the tier slider and the enemy budget slider (the
 * enemy rolled to cost what the player's side costs times it) and the saved setups; in a set battle the side as history
 * had it again; locked (Last Stand Squad), its formations. Drawn again only when what it shows changes, so a slider held
 * is never pulled from under the finger.
 */
export function drawTools(ctx) {
  const { view, tools, army } = ctx;
  const corner = view.corner;
  const own = ctx.playerCorner();
  const ownCost = sideCostOf(ctx.sides[own].men);
  const signature = JSON.stringify([corner, ctx.locked, Boolean(army), Math.round(ownCost), ctx.sides[corner].formation, getLang()]);
  if (tools.dataset.signature === signature) return;
  tools.dataset.signature = signature;
  const toolButton = (icon, words, onclick, props = {}) => panelEl('button', { type: 'button', onclick, ...props }, uiIcon(icon), words ? panelEl('span', { textContent: words }) : null);
  if (ctx.locked) {
    tools.replaceChildren(...formationsOf().map((shape) => panelEl('button', {
      type: 'button', className: `muster-formation${ctx.sides[corner].formation === shape.key ? ' on' : ''}`, title: tname(shape.key === 'level' ? ctx.level.formationLabel ?? shape.label : shape.label),
      onclick: () => { ctx.drawUpSide(corner, shape.key); ctx.refresh(); },
    }, uiIcon(shape.glyph), panelEl('span', { textContent: tname(shape.key === 'level' ? ctx.level.formationLabel ?? shape.label : shape.label) }))),
    toolButton('reload', ctx.resetLabel().replace(/^↺\s*/, ''), () => { ctx.resetSide(corner); ctx.refresh(); }));
    return;
  }
  const clear = toolButton('trash', t('muster.clearAll'), () => { ctx.clearSide(corner); ctx.refresh(); }, { className: 'setup-clear' });
  if (!army) {
    // A set battle: placing only (its armies are history's), and its side as the level has it again.
    tools.replaceChildren(clear, toolButton('reload', ctx.resetLabel().replace(/^↺\s*/, ''), () => { ctx.resetSide(corner); ctx.refresh(); }, { className: 'setup-reset' }), panelEl('span', { className: 'setup-tools-note', textContent: t('muster.hintSetBattle') }));
    return;
  }
  const random = toolButton('die', t('muster.random'), () => {
    view.tierCue = false;
    ctx.adopt(army.roll(corner, { tier: view.tier, budgetScale: view.budgetScale }));
    view.brush[corner] = ctx.units[corner].find((unit) => ctx.sides[corner].men.some((inputs) => ctx.unitIdOf(corner, inputs) === unit.id))?.id ?? null;
    ctx.matched();
    ctx.refresh();
  }, { className: `setup-random${view.tierCue ? ' cue' : ''}`, title: t('muster.randomTitle') });
  const tier = panelSlider({
    className: 'tier', min: 0, max: 1, step: 0.05, value: view.tier, label: t('muster.tier'),
    words: [t('muster.levies'), t('muster.tier'), t('muster.elite')],
    oninput: (value) => { view.tier = value; },
    // (Moving it changes nothing on the field until the next Random or enemy roll: said, and the Random button lit to show where it acts.)
    onchange: (value) => {
      view.tier = value;
      // (Kept in the view until the next Random, so the row drawn again keeps it lit.)
      view.tierCue = true;
      ctx.say(t('muster.tierNext'));
      ctx.refresh();
      tools.querySelector('.setup-random')?.classList.add('cue');
    },
  });
  // The enemy's budget: the player's cost times 2^value, a quarter of it to four times it (custombattle.js CUSTOM_BATTLE.budget).
  const [least, most] = army.budget ?? [0.25, 4];
  const budgetWords = panelEl('b');
  const showBudget = (scale) => { budgetWords.textContent = t('muster.oz', { n: ounces(ownCost * scale) }); };
  showBudget(view.budgetScale);
  const budget = panelSlider({
    className: 'budget', min: Math.log2(least), max: Math.log2(most), step: 0.1, value: Math.log2(view.budgetScale), label: t('muster.budget'), title: t('muster.ppp'),
    words: [t('muster.budget'), budgetWords],
    oninput: (value) => showBudget(2 ** value),
    onchange: (value) => {
      view.budgetScale = 2 ** value;
      // (The game's enemy is rolled at the new budget now; an enemy the player built by hand is his, kept: the budget waits for a Random.)
      if (ctx.sides[ctx.other(own)].generated) {
        ctx.adopt(army.roll(ctx.other(own), { tier: view.tier, budgetScale: view.budgetScale }));
        ctx.matched();
      } else ctx.say(t('muster.budgetNext'));
      ctx.refresh();
    },
  });
  const save = toolButton('save', null, () => openSetups(ctx), { className: 'setup-save', title: t('muster.setups'), ariaLabel: t('muster.setups') });
  // (Random and the tier it rolls at side by side, one group: the slider acts at the button's next press.)
  tools.replaceChildren(clear, panelEl('div', { className: 'setup-roll' }, random, tier), budget, save);
}

// ---- The sheets ------------------------------------------------------------------------------

/** Put away whichever sheet is up. */
export function closeSheet(ctx) {
  ctx.sheet.hidden = true;
  ctx.sheet.replaceChildren();
}

function openSheet(ctx, className, ...children) {
  ctx.sheet.className = `setup-sheet ${className}`;
  ctx.sheet.replaceChildren(...children);
  ctx.sheet.hidden = false;
}

/**
 * The unit editor's sheet, the one both screens mount (the setup screen's for a unit, the Deadliest Warrior screen's for
 * one fighter): fed (a slider, starved to well fed, his calories and cost shown as it moves), armour (`kits`: his
 * faction's, cheapest to best, each with what it adds to a man's cost) and sex: for a unit the share of women (a slider,
 * none by default), for one man (`single`) the same slider with two stops, a man or a woman. `sample` is one man as he
 * stands, `edit` the edit he was given before (the draft starts from it); `paint(pic)` draws his picture; `noteOf(draft)`
 * the line by the buttons; `extra(current, draft)` more rows above them (`current()`: the man as the draft would make him;
 * `draft`: the edit as it now stands).
 * Nothing changes until Apply hands `onApply` the draft. Returns the sheet's children.
 */
export function unitEditor({ sample, kits, name, sub, paint, womenNow = 0, single = false, edit = {}, noteOf = null, extra = null, onApply, onCancel }) {
  const draft = { ...(edit ?? {}) };
  const was = manTotal(sample);
  const kitNow = kitArmourOf(sample);
  const kitBase = kits.find((kit) => kit.kind === kitNow.kind && kit.key === kitNow.key)?.kit ?? 0;
  // (One man edited stands for his unit: a share of women on one man rounds to a man or a woman.)
  const current = () => editFighter(sample, draft);

  const perMan = panelEl('b');
  const perWas = panelEl('span');
  const fedWords = panelEl('b');
  const womenWords = panelEl('b');
  const note = panelEl('span', { className: 'note' });
  const pic = panelEl('span', { className: 'pic' });
  paint?.(pic);
  /** The costs and words as the draft now stands. */
  const show = () => {
    const one = current();
    perMan.textContent = t('muster.oz', { n: ounces(manCost(one).total) });
    perWas.textContent = t(single ? 'muster.ed.was' : 'muster.ed.perMan', { n: ounces(was) });
    fedWords.textContent = `${t('muster.ed.kcal', { n: one.calories.toLocaleString() })} · ${t('muster.oz', { n: ounces(manCost(one).food) })}`;
    const women = draft.women ?? womenNow;
    womenWords.textContent = single ? t(women >= 0.5 ? 'muster.ed.woman' : 'muster.ed.man') : t('muster.ed.share', { n: Math.round(women * 100) });
    note.textContent = noteOf?.(draft) ?? '';
  };
  // (The slider's ends put out to the step, past fedRange's; fedCalories holds a value there to the range.)
  const [fedLeast, fedMost] = fedRange().map((end, at) => (at ? Math.ceil(end * 20) : Math.floor(end * 20)) / 20);
  const fed = panelSlider({
    className: 'fed', min: fedLeast, max: fedMost, step: 0.05, value: draft.fed ?? fedOf(sample), label: t('muster.ed.fed'),
    words: [t('muster.ed.starving'), t('muster.ed.fat')],
    oninput: (value) => { draft.fed = value; show(); },
  });
  const sexLabel = t(single ? 'muster.ed.sex' : 'muster.ed.women');
  const women = panelSlider({
    className: 'women', min: 0, max: 1, step: single ? 1 : 0.05, value: Math.round((draft.women ?? womenNow) * (single ? 1 : 20)) / (single ? 1 : 20), label: sexLabel,
    words: single ? [t('muster.ed.man'), t('muster.ed.woman')] : [t('muster.ed.allMen'), t('muster.ed.allWomen')],
    oninput: (value) => { draft.women = value; show(); },
  });
  const chips = panelEl('div', { className: 'chips', role: 'radiogroup', ariaLabel: t('muster.ed.armour') });
  const drawChips = () => {
    const chosen = draft.armour ?? kitNow;
    chips.replaceChildren(...kits.map((kit) => {
      const on = kit.kind === chosen.kind && kit.key === chosen.key;
      const more = Math.round(kit.kit - kitBase);
      return panelEl('button', {
        type: 'button', role: 'radio', className: `chip${on ? ' on' : ''}`, ariaChecked: String(on),
        onclick: () => { draft.armour = { kind: kit.kind, key: kit.key }; drawChips(); show(); },
      }, panelEl('span', { textContent: tname(kit.name) }), panelEl('small', { textContent: `${more >= 0 ? '+' : '−'}${Math.abs(more)}` }));
    }));
  };
  drawChips();
  // (The kit he wears brought into view in the row, where the row scrolls; the row alone, never the sheet sideways.)
  requestAnimationFrame(() => {
    const on = chips.querySelector('.chip.on');
    if (!on || chips.scrollWidth <= chips.clientWidth) return;
    const [row, chip] = [chips.getBoundingClientRect(), on.getBoundingClientRect()];
    chips.scrollLeft += chip.left - row.left - (row.width - chip.width) / 2;
  });
  show();
  return [
    panelEl('div', { className: 'head' }, pic,
      panelEl('div', { className: 'who' }, panelEl('h3', { textContent: name }), panelEl('span', { className: 'sub', textContent: sub })),
      panelEl('div', { className: 'per', title: t('muster.ppp') }, perMan, perWas)),
    panelEl('p', { className: 'ppp', textContent: t('muster.ppp') }),
    panelEl('div', { className: 'row' }, panelEl('div', { className: 'row-head' }, panelEl('span', { textContent: t('muster.ed.fed') }), fedWords), fed,
      panelEl('span', { className: 'hint', textContent: t('muster.ed.fedNote', { n: ARMY_COST.haul }) })),
    panelEl('div', { className: 'row' }, panelEl('div', { className: 'row-head' }, panelEl('span', { textContent: t('muster.ed.armour') })), chips),
    panelEl('div', { className: 'row' }, panelEl('div', { className: 'row-head' }, panelEl('span', { textContent: sexLabel }), womenWords), women),
    ...(extra?.(current, draft) ?? []),
    panelEl('div', { className: 'foot' }, note,
      panelEl('button', { type: 'button', textContent: t('muster.ed.cancel'), onclick: () => onCancel?.() }),
      panelEl('button', { type: 'button', className: 'primary', textContent: t('muster.ed.apply'), onclick: () => onApply({ ...draft }) })),
  ];
}

/** The setup screen's unit editor: every man of `unit` on the side changed at once (unitedit.js applyUnitEdit). */
export function openEditor(ctx, corner, unit) {
  const mine = ctx.sides[corner];
  const keyOf = (inputs) => ctx.unitIdOf(corner, inputs);
  const sample = unitSample(ctx, corner, unit);
  const theirs = mine.men.filter((inputs) => keyOf(inputs) === unit.id);
  openSheet(ctx, 'setup-editor', ...unitEditor({
    sample, kits: armourChoices(kitKindsOf(unit.faction ?? ctx.army.factions?.(corner) ?? ctx.army.faction?.(corner)), sample), name: panelWords(unit.label),
    sub: t('muster.ed.onField', { arm: t(`muster.arm.${armOf(sample)}`), n: theirs.length }),
    paint: (pic) => paintPortrait(ctx, pic, unit, sample, corner),
    womenNow: womenOf(theirs), edit: mine.edits?.[unit.id],
    noteOf: (draft) => t('muster.ed.note', { n: theirs.length, cost: ounces(sideCostOf(applyUnitEdit(mine.men, unit.id, draft, keyOf))) }),
    onCancel: () => closeSheet(ctx),
    onApply: (draft) => {
      const keep = ctx.own(corner);
      keep.edits = { ...(keep.edits ?? {}), [unit.id]: draft };
      ctx.replaceMen(corner, applyUnitEdit(keep.men, unit.id, draft, keyOf));
      ctx.samples?.clear();
      ctx.changed(corner);
      closeSheet(ctx);
      ctx.refresh();
    },
  }));
}

/** The side being set up as a setup (savedsetups.js): each man's full inputs (without the battle's own tags), his unit, his place as his side sees it, the general. */
function setupOf(ctx, corner) {
  const sign = corner === 'red' ? -1 : 1;
  const mine = ctx.sides[corner];
  const general = ctx.generalOf(corner);
  const held = ctx.army.factions?.(corner) ?? [ctx.army.faction(corner)];
  return {
    faction: held[0],
    allies: held.slice(1),
    edits: structuredClone(mine.edits ?? {}),
    men: mine.men.map((inputs, index) => {
      const { leads, saved, ...own } = inputs;
      return { unit: ctx.unitIdOf(corner, inputs) ?? 'unit', inputs: own, at: [sign * mine.places[index][0], sign * mine.places[index][1]], ...(inputs === general ? { leads: true } : {}) };
    }),
  };
}

/**
 * The saved setups: the side being set up kept under a name, the setups kept in this browser to load onto it (or forget),
 * and its code to copy, or a code pasted to load.
 */
export function openSetups(ctx) {
  const corner = ctx.view.corner;
  const storage = ctx.army.storage;
  const note = panelEl('p', { className: 'note', ariaLive: 'polite' });
  const name = panelEl('input', { type: 'text', placeholder: t('muster.set.name'), ariaLabel: t('muster.set.name'), maxLength: 40 });
  const list = panelEl('div', { className: 'setup-list' });
  const code = panelEl('textarea', { readOnly: true, rows: 2, className: 'setup-code', hidden: true, ariaLabel: t('muster.set.code') });
  const paste = panelEl('textarea', { rows: 2, placeholder: t('muster.set.paste'), ariaLabel: t('muster.set.paste') });
  const load = (setup) => {
    if (!setup) {
      note.textContent = t('muster.set.bad');
      return;
    }
    closeSheet(ctx);
    ctx.army.load(corner, setup);
  };
  const drawList = () => {
    const kept = Object.entries(savedSetups(storage)).filter(([, entry]) => !entry.fighter).sort((a, b) => (b[1].saved ?? 0) - (a[1].saved ?? 0));
    list.replaceChildren(...(kept.length ? kept.map(([key, entry]) => panelEl('div', { className: 'setup-kept' },
      panelEl('div', { className: 'words' }, panelEl('b', {}, factionEmblem(entry.faction), key), panelEl('span', { textContent: t('muster.set.line', { n: entry.men ?? 0, faction: [entry.faction, ...(Array.isArray(entry.allies) ? entry.allies : [])].map((each) => tname(POLITIES[polityKey(each)]?.label ?? '')).filter(Boolean).join(getLang() === 'zh' ? '与' : ' & ') }) })),
      panelEl('button', { type: 'button', textContent: t('muster.set.load'), onclick: () => load(loadSavedSetup(key, storage)) }),
      panelEl('button', { type: 'button', className: 'icon', title: t('muster.set.delete', { name: key }), ariaLabel: t('muster.set.delete', { name: key }), onclick: () => { deleteSetup(key, storage); drawList(); } }, uiIcon('trash'))))
      : [panelEl('p', { className: 'note', textContent: t('muster.set.none') })]));
  };
  const save = () => {
    const key = name.value.trim();
    if (!key) {
      name.focus();
      return;
    }
    note.textContent = saveSetup(key, setupOf(ctx, corner), storage) ? t('muster.set.saved', { name: key }) : t('muster.set.cantSave');
    drawList();
  };
  name.addEventListener('keydown', (event) => { if (event.key === 'Enter') save(); });
  const copy = () => {
    code.value = setupCode(setupOf(ctx, corner));
    code.hidden = false;
    code.select();
    const written = globalThis.navigator?.clipboard?.writeText?.(code.value);
    if (written) written.then(() => { note.textContent = t('muster.set.copied'); }, () => { note.textContent = t('muster.set.copyBy'); });
    else note.textContent = t('muster.set.copyBy');
  };
  const sideName = corner === ctx.playerCorner() ? t('muster.yourSide') : t('muster.enemy');
  openSheet(ctx, 'setup-setups',
    panelEl('div', { className: 'head' }, panelEl('div', { className: 'who' }, panelEl('h3', { textContent: t('muster.set.title') }), panelEl('span', { className: 'sub', textContent: t('muster.set.onto', { side: sideName }) })),
      panelEl('button', { type: 'button', className: 'icon', title: t('muster.set.close'), ariaLabel: t('muster.set.close'), onclick: () => closeSheet(ctx) }, uiIcon('back'))),
    panelEl('div', { className: 'setup-name' }, name, panelEl('button', { type: 'button', className: 'primary', onclick: save }, uiIcon('save'), panelEl('span', { textContent: t('muster.set.save') }))),
    list,
    panelEl('div', { className: 'row' }, panelEl('div', { className: 'row-head' }, panelEl('span', { textContent: t('muster.set.code') })),
      panelEl('div', { className: 'setup-codes' }, panelEl('button', { type: 'button', onclick: copy }, uiIcon('copy'), panelEl('span', { textContent: t('muster.set.copy') })), code),
      panelEl('div', { className: 'setup-codes' }, paste, panelEl('button', { type: 'button', textContent: t('muster.set.loadCode'), onclick: () => load(setupFromCode(paste.value)) }))),
    note);
  drawList();
}
