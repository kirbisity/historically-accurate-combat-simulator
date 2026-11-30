// The setup screen of a battle (muster.js does the reckoning; musterpanel.js draws its tools, its unit strip and its sheets):
// the floor seen from above, to scale, one side set up at a time on the whole screen (spec goals 6 and 11, mock-up A). A
// switch at the top picks the side, Your side or Enemy, each with what it costs (armycost.js); the side being set up has
// its ground at the foot of the map in a gold dashed box, the other side's ground darkened beyond it with its men faint.
// Under the map are the tools (Clear all, and in a custom battle Random, the tier and enemy budget sliders and the saved
// setups), and under them the strip of unit pictures: tap one, then tap the ground for one man of it or drag a box to fill
// it (the count comes from the box, shown as it is drawn). Dragging a man moves him; tapping one picks him (play as him,
// make him the general, or take him out), or with no unit picked takes him out at once. The map zooms with the wheel, a
// pinch or its buttons, and moves with the hand button or two fingers.
//
// A custom battle (`army`, from custombattleview.js) also rolls random armies, edits a unit's men in bulk (unitedit.js),
// keeps setups (savedsetups.js), and has its enemy, where the game rolled it, rolled again to cost what the player's side
// costs whenever that side changes (custombattle.js matchEnemy); an enemy the player changes by hand is his from then on.
// A set battle (Agincourt and the rest) places men only: no Random, no sliders, no editor, its armies as history had them.
//
// What it hands back (`onStart(setup)`) is muster.js musterLevel's setup: each side's men, the places of a side set up by
// hand, and the man played.
//
// Locked (`locked`: Last Stand Squad's placing, its men already chosen), only the sides in `corners` are shown, and nobody
// is added or taken out: the men are dragged to their places, or a man tapped and then the ground, or all drawn up again
// in a formation (in the strip's place).

import { boxFill, capsOf, drawUp, intoZone, inZone, MUSTER, roomFor, unitOf, unitsOf, zoneOf } from './muster.js';
import { STYLES } from './moves.js';
import { WORLD } from './physics.js';
import { onLangChange, SEP, t, tname } from './i18n.js';
import { uiIcon } from './uiicons.js';
import { factionEmblem, sideFactionOf } from './emblems.js';
import { applyUnitEdit } from './unitedit.js';
import { closeSheet, drawStrip, drawTools, sideCostOf } from './musterpanel.js';

// The map's look: the floor's colour by its place (the ground it is drawn on), the sides' colours, sizes.
const MUSTER_VIEW = {
  ground: { lastgate: '#5a5a4c', plain: '#6c6a40', sengoku: '#66753f', town: '#6a645a', jiangnan: '#5a6058', cajamarca: '#8c7556', coastFort: '#a08e64', port: '#3c3e44', mobei: '#857a5e', catalaunian: '#7c8a44', carrhae: '#c2ac84', sarhu: '#8a7e52' },
  side: { red: '#e0353b', blue: '#3a74ec' },
  gold: '#ffcf4a',
  gilt: '#d8b25e',
  // A man's dot (m of radius, and at least this many px); a rider's the size of his horse.
  man: 0.38,
  rider: 0.75,
  minDot: 3,
  // The other side's men, faint.
  otherAlpha: 0.4,
  // A tap finds the man within this (m, or px if more).
  reach: 0.7,
  reachPx: 16,
  // A press that moves less than this (px) is a tap; more, a drag.
  tap: 7,
  // The map's margin (px) round the floor, and its grid (m).
  margin: 10,
  grid: 5,
  // A man put down by a tap with no room where he was tapped: the nearest open spot (m apart).
  spacing: 1.2,
  rowSpacing: 1.5,
  // Zoom: how far in (times the whole floor), each button's step, and the wheel's (per 100 px of scroll).
  zoomMost: 6,
  zoomStep: 1.5,
  wheelStep: 1.25,
  // The enemy is rolled again to the player's side's cost this long (ms) after his side last changed, so a run of taps
  // rolls it once, not at every man.
  matchAfter: 600,
};

/** A label kept English in the data ("Ashigaru · Yari", a side's name), each part in the language in force. */
const musterWords = (line) => String(line ?? '').split(SEP).map(tname).join(SEP);
/** A label given as a string, or as a function (read again when the language changes). */
const musterLabel = (label) => (typeof label === 'function' ? label() : label);

const musterEl = (tag, props = {}, ...children) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children.filter((child) => child !== null && child !== undefined));
  return node;
};

/**
 * Open the setup screen for a battle in `root`: `key` and `level` (scenarios.js battleOf, or a custom battle's:
 * custombattle.js customLevel, with its men's `places`, `leaders`, `generated` and `edits`), `onStart(setup)` when the player
 * starts it, `onBack()` to go back, `onChange(sides, lead, options)` whenever an army changes (a custom battle keeps it),
 * the words of its back, reset and start buttons (each a string, or a function that gives it in the language in force, so a
 * switch while the screen is open redraws it), `army` a custom battle's random armies, matching and setups
 * (custombattleview.js), `portrait(key, inputs)` a man drawn live where the pre-drawn sheet has no picture of him (main.js),
 * and `start` where to open ({ corner }).
 */
export function musterScreen(root, { key, level, onStart, onBack, onChange = null, lead = null, formations = {}, backLabel = () => t('muster.back'), resetLabel = () => t('muster.reset'), locked = false, corners = ['red', 'blue'], startLabel = () => t('muster.fight'), lede = null, army = null, portrait = null, start: opening = null }) {
  const cast = level.cast(Math.random);
  const units = { red: unitsOf(level, 'red'), blue: unitsOf(level, 'blue') };
  // Each side: the level's own (`custom` false: its men drawn where the level puts them), or the player's (a custom battle's
  // men where he left them); whether the game rolled it (`generated`), its general (`leader`, his inputs) and its unit edits.
  const fresh = (corner) => {
    const side = level.places
      ? { custom: true, men: cast[corner].slice(), places: level.places[corner].map((place) => place.slice()), formation: formations[corner] ?? 'hand' }
      : { custom: false, men: cast[corner].slice(), places: drawUp(level, corner, cast[corner], 'level'), formation: 'level' };
    return { ...side, generated: Boolean(level.generated?.[corner]), leader: side.men[level.leaders?.[corner] ?? -1] ?? null, edits: structuredClone(level.edits?.[corner] ?? {}) };
  };
  const sides = { red: fresh('red'), blue: fresh('blue') };
  const caps = capsOf(level);
  const startCorner = lead?.corner && corners.includes(lead.corner) ? lead.corner : corners[0];
  const view = {
    corner: opening?.corner && corners.includes(opening.corner) ? opening.corner : startCorner,
    // The unit a tap puts down, per side (its id), or null: none picked.
    brush: { red: null, blue: null },
    // The strip's order per side, kept while the side is set up so a card does not jump as men are added (null: reckon it again).
    order: { red: null, blue: null },
    selected: null,
    // The man played: { corner, man } (his inputs), or null for the usual choice of side.
    lead: lead && sides[lead.corner]?.men[lead.index] ? { corner: lead.corner, man: sides[lead.corner].men[lead.index] } : null,
    note: '',
    // The map's zoom (1: the whole floor) and how far it is moved (px), and whether a drag moves it (the hand button) rather than drawing a block.
    zoom: 1,
    pan: [0, 0],
    panning: false,
    // The custom battle's sliders: the tier random armies are rolled at, the enemy's budget as a scale of the player's cost.
    tier: army?.tier ?? 0.5,
    budgetScale: army?.budgetScale ?? 1,
  };

  root.replaceChildren();
  root.className = `screen muster setup${locked ? ' locked' : ''}${army ? ' custom' : ''}`;
  const back = musterEl('button', { className: 'back setup-back', type: 'button', onclick: () => { clearTimeout(matchTimer); onBack(); } });
  const switcher = musterEl('div', { className: 'setup-switch', role: 'tablist' });
  const title = musterEl('div', { className: 'titles' }, musterEl('h1'), musterEl('p', { className: 'lede' }));
  const start = musterEl('button', { type: 'button', className: 'primary setup-start' });
  const head = musterEl('header', { className: 'muster-head setup-top' }, back, corners.length > 1 ? switcher : title, start);
  const canvas = musterEl('canvas', { className: 'muster-canvas' });
  const pick = musterEl('div', { className: 'muster-pick', hidden: true });
  const hint = musterEl('div', { className: 'muster-hint' });
  const zoomBar = musterEl('div', { className: 'muster-zoom' });
  const map = musterEl('div', { className: 'muster-map' }, canvas, pick, hint, zoomBar);
  const tools = musterEl('div', { className: 'setup-tools' });
  const strip = musterEl('div', { className: 'setup-strip' });
  const rail = musterEl('div', { className: 'setup-rail' }, tools, strip);
  const sheet = musterEl('div', { className: 'setup-sheet', hidden: true });
  root.append(head, musterEl('div', { className: 'setup-body' }, map, rail), sheet);

  /** The head's words, in the language in force. */
  const label = () => {
    back.replaceChildren(uiIcon('back'), musterEl('span', { className: 'setup-back-words', textContent: musterLabel(backLabel).replace(/^←\s*/, '') }));
    back.title = musterLabel(backLabel).replace(/^←\s*/, '');
    title.querySelector('h1').textContent = tname(level.title);
    title.querySelector('.lede').textContent = musterLabel(lede) ?? '';
    start.replaceChildren(uiIcon('play'), musterEl('span', { textContent: musterLabel(startLabel).replace(/^▶\s*/, '') }));
  };

  const other = (corner) => (corner === 'red' ? 'blue' : 'red');
  const side = () => sides[view.corner];
  const unitById = (corner, id) => units[corner].find((unit) => unit.id === id);
  // (Each man's unit found once: the strip and the costs ask at every change, of every man.)
  const unitIds = new WeakMap();
  const unitIdOf = (corner, inputs) => {
    if (!unitIds.has(inputs)) unitIds.set(inputs, unitOf(units[corner], inputs)?.id ?? null);
    return unitIds.get(inputs);
  };
  const kindOf = (corner, inputs) => musterWords(unitOf(units[corner], inputs)?.label ?? STYLES[inputs.style]?.label ?? inputs.style);
  // The unit a tap puts down at first: the side's first on the field (else its first), so a tap on a man picks him rather than takes him out.
  for (const corner of ['red', 'blue']) view.brush[corner] = locked ? null : (units[corner].find((unit) => sides[corner].men.some((inputs) => unitIdOf(corner, inputs) === unit.id)) ?? units[corner][0])?.id ?? null;

  // The side the player plays: the man played's, else the first shown (red's).
  const playerCorner = () => view.lead?.corner ?? corners[0];
  /** One man of a unit, the side's `index`th: a custom battle's unit makes him from his place on the side (seeded), a set battle's at random. */
  const makeMan = (unit, index) => (unit.matches ? unit.make(index) : unit.make(Math.random));

  /** A side about to be changed by hand: from here on it is the player's (the level's men, where they stood, to start from), and no longer the game's to roll again. */
  function own(corner) {
    sides[corner].custom = true;
    sides[corner].generated = false;
    return sides[corner];
  }

  /** A side's men replaced by others in the same places (a unit edit): the man played and the general followed to their new selves. */
  function replaceMen(corner, men) {
    const mine = sides[corner];
    const at = (inputs) => mine.men.indexOf(inputs);
    if (view.lead?.corner === corner && at(view.lead.man) >= 0) view.lead = { corner, man: men[at(view.lead.man)] };
    if (mine.leader && at(mine.leader) >= 0) mine.leader = men[at(mine.leader)];
    mine.men = men;
  }

  /** A side's unit edits over its men again (after men of an edited unit are added: the women's share is the unit's whole). */
  function reapplyEdits(corner) {
    let men = sides[corner].men;
    for (const [id, edit] of Object.entries(sides[corner].edits ?? {})) men = applyUnitEdit(men, id, edit, (inputs) => unitIdOf(corner, inputs));
    replaceMen(corner, men);
  }

  /**
   * Sides handed back by the custom battle (a random roll, the enemy matched, a setup loaded): { sides: { [corner]: { men,
   * places, leader (index), generated, edits } }, lead: { corner, index } | null | undefined (left as it is) }.
   */
  function adopt(result) {
    if (!result) return;
    for (const [corner, given] of Object.entries(result.sides ?? {})) {
      if (view.lead?.corner === corner && result.lead === undefined) view.lead = null;
      sides[corner] = { custom: true, men: given.men, places: given.places, formation: 'hand', generated: Boolean(given.generated), leader: given.men[given.leader ?? -1] ?? null, edits: given.edits ?? {} };
      view.order[corner] = null;
      if (view.selected?.corner === corner) view.selected = null;
    }
    if (result.lead !== undefined) view.lead = result.lead && sides[result.lead.corner]?.men[result.lead.index] ? { corner: result.lead.corner, man: sides[result.lead.corner].men[result.lead.index] } : null;
  }

  // ---- The enemy matched to the player's cost ---------------------------------------------

  let matchTimer = null;
  let matchedCost = null;
  /** The player's side changed what it costs: the enemy, if the game rolled it, rolled again to match, a moment later. */
  function changed(corner) {
    if (!army || corner !== playerCorner()) return;
    clearTimeout(matchTimer);
    matchTimer = setTimeout(matchNow, MUSTER_VIEW.matchAfter);
  }
  /** The enemy matched now, if it is the game's and the player's side's cost has moved since it last was. */
  function matchNow() {
    clearTimeout(matchTimer);
    matchTimer = null;
    if (!army || !root.contains(head)) return;
    const enemy = other(playerCorner());
    const cost = Math.round(sideCostOf(sides[playerCorner()].men));
    if (!sides[enemy].generated || cost === matchedCost) return;
    matchedCost = cost;
    adopt(army.match());
    refresh();
  }

  // ---- Adding and taking out ---------------------------------------------------------------

  /** A free place for one more man of a side drawn up by hand: the nearest open spot to the middle of its front, then back. */
  function freePlace(corner) {
    const sign = corner === 'red' ? -1 : 1;
    const front = Math.max(MUSTER.neutral, level.formation?.[corner]?.front ?? 0);
    const taken = sides[corner].places;
    const files = Math.ceil(2 * level.arena.halfZ / MUSTER_VIEW.spacing);
    const ranks = Math.ceil(2 * level.arena.halfX / MUSTER_VIEW.rowSpacing);
    for (let rank = 0; rank < ranks; rank += 1) {
      for (let file = 0; file < files; file += 1) {
        const across = (file % 2 ? 1 : -1) * Math.ceil(file / 2) * MUSTER_VIEW.spacing;
        const spot = intoZone(level, corner, [sign * (front + rank * MUSTER_VIEW.rowSpacing), across]);
        if (taken.every(([x, z]) => Math.hypot(x - spot[0], z - spot[1]) > MUSTER_VIEW.spacing * 0.75)) return spot;
      }
    }
    return intoZone(level, corner, [sign * front, 0]);
  }

  const sizes = () => ({ red: sides.red.men.length, blue: sides.blue.men.length });
  /** Say so when the caps (muster.js capsOf) let in fewer than were asked for. */
  function sayCapped(corner, fits, count) {
    if (fits < count) say(sides[corner].men.length + fits >= caps.side ? t('muster.capSide', { n: caps.side }) : t('muster.capTotal', { n: caps.total }));
  }

  /** Men of a unit put at these places (a tap's one, a box's many). */
  function addAt(corner, unit, spots) {
    if (!unit || !spots.length) return;
    const mine = own(corner);
    for (const spot of spots) {
      mine.men.push(makeMan(unit, mine.men.length));
      mine.places.push(intoZone(level, corner, spot));
    }
    mine.formation = 'hand';
    if (mine.edits?.[unit.id]) reapplyEdits(corner);
    changed(corner);
  }

  /** One man of the brush's unit where the ground was tapped (if the caps let him in). */
  function addOne(corner, at) {
    const unit = unitById(corner, view.brush[corner]);
    if (!unit) {
      say(t('muster.pickFirst'));
      return;
    }
    const fits = roomFor(level, sizes(), corner, 1);
    sayCapped(corner, fits, 1);
    if (fits) addAt(corner, unit, [at]);
  }

  /** Fill a box dragged on the ground ([x, z] corners) with men of the brush's unit, in ranks facing the enemy (muster.js boxFill). */
  function fillBox(corner, from, to) {
    const unit = unitById(corner, view.brush[corner]);
    if (!unit) {
      say(t('muster.pickFirst'));
      return;
    }
    const spots = boxFill(level, corner, from, to, unit, sizes());
    // (How many the box itself held, before the caps: said if they cut it short.)
    sayCapped(corner, spots.length, boxFill({ ...level, caps: { side: Infinity, total: Infinity } }, corner, from, to, unit).length);
    addAt(corner, unit, spots);
  }

  /** Take a man out of his side. */
  function remove(corner, index) {
    const mine = own(corner);
    const [gone] = mine.men.splice(index, 1);
    mine.places.splice(index, 1);
    if (view.lead?.man === gone) view.lead = null;
    if (mine.leader === gone) mine.leader = null;
    view.selected = null;
    changed(corner);
  }

  /** Every man of a side taken out (Clear all). */
  function clearSide(corner) {
    const mine = own(corner);
    mine.men = [];
    mine.places = [];
    mine.leader = null;
    mine.formation = 'hand';
    if (view.lead?.corner === corner) view.lead = null;
    view.selected = null;
    view.order[corner] = null;
    changed(corner);
  }

  /** A side as the level has it again (a set battle's reset). */
  function resetSide(corner) {
    if (view.lead?.corner === corner && !cast[corner].includes(view.lead.man)) view.lead = null;
    sides[corner] = fresh(corner);
    view.selected = null;
    view.order[corner] = null;
  }

  /** A side drawn up in a formation (locked: Last Stand Squad's men). */
  function drawUpSide(corner, shape) {
    const mine = own(corner);
    mine.formation = shape;
    mine.places = drawUp(level, corner, mine.men, shape);
  }

  // ---- The map ---------------------------------------------------------------------------

  /**
   * The map's frame: the floor's scale (px/m), where its middle is, which way it lies (portrait: the lines across it), and
   * `turn`, which end the side being set up stands at: always the foot of the map (upright) or its right (on its side).
   */
  function frame() {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    const along = 2 * level.arena.halfX;
    const across = 2 * level.arena.halfZ;
    // Whichever way round shows the floor the bigger (a phone held upright: the lines across it).
    const fit = (w, h) => Math.min((width - 2 * MUSTER_VIEW.margin) / w, (height - 2 * MUSTER_VIEW.margin) / h);
    const portrait = fit(across, along) > fit(along, across);
    const whole = Math.max(1, portrait ? fit(across, along) : fit(along, across));
    const scale = whole * view.zoom;
    // Moved no further than keeps some of the floor in sight.
    const reach = [(portrait ? across : along) * scale / 2, (portrait ? along : across) * scale / 2];
    view.pan = view.pan.map((offset, axis) => Math.max(-reach[axis], Math.min(reach[axis], offset)));
    // (Red's ground is the floor's -x: upright it is at the foot as drawn, on its side at the left, so turned there.)
    const turn = (view.corner === 'red') === portrait ? 1 : -1;
    return { width, height, portrait, scale, whole, turn, cx: width / 2 + view.pan[0], cy: height / 2 + view.pan[1] };
  }

  /** Zoom by `factor` about a point on the map (px): the floor under it stays under it. */
  function zoomAt(factor, [px, py] = [canvas.clientWidth / 2, canvas.clientHeight / 2]) {
    const before = frame();
    const zoom = Math.max(1, Math.min(MUSTER_VIEW.zoomMost, view.zoom * factor));
    const ratio = zoom / view.zoom;
    view.zoom = zoom;
    view.pan = [px - (px - before.cx) * ratio - before.width / 2, py - (py - before.cy) * ratio - before.height / 2];
    if (zoom === 1) view.pan = [0, 0];
    refresh();
  }
  /** A place on the floor ([x, z], m) on the map (px), and back. */
  const toScreen = (f, [x, z]) => (f.portrait ? [f.cx + f.turn * z * f.scale, f.cy - f.turn * x * f.scale] : [f.cx + f.turn * x * f.scale, f.cy + f.turn * z * f.scale]);
  const toFloor = (f, [px, py]) => (f.portrait ? [f.turn * (f.cy - py) / f.scale, f.turn * (px - f.cx) / f.scale] : [f.turn * (px - f.cx) / f.scale, f.turn * (py - f.cy) / f.scale]);

  /** The general of a side: the man he set as its general, else the man played if he is on it. */
  // (Else, as the battle will choose: physics.js raiseStandards' leader, the man who `leads` or the one nearest the side's
  // middle, on a side big enough to have one: a set battle's, or a side being watched.)
  const generalOf = (corner) => {
    const mine = sides[corner];
    if (mine.leader) return mine.leader;
    if (view.lead?.corner === corner) return view.lead.man;
    if (mine.men.length < WORLD.standard.minSide) return null;
    const leads = mine.men.find((inputs) => inputs.leads);
    if (leads) return leads;
    const middle = mine.places.reduce((sum, [x, z]) => [sum[0] + x / mine.places.length, sum[1] + z / mine.places.length], [0, 0]);
    let best = 0;
    mine.places.forEach(([x, z], index) => { if (Math.hypot(x - middle[0], z - middle[1]) < Math.hypot(mine.places[best][0] - middle[0], mine.places[best][1] - middle[1])) best = index; });
    return mine.men[best];
  };

  function draw() {
    const f = frame();
    const ratio = window.devicePixelRatio || 1;
    if (canvas.width !== Math.round(f.width * ratio) || canvas.height !== Math.round(f.height * ratio)) {
      canvas.width = Math.round(f.width * ratio);
      canvas.height = Math.round(f.height * ratio);
    }
    const g = canvas.getContext('2d');
    g.setTransform(ratio, 0, 0, ratio, 0, 0);
    g.clearRect(0, 0, f.width, f.height);
    const rect = (x0, z0, x1, z1) => {
      const a = toScreen(f, [x0, z0]);
      const b = toScreen(f, [x1, z1]);
      return [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1])];
    };
    const { halfX, halfZ } = level.arena;
    // The floor, its grid and the middle line.
    g.fillStyle = MUSTER_VIEW.ground[level.scene] ?? '#555a4a';
    g.fillRect(...rect(-halfX, -halfZ, halfX, halfZ));
    g.strokeStyle = 'rgba(255,255,255,0.07)';
    g.lineWidth = 1;
    g.beginPath();
    for (let x = -Math.floor(halfX / MUSTER_VIEW.grid) * MUSTER_VIEW.grid; x <= halfX; x += MUSTER_VIEW.grid) {
      const [a, b] = [toScreen(f, [x, -halfZ]), toScreen(f, [x, halfZ])];
      g.moveTo(...a);
      g.lineTo(...b);
    }
    for (let z = -Math.floor(halfZ / MUSTER_VIEW.grid) * MUSTER_VIEW.grid; z <= halfZ; z += MUSTER_VIEW.grid) {
      const [a, b] = [toScreen(f, [-halfX, z]), toScreen(f, [halfX, z])];
      g.moveTo(...a);
      g.lineTo(...b);
    }
    g.stroke();
    // The level's marks on the ground (`level.marks`: Last Stand Squad's wall and gateway), lines from [x, z] to [x, z].
    for (const mark of level.marks ?? []) {
      g.strokeStyle = mark.colour ?? 'rgba(255,255,255,0.6)';
      g.lineWidth = Math.max(2, (mark.width ?? 0.4) * f.scale);
      g.beginPath();
      g.moveTo(...toScreen(f, mark.from));
      g.lineTo(...toScreen(f, mark.to));
      g.stroke();
    }
    // The other side's ground darkened (everything but this side's ground, where one side alone is shown: Last Stand Squad's).
    const mine = zoneOf(level, view.corner);
    const mineRect = rect(mine.x[0], mine.z[0], mine.x[1], mine.z[1]);
    const theirs = corners.includes(other(view.corner)) ? zoneOf(level, other(view.corner)) : null;
    if (theirs) {
      const [x, y, w, h] = rect(theirs.x[0], theirs.z[0], theirs.x[1], theirs.z[1]);
      g.fillStyle = 'rgba(0,0,0,0.38)';
      g.fillRect(x, y, w, h);
      g.strokeStyle = `${MUSTER_VIEW.side[other(view.corner)]}88`;
      g.strokeRect(x, y, w, h);
    }
    // This side's ground: a gold dashed box, lit faintly, its name in its corner.
    g.fillStyle = 'rgba(216,178,94,0.07)';
    g.fillRect(...mineRect);
    g.setLineDash([6, 4]);
    g.strokeStyle = 'rgba(216,178,94,0.8)';
    g.lineWidth = 1;
    g.strokeRect(...mineRect);
    g.setLineDash([]);
    g.strokeStyle = 'rgba(255,255,255,0.3)';
    g.strokeRect(...rect(-halfX, -halfZ, halfX, halfZ));
    // The men: the other side's faint; riders bigger, ringed; shooters with a pale dot; each general a gold diamond; the one played ringed in gold.
    for (const corner of [other(view.corner), view.corner]) {
      if (!corners.includes(corner)) continue;
      const shown = sides[corner];
      const general = generalOf(corner);
      g.globalAlpha = corner === view.corner ? 1 : MUSTER_VIEW.otherAlpha;
      shown.men.forEach((inputs, index) => {
        const [px, py] = toScreen(f, shown.places[index]);
        const rides = Boolean(inputs.mounted);
        const radius = Math.max(MUSTER_VIEW.minDot * (rides ? 1.5 : 1), (rides ? MUSTER_VIEW.rider : MUSTER_VIEW.man) * f.scale);
        g.beginPath();
        if (inputs === general) {
          const size = radius * 1.7 + 2;
          g.moveTo(px, py - size);
          g.lineTo(px + size, py);
          g.lineTo(px, py + size);
          g.lineTo(px - size, py);
          g.closePath();
          g.fillStyle = MUSTER_VIEW.gold;
        } else {
          g.arc(px, py, radius, 0, Math.PI * 2);
          g.fillStyle = MUSTER_VIEW.side[corner];
        }
        g.fill();
        g.lineWidth = rides ? 1.6 : 1;
        g.strokeStyle = rides ? '#f4e2b0' : 'rgba(0,0,0,0.6)';
        g.stroke();
        if (STYLES[inputs.style]?.ranged && inputs !== general) {
          g.beginPath();
          g.arc(px, py, radius * 0.4, 0, Math.PI * 2);
          g.fillStyle = 'rgba(255,255,255,0.85)';
          g.fill();
        }
        const chosen = view.selected?.corner === corner && view.selected.index === index;
        const played = view.lead?.corner === corner && view.lead.man === inputs;
        if (chosen || played) {
          g.beginPath();
          g.arc(px, py, radius * (inputs === general ? 2 : 1) + 4, 0, Math.PI * 2);
          g.lineWidth = 2;
          g.strokeStyle = played ? MUSTER_VIEW.gold : '#ffffff';
          g.stroke();
        }
      });
    }
    g.globalAlpha = 1;
    // The grounds' names: this side's in its box's far corner, the other's across its middle with its men.
    g.font = '600 10px "IBM Plex Sans Condensed", "Arial Narrow", sans-serif';
    g.textBaseline = 'top';
    g.textAlign = 'left';
    g.fillStyle = MUSTER_VIEW.gilt;
    const mineWord = (view.corner === playerCorner() ? t('muster.yourGround') : t('muster.enemyGround')).toUpperCase();
    g.fillText(mineWord, Math.max(4, mineRect[0] + 6), Math.max(4, mineRect[1] + 6));
    if (theirs) {
      const [x, y, w, h] = rect(theirs.x[0], theirs.z[0], theirs.x[1], theirs.z[1]);
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillStyle = 'rgba(236,229,211,0.6)';
      const word = other(view.corner) === playerCorner() ? t('muster.yourGround') : t('muster.enemyGround');
      g.fillText(t('muster.groundMen', { ground: word, n: sides[other(view.corner)].men.length }).toUpperCase(), x + w / 2, Math.min(f.height - 12, Math.max(12, y + h / 2)));
    }
    // The box being dragged out, and how many it holds.
    if (press?.box && press.moved) {
      const a = press.from;
      const b = press.to;
      const box = [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1])];
      g.setLineDash([5, 3]);
      g.strokeStyle = MUSTER_VIEW.gold;
      g.fillStyle = 'rgba(216,178,94,0.12)';
      g.lineWidth = 1.5;
      g.fillRect(...box);
      g.strokeRect(...box);
      g.setLineDash([]);
      const unit = unitById(view.corner, view.brush[view.corner]);
      if (unit) {
        const count = boxFill(level, view.corner, toFloor(f, a), toFloor(f, b), unit, sizes()).length;
        const words = t('muster.boxCount', { n: count, unit: musterWords(unit.label) });
        g.font = '600 11px "IBM Plex Mono", ui-monospace, monospace';
        g.textAlign = 'left';
        g.textBaseline = 'middle';
        const width = g.measureText(words).width + 12;
        const tagX = Math.min(f.width - width - 4, Math.max(4, box[0] + box[2] - width));
        const tagY = Math.min(f.height - 22, box[1] + box[3] + 4);
        g.fillStyle = MUSTER_VIEW.gilt;
        g.fillRect(tagX, tagY, width, 18);
        g.fillStyle = '#1b1508';
        g.fillText(words, tagX + 6, tagY + 9.5);
      }
    }
  }

  /** The man of the side being set up under a point on the map (px): { corner, index } or null (the other side's men are not to be touched here). */
  function manAt(f, point) {
    const reach = Math.max(MUSTER_VIEW.reach, MUSTER_VIEW.reachPx / f.scale);
    const floor = toFloor(f, point);
    let best = null;
    sides[view.corner].places.forEach(([x, z], index) => {
      const distance = Math.hypot(x - floor[0], z - floor[1]);
      if (distance < reach && (!best || distance < best.distance - 0.05)) best = { corner: view.corner, index, distance };
    });
    return best && { corner: best.corner, index: best.index };
  }

  // A press on the map: on a man (to move him, or a tap to pick him) or on open ground (a tap to put one down, a drag for a
  // box; with the hand on, or the right or middle button, a drag moves the map). Two fingers pinch to zoom and move it.
  let press = null;
  const fingers = new Map();
  let pinch = null;
  const spread = () => {
    const [a, b] = [...fingers.values()];
    return { apart: Math.hypot(a[0] - b[0], a[1] - b[1]), mid: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] };
  };
  canvas.addEventListener('pointerdown', (event) => {
    // (A pointer the browser no longer counts as down cannot be captured: the press goes on without it.)
    try {
      canvas.setPointerCapture(event.pointerId);
    } catch {
      // (Nothing to do: moves still reach the canvas while the finger is over it.)
    }
    const point = [event.offsetX, event.offsetY];
    fingers.set(event.pointerId, point);
    if (fingers.size === 2) {
      // A second finger: no man is put down or moved; the two zoom and move the map.
      press = null;
      pinch = spread();
      return;
    }
    if (fingers.size > 2) return;
    const f = frame();
    const man = manAt(f, point);
    // (Locked, open ground is never a block to fill: a drag on it moves the map.)
    const pans = view.panning || event.button === 1 || event.button === 2 || (locked && !man);
    press = { id: event.pointerId, from: point, to: point, last: point, man: pans ? null : man, moved: false, pans };
    press.box = !press.man && !pans;
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());
  canvas.addEventListener('pointermove', (event) => {
    if (fingers.has(event.pointerId)) fingers.set(event.pointerId, [event.offsetX, event.offsetY]);
    if (pinch && fingers.size === 2) {
      const now = spread();
      view.pan = [view.pan[0] + now.mid[0] - pinch.mid[0], view.pan[1] + now.mid[1] - pinch.mid[1]];
      zoomAt(now.apart / Math.max(1, pinch.apart), now.mid);
      pinch = now;
      return;
    }
    if (!press || event.pointerId !== press.id) return;
    press.to = [event.offsetX, event.offsetY];
    if (!press.moved && Math.hypot(press.to[0] - press.from[0], press.to[1] - press.from[1]) < MUSTER_VIEW.tap) return;
    press.moved = true;
    if (press.pans) {
      view.pan = [view.pan[0] + press.to[0] - press.last[0], view.pan[1] + press.to[1] - press.last[1]];
      press.last = press.to;
    } else if (press.man) {
      // Dragging a man: he goes where the finger is, inside his own side's zone.
      const mine = own(press.man.corner);
      mine.places[press.man.index] = intoZone(level, press.man.corner, toFloor(frame(), press.to));
      mine.formation = 'hand';
      view.selected = press.man;
    }
    // (While a box is dragged only the map is drawn again, for its count: the panel is unchanged.)
    if (press.box) draw();
    else refresh();
  });
  const release = (event) => {
    fingers.delete(event.pointerId);
    if (fingers.size < 2) pinch = null;
    if (!press || event.pointerId !== press.id) return;
    const done = press;
    press = null;
    const f = frame();
    if (done.pans) {
      // (Only the map moved; locked, a tap on open ground puts the man picked there.)
      if (locked && !done.moved) {
        const at = toFloor(f, done.from);
        const chosen = view.selected;
        if (chosen && inZone(level, chosen.corner, at, 0.5)) {
          own(chosen.corner).places[chosen.index] = intoZone(level, chosen.corner, at);
          sides[chosen.corner].formation = 'hand';
        } else say(chosen ? t('muster.putHim') : t('muster.tapMan'));
      }
    } else if (done.man && !done.moved) {
      // A tap on a man: with no unit picked, he is taken out; else picked (again: let go), to play as him, make him general or take him out.
      const same = view.selected?.corner === done.man.corner && view.selected.index === done.man.index;
      if (!locked && !view.brush[view.corner]) remove(done.man.corner, done.man.index);
      else view.selected = same ? null : done.man;
    } else if (!done.man && !done.moved) {
      // A tap on open ground: a man of the brush's kind there, if it is the side's ground.
      const at = toFloor(f, done.from);
      view.selected = null;
      if (inZone(level, view.corner, at, 0.5)) addOne(view.corner, at);
      else say(inZone(level, other(view.corner), at, 0.5) ? t('muster.otherSide') : t('muster.putMen'));
    } else if (!done.man && done.moved) fillBox(view.corner, toFloor(f, done.from), toFloor(f, done.to));
    refresh();
  };
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', (event) => {
    fingers.delete(event.pointerId);
    if (fingers.size < 2) pinch = null;
    if (press?.id === event.pointerId) press = null;
    refresh();
  });
  canvas.addEventListener('wheel', (event) => {
    event.preventDefault();
    zoomAt(MUSTER_VIEW.wheelStep ** (-event.deltaY / 100), [event.offsetX, event.offsetY]);
  }, { passive: false });

  function drawZoomBar() {
    zoomBar.replaceChildren(
      musterEl('button', { type: 'button', textContent: '+', title: t('muster.zoomIn'), ariaLabel: t('muster.zoomIn'), onclick: () => zoomAt(MUSTER_VIEW.zoomStep) }),
      musterEl('button', { type: 'button', textContent: '−', title: t('muster.zoomOut'), ariaLabel: t('muster.zoomOut'), disabled: view.zoom <= 1, onclick: () => zoomAt(1 / MUSTER_VIEW.zoomStep) }),
      musterEl('button', { type: 'button', textContent: '⤢', title: t('muster.whole'), ariaLabel: t('muster.wholeAria'), disabled: view.zoom <= 1, onclick: () => { view.zoom = 1; view.pan = [0, 0]; refresh(); } }),
      musterEl('button', { type: 'button', className: view.panning ? 'on' : '', title: t('muster.pan'), ariaLabel: t('muster.pan'), ariaPressed: String(view.panning), onclick: () => { view.panning = !view.panning; refresh(); } }, uiIcon('hand')));
  }

  // ---- The head, the man picked ------------------------------------------------------------

  function say(text) {
    view.note = text;
  }

  /** Show a side: its ground at the foot of the map, the whole floor in view; the enemy matched first, if it is due. */
  function showSide(corner) {
    if (corner !== playerCorner()) matchNow();
    closeSheet(ctx);
    view.corner = corner;
    view.selected = null;
    view.zoom = 1;
    view.pan = [0, 0];
    view.order[corner] = null;
    refresh();
  }

  function drawSwitch() {
    // The player's side first, then the enemy; each with what it costs to field.
    const order = [playerCorner(), other(playerCorner())].filter((corner) => corners.includes(corner));
    switcher.replaceChildren(...order.map((corner) => {
      const name = corner === playerCorner() ? t('muster.yourSide') : t('muster.enemy');
      const cost = Math.round(sideCostOf(sides[corner].men)).toLocaleString();
      return musterEl('button', {
        type: 'button', role: 'tab', className: `setup-side ${corner}${view.corner === corner ? ' on' : ''}`, ariaSelected: String(view.corner === corner),
        title: `${t('muster.costOf', { side: name, n: cost })}\n${t('muster.ppp')}`,
        onclick: () => showSide(corner),
      }, musterEl('b', {}, musterEl('i', { className: 'swatch', ariaHidden: 'true' }), factionEmblem(level.factions?.[corner] ?? sideFactionOf(sides[corner].men)), name), musterEl('span', { textContent: t('muster.oz', { n: cost }) }));
    }));
  }

  function drawPick() {
    const chosen = view.selected;
    pick.hidden = !chosen;
    if (!chosen) return;
    const mine = sides[chosen.corner];
    const inputs = mine.men[chosen.index];
    const played = view.lead?.man === inputs;
    if (locked) {
      pick.replaceChildren(musterEl('div', { className: 'muster-who' }, musterEl('b', { textContent: `${played ? '★ ' : ''}${tname(inputs.name)}` }), musterEl('span', { textContent: t('muster.moveHim', { kind: kindOf(chosen.corner, inputs) }) })));
      return;
    }
    const general = mine.leader === inputs;
    pick.replaceChildren(
      musterEl('div', { className: 'muster-who' }, musterEl('b', {}, general ? uiIcon('crown') : null, tname(inputs.name)), musterEl('span', { textContent: kindOf(chosen.corner, inputs) })),
      musterEl('button', { type: 'button', className: played ? 'on' : 'primary', textContent: played ? t('muster.playing') : t('muster.playAs'), onclick: () => {
        // (A side he takes a man of is no longer the game's to roll again under him; its men and their order are left as
        // they stand, so a set battle's side keeps the level's own formation.)
        if (!played) sides[chosen.corner].generated = false;
        view.lead = played ? null : { corner: chosen.corner, man: inputs };
        view.order[chosen.corner] = null;
        refresh();
      } }),
      // (A custom battle's side has a general of the player's choosing; a set battle's is history's.)
      army && !general ? musterEl('button', { type: 'button', onclick: () => { own(chosen.corner).leader = inputs; refresh(); } }, uiIcon('crown'), t('muster.makeGeneral')) : null,
      musterEl('button', { type: 'button', textContent: t('muster.remove'), onclick: () => { remove(chosen.corner, chosen.index); refresh(); } }));
  }

  // What the panel (musterpanel.js) works with: the screen's state and the changes it may make.
  const ctx = {
    level, units, sides, view, caps, army, portrait, locked, corners, root, tools, strip, sheet,
    resetLabel: () => musterLabel(resetLabel),
    other, playerCorner, unitById, unitIdOf, generalOf, makeMan,
    refresh: () => refresh(), say, own, replaceMen, adopt, clearSide, resetSide, drawUpSide, changed, matchNow,
    // The enemy has just been rolled to the player's side as it now stands (Random, the budget): not to be rolled again until that changes.
    matched: () => { clearTimeout(matchTimer); matchTimer = null; matchedCost = Math.round(sideCostOf(sides[playerCorner()].men)); },
  };

  function refresh() {
    drawZoomBar();
    if (corners.length > 1) drawSwitch();
    drawTools(ctx);
    drawStrip(ctx);
    drawPick();
    const unit = unitById(view.corner, view.brush[view.corner]);
    hint.textContent = view.note || (locked ? t('muster.hintLocked') : view.panning ? t('muster.hintPan') : unit ? t('muster.hintPlace') : t('muster.hintPick'));
    view.note = '';
    start.disabled = corners.some((corner) => !sides[corner].men.length);
    draw();
    onChange?.(sides, view.lead && { corner: view.lead.corner, index: sides[view.lead.corner].men.indexOf(view.lead.man) }, { tier: view.tier, budgetScale: view.budgetScale });
  }

  start.addEventListener('click', () => {
    // (The enemy matched first if a change to the player's side is still waiting to be matched.)
    if (matchTimer) matchNow();
    const played = view.lead && { corner: view.lead.corner, index: sides[view.lead.corner].men.indexOf(view.lead.man) };
    onStart({
      cast: { red: sides.red.men, blue: sides.blue.men },
      places: { red: sides.red.custom ? sides.red.places : null, blue: sides.blue.custom ? sides.blue.places : null },
      lead: played && played.index >= 0 ? played : null,
    });
  });

  // The enemy's cost as it was rolled: matched again only once the player's side costs something else.
  matchedCost = Math.round(sideCostOf(sides[playerCorner()].men));
  // Drawn again whenever the map's room changes (shown, turned, the window resized).
  new ResizeObserver(() => draw()).observe(map);
  label();
  refresh();
  // The language switched while the screen is open: its words again, the armies as they are; once it is left, nothing.
  const off = onLangChange(() => {
    if (!root.contains(head)) {
      off();
      return;
    }
    label();
    refresh();
  });
}
