// The rosters' Test buttons (armourrosterview.js, weaponrosterview.js, unitrosterview.js): a small fight set up to try the
// entry out, built here as plain data and fought through the menus' own way into a one-on-one (main.js testBench, as
// Deadliest Warrior's match). A bench is { kind, player, opponents, posts, opponentMode, place }:
//   player          the man played (inputs), on the red side;
//   opponents       the blue side (inputs), one or more;
//   posts           where each stands (sim.js standPosts: { red, blue, hold }), or none (the bout's own line-up);
//   opponentMode    'passive': the blue side stands still, no guard and no blows (the sandbox's Stand still, sim.js
//                   standStill); 'hold': each holds his post and fights only a man come within his reach, a shooter only
//                   one within GAUNTLET.hold.shootWithin (a standing Hold, command.js standingHold); 'fight': it fights as it would;
//   place           where (the sandbox's places, props/arenasize.js).
// - Test armour: he wears the set, his hands empty, in the middle of the Colosseum; four unarmoured men hold its far corners,
//   with a matchlock, an ōdachi, a two-handed war spear and a war hammer; he walks up to whichever he likes, and that man
//   goes for him.
// - Test weapon: he holds it; three men stand still in front of him: unarmoured, a common soldier's mail, full plate.
// - Test unit: he plays the unit against another of the same broad class (benchClass: a rider, a gun, a bow, a hand
//   weapon, empty hands, a machine, an animal) within a wide band of his rating (benchFoes), drawn at random each time;
//   that man fights.

import { PRESETS } from './body.js';
import { PLACE_ARENAS } from './props/arenasize.js';
import { isMounted } from './horses.js';
import { STYLES } from './moves.js';
import { firstDesignOf } from './outfits.js';
import { styleForWeapon } from './physics.js';
import { WEAPONS } from './weapons.js';

// The man the armour and the weapon benches are fought by and on: one man of middling build (main.js's set portraits' model).
const BENCH_MODEL = { heightCm: 178, frame: 'medium', age: 30, exercise: 0.6, calories: 3400 };

// The three kits the weapon bench's men wear: none, the common foot soldier's (a mail-shirted footman), full plate.
export const BENCH_KITS = {
  bare: { kind: 'commoner', set: 'own' },
  soldier: { kind: 'footman', set: 'mail' },
  plate: { kind: 'knight', set: 'sallet' },
};

/** A man of the model's build in a set (kind, set key), fighting in `style`. */
export function benchMan(kind, set, { name, style = 'unskilled' } = {}) {
  return { ...structuredClone(PRESETS.amateur), ...BENCH_MODEL, name, style, outfit: { kind, design: firstDesignOf(kind, set) }, accessories: [], mounted: false };
}

// The armour bench's gauntlet, in the Colosseum: the player in the middle, four men in its far corners (`corner` m in from
// each end and side wall, props/arenasize.js), each with a weapon of another kind: a matchlock, an ōdachi, a two-handed
// war spear and a war hammer (the user's pick, 2026-12-02: the same four for every set). A shooter looses only at a man
// within `shootWithin` m of him. Each steps out to a man `engage` m past both their reaches, and goes after him as far as
// `leash` m from his post (command.js standingHold).
export const GAUNTLET = { place: 'colosseum', weapons: ['matchlock', 'odachi', 'longSpear', 'warhammer'], corner: 2.2, hold: { shootWithin: 7, engage: 1.5, leash: 2.5 } };

/**
 * Test armour: an armour roster entry ({ kind, key }) worn by the player, his hands empty, in the middle of the Colosseum;
 * GAUNTLET's four unarmoured men in its corners, each with his weapon and holding his post (opponentMode 'hold').
 */
export function armourBench(entry) {
  const weapons = GAUNTLET.weapons;
  const { halfX, halfZ } = PLACE_ARENAS[GAUNTLET.place];
  const x = halfX - GAUNTLET.corner;
  const z = halfZ - GAUNTLET.corner;
  const corners = [[x, z], [x, -z], [-x, z], [-x, -z]];
  return {
    kind: 'armour', id: entry.id, weapons,
    player: benchMan(entry.kind, entry.key, { name: 'Tester' }),
    // (Each named for his weapon: his name is his tag in the fight.)
    opponents: weapons.map((key) => benchMan(BENCH_KITS.bare.kind, BENCH_KITS.bare.set, { name: WEAPONS[key].label, style: styleForWeapon(key) })),
    posts: { red: [0, 0], blue: weapons.map((_, index) => corners[index]), hold: { ...GAUNTLET.hold } },
    opponentMode: 'hold', place: GAUNTLET.place,
  };
}

/** The style a weapon roster entry is held in (in the main hand, or a shield on the arm): its carrier's if he does, else the first that does. */
export function benchStyleFor(entry) {
  const holds = entry.styles.filter((style) => (entry.shield ? STYLES[style].shield : STYLES[style].weapon) === entry.key);
  if (holds.includes(entry.pricedOn?.style)) return entry.pricedOn.style;
  return holds[0] ?? styleForWeapon(entry.key);
}

/** Test weapon: a weapon roster entry held by the man it is priced on (on foot), three men still before him in the three kits. */
export function weaponBench(entry) {
  const carrier = structuredClone(entry.pricedOn ?? PRESETS.contender);
  delete carrier.arms;
  delete carrier.sidearm;
  return {
    kind: 'weapon', id: entry.id,
    player: { ...carrier, name: carrier.name ?? 'Tester', style: benchStyleFor(entry), mounted: false },
    opponents: [
      benchMan(BENCH_KITS.bare.kind, BENCH_KITS.bare.set, { name: 'Dummy 1' }),
      benchMan(BENCH_KITS.soldier.kind, BENCH_KITS.soldier.set, { name: 'Dummy 2' }),
      benchMan(BENCH_KITS.plate.kind, BENCH_KITS.plate.set, { name: 'Dummy 3' }),
    ],
    opponentMode: 'passive', place: 'colosseum',
  };
}

// How many of the nearest the unit bench's opponent is drawn from where nobody else is of his class (similarUnits).
export const BENCH_NEAREST = 6;

/** How far apart two units are in strength: the log of their ratings' ratio (50 against 100 as far as 100 against 200), else of their prices'. */
function strengthGap(entry, other) {
  return entry.rating && other.rating ? Math.abs(Math.log(other.rating / entry.rating)) : Math.abs(Math.log((other.price || 1) / (entry.price || 1)));
}

/** The units nearest a unit in strength (strengthGap, those with a rating before those without); `count` of them, never himself. */
export function similarUnits(entry, roster, count = BENCH_NEAREST) {
  return roster.filter((other) => other.id !== entry.id).map((other) => ({ other, gap: strengthGap(entry, other) + (entry.rating && other.rating ? 0 : 10) }))
    .sort((a, b) => a.gap - b.gap || (a.other.id < b.other.id ? -1 : 1)).slice(0, count).map(({ other }) => other);
}

/**
 * A man's broad class for a duel, read from his inputs: a machine (a rigid build; one that shoots, 'gunMachine'), an animal (a bite of its own), a rider
 * (horses.js isMounted), a shooter with a gun ('gun': his style shoots, and not a bow, a bolt or a dart) or with a bow
 * ('bow': or a crossbow, a dart), a man with a hand weapon ('blade'), or with empty hands ('hand'). Two of a class can
 * each win a duel, by closing or by shooting.
 */
export function benchClass(inputs) {
  const style = STYLES[inputs.style];
  if (inputs.build?.rigid) return style?.ranged ? 'gunMachine' : 'machine';
  if (inputs.build?.bite) return 'animal';
  if (isMounted(inputs)) return 'horse';
  const weapon = style?.weapon ? WEAPONS[style.weapon] : null;
  if (style?.ranged) return weapon && !weapon.bow && !weapon.shot?.bolt ? 'gun' : 'bow';
  return weapon ? 'blade' : 'hand';
}

// The unit bench's band of strength: his own class within ×1/`band` to ×`band` of his rating, the band doubled until it
// holds `fewest` (or the whole class).
export const BENCH_BAND = { band: 2, fewest: 4 };

/** The units a unit's bench may draw his opponent from: his own class (benchClass) within the band; with none of his class, the nearest of any. */
export function benchFoes(entry, roster) {
  const kind = benchClass(entry.inputs);
  const mates = roster.filter((other) => other.id !== entry.id && benchClass(other.inputs) === kind);
  if (!mates.length) return similarUnits(entry, roster);
  const fewest = Math.min(BENCH_BAND.fewest, mates.length);
  for (let band = BENCH_BAND.band; ; band *= 2) {
    const within = mates.filter((other) => strengthGap(entry, other) <= Math.log(band));
    if (within.length >= fewest) return within;
  }
}

/**
 * Test unit: a unit roster entry played against one of his class and band (benchFoes), drawn with `random` (0..1), never
 * `previous` (the last one's id) where there is another; the other fights.
 */
export function unitBench(entry, roster, random = Math.random, previous = null) {
  const pool = benchFoes(entry, roster);
  const fresh = pool.length > 1 ? pool.filter((other) => other.id !== previous) : pool;
  const foe = fresh[Math.min(fresh.length - 1, Math.floor(random() * fresh.length))];
  const mounted = Boolean(entry.inputs.mounted || foe.inputs.mounted);
  return {
    kind: 'unit', id: entry.id, foe: foe.id,
    player: structuredClone(entry.inputs),
    opponents: [structuredClone(foe.inputs)],
    opponentMode: 'fight', place: mounted ? 'field' : 'colosseum',
  };
}
