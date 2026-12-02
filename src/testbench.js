// The rosters' Test buttons (armourrosterview.js, weaponrosterview.js, unitrosterview.js): a small fight set up to try the
// entry out, built here as plain data and fought through the menus' own way into a one-on-one (main.js testBench, as
// Deadliest Warrior's match). A bench is { kind, player, opponents, groundWeapons, opponentMode, place }:
//   player          the man played (inputs), on the red side;
//   opponents       the blue side (inputs), one or more;
//   groundWeapons   weapon keys laid on the ground behind the player, to be taken up (sim.js layBenchWeapons);
//   opponentMode    'passive': the blue side stands still, no guard and no blows (the sandbox's Stand still, sim.js
//                   standStill); 'fight': it fights as it would;
//   place           where (the sandbox's places, props/arenasize.js).
// - Test armour: he and a man facing him both wear the set; a weapon of each kind lies behind him; the man stands still.
// - Test weapon: he holds it; three men stand still in front of him: unarmoured, a common soldier's mail, full plate.
// - Test unit: he plays the unit against another of a like rating (roster.js ratingOf, else its price), drawn at random
//   from the nearest few each time; that man fights.

import { PRESETS } from './body.js';
import { STYLES } from './moves.js';
import { firstDesignOf } from './outfits.js';
import { styleForWeapon } from './physics.js';

// The man the armour and the weapon benches are fought by and on: one man of middling build (main.js's set portraits' model).
const BENCH_MODEL = { heightCm: 178, frame: 'medium', age: 30, exercise: 0.6, calories: 3400 };

// The three kits the weapon bench's men wear: none, the common foot soldier's (a mail-shirted footman), full plate.
export const BENCH_KITS = {
  bare: { kind: 'commoner', set: 'own' },
  soldier: { kind: 'footman', set: 'mail' },
  plate: { kind: 'knight', set: 'sallet' },
};

// The weapons laid behind the player in the armour bench: one of each kind (a sword, a spear, a hammer or mace, a dagger, a
// bow or crossbow, a gun where the period had one), the set's own people's where it is easy.
export const BENCH_GROUND_SETS = {
  europe: ['armingSword', 'spear', 'warhammer', 'dagger', 'crossbow', 'matchlock'],
  japan: ['katana', 'yari', 'kanabo', 'wakizashi', 'yumi', 'matchlock'],
  china: ['dao', 'spear', 'flangedMace', 'dagger', 'chineseBow', 'threeEyed'],
  ancient: ['gladius', 'spear', 'clava', 'dagger', 'compositeBow'],
  industrial: ['saber', 'spear', 'warhammer', 'knife', 'flintlock', 'rifle'],
  modern: ['baton', 'spear', 'bat', 'knife', 'pistol', 'shotgun'],
};

/** Which of BENCH_GROUND_SETS goes with an armour set: by its people, else its period. */
export function benchGroundSet(faction, era) {
  if (faction === 'japanese') return 'japan';
  if (faction === 'chinese' || faction === 'manchu') return 'china';
  return ['ancient', 'industrial', 'modern'].includes(era) ? era : 'europe';
}

/** A man of the model's build in a set (kind, set key), fighting in `style`. */
export function benchMan(kind, set, { name, style = 'unskilled' } = {}) {
  return { ...structuredClone(PRESETS.amateur), ...BENCH_MODEL, name, style, outfit: { kind, design: firstDesignOf(kind, set) }, accessories: [], mounted: false };
}

/** Test armour: an armour roster entry ({ kind, key, faction, era }) worn by both, the ground's weapons behind him, the other still. */
export function armourBench(entry) {
  return {
    kind: 'armour', id: entry.id,
    player: benchMan(entry.kind, entry.key, { name: 'Tester' }),
    opponents: [benchMan(entry.kind, entry.key, { name: 'Dummy' })],
    groundWeapons: [...BENCH_GROUND_SETS[benchGroundSet(entry.faction, entry.era)]],
    opponentMode: 'passive', place: 'colosseum',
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
    groundWeapons: [], opponentMode: 'passive', place: 'colosseum',
  };
}

// How many of the nearest the unit bench's opponent is drawn from.
export const BENCH_NEAREST = 6;

/**
 * The units nearest a unit in strength: by rating (the ratio, so 50 against 100 is as far as 100 against 200) where both have
 * one, else by price; `count` of them, never himself.
 */
export function similarUnits(entry, roster, count = BENCH_NEAREST) {
  const gap = (other) => (entry.rating && other.rating ? Math.abs(Math.log(other.rating / entry.rating)) : Math.abs(Math.log((other.price || 1) / (entry.price || 1))) + 10);
  return roster.filter((other) => other.id !== entry.id).map((other) => ({ other, gap: gap(other) }))
    .sort((a, b) => a.gap - b.gap || (a.other.id < b.other.id ? -1 : 1)).slice(0, count).map(({ other }) => other);
}

/** Test unit: a unit roster entry played against one of the nearest in strength, drawn with `random` (0..1); the other fights. */
export function unitBench(entry, roster, random = Math.random) {
  const near = similarUnits(entry, roster);
  const foe = near[Math.min(near.length - 1, Math.floor(random() * near.length))];
  const mounted = Boolean(entry.inputs.mounted || foe.inputs.mounted);
  return {
    kind: 'unit', id: entry.id, foe: foe.id,
    player: structuredClone(entry.inputs),
    opponents: [structuredClone(foe.inputs)],
    groundWeapons: [], opponentMode: 'fight', place: mounted ? 'field' : 'colosseum',
  };
}
