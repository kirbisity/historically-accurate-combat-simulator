// The setup screen's unit editor (spec goal 9; musterpanel.js is its sheet): a small set of changes made to every man of
// one unit on a side at once, not the full character builder. How well they are fed (a slider from starved to well fed),
// their armour (one of their faction's kits, cheapest to best) and the share of them who are women (a slider, none by
// default, as the armies were). A unit is its weapon, so the weapon is not offered. Every change moves the man's cost
// (armycost.js manCost): feeding better costs more food, better armour more kit.
//
// Nothing here draws. An edit is plain data ({ fed, armour, women }, each left out where it is not changed), kept per unit
// on a side (custombattle.js `edits`) and applied whenever the side's men are made, so it holds for men added later too.

import { DEFAULT_INPUTS, FRAMES, normaliseInputs } from './body.js';
import { redress } from './cast.js';
import { boltedOn, canRide, isMounted } from './horses.js';
import { manCost } from './armycost.js';
import { fighterCode } from './savedsetups.js';
import { STYLES } from './moves.js';
import { defaultHeadgear, firstDesignOf, OUTFITS, pickableSets, setOfDesign } from './outfits.js';
import { caloriesForWeight } from './physiology.js';
import { WEAPONS } from './weapons.js';

export const UNIT_EDIT = {
  // The fed slider's ends, as the body mass index the man's daily calories would settle him at: 16.5 starved (the hungry
  // levy, ribs showing), 25 well fed (a well-provisioned soldier at the top of a healthy weight, not a fat one).
  starvedBmi: 16.5,
  fedBmi: 25,
  // The slider runs past those two marks, in the same steps (so 0 and 1 still mean what they did): down to BMI 14, a
  // famine's dying (the Irish famine's and the siege's men, the edge below which the body eats its own organs; WHO grade
  // III wasting is under 16), up to BMI 32, a lord's or a garrison's fat man, heavy on meat and ale (WHO obese class I).
  leastBmi: 14,
  mostBmi: 32,
  // Calories are given to the nearest ten, as the builder's are read.
  calorieStep: 10,
};

/**
 * A man's unit, as a custom battle's units know him (custombattle.js customUnitsOf ids): a rank's man by his `rankUnit`, a
 * named fighter by his roster key, with ".horse" on his horse (a robot bolted to its legs is the one unit). Null for a man
 * of neither (a set battle's: muster.js unitOf tells those).
 */
export function manUnitKeyOf(inputs) {
  if (inputs?.rankUnit) return inputs.rankUnit;
  if (!inputs?.rosterKey) return null;
  return isMounted(inputs) && !boltedOn(inputs) ? `${inputs.rosterKey}.horse` : inputs.rosterKey;
}

/** The fed slider's ends as `fed` values: [starving (below 0), fat (above 1)]. */
export function fedRange() {
  const span = UNIT_EDIT.fedBmi - UNIT_EDIT.starvedBmi;
  return [(UNIT_EDIT.leastBmi - UNIT_EDIT.starvedBmi) / span, (UNIT_EDIT.mostBmi - UNIT_EDIT.starvedBmi) / span];
}

const clampFed = (fed) => {
  const [least, most] = fedRange();
  return Math.max(least, Math.min(most, fed));
};

/**
 * The daily calories that settle this man at the fed slider's `fed` (0 starved, 1 well fed, fedRange's ends past them):
 * his own body's, by his height, frame, age and work.
 */
export function fedCalories(inputs, fed) {
  const body = normaliseInputs(structuredClone(inputs));
  const height = body.heightCm / 100;
  const bmi = UNIT_EDIT.starvedBmi + clampFed(fed) * (UNIT_EDIT.fedBmi - UNIT_EDIT.starvedBmi);
  const calories = caloriesForWeight(body, bmi * height * height, (FRAMES[body.frame] ?? FRAMES.medium).lean);
  return Math.round(calories / UNIT_EDIT.calorieStep) * UNIT_EDIT.calorieStep;
}

/** Where a man's calories put him on the fed slider (fedRange; a man fed past either end is held at it). */
export function fedOf(inputs) {
  // (Found by halving, as fedCalories is not a straight line in the BMI it is set by.)
  const calories = normaliseInputs(structuredClone(inputs)).calories;
  let [low, high] = fedRange();
  for (let step = 0; step < 24; step += 1) {
    const mid = (low + high) / 2;
    if (fedCalories(inputs, mid) < calories) low = mid;
    else high = mid;
  }
  return (low + high) / 2;
}

/** A man in another kit (`armour`: an armour set, { kind, key }): its first design and its own headgear; his colours come again from his side's theme. */
function wearKit(inputs, armour) {
  const banner = inputs.outfit?.banner;
  inputs.outfit = { kind: armour.kind, design: firstDesignOf(armour.kind, armour.key), ...(banner ? { banner } : {}) };
  inputs.accessories = defaultHeadgear(armour.kind);
}

/** A man made a woman or a man: a woman's face is shaved of the beard a man's kit gave it. */
function setSex(inputs, woman) {
  if (woman === (inputs.sex === 'female')) return;
  inputs.sex = woman ? 'female' : 'male';
  if (woman && inputs.look) inputs.look = { ...inputs.look, facialHair: 'none' };
}

// A man's place in the queue to be made a woman: a hash of his unit and his place in it, so a bigger share takes the same
// women as a smaller one and more (the slider moved up never turns one back into a man), and the pick is the same each time.
const womanRank = (unitKey, at) => [...`${unitKey}:${at}`].reduce((hash, char) => Math.imul(hash ^ char.charCodeAt(0), 0x01000193) >>> 0, 0x811c9dc5);

/**
 * A side's men with one unit edited (`unitKey`, as `keyOf` tells each man's: manUnitKeyOf by default): `fed` (0..1) sets his
 * calories (fedCalories), `armour` ({ kind, key }) puts him in that kit, `women` (0..1) makes that share of the unit's men
 * women, picked the same way each time, the rest men; an edit left out leaves that alone. Every other man is the same
 * object as before; the edited are new ones (the list is not changed). Applied twice, the same edit gives the same men.
 */
export function applyUnitEdit(men, unitKey, { fed, armour, women } = {}, keyOf = manUnitKeyOf) {
  const ours = men.map((inputs, index) => index).filter((index) => keyOf(men[index]) === unitKey);
  let womenAt = null;
  if (Number.isFinite(women)) {
    const queue = ours.map((index, at) => ({ index, rank: womanRank(unitKey, at) })).sort((a, b) => a.rank - b.rank);
    womenAt = new Set(queue.slice(0, Math.round(Math.max(0, Math.min(1, women)) * ours.length)).map((each) => each.index));
  }
  const edited = new Set(ours);
  const kit = armour && OUTFITS[armour.kind] ? armour : null;
  return men.map((inputs, index) => {
    if (!edited.has(index)) return inputs;
    const next = structuredClone(inputs);
    // (Sex first: a woman's body settles at other calories.)
    if (womenAt) setSex(next, womenAt.has(index));
    if (kit) wearKit(next, kit);
    if (Number.isFinite(fed)) next.calories = fedCalories(next, fed);
    return next;
  });
}

/** One fighter edited (the Deadliest Warrior screen's, spec goal 14): applyUnitEdit on a unit of him alone, so a women share is a switch, 0 a man, 1 a woman. */
export function editFighter(inputs, edit = {}) {
  return applyUnitEdit([inputs], 'fighter', edit, () => 'fighter')[0];
}

/**
 * The code the Deadliest Warrior editor's Copy gives: the fighter as the editor now shows him (`draft`, Apply or not), so
 * what is copied is what the player is looking at, not the card as it was before he moved a slider.
 */
export function draftCode(inputs, draft, { title = null, faction = null, mounted = false } = {}) {
  return fighterCode({ inputs: editFighter(inputs, draft), title, faction, mounted });
}

/**
 * A Deadliest Warrior fighter as he goes into the bout: a roster man in one of his kit's designs picked at random (as he
 * always was), but one the player edited or pasted (`ownKit`) in the very kit he was given; on horseback where he asked
 * (`mounted`) and can, or where his legs are the machine's.
 */
export function boutFighter(inputs, { mounted = false, ownKit = false, random = Math.random } = {}) {
  const man = normaliseInputs(ownKit ? structuredClone(inputs) : redress(structuredClone(inputs), random));
  man.mounted = (mounted || boltedOn(man)) && canRide(man);
  return man;
}

/** The share of a unit's men who are women (0 for a unit with none on the field). */
export function womenOf(men) {
  return men.length ? men.filter((inputs) => inputs.sex === 'female').length / men.length : 0;
}

/** The armour set a man wears ({ kind, key }). */
export function kitArmourOf(inputs) {
  const kind = OUTFITS[inputs.outfit?.kind] ? inputs.outfit.kind : 'boxing';
  return { kind, key: setOfDesign(kind, inputs.outfit?.design ?? 0).key };
}

/**
 * The kits a unit may be put in, cheapest to best by what each costs this man (`sample`: his kit's share of manCost):
 * { kind, key, name, kit } for each armour set (outfits.js pickableSets) of the outfit kinds his faction wears (`kits`:
 * custombattle.js kitKindsOf; or a kit people's key, outfits.js FACTIONS), no machine's; his own kit first among them if it
 * is another faction's.
 */
export function armourChoices(kits, sample) {
  const own = kitArmourOf(sample);
  const worn = (set) => (Array.isArray(kits) ? kits.includes(set.kind) : set.faction === kits);
  const sets = pickableSets().filter((set) => worn(set) && !OUTFITS[set.kind].machine);
  if (!sets.some((set) => set.kind === own.kind && set.key === own.key)) sets.unshift({ ...own, name: OUTFITS[own.kind].label });
  const costed = sets.map((set) => {
    const man = structuredClone(sample);
    wearKit(man, set);
    return { kind: set.kind, key: set.key, name: set.name, kit: manCost(man).kit };
  });
  return costed.sort((a, b) => a.kit - b.kit);
}

/**
 * What a man fights with, for his unit card's icon: 'bow', 'crossbow', 'gun', 'spear' (a spear or a polearm: a long haft,
 * or a thrown javelin), 'blade' (any other weapon in hand) or 'glove' (none).
 */
export function armOf(inputs) {
  const key = STYLES[inputs.style]?.weapon;
  const weapon = WEAPONS[key];
  if (!weapon) return 'glove';
  if (weapon.bow) return 'bow';
  if (weapon.ranged) {
    if (!weapon.shot?.bolt) return 'gun';
    return weapon.shot.thrown || weapon.shot.dart ? 'spear' : 'crossbow';
  }
  return weapon.pointFrom !== undefined || (weapon.length ?? 0) >= 1.4 ? 'spear' : 'blade';
}

/**
 * A pasted fighter's inputs made safe to draw: normalised, with every number his sheet carries (height, age, diet, training,
 * skill) a real number, or null for a code that forges one (a string or NaN in a number's place would reach the portrait and
 * the cost as NaN, or throw there). A code is only ever read, never trusted.
 */
export function soundInputs(raw) {
  if (!raw || typeof raw !== 'object') return null;
  let inputs;
  try {
    inputs = normaliseInputs(structuredClone(raw));
  } catch {
    return null;
  }
  const numbers = Object.keys(DEFAULT_INPUTS).filter((key) => typeof DEFAULT_INPUTS[key] === 'number');
  return numbers.every((key) => Number.isFinite(inputs[key])) ? inputs : null;
}
