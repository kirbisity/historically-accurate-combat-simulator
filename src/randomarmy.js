// Random armies (spec goal 3): a side rolled from its faction's period armies (scenarios.js ARMIES), as such an army was: a
// general in the faction's best kit, centre-back, and the rest mostly the army's common men. A tier from levies (0) to elite
// (1) moves the mix up, but even the best is a mix: elite men are a quarter at most, and usually only the general and his
// guards (battlegeneral.js, added on top by the battle) wear the best kit. Full plate is rare except with the English of
// 1415. A faction with no period army (the ring, the gladiators, the machines) rolls from its named fighters (roster.js
// WARRIORS), tiered by rating. With a budget (silver ounces, armycost.js) the side takes men until the next would pass it.
//
// Nothing here draws or fights: the setup screen (musterview.js) and the custom battle (custombattle.js) use it.

import { armyCost, manCost, noBetterKit } from './armycost.js';
import { themedMan } from './armythemes.js';
import { canRide, isMounted } from './horses.js';
import { STYLES } from './moves.js';
import { intoZone, MUSTER, zoneOf } from './muster.js';
import { outfitOf } from './outfits.js';
import { seededRandom, SPACING } from './physics.js';
import { armyTakes, POLITIES, POLITY_KEYS, polityArmies, polityKey, polityOfMan } from './factions.js';
import { cardByKey, cardsOf, ratingOf } from './roster.js';
import { ARMIES } from './scenarios.js';
import { WEAPONS } from './weapons.js';

/**
 * Each faction's periods (factions.js POLITIES `periods`, those with armies): the armies of `armies` (ARMIES keys, or one
 * rank of one: 'army.rank') were realistic together (not one decade: the user's call, 2026-11-28), and a side is rolled
 * from one period's. `general` and `retainer` (his guards) are a card key (roster.js CARDS) or a rank ({ army, rank, style });
 * `alt` a second general, taken one time in `altShare`; `weight` how often the period is rolled (1 if not given). Where the
 * user named a faction's general (the Ming's Iron Man, the Japanese daimyo, the European plate knight in each faction's
 * look, the Jurchen's Bayara: NAMED_GENERALS), every period has him and his retainers: an army of another period may give
 * the troops, never the general. A faction with no period army rolls from its own fighters (its cards).
 */
export const FACTION_ERAS = Object.fromEntries(POLITY_KEYS.map((polity) => [polity, POLITIES[polity].periods.filter((period) => period.armies?.length)]).filter(([, eras]) => eras.length));

/** The factions whose general and retainers the user named (2026-11-28; factions.js `named`): every period of theirs under him. */
export const NAMED_GENERALS = POLITY_KEYS.filter((polity) => POLITIES[polity].named);

/** Each faction's period armies' entries (ARMIES keys, or 'army.rank'), every period's; a faction not here rolls from its fighters. */
export const FACTION_ARMIES = Object.fromEntries(Object.keys(FACTION_ERAS).map((polity) => [polity, polityArmies(polity)]));

/** The ranks an army entry ('army' or 'army.rank') takes: [{ army, rank }]. */
export function entryRanks(entry) {
  const [army] = entry.split('.');
  return Object.keys(ARMIES[army]?.ranks ?? {}).filter((rank) => armyTakes(entry, army, rank)).map((rank) => ({ army, rank }));
}

/**
 * Each faction's default general and his guards' unit (`retainer`), by card key or rank: its first period's that names
 * one (factions.js); a faction with none its own strongest fighter and his kind (the ring, the machines and the primates
 * their best by rating, worked out when asked: generalsOf).
 */
export const GENERALS = Object.fromEntries(POLITY_KEYS.flatMap((polity) => {
  const era = POLITIES[polity].periods.find((period) => period.general);
  return era ? [[polity, { general: era.general, ...(era.alt ? { alt: era.alt } : {}), retainer: era.retainer ?? era.general }]] : [];
}));

export const RANDOM_ARMY = {
  // The shares of a side's men (the general aside) by grade at tier t: elite `elite`·t² (none at 0, a fifth and a bit at 1),
  // the line `line[0]` + `line[1]`·t, the levies the rest. Elite never past `eliteMost` at any tier.
  elite: 0.22,
  eliteMost: 0.25,
  line: [0.1, 0.55],
  // Full plate (a kit of hardened steel) but in an army drawn mostly from one where it was common (`plateArmies`): at most this share of the men.
  plateShare: 0.05,
  plateArmies: ['england'],
  // A side's other armies of its period beside the one it is mostly drawn from (its core): each of their ranks this likely.
  allies: 0.35,
  // A rank of horse in a period that fought mostly on foot: this likely beside a rank of foot of its grade.
  horse: 0.3,
  // The Japanese general's other (`alt`) one time in this many.
  altShare: 1 / 3,
  // A side's men when nobody says, and the most a budget may buy.
  men: 20,
  most: 500,
  // The standard layout (m): files `spacing` apart in rows `rowSpacing` deep, `perRow` men at most a row; the shooters'
  // screen `screen` m before the line; the light foot and the horse on the wings, `wingGap` and `horseGap` m out from the
  // body beside them; the general `behind` m behind his last rank. A spear this long (m) or more stands in the front ranks.
  spacing: 1.2,
  rowSpacing: 1.5,
  perRow: 12,
  screen: 4,
  wingGap: 2.5,
  horseGap: 4,
  horseSpacing: 2.6,
  horseRows: 3.2,
  behind: 3,
  longArm: 2,
  // The seed retainers are made with (one per guard: + his index), so a battle's guards are the same each time it is fought.
  retainerSeed: 7177,
};

// The grades of each rank (`levy`: the army's commonest and cheapest men; `line`: its better; `elite`: its best kit). A rank
// not listed is graded by its cost beside its period's cheapest (rankGrade).
const RANK_GRADES = {
  'legion.legionary': 'line', 'legion.centurion': 'elite', 'legion.ala': 'line',
  'han.crossbow': 'levy', 'han.horse': 'line',
  'lords.knight': 'elite', 'lords.knightFoot': 'elite', 'lords.foot': 'line',
  'commons.rebel': 'levy',
  'england.archer': 'line', 'england.manAtArms': 'elite',
  'france1415.knight': 'elite', 'france1415.horse': 'elite', 'france1415.retinue': 'line',
  'hospitallers.knight': 'elite', 'hospitallers.sergeant': 'line',
  'east.samurai': 'elite', 'east.ashigaru': 'levy', 'east.horse': 'elite',
  'west.samurai': 'elite', 'west.ashigaru': 'levy', 'west.horse': 'elite',
  'oda.samurai': 'elite', 'oda.ashigaru': 'levy', 'oda.horse': 'elite', 'takeda.samurai': 'elite', 'takeda.ashigaru': 'levy', 'takeda.horse': 'elite',
  'ako.ronin': 'elite', 'kira.retainer': 'line', 'satsuma.samurai': 'elite', 'imperial1877.conscript': 'line',
  'raiders.ronin': 'elite', 'raiders.samurai': 'elite', 'raiders.japanese': 'levy', 'raiders.chinese': 'levy',
  'optimal.alpha': 'elite', 'optimal.beta': 'elite', 'optimal.gamma': 'line', 'optimal.pike': 'line', 'optimal.shot': 'line', 'optimal.epsilon': 'levy', 'optimal.lancer': 'levy',
  'ming.elite': 'elite', 'ming.brigandine': 'line', 'ming.garrison': 'levy', 'ming.eliteInfantry': 'line', 'ming.horse': 'line',
  'qi.eliteInfantry': 'line', 'qi.elite': 'elite',
  'coast.garrison': 'levy', 'coast.brigandine': 'line',
  'koxinga.ironMan': 'elite', 'koxinga.brigandine': 'line', 'koxinga.lamellar': 'line', 'koxinga.garrison': 'levy', 'koxinga.ronin': 'elite',
  'banners.banner': 'line', 'banners.bayara': 'elite', 'banners.bayaraFoot': 'elite',
  'qing1841.greenStandard': 'line', 'qing1841.villager': 'levy', 'qing1841.brave': 'line',
  'spanish.hidalgo': 'line', 'spanish.rodelero': 'levy', 'spanish.arquebusier': 'levy', 'spanish.horse': 'line',
  'dutch.musketeer': 'levy', 'dutch.pikeman': 'levy', 'dutch.officer': 'line',
  'gonzalo.arquebusier': 'levy', 'gonzalo.pike': 'levy', 'gonzalo.rodelero': 'levy',
  'france1503.gendarme': 'elite', 'france1503.swiss': 'levy', 'france1503.crossbow': 'levy',
  'ottomans.heavy': 'elite', 'ottomans.janissary': 'line', 'ottomans.azap': 'levy',
  'crassus.legionary': 'line', 'crassus.gauls': 'line', 'lateRome.soldier': 'line',
  'visigoths.warrior': 'levy', 'visigoths.noble': 'line', 'visigoths.horse': 'elite', 'germans.warrior': 'levy',
  'huns.rider': 'line', 'huns.noble': 'elite', 'xiongnu.rider': 'line',
  'parthians.archer': 'line', 'parthians.cataphract': 'elite',
  'inca.commoner': 'levy', 'inca.lord': 'line',
  'swat.officer': 'line', 'infantry.rifleman': 'line', 'yakuza.soldier': 'levy',
};
const GRADES = ['levy', 'line', 'elite'];

/** A rank's unit id, as the custom battle knows it (custombattle.js customUnitsOf; muster.js unitsOf's): "army.rank.style". */
export const rankUnitId = (army, rank, style) => `${army}.${rank}.${style}`;

/** A man of a rank in a style, tagged with his unit (`rankUnit`), made with this random. */
export function rankMan(army, rank, style, random) {
  // (An army that fights by doctrine, doctrine.js, stamps it on each man: his side takes no orders and has no general.)
  const doctrine = ARMIES[army].doctrine;
  return { ...ARMIES[army].ranks[rank].make(random, style), rankUnit: rankUnitId(army, rank, style), ...(doctrine ? { doctrine } : {}) };
}

/** A card's man (a named fighter, in his faction's look where it has one), tagged with its key (custombattle.js customUnitsOf's `rosterKey`). */
function warriorMan(key) {
  const card = cardByKey(key);
  return card ? { ...structuredClone(card.inputs), rosterKey: key } : null;
}

/** The unit id (unitIdOf) of a unit named by a roster key or a rank ({ army, rank, style }). */
function unitKeyOf(unit) {
  return typeof unit === 'string' ? unitIdOf(warriorMan(unit)) : rankUnitId(unit.army, unit.rank, unit.style ?? ARMIES[unit.army].ranks[unit.rank].styles[0]);
}

/** A unit named by a roster key or a rank ({ army, rank, style }): a man of it, made with `random` (a rank's). */
function unitMan(unit, random) {
  return typeof unit === 'string' ? warriorMan(unit) : rankMan(unit.army, unit.rank, unit.style ?? ARMIES[unit.army].ranks[unit.rank].styles[0], random);
}

// A rank's sample man (seeded, its first style) and what is known of him, once each: his cost, whether he wears full plate.
const sampledRanks = new Map();
function rankSample(army, rank) {
  const id = `${army}.${rank}`;
  if (!sampledRanks.has(id)) {
    const spec = ARMIES[army].ranks[rank];
    const man = spec.make(seededRandom(RANDOM_ARMY.retainerSeed), spec.styles[0]);
    sampledRanks.set(id, { cost: manCost(man).total, plate: outfitOf(man).spec.metal === 'hardenedSteel' });
  }
  return sampledRanks.get(id);
}

/** A rank's grade: RANK_GRADES', else by its cost beside its period's cheapest rank (elite at 4½ times it, the line at 1.6). */
function rankGrade(army, rank, cheapest) {
  const listed = RANK_GRADES[`${army}.${rank}`];
  if (listed) return listed;
  const ratio = rankSample(army, rank).cost / cheapest;
  return ratio >= 4.5 ? 'elite' : ratio >= 1.6 ? 'line' : 'levy';
}

/** A period's general for this roll (its `alt` one time in RANDOM_ARMY.altShare). */
function eraGeneral(era, random) {
  return era.alt && random() < RANDOM_ARMY.altShare ? era.alt : era.general;
}

/** The faction's fighters (its cards) by rating, the strongest first (those with no rating last). */
function byRating(faction) {
  return cardsOf(faction).sort((a, b) => (ratingOf(b.inputs) ?? 0) - (ratingOf(a.inputs) ?? 0));
}

/** A faction's general and retainer (GENERALS'), or for one with neither its strongest named fighter and the next; null if it has none. */
export function generalsOf(faction) {
  faction = polityKey(faction) ?? faction;
  if (GENERALS[faction]) return GENERALS[faction];
  const [best, next] = byRating(faction);
  return best ? { general: best.key, retainer: (next ?? best).key } : null;
}

/** The period a general's man was rolled for (his roster key or his rank matches its general), else null. */
function eraOfGeneral(faction, inputs) {
  const known = (unit) => (typeof unit === 'string' ? inputs?.rosterKey === unit : inputs?.rankUnit === rankUnitId(unit.army, unit.rank, unit.style ?? ''));
  return FACTION_ERAS[faction]?.find((era) => known(era.general) || (era.alt && known(era.alt))) ?? null;
}

/**
 * The inputs a general's guard is made from: his faction's retainer unit (the Iron Man's general's retainers, the daimyō's
 * samurai, plate for plate, Bayara for the Bayara), of the period of the general's own man if he was rolled for one; on
 * horse if `general` rides and the retainer can (`general`: the general's inputs, optional). The `index`th guard is made
 * with a seed of his own, so the same battle has the same guards. A faction with no retainer: the general's own kind.
 */
export function retainerOf(faction, general = null, index = 0) {
  faction = polityKey(faction) ?? faction;
  const era = eraOfGeneral(faction, general);
  const unit = era?.retainer ?? generalsOf(faction)?.retainer;
  const man = unit ? unitMan(unit, seededRandom(RANDOM_ARMY.retainerSeed + index)) : null;
  const inputs = man ?? (general ? structuredClone(general) : null);
  if (!inputs) return null;
  const { leads: _leads, ...own } = inputs;
  if (general && isMounted(general) && canRide(own)) own.mounted = true;
  return own;
}

/**
 * A fresh man of the general's own unit (his rank's, made with the `index`th guard's seed; his card's), on horse as he is
 * where he rides; null if he is of no unit the builder knows.
 */
function ownKind(general, index) {
  const [army, rank, style] = String(general.rankUnit ?? '').split('.');
  const man = ARMIES[army]?.ranks[rank] ? rankMan(army, rank, style || ARMIES[army].ranks[rank].styles[0], seededRandom(RANDOM_ARMY.retainerSeed + index)) : general.rosterKey ? warriorMan(general.rosterKey) : null;
  if (!man) return null;
  const { leads: _leads, ...own } = man;
  if (isMounted(general) && canRide(own)) own.mounted = true;
  return own;
}

/**
 * The `index`th guard of a general (his inputs): his faction's retainer (retainerOf), in his side's colours (his theme,
 * armythemes.js) where he wears one. A guard is never better equipped than his general (the user's rule, 2026-12-01;
 * armycost.js kitLevel): where the retainer would be, a fresh man of the general's own unit, else a man as the general is.
 */
export function guardRetainer(general, index = 0) {
  const theme = general.outfit?.theme;
  const colour = (inputs) => (inputs && theme ? themedMan(inputs, [theme]) : inputs);
  const { leads: _leads, ...himself } = structuredClone(general);
  const candidates = [() => retainerOf(polityOfMan(general), general, index), () => ownKind(general, index)];
  for (const make of candidates) {
    const inputs = colour(make());
    if (inputs && noBetterKit(inputs, general)) return inputs;
  }
  return himself;
}

/** One of `items` by weight (`weightOf`), with `random`. */
function armyPick(items, weightOf, random) {
  const total = items.reduce((sum, item) => sum + weightOf(item), 0);
  let roll = random() * total;
  for (const item of items) {
    roll -= weightOf(item);
    if (roll <= 0) return item;
  }
  return items[items.length - 1];
}

/**
 * The grade shares at tier t ({ levy, line, elite }, RANDOM_ARMY), a share whose grade the pool lacks passed on to the next
 * lower it has (to the next higher if none lower), elite never past eliteMost.
 */
export function gradeShares(tier, present) {
  const t = Math.max(0, Math.min(1, tier));
  const elite = Math.min(RANDOM_ARMY.eliteMost, RANDOM_ARMY.elite * t * t);
  const line = RANDOM_ARMY.line[0] + RANDOM_ARMY.line[1] * t;
  const shares = { levy: Math.max(0, 1 - elite - line), line, elite };
  for (const grade of ['elite', 'line', 'levy']) {
    if (present.has(grade) || !shares[grade]) continue;
    const at = GRADES.indexOf(grade);
    const lower = GRADES.slice(0, at).reverse().find((each) => present.has(each));
    const higher = GRADES.slice(at + 1).find((each) => present.has(each) && each !== 'elite');
    const to = lower ?? higher;
    if (!to) continue;
    shares[to] += shares[grade];
    shares[grade] = 0;
  }
  return shares;
}

/**
 * The pool a side is rolled from: each rank of its period's armies (or each named fighter, for a faction with none), with its
 * grade, its weight (the core army's ranks 1, its allies' RANDOM_ARMY.allies) and how to make a man of it in a style.
 */
function poolOf(faction, era, core) {
  if (!era) {
    // (Not the legends: Maximus is one man, not a rank of them.)
    const warriors = byRating(faction).filter((warrior) => !warrior.legend);
    // Tiered by rating: the strongest quarter elite, the weakest two-fifths levies (of two, the better elite, the other the line).
    const gradeAt = (index) => {
      if (warriors.length < 3) return warriors.length === 2 && index === 0 ? 'elite' : 'line';
      const place = index / (warriors.length - 1);
      return place < 0.25 ? 'elite' : place > 0.6 ? 'levy' : 'line';
    };
    return warriors.map((warrior, index) => {
      const unit = unitKeyOf(warrior.key);
      return { grade: gradeAt(index), weight: 1, plate: false, styles: [warrior.inputs.style], weights: null, unitOf: () => unit, make: () => warriorMan(warrior.key) };
    });
  }
  const ranks = era.armies.flatMap(entryRanks);
  const cheapest = Math.min(...ranks.map(({ army, rank }) => rankSample(army, rank).cost));
  // (Where the period fought mostly on foot, its horse a fraction of it: RANDOM_ARMY.horse; the horse peoples all ride.)
  const foot = ranks.some(({ army, rank }) => !ARMIES[army].ranks[rank].mounted);
  return ranks.map(({ army, rank }) => {
    const spec = ARMIES[army].ranks[rank];
    const weight = (army === core ? 1 : RANDOM_ARMY.allies) * (spec.mounted && foot ? RANDOM_ARMY.horse : 1);
    return {
      army, rank, grade: rankGrade(army, rank, cheapest), weight,
      // (Full plate is common only with the army whose it was, as its core: England's men-at-arms of 1415, not as allies.)
      plate: rankSample(army, rank).plate && !(army === core && RANDOM_ARMY.plateArmies.includes(army)),
      styles: spec.styles, weights: spec.weights ?? null,
      unitOf: (style) => rankUnitId(army, rank, style),
      make: (style, random) => rankMan(army, rank, style, random),
    };
  });
}

/** A style for a man of `entry`: by its `weights` (a style not named once), else its first twice as often as each other. */
function styleFor(entry, random) {
  if (entry.styles.length === 1) return entry.styles[0];
  const weightOf = (style) => (entry.weights ? entry.weights[style] ?? 1 : style === entry.styles[0] ? 2 : 1);
  return armyPick(entry.styles, weightOf, random);
}

/** The unit id of a man in the custom battle (custombattle.js customUnitsOf): his rank's, else his roster key's (".horse" if he rides). */
export function unitIdOf(inputs) {
  if (inputs.rankUnit) return inputs.rankUnit;
  return inputs.rosterKey ? (isMounted(inputs) && !outfitOf(inputs).spec.bolted ? `${inputs.rosterKey}.horse` : inputs.rosterKey) : null;
}

// ---- The standard layout ----

/** What a man does in the standard layout: rides ('horse'), shoots ('shot'), holds a long arm in front ('spear'), fights light on a wing ('light'), or fights in the body ('foot'). */
export function roleOf(inputs) {
  if (isMounted(inputs)) return 'horse';
  const style = STYLES[inputs.style];
  if (style?.ranged) return 'shot';
  const weapon = WEAPONS[style?.weapon];
  if (weapon && weapon.length >= RANDOM_ARMY.longArm) return 'spear';
  // (No armour that turns a cut: light foot, for the wings.)
  return (outfitOf(inputs).spec.protection?.cut ?? 0) < 0.5 ? 'light' : 'foot';
}

/**
 * Where each man of a side stands (spec goal 3's standard layout), [x, z] each in his side's zone of `level` (muster.js
 * zoneOf; `level` needs only its `arena`): the shooters a screen before the line, the long arms in its front ranks and the
 * other foot behind them, the light foot on its wings, the horse outside them, and the general (`general`: his index, or
 * none) centre-back. `front`: how far (m) the line stands from the middle (the custom battle's order's; else MUSTER.neutral).
 */
export function armyPlaces(level, corner, cast, { general = null, front = MUSTER.neutral } = {}) {
  // The layout at a man's room and a horse's (physics/config.js SPACING): files, ranks and the gaps out to the wings.
  const A = {
    ...RANDOM_ARMY,
    spacing: RANDOM_ARMY.spacing * SPACING.foot,
    rowSpacing: RANDOM_ARMY.rowSpacing * SPACING.foot,
    wingGap: RANDOM_ARMY.wingGap * SPACING.foot,
    horseGap: RANDOM_ARMY.horseGap * SPACING.horse,
    horseSpacing: RANDOM_ARMY.horseSpacing * SPACING.horse,
    horseRows: RANDOM_ARMY.horseRows * SPACING.horse,
  };
  const sign = corner === 'red' ? -1 : 1;
  const zone = zoneOf(level, corner);
  const half = (zone.z[1] - zone.z[0]) / 2;
  const perRow = Math.max(1, Math.min(A.perRow, Math.floor((2 * half) / A.spacing) + 1));
  const places = new Array(cast.length);
  const groups = { shot: [], spear: [], foot: [], light: [], horse: [] };
  cast.forEach((inputs, index) => { if (index !== general) groups[roleOf(inputs)].push(index); });
  // [back, across] first (back: m behind the line's front), then turned onto the floor.
  const rows = (members, back, centre = 0, wide = perRow, spacing = A.spacing, rowSpacing = A.rowSpacing) => {
    for (let at = 0; at < members.length; at += 1) {
      const row = Math.floor(at / wide);
      const inRow = Math.min(wide, members.length - row * wide);
      places[members[at]] = [back + row * rowSpacing, centre + ((at % wide) - (inRow - 1) / 2) * spacing];
    }
    return Math.ceil(members.length / wide) * rowSpacing;
  };
  const screen = groups.shot.length ? rows(groups.shot, 0) - A.rowSpacing + A.screen : 0;
  const body = [...groups.spear, ...groups.foot];
  // (A side with no body of foot: the light foot stand in its place.)
  const bodyMen = body.length ? body : groups.light;
  const depth = rows(bodyMen, screen);
  const bodyHalf = ((Math.min(perRow, bodyMen.length) - 1) * A.spacing) / 2;
  let wingOut = bodyHalf;
  if (body.length && groups.light.length) {
    const left = groups.light.filter((_, at) => at % 2 === 0);
    const right = groups.light.filter((_, at) => at % 2 === 1);
    const wide = Math.max(1, Math.min(4, Math.ceil(groups.light.length / 4)));
    const out = bodyHalf + A.wingGap + ((wide - 1) * A.spacing) / 2;
    rows(left, screen, -out, wide);
    rows(right, screen, out, wide);
    wingOut = out + ((wide - 1) * A.spacing) / 2;
  }
  if (groups.horse.length && !bodyMen.length) {
    // An army all of horse (the Xiongnu, the Huns, Parthia): its riders a body of their own across the frontage, in open order.
    const wide = Math.max(1, Math.min(A.perRow, Math.floor((2 * half) / A.horseSpacing) + 1));
    rows(groups.horse, screen, 0, wide, A.horseSpacing, A.horseRows);
  } else if (groups.horse.length) {
    const left = groups.horse.filter((_, at) => at % 2 === 0);
    const right = groups.horse.filter((_, at) => at % 2 === 1);
    const wide = Math.max(1, Math.min(3, Math.ceil(groups.horse.length / 4)));
    const out = wingOut + A.horseGap + ((wide - 1) * A.horseSpacing) / 2;
    rows(left, screen, -out, wide, A.horseSpacing, A.horseRows);
    rows(right, screen, out, wide, A.horseSpacing, A.horseRows);
  }
  const deepest = Math.max(0, ...places.filter(Boolean).map(([back]) => back));
  if (general !== null && general !== undefined && general < cast.length) places[general] = [deepest + A.behind + (isMounted(cast[general]) ? 1 : 0), 0];
  // Too deep for the zone: the whole drawn nearer the middle, as far as it must and may (as muster.js drawUp does).
  const middle = level.middle ?? 0;
  const rear = Math.max(0, ...places.filter(Boolean).map(([back]) => back));
  const over = Math.max(0, front + rear - (sign < 0 ? middle - zone.x[0] : zone.x[1] - middle));
  const forward = Math.min(over, Math.max(0, front - MUSTER.neutral));
  return places.map(([back, across]) => intoZone(level, corner, [middle + sign * (front - forward + back), across]));
}

/**
 * A random army of `faction`: { cast (inputs), places ([x, z] each, in `corner`'s zone of `level`, or of a floor of
 * `mapArena`), lead (the general's index: the first, `leads`), units (each man's unit id: unitIdOf), grades (each man's:
 * 'general', 'elite', 'line' or 'levy'), era and core (the period and the army it was mostly drawn from, or null) }. `men` in all (the general among them), or with `budget` (silver oz, armycost.js) as many as it buys,
 * the next man not passing it (at most `men`, RANDOM_ARMY.most if not given). `tier` 0 (levies) to 1 (elite); `random` a
 * seeded generator (physics.js seededRandom) for a roll that comes out the same each time; `front` as armyPlaces'; `era`
 * and `core` a period (FACTION_ERAS key) and its army to roll from, rather than rolled. `makeUnit(unit id, index)`: the
 * man the side's `index`th of that unit is to be, where the caller makes its men its own way (the custom battle's
 * customUnitsOf make), so the men costed are the men fought; null, or not given, makes him here.
 */
export function randomArmy(faction, { men = null, tier = 0.5, random = seededRandom(1), budget = null, mapArena = null, level = null, corner = 'red', front, era: eraKey = null, core: coreKey = null, makeUnit = null } = {}) {
  // (An old faction key stands for the faction it is now: factions.js FACTION_ALIASES.)
  faction = polityKey(faction) ?? faction;
  const eras = FACTION_ERAS[faction] ?? null;
  // (A period and its core army may be asked for, `era` and `core`; else rolled.)
  const era = eras ? eras.find((each) => each.key === eraKey) ?? armyPick(eras, (each) => each.weight ?? 1, random) : null;
  const core = era ? (era.armies.includes(coreKey) ? coreKey : era.armies[Math.floor(random() * era.armies.length)].split('.')[0]) : null;
  // An army mustered by promotion (scenarios.js ARMIES `pyramid`: Kirbisity's) is its pyramid at the size asked, not a roll.
  if (core && ARMIES[core]?.pyramid) return pyramidArmy(core, { men, budget, random, mapArena, level, corner, front, makeUnit, era });
  const pool = poolOf(faction, era, core);
  const leader = era ? eraGeneral(era, random) : generalsOf(faction)?.general;
  const general = leader ? makeUnit?.(unitKeyOf(leader), 0) ?? unitMan(leader, random) : null;
  const cast = general ? [{ ...general, leads: true }] : [];
  const grades = general ? ['general'] : [];
  const most = Math.max(cast.length, men ?? (budget === null ? RANDOM_ARMY.men : RANDOM_ARMY.most));
  let spent = budget === null ? 0 : armyCost(cast);
  const shares = gradeShares(tier, new Set(pool.map((entry) => entry.grade)));
  const counts = { levy: 0, line: 0, elite: 0 };
  let plates = 0;
  while (pool.length && cast.length < most) {
    // The grade furthest behind its share of the men so far (elite only once the share has room for one more whole man).
    const rolled = cast.length - (general ? 1 : 0) + 1;
    const fits = (grade) => pool.some((entry) => entry.grade === grade) && shares[grade] > 0 && (grade !== 'elite' || counts.elite + 1 <= shares.elite * rolled);
    // (None fits, an army of the elite alone past its share: the lowest grade it has but the elite.)
    const lowest = GRADES.find((each) => each !== 'elite' && pool.some((entry) => entry.grade === each)) ?? 'levy';
    const grade = GRADES.filter(fits).sort((a, b) => (shares[b] * rolled - counts[b]) - (shares[a] * rolled - counts[a]))[0] ?? lowest;
    // Full plate past its share: another of the grade, else a man of the line.
    const plateRoom = plates + 1 <= RANDOM_ARMY.plateShare * rolled;
    let choices = pool.filter((entry) => entry.grade === grade && (!entry.plate || plateRoom));
    if (!choices.length) choices = pool.filter((entry) => entry.grade === 'line' && !entry.plate);
    if (!choices.length) choices = pool.filter((entry) => !entry.plate);
    if (!choices.length) break;
    const entry = armyPick(choices, (each) => each.weight, random);
    const style = styleFor(entry, random);
    const man = makeUnit?.(entry.unitOf(style), cast.length) ?? entry.make(style, random);
    if (budget !== null) {
      const cost = manCost(man).total;
      if (spent + cost > budget) break;
      spent += cost;
    }
    cast.push(man);
    grades.push(entry.grade);
    counts[entry.grade] += 1;
    if (entry.plate) plates += 1;
  }
  const ground = level ?? { arena: mapArena ?? { halfX: 30, halfZ: 15 } };
  const lead = general ? 0 : null;
  return { cast, places: armyPlaces(ground, corner, cast, { general: lead, front }), lead, units: cast.map(unitIdOf), grades, era: era?.key ?? null, core };
}

/** Whether a faction musters only by promotion (each army of each of its periods has a `pyramid`: Kirbisity): its mix is fixed. */
export function musteredByPromotion(faction) {
  const periods = POLITIES[polityKey(faction) ?? faction]?.periods ?? [];
  return periods.length > 0 && periods.every((period) => period.armies?.length && period.armies.every((key) => ARMIES[key.split('.')[0]]?.pyramid));
}

/**
 * How many men of each rank an army mustered by promotion fields (scenarios.js ARMIES `pyramid`: { shares, alphaFrom, top,
 * base }): its `shares` scaled to `budget` silver (each rank's man costing `costOf(rank)`) or, with no budget, to `men` men,
 * rounded down, the man short of a whole one given to the ranks furthest behind their share while the silver (and `most`
 * men) allow, the base rank (`base`, the cheapest) filling what is left. An army of `alphaFrom` men or more has at least one
 * of the `top` rank, the base giving up what he costs. Returns { rank: count }.
 */
export function pyramidCounts(pyramid, { men = null, budget = null, most = Infinity, costOf }) {
  const ranks = Object.keys(pyramid.shares);
  const shares = pyramid.shares;
  const total = ranks.reduce((sum, rank) => sum + shares[rank], 0);
  const unitCost = ranks.reduce((sum, rank) => sum + shares[rank] * costOf(rank), 0);
  const scale = budget !== null ? budget / unitCost : (men ?? total) / total;
  const counts = Object.fromEntries(ranks.map((rank) => [rank, Math.floor(scale * shares[rank])]));
  const size = () => ranks.reduce((sum, rank) => sum + counts[rank], 0);
  const spent = () => ranks.reduce((sum, rank) => sum + counts[rank] * costOf(rank), 0);
  const room = (rank) => size() + 1 <= Math.min(most, budget === null ? men ?? total : Infinity) && (budget === null || spent() + costOf(rank) <= budget);
  if (!counts[pyramid.top] && scale * total >= pyramid.alphaFrom) {
    counts[pyramid.top] = 1;
    while (budget !== null && spent() > budget && counts[pyramid.base] > 0) counts[pyramid.base] -= 1;
    if (budget !== null && spent() > budget) counts[pyramid.top] = 0;
  }
  // The rest: each time to the rank furthest behind its share of the men so far, while one more fits; then the base.
  for (;;) {
    const n = size() + 1;
    const behind = ranks.filter(room).sort((a, b) => (shares[b] / total * n - counts[b]) - (shares[a] / total * n - counts[a]));
    const rank = behind.find((each) => shares[each] / total * n - counts[each] > 0) ?? (room(pyramid.base) ? pyramid.base : null);
    if (!rank) break;
    counts[rank] += 1;
  }
  return counts;
}

/** An army mustered by promotion (pyramidCounts), its men top rank first, each rank split by the pyramid's `styles`; its first man leads. */
function pyramidArmy(army, { men, budget, random, mapArena, level, corner, front, makeUnit, era }) {
  const spec = ARMIES[army];
  // A rank's men by style: the pyramid's `styles` ({ rank: { style: share } }, the first style's men first), else the rank's
  // first style.
  const splitOf = (rank) => Object.entries(spec.pyramid.styles?.[rank] ?? { [spec.ranks[rank].styles[0]]: 1 });
  const styleAt = (rank, at, count) => {
    const split = splitOf(rank);
    const total = split.reduce((sum, [, share]) => sum + share, 0);
    let upTo = 0;
    for (const [style, share] of split) {
      upTo += share / total * count;
      if (at < Math.round(upTo)) return style;
    }
    return split.at(-1)[0];
  };
  const sample = new Map();
  const styleCost = (rank, style) => {
    const key = `${rank}.${style}`;
    if (!sample.has(key)) sample.set(key, manCost(makeUnit?.(rankUnitId(army, rank, style), 0) ?? rankMan(army, rank, style, seededRandom(RANDOM_ARMY.retainerSeed))).total);
    return sample.get(key);
  };
  const costOf = (rank) => {
    const split = splitOf(rank);
    return split.reduce((sum, [style, share]) => sum + share * styleCost(rank, style), 0) / split.reduce((sum, [, share]) => sum + share, 0);
  };
  const most = men ?? (budget === null ? RANDOM_ARMY.men : RANDOM_ARMY.most);
  const counts = pyramidCounts(spec.pyramid, { men: budget === null ? most : null, budget, most, costOf });
  const order = Object.keys(spec.ranks).filter((rank) => counts[rank]);
  const cast = [];
  const grades = [];
  const cheapest = Math.min(...order.map((rank) => rankSample(army, rank).cost));
  for (const rank of order) {
    for (let i = 0; i < counts[rank]; i += 1) {
      const style = styleAt(rank, i, counts[rank]);
      const man = makeUnit?.(rankUnitId(army, rank, style), cast.length) ?? rankMan(army, rank, style, random);
      cast.push(cast.length ? man : { ...man, leads: true });
      grades.push(rankGrade(army, rank, cheapest));
    }
  }
  const ground = level ?? { arena: mapArena ?? { halfX: 30, halfZ: 15 } };
  const lead = cast.length ? 0 : null;
  return { cast, places: armyPlaces(ground, corner, cast, { general: lead, front }), lead, units: cast.map(unitIdOf), grades, era: era?.key ?? null, core: army };
}
