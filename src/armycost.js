// What a man cost to put in the field (spec goal 8, the "Cost" call, 2026-11-28): one currency for every army, so two sides
// can be weighed against each other: silver, in troy ounces (31.1 g). A man's cost is his kit, bought once (his armour, his
// weapons, his horse and its armour), and his keep for a campaign season of CAMPAIGN_DAYS: his food (his body's daily
// calories at his period's grain price, as a soldier's ration, and his horse's fodder) and his wage (by his rank and standing, read from his
// training: a levy is paid little, a trained soldier more, a knight or a samurai much more). A standing army (the legion, the
// Ming) is costed the same way as a hired one: its men were fed, armed and paid all the same.
//
// The prices are rough, aiming to be right within a factor of two, not precise: a short table by period (ERA_PRICES), each
// figure from a price recorded in its time and converted to silver by the coin's silver content. Sources are the standard
// price and wage series and armour studies (named per figure, as quoted secondhand in the general literature); where a
// figure is an estimate with no recorded price behind it, it says so.
//
// The costs are in silver at purchasing-power parity, "silver (PPP)", on the principle of GDP (PPP): an ounce paid in one place
// and time is counted for what it bought there and then, not for its weight. Silver bought more in some places than others
// (more in Ming China than in 1840s Britain), so two armies' nominal ounces are not the same resources. Each period's
// prices (ERA_PRICES) are in its own nominal silver; buyingPower turns them into the reference's ounces by what an ounce
// bought there in grain, the staple every army ate: an ounce of Western Europe c. 1415 (ARMY_COST.pppGrain) is the unit.
// A man's food is costed as delivered to the field, not as bought: carrying grain to an army cost more than the grain
// (ARMY_COST.haul).
//
// Nothing here fights: the setup screen shows these costs, and a random army is generated to a budget (randomarmy.js).

import { normaliseInputs } from './body.js';
import { BARDING, breedKeyOf, isMounted } from './horses.js';
import { STYLES } from './moves.js';
import { armSlotPieces, factionOf, outfitOf, UNDER_ARMOUR } from './outfits.js';
import { pricesOfPeople } from './factions.js';
import { WEAPONS } from './weapons.js';

export const ARMY_COST = {
  // A campaign season, the keep a man is costed for (days).
  days: 90,
  // A kit's weight is costed as worn by a man of this weight (kg; outfits.js setCard's), so a big man's harness and a small
  // man's cost the same, and feeding a man better changes only his food.
  kitBodyKg: 75,
  // The wage is the period's soldier's at this training (skill); it doubles for every `doubling` of skill above it.
  wageSkill: 0.35,
  // A horse's daily feed (kcal: a working horse of ~450 kg eats some 20-30 Mcal of digestible energy a day, NRC 2007,
  // *Nutrient Requirements of Horses*), most of it hay and grass, which cost about half what bread grain did a calorie.
  fodderKcal: 25000,
  fodderPrice: 0.5,
  // An army's food (and its horses' fodder) cost this many times its price at market by the time it reached the men: the
  // carriage, the carriers' and the beasts' own eating on the road, and what spoiled or was lost. Shen Kuo worked it out
  // for the Song (*Mengxi Bitan* 11, c. 1088): a porter carries 6 dou of rice and eats 2 sheng a day, so with one porter a
  // soldier an army can march 9 days out and back, with three porters a soldier 16 days, the porters eating most of what
  // they carry; the Ming's and the Qing's frontier grain was reckoned the same way, several dan spent to set one dan down
  // at the border (Perdue, *China Marches West*, 2005, on the Qing's Zunghar campaigns). In Europe, Diocletian's Price
  // Edict of 301 has a 1,200 lb wagon-load of wheat doubling its price in some 300 miles of road (Jones, *The Later Roman
  // Empire*, 1964); a campaign far from water was worse. Three times, for a season's campaign fed from depots by road and
  // river: grain at market, and twice it again to get it there. One rule for every army; a machine eats nothing.
  haul: 3,
  // The reference for the silver (PPP): the grain price (an ounce per 1,000 kcal) of Western Europe c. 1415, the medieval
  // period's (ERA_PRICES.medieval.grain). A period whose grain cost more silver has its ounces counted for less.
  pppGrain: 0.003,
};

// The price of armour goes about as the square of its metal's proof (outfits.js ARMOUR_METALS): better steel took more fuel,
// more skilled smiths and more pieces spoiled. Hardened plate (a knight's harness) about three times wrought iron a kilo,
// as a Milanese harness of ~25 kg at £8 against a haubergeon of ~8 kg at about £1 has it (below).
const METAL_GRADE = { poorIron: 0.6, iron: 1, bronze: 1, steel: 1.8, hardenedSteel: 3.2 };
// A kit that turns less than this of a cut (its torso's `cut`) is cloth, quilting, leather or hide, costed as cloth by the kilo.
const CLOTH_CUT = 0.5;

// How dear a breed of horse was beside the period's riding warhorse (`horse` below). The great horse was a rich man's
// beast: destriers of £20-£80 against coursers of £5-£10 in 14th-century England (Davis, *The Medieval Warhorse*, 1989;
// Ayton, *Knights and Warhorses*, 1994); the steppe's and Japan's small horses bred in great herds were cheap.
const BREED_WORTH = { destrier: 4, warhorse: 1, arabian: 1.5, turkoman: 1.5, steppe: 0.3, mingBorder: 0.8, manchu: 0.5, japanese: 0.6 };

/**
 * The prices by period, in silver ounces: `grain` an ounce per 1,000 kcal of bread grain, and `ration` what a soldier's day's
 * food cost beside the grain of its calories (bread baked, ale or wine, some meat or fish, salt: estimates, about three
 * times the grain in late medieval Europe, where victualling took a fifth or so of a soldier's pay; less in rice-eating East
 * Asia, where the Ming paid men in grain; a modern army's field rations ~$10 a day); `wage` a trained soldier's day's
 * pay (at ARMY_COST.wageSkill) and the skill over which it doubles (`doubling`); `clothes` a man's clothes; `cloth` and
 * `metal` armour by the kilo (metal at wrought iron's grade); `weapons` each kind of arm; `horse` a riding warhorse.
 */
export const ERA_PRICES = {
  // Rome of the early Empire and the peoples it fought (the Han, the steppe, Parthia, the Goths of 451). The denarius ~3.8 g of
  // silver (0.12 oz). Wheat 3-4 sesterces the modius of ~6.5 kg in Italy (Duncan-Jones, *The Economy of the Roman Empire*,
  // 1982): ~0.005 oz a Mcal. The legionary's 225 denarii a year under Augustus (Tacitus, *Annals* 1.17), ~0.08 oz a day at his
  // skill (0.55); the centurion's many times it (STATUS). Kit, weapons and horse are estimates (Roman soldiers paid for theirs
  // by stoppages from their pay, few prices survive): a horse of ~200 denarii.
  ancient: {
    grain: 0.005, ration: 2, wage: 0.05, doubling: 0.3, clothes: 0.5, cloth: 0.3, metal: 0.6,
    weapons: { haft: 0.2, blade: 0.6, bow: 0.5, crossbow: 1, gun: 2, shield: 0.5 }, horse: 25,
  },
  // Western Europe and its neighbours, c. 1400-1420 (the knights, the steppe, the sultanates, the New World's peoples). The
  // English penny of 1412 15 grains sterling (~0.9 g of silver, 0.029 oz). Wheat ~6 s the quarter of ~218 kg (Clark, 'The
  // Price History of English Agriculture', 2004): ~0.003 oz a Mcal. Henry V's indentures of 1415: the archer 6 d a day (at his
  // skill, 0.35), the man-at-arms 12 d (0.75), so `doubling` 0.4. A haubergeon of mail about £1 (~0.9 oz a kilo), a
  // complete Milanese harness about £8 (Blair, *European Armour*, 1958; at METAL_GRADE's hardened steel, 2.9 oz a kilo); a
  // padded jack ~5 s; a bow and a sheaf of arrows ~3 s, a sword ~3 s, a spear or bill ~1 s, a steel crossbow ~10 s, an early
  // handgun ~7 s; a courser ~£5 (Davis 1989). A wheellock pistol (from the 1520s) dearer than a matchlock arquebus for its
  // clockwork lock (~1.5 times: an estimate; the lock alone was a locksmith's work of days, Blackmore, *Guns and Rifles of the
  // World*, 1965, as quoted secondhand).
  medieval: {
    grain: 0.003, ration: 3, wage: 0.17, doubling: 0.4, clothes: 0.7, cloth: 0.4, metal: 0.9,
    weapons: { haft: 0.3, blade: 1, bow: 1, crossbow: 3, gun: 2.5, pistol: 4, shield: 0.4 }, horse: 35,
  },
  // Ming China, Sengoku Japan and the Later Jin, c. 1590. The tael ~37 g (1.2 oz). In grain an ounce bought a little more here
  // than in Western Europe c. 1415 (buyingPower: some 1.15 times, as rice against wheat below), and about as much as in
  // 1750s London against Beijing (the subsistence basket 1.14 times dearer in London: Allen, Bassino, Ma, Moll-Murata and
  // van Zanden, 'Wages, prices, and living standards in China, 1738-1925', *Economic History Review* 64 S1, 2011, table 5);
  // what was far lower in silver was pay (the same paper: London's labourer earned four times Beijing's), so an East Asian
  // man costs fewer ounces mostly because he was paid and kitted with less, not because his ounces bought more. Japan's rice
  // was dearer in silver than China's (Osaka ~20-30 monme the koku of ~150 kg in the early 1600s, rising to ~60 by 1700:
  // Iwahashi 1981, as quoted secondhand; hence Japan's silver flowing to China), but its armies are costed at the Ming
  // figures here, the period's one East Asian table. Rice ~0.6 tael the shi of ~77 kg in the
  // 1580s-90s (Wang Yeh-chien's Jiangnan series, as quoted secondhand): ~0.0026 oz a Mcal. The Ming line soldier about a tael
  // a month (~0.04 oz a day at his skill: Huang, *Taxation and Governmental Finance in Sixteenth-Century Ming China*, 1974), a
  // general's household man (jiading) several times it; an ashigaru 2-3 ryō a year, a lesser samurai 15-20 koku: `doubling`
  // 0.14. A matchlock ~0.8 tael, a horse at the border markets ~10 taels (Rossabi 1970, the tea-horse trade). Armour and the
  // other weapons are estimates.
  eastAsia: {
    grain: 0.0026, ration: 1.5, wage: 0.04, doubling: 0.14, clothes: 0.25, cloth: 0.15, metal: 0.45,
    weapons: { haft: 0.15, blade: 0.5, bow: 0.4, crossbow: 0.6, gun: 1, shield: 0.15 }, horse: 12,
  },
  // The 1840s in Britain (the Napoleonic armies' heirs, the Opium War's British). The shilling ~5.2 g of silver (0.168 oz).
  // Wheat ~66 s the quarter in 1840 (the Corn Law years; the Qing's rice cheaper): ~0.012 oz a Mcal. The British private
  // 1 s 1 d a day (~0.18 oz at his skill, 0.6). A Land Pattern musket ~£1 (Bailey, *British Military Flintlocks*, 2009),
  // a cavalry remount ~£20-£40. The cuirass and the rest are estimates.
  industrial: {
    grain: 0.012, ration: 2, wage: 0.1, doubling: 0.3, clothes: 1.5, cloth: 0.5, metal: 0.4,
    weapons: { haft: 0.3, blade: 1.5, bow: 1, crossbow: 1, gun: 3.5, shield: 0.5 }, horse: 70,
  },
  // The Qing of the Opium War, c. 1840 (the Green Standard, the villagers of Sanyuanli). Rice at Canton ~$2-3 the picul of
  // 60.5 kg (the *Canton Register*'s market reports, 1830s; the Spanish dollar ~24 g of silver), ~1 g of silver a kilo as in
  // the 1750s (0.024 taels the kilo at Canton: Allen et al. 2011): ~0.009 oz a Mcal, so an ounce bought a third more grain
  // than in Britain. The Green Standard's foot soldier 1-1.5 taels a month and a ration of rice, its war soldier (zhanbing)
  // the more, a banner cavalryman 3 taels (Luo Ergang, *Lüying bingzhi*, 1945, as quoted secondhand): ~0.05 oz a day at his
  // skill, `doubling` 0.2. Kit, weapons and the horse are the Ming's estimates carried to the 1840s at the rise in rice
  // (about 3.5 times since the 1590s).
  qing: {
    grain: 0.009, ration: 1.5, wage: 0.05, doubling: 0.2, clothes: 0.9, cloth: 0.5, metal: 1.6,
    weapons: { haft: 0.5, blade: 1.7, bow: 1.4, crossbow: 2, gun: 3.5, shield: 0.5 }, horse: 40,
  },
  // The 2020s at ~$20 an ounce. Wheat ~$200 a tonne: ~0.003 oz a Mcal. A US Army private's base pay ~$2,400 a month (~4 oz a
  // day at his skill, 0.55); body armour and helmet ~$1,500, an M4 ~$1,000, a pistol ~$500; a horse ~$3,000.
  modern: {
    grain: 0.003, ration: 50, wage: 2.5, doubling: 0.3, clothes: 10, cloth: 5, metal: 4,
    weapons: { haft: 2, blade: 5, bow: 20, crossbow: 25, gun: 50, shield: 10 }, horse: 150,
  },
};

// Each faction's price table is its own (factions.js POLITIES `prices`), read through the people who made a man's kit
// (outfits.js factionOf: the faction that people stands for now), so a man costs the same however he came onto the field.
// Kits of another period than their people's (the Han's and the Huns' among the Chinese and the steppe of later centuries;
// the Qing of 1841 among the banners) have their own:
const KIT_ERA = {
  hanSoldier: 'ancient', hanCavalry: 'ancient', xiongnu: 'ancient', hun: 'ancient', hunNoble: 'ancient',
  greenStandard: 'qing', cantonVillager: 'qing',
  // The Imperial Japanese Army of 1877: a breech-loader and a wool uniform bought abroad, the industrial table's.
  imperialArmy: 'industrial',
};

// Men paid far above what their training alone would earn: the centurion, at ~15 times the legionary's pay under Domitian
// (Speidel, 'The Pay of the Auxilia', *JRS* 1973, as quoted secondhand), here 8 times what his skill earns.
const STATUS = { centurion: 8 };

// Machines (and the soldier's powered exoskeleton) priced whole at what such a machine sells for, at $20 an ounce: the Go2
// ~$3,000, Spot with its arm ~$125,000, a Vision 60 with a turret ~$150,000, a full-size humanoid ~$90,000, the mini ~$16,000;
// an armed combat robot and a military exoskeleton have no shop price ($250,000 and $100,000 are estimates). A machine eats
// nothing and draws no pay.
const MACHINE_KITS = { go2Dog: 150, spotDog: 6250, vision60Dog: 7500, humanoid: 4500, miniHumanoid: 800, combatBot: 12500, exoArmoured: 5000 };

/** A man's period: his kit's, if it is of another than his faction's, else his faction's (ERA_PRICES key). */
export function eraOf(inputs) {
  return KIT_ERA[inputs.outfit?.kind] ?? pricesOfPeople(factionOf(inputs)) ?? 'medieval';
}

/**
 * What an ounce of silver of a man's period bought, in the reference's ounces (ARMY_COST.pppGrain): the reference's grain
 * price over his period's. Multiply a nominal cost by it for the cost in silver (PPP).
 */
export function buyingPower(inputs) {
  return ARMY_COST.pppGrain / ERA_PRICES[eraOf(inputs)].grain;
}

/** What kind of arm a weapon is, for its price: a bow, a crossbow (a bolt shot from a stock), a gun, a blade, or a haft (spear, polearm, club, staff, javelin). */
export function weaponKind(key) {
  const weapon = WEAPONS[key];
  if (!weapon) return null;
  if (weapon.bow) return 'bow';
  if (weapon.ranged) {
    if (!weapon.shot?.bolt) return 'gun';
    return weapon.shot.thrown || weapon.shot.dart ? 'haft' : 'crossbow';
  }
  // (A sword has a guard or a curve to its edge; a glaive-like polearm whose edge leads is as much steel as a sword.)
  return weapon.crossGuard || weapon.curve || weapon.edgeLeads || weapon.ricasso ? 'blade' : 'haft';
}

/** A kit's armour, by the kilo at its grade (cloth, or metal at METAL_GRADE), with any mail worn under it. */
function armourPrice(inputs, prices) {
  const { spec } = outfitOf(inputs);
  // (By the kilo at a kit's own grade: its armour, or a piece of it.)
  const priced = (share, of) => share * ARMY_COST.kitBodyKg * ((of.protection?.cut ?? 0) < CLOTH_CUT ? prices.cloth : prices.metal * (METAL_GRADE[of.metal] ?? 1));
  // The arm slot (outfits.js armSlotPieces): another kit's arm guard priced at its own kit's grade, in place of this one's.
  const arms = armSlotPieces(inputs);
  const swapped = arms ? priced(arms.worn.extraMass, arms.worn.spec ?? spec) - priced(arms.own.extraMass, spec) : 0;
  const own = priced(spec.extraMass ?? 0, spec) + swapped;
  const under = UNDER_ARMOUR[inputs.outfit?.under ?? spec.under];
  return Math.max(0, own) + (under ? under.extraMass * ARMY_COST.kitBodyKg * prices.metal : 0);
}

/** His weapons: his style's arm, the one in his other hand or his shield, and his kit's sidearm. */
function weaponsPrice(inputs, prices) {
  const style = STYLES[inputs.style] ?? {};
  const { spec } = outfitOf(inputs);
  const arms = [style.weapon, style.offWeapon, spec.sidearm].map(weaponKind).filter(Boolean);
  const shield = style.shield ? prices.weapons.shield : 0;
  // A pistol at the belt (outfits.js gearTraits `pistol`: his own or his kit's), at its period's price (`pistol`; else a gun's).
  const belt = inputs.pistol !== undefined ? inputs.pistol : spec.pistol;
  const pistol = WEAPONS[belt]?.belt ? prices.weapons.pistol ?? prices.weapons.gun : 0;
  return arms.reduce((sum, kind) => sum + prices.weapons[kind], 0) + shield + pistol;
}

/** His horse and its armour, if he rides (a machine's mount is priced with the machine). */
function horsePrice(inputs, prices) {
  const { spec } = outfitOf(inputs);
  if (!isMounted(inputs) || spec.machine) return 0;
  const bard = BARDING[spec.barding];
  const bardPrice = bard?.mass ? bard.mass * prices.metal * (spec.barding === 'plate' ? METAL_GRADE.hardenedSteel : 1) : 0;
  return prices.horse * (BREED_WORTH[breedKeyOf(inputs)] ?? 1) + bardPrice;
}

/**
 * What a man cost to field for a campaign season, in silver ounces at purchasing-power parity (buyingPower): `kit` (armour,
 * weapons, horse, bought once), `food` (his daily calories, and his horse's fodder, for ARMY_COST.days at his period's
 * grain price, delivered: ARMY_COST.haul), `wage` (his day's pay by his training and standing, for as long), and their
 * `total`; `nominal` the total in his own period's ounces, as paid.
 */
export function manCost(raw) {
  const inputs = normaliseInputs(raw);
  const prices = ERA_PRICES[eraOf(inputs)];
  const { spec, kind } = outfitOf(inputs);
  const { days } = ARMY_COST;
  const machine = MACHINE_KITS[kind];
  const kit = (machine ?? 0) + prices.clothes + armourPrice(inputs, prices) + weaponsPrice(inputs, prices) + horsePrice(inputs, prices);
  const fodder = isMounted(inputs) && !spec.machine ? ARMY_COST.fodderKcal * ARMY_COST.fodderPrice : 0;
  const eats = spec.machine ? 0 : inputs.calories;
  const food = ((eats * prices.ration + fodder) / 1000) * prices.grain * ARMY_COST.haul * days;
  const daily = spec.machine ? 0 : prices.wage * 2 ** ((inputs.skill - ARMY_COST.wageSkill) / prices.doubling) * (STATUS[kind] ?? 1);
  const wage = daily * days;
  const nominal = kit + food + wage;
  const ppp = buyingPower(inputs);
  return { kit: kit * ppp, food: food * ppp, wage: wage * ppp, total: nominal * ppp, nominal };
}

/**
 * A man's equipment level: what his kit cost (manCost's `kit`, silver PPP: his armour, his weapons, his horse and its
 * armour). One measure for every man, so "no better equipped than him" is a comparison of two numbers.
 */
export function kitLevel(inputs) {
  return manCost(inputs).kit;
}

// Two kits within this share of each other's cost are of one level: the costs are rough (right within a factor of two),
// and a man of a unit with a sword where his neighbour has a spear is not better equipped for it.
export const KIT_LEVEL_SLACK = 0.05;

/** Whether `inputs` are no better equipped (kitLevel) than `than`'s, within KIT_LEVEL_SLACK. */
export function noBetterKit(inputs, than) {
  return kitLevel(inputs) <= kitLevel(than) * (1 + KIT_LEVEL_SLACK);
}

/** What an army cost to field (silver ounces, PPP): its men's manCost totals. */
export function armyCost(cast) {
  return cast.reduce((sum, inputs) => sum + manCost(inputs).total, 0);
}

/**
 * What a kit's armour cost (silver ounces, PPP): its armour by the kilo at its grade with any mail under it (armourPrice), at
 * the buying power of its period; a machine's kit is the machine, priced whole. The armour roster's price (armourroster.js).
 */
export function armourCost(raw) {
  const inputs = normaliseInputs(raw);
  const { kind } = outfitOf(inputs);
  return ((MACHINE_KITS[kind] ?? 0) + armourPrice(inputs, ERA_PRICES[eraOf(inputs)])) * buyingPower(inputs);
}

/**
 * What a weapon cost (silver ounces, PPP): its kind's price (weaponKind; `'shield'` for a shield) in the price table of the
 * man who carries it (his period: eraOf), at that period's buying power: the figure weaponsPrice adds to his kit. The weapon
 * roster's price (weaponroster.js).
 */
export function weaponCost(key, raw) {
  const inputs = normaliseInputs(raw);
  const kind = key === 'shield' ? 'shield' : weaponKind(key);
  return (ERA_PRICES[eraOf(inputs)].weapons[kind] ?? 0) * buyingPower(inputs);
}
