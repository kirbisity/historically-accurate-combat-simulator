// Two afflictions besides being tired, each a number or two on the man, a few sums a step, shown on his bars and, for the man played,
// over the picture (afflictview.js). The user's call, 2026-11-24: what makes a man keep out of a cesspit, and what the cold of a place
// does to him, as the stats would have it and nothing cast on him.
//
//   nausea  0..1, from filth: its smell (`fighter.stench`, 0..1) and his standing in it (`fighter.steeped`, 0..1), both set each step by
//           what makes them (levelmode/level.js: the castle's sewage); nothing else sets them, so a battle has none. It follows what he
//           is in up within seconds and lets go of him over a minute once he is out of it. The smell alone wears on him less the longer
//           he breathes it (the nose tires of a smell: olfactory adaptation); what he stands in does not. Retching costs breath: his
//           stamina has a ceiling under full (`ceiling`), he gets it back slower (`recovery`), and past `retchFrom` he heaves now and
//           then, winded for a moment (owed back as a blow's wind is: physics.js), and heard. The first time a stench reaches him
//           (`gagFrom`) he gags: heard.
//   chill   0..1, from the cold: how cold his hands and feet have gone (`fighter.cold.hands`, °C). They follow a temperature between
//           his blood's and the air's (world.climate: physics/heat.js), with blood sent to them while his body has heat to spare (work,
//           warm air) and kept from them when it has none (standing in cold air in thin clothes: the body keeps its core and lets the
//           hands go). His kit holds them off the air by its cover (a padded coat, sleeves and skirts: heat.js kitHeat), so a brigandine
//           is warmer than a shirt; water he stands in takes them toward its own cold many times faster; the ground he crawls or lies
//           on (snow, ice, frozen earth, stone, mud: `ground`) faster than the air, slower than water. Cold muscles and numb hands
//           are weak and slow (`strengthAt1`, in his muscles' drive: heat.js heatStrength); shivering is work (`shiver`, drawn from
//           his stamina, and so heat: heat.js reads every draw); hands numb past `harmFrom` take harm (cold injury, frostbite past
//           freezing) unannounced (`fighter.coldHarm`, in his health: physics.js bodyHarm), to half his health; on frozen ground to
//           all of it, and he freezes to death (`fatal`). Short of heat, his body's shell cools (`shell`: its skin, fat and outer
//           muscle give up what the core is held at its rest by), the faster the less of him there is and the less of it is fat and
//           muscle, and his hands get the colder blood. Exercise is the cure: a man fighting has heat to spare; standing still makes
//           none (heat.js: no work below WORLD.heat.still).

import { WORLD } from './config.js';
import { P } from '../body.js';
import { soundVoice } from '../audio/log.js';
import { surfaceAt } from '../audio/surface.js';

export const AFFLICT = {
  nausea: {
    // Per s: the share of the way it goes to what he is in, up (within ~4 s) and down (a minute).
    rise: 0.25,
    fall: 1 / 50,
    // The smell alone: after `adapt` s of breathing it, it wears on him `adaptFloor` as much (back as fast once he is out of it).
    adapt: 90,
    adaptFloor: 0.5,
    // At nausea 1: the stamina bar's ceiling `ceiling` lower, and `recovery` of his recovery lost. Stamina over the ceiling sinks to it
    // at `sink` a second.
    ceiling: 0.45,
    recovery: 0.35,
    sink: 0.05,
    // The stench (or standing in it) that makes his first gag; the nausea past which he retches; s between heaves at nausea 1 (from..to,
    // longer as it is less: over the nausea); the stamina a heave takes at 1 (owed back as wind).
    gagFrom: 0.2,
    retchFrom: 0.45,
    retchEvery: [4, 10],
    retchWind: 0.14,
    // (The view's: s the screen heaves with him.)
    heaveSeconds: 0.9,
  },
  cold: {
    // °C the blood brings to the hands; the share of it they start with (he came to the fight moving).
    blood: 34,
    startBlood: 0.6,
    // The blood's share sent to them: `perfuseFrom` with heat neither spare nor short, all of it at `perfuseWatts` W to spare, never
    // under `perfuseLeast` (the cold hand's own flushes of blood, the hunting reaction: Lewis 1930).
    perfuseFrom: 0.15,
    perfuseWatts: 350,
    perfuseLeast: 0.1,
    // s for bare hands with no blood to go most of the way (1/e) to where they are held; his dress and kit make it up to `keepTau`
    // times slower. What they are held at: `keep` of the way from the air to the blood, by how well he is wrapped: `clothes` for
    // ordinary dress (a coat, sleeves, leggings: most men in most places), all of it under full armour's padding, less in thin dress
    // (`dress`, by outfit: a boxer's trunks, a gladiator's loincloth). Ordinary clothes keep a man standing in Pyongyang's -4 °C from
    // numbness for a quarter of an hour; a man in a loincloth goes numb in minutes. Water he stands in: `wetTau` times faster, toward the
    // water (no colder than `waterFloor`), whatever he wears.
    tau: 300,
    keepTau: 2.5,
    keep: 0.5,
    clothes: 0.85,
    dress: {
      none: 0.05, sumo: 0.05, mma: 0.1, sports: 0.2, rags: 0.3, retiarius: 0.1, hoplomachus: 0.15, thraex: 0.15, murmillo: 0.15,
      secutor: 0.15, commodus: 0.2, lorarius: 0.2, maximus: 0.4, mexicaElite: 0.4,
      // (A coat of fur of his own.)
      silverback: 1.1, monkeyFur: 1.1,
      // A Joseon civilian's hanbok in winter (outfits.js joseonCivilian): every layer he has, cotton and hemp (jeogori and baji, the
      // father's dopo over them, the daughter's chima over her underskirts), but unpadded and worn thin by six months of occupation,
      // stiff with soot: about 1 clo against the 1.5 of a wadded winter coat (ISO 9920's ensembles), so two thirds of ordinary
      // dress's keep, more than a gladiator's tunic.
      joseonCivilian: 0.7,
    },
    wetTau: 6,
    waterFloor: 0.5,
    // The body's shell, cooled while he is short of heat (`fighter.cold.shell`, °C it has fallen; heat.js holds his core at its rest
    // and the shortfall comes out of here). Its heat store is `share` of his body's: the skin's weight in the mean body temperature
    // (0.35 skin to 0.65 core: Burton 1935), so a small body, with more skin for its mass, cools the faster. What it loses is his dry
    // loss with his own tissue's insulation in series with his kit's: in the cold his vessels shut and the fat under his skin and his
    // muscle, unperfused, insulate (Burton & Edholm 1955; Veicsteinas et al. 1982: tissue insulation rises with fat thickness), each
    // as a layer over his skin (its kg over its `density`, over his skin's area), `k` W/m/K its conductivity (fat ~0.2, unperfused
    // muscle ~0.42: Hensel 1981), `under` the share of the fat that is under the skin (most of a lean man's; the rest is round
    // his organs). A starved body, little of either, loses the more for its size: the starving daughter (29.7 kg) cools faster
    // than her father (45.5 kg). The blood that reaches his hands is the colder by as much (it crosses the cooled arm), and so
    // is where they are held.
    shell: { share: 0.35, fat: { k: 0.2, density: 900, under: 0.7 }, muscle: { k: 0.42, density: 1060 } },
    // Chill 0 with the hands at `from` °C, 1 at `full` (numb: grip and fine movement going; Heus et al. 1995, finger skin under ~15 °C).
    from: 20,
    full: 8,
    // His muscles' drive at chill 1 (cold muscle loses ~4% of its power a °C: Bergh & Ekblom 1979).
    strengthAt1: 0.75,
    // Stamina a second shivering takes at chill 1.
    shiver: 0.004,
    // Cold injury: past `harmFrom` chill (hands under ~11 °C) the tissue takes harm, `harmRate` of his health a second at chill 1 (and
    // more the colder: `frostFrom` °C and under, frostbite, `frostRate` more for each °C), at most `harmMost`. Non-freezing cold injury
    // takes hours of real cold and wet; here minutes, so that a man numb with cold is the worse for it.
    harmFrom: 0.75,
    harmRate: 0.0006,
    frostFrom: 0,
    frostRate: 0.0006,
    harmMost: 0.5,
    // Harm at `fatal` kills him (froze to death: physics.js). Only frozen ground's ceiling reaches it: numb hands alone go no further
    // than `harmMost` (no one dies of his fingers), but a man lying or crawling in the snow gives the ground his body's heat as well.
    fatal: 1,
    // The ground (`ground`): a man crawling (his palms and knees on it) or lying on it loses heat to it by touch, faster than to the air
    // and slower than in water (`wetTau`: water all round the hand). Standing, his soles are off it in his shoes, as now.
    // - pose: the share of his hands' (and feet's) skin against it: crawling, a palm (about half a hand's skin) down most of each stride,
    //   0.4; lying, hands and the side of him under him, 0.3.
    // - kinds, each `tau` times faster than the air (as `wetTau`) on the touching share, the skin itself the limit, at `most`/`least` °C
    //   whatever the air (else the air's: a night's ground is about its air). By thermal effusivity (sqrt(k rho c), W s^0.5/m^2/K) against
    //   the air on bare skin (~10 W/m^2/K, still air with radiation): a hand placed on a solid draws ~e/sqrt(pi t) from it, ~1,000 W/m^2/K in
    //   the first second for ice or stone (e ~2,000-2,500), ~150 after a minute; a cold palm's own skin passes no more than water does, so
    //   the dense ones are a little under water's 6. Snow (e ~200-500, a fifth of ice's) conducts little, but it melts under a palm (334 J/g
    //   at 0 °C) and wets it: 3. Frozen earth (ice in its pores, e ~2,000, dry to the touch) 5; stone 5; unfrozen earth or sand (e ~1,000)
    //   3; mud, wet through and not frozen (it would be frozen earth), 5 and no colder than water (`waterFloor`); wood (e ~400, dry) 1.5.
    //   Earth and mud under freezing air are frozen earth (`freezes`).
    // - surfaces: audio/surface.js's names (a stage floor's style, a battle's place or its works' mud) to the kinds.
    // - harmMost: the harm's ceiling while he is on frozen ground (a kind that is water frozen, `frozen`: snow, ice, frozen earth,
    //   under air at or below `freezeAt` °C): all of him (`fatal`). On any other ground, or in a thaw, the hands' own `harmMost`:
    //   a man does not freeze to death above freezing.
    // - look: s between looks at what he is on (it changes only as he moves; a battle's men down are many).
    // - everywhere: whether any world's ground chills a man down on it, or only a stage's that asks (`stage.groundChill`: the Last
    //   Night). Off, an ordinary battle is fought as before the ground chilled; the owner's to decide whether it holds in every
    //   battle (its winter battles' outcomes would move: the night's spec, Review).
    ground: {
      pose: { crawl: 0.4, lying: 0.3 },
      kinds: {
        snow: { tau: 3, most: 0, frozen: true },
        ice: { tau: 6, most: 0, frozen: true },
        frozen: { tau: 5, most: 0, frozen: true },
        stone: { tau: 5 },
        earth: { tau: 3, freezes: 'frozen' },
        mud: { tau: 5, least: 0.5, freezes: 'frozen' },
        wood: { tau: 1.5 },
      },
      surfaces: { grass: 'earth', sand: 'earth', tile: 'stone' },
      harmMost: 1,
      freezeAt: 0,
      look: 0.5,
      everywhere: false,
    },
  },
};

const afflictClamp = (value) => Math.max(0, Math.min(1, value));

// ---- Nausea ---------------------------------------------------------------------------------------------------------------------

/** His nausea, 0..1. */
export const nauseaOf = (fighter) => fighter.nausea?.level ?? 0;

/** The stamina bar's ceiling for his nausea: 1 clear, lower the sicker. */
export const staminaCeiling = (fighter) => 1 - AFFLICT.nausea.ceiling * nauseaOf(fighter);

/** His recovery's share for his nausea. */
export const nauseaRecovery = (fighter) => 1 - AFFLICT.nausea.recovery * nauseaOf(fighter);

/** A stamina recovered by `gain`, not past his ceiling (and, over it already, kept where it is: the sink takes it down). */
export function recoverUnder(fighter, gain) {
  const ceiling = staminaCeiling(fighter);
  return Math.min(Math.max(ceiling, fighter.stamina), fighter.stamina + gain);
}

/** Each step: his nausea toward what he smells and stands in; the first gag; a heave now and then. Nothing for a man never near filth. */
export function stepNausea(world, fighter, dt) {
  const smell = fighter.stench ?? 0;
  const steeped = fighter.steeped ?? 0;
  if (!fighter.nausea && smell <= 0 && steeped <= 0) return;
  const spec = AFFLICT.nausea;
  const state = (fighter.nausea ??= { level: 0, smelt: 0, gagged: false, nextHeave: null, heaveAt: -Infinity });
  if (fighter.body.gear.machine || fighter.body.inputs?.wader || fighter.state === 'out') return;
  state.smelt = smell > 0.05 ? state.smelt + dt : Math.max(0, state.smelt - dt);
  const worn = spec.adaptFloor + (1 - spec.adaptFloor) * Math.exp(-state.smelt / spec.adapt);
  const exposure = Math.max(steeped, smell * worn);
  const rate = exposure > state.level ? spec.rise : spec.fall;
  state.level += (exposure - state.level) * (1 - Math.exp(-rate * dt));
  if (state.level < 1e-4 && exposure <= 0) state.level = 0;
  // The first breath of it.
  if (!state.gagged && Math.max(smell, steeped) >= spec.gagFrom) {
    state.gagged = true;
    state.heaveAt = world.time;
    soundVoice(world, fighter, 'gag', Math.max(smell, steeped));
  }
  // His stamina over his ceiling sinks to it.
  const ceiling = staminaCeiling(fighter);
  if (fighter.stamina > ceiling) fighter.stamina = Math.max(ceiling, fighter.stamina - spec.sink * dt);
  // A heave: winded, heard, and the next one drawn.
  if (state.level < spec.retchFrom) {
    state.nextHeave = null;
    return;
  }
  const random = world.random ?? Math.random;
  const interval = () => (spec.retchEvery[0] + (spec.retchEvery[1] - spec.retchEvery[0]) * random()) / state.level;
  state.nextHeave ??= world.time + interval();
  if (world.time < state.nextHeave || fighter.state !== 'up') return;
  state.nextHeave = world.time + interval();
  state.heaveAt = world.time;
  const loss = Math.min(Math.max(0, fighter.stamina), spec.retchWind * state.level);
  fighter.stamina -= loss;
  fighter.windDebt = (fighter.windDebt ?? 0) + loss;
  soundVoice(world, fighter, 'gag', state.level);
}

/** How far into a heave the screen is (0 none .. 1 at its start), for the view. */
export function heaveOf(fighter, time) {
  const at = fighter.nausea?.heaveAt ?? -Infinity;
  return afflictClamp(1 - (time - at) / AFFLICT.nausea.heaveSeconds);
}

// ---- Cold -----------------------------------------------------------------------------------------------------------------------

/** His chill, 0 (hands warm) .. 1 (numb). */
export function chillOf(fighter) {
  const hands = fighter.cold?.hands;
  if (hands === null || hands === undefined) return 0;
  const spec = AFFLICT.cold;
  return afflictClamp((spec.from - hands) / (spec.from - spec.full));
}

/** His muscles' drive for the cold: 1 warm, `strengthAt1` numb. */
export const coldStrength = (fighter) => 1 - (1 - AFFLICT.cold.strengthAt1) * chillOf(fighter);

/** Whether a world's ground chills a man down on it: every world's, or a stage's that asks (AFFLICT.cold.ground.everywhere). */
export const groundChills = (world) => AFFLICT.cold.ground.everywhere || Boolean(world.groundChill);

/**
 * The ground he is against, crawling or lying (AFFLICT.cold.ground), in air at `air` °C: { share, tau, at, frozen } (`at` its °C, `frozen`
 * whether it is frozen ground, where the cold can kill), or null standing, on nothing it knows, or in a world whose ground does not chill.
 * What he is on is looked at every `look` s.
 */
export function groundContact(world, fighter, air) {
  const spec = AFFLICT.cold.ground;
  const pose = fighter.crawling ? 'crawl' : fighter.state === 'down' ? 'lying' : null;
  if (!pose || !groundChills(world)) return null;
  const cold = fighter.cold;
  const time = world.time ?? 0;
  if (!(time < cold.groundUntil)) {
    cold.groundUntil = time + spec.look;
    const at = P.pelvis * 3;
    cold.ground = surfaceAt(world, fighter.x[at], fighter.x[at + 1], fighter.x[at + 2]);
  }
  let kind = spec.kinds[spec.surfaces[cold.ground] ?? cold.ground];
  if (!kind) return null;
  if (kind.freezes && air <= spec.freezeAt) kind = spec.kinds[kind.freezes];
  return { share: spec.pose[pose], tau: kind.tau, at: Math.max(kind.least ?? -Infinity, Math.min(kind.most ?? Infinity, air)), frozen: Boolean(kind.frozen) && air <= spec.freezeAt };
}

/**
 * His own tissue's insulation in the cold (m²K/W: AFFLICT.cold.shell): the fat under his skin and his muscle, each a layer over his skin's
 * `area` (m²). Worked out once per body.
 */
export function tissueInsulation(body, area) {
  const spec = AFFLICT.cold.shell;
  const fat = ((body.fatKg ?? 0) * spec.fat.under) / spec.fat.density / area;
  const muscle = (body.muscleKg ?? 0) / spec.muscle.density / area;
  return fat / spec.fat.k + muscle / spec.muscle.k;
}

/**
 * Each step: his body's shell toward its heat balance (AFFLICT.cold.shell): short of heat (what he makes, `made` W, under what his skin
 * loses through his tissue and his kit), it cools by the shortfall over its heat store; with heat to spare it warms back, never past
 * where it began. Returns its fall, °C.
 */
function stepShell(world, fighter, kit, made, air, dt) {
  const cold = fighter.cold;
  const heat = WORLD.heat;
  // (His kit's insulation, skin to air, per m²: heat.js kitHeat's conductance is his area over it; his tissue's, kitHeat's `tissue`.)
  const kitR = kit.area / kit.conductance;
  const lost = (kit.area * (heat.skin - cold.shell - air)) / (kitR + kit.tissue);
  const store = AFFLICT.cold.shell.share * heat.heatCapacity * fighter.body.bodyMassKg;
  cold.shell = Math.max(0, cold.shell + ((lost - made) * dt) / store);
  return cold.shell;
}

/**
 * Each step (from physics/heat.js stepHeat, with what it reckoned: `kit` his kit's heat, `made` the heat his body makes, `dry` what the air
 * takes off his skin, W): his hands toward where the blood and the air and his kit put them, and the ground under him if he is down on it;
 * his shivering; frostbite.
 */
export function stepCold(world, fighter, kit, made, dry, dt) {
  const spec = AFFLICT.cold;
  const air = world.climate?.air ?? WORLD.heat.reference.air;
  const cold = (fighter.cold ??= { hands: null, harm: 0, shell: 0 });
  cold.shell ??= 0;
  const blood = Math.max(spec.perfuseLeast, afflictClamp(spec.perfuseFrom + (made - dry) / spec.perfuseWatts));
  // (The blood his hands get: the colder as his shell has cooled.)
  const warm = spec.blood - stepShell(world, fighter, kit, made, air, dt);
  const clothes = spec.clothes * (spec.dress[fighter.body.inputs?.outfit?.kind ?? 'none'] ?? 1);
  const wrapped = Math.min(1.1, clothes + Math.max(0, 1 - clothes) * afflictClamp(kit.cover));
  const held = air + (warm - air) * spec.keep * wrapped;
  if (cold.hands === null) cold.hands = Math.min(spec.blood - 2, spec.startBlood * spec.blood + (1 - spec.startBlood) * held);
  let target = blood * warm + (1 - blood) * held;
  let tau = spec.tau * (1 + (spec.keepTau - 1) * Math.min(1, wrapped));
  const ground = fighter.wading ? null : groundContact(world, fighter, air);
  if (fighter.wading) {
    target = blood * warm + (1 - blood) * Math.max(spec.waterFloor, air);
    tau /= spec.wetTau;
  } else if (ground) {
    // The skin on the ground goes to it bare (his clothes pressed thin under him), the rest to the air through what he wears: the two
    // rates add, and he is held between the two by them.
    const toAir = (1 - ground.share) / tau;
    const toGround = (ground.share * ground.tau) / spec.tau;
    target = blood * warm + (1 - blood) * ((toAir * held + toGround * ground.at) / (toAir + toGround));
    tau = 1 / (toAir + toGround);
  }
  cold.hands += (target - cold.hands) * (1 - Math.exp(-dt / tau));
  const chill = chillOf(fighter);
  if (chill > 0 && fighter.stamina > 0) fighter.stamina = Math.max(0, fighter.stamina - (spec.shiver * chill * dt) / Math.max(0.2, fighter.body.aerobic));
  if (chill > spec.harmFrom) {
    const rate = spec.harmRate * ((chill - spec.harmFrom) / (1 - spec.harmFrom)) + spec.frostRate * Math.max(0, spec.frostFrom - cold.hands);
    // (On frozen ground the ceiling is all of him; back on his feet, what he took there is kept, and adds no more past the hands' own.)
    cold.harm = Math.max(cold.harm, Math.min(ground?.frozen ? spec.ground.harmMost : spec.harmMost, cold.harm + rate * dt));
    fighter.coldHarm = cold.harm;
  }
}

/** Whether the cold has killed him (its harm at AFFLICT.cold.fatal). */
export const frozenToDeath = (fighter) => (fighter.coldHarm ?? 0) >= AFFLICT.cold.fatal;
