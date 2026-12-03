// The cast: fighters made up on the spot. A team-mate is the side's lead
// again, a little different — build, age, fitness, looks, sometimes the
// other sex — in the same style and outfit; or anyone at all, at random,
// from the characters there are, made different the same way.

import { buildBody, FRAMES, normaliseInputs, PRESETS } from './body.js';
import { peopleBuilds } from './peoples.js';
import { defaultHeadgear, familyKinds, headgearOptions, OUTFITS, randomColors, randomDesign } from './outfits.js';
import { caloriesForWeight, settleComposition } from './physiology.js';
import { STYLES } from './moves.js';

export const CAST = {
  // How much a variation strays besides his height, weight and skill (UNIT_VARIATION): age (years), fitness (share), and
  // how often the sex is the other (`otherSex`: women in arms were few, and are in modern units).
  age: 6, exercise: 0.12, otherSex: 0.05,
  // A woman's build against a man's of the same kind (her BMI × this).
  sexBuild: 0.92,
  // A woman of the same build is about this much shorter.
  sexHeight: 12,
  looks: {
    skinTone: ['light', 'lightTan', 'medium', 'tan', 'deep'],
    hairColor: ['#120d0a', '#2a1a10', '#6b4a2a', '#c9a25e', '#8a3a1c'],
    eyeColor: ['brown', 'hazel', 'blue', 'green', 'grey'],
    hair: { male: ['spiky', 'cleanShort', 'fade', 'buzz', 'cornrows', 'midLong', 'dreads', 'bald'], female: ['bun', 'ponytail', 'midLong', 'long', 'cleanShort'] },
    facialHair: ['none', 'none', 'stubble', 'mustache', 'beard'],
  },
  names: {
    male: ['Aldo', 'Bram', 'Cass', 'Dario', 'Emil', 'Felix', 'Goran', 'Hugo', 'Ivo', 'Jonas', 'Kenta', 'Luca', 'Mateo', 'Niko', 'Omar', 'Pavel', 'Rafe', 'Silas', 'Tariq', 'Ugo'],
    female: ['Ada', 'Bea', 'Cleo', 'Dana', 'Eva', 'Freya', 'Gia', 'Hana', 'Ines', 'Jade', 'Kira', 'Lena', 'Mila', 'Nora', 'Orla', 'Pia', 'Rosa', 'Sana', 'Tess', 'Vera'],
  },
};

const pickOne = (list, random) => list[Math.floor(random() * list.length)];
const jitter = (random) => random() * 2 - 1;

// The men of one unit against its man (the user's call, 2026-12-01): each his own height, weight and skill about the
// unit's, by up to these shares each way (hard bounds: the whole spread, whatever else he is drawn from), most near the
// middle (`bell`). A taller man tends heavier (`heightWeight`: the correlation of his weight's draw with his height's),
// his weight still within its own bounds.
export const UNIT_VARIATION = { height: 0.07, weight: 0.14, skill: 0.1, heightWeight: 0.6 };

/** A draw in [-1, 1], bell-shaped: the mean of three uniforms (two men in three within a third of the way out). */
const bell = (random) => (random() + random() + random()) / 1.5 - 1;
const unit = (value) => Math.min(1, Math.max(-1, value));

/**
 * One man's own share of his unit's height, weight and skill (multipliers about 1, within UNIT_VARIATION's bounds), drawn
 * once from the cast's seeded `random`. `spread`: a rank drawn wider than most (a levy's, peoples.js), flatter within the
 * same bounds.
 */
export function unitVariation(random, spread = 1) {
  const tall = unit(bell(random) * spread);
  const own = unit(bell(random) * spread);
  const r = UNIT_VARIATION.heightWeight;
  const heavy = unit(r * tall + Math.sqrt(1 - r * r) * own);
  const skilled = bell(random);
  return { height: 1 + tall * UNIT_VARIATION.height, weight: 1 + heavy * UNIT_VARIATION.weight, skill: 1 + skilled * UNIT_VARIATION.skill };
}

/**
 * A unit's man as his unit is, before his own variation: its height and weight, the name he was drawn with, and what the
 * variation made of him (`varied`). On a symbol, so it rides through a battle's naming of him (`{ ...man, name, leads }`)
 * and is left out of every copy, file and save made of him.
 */
export const UNIT_MEAN = Symbol('unitMean');
const withMean = (man, mean) => Object.assign(man, { [UNIT_MEAN]: { ...mean, name: man.name, varied: { heightCm: man.heightCm, calories: man.calories, aptitude: man.aptitude } } });

/**
 * A named man is not varied: one who leads his side (`leads`) or whom his battle names (a name other than the one he was
 * drawn with: Li Rusong, Crassus's son, Pizarro's men from the roll of Cajamarca) stands at his unit's own height, weight
 * and skill (a man of record, Atahualpa, at his record's, as his builder already made him). What his battle set of its own
 * (his age, a height or weight of record) is kept; only what the variation drew is put back.
 */
export function pinNamed(man) {
  const mean = man?.[UNIT_MEAN];
  if (!mean || !(man.leads || man.name !== mean.name)) return man;
  const { aptitude, ...his } = man;
  const heightCm = man.heightCm === mean.varied.heightCm ? mean.heightCm : man.heightCm;
  const kept = aptitude === mean.varied.aptitude ? {} : { aptitude };
  if (man.calories !== mean.varied.calories) return { ...his, heightCm, ...kept };
  return { ...atWeight({ ...his, heightCm }, mean.weightKg), ...kept };
}

/** A battle's sides with its named men pinned (pinNamed). */
export function pinNamedSides(sides) {
  return Object.fromEntries(Object.entries(sides).map(([corner, men]) => [corner, Array.isArray(men) ? men.map(pinNamed) : men]));
}

/**
 * A unit's man made his own (unitVariation) from a finished man (a roster card's unit in a custom battle: every man the
 * card's otherwise): his height and weight scaled, his skill's share (`aptitude`, body.js) his own.
 */
export function variedMan(inputs, random) {
  const vary = unitVariation(random);
  const kg = weightOf(inputs) * vary.weight;
  return { ...atWeight({ ...inputs, heightCm: Math.round(inputs.heightCm * vary.height) }, kg), aptitude: vary.skill };
}

/**
 * Someone like this fighter: same style, outfit and headgear; a slightly
 * different body and face, sometimes the other sex; fresh outfit colours.
 */
export function varyCharacter(inputs, random = Math.random, { sex: wanted = null } = {}) {
  const base = normaliseInputs(structuredClone(inputs));
  // `sex`: a body built as this sex from the start (an army's men), so its
  // height, weight, hair and beard follow from it rather than being overridden after.
  const sex = wanted ?? (random() < CAST.otherSex ? (base.sex === 'female' ? 'male' : 'female') : base.sex);
  const sexShift = sex === base.sex ? 0 : sex === 'female' ? -CAST.sexHeight : CAST.sexHeight;
  const looks = CAST.looks;
  const vary = unitVariation(random);
  const varied = {
    ...base,
    sex,
    name: pickOne(CAST.names[sex], random),
    // (No shorter than 1.5 m, unless he was to start with: the G1's 1.32 m.)
    heightCm: Math.round(Math.min(205, Math.max(Math.min(150, base.heightCm), (base.heightCm + sexShift) * vary.height))),
    age: Math.round(Math.min(55, Math.max(18, base.age + jitter(random) * CAST.age))),
    exercise: Math.min(1, Math.max(0.05, base.exercise + jitter(random) * CAST.exercise)),
    look: {
      ...base.look,
      skinTone: pickOne(looks.skinTone, random),
      hairColor: pickOne(looks.hairColor, random),
      eyeColor: pickOne(looks.eyeColor, random),
      hairStyle: pickOne(looks.hair[sex], random),
      facialHair: sex === 'female' ? 'none' : pickOne(looks.facialHair, random),
      // His hair is drawn as his people wore it in his period (haircustoms.js), dealt by his own seed when he is drawn; the
      // style picked above stays for the old draw (a draw taken out would change every man cast after him).
      hairDealt: true,
    },
  };
  const build = sex === base.sex ? 1 : sex === 'female' ? CAST.sexBuild : 1 / CAST.sexBuild;
  // His weight his own share of what a man of his model's build weighs at the model's height (or hers, the other sex).
  const meanKg = bmiOf(base) * build * ((base.heightCm + sexShift) / 100) ** 2;
  Object.assign(varied, { calories: atWeight(varied, meanKg * vary.weight).calories, aptitude: vary.skill });
  // A skill of his own stays his; otherwise it is his kit's (normaliseInputs), whatever kit he is put in.
  if (inputs.skill === undefined) delete varied.skill;
  // Someone like a hero is not the hero.
  delete varied.hero;
  const kind = varied.outfit?.kind;
  if (kind) varied.outfit = { ...varied.outfit, colors: randomColors(kind, random) };
  const dressed = normaliseInputs(OUTFITS[kind]?.family || OUTFITS[kind]?.picked ? redress(varied, random) : varied);
  if (inputs.skill === undefined) delete dressed.skill;
  return dressed;
}

/**
 * A drilled soldier of a regular army: the preset's man, varied in build
 * only (height, weight, age, fitness), his kit and looks those of his unit.
 * One look to a unit keeps a big army to a few crowd templates (bodies are
 * shared by look and rounded build), so it draws cheaply.
 */
export function drilledSoldier(preset, random = Math.random, { name = null } = {}) {
  const base = normaliseInputs(structuredClone(preset));
  const vary = unitVariation(random);
  const soldier = {
    ...base,
    // (His hair dealt from his unit's custom, haircustoms.js: the men of a unit differ as men did.)
    look: { ...base.look, hairDealt: true },
    name: name ?? pickOne(CAST.names[base.sex], random),
    heightCm: Math.round(Math.min(200, Math.max(150, base.heightCm * vary.height))),
    age: Math.round(Math.min(45, Math.max(18, base.age + jitter(random) * CAST.age))),
    exercise: Math.min(1, Math.max(0.05, base.exercise + jitter(random) * CAST.exercise)),
    aptitude: vary.skill,
  };
  const unitKg = bmiOf(base) * (base.heightCm / 100) ** 2;
  return withMean(atWeight(soldier, unitKg * vary.weight), { heightCm: Math.round(Math.min(200, Math.max(150, base.heightCm))), weightKg: unitKg });
}

/** His BMI as his inputs settle him (physiology.js settleComposition: the same body buildBody makes, cached). */
function bmiOf(inputs) {
  return settleComposition(inputs, (FRAMES[inputs.frame] ?? FRAMES.medium).lean).bmi;
}

/** Fed to a build: the calories that settle him at this BMI for his height. */
function atBuild(inputs, bmi) {
  const metres = inputs.heightCm / 100;
  return atWeight(inputs, bmi * metres * metres);
}

/**
 * The same fighter in another of his armour's designs, among those picked
 * for the game; with `anyKind`, in any armour of the same family (a knight
 * in plate, mail or brigandine). Headgear follows the armour.
 */
export function redress(inputs, random = Math.random, { anyKind = false } = {}) {
  const current = inputs.outfit?.kind;
  const family = OUTFITS[current]?.family;
  if (!family && !OUTFITS[current]?.picked) return inputs;
  // A character's own design (Kojima's oni armour) is his, as is one chosen in the builders (`chosen`: a Nanban kabuto): not swapped.
  const worn = OUTFITS[current]?.designs[inputs.outfit?.design];
  if (worn?.special || worn?.chosen) return inputs;
  const kind = anyKind && family ? pickOne(familyKinds(family), random) : current;
  const accessories = (inputs.accessories ?? []).filter((item) => headgearOptions(kind).includes(item));
  return { ...inputs, outfit: { ...inputs.outfit, kind, design: randomDesign(kind, random, inputs.sex ?? null) }, accessories: kind === current ? inputs.accessories : (accessories.length ? accessories : defaultHeadgear(kind)) };
}

// The characters dealt at random: all but those kept for their own places (`undealt`: the starved rebel).
const DEALT = Object.values(PRESETS).filter((preset) => !preset.undealt);

/** Anyone at all: one of the characters, made a little different. */
export function randomCharacter(random = Math.random) {
  // (No skill of his own beyond his kit's: he is where a player's own fighter starts, and what the player sets is his.)
  const { aptitude, ...character } = varyCharacter(pickOne(DEALT, random), random);
  return character;
}

/** A fighter's own weight (kg), without his kit. */
export function weightOf(inputs) {
  const body = buildBody(normaliseInputs(structuredClone(inputs)));
  return body.bodyMassKg ?? body.massKg;
}

/** Fed to a weight: the calories that settle him there. */
function atWeight(inputs, kg) {
  const fed = normaliseInputs(structuredClone(inputs));
  fed.calories = Math.round(caloriesForWeight(fed, kg, (FRAMES[fed.frame] ?? FRAMES.medium).lean));
  return normaliseInputs(fed);
}
// The prize fight's men: anyone unarmed, gloved, fighting mixed (not one with no weight class among them: `noPrize`, the G1).
const BOXERS = Object.values(PRESETS).filter((preset) => !STYLES[preset.style]?.weapon && !STYLES[preset.style]?.passive && !preset.simple && !preset.noPrize);
// The arena's: gladiators, knights, samurai and their kin.
export const GLADIATORS = ['thraex', 'hoplomachus', 'murmillo', 'retiarius', 'scissor', 'secutor', 'maximus', 'commodus', 'knight', 'warhammer', 'samurai', 'naginata', 'yari'];

/**
 * A boxer for a prize fight: in trunks and gloves, fighting mixed, and —
 * given a weight — in the same class (within `spread` kg).
 */
export function randomBoxer(random = Math.random, { weightKg = null, spread = 2.5 } = {}) {
  const base = varyCharacter(pickOne(BOXERS, random), random);
  const boxer = normaliseInputs({ ...base, style: 'mix', outfit: { kind: 'boxing', design: 0 }, accessories: [], gloves: undefined });
  return weightKg ? atWeight(boxer, weightKg + jitter(random) * spread) : boxer;
}

/** A fighter for the arena: a gladiator, a knight, a samurai, a spearman — any weight. */
export function randomGladiator(random = Math.random, key = pickOne(GLADIATORS, random)) {
  // Any armour of his kind's family, in one of its picked designs; a gladiator keeps his own kind's (it goes with his arms).
  const gladiator = OUTFITS[PRESETS[key].outfit?.kind]?.family === 'gladiator';
  return normaliseInputs(redress(varyCharacter(PRESETS[key], random), random, { anyKind: !gladiator }));
}

/**
 * A rebel peasant: a commoner with a pitchfork, anyone from a boy to a greybeard,
 * thin or stout. Drawn simply (`simple`): no skeleton or muscle beneath, the
 * same body and physics as anyone.
 */
export function rebel(random = Math.random) {
  const base = varyCharacter(PRESETS.spear, random);
  // Thin or stout as the poor of 1381 were: BMI 18.5 (a lean labourer) to 25 (a well-fed miller), never fat on a peasant's fare.
  const bmi = 18.5 + random() * 6.5;
  return atBuild({
    ...base,
    name: `${base.name} the ${pickOne(['Miller', 'Smith', 'Thatcher', 'Carter', 'Cooper', 'Tanner', 'Fletcher', 'Reeve'], random)}`,
    age: Math.round(16 + random() * 40),
    heightCm: Math.round(base.heightCm + jitter(random) * 6),
    exercise: 0.25 + random() * 0.4,
    accessories: random() < 0.6 ? ['headWrap'] : [],
    simple: true,
  }, bmi);
}

// The starved rebels: a peasant's name and byname; their builds (BMI, and how hard they still work: `exercise`), the share of
// them with rag-wrapped feet (design 1) or a head wrap, and which sleeve is gone ('both' and 'none' the rarer).
const STARVED = {
  first: ['Wat', 'Hob', 'Jack', 'Tom', 'Will', 'Hal', 'Ned', 'Dick', 'Piers', 'Roger', 'Simkin', 'Gib', 'Jankin', 'Hodge', 'Col', 'Adam'],
  by: ['Thatcher', 'Reaper', 'Ploughman', 'Shepherd', 'Hayward', 'Gleaner', 'Carter', 'Thresher', 'Ditcher', 'Lean', 'Crust', 'Hollow'],
  bmi: [14, 15.5],
  exercise: [0.1, 0.3],
  height: [160, 175],
  age: [18, 60],
  skill: [0.05, 0.2],
  wrappedFeet: 0.4,
  headWrap: 0.25,
  sleeve: ['l', 'r', 'l', 'r', 'both', 'none'],
  tear: [0.6, 1],
  skinTone: ['light', 'light', 'lightTan', 'medium'],
  hairColor: ['#120d0a', '#2a1a10', '#4a3a2a', '#6b4a2a', '#8a6a3a'],
  greyHair: ['#8d8d8d', '#a8a49c'],
  hair: ['midLong', 'midLong', 'long', 'cleanShort'],
  facialHair: ['beard', 'beard', 'stubble', 'longBeard', 'mustache'],
};

/**
 * A starving rebel (built on the Starved Rebel, PRESETS.starved): anyone from a lad of eighteen to a greybeard of sixty,
 * 160–175 cm, starved to a BMI of 14–15.5 (fed the calories that settle there), with next to no drill; in his own rags: the
 * shirt's faded colour, how much of it is torn away and which sleeve is gone, bare or rag-wrapped feet; long unkempt hair
 * (grey with the years, or gone), a beard or a few days' growth.
 */
export function starvedRebel(random = Math.random) {
  const base = normaliseInputs(structuredClone(PRESETS.starved));
  const span = ([low, high]) => low + random() * (high - low);
  const age = Math.round(span(STARVED.age));
  const heightCm = Math.round(span(STARVED.height));
  const bmi = span(STARVED.bmi);
  const grey = random() < (age - 40) / 25;
  const man = normaliseInputs({
    ...base,
    name: `${pickOne(STARVED.first, random)} ${pickOne(STARVED.by, random)}`,
    age, heightCm,
    exercise: Math.round(span(STARVED.exercise) * 100) / 100,
    skill: Math.round(span(STARVED.skill) * 100) / 100,
    outfit: {
      kind: 'rags', design: random() < STARVED.wrappedFeet ? 1 : 0, colors: randomColors('rags', random),
      tear: { seed: Math.floor(random() * 1000), amount: Math.round(span(STARVED.tear) * 100) / 100, sleeve: pickOne(STARVED.sleeve, random) },
    },
    accessories: random() < STARVED.headWrap ? ['headWrap'] : [],
    look: {
      ...base.look,
      skinTone: pickOne(STARVED.skinTone, random),
      hairColor: pickOne(grey ? STARVED.greyHair : STARVED.hairColor, random),
      hairStyle: age > 40 && random() < 0.25 ? 'bald' : pickOne(STARVED.hair, random),
      facialHair: pickOne(STARVED.facialHair, random),
      eyeColor: pickOne(CAST.looks.eyeColor, random),
    },
  });
  man.calories = Math.round(caloriesForWeight(man, bmi * (heightCm / 100) ** 2, (FRAMES[man.frame] ?? FRAMES.medium).lean));
  return man;
}

/** A SWAT officer: armed with a pistol or a baton, in the full kit. */
export function swatOfficer(random = Math.random, style = 'handgun') {
  const base = varyCharacter(style === 'handgun' ? PRESETS.handgun : PRESETS.baton, random);
  return normaliseInputs({ ...base, name: `${pickOne(['Officer', 'Sgt.', 'Cpl.'], random)} ${pickOne(['Reyes', 'Cole', 'Novak', 'Burke', 'Ortiz', 'Hale', 'Kowalski', 'Price', 'Walsh', 'Okafor'], random)}`, style, outfit: { kind: 'swat', design: 0 } });
}

/**
 * A modern infantry rifleman: the M4 (the AR-15 family), the combat uniform, helmet and plate carrier in one of its
 * camouflages, and the one frag grenade his kit carries (outfits.js infantry `throwable`).
 */
export function infantrySoldier(random = Math.random) {
  const base = varyCharacter(PRESETS.infantry, random);
  const name = `${pickOne(['Pvt.', 'PFC', 'Spc.', 'Cpl.', 'Sgt.'], random)} ${pickOne(['Herrera', 'Miller', 'Johnson', 'Nguyen', 'Davis', 'Garcia', 'Wright', 'Kim', 'Thompson', 'Jackson', 'Lopez', 'Carter'], random)}`;
  return normaliseInputs({ ...base, name, style: 'rifle', outfit: { kind: 'infantry', design: randomDesign('infantry', random) } });
}

/** A yakuza soldier: bare-backed and tattooed, with a knife, a katana or a pistol. */
export function yakuza(random = Math.random, style = 'knife') {
  const base = varyCharacter(PRESETS.knife, random, { sex: 'male' });
  const name = `${pickOne(['Kenji', 'Takeshi', 'Daisuke', 'Ryota', 'Shin', 'Hiroshi', 'Kazuo', 'Tetsu', 'Goro', 'Masa'], random)} ${pickOne(['Mori', 'Kuroda', 'Ishida', 'Sato', 'Ono', 'Fujita', 'Endo', 'Kanda'], random)}`;
  return normaliseInputs({ ...base, sex: 'male', name, style, outfit: { kind: 'yakuza', design: 0 }, accessories: random() < 0.4 ? ['hat'] : [], look: { ...base.look, skinTone: pickOne(['lightTan', 'medium', 'light'], random), hairColor: '#120d0a' } });
}

/** Knights for a sortie: long swords and war hammers, plumed. */
export function knight(random = Math.random, index = 0) {
  return varyCharacter(index % 3 === 2 ? PRESETS.warhammer : PRESETS.knight, random);
}

/**
 * A warrior of one side at Sekigahara: a samurai in ō-yoroi or tōsei gusoku,
 * or an ashigaru (by default, one with a spear or a bow), with any of the
 * side's weapons, lacquered in its colours with its banner on his back.
 */
export function sengokuWarrior(random = Math.random, side, style, rank = style === 'spear' || style === 'bow' || style === 'archerYumi' ? 'ashigaru' : 'samurai') {
  const ashigaru = rank === 'ashigaru';
  // A Japanese spear is a yari.
  if (style === 'spear') style = 'yari';
  const base = varyCharacter(ashigaru ? PRESETS.spear : PRESETS.samurai, random, { sex: 'male' });
  const kind = ashigaru ? 'ashigaru' : pickOne(['samurai', 'samuraiTosei'], random);
  const name = `${pickOne(['Ii', 'Honda', 'Shimazu', 'Kobayakawa', 'Ōtani', 'Ukita', 'Kuroda', 'Hosokawa', 'Katō', 'Fukushima', 'Konishi', 'Sanada'], random)} ${pickOne(['Naomasa', 'Tadakatsu', 'Yoshihiro', 'Hideaki', 'Yoshitsugu', 'Hideie', 'Nagamasa', 'Tadaoki', 'Kiyomasa', 'Masanori', 'Yukimura', 'Takatora'], random)}`;
  return builtLike({
    ...base, sex: 'male', name, style,
    outfit: { kind, design: randomDesign(kind, random), tint: side.tint, banner: side.banner },
    accessories: kind === 'ashigaru' ? [] : ['crest'],
  }, PERIOD_BUILD.japanese[ashigaru ? 'ashigaru' : 'samurai'], random);
}

/**
 * A Ming soldier: a garrison man in his padded coat and red wrap, a
 * brigandine man in his iron hat, or an elite in the long coat with the
 * chest mirror; built like the side's other men, in one of his armour's designs.
 */
export function mingSoldier(random = Math.random, style = 'spear', rank = 'garrison', { people = 'ming', design = null } = {}) {
  const base = varyCharacter(rank === 'elite' || rank === 'ironMan' ? PRESETS.guandao : rank === 'brigandine' || rank === 'eliteInfantry' ? PRESETS.swordShield : PRESETS.mingSpear, random, { sex: 'male' });
  const kind = { garrison: 'mingGarrison', brigandine: 'mingBrigandine', eliteInfantry: 'mingEliteInfantry', elite: 'mingElite', ironMan: 'ironMan' }[rank];
  const name = `${pickOne(['Wang', 'Li', 'Zhang', 'Liu', 'Chen', 'Yang', 'Zhao', 'Huang', 'Zhou', 'Wu', 'Qi', 'Luo'], random)} ${pickOne(['Da', 'Er', 'San', 'Si', 'Wu', 'Liu', 'Hu', 'Bao', 'Shun', 'Gui', 'Fu', 'Ming'], random)}`;
  const soldier = { ...base, sex: 'male', name, style, outfit: { kind, design: design ?? randomDesign(kind, random) }, accessories: [] };
  return builtLike(soldier, PERIOD_BUILD[people][rank], random);
}

/**
 * A man of the Later Jin's Eight Banners (Sarhu, 1619): a banner man in his banner's studded coat (`banner`: one of
 * the eight colours, or `design`), or a Bayara of the guard in the heavy coat; built as the Jurchen were.
 */
export function bannerman(random = Math.random, style = 'spear', rank = 'banner', { design = null, mounted = false } = {}) {
  const kind = rank === 'bayara' ? 'bayara' : 'bannerArmour';
  const base = varyCharacter(rank === 'bayara' ? PRESETS.bayara : PRESETS.bannerBow, random, { sex: 'male' });
  const name = pickOne(['Akdun', 'Baturu', 'Mergen', 'Hūsun', 'Erdemu', 'Fulu', 'Sure', 'Kicebe', 'Ilan', 'Duin', 'Tulai', 'Gaha'], random);
  // A banner man who closes (spear, sabre, guandao) stands in the front ranks, the 'death troops' (死兵) in two coats: a mail
  // shirt under his banner coat (outfits.js UNDER_ARMOUR); the archers behind them in the one (the Bayara's mail is his kit's).
  const front = rank === 'banner' && !STYLES[style]?.ranged;
  const soldier = { ...base, sex: 'male', name, style, outfit: { kind, design: design ?? randomDesign(kind, random), ...(front ? { under: 'mail' } : {}) }, accessories: [], ...(mounted ? { mounted: true } : {}) };
  return builtLike(soldier, PERIOD_BUILD.jurchen[rank], random);
}

/**
 * A Spanish conquistador of the 1510s–20s (or, `dutch`, a VOC soldier of
 * the 1660s in the same kit): a hidalgo in breastplate with the espada, a
 * rodelero with sword and buckler in quilted cotton, an arquebusier; the
 * Dutch a musketeer in a buff coat or a pikeman in breastplate and pot.
 */
export function europeanSoldier(random = Math.random, type = 'rodelero') {
  const kit = {
    hidalgo: ['conquistadorPlate', 'espada', [0, 1, 2, 4], 'spanish'],
    rodelero: ['conquistadorQuilted', 'espadaRodela', [0, 1, 2, 4], 'spanish'],
    arquebusier: ['conquistadorQuilted', 'matchlock', [0, 1, 2, 4], 'spanish'],
    // (The VOC pikeman's pike, ~5 m: the Dutch drill books', de Gheyn's Wapenhandelinghe, 1607; not the war spear.)
    pikeman: ['conquistadorPlate', 'pike', [3], 'dutch'],
    halberdier: ['conquistadorPlate', 'halberd', [3], 'dutch'],
    musketeer: ['conquistadorQuilted', 'matchlock', [3], 'dutch'],
    officer: ['conquistadorPlate', 'espada', [3], 'dutch'],
  }[type];
  const [kind, style, designs, people] = kit;
  const names = people === 'dutch'
    ? [['Jan', 'Pieter', 'Hendrik', 'Willem', 'Cornelis', 'Thomas', 'Jacob', 'Dirk'], ['Pedel', 'Coyett', 'de Vries', 'Jansen', 'van Dam', 'Bakker', 'Visser', 'de Graaf']]
    : [['Pedro', 'Gonzalo', 'Juan', 'Diego', 'Alonso', 'Andrés', 'Francisco', 'Hernán', 'Rodrigo', 'Martín'], ['de Alvarado', 'de Sandoval', 'de Olid', 'Díaz', 'de Ordaz', 'de Ávila', 'de Tapia', 'Velázquez', 'de Lugo', 'Núñez']];
  const base = varyCharacter(PRESETS.contender, random, { sex: 'male' });
  const soldier = { ...base, sex: 'male', name: `${pickOne(names[0], random)} ${pickOne(names[1], random)}`, style, outfit: { kind, design: pickOne(designs, random) }, accessories: [], look: { ...base.look, skinTone: pickOne(['light', 'lightTan'], random), facialHair: pickOne(['beard', 'mustache', 'stubble'], random) } };
  return builtLike(soldier, PERIOD_BUILD[people][type === 'hidalgo' || type === 'officer' ? 'officer' : 'soldier'], random);
}

/** A Mexica warrior (macuahuitl, tepoztopilli, bow), or one of the jaguar and eagle orders (`elite`). */
export function mexicaWarrior(random = Math.random, style = 'macuahuitl', rank = 'warrior', { people = null, band = null } = {}) {
  const kind = rank === 'elite' ? 'mexicaElite' : 'mexicaWarrior';
  const base = varyCharacter(PRESETS.contender, random, { sex: 'male' });
  // `people`: a city of his own (Tlaxcala, the Spaniards' ally), shown by his band's colour (`band`, a design).
  const city = people ? `of ${people}` : pickOne(['of Tlatelolco', 'of Tenochtitlan', 'of Texcoco', 'of Tlacopan', 'of Coyoacan'], random);
  const name = `${pickOne(['Cuauhtli', 'Ocelotl', 'Mazatl', 'Tochtli', 'Yaotl', 'Tecuani', 'Huitzil', 'Matlal', 'Coaxoch', 'Tenoch'], random)} ${city}`;
  const soldier = { ...base, sex: 'male', name, style, outfit: { kind, design: band ?? randomDesign(kind, random) }, accessories: [], look: { ...base.look, skinTone: pickOne(['tan', 'medium'], random), hairStyle: 'midLong', hairColor: '#120d0a', facialHair: 'none' } };
  return builtLike(soldier, PERIOD_BUILD.mexica[rank], random);
}

/**
 * A masterless samurai (katana, naginata) in kimono and hakama, no armour; light on
 * his feet, he comes on at a run (`charging`). A swordsman among them fights
 * with both his swords (`RONIN_TWO_SWORDS` of them: nitō), as Musashi taught.
 */
export function roninWarrior(random = Math.random, style = 'ronin') {
  const base = varyCharacter(PRESETS.samurai, random, { sex: 'male' });
  const name = `${pickOne(['Miyamoto', 'Sasaki', 'Ito', 'Okada', 'Mori', 'Kato', 'Abe', 'Ueda'], random)} ${pickOne(['Jubei', 'Kojiro', 'Gonbei', 'Sakon', 'Hanzo', 'Tadashi', 'Isamu', 'Genji'], random)}`;
  const soldier = { ...base, sex: 'male', name, style, outfit: { kind: 'ronin', design: randomDesign('ronin', random) }, accessories: ['kasa'], charging: RONIN_CHARGING };
  const built = builtLike(soldier, PERIOD_BUILD.japanese.ronin, random);
  return style === 'ronin' && random() < RONIN_TWO_SWORDS ? { ...built, style: 'nito' } : built;
}

/**
 * A sōhei: an armed monk of the great temples (Enryaku-ji, Kōfuku-ji, the Ikkō-ikki's Honganji), in his kesa and the
 * hood over a dō, with the naginata; built as a fed, hard-worked man of the period (PERIOD_BUILD.japanese.sohei), drilled
 * past an ashigaru but short of a samurai's lifetime (Benkei, PRESETS.sohei, is the legend; these are his brothers).
 */
export function soheiMonk(random = Math.random) {
  const base = varyCharacter(PRESETS.sohei, random, { sex: 'male' });
  const name = `${pickOne(['Jōmyō', 'Raigō', 'Kakuban', 'Ichirai', 'Shinsai', 'Ryōen', 'Gyōnen', 'Kenshin', 'Dōkyō', 'Shūen'], random)} ${pickOne(['Hōshi', 'Ajari', 'Bō', 'Hōin', 'Risshi'], random)}`;
  const monk = { ...base, sex: 'male', name, style: 'naginata', outfit: { kind: 'sohei', design: randomDesign('sohei', random) }, accessories: [], look: { ...base.look, hairStyle: 'bald', facialHair: 'none' } };
  return builtLike(monk, PERIOD_BUILD.japanese.sohei, random);
}

// ---- The Edo period and the Meiji (scenarios.js ronin47, shiroyama) ----

const EDO_NAMES = {
  ako: [['Ōishi', 'Horibe', 'Yoshida', 'Hara', 'Onodera', 'Kataoka', 'Isogai', 'Tominomori', 'Hazama', 'Fuwa', 'Takebayashi', 'Ōtaka', 'Kanzaki', 'Okano', 'Muramatsu', 'Sugino'], ['Yasubei', 'Chūzaemon', 'Sōemon', 'Jūnai', 'Gengoemon', 'Jūrōzaemon', 'Sukeemon', 'Jūjirō', 'Kazuemon', 'Tadashichi', 'Gengo', 'Yogorō', 'Kin\'emon', 'Kihei', 'Jūheiji', 'Chikara']],
  retainer: [['Kobayashi', 'Shimizu', 'Torii', 'Suga', 'Saitō', 'Shindō', 'Yamayoshi', 'Ōsuga', 'Kasahara', 'Makino', 'Niimi', 'Sakai'], ['Heihachirō', 'Ikkaku', 'Risuke', 'Heihachi', 'Kunai', 'Genjirō', 'Shinpachi', 'Jirōzaemon', 'Chōsaku', 'Yaichi', 'Sōzaemon', 'Denkichi']],
  satsuma: [['Kirino', 'Beppu', 'Murata', 'Henmi', 'Ikegami', 'Shinohara', 'Nakashima', 'Ijichi', 'Kawaguchi', 'Nomura', 'Tokunaga', 'Saigō'], ['Toshiaki', 'Shinsuke', 'Shinpachi', 'Jūrōta', 'Shirō', 'Kunimoto', 'Takeo', 'Masaharu', 'Kichinosuke', 'Hachirō', 'Tamotsu', 'Kōtarō']],
  conscript: [['Tanaka', 'Suzuki', 'Satō', 'Takahashi', 'Watanabe', 'Itō', 'Yamamoto', 'Nakamura', 'Kobayashi', 'Katō', 'Yoshida', 'Matsumoto'], ['Tarō', 'Jirō', 'Saburō', 'Heikichi', 'Kichitarō', 'Genzō', 'Tokuji', 'Matsuzō', 'Ushinosuke', 'Kamekichi', 'Torakichi', 'Sōkichi']],
};

// The raid's black coat over the kikkō (outfits.js ronin's design 3; OUTFIT_SETS.ronin `raid`).
const AKO_RAID_DESIGN = 3;
// A man of Kira's household woken in the night by the raid: frightened, unready (his own `courage`, gearTraits).
const RETAINER_ROUSED = 0.15;

/**
 * A samurai of the Edo period or the last of them (PERIOD_BUILD.japanese, by `rank`), in the rōnin's kosode and hakama (the
 * `ronin` kit: cloth, no armour), bareheaded: one of the Akō rōnin of 1703 (`ako`: the mail shirt they wore under their
 * clothes for the raid: the kikkō manchira, outfits.js UNDER_ARMOUR.kikko), one of Kira's household roused from sleep (`retainer`: no armour), or
 * one of Saigō's Satsuma men of 1877 (`satsuma`: the sword, their rifles' cartridges spent). The rōnin's run (`charging`)
 * is the attackers' (ako, satsuma); a man woken in his own house stands where he is.
 */
export function edoSamurai(random = Math.random, style = 'katana', rank = 'ako') {
  const base = varyCharacter(PRESETS.samurai, random, { sex: 'male' });
  const names = EDO_NAMES[rank];
  const name = `${pickOne(names[0], random)} ${pickOne(names[1], random)}`;
  // (Drawn whatever the rank, so each rank's men are made from the same draws.)
  const design = randomDesign('ronin', random);
  // The Akō rōnin in the raid's black coat over the kikkō (OUTFIT_SETS.ronin `raid`), resolved to die: no fear of it at all
  // (`courage` 1) and no pause before closing (`frenzy`: gearTraits), as men who had settled their affairs and meant to be
  // dead by morning. Kira's household woken by them, frightened, in the dark (`courage` 0.15, `RETAINER_ROUSED`).
  const outfit = rank === 'ako' ? { kind: 'ronin', design: AKO_RAID_DESIGN, courage: 1, frenzy: true } : { kind: 'ronin', design, ...(rank === 'retainer' ? { courage: RETAINER_ROUSED } : {}) };
  const soldier = { ...base, sex: 'male', name, style, outfit, accessories: [], ...(rank === 'retainer' ? {} : { charging: RONIN_CHARGING }) };
  return builtLike(soldier, PERIOD_BUILD.japanese[rank], random);
}

/**
 * A conscript of the Imperial Japanese Army, 1877 (the `imperialArmy` kit; PERIOD_BUILD.japanese.conscript): a farmer's or
 * a townsman's son taken by the conscription law of 1873, in the army's dark blue with the kepi; the Snider-Enfield
 * breech-loader with its bayonet (the flintlock's style, the kit's own make of the gun: weapons.js SNIDER).
 */
export function imperialSoldier(random = Math.random, style = 'flintlock') {
  const base = varyCharacter(PRESETS.lineInfantry, random, { sex: 'male' });
  const names = EDO_NAMES.conscript;
  const name = `${pickOne(names[0], random)} ${pickOne(names[1], random)}`;
  const look = { ...base.look, skinTone: pickOne(['lightTan', 'lightTan', 'tan'], random), hairColor: '#120d0a', eyeColor: 'brown', hairStyle: 'buzz', facialHair: pickOne(['none', 'none', 'mustache'], random), faceRegion: 'japanese' };
  const soldier = { ...base, sex: 'male', name, style, outfit: { kind: 'imperialArmy', design: randomDesign('imperialArmy', random) }, accessories: [], look };
  return builtLike(soldier, PERIOD_BUILD.japanese.conscript, random);
}

// What a sea raider has on, by people (shares, summing to 1): many nothing but
// a robe or a loincloth; many a piece of armour taken in earlier raids; some of
// the Japanese the whole of it (the big bands of the 1550s were well equipped
// from plunder). A Chinese pirate has no ashigaru's or samurai's harness: a
// captured piece at most (the user's call, 2026-11-09), so the same odds of
// armour as a Japanese, all of it in pieces.
const WOKOU_KIT = {
  japanese: { none: 0.45, piece: 0.36, ashigaru: 0.11, samurai: 0.08 },
  chinese: { none: 0.45, piece: 0.55, ashigaru: 0, samurai: 0 },
};

// Raiders come on at a run and throw themselves in: the charge sooner, and more eagerly (AI `charging`).
const RAIDER_CHARGING = 2;
// A rōnin closes faster still: lean, fit (PERIOD_BUILD), lightly armoured, he goes in at a run and throws himself on.
const RONIN_CHARGING = 2.5;
// The share of rōnin swordsmen who fight with two swords: Niten Ichi-ryū was
// one school among many (and the katana in one hand wants a strong arm), so a
// third, not all.
const RONIN_TWO_SWORDS = 1 / 3;

/**
 * A samurai gone raiding (the wokou level's band): a man of the class in his
 * own armour and with his own swords (sengokuWarrior), under no lord's colours
 * (`side`: no tint, no banner), who comes on at a run as the raiders do.
 */
export function wokouSamurai(random = Math.random, style = 'katana', side = { tint: null, banner: null }) {
  return { ...sengokuWarrior(random, side, style, 'samurai'), charging: RAIDER_CHARGING };
}

/**
 * A sea raider of the 1550s (wokou): Chinese (dao, spear, matchlock) or
 * Japanese (katana, naginata, bow), `people`. Most go barefoot in a robe or
 * a loincloth; some in a captured dō-maru; a few in full armour.
 */
export function wokouRaider(random = Math.random, style = 'dao', people = 'chinese') {
  const japanese = people === 'japanese';
  const base = varyCharacter(japanese ? PRESETS.samurai : PRESETS.mingDao, random, { sex: 'male' });
  const name = japanese
    ? `${pickOne(['Miyamoto', 'Sasaki', 'Ito', 'Okada', 'Mori', 'Kato', 'Abe', 'Ueda'], random)} ${pickOne(['Jubei', 'Kojiro', 'Gonbei', 'Sakon', 'Hanzo', 'Tadashi', 'Isamu', 'Genji'], random)}`
    : `${pickOne(['Xu', 'Wang', 'Lin', 'Chen', 'Huang', 'Ye', 'Mao', 'Hong'], random)} ${pickOne(['Hai', 'Zhi', 'Dong', 'Ma', 'San', 'Bao', 'Lang', 'Shan'], random)}`;
  const roll = random();
  const kit = WOKOU_KIT[people];
  const kind = roll < kit.none ? 'wokou' : roll < kit.none + kit.piece ? 'wokouArmoured' : roll < 1 - kit.samurai ? 'ashigaru' : 'samurai';
  const soldier = { ...base, sex: 'male', name, style, outfit: { kind, design: randomDesign(kind, random) }, accessories: [], charging: RAIDER_CHARGING };
  return builtLike(soldier, japanese ? PERIOD_BUILD.japanese.raider : PERIOD_BUILD.mingSouth.raider, random);
}

// Builds by people and rank (mean height, weight, training): peoples.js PEOPLES, the one table the named presets
// (body.js) are drawn from too. Each man varies about his rank's height, weight and skill (unitVariation, builtLike).
export const PERIOD_BUILD = peopleBuilds();

// ---- The Inca at Cajamarca (scenarios.js cajamarca) ----

// Quechua names, given and second: the sky, the beasts, the stone.
const INCA_NAMES = [
  ['Waman', 'Kusi', 'Titu', 'Amaru', 'Rumi', 'Wayna', 'Sinchi', 'Kuntur', 'Puma', 'Illapa', 'Atoq', 'Wari'],
  ['Yupanki', 'Kapaq', 'Rimachi', 'Paukar', 'Sullka', 'Tupaq', 'Maywa', 'Chalco', 'Quispe', 'Mayta', 'Wallpa', 'Rawa'],
];

/**
 * A man of Atahualpa's retinue: one of the commons (`commoner`: bearer,
 * sweeper, attendant, guard, in the uncu) or a lord of the Inca's lineage
 * (`noble`: the tocapu band and the gold earspools), most of them unarmed
 * (`unskilled`: he fights, if he must, with his hands), some with the champi;
 * hair cropped short, no beard to speak of. `design`: one of the kit's.
 */
export function incaMan(random = Math.random, style = 'unskilled', rank = 'commoner', { design = null } = {}) {
  const kind = rank === 'noble' ? 'incaNoble' : 'incaUncu';
  const base = varyCharacter(PRESETS.contender, random, { sex: 'male' });
  const name = `${pickOne(INCA_NAMES[0], random)} ${pickOne(INCA_NAMES[1], random)}`;
  const man = { ...base, sex: 'male', name, style, outfit: { kind, design: design ?? randomDesign(kind, random) }, accessories: [], look: { ...base.look, skinTone: pickOne(['tan', 'medium', 'tan'], random), hairStyle: 'cleanShort', hairColor: '#120d0a', facialHair: 'none' } };
  return builtLike(man, PERIOD_BUILD.inca[rank], random);
}

// Atahualpa as the Spaniards saw him in 1532 (Xerez, Pedro Pizarro): about
// thirty, well made and somewhat stout, grave; in the royal tocapu and the
// mascapaicha (the incaNoble kit's Sapa Inca design). He leads his people
// (`leads`): they keep round him, and his fall is theirs.
const ATAHUALPA = { age: 30, heightCm: 168, weightKg: 75, design: 4 };

/** Atahualpa, the Sapa Inca: unarmed among his lords. */
export function atahualpa(random = Math.random) {
  const man = incaMan(random, 'unskilled', 'noble', { design: ATAHUALPA.design });
  // (A man of record: as the record has him, not varied as his lords are.)
  const { aptitude, ...his } = man;
  return atWeight({ ...his, name: 'Atahualpa', age: ATAHUALPA.age, heightCm: ATAHUALPA.heightCm, leads: true }, ATAHUALPA.weightKg);
}

/** A knight of St John (in plate, sword or hammer) or one of the Order's sergeants (in mail, spear or gun). */
export function hospitaller(random = Math.random, style = 'longsword', rank = 'knight') {
  const knightly = rank === 'knight';
  const base = varyCharacter(knightly ? (style === 'warhammer' ? PRESETS.warhammer : PRESETS.knight) : PRESETS.contender, random, { sex: 'male' });
  const name = `${knightly ? 'Fra' : pickOne(['Sergeant', 'Brother'], random)} ${pickOne(['Jean', 'Gabriele', 'Antoine', 'Juan', 'Thomas', 'Pierre', 'Andrea', 'Nicholas', 'Diego', 'Louis'], random)} ${pickOne(['de Lorgue', 'Tadini', 'de Bidoux', 'de Barbaran', 'Docwra', 'de Grolée', 'Martinengo', 'Hussey', 'de Toledo', 'de Morel'], random)}`;
  const kind = knightly ? 'knight' : 'footman';
  const soldier = { ...base, sex: 'male', name, style, outfit: { kind, design: knightly ? randomDesign(kind, random) : style === 'matchlock' ? 1 : 0 }, accessories: knightly ? ['plume'] : [] };
  return builtLike(soldier, PERIOD_BUILD.hospitaller[rank], random);
}

/** An Ottoman soldier: an azap, a Janissary or a heavy man in mail-and-plate. */
export function ottomanSoldier(random = Math.random, style = 'yatagan', rank = 'janissary') {
  const kind = { azap: 'azap', janissary: 'janissary', heavy: 'ottomanHeavy' }[rank];
  const base = varyCharacter(rank === 'heavy' ? PRESETS.sipahi : rank === 'azap' ? PRESETS.azap : PRESETS.yatagan, random, { sex: 'male' });
  const name = `${pickOne(['Mehmed', 'Ahmed', 'Mustafa', 'Hasan', 'Hüseyin', 'Ali', 'Yusuf', 'İbrahim', 'Süleyman', 'Osman', 'Davud', 'İskender'], random)} ${rank === 'janissary' ? pickOne(['Ağa', 'Çavuş', 'Bölükbaşı', ''], random) : ''}`.trim();
  return builtLike({ ...base, sex: 'male', name, style, outfit: { kind, design: randomDesign(kind, random) }, accessories: [] }, PERIOD_BUILD.ottoman[rank], random);
}

/**
 * A steppe warrior of the 1200s-1400s: an archer in his deel, a man in leather lamellar (a heavier man in the same); on his
 * steppe horse (`mounted`: every one of them rode to war), as the Mongols at Mohi and Ain Jalut and Esen's Oirats at Tumu.
 */
export function steppeWarrior(random = Math.random, style = 'steppeBow', rank = 'light', { mounted = false } = {}) {
  const kind = { light: 'steppeLight', medium: 'steppeMedium', heavy: 'steppeMedium' }[rank];
  const base = varyCharacter(rank === 'heavy' ? PRESETS.maceShield : rank === 'medium' ? PRESETS.saberShield : PRESETS.steppeBow, random, { sex: 'male' });
  const name = pickOne(['Batu', 'Bayar', 'Ganbold', 'Temür', 'Toghon', 'Bolad', 'Arslan', 'Esen', 'Sübe', 'Khasar', 'Jochi', 'Mönke'], random);
  const man = builtLike({ ...base, sex: 'male', name, style, outfit: { kind, design: randomDesign(kind, random) }, accessories: [] }, PERIOD_BUILD.steppe[rank], random);
  return mounted ? Object.assign(man, { mounted: true }) : man;
}

/**
 * A Mamluk of Qutuz's army at Ain Jalut, 1260 (peoples.js mamluk): a Kipchak bought as a boy and trained to the bow and
 * the lance from the saddle, in mail with plates over it and the pointed helmet (the Ottoman sipahi's kit, ottomanHeavy,
 * its mail-and-plate designs: the nearest the game has to the Mamluk's jawshan and kazaghand), the kılıç at his belt;
 * a trooper of the royal Mamluks (`trooper`) or an emir (`emir`). On his horse (`mounted`), as they fought.
 */
export function mamluk(random = Math.random, style = 'steppeBow', rank = 'trooper', { mounted = false } = {}) {
  const kind = 'ottomanHeavy';
  const base = varyCharacter(PRESETS.sipahi, random, { sex: 'male' });
  const name = `${pickOne(['Aybak', 'Aqtay', 'Qalawun', 'Sunqur', 'Baktut', 'Balaban', 'Aydamur', 'Sanjar', 'Kitbugha', 'Lajin', 'Baydara', 'Qutlugh'], random)} ${pickOne(['al-Salihi', 'al-Muizzi', 'al-Bunduqdari', 'al-Rumi', 'al-Ashqar', 'al-Halabi'], random)}`;
  const look = { ...base.look, skinTone: pickOne(['lightTan', 'lightTan', 'light', 'medium'], random), hairColor: pickOne(['#120d0a', '#2a1a10', '#4a3020'], random), facialHair: pickOne(['beard', 'mustache', 'beard'], random) };
  const man = builtLike({ ...base, sex: 'male', name, style, outfit: { kind, design: Math.floor(random() * 3) }, accessories: [], look }, PERIOD_BUILD.mamluk[rank], random);
  return mounted ? Object.assign(man, { mounted: true }) : man;
}

// The Templar kit's secular knight (outfits.js templar): a plain red surcoat, no cross.
const HUNGARIAN_KNIGHT_DESIGN = 3;
const HUNGARIAN_NAMES = [['András', 'Miklós', 'Tamás', 'Péter', 'Pál', 'Lőrinc', 'Benedek', 'Demeter', 'Dénes', 'Mihály', 'István', 'János'], ['Csák', 'Aba', 'Gutkeled', 'Kán', 'Rátót', 'Hont-Pázmány', 'Héder', 'Pok', 'Tomaj', 'Ákos', 'Bár-Kalán', 'Győr']];

/**
 * A man of Béla IV's army at Mohi, 1241 (peoples.js hungarian): a noble of the kingdom's clans in the harness of his day
 * (`knight`: the hauberk, surcoat and great helm of the Templar's kit, its secular design, on his unbarded horse when
 * `mounted`; the knight's full plate is two centuries later) or a man of the foot in whatever armour he had (`foot`: the
 * footman's kit) with the spear, the bow or the crossbow.
 */
export function hungarian(random = Math.random, style = 'spear', rank = 'foot', { mounted = false } = {}) {
  const knightly = rank === 'knight';
  const base = varyCharacter(knightly ? PRESETS.knight : PRESETS.contender, random, { sex: 'male' });
  const kind = knightly ? 'templar' : 'footman';
  const name = `${pickOne(HUNGARIAN_NAMES[0], random)} ${pickOne(knightly ? HUNGARIAN_NAMES[1] : ['Kovács', 'Szabó', 'Varga', 'Molnár', 'Takács', 'Halász', 'Juhász', 'Fazekas'], random)}`;
  const look = { ...base.look, skinTone: pickOne(['light', 'light', 'lightTan'], random), hairColor: pickOne(['#2a1a10', '#6b4a2a', '#120d0a', '#8a6a3a'], random), facialHair: pickOne(['beard', 'mustache', 'beard', 'stubble'], random) };
  const man = builtLike({ ...base, sex: 'male', name, style, outfit: { kind, design: knightly ? HUNGARIAN_KNIGHT_DESIGN : randomDesign(kind, random) }, accessories: [], look }, PERIOD_BUILD.hungarian[rank], random);
  return mounted ? Object.assign(man, { mounted: true }) : man;
}

/** This man at a period's build: its height and training, give or take, fed to its weight. */
function builtLike(inputs, kind, random) {
  // A build that gives a `mix` is of several kinds of man: one is drawn first (a build without one draws nothing, so every other army is cast as before).
  const build = kind.mix ? { ...kind, ...pickByShare(kind.mix, random) } : kind;
  const vary = unitVariation(random, build.spread ?? 1);
  const heightCm = Math.round(build.heightCm * vary.height);
  const weightKg = build.weightKg * vary.weight;
  const exercise = Math.min(1, Math.max(0.2, build.exercise + jitter(random) * 0.08));
  // (Drawn only for a build that gives ages, after the rest, so every other army is cast as before.)
  const age = build.ages ? ageFrom(build.ages, random) : inputs.age;
  // A build that gives a `skill` trains its men past their kit's (Qi Jiguang's): drawn from nothing, so the rest are cast as before.
  const skill = build.skill ?? inputs.skill;
  return withMean(atWeight({ ...inputs, heightCm, exercise, age, aptitude: vary.skill, ...(skill === undefined ? {} : { skill }) }, weightKg), { heightCm: build.heightCm, weightKg: build.weightKg });
}

/** One of [share, value] pairs, by its share. */
function pickByShare(pairs, random) {
  let roll = random() * pairs.reduce((sum, [share]) => sum + share, 0);
  for (const [share, value] of pairs) {
    if (roll < share) return value;
    roll -= share;
  }
  return pairs[pairs.length - 1][1];
}

/** An age (whole years) from `ages`, [share, from, to] bands. */
function ageFrom(ages, random) {
  let roll = random() * ages.reduce((sum, [share]) => sum + share, 0);
  for (const [share, from, to] of ages) {
    if (roll < share) return Math.round(from + random() * (to - from));
    roll -= share;
  }
  const [, from, to] = ages[ages.length - 1];
  return Math.round(from + random() * (to - from));
}

// ---- Horsemen: the wings of the battle maps (scenarios.js `wings`) ----

/**
 * A mounted samurai of one side at Sekigahara (a samurai in ō-yoroi or tōsei
 * gusoku on his Japanese horse: the ashigaru went on foot), with the yari, the
 * katana or the yumi, in the side's colours.
 */
export function samuraiHorseman(random = Math.random, side, style = 'yari') {
  return { ...sengokuWarrior(random, side, style, 'samurai'), mounted: true };
}

/**
 * A horseman of the Ming army (Li Rusong's Liaodong horse): northern heavy cavalry
 * in iron lamellar to the knees on a steppe horse, with the dao, a spear or a
 * three-eyed gun (sanyanchong), built like the army's elite.
 */
export function mingHorseman(random = Math.random, style = 'dao') {
  const kind = 'mingIronLamellar';
  const base = varyCharacter(PRESETS.guandao, random, { sex: 'male' });
  const name = `${pickOne(['Li', 'Zhang', 'Wang', 'Zhu', 'Ma', 'Sun', 'Qian', 'Xu', 'Tang', 'Gao', 'Shen', 'Yu'], random)} ${pickOne(['Biao', 'Yong', 'Zhen', 'Hu', 'Fei', 'Cheng', 'Guo', 'Kai', 'Lei', 'Meng', 'Tai', 'Wei'], random)}`;
  // On the Ming border army's own horses (horses.js mingBorder), not the Mongol's his coat is cut after (the kit's steppe horse).
  const soldier = { ...base, sex: 'male', name, style, outfit: { kind, design: randomDesign(kind, random), horse: 'mingBorder' }, accessories: [], mounted: true };
  return builtLike(soldier, PERIOD_BUILD.ming.elite, random);
}

/**
 * A Spanish horseman of Cortés's cavalry in 1520 (a jinete or a caballero in
 * breastplate and morion on an Andalusian horse): with the lance, as the horse
 * charged at Otumba (1520) and burst out on the square at Cajamarca (1532), or the espada.
 */
export function conquistadorHorseman(random = Math.random, style = 'lance') {
  return { ...europeanSoldier(random, 'hidalgo'), style, mounted: true };
}

/**
 * A trooper of a Roman auxiliary cavalry wing (ala), the early Empire's: a Gaul,
 * Thracian or Batavian, in mail on a riding horse of his own, with the spatha (a
 * long sword) or the cavalry spear (hasta).
 */
export function romanHorseman(random = Math.random, style = 'longsword') {
  const base = drilledSoldier(PRESETS.legionary, random);
  const name = `${pickOne(['Gaius', 'Lucius', 'Quintus', 'Marcus', 'Titus', 'Aulus'], random)} ${pickOne(['Julius Vindex', 'Flavius Sabinus', 'Ulpius Atto', 'Claudius Bato', 'Valerius Dacus', 'Aelius Verax'], random)}`;
  return normaliseInputs({ ...base, name, style, outfit: { kind: 'romanAuxiliary', design: randomDesign('romanAuxiliary', random) }, accessories: [], mounted: true });
}

/**
 * A Han horseman of the frontier army: iron lamellar, on a Ferghana-bred horse,
 * with the dao, the long spear or (the horse archer) the composite bow.
 */
export function hanHorseman(random = Math.random, style = 'dao') {
  const base = drilledSoldier(PRESETS.hanCrossbow, random);
  return normaliseInputs({ ...base, name: hanName(random), style, outfit: { kind: 'hanCavalry', design: 0 }, accessories: [], mounted: true });
}

/**
 * A Han dao-and-shield man of the foot (刀盾手): the crossbowmen's iron lamellar and helmet, the ring-pommel dao and the tall
 * lacquered shield; he stood in the front of the line before the crossbows (Chao Cuo's memorial of 169 BC pairs the
 * crossbow's volley with the sword-and-shield men's close fighting).
 */
export function hanShieldman(random = Math.random) {
  const base = drilledSoldier(PRESETS.hanCrossbow, random);
  return normaliseInputs({ ...base, name: hanName(random), style: 'hanDaoShield' });
}

/** A Han soldier's name. */
function hanName(random) {
  return `${pickOne(['Li', 'Zhao', 'Han', 'Gongsun', 'Lu', 'Cheng', 'Su', 'Wei'], random)} ${pickOne(['Guang', 'Qing', 'Chong', 'Ping', 'Gan', 'Jian', 'Bo', 'Xiang'], random)}`;
}

/** A noble knight in full plate, named for his rank and house, with a long sword or a war hammer. */
export function nobleKnight(random = Math.random, style = 'longsword') {
  const base = varyCharacter(style === 'warhammer' ? PRESETS.warhammer : PRESETS.knight, random, { sex: 'male' });
  const title = pickOne(['Sir', 'Sir', 'Lord'], random);
  const house = pickOne(['de Beauchamp', 'de Courtenay', 'de Mowbray', 'Montagu', 'de Vere', 'Fitzalan', 'Percy', 'Neville', 'de Clifford', 'Holland'], random);
  const first = pickOne(['Thomas', 'John', 'William', 'Hugh', 'Robert', 'Richard', 'Ralph', 'Guy', 'Henry', 'Walter'], random);
  return normaliseInputs({ ...base, sex: 'male', name: `${title} ${first} ${house}`, style, outfit: { kind: 'knight', design: randomDesign('knight', random) }, accessories: ['plume'] });
}

/** A noble knight arriving mounted: on his destrier, in plate barding. */
export function mountedKnight(random = Math.random, style = 'longsword') {
  return { ...nobleKnight(random, style), mounted: true };
}

/** A foot soldier in whatever armour he has, with a spear, a bow, a long sword or a war hammer. */
export function footSoldier(random = Math.random, style = 'spear') {
  // A man of the time (PERIOD_BUILD.french.foot: ~167 cm), not the contender's build made male.
  const base = builtLike(varyCharacter(PRESETS.contender, random, { sex: 'male' }), PERIOD_BUILD.french.foot, random);
  const name = `${pickOne(['Will', 'Tom', 'Jack', 'Rob', 'Hal', 'Ned', 'Wat', 'Dick'], random)} ${pickOne(['Archer', 'Baker', 'Cotton', 'Fowler', 'Mason', 'Ward', 'Turner', 'Webb'], random)}`;
  return normaliseInputs({ ...base, sex: 'male', name, style, outfit: { kind: 'footman', design: randomDesign('footman', random) }, accessories: [] });
}

// ---- Late antiquity and the horse peoples (Battle Mode: Mobei, 119 BC; Carrhae, 53 BC; the Catalaunian Plains, 451) ----

/**
 * Builds of the men of these battles, by people and rank, as builtLike takes
 * them (mean height cm, weight kg, training). From the graves: Xiongnu men of
 * the Egiin Gol and Duurlig Nars cemeteries ~165 cm; Hunnic-period men of the
 * Carpathian basin ~166–168; Romans of the Republic ~165–168 (Herculaneum's,
 * a century on, ~169); late Roman soldiers and the Goths of the 5th century
 * taller (Germanic row-grave men ~170–174); Parthian-period Iranians ~167. Riders
 * from boyhood, the nomads lean and hard; the nobles and the cataphracts fed
 * better and trained more.
 */
const ANCIENT_BUILD = {
  xiongnu: { rider: { heightCm: 168, weightKg: 64, exercise: 0.76 } },
  hun: { rider: { heightCm: 169, weightKg: 65, exercise: 0.76 }, noble: { heightCm: 168, weightKg: 67, exercise: 0.8 } },
  lateRoman: { soldier: { heightCm: 170, weightKg: 67, exercise: 0.72 } },
  goth: { warrior: { heightCm: 172, weightKg: 68, exercise: 0.66 }, noble: { heightCm: 174, weightKg: 72, exercise: 0.76 } },
  parthian: { archer: { heightCm: 170, weightKg: 65, exercise: 0.74 }, cataphract: { heightCm: 170, weightKg: 70, exercise: 0.8 } },
};

// The legionary of the Republic: the Empire's legionary (PRESETS.legionary), shorter by the century and a half, in Crassus's kit.
const REPUBLICAN_LEGIONARY = { ...PRESETS.legionary, name: 'Publius Octavius', heightCm: 170, calories: 4095, outfit: { kind: 'republicanLegionary', design: 0 } };

/** A man of one of these peoples: `base` varied, a name from `names` (or a first name and a second), in his kit, at his people's build, his looks drawn from `look`'s choices. */
function ancientMan(random, base, names, kind, style, build, { mounted = false, look = {} } = {}) {
  const man = varyCharacter(base, random, { sex: 'male' });
  const name = Array.isArray(names[0]) ? `${pickOne(names[0], random)} ${pickOne(names[1], random)}` : pickOne(names, random);
  const drawn = Object.fromEntries(Object.entries(look).map(([key, choices]) => [key, pickOne(choices, random)]));
  const inputs = { ...man, sex: 'male', name, style, outfit: { kind, design: randomDesign(kind, random) }, accessories: [], look: { ...man.look, ...drawn } };
  return { ...builtLike(inputs, build, random), ...(mounted ? { mounted: true } : {}) };
}

// Black hair, long or bound up, a nomad's sun- and wind-darkened skin.
const NOMAD_LOOK = { skinTone: ['lightTan', 'medium', 'tan'], hairColor: ['#120d0a', '#1a120c'], hairStyle: ['long', 'midLong', 'bun'], facialHair: ['none', 'mustache', 'stubble'] };

/** A Xiongnu horse archer (the composite bow), or a horseman with the spear: every man of them rode. */
export function xiongnuRider(random = Math.random, style = 'steppeBow') {
  // Names the Han histories give (Sima Qian, Ban Gu): chanyus, kings and their men.
  const names = ['Yizhixie', 'Hunye', 'Xiutu', 'Zhaoxin', 'Bizhi', 'Tuqi', 'Huyan', 'Lan', 'Xubu', 'Qiulin', 'Gulu', 'Hanxie', 'Wuwei', 'Juqu'];
  return ancientMan(random, PRESETS.steppeBow, names, 'xiongnu', style, ANCIENT_BUILD.xiongnu.rider, { mounted: true, look: NOMAD_LOOK });
}

/** A Hun of Attila's army: a horse archer (`rider`), or one of his nobles (`noble`: mail, spangenhelm) with the bow or the sword. */
export function hunRider(random = Math.random, style = 'steppeBow', rank = 'rider') {
  const names = ['Bleda', 'Ellac', 'Dengizich', 'Ernak', 'Edeko', 'Onegesius', 'Berik', 'Eskam', 'Kursik', 'Basik', 'Atakam', 'Uldin', 'Charaton', 'Oebarsius'];
  return ancientMan(random, PRESETS.steppeBow, names, rank === 'noble' ? 'hunNoble' : 'hun', style, ANCIENT_BUILD.hun[rank], { mounted: true, look: NOMAD_LOOK });
}

/** A soldier of Aetius's late Roman field army: spear or spatha, and the oval shield. */
export function lateRomanSoldier(random = Math.random, style = 'spearOval') {
  const names = [['Flavius', 'Aurelius', 'Valerius', 'Julius', 'Claudius'], ['Maximus', 'Severus', 'Victor', 'Ursus', 'Dagalaifus', 'Bonitus', 'Sabinianus', 'Gaudentius', 'Iovinus', 'Merobaudes']];
  return ancientMan(random, PRESETS.legionary, names, 'lateRoman', style, ANCIENT_BUILD.lateRoman.soldier, { look: { skinTone: ['light', 'lightTan', 'medium'], hairStyle: ['buzz', 'cleanShort', 'midLong'], facialHair: ['none', 'stubble', 'beard'] } });
}

/** A Goth: a warrior with spear or spatha and the round shield, or a noble (mail, spangenhelm), on foot or `mounted`. */
export function gothWarrior(random = Math.random, style = 'spearRound', rank = 'warrior', { mounted = false } = {}) {
  const names = ['Thorismund', 'Theoderic', 'Frideric', 'Euric', 'Athaulf', 'Wallia', 'Sigeric', 'Fritigern', 'Athanaric', 'Wittigis', 'Gunthamund', 'Hildebrand', 'Wulfila', 'Sigismer'];
  return ancientMan(random, PRESETS.contender, names, rank === 'noble' ? 'gothNoble' : 'goth', style, ANCIENT_BUILD.goth[rank], { mounted, look: { skinTone: ['light', 'light', 'lightTan'], hairColor: ['#6b4a2a', '#c9a25e', '#2a1a10', '#8a3a1c'], hairStyle: ['long', 'midLong', 'long'], facialHair: ['beard', 'mustache', 'beard', 'stubble'] } });
}

/** A legionary of Crassus's army (53 BC): drilled, one look to the unit (drilledSoldier). */
export function republicanLegionary(random = Math.random, { name = null } = {}) {
  const roman = `${pickOne(['Gaius', 'Lucius', 'Marcus', 'Publius', 'Quintus', 'Titus', 'Gnaeus', 'Sextus'], random)} ${pickOne(['Octavius', 'Petronius', 'Vargunteius', 'Censorinus', 'Ignatius', 'Cassius', 'Megabacchus', 'Coponius', 'Egnatius', 'Roscius'], random)}`;
  return drilledSoldier(REPUBLICAN_LEGIONARY, random, { name: name ?? roman });
}

/**
 * A Gallic horseman of Publius Crassus's thousand (Caesar's Gauls, lent for
 * the war: Plutarch, Crassus 17, 25): mail and a riding horse of his own, the
 * long sword or the spear; the kit of the later auxiliary alae, which were
 * raised from such men.
 */
export function gallicHorseman(random = Math.random, style = 'spear') {
  const name = `${pickOne(['Vercassivellaunus', 'Litaviccus', 'Commius', 'Dumnorix', 'Cingetorix', 'Epasnactus', 'Andecombogius', 'Viridomarus', 'Eporedorix', 'Cotuatus'], random)}`;
  return { ...romanHorseman(random, style), name };
}

/** A Parthian of Surena's army: a horse archer (`archer`), or a cataphract with the kontos (`cataphract`). */
export function parthianRider(random = Math.random, style = 'steppeBow', rank = 'archer') {
  const names = ['Silaces', 'Arsaces', 'Pacorus', 'Mithridates', 'Vardanes', 'Gotarzes', 'Phraates', 'Orodes', 'Vologases', 'Artabanus', 'Osaces', 'Sinnaces', 'Abdagases', 'Monaeses'];
  return ancientMan(random, PRESETS.steppeBow, names, rank === 'cataphract' ? 'cataphract' : 'parthianArcher', style, ANCIENT_BUILD.parthian[rank], { mounted: true, look: { skinTone: ['lightTan', 'medium', 'tan'], hairColor: ['#120d0a', '#2a1a10'], hairStyle: ['midLong', 'long'], facialHair: ['beard', 'beard', 'mustache'] } });
}

// ---- Agincourt and Cerignola: the battles of the bow and the ditch ----

// The English, French, Swiss and Landsknecht builds are PERIOD_BUILD's (peoples.js PEOPLES).

/**
 * An English or Welsh archer of 1415: the war bow (longbow), the padded jack in one of its liveries, a
 * falchion at his belt.
 */
export function englishArcher(random = Math.random, style = 'longbow') {
  const base = varyCharacter(PRESETS.contender, random, { sex: 'male' });
  const welsh = random() < 0.3;
  const name = welsh
    ? `${pickOne(['Dafydd', 'Hywel', 'Ieuan', 'Gruffydd', 'Rhys', 'Madog', 'Owain', 'Llywelyn'], random)} ap ${pickOne(['Llywelyn', 'Gwilym', 'Rhys', 'Ieuan', 'Hywel', 'Madog'], random)}`
    : `${pickOne(['John', 'William', 'Thomas', 'Richard', 'Robert', 'Walter', 'Hugh', 'Roger', 'Nicholas', 'Simon'], random)} ${pickOne(['Fletcher', 'Bowyer', 'Archer', 'Hayward', 'Wode', 'Lyttle', 'Smyth', 'Carter', 'Baker', 'Gamage'], random)}`;
  const soldier = { ...base, sex: 'male', name, style, outfit: { kind: 'archer', design: randomDesign('archer', random) }, accessories: [], look: { ...base.look, skinTone: pickOne(['light', 'light', 'lightTan'], random), facialHair: pickOne(['none', 'stubble', 'beard', 'mustache'], random) } };
  return builtLike(soldier, PERIOD_BUILD.english.archer, random);
}

/** One of King Henry's men-at-arms, on foot in plate as the English fought at Agincourt, with a long sword or a war hammer. */
export function englishManAtArms(random = Math.random, style = 'longsword') {
  return builtLike(nobleKnight(random, style), PERIOD_BUILD.english.manAtArms, random);
}

/**
 * A French man-at-arms of 1415 or a gendarme of 1503 (`mounted`): a noble in full plate with the bascinet, on
 * foot with a long sword or a war hammer (the lances cut down for fighting on foot), or on his destrier in its
 * steel bard, with the lance.
 */
export function frenchKnight(random = Math.random, style = 'longsword', { mounted = false } = {}) {
  const knight = nobleKnight(random, style);
  const name = `${pickOne(['Messire', 'Messire', 'Sire'], random)} ${pickOne(['Jean', 'Guillaume', 'Charles', 'Louis', 'Pierre', 'Jacques', 'Robert', 'Antoine', 'Philippe', 'Raoul'], random)} ${pickOne(['de Croÿ', "d'Albret", 'de Rambures', 'de Bournonville', 'de Montmorency', 'de Bacqueville', 'de Hangest', "d'Aumont", 'de Lannoy', 'de Saveuse'], random)}`;
  const built = builtLike({ ...knight, name }, PERIOD_BUILD.french.knight, random);
  return mounted ? { ...built, mounted: true } : built;
}

/**
 * A pikeman of 1503: Swiss (`swiss`, the French king's hired columns) or a Landsknecht (`landsknecht`,
 * Gonzalo's Germans): the pike, little armour (a breastplate in the front ranks, a brigandine or a mail
 * shirt, a kettle hat: the foot soldier's kit), the short sword for the press.
 */
export function pikeman(random = Math.random, people = 'swiss', style = 'pike') {
  const base = varyCharacter(PRESETS.contender, random, { sex: 'male' });
  const name = people === 'swiss'
    ? `${pickOne(['Hans', 'Ueli', 'Heini', 'Rudolf', 'Jörg', 'Kaspar', 'Peter', 'Werner'], random)} ${pickOne(['von Uri', 'Zurbriggen', 'Ammann', 'Kälin', 'Stauffacher', 'Imhof', 'Schwarzmurer', 'Winkelried'], random)}`
    : `${pickOne(['Hans', 'Jakob', 'Lienhard', 'Wolf', 'Michel', 'Konrad', 'Sebastian', 'Ulrich'], random)} ${pickOne(['Schertlin', 'Frundsberg', 'Weber', 'Kessler', 'Gruber', 'Bauer', 'Vogt', 'Raidt'], random)}`;
  const soldier = { ...base, sex: 'male', name, style, outfit: { kind: 'footman', design: randomDesign('footman', random) }, accessories: [], look: { ...base.look, skinTone: pickOne(['light', 'lightTan'], random), facialHair: pickOne(['beard', 'mustache', 'stubble', 'beard'], random) } };
  return builtLike(soldier, PERIOD_BUILD[people].pike, random);
}

/** A French foot soldier of 1503 (the Gascon crossbowmen): in what armour he has, with the crossbow or a spear. */
export function frenchFoot(random = Math.random, style = 'crossbow') {
  const base = footSoldier(random, style);
  const name = `${pickOne(['Arnaud', 'Bernard', 'Guilhem', 'Peyre', 'Ramon', 'Bertrand', 'Sans', 'Joan'], random)} ${pickOne(['de Lescun', 'Barrère', 'Lafitte', 'Cazaux', 'Labat', 'Pujol', 'Darrigrand', 'Lacoste'], random)}`;
  return builtLike({ ...base, name }, PERIOD_BUILD.french.foot, random);
}

// ---- The Opium War, 1841 (scenarios.js canton, sanyuanli) ----

const QING_NAMES = [['Huang', 'Chen', 'Li', 'Liang', 'He', 'Lin', 'Wong', 'Lai', 'Tam', 'Mak', 'Ho', 'Lo'], ['Ah-fook', 'Ah-sing', 'Kam', 'Wing', 'Yau', 'Cheung', 'Hing', 'Sang', 'Tai', 'Wah', 'Kwong', 'Ming']];

/**
 * A Qing man of Guangdong, 1841-85 (peoples.js qing1841): a Green Standard soldier of Canton's garrison (`greenStandard`,
 * undernourished, in his corps' jacket), a villager of Sanyuanli (`villager`, any age, in his farm clothes), or one of Feng
 * Zicai's Guangxi braves (`brave`, the Green Standard's jacket on fed and drilled men: OUTFIT_SETS.greenStandard).
 */
export function qingMan(random = Math.random, style = 'matchlock', rank = 'greenStandard') {
  const base = varyCharacter(rank === 'brave' ? PRESETS.guangxiBrave : PRESETS.greenStandard, random, { sex: 'male' });
  const kind = rank === 'villager' ? 'cantonVillager' : 'greenStandard';
  const design = rank === 'villager' ? randomDesign(kind, random) : rank === 'brave' ? 4 : Math.floor(random() * 4);
  const name = `${pickOne(QING_NAMES[0], random)} ${pickOne(QING_NAMES[1], random)}`;
  const look = { ...base.look, skinTone: pickOne(['lightTan', 'lightTan', 'tan', 'medium'], random), hairColor: '#120d0a', hairStyle: 'buzz', faceRegion: 'chinese' };
  const soldier = { ...base, sex: 'male', name, style, outfit: { kind, design }, accessories: [], look };
  if (rank === 'villager') delete soldier.skill;
  return builtLike(soldier, PERIOD_BUILD.qing1841[rank], random);
}

const BRITISH_NAMES = [['John', 'William', 'Thomas', 'James', 'George', 'Patrick', 'Michael', 'Robert', 'Henry', 'Samuel'], ['Smith', 'Brown', 'Kelly', 'Murphy', 'Walker', 'Wilson', 'Hughes', 'Taylor', 'Byrne', 'Campbell']];
const SEPOY_NAMES = [['Ramaswamy', 'Muniappa', 'Venkata', 'Subbiah', 'Kuppusamy', 'Shaik', 'Abdul', 'Narayan', 'Chinnaswamy', 'Govinda'], ['Naidu', 'Pillai', 'Khan', 'Rao', 'Reddy', 'Mudali', 'Beg', 'Chetty']];

/**
 * A soldier of Gough's force at Canton, 1841: a man of the British line (`line`, in his regiment's red with buff or blue
 * facings) or a sepoy of the Madras Native Infantry (`sepoy`); the flintlock, the bayonet when they close.
 */
export function britishSoldier(random = Math.random, style = 'flintlock', rank = 'line') {
  const base = varyCharacter(PRESETS.lineInfantry, random, { sex: 'male' });
  const sepoy = rank === 'sepoy';
  const names = sepoy ? SEPOY_NAMES : BRITISH_NAMES;
  const name = `${pickOne(names[0], random)} ${pickOne(names[1], random)}`;
  const look = sepoy
    ? { ...base.look, skinTone: pickOne(['tan', 'tan', 'deep', 'medium'], random), hairColor: '#120d0a', eyeColor: 'brown', faceRegion: 'southIndia', facialHair: pickOne(['mustache', 'mustache', 'none'], random) }
    : { ...base.look, skinTone: pickOne(['light', 'light', 'lightTan'], random), facialHair: pickOne(['none', 'none', 'stubble', 'mustache'], random) };
  const soldier = { ...base, sex: 'male', name, style, outfit: { kind: 'lineInfantry', design: sepoy ? 5 : Math.floor(random() * 2) }, accessories: [], look };
  return builtLike(soldier, sepoy ? PERIOD_BUILD.madras.sepoy : PERIOD_BUILD.british1841[rank], random);
}

/**
 * The Qing side's general at Canton and Sanyuanli: a banner officer in the Eight Banners' studded coat (bannerman), who
 * leads (`leads`: physics.js raiseStandards, the side's general: ai.js keepGenerals; his fall felt by his men, generalFear)
 * and goes in at the head of the charge (`charging`).
 */
export function qingGeneral(random = Math.random, style = 'dao') {
  const officer = bannerman(random, style, 'banner', { design: 0 });
  return { ...officer, name: pickOne(['Asitan', 'Duolong', 'Fulehe', 'Haiying', 'Kesingge', 'Nayanbao'], random), leads: true, charging: 2.5 };
}

// ---- Pavia, 1525, and Otumba, 1520 (scenarios.js pavia, otumba) ----

/**
 * A Landsknecht of Frundsberg's companies at Pavia (1525): a pikeman (`pike`: pikeman, in what armour he has) or a
 * Doppelsöldner with the two-hand sword (`zweihander`) in his breastplate and slashed clothes (outfits.js landsknecht), the
 * roster's Doppelsöldner's build; both of the Landsknechts' people (peoples.js landsknecht).
 */
export function landsknecht(random = Math.random, style = 'pike') {
  if (style !== 'zweihander') return pikeman(random, 'landsknecht', style);
  const base = varyCharacter(PRESETS.doppelsoeldner, random, { sex: 'male' });
  const name = `${pickOne(['Hans', 'Jakob', 'Lienhard', 'Wolf', 'Michel', 'Konrad', 'Sebastian', 'Ulrich', 'Jörg', 'Kaspar'], random)} ${pickOne(['Schertlin', 'Weber', 'Kessler', 'Gruber', 'Bauer', 'Vogt', 'Raidt', 'Fuchs', 'Hirschauer'], random)}`;
  const look = { ...base.look, skinTone: pickOne(['light', 'lightTan'], random), hairColor: pickOne(['#5a3220', '#2a1a10', '#6b4a2a', '#c9a25e'], random), facialHair: pickOne(['beard', 'beard', 'mustache'], random) };
  const soldier = { ...base, sex: 'male', name, style, outfit: { kind: 'landsknecht', design: randomDesign('landsknecht', random) }, accessories: [], look };
  return builtLike(soldier, PERIOD_BUILD.landsknecht.pike, random);
}

// The French king's pikes at Pavia: the Swiss in any foot soldier's kit but the black brigandine, which is the Black Band's
// (the Bande Nere, Landsknechts in French pay, named for their black: outfits.js footman designs, 4 the black).
const BLACK_BAND_DESIGN = 4;
const SWISS_DESIGNS = [0, 1, 2, 3];

/** A pikeman of Francis I's army at Pavia (1525): Swiss (`swiss`) or a Landsknecht of the Black Band (`blackBand`). */
export function frenchPike(random = Math.random, style = 'pike', rank = 'swiss') {
  const black = rank === 'blackBand';
  const man = pikeman(random, black ? 'landsknecht' : 'swiss', style);
  return { ...man, outfit: { ...man.outfit, design: black ? BLACK_BAND_DESIGN : pickOne(SWISS_DESIGNS, random) } };
}

// The Mexica's bands at Otumba: every colour but Tlaxcala's red (outfits.js mexicaWarrior designs: 1 the red band).
const MEXICA_BANDS = [0, 2, 3, 4];
const TLAXCALA_BAND = 1;

/**
 * A man of the Mexica army at Otumba (1520): a warrior in the ichcahuipilli (`warrior`), his band any colour but
 * Tlaxcala's, or one of the jaguar and eagle orders (`elite`); or (`tlaxcalan`) one of Cortés's Tlaxcalan allies, the
 * Mexica's own kit and arms under Tlaxcala's red (mexicaWarrior `people`, `band`).
 */
export function otumbaWarrior(random = Math.random, style = 'macuahuitl', rank = 'warrior') {
  if (rank === 'tlaxcalan') return mexicaWarrior(random, style, 'warrior', { people: 'Tlaxcala', band: TLAXCALA_BAND });
  if (rank === 'elite') return mexicaWarrior(random, style, 'elite');
  return mexicaWarrior(random, style, 'warrior', { band: pickOne(MEXICA_BANDS, random) });
}
// ---- Hattin, 1187; the Combat of the Thirty, 1351; Malta, 1565 (scenarios.js hattin, thirty, malta) ----

const FRANK_NAMES = [['Hugues', 'Renaud', 'Baudouin', 'Gautier', 'Raoul', 'Amaury', 'Guillaume', 'Eudes', 'Josselin', 'Thierry', 'Aimery', 'Onfroi'], ['de Ramla', "d'Ibelin", 'de Sidon', 'de Brie', 'de Tibériade', 'de Mailly', 'de Bethsan', 'de Blanchegarde', 'le Petit', 'de Lydda', 'du Toron', 'de Césarée']];

/**
 * A man of the kingdom of Jerusalem's army at Hattin, 1187: a brother knight of the Temple (`brother`, the white mantle) or
 * a sergeant brother (`sergeant`, the black), in the Order's mail and great helm (OUTFITS templar), on the great horse when
 * `mounted`; or a man of the foot (`foot`: the spear or the crossbow, in what armour he had: the footman's kit). Western
 * Europeans of the knightly class and of the commons (peoples.js hospitaller: the same men's descendants).
 */
export function crusader(random = Math.random, style = 'templar', rank = 'brother', { mounted = false } = {}) {
  const order = rank !== 'foot';
  const base = varyCharacter(order ? PRESETS.templar : PRESETS.contender, random, { sex: 'male' });
  const name = `${order ? 'Brother ' : ''}${pickOne(FRANK_NAMES[0], random)} ${pickOne(FRANK_NAMES[1], random)}`;
  const outfit = order ? { kind: 'templar', design: rank === 'sergeant' ? 1 : 0 } : { kind: 'footman', design: randomDesign('footman', random) };
  const look = { ...base.look, skinTone: pickOne(['light', 'lightTan', 'lightTan', 'tan'], random), facialHair: pickOne(['beard', 'beard', 'mustache', 'stubble'], random) };
  const built = builtLike({ ...base, sex: 'male', name, style, outfit, accessories: [], look }, PERIOD_BUILD.hospitaller[rank === 'brother' ? 'knight' : 'sergeant'], random);
  return mounted ? { ...built, mounted: true } : built;
}

const AYYUBID_NAMES = [['Sunqur', 'Aybak', 'Qaymaz', 'Toghril', 'Qaraja', 'Altunbash', 'Yusuf', 'Isa', 'Mahmud', 'Ali', 'Husam', 'Jawali'], ['al-Kurdi', 'al-Turki', 'al-Asadi', 'al-Salahi', 'al-Nasiri', 'al-Hakkari', 'al-Halabi', 'al-Dimashqi']];

/**
 * A horseman of Saladin's army, 1187: a Turkman horse archer (`light`: the composite bow, the steppe rider's deel and
 * build) or one of the sultan's and his emirs' mamluks and askaris (`askari`: mail with plates under the turban helmet,
 * OUTFITS ottomanHeavy, the steppe's heavier man: Turkish slave-soldiers, bought from the steppe). Every one rode.
 */
export function ayyubidRider(random = Math.random, style = 'steppeBow', rank = 'light') {
  const heavy = rank === 'askari';
  const kind = heavy ? 'ottomanHeavy' : 'steppeLight';
  const base = varyCharacter(heavy ? PRESETS.sipahi : PRESETS.steppeBow, random, { sex: 'male' });
  const name = `${pickOne(AYYUBID_NAMES[0], random)} ${pickOne(AYYUBID_NAMES[1], random)}`;
  const look = { ...base.look, skinTone: pickOne(['lightTan', 'tan', 'medium'], random), hairColor: '#120d0a', facialHair: pickOne(['beard', 'beard', 'mustache'], random) };
  const soldier = { ...base, sex: 'male', name, style, outfit: { kind, design: randomDesign(kind, random) }, accessories: [], look };
  return { ...builtLike(soldier, PERIOD_BUILD.steppe[heavy ? 'heavy' : 'light'], random), mounted: true };
}

/** Saladin at Hattin: the sultan himself (body.js PRESETS.saladin, a man of record), mounted, at the head of his army (`leads`). */
export function saladinAtHattin() {
  const { hero, ...sultan } = structuredClone(PRESETS.saladin);
  return { ...sultan, leads: true, mounted: true };
}

// The Combat of the Thirty, 26 March 1351: the two sides' men as the chroniclers (Froissart; the Breton poem, La Bataille
// des Trente) name them, a name drawn for each.
const THIRTY_NAMES = {
  breton: ['Alain de Tinténiac', 'Guy de Rochefort', 'Yves Charruel', 'Robin Raguenel', 'Huon de Saint-Yvon', 'Caro de Bodégat', 'Olivier Arrel', 'Geoffroy du Bois', 'Jean Rousselet', 'Guillaume de Montauban', 'Tristan de Pestivien', 'Alain de Keranrais', 'Olivier de Keranrais', 'Louis Goyon', 'Geoffroy de la Roche', 'Guyon de Pontblanc', 'Maurice du Parc', 'Jean de Sérent', 'Geoffroy de Beaucorps', 'Geoffroy Mellon', 'Olivier de Fontenay', 'Guillaume de la Lande', 'Simon Richard', 'Even Charruel'],
  english: ['Robert Knolles', 'Hugh Calveley', 'Croquart', 'Thomas Belford', 'John Plesington', 'Richard de la Lande', 'Thomas Walton', 'Robert Gaillard', 'Hennequin de Guenchamp', 'Hucheton Clamaban', 'John Russell', "Gaultier l'Allemand", 'Repefort', 'Jannequin Betouchamp', 'Helichon le Musart', 'Thomelin Belifort', 'Isannay'],
};

/**
 * A man-at-arms of the Combat of the Thirty, 1351: one of Beaumanoir's Bretons (`breton`, for Charles of Blois) or of
 * Bemborough's company (`english`: English, a few Germans and Bretons of Montfort's party), on foot in harness (the
 * knight's kit: the game's nearest to the mail and plates of 1351), with the sword, the hammer (for the axe and the mace)
 * or the lance cut down for the foot; each at his people's build (peoples.js french knight, english manAtArms).
 */
export function thirtyMan(random = Math.random, style = 'longsword', side = 'breton') {
  const knight = nobleKnight(random, style);
  const name = pickOne(THIRTY_NAMES[side], random);
  return builtLike({ ...knight, name }, side === 'breton' ? PERIOD_BUILD.french.knight : PERIOD_BUILD.english.manAtArms, random);
}

/**
 * A man of the Maltese militia of 1565, on the walls beside the Order's men: the spear, in the foot soldier's kit (a mail
 * shirt or a black brigandine: MALTESE_DESIGNS, not the Order's sergeants' designs, so the two are told apart).
 */
export function malteseMan(random = Math.random, style = 'spear') {
  const base = varyCharacter(PRESETS.contender, random, { sex: 'male' });
  const name = `${pickOne(['Ġużeppi', 'Mikiel', 'Pawlu', 'Toni', 'Ġwann', 'Luqa', 'Franġisku', 'Ċensu', 'Andrija', 'Nikola'], random)} ${pickOne(['Borg', 'Camilleri', 'Vella', 'Farrugia', 'Zammit', 'Galea', 'Grech', 'Mifsud', 'Caruana', 'Bonnici'], random)}`;
  const look = { ...base.look, skinTone: pickOne(['lightTan', 'tan', 'tan'], random), hairColor: '#1a120c', eyeColor: 'brown', facialHair: pickOne(['beard', 'mustache', 'stubble'], random) };
  const soldier = { ...base, sex: 'male', name, style, outfit: { kind: 'footman', design: pickOne(MALTESE_DESIGNS, random) }, accessories: [], look };
  return builtLike(soldier, PERIOD_BUILD.french.foot, random);
}
export const MALTESE_DESIGNS = [2, 4];

// ---- The Order of the Plumb Line (factions.js optimal: a hypothetical army, not a historical one) ----

/**
 * The order's men by rank (scenarios.js ARMIES.optimal): the kit (each the order's own design of a kit of the game, its set's
 * `courage` the order's: outfitsets.js), the build (mean height cm, weight kg, training; `skill` past the kit's where the order
 * drilled them harder), and how he is armed (`arms`: loadout.js slots; `under`: a mail shirt under the harness, outfits.js
 * UNDER_ARMOUR; `horse`: the breed he rides).
 * - alpha, the brother-knights: the proof harness over mail on the destrier in its plate bard; the couched lance, the flanged
 *   mace (the saddle's crushing arm against plate) when it breaks, the long sword last.
 * - beta, the brothers on foot: the same harness over mail and the pollaxe (the war hammer).
 * - gamma, the light horse: mail, a studded brigandine and a small proof breast (armourkinds.js orderLight) on the Arab (the
 *   quickest horse the game has); the sword and round shield (espadaRodela) on foot, the kit's lance in the saddle
 *   (loadout.js ridingInputs), the sword when it breaks.
 * - pike and shot (delta): proof breastplate, tassets and plumed morion with the pike; the burgundy brigandine and morion
 *   with the matchlock.
 * - epsilon, the lay brothers: a small proof breast over a wool doublet (armourkinds.js orderVest), the plumed morion, lean,
 *   the spear-gun (weapons.js spearGun).
 * (Each kit drawn after the user's concept art of 2026-12-03: outfits.js, the Kirbisity designs.)
 */
// Each rank's pod (inputs `pod`): the tag Kirbisity's battle doctrine reads to know a man's tier (the pike and the shot both
// delta, told apart as 'delta' and 'deltaShot').
export const ORDER_PODS = { alpha: 'alpha', beta: 'beta', gamma: 'gamma', pike: 'delta', shot: 'deltaShot', epsilon: 'epsilon', lancer: 'epsilonHorse' };

// Builds (the user's, 2026-12-03): the alpha a head taller (190 cm), the rest 180 cm, as roles and promotions; weight by
// role: the beta heaviest, the delta next, the gamma light (a rider need not be heavy for a charge), the epsilon lightest,
// strong enough for the gun and no more.
export const ORDER_RANKS = {
  alpha: { base: 'warhammer', kind: 'knight', design: 5, under: 'mail', mounted: true, arms: { second: 'flangedMace', third: 'longsword' }, build: { heightCm: 190, weightKg: 98, exercise: 0.92, skill: 0.8 } },
  beta: { base: 'warhammer', kind: 'knight', design: 6, under: 'mail', pistol: 'wheellockPistol', build: { heightCm: 180, weightKg: 92, exercise: 0.92, skill: 0.75 } },
  gamma: { base: 'gaziAlp', kind: 'conquistadorPlate', design: 6, horse: 'arabian', mounted: true, build: { heightCm: 180, weightKg: 72, exercise: 0.88, skill: 0.7 } },
  pike: { base: 'contender', kind: 'conquistadorPlate', design: 5, pistol: 'wheellockPistol', build: { heightCm: 180, weightKg: 82, exercise: 0.86, skill: 0.6 } },
  shot: { base: 'contender', kind: 'footman', design: 5, build: { heightCm: 180, weightKg: 80, exercise: 0.8, skill: 0.55 } },
  epsilon: { base: 'contender', kind: 'conquistadorPlate', design: 7, build: { heightCm: 180, weightKg: 63, exercise: 0.8, skill: 0.45 } },
  // The epsilon on a horse (the user's, 2026-12-03: a man on the Plan can ride too): the lay brother's small proof breast and wool,
  // lean, on the cheapest horse that still brings a plate knight down head-on (tools sweep: see DOCTRINE.pods.epsilonHorse),
  // the lance, then the wheellock at point-blank (physics/beltpistol.js), then the sword.
  lancer: { base: 'gaziAlp', kind: 'conquistadorPlate', design: 7, horse: 'manchu', mounted: true, arms: { second: 'armingSword' }, pistol: 'wheellockPistol', build: { heightCm: 180, weightKg: 55, exercise: 0.8, skill: 0.5 } },
};

const ORDER_NAMES = [['Brother', 'Brother', 'Brother'], ['Anselm', 'Bertil', 'Casimir', 'Dorian', 'Evrard', 'Fulk', 'Gaspard', 'Hilarion', 'Ivo', 'Jorund', 'Konrad', 'Lucan', 'Marek', 'Nestor', 'Otmar', 'Pell', 'Quirin', 'Radim', 'Sever', 'Tobiah']];
const ORDER_SISTERS = [['Sister', 'Sister', 'Sister'], ['Adela', 'Brigida', 'Clemence', 'Dagny', 'Edith', 'Fenna', 'Gisela', 'Hedda', 'Ilse', 'Jutta', 'Katrin', 'Liesl', 'Maren', 'Odile', 'Petra', 'Ragna', 'Sabine', 'Tilde']];

// The order's women (the user's, 2026-12-03: about one in five, the house promoting by results, not by birth). `share` of the
// order's men are women, each rank's chance that times its `ranks` weight (most among the light horse, the shot and the
// lay brothers, fewest among the heavy harnesses). Picked and promoted, they stand at the tall end of a woman's range: the
// rank's build less CAST.sexHeight plus `taller` cm, at the rank's build x CAST.sexBuild (the cast's own rule for a woman).
export const ORDER_WOMEN = { share: 0.2, taller: 4, ranks: { alpha: 0.5, beta: 0.5, gamma: 1.5, pike: 1, shot: 1.1, epsilon: 1.1, lancer: 1.1 } };

/** A man of the Order of the Plumb Line of `rank` (ORDER_RANKS), with `style` (a woman ORDER_WOMEN's share of the time). */
export function orderMan(random = Math.random, rank = 'beta', style = 'warhammer') {
  const spec = ORDER_RANKS[rank];
  // (Drawn every time, whatever the share, so the rest of the man is drawn the same at any share.)
  const sex = random() < ORDER_WOMEN.share * (ORDER_WOMEN.ranks[rank] ?? 1) ? 'female' : 'male';
  const base = varyCharacter(PRESETS[spec.base], random, { sex });
  const names = sex === 'female' ? ORDER_SISTERS : ORDER_NAMES;
  const name = `${pickOne(names[0], random)} ${pickOne(names[1], random)}`;
  const outfit = { kind: spec.kind, design: spec.design, ...(spec.under ? { under: spec.under } : {}), ...(spec.horse ? { horse: spec.horse } : {}) };
  const beard = pickOne(['none', 'stubble', 'beard'], random);
  const look = { ...base.look, skinTone: pickOne(['light', 'lightTan', 'tan'], random), facialHair: sex === 'female' ? 'none' : beard };
  const soldier = { ...base, sex, name, style, outfit, accessories: [], look, pod: ORDER_PODS[rank], makes: { matchlock: 'plumbLine' }, ...(spec.arms ? { arms: spec.arms } : {}), ...(spec.pistol ? { pistol: spec.pistol } : {}) };
  const heightCm = sex === 'female' ? spec.build.heightCm - CAST.sexHeight + ORDER_WOMEN.taller : spec.build.heightCm;
  const build = sex === 'female' ? { ...spec.build, heightCm, weightKg: spec.build.weightKg * CAST.sexBuild * (heightCm / spec.build.heightCm) ** 2 } : spec.build;
  const built = builtLike(soldier, build, random);
  return spec.mounted ? { ...built, mounted: true } : built;
}
