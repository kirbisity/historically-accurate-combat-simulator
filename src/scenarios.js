// Scenarios: set fights in set places. Each is data for the same world, the
// same bodies, physics and AI as the sandbox — only the place, the people
// and what they wear differ.

import { battleThemes, themedSides } from './armythemes.js';
import { FRAMES, normaliseInputs, PRESETS } from './body.js';
import { caloriesForBodyFat, caloriesForWeight } from './physiology.js';
import { createWorld, seededRandom } from './physics.js';
import { STYLES } from './moves.js';
import { SUBWAY_ARENA } from './props/arenasize.js';
import { pyongyangTownTerrain } from './places/pyongyang.js';
import { atahualpa, bannerman, conquistadorHorseman, drilledSoldier, englishArcher, englishManAtArms, europeanSoldier, footSoldier, frenchFoot, frenchKnight, pikeman, hanHorseman, hanShieldman, hospitaller, incaMan, mingHorseman, mingSoldier, mountedKnight, nobleKnight, ottomanSoldier, rebel, romanHorseman, roninWarrior, samuraiHorseman, sengokuWarrior, swatOfficer, wokouRaider, wokouSamurai, yakuza } from './cast.js';
import { britishSoldier, pinNamedSides, qingGeneral, qingMan } from './cast.js';
import { frenchPike, landsknecht, otumbaWarrior } from './cast.js';
import { hungarian, mamluk, steppeWarrior } from './cast.js';
import { ayyubidRider, crusader, MALTESE_DESIGNS, malteseMan, saladinAtHattin, thirtyMan } from './cast.js';
import { edoSamurai, imperialSoldier } from './cast.js';
import { orderMan } from './cast.js';
import { gallicHorseman, gothWarrior, hunRider, infantrySoldier, lateRomanSoldier, parthianRider, republicanLegionary, xiongnuRider } from './cast.js';

// Rome against Han: thirty-five a side (every level's armies are kept to about seventy men in all: the
// physics steps every one of them every frame), ten to a rank; a centurion to every
// eighty legionaries (a century), Li Ling among his crossbowmen.
export const LEGION = { perSide: 35, arena: { halfX: 26, halfZ: 12 }, wingsArena: { halfX: 42, halfZ: 17 }, ranks: { spacing: 0.95, rowSpacing: 1.2, perRow: 10 }, romanFront: 14, hanFront: 3, century: 80 };

// The horse of Rome against Han: an ala of auxiliaries (spatha and spear) for the legion, and for
// the Han a troop of frontier cavalry: sabre and spear, and two horse archers (Li Ling's men met the
// Xiongnu's). They take the place of a rear rank of foot, so a side stays thirty-five.
const LEGION_HORSE = { roman: { longsword: 3, spear: 3 }, han: { dao: 2, spear: 2, steppeBow: 2 } };
const total = (styles) => Object.values(styles).reduce((sum, count) => sum + count, 0);

/** The two armies of Rome against Han, `count` a side. */
export function legionSides(random, count = LEGION.perSide) {
  const red = Array.from({ length: count }, (_, index) => drilledSoldier(index % LEGION.century === 0 ? PRESETS.centurion : PRESETS.legionary, random, index === 0 ? { name: PRESETS.centurion.name } : {}));
  const blue = Array.from({ length: count }, (_, index) => drilledSoldier(PRESETS.hanCrossbow, random, index === Math.floor(LEGION.ranks.perRow / 2) ? { name: PRESETS.hanCrossbow.name } : {}));
  return { red, blue };
}

/**
 * Morning mist for the levels that have it (a scenario's `weather`; render.js
 * applyWeather): fog [near, far] in metres from the camera, light — at the
 * far edge of the fighting the haze is a fifth to a third, the land beyond
 * goes soft and the far hills are silhouettes. The wokou came up the canals
 * at first light; the morning of Sekigahara was famously foggy; Maidstone's
 * square, a June dawn. Pyongyang uses the same place as Sekigahara, clear.
 * (Agincourt's grey morning after a night's rain is given with its level.)
 */
export const WEATHER_MIST = { wokou: [5, 75], rebellion: [6, 75], sekigahara: [12, 120], port: [8, 45], sarhu: [8, 80] };

/**
 * Pier 9's sea fog at 2 a.m.: a light fog off the water, dim warm grey where
 * the sodium lamps light it, from 8 m gone by 45 (the cranes and the far
 * stacks fade into it); the lamps glow in it. A light breeze off the water
 * carries it in (wind.js).
 */
const WEATHER_SEA_FOG = { fog: WEATHER_MIST.port, colour: 0x3c362e, sky: 0.85, halos: true, wind: { speed: 2.5, gust: 0.2 } };

/**
 * A scenario: where (an arena's floor half-sizes and the scene drawn round
 * it), and who, as ordinary fighter inputs plus what they wear. A body is
 * given by its weight: the calories that settle at it are worked out when
 * the bout is built, as the builder's slider would.
 */

// Sekigahara, 21 October 1600: Tokugawa Ieyasu's Eastern army (some 75-90,000) against the Western army of Ishida
// Mitsunari and the Toyotomi lords (about as many, a little more on paper) in a valley in the morning fog; the guns
// and the spears fought it out in the middle until Kobayakawa turned on his own side. Here, as nearly even as the
// armies were, the West one more: thirty-five to thirty-four, each with its mounted samurai on a flank to charge when
// the lines close (`wings` below). Blades and polearms first (the front ranks), the bows and guns last.
const SEKIGAHARA_SIDE = {
  // (Samurai about one man in six, as the armies were mostly ashigaru: the user's call, 2026-11-18; was 8-9 on foot.)
  east: {
    samurai: { katana: 2, naginata: 1 },
    ashigaru: { spear: 14, archerYumi: 4, matchlock: 7, katana: 2, naginata: 1 },
  },
  west: {
    samurai: { katana: 2, naginata: 1 },
    ashigaru: { spear: 14, archerYumi: 5, matchlock: 7, katana: 2, naginata: 1 },
  },
};

// Each army's colours: the East (Tokugawa) in red, the West (Ishida's, Toyotomi's) in black and blue (the Japanese army's colours at Pyongyang).
const SEKIGAHARA_EAST = { tint: { armor: '#9a1f18', lace: '#1a1a1d' }, banner: '#b3161b' };
const SEKIGAHARA_WEST = { tint: { armor: '#1c2030', lace: '#2a4a9a' }, banner: '#1f3f8a' };
// A side's mounted samurai: spears (the yari from the saddle), a sword and the bow.
const SEKIGAHARA_HORSE = { spear: 2, archerYumi: 1 };
// Sekigahara's morning: the valley's fog still lying low, the sun coming through it (Agincourt is fought in the same place and light).
const SEKIGAHARA_WEATHER = { fog: WEATHER_MIST.sekigahara, sky: 0.65, pale: 0.6, mistLine: [-1, 6], sun: 0.85 };
// A dawn mist on open ground, as Sekigahara's, the place seen as that battle saw it (`variant`: env/config.js `variants`,
// the field at first light and in spring).
const dawnMist = (variant) => ({ ...SEKIGAHARA_WEATHER, variant });

function sekigaharaSide(random, army, colours) {
  const warriors = [];
  for (const [rank, styles] of Object.entries(SEKIGAHARA_SIDE[army])) {
    for (const [style, count] of Object.entries(styles)) {
      for (let index = 0; index < count; index += 1) warriors.push(sengokuWarrior(random, colours, style, rank));
    }
  }
  const shooter = (warrior) => (STYLES[warrior.style]?.ranged ? 1 : 0);
  return warriors.sort((a, b) => shooter(a) - shooter(b));
}

// Pyongyang, 1593: the Ming army storms the city held by Konishi
// Yukinaga. Thirty-seven a side: twenty-four Ming foot and thirteen horse, thirty-four Japanese foot and three horse; the
// Ming regulars only — brigandine and elite — led by an elite with the guandao; gun and bow men behind on both sides. Li
// Rusong's Liaodong horse ride with them (below): the Ming came south with the northern cavalry the Japanese did not have.
// The Ming brought far more men to Pyongyang (some 40,000 with the Koreans, against Konishi's ~15,000), but a breach, a
// gate or a street takes only so many abreast, and the larger army could not bring all of its men to bear at the wall: so
// as many of each where the lines meet. (Was thirty Ming against forty-three Japanese, the Japanese holding the city with
// more men than the Ming brought to that part of the wall; even now, each side's mix kept in proportion: the user's call,
// 2026-11-30.)
// (With them some of the southern infantry, Qi Jiguang's drilled Zhejiang men who came with Song Yingchang and stormed the
// walls beside the northern troops: the user's call, 2026-11-19.)
const PYONGYANG_MING = {
  elite: { guandao: 3, threeEyed: 1 },
  brigandine: { swordShield: 6, spear: 5, matchlock: 4 },
  eliteInfantry: { langxian: 1, swordShield: 3, matchlock: 1 },
};
// Each rank's men as made (cast.js mingSoldier): the southern infantry in their own kit and build.
const PYONGYANG_MING_RANK = { eliteInfantry: { people: 'qi', design: 0 } };
// (Samurai fewer, the ashigaru more, as the army was: the user's call, 2026-11-18; was 12 samurai and 32 ashigaru.)
// (Guns more, bows fewer: Konishi's men held the walls with the teppō, the Korean and Ming accounts of 1592-93 full of its
// volleys and few of arrows; was 13 guns and 8 bows: the user's call, 2026-11-19.)
const PYONGYANG_JAPANESE = {
  samurai: { katana: 3, naginata: 1, spear: 1 },
  ashigaru: { spear: 14, matchlock: 12, archerYumi: 3 },
};
// (A few guns fewer, and a few mounted samurai: the Japanese had horse, if far less of it than the Ming; was 18 guns and no
// horse: the user's call, 2026-11-19.)
const PYONGYANG_JAPANESE_HORSE = { spear: 2, katana: 1 };
// The Ming horse: northern heavy cavalry, sabres and spears with a few three-eyed guns; the Japanese had none in the field.
const PYONGYANG_HORSE = { dao: 5, spear: 6, threeEyed: 2 };

/** Blades and polearms first (the front ranks), bows and guns last. */
// Where the bows and guns open a battle: in the front rows, shooting, the
// blades and spears this far (m) behind them, to go through when it comes to hand strokes.
const SHOOTERS_FRONT_GAP = 4;

function shootersBehind(warriors) {
  const shooter = (warrior) => (STYLES[warrior.style]?.ranged ? 1 : 0);
  return warriors.sort((a, b) => shooter(a) - shooter(b));
}

function pyongyangSides(random) {
  const ming = [];
  for (const [rank, styles] of Object.entries(PYONGYANG_MING)) for (const [style, count] of Object.entries(styles)) for (let index = 0; index < count; index += 1) ming.push(mingSoldier(random, style, rank, PYONGYANG_MING_RANK[rank]));
  const japanese = [];
  for (const [rank, styles] of Object.entries(PYONGYANG_JAPANESE)) for (const [style, count] of Object.entries(styles)) for (let index = 0; index < count; index += 1) japanese.push(sengokuWarrior(random, SEKIGAHARA_WEST, style, rank));
  const red = shootersBehind(ming);
  const blue = shootersBehind(japanese);
  // Led by the two commanders: Li Rusong for the Ming, Konishi Yukinaga in the city.
  red[0] = { ...red[0], name: 'Li Rusong', leads: true };
  blue[0] = { ...blue[0], name: 'Konishi Yukinaga', leads: true };
  return { red, blue };
}

// Sarhu, 14-15 April 1619 (Wanli 47, the third month). Yang Hao sent four Ming columns, some 88,000 men with Korean
// allies, by four roads into Nurhaci's country to meet at Hetu Ala; the season's late snow held them, and the
// columns could not keep together. Du Song's western column, the strongest, hurried ahead of the others, crossed the
// Hun River, left half his men in the camp at Sarhu and went on against the Jurchen at Jiefan. Nurhaci massed his
// eight banners (some 50-60,000) against that one column, broke the camp at Sarhu and then Du Song's men at Jiefan,
// and over the next days destroyed Ma Lin's and Liu Ting's columns one at a time; Li Rubai's turned back. The Ming
// had more guns than the banners, matchlocks, three-eyed guns and cannon, but the fighting went on in the dark and
// the mist (the Ming lit torches the Jurchen archers shot by), the powder in the wet, the columns apart; it was won
// by the banners' heavy foot and archers at close range and their armoured horse. Here, one fight of Du Song's
// column: a few of his household elite, many regulars in brigandine and some garrison men, a few gunners in front;
// against them the banners, every man in his banner's coat of plates, spear, saber and guandao before the archers
// with the heavy bow, and three Bayara of the guard on horse on the flank, their heavy spears couched
// (WEAPONS.manchuLance). The two sides here about even, as they were not that day: the banners won by being many where
// the Ming were few.
const SARHU = {
  ming: {
    elite: { guandao: 1, swordShield: 1, threeEyed: 1 },
    brigandine: { matchlock: 4, swordShield: 6, spear: 7 },
    garrison: { matchlock: 2, spear: 5, dao: 3 },
  },
  banners: { spear: 10, dao: 4, guandao: 4, manchuBow: 10 },
  bayara: { bayaraLance: 3 },
};
const SARHU_MING = 'ming';

/** Du Song's men and the banners at Sarhu: the Ming's shooters in front of their line, the banners' archers behind theirs. */
function sarhuSides(random) {
  const ming = [];
  for (const [rank, styles] of Object.entries(SARHU.ming)) for (const [style, count] of Object.entries(styles)) for (let index = 0; index < count; index += 1) ming.push(mingSoldier(random, style, rank, { people: SARHU_MING }));
  const banners = shootersBehind(company(SARHU.banners, (style) => bannerman(random, style)));
  const red = shootersBehind(ming);
  red[0] = { ...red[0], name: 'Du Song', leads: true };
  // Nurhaci under his own banner, the Plain Yellow (the kit's first design), sixty that spring.
  banners[0] = { ...bannerman(random, banners[0].style, 'banner', { design: 0 }), name: 'Nurhaci', age: 60, leads: true };
  return { red, blue: banners };
}

// Nanjing, 9 September 1659 (順治十六年七月二十三): Koxinga's northern expedition up the Yangzi has beaten the Qing at
// Zhenjiang and sat down before Nanjing for a fortnight, his army in camps on the hills outside the walls, expecting the
// city to yield. The Qing garrison sorties: Manchu horse out of a gate at dawn round the flank of Yu Xin's camp, then the
// foot on the hills, and his army, caught strung out, breaks (Gan Hui and Yu Xin killed; Taiwan waiji, Qing shilu). His
// iron men among them, on foot as always, and a few brigandine regulars; most of his army the coast's levies. Against him
// the banners of the city's garrison and the Bayara on horse. In the drawn-up battle here they meet line to line; the
// horse comes round a flank (`wings`), as it did. Nothing in it is set to an outcome: the iron men hold or break as the
// line does (the user's reference, 2026-11-20: in a held line against horse their exchange was good, broken in the open it
// was ruinous).
const NANJING = {
  koxinga: {
    ironMan: { zhanmadao: 5, swordShield: 3 },
    brigandine: { swordShield: 4, spear: 4 },
    garrison: { spear: 8, matchlock: 6, dao: 4 },
  },
  banners: { spear: 10, dao: 4, guandao: 4, manchuBow: 8 },
  bayara: { bayaraLance: 8 },
};

/** Koxinga's army before Nanjing (his iron men in front, the guns behind) and the banners of the city's garrison. */
function nanjingSides(random) {
  const army = [];
  for (const [rank, styles] of Object.entries(NANJING.koxinga)) for (const [style, count] of Object.entries(styles)) for (let index = 0; index < count; index += 1) army.push(mingSoldier(random, style, rank, { people: 'mingSouth' }));
  const red = shootersBehind(army);
  red[0] = { ...red[0], name: 'Gan Hui', leads: true };
  return { red, blue: shootersBehind(company(NANJING.banners, (style) => bannerman(random, style))) };
}

/** `count` men from `make(style)`, for each style. */
function company(styles, make) {
  const men = [];
  for (const [style, count] of Object.entries(styles)) for (let index = 0; index < count; index += 1) men.push(make(style));
  return men;
}

// Cajamarca, 16 November 1532. Pizarro's hundred and sixty-eight Spaniards
// (sixty-two of them horse, a few arquebusiers and two small falconets) hid
// in the long halls round the town's walled square; Atahualpa came in at the
// end of the afternoon on his litter with some five or six thousand of his
// people, by his own order without their arms (a few slings and small maces
// under their tunics, the Spaniards said). At Pizarro's signal Candia's gun
// fired, the trumpets sounded, and horse and foot burst out of the doorways
// on every side crying Santiago; the crowd broke and ran, threw down a stretch
// of the square's wall in the crush, and was cut down in the fields beyond.
// No Spaniard was killed. Atahualpa was dragged from his litter within the
// half hour, his lords holding it up as their arms were cut from them.
// Here at the game's scale: fourteen Spaniards (five of them horse, as the
// horse was a third of Pizarro's men) against fifty-two (MUSTER.cap) of the
// retinue, the same lopsided arms on both sides as there were. What panics
// them is the general morale: their fear of the strength before them (steel,
// armour, horses: ai.js AI.standing), and the shock of a gun or a charging
// horse among people who had never met either (AI.shock, FACTIONS inca
// `strangers`). Nothing here is the level's own but the men, where they
// stand and when the signal comes.
const CAJAMARCA = {
  // Each Spaniard in the order cast, and where he waits (world [x, z], m):
  // Pizarro, two hidalgos and the two arquebusiers (Candia's) at the west end
  // before the ushnu; the horse and the sword-and-buckler men in the doorways
  // of the long halls on the north and south sides. Names from the roll of Cajamarca.
  spanish: [
    ['hidalgo', null, [-14.8, 0], 'Francisco Pizarro'],
    ['hidalgo', null, [-14.8, -1.6], 'Miguel de Estete'],
    ['hidalgo', null, [-14.8, 1.6], 'Juan de Salcedo'],
    ['arquebusier', null, [-15, -3.6], 'Pedro de Candia'],
    ['arquebusier', null, [-15, 3.6], 'Alonso Pérez'],
    ['horse', 'lance', [-11, -9.4], 'Hernando Pizarro'],
    ['rodelero', null, [-7, -9.8], 'Diego de Trujillo'],
    ['horse', 'lance', [-3, -9.4], 'Juan Pizarro'],
    ['rodelero', null, [1, -9.8], 'Pedro Pizarro'],
    ['horse', 'lance', [-11, 9.4], 'Hernando de Soto'],
    ['rodelero', null, [-7, 9.8], 'Juan Ruiz de Arce'],
    ['horse', 'espada', [-3, 9.4], 'Sebastián de Benalcázar'],
    ['rodelero', null, [1, 9.8], 'Pedro Sancho'],
    ['horse', 'espada', [5, 9.4], 'Gonzalo Pizarro'],
  ],
  // The retinue: lords of the Inca's lineage round him, the commons round them;
  // most unarmed, a few with the champi under the tunic.
  inca: { noble: { unskilled: 6, champi: 3 }, commoner: { unskilled: 32, champi: 10 } },
  // The crowd stands round Atahualpa in the square's middle, a little east of
  // it (it came in at the east gate): `middle` [x, z], a man to `room` m² (a
  // packed crowd), `loose` m out of a sunflower's places.
  crowd: { middle: [4, 0], room: 1.1, loose: 0.25 },
  // Every `champiEvery`th of the commons from the middle out is one of the armed (as long as they last).
  champiEvery: 4,
  // The signal (s after the start): Candia's gun; till then the Spaniards are hidden (ai.js springAmbush).
  signal: 5,
};
// The red side faces +x from -x: a man at world [x, z] stands at [back, across] = [-x, -z] of a red layout from front 0; blue's is [x, z].
const cajamarcaLayout = (corner, spots) => spots.map(([x, z]) => (corner === 'red' ? [-x, -z] : [x, z]));
/** The crowd's places round its middle, from the middle out (a sunflower: even, unrowed), world [x, z]. */
function crowdSpots(count, { middle, room }) {
  const golden = Math.PI * (3 - Math.sqrt(5));
  const step = Math.sqrt(room / Math.PI);
  return Array.from({ length: count }, (_, index) => [middle[0] + step * Math.sqrt(index) * Math.cos(index * golden), middle[1] + step * Math.sqrt(index) * Math.sin(index * golden)]);
}
/** Atahualpa's retinue in order from the middle out: he, his lords, the commons with the armed among them. */
function cajamarcaInca(random) {
  const lords = company(CAJAMARCA.inca.noble, (style) => incaMan(random, style, 'noble'));
  const unarmed = company({ unskilled: CAJAMARCA.inca.commoner.unskilled }, (style) => incaMan(random, style, 'commoner'));
  const armed = company({ champi: CAJAMARCA.inca.commoner.champi }, (style) => incaMan(random, style, 'commoner'));
  const commons = [];
  while (unarmed.length || armed.length) commons.push(commons.length % CAJAMARCA.champiEvery === 1 && armed.length ? armed.shift() : unarmed.shift() ?? armed.shift());
  return [atahualpa(random), ...lords, ...commons];
}
/** Pizarro's men, in CAJAMARCA.spanish's order, each by name; Pizarro (about fifty-four) leads. */
function cajamarcaSpaniards(random) {
  return CAJAMARCA.spanish.map(([type, style, , name]) => ({ ...(type === 'horse' ? conquistadorHorseman(random, style) : europeanSoldier(random, type)), name, ...(name === 'Francisco Pizarro' ? { age: 54, leads: true } : {}) }));
}
// The retinue's men: Atahualpa and the rest.
const CAJAMARCA_INCA = 1 + Object.values(CAJAMARCA.inca).reduce((sum, styles) => sum + total(styles), 0);

// Baxemboy, Formosa, 1661: the VOC's musketeers and pikemen from Fort
// Zeelandia against Koxinga's army: his masked "iron men" in scale, his
// regulars in brigandine, garrison troops, and a few Japanese.
const ZEELANDIA = {
  // (Two of the pikemen with the halberd, a sergeant's arm: the user's call, 2026-11-19.)
  dutch: { musketeer: 9, pikeman: 4, halberdier: 2, officer: 3 },
  // About a third of his regulars in iron lamellar with arm guards, units of their own (spears and shields); the rest in
  // the brigandine vest.
  // (The iron men fewer, the garrison troops more: a larger army, most of it of the lower tiers; was 6 iron men and 12
  // garrison men, 30 in all: the user's call, 2026-11-19.)
  // (Fewer of his men against the Dutch, a few iron men and the rest garrison troops: the fight was too one-sided; was 34
  // with brigandine and lamellar regulars: the user's call, 2026-11-19.)
  // (More men, and twice the iron men: the Dutch won every battle after their kit was redrawn; 26 with 6 iron men won 8 of 10
  // over 10 seeds, the dead 114 Dutch to 134 of his: the user's call, 2026-11-23.)
  koxinga: { ironMan: { zhanmadao: 4, swordShield: 2 }, brigandine: {}, lamellar: {}, garrison: { spear: 10, dao: 4, matchlock: 4 }, ronin: { ronin: 2 } },
};

// A wokou raid on the Zhejiang coast, 1550s: rōnin and Chinese sea raiders
// against a garrison with one or two brigandine regulars among it.
// The coast garrisons on paper were a good many (a weisuo's rolls ran to hundreds),
// the raiding bands a few score: here the garrison has the numbers. What it lacks is
// the men: old, underfed and undrilled (peoples.js PEOPLES mingCoast), with a few
// bows and nothing that fires powder. Whether they stand is for the general weighing
// of strength to say (ai.js AI.standing), not for this table.
const WOKOU = {
  // Japanese and Chinese together, as the raids were. The Ming accounts
  // (Zheng Ruozeng's Chouhai tubian, Qi Jiguang's own) describe the raiders
  // as swordsmen first: the long Japanese sword and the great two-handed
  // field sword (the ōdachi) leaping in at a run, the Chinese of the bands
  // with dao and spear. Few guns or bows among them: they came on and cut.
  // The Japanese are rōnin and samurai, masterless swordsmen of the wars at
  // home (the raids' fighting core, as the Ming saw it), in their own armour:
  // they lead the rush, well before the rest (`lead`). No ashigaru: the user's
  // call, 2026-11-09, the men who crossed to raid were the sword class.
  // One band for every wokou battle (the user's call, 2026-11-18: the same raiders at Taizhou, 1561, in the raid of 1554
  // and in 1588): mostly Chinese of the coast with dao and spear, a few rōnin, and one samurai without his helmet
  // (`bareHead`: in what he had, not a lord's harness), as the Ming saw the later bands: Chinese, a stiffening of
  // Japanese swordsmen.
  band: { ronin: { ronin: 3 }, samurai: { katana: 1 }, chinese: { dao: 12, spear: 10 }, bareHead: true },
  // How far (m) the Japanese of the band stand out ahead of the line, and of the Chinese behind them: the swordsmen
  // leap in at a run well ahead (Chouhai tubian: the Japanese in front, the Chinese following on), here about two
  // ranks' depth of open ground. Ahead rather than the Chinese further back: the square has no more room behind.
  lead: 3,
  // A coast garrison of the 1550s: mostly spears and swords, a few bows, no
  // firearms; the weisuo levy in its hemp vests, and a pair of regulars in brigandine.
  garrison: { garrison: { spear: 17, dao: 11, mingBow: 4 }, brigandine: { swordShield: 1, spear: 1 } },
  // One colour to a kind, the dynasty's red, so the two sides read apart
  // across the square (OUTFITS designs: the garrison's red coat, the
  // brigandine's red cloth); the raiders are in what they have.
  design: { garrison: 0, brigandine: 0 },
  // The lines start this far (m) from the middle of the square: open ground
  // between them for the raiders' run in, and for guns to be fired before it arrives.
  front: 8,
};

// The raiders as they come on: a loose crowd, nine abreast; the Japanese in the front ranks `WOKOU.lead` m ahead of the
// line, the rōnin first among them, the Chinese as far again behind them (raidersOrder).
WOKOU.raiders = WOKOU.band;
WOKOU.raid = WOKOU.band;

const WOKOU_RAIDERS_ORDER = { front: WOKOU.front, spacing: 1.3, rowSpacing: 1.6, perRow: 9, loose: 0.5 };
// The garrison drawn up across the square in two long ranks, the bows in a row of their own before them to loose as the raiders come
// on, the spears and dao close behind (the square is too shallow for the usual 4 m: `shootersFront` here 1.5 m).
const WOKOU_GARRISON_ORDER = { front: WOKOU.front, spacing: 1.2, rowSpacing: 1.6, perRow: 15, shootersFront: 1.5, loose: 0.25 };

/**
 * The raiders of a wokou level (`mix`: WOKOU.raiders, Qi's Taizhou band, or
 * WOKOU.raid, the 1554 raid): the Japanese first (the front ranks, filled from
 * one end to the other), the rōnin spread evenly along the first, then the
 * Chinese, in the rows behind (raidersOrder).
 */
function wokouRaiders(random, mix = WOKOU.raiders) {
  const ronin = company(mix.ronin, (style) => roninWarrior(random, style));
  const japanese = company(mix.samurai, (style) => {
    const man = wokouSamurai(random, style);
    return mix.bareHead ? { ...man, outfit: { ...man.outfit, bareHead: true } } : man;
  });
  const every = WOKOU_RAIDERS_ORDER.perRow / ronin.length;
  ronin.forEach((man, index) => japanese.splice(Math.min(japanese.length, Math.floor(index * every + every / 2)), 0, man));
  return [...japanese, ...company(mix.chinese, (style) => wokouRaider(random, style, 'chinese'))];
}

/** The raiders' order for `mix` (wokouRaiders' order of men): the Japanese in rows `WOKOU.lead` m ahead of the line, the Chinese as far behind them. */
function raidersOrder(mix) {
  const { spacing, rowSpacing, perRow } = WOKOU_RAIDERS_ORDER;
  const count = (styles) => Object.values(styles).reduce((sum, men) => sum + men, 0);
  const rows = (men, back) => Array.from({ length: men }, (_, index) => {
    const row = Math.floor(index / perRow);
    const inRow = Math.min(perRow, men - row * perRow);
    return [back + row * rowSpacing, (index % perRow - (inRow - 1) / 2) * spacing];
  });
  const japanese = count(mix.ronin) + count(mix.samurai);
  const behind = (Math.ceil(japanese / perRow) - 1) * rowSpacing;
  return { ...WOKOU_RAIDERS_ORDER, layout: [...rows(japanese, -WOKOU.lead), ...rows(count(mix.chinese), behind)] };
}

// Qi Jiguang's army in the Taizhou campaign, 1561: sea raiders (WOKOU.raiders)
// against the army he had raised in Yiwu from miners and farmers and drilled
// himself: drilled elite infantry, still the miners and farmers he raised, in
// the long studded brigandine with its sleeves (OUTFITS mingEliteInfantry), in the mandarin-duck squad
// (yuanyang zhen) of his Jixiao xinshu, twelve men who fought as one: a
// leader; two shields (the rattan shield and the dao) in front; two langxian
// (the wolf-brush: a long bamboo with its branches left on, to entangle a
// sword and keep a man off) at the shields' shoulders; four spears striking
// past them; and fowling pieces firing past the shields' shoulders at the
// raiders as they come on and while the shields and the wolf-brushes hold
// them at the line. Qi's command is in the drill and the law, not in a man
// on the field: his household guards (jiading), standing idle behind the
// squads, are not drawn up here. What made them win nine battles in a
// month, with a handful of Ming dead against hundreds of raiders, was
// discipline (his law: a squad that let its leader fall, or ran, was put to
// death; drilled until they moved as one), the squad's tactics and years of
// that drill, not better men or much better steel: the raiders here are sea
// raiders as the wokou level's are (a band of 1561, more of them Chinese:
// WOKOU.raiders), and the soldiers' coat has the same issued plates as the
// garrison regulars' vest (outfits.js PLATE_VEST), only carried down the arms.
const QI = {
  // A squad's men as they stand, [style, back, across]: m behind the front
  // (the shields' line), m across from the squad's middle (+ to the squad's
  // right as it faces the enemy). Close order, the front a man every 0.7 m
  // or so (shoulder to shoulder, room to swing the dao): the two shields side
  // by side, the wolf-brushes (WEAPONS langxian) at their outer shoulders, the
  // spears in the shields' files a metre behind them, a second pair behind
  // those; the leader at the back. The fowling pieces stand in the gaps
  // between the files, a clear lane before each past the shoulders of the men
  // in front (physics/ranged.js FIRE_LANE), two ranks of them: the first a
  // metre behind the shields, in the gaps between the shields and the
  // brushes, the second behind it in the gap between the two shields. Each in
  // the middle of his gap as it truly is: a shield (WEAPONS roundShield, 0.3 m
  // across the rim) stands out on its bearer's left arm, and a gun is laid at
  // its gunner's right cheek, so the lanes lie a little to the right of the
  // middle between two men. They fire by ranks while the front holds
  // (formation.js volleyDue).
  squad: [
    ['swordShield', 0, -0.7], ['swordShield', 0, 0.7],
    ['langxian', 0.3, -2.1], ['langxian', 0.3, 2.1],
    ['matchlock', 1.0, -1.65], ['matchlock', 1.0, 1.25], ['matchlock', 1.8, -0.25],
    ['spear', 1.0, -0.7], ['spear', 1.0, 0.7], ['spear', 1.9, -0.7], ['spear', 1.9, 0.7],
    ['dao', 2.6, 0.25],
  ],
  // Squads side by side, this far (m) between their middles: the brushes of the two a gap of 0.7 m apart.
  squads: 2,
  squadWidth: 4.9,
  // One colour to a kind: his squad men in his elite infantry's coat, the olive of the reference photograph, bound dark
  // (OUTFITS mingEliteInfantry design 0, 2026-11-15, in place of the dark coat bound in red; the coat chosen 2026-11-10 in
  // place of the red-laced iron lamellar: its sleeves of plates and the steel tube on the front forearm guarding the arms
  // the sleeveless vest left bare to the wokou's long swords), and the iron lamellar laced in crimson for the guards of
  // his household (OUTFITS mingElite's level design: the setup screen's, ARMIES.qi).
  design: { eliteInfantry: 0, elite: 5 },
};

/** The mandarin-duck squad as Qi drilled it ([style, back, across] a man): the story's southern squads stand so (src/story/battles). */
export const MANDARIN_DUCK = QI.squad;

// How Qi's squads move and fight (formation.js drill): they stand and receive the raiders' rush, and
// do not run at them (`advance` false); each man of a squad goes for a raider come near his place (`squad`), not the front rank only;
// the fowling pieces behind the shields hold their fire until the raiders are within the range the gun carries true
// (`holdFire`: formation.js DRILL.holdFire), then fire by ranks past the shields' shoulders, loading and firing again
// while the front holds the raiders at the line; a gunner draws his dao only for a raider through to him.
const QI_DRILL = { advance: false, squad: true, holdFire: true };
// Qi's army's discipline (ai.js AI.morale): his law, and a year of drill.
const QI_DISCIPLINE = 1;

// Qi's trench. His Jixiao xinshu rings a camp with a ditch and its rampart, and his men dug in where they were to
// stand: a trench across the square before the squads, from the shops on its north side to the canal's embankment (so
// there is no way round it: the first and last points' z, the square's edges, props/jiangnan.js JIANGNAN_PLAN), the spoil
// thrown up on the squads' side into a bank. Not an engineer's work dug overnight (Cerignola's ditch, 1.2 m down behind a
// bank of 0.7) but what a few score men with spades dig through a town's paving in the hour or two before the raiders
// come: a ditch some 0.7 m down and a metre and a half across at the top, its sides fallen in to slopes (loose fill
// stands at about 35-45 degrees; the bottom half a metre wide), and the spoil heaped behind it into a low bank of about
// 0.35 m (`profile`: the ground's height by the metre across it, toward the Ming; the bank's earth is the ditch's, less
// what was spread behind it and the slabs prised up and stacked). Dug by many hands, each man's stretch his own, it
// does not run true: its line wanders a few tenths of a metre either way and it is dug a little deeper here, a
// little wider there (`points`: [z, x off the line, deep, wide], each the profile's heights × deep and offsets ×
// wide at that point). It does not stop a man (FIELDWORKS.climb: he goes down into it and up the bank at a
// scramble) but it takes the run out of a rush at the squads' feet, the guns firing as it comes to it (QI_DRILL),
// the squads waiting at the top. The Ming do not sally across it (formation `drill` advance false: they hold their
// places), so it has no gaps. The bank's back foot stands `before` m short of the shields' line, so the squads' places
// are on level ground, and the slabs are lifted `apron` m either side of what was dug (render.js leaves that unpaved).
const QI_TRENCH = {
  before: 0.8,
  apron: 0.3,
  profile: [[-1.25, 0], [-0.75, -0.65], [-0.25, -0.7], [0.2, 0.3], [0.85, 0.35], [1.5, 0]],
  points: [[-15.5, 0.3, 0.9, 1], [-10.2, -0.2, 1.1, 1.15], [-4.6, 0.35, 0.95, 0.9], [0.6, -0.3, 1.05, 1.05], [6.1, 0.1, 0.85, 1.1], [11.8, 0.4, 1, 0.92]],
};

/**
 * Qi's trench where the battle draws the squads' front (the shields' line) to (`frontAt`, m along x): its points moved so that the furthest
 * back of its bank's foot is QI_TRENCH.before m short of it.
 */
function qiTrench(frontAt) {
  const { profile, points, before, apron } = QI_TRENCH;
  const back = profile[profile.length - 1][0];
  const line = frontAt - before - Math.max(...points.map(([, off, , wide]) => off + back * wide));
  return { ditches: [{ points: points.map(([z, off, deep, wide]) => [line + off, z, deep, wide]), profile, apron }] };
}

// Without the squads' arms (qiJiguangLevel `weapons` off, for measuring): the
// same men armed as the coast garrison was (WOKOU.garrison's spears and dao,
// a few shields, no guns), in the same proportions.
const QI_UNARMED_MIX = ['spear', 'dao', 'spear', 'dao', 'spear', 'spear', 'dao', 'spear', 'dao', 'spear', 'swordShield', 'spear'];

/**
 * Qi Jiguang's army: its squads, and where each man stands (a formation
 * `layout`). `weapons` false: the squads armed as the garrison was
 * (QI_UNARMED_MIX), for measuring what the arms did.
 */
function qiArmy(random, { weapons = true } = {}) {
  const men = [];
  const layout = [];
  for (let squad = 0; squad < QI.squads; squad += 1) {
    const middle = (squad - (QI.squads - 1) / 2) * QI.squadWidth;
    for (const [index, [style, back, across]] of QI.squad.entries()) {
      men.push(mingSoldier(random, weapons ? style : QI_UNARMED_MIX[index], 'eliteInfantry', { people: MING_PEOPLE.qi, design: QI.design.eliteInfantry }));
      layout.push([back, middle + across]);
    }
  }
  return { men, layout };
}

/**
 * Qi Jiguang's level, with each of what won it (`levers`) or without, to
 * measure what each did (tools/levels.js `qiJiguang:morale,tactics`): the same
 * raiders and the same men in the same armour throughout.
 * - `morale`: Qi's discipline (world.discipline; ai.js AI.morale), or none (the garrison's);
 * - `tactics`: the squads drawn up and drilled as squads (formation `layout`
 *   and `drill`: places kept, the guns firing by ranks, the wounded relieved,
 *   several on one), or a crowd in rows as the garrison stood;
 * - `weapons`: the squad's arms (shields, spears, fowling pieces), or the garrison's;
 * - `trench`: the ditch and bank across the square before the squads (QI_TRENCH), or open ground.
 */
export function qiJiguangLevel({ morale = true, tactics = true, weapons = true, trench = true } = {}) {
  const drawnUp = tactics
    ? { front: WOKOU.front, layout: qiArmy(() => 0.5, { weapons }).layout, loose: 0.1, drill: QI_DRILL }
    : { front: WOKOU.front, spacing: 1.2, rowSpacing: 1.6, perRow: 8, loose: 0.25 };
  // The trench is dug before the squads where the battle draws them (SPREAD: the lines start further apart than a level's
  // own numbers put them, the works are not moved with them), the bank's back foot `before` m short of the shields.
  const frontAt = WOKOU.front * apartScale({ red: WOKOU.front, blue: WOKOU.front }, { scene: 'jiangnan', arena: { halfX: 14 } });
  const works = trench ? qiTrench(frontAt) : null;
  return {
    title: "Qi Jiguang's army",
    place: 'Taizhou, Zhejiang · 1561',
    blurb: { en: "The same raiders, the same kind of town, seven years on. General Qi Jiguang's army of Yiwu miners and farmers, drilled daily for years under his law until they fought as one, elite infantry now, though no one would have called them gentlemen: in long studded brigandine to the knee and down both arms, a steel guard on the forearm held out to the enemy, in close-ordered mandarin-duck squads of twelve — shields in front, the wolf-brush bamboos thrust in the raiders' faces, spears past them, and the fowling pieces in two ranks behind the shields, holding their fire until the raiders are close, then firing by ranks past the shields' shoulders while the front holds the raiders at the line.", zh: '还是那帮倭寇，还是那样的江南小城，隔了七年。戚继光招的是义乌的矿徒和庄稼汉，拿军法天天操，操了几年，操到能当一个人使——如今是精兵了，虽然没人把他们当体面人：布面甲长过膝，两袖也钉着甲，迎敌的前臂上一截钢护臂，十二人一队，结鸳鸯阵——藤牌在前，狼筅迎着倭寇的脸捅，长枪从筅后递出；两排鸟铳伏在牌后，不到跟前不放，到了跟前，贴着牌肩一排一排打，前排把人死死钉在阵线上。' },
    scene: 'jiangnan',
    weather: { fog: WEATHER_MIST.wokou, sky: 0.75, pale: 0.7, mistLine: [-1, 7], sun: 0.85 },
    arena: { halfX: 14, halfZ: 9, ...(works ? { works } : {}) },
    camera: { yaw: -0.5, pitch: 0.42, distance: 15, maxDistance: 19 },
    roster: { en: `Twenty-six raiders · ${QI.squads} squads of twelve`, zh: `倭寇二十六人 · 鸳鸯阵${QI.squads}队，每队十二人` },
    // Each man where his squad puts him; the squads drilled as a whole (formation.js), under Qi's discipline (ai.js AI.morale).
    formation: { red: raidersOrder(WOKOU.raiders), blue: { ...drawnUp, discipline: morale ? QI_DISCIPLINE : 0 } },
    cast: (random) => ({ red: wokouRaiders(random), blue: qiArmy(random, { weapons }).men }),
    // The armies its sides may be set up from (ARMIES; muster.js).
    armies: { red: ['raiders'], blue: ['qi'] },
    fighters: [],
  };
}

// ---- The horse peoples: Mobei (119 BC), Carrhae (53 BC), the Catalaunian Plains (451) ----
// Battles of foot against horse archers, on open plains: the floors wide and long
// for riders who shoot, wheel off and come back (riding.js skirmish), the armies
// drawn up where the levels put them (`spread` 1: not drawn further apart, the
// gaps already a horse archer's range).

// A mass of horse archers as it comes onto the field: open order, a horse's length and more between
// riders (m) and between their rows, each a little off his place; packed closer, the first wheel throws
// them into each other.
const RIDERS_LOOSE = { spacing: 5, rowSpacing: 6, loose: 0.9 };

/**
 * Places in a block (`layout` entries, [back, across]: m behind the front, m
 * across), `perRow` abreast `spacing` m apart, rows `rowSpacing` m behind each
 * other, its first row `back` m behind the front and centred `across` m off the
 * middle: as many as `count`.
 */
function block(count, { back = 0, across = 0, perRow, spacing, rowSpacing }) {
  return Array.from({ length: count }, (_, index) => {
    const row = Math.floor(index / perRow);
    const inRow = Math.min(perRow, count - row * perRow);
    return [back + row * rowSpacing, across + ((index % perRow) - (inRow - 1) / 2) * spacing];
  });
}

/**
 * A hollow square (the agmen quadratum, Crassus's plinthion at Carrhae: Plutarch,
 * Crassus 23), as many rings deep as `sides` has: each ring a square of `n` men
 * to a side, `spacing` m apart, all about the one middle (so a ring of fewer a
 * side stands inside the one before). Places [back, across] from the outer
 * ring's front side, round each ring from its front left corner (front, right
 * side, rear, left side): 4·(n − 1) men to a ring of n a side.
 */
function hollowSquare({ sides, spacing }) {
  const middle = ((sides[0] - 1) * spacing) / 2;
  const places = [];
  for (const n of sides) {
    const half = ((n - 1) * spacing) / 2;
    for (let t = 0; t < 4 * (n - 1); t += 1) {
      const along = (t % (n - 1)) * spacing - half;
      places.push([[middle - half, along], [middle + along, half], [middle + half, -along], [middle - along, -half]][Math.floor(t / (n - 1))]);
    }
  }
  return places;
}

// Mobei, 119 BC. Wei Qing crossed the Gobi with fifty thousand horse and met the
// chanyu Yizhixie's army on its northern edge. He ringed his wagons (the
// wugang che, hide-covered) into a laager and shot from it with the crossbow
// (the nu: a trigger, a bronze lock, a bolt that went through felt and leather
// at a hundred paces), sent his horse out against the Xiongnu's, fought until
// dusk and a sandstorm, and sent wings round both flanks: the chanyu broke away
// north with a few hundred, and the Han took or killed nineteen thousand
// (Shiji 111). Wei Qing's own column met the chanyu's main body; Huo Qubing's,
// all horse, rode further east. Here: Wei Qing's foot at the floor's end (no
// wagons are drawn: the Han stand on the open Gobi), a front of dao-and-shield
// men in iron lamellar with the crossbowmen in the intervals behind them,
// shooting through the gaps between the shields; on both flanks his horse, the
// armoured lancers with the long spear first, then sabre and bow; against them
// the Xiongnu, every man of them a horse archer in felt and leather, a few with
// the spear.
const MOBEI = {
  // The foot: a front of shields, each before a gap in the crossbowmen's rank one row behind (checkered, so every
  // crossbow has a lane between the shields), `interval` m from man to man in each rank.
  shield: 9,
  crossbow: 10,
  interval: 1.9,
  // The horse, nearly half the side (Mobei was fought by cavalry armies): the lancers in the wings' front ranks.
  lancer: 8,
  horse: { dao: 3, steppeBow: 4 },
  xiongnu: { steppeBow: 32, spear: 3 },
  arena: { halfX: 60, halfZ: 38 },
  // The crossbowmen's front this far (m) from the middle, ten to a rank; the Xiongnu's first riders this far on the other side.
  hanFront: 52,
  xiongnuFront: 20,
};

// The Catalaunian Plains, 451. Aetius's Romans and Theoderic's Visigoths (with
// the Alans) against Attila's Huns and his Germanic subjects, the Ostrogoths and
// Gepids; fought over a ridge from the afternoon into the night. Theoderic fell;
// his son Thorismund's horse came down off the heights on the Huns; Attila drew
// back into his wagon laager and the next days left Gaul (Jordanes, Getica
// 36–41): a bloody day without a rout, held by the Romans and Goths. Here: the
// late Roman foot in mail with the oval shield and spear, holding (their kit's
// drill), the Visigoths beside them, and a troop of Visigoth horse on the flank;
// against Hun horse archers and a few of Attila's nobles, and behind them the
// greater part of his army, the Ostrogoth and Gepid foot (Jordanes has the subject
// peoples on both wings and the Huns, the smaller part, in the centre).
const CATALAUNIAN = {
  // The Roman foot (spear and spatha), and its archers on its flank (sagittarii: the late Roman army shot the
  // composite bow it had taken from the steppe).
  romans: { spearOval: 8, spathaOval: 4 },
  archers: { steppeBow: 6 },
  visigoths: { spearRound: 6, spathaRound: 5 },
  visigothHorse: { spear: 3, spatha: 3 },
  huns: { rider: { steppeBow: 8 }, noble: { steppeBow: 2, spatha: 1 } },
  germans: { spearRound: 14, spathaRound: 10 },
  arena: { halfX: 58, halfZ: 38 },
  // (20 until 2026-11-27: the lines start half as far apart again, the floor's 58 m room enough.)
  front: 30,
};

// Carrhae, June 53 BC. Crassus's seven legions and four thousand horse, marching
// across the plain near Harran, were met by Surena's ten thousand horsemen: a
// thousand cataphracts and nine thousand horse archers, and a train of a thousand
// camels laden with arrows. Crassus formed a hollow square; the archers rode round
// it and shot, and the arrows never ran out; his son Publius broke out with his
// Gallic horse and eight cohorts and was cut off by the cataphracts and killed;
// the square stood under the arrows until dark and then broke (Plutarch, Crassus
// 23–27). Here: the legion of the Republic in a tight square, two ranks deep, the
// Gallic horse on its flanks; against horse archers with their camel train behind
// them (`train`: the floor's end, where render.js draws the camels) and a few cataphracts.
const CARRHAE = {
  legionaries: 40,
  gauls: { spear: 3, longsword: 2 },
  parthians: { archer: { steppeBow: 21 }, cataphract: { kontos: 3 } },
  arena: { halfX: 60, halfZ: 40 },
  // The square two deep: a ring of seven a side and, a pace within it, one of five; a pace and a quarter apart (the scutum's width and an elbow's room).
  square: { sides: [7, 5], spacing: 1.25 },
  // Crassus's square stood under the arrows (it marched on only at night, in retreat): it holds its ground, shields locked.
  drill: { advance: false, square: true },
  // (12 and 24 until 2026-11-27: half as far apart again, inside the floor as it was.)
  romanFront: 18,
  parthianFront: 36,
  // The camels this far (m) in from the Parthians' end of the floor (on its middle line).
  train: { back: 3 },
  // The horse held: Publius's Gauls on the square's flanks, Surena's cataphracts (only they: `styles`) behind his
  // archers' flanks; each goes when the other side's horse comes near it or it is struck (formation.js WINGS alarm),
  // and not before `by` s otherwise: Surena kept his heavy horse for the Romans who came out of the square.
  wings: { red: { back: 0, by: 120 }, blue: { styles: ['kontos'], back: 2, by: 120 } },
};

// Koxinga's army is given no discipline of its own: what holds it on the sand is what the men see
// (ai.js standingFear): his iron men and regulars outmatch the Dutch line man for man, and steady the rest.

// Rhodes, 24 September 1522: Süleyman's general assault on the breaches.
// The Knights of St John in plate, their sergeants and gunners, hold the
// Bastion of Aragon against Janissaries, azaps and heavy men in mail-and-plate.
const RHODES = {
  hospitallers: { knight: { longsword: 6, warhammer: 2 }, sergeant: { spear: 4, matchlock: 3 } },
  // The whole army was a hundred thousand, but a breach is narrow: these are the men of one wave who reach the defenders.
  // (Over three to each of the Order's men, fifty in the wave; was 17, then 42: the user's calls, 2026-11-23 and 2026-11-30.)
  // Most of a wave the azaps: levied peasant foot, a tunic and an iron cap, the spear or the bow, the kılıç at the belt,
  // sent at the breaches first and spent there as the sultans' assaults spent them (at Rhodes as at Constantinople); a
  // smaller core of Janissaries and heavy men in mail-and-plate behind and among them. (Two in three azaps; was seventeen
  // azaps, eighteen Janissaries and seven heavy men: the user's call, 2026-11-30.)
  ottomans: { heavy: { maceShield: 3, kilijShield: 1 }, janissary: { yatagan: 7, matchlock: 5 }, azap: { spear: 21, steppeBow: 13 } },
  // The breach (as Malta's, `breachWorks`): the curtain's line at `x`, broken for `gap` m (the Bastion of Aragon's breach was
  // wider than Senglea's: the Ottoman mines had brought down a stretch of it), the stubs `height` m high. The same line as
  // Malta's, so the place's curtain (props/hospitaller.js HOSPITALLER_PLAN.line) carries on from them either way.
  breach: { x: -3.5, gap: 8, height: 4.5 },
};

/**
 * The armies a battle's sides can be set up from (muster.js: the player's own
 * composition), one to a people at a time: the kinds of men a level's own
 * sides are drawn from, and the others of the same people and period the
 * game has (the garrison men beside the Ming regulars at Pyongyang, the bow
 * among the Maidstone commons, a samurai's horse for the Japanese); none from
 * another age (no gun before the matchlock came, no horse where the people had
 * none). A level names its sides' armies (`armies: { red, blue }`).
 * Each army's `ranks`: a `label`; the outfit `kinds` its men wear and whether
 * they ride (`mounted`), by which a level's own men are known as its; the
 * `styles` they fight in (the first the usual); and `make(random, style)`, a
 * man of it, made as the level's own cast makes him (so a set-up army's men are
 * built, dressed and fed as the level's are). `same`: a style the maker may
 * turn into another (a rōnin swordsman fights with both swords, nitō).
 */
const MING_PEOPLE = { pyongyang: 'ming', koxinga: 'mingSouth', coast: 'mingCoast', qi: 'qi' };
const mingRank = (rank, people, design = null) => (random, style) => mingSoldier(random, style, rank, { people, design });
// The banners' ranks: the banner men in the eight colours on foot, the Bayara of the guard on horse.
const bannerRank = (rank, mounted = false) => (random, style) => bannerman(random, style, rank, { mounted });
// `weights`: how often a random army (randomarmy.js) arms a man of the rank with each style (a style not named, once). The
// katana was a samurai's sidearm, rarely his main weapon on a battlefield: most fought with the yari or the naginata, some
// with the bow, a few with the kanabō (the user's call, 2026-11-28). (The set battle's own men, SEKIGAHARA_SIDE, are as they were.)
const sengokuArmy = (side) => ({
  ranks: {
    samurai: { label: 'Samurai', kinds: ['samurai', 'samuraiTosei'], styles: ['katana', 'naginata', 'yari', 'archerYumi', 'kanabo'], weights: { yari: 5, naginata: 3, archerYumi: 1.5, katana: 0.8, kanabo: 0.5 }, make: (random, style) => sengokuWarrior(random, side, style, 'samurai') },
    ashigaru: { label: 'Ashigaru', kinds: ['ashigaru'], styles: ['yari', 'archerYumi', 'matchlock', 'katana', 'naginata'], weights: { yari: 8, matchlock: 4, archerYumi: 2.5, naginata: 0.5, katana: 0.3 }, make: (random, style) => sengokuWarrior(random, side, style, 'ashigaru') },
    horse: { label: 'Mounted samurai', kinds: ['samurai', 'samuraiTosei'], mounted: true, styles: ['yari', 'katana', 'archerYumi'], weights: { yari: 4, archerYumi: 2, katana: 0.4 }, make: (random, style) => samuraiHorseman(random, side, style) },
  },
});
// A sea raider wears whatever he has (cast.js WOKOU_KIT): any of these.
const RAIDER_KINDS = ['wokou', 'wokouArmoured', 'ashigaru', 'samurai'];

export const ARMIES = {
  legion: {
    label: 'The legion',
    ranks: {
      legionary: { label: 'Legionary', kinds: ['legionary'], styles: ['legionary'], make: (random) => drilledSoldier(PRESETS.legionary, random) },
      centurion: { label: 'Centurion', kinds: ['centurion'], styles: ['centurion'], make: (random) => drilledSoldier(PRESETS.centurion, random) },
      ala: { label: 'Auxiliary horse', kinds: ['romanAuxiliary'], mounted: true, styles: ['longsword', 'spear'], make: (random, style) => romanHorseman(random, style) },
    },
  },
  han: {
    label: 'The Han army',
    ranks: {
      crossbow: { label: 'Crossbowman', kinds: ['hanSoldier'], styles: ['nu'], make: (random) => drilledSoldier(PRESETS.hanCrossbow, random) },
      // The dao-and-shield men who stood before the crossbows (cast.js hanShieldman).
      shield: { label: 'Shield bearer', kinds: ['hanSoldier'], styles: ['hanDaoShield'], make: (random) => hanShieldman(random) },
      horse: { label: 'Han horse', kinds: ['hanCavalry'], mounted: true, styles: ['dao', 'spear', 'steppeBow'], make: (random, style) => hanHorseman(random, style) },
      // The armoured horse with the long spear (STYLES.hanLance), driven home at the gallop.
      lancer: { label: 'Armoured lancer', kinds: ['hanCavalry'], mounted: true, styles: ['hanLance'], make: (random) => hanHorseman(random, 'hanLance') },
    },
  },
  lords: {
    label: 'The lords and their men',
    ranks: {
      knight: { label: 'Knight, mounted', kinds: ['knight'], mounted: true, styles: ['longsword', 'warhammer'], make: (random, style) => mountedKnight(random, style) },
      knightFoot: { label: 'Knight', kinds: ['knight'], styles: ['longsword', 'warhammer'], make: (random, style) => nobleKnight(random, style) },
      foot: { label: 'Foot soldier', kinds: ['footman'], styles: ['spear', 'bow', 'longsword'], make: (random, style) => footSoldier(random, style) },
    },
  },
  commons: {
    label: 'The commons',
    // The rising of 1381: villagers with the fork and the spear, and the longbow every Englishman was bound to practise with.
    ranks: { rebel: { label: 'Rebel', kinds: ['commoner'], styles: ['pitchfork', 'spear', 'bow'], make: (random, style) => normaliseInputs({ ...rebel(random), style }) } },
  },
  east: { label: 'The East', ...sengokuArmy(SEKIGAHARA_EAST) },
  west: { label: 'The West', ...sengokuArmy(SEKIGAHARA_WEST) },
  ming: {
    label: 'The Ming army',
    ranks: {
      elite: { label: 'Elite', kinds: ['mingElite'], styles: ['guandao', 'matchlock', 'threeEyed', 'swordShield'], make: mingRank('elite', MING_PEOPLE.pyongyang) },
      brigandine: { label: 'Brigandine', kinds: ['mingBrigandine'], styles: ['swordShield', 'spear', 'matchlock'], make: mingRank('brigandine', MING_PEOPLE.pyongyang) },
      garrison: { label: 'Garrison', kinds: ['mingGarrison'], styles: ['spear', 'dao', 'matchlock'], make: mingRank('garrison', MING_PEOPLE.pyongyang) },
      eliteInfantry: { label: 'Southern infantry', kinds: ['mingEliteInfantry'], styles: ['langxian', 'swordShield', 'matchlock', 'spear'], make: mingRank('eliteInfantry', 'qi', 0) },
      horse: { label: 'Liaodong horse', kinds: ['mingIronLamellar'], mounted: true, styles: ['dao', 'spear', 'threeEyed'], make: (random, style) => mingHorseman(random, style) },
    },
  },
  banners: {
    label: 'The Eight Banners',
    ranks: {
      banner: { label: 'Banner man', kinds: ['bannerArmour'], styles: ['spear', 'manchuBow', 'dao', 'guandao'], make: bannerRank('banner') },
      bayara: { label: 'Bayara, mounted', kinds: ['bayara'], mounted: true, styles: ['bayaraLance', 'bayaraBow', 'spear', 'dao'], make: bannerRank('bayara', true) },
      bayaraFoot: { label: 'Bayara', kinds: ['bayara'], styles: ['bayaraLance', 'bayaraBow', 'spear', 'dao'], make: bannerRank('bayara') },
    },
  },
  spanish: {
    label: 'The Spaniards',
    ranks: {
      hidalgo: { label: 'Hidalgo', kinds: ['conquistadorPlate'], styles: ['espada'], make: (random) => europeanSoldier(random, 'hidalgo') },
      rodelero: { label: 'Rodelero', kinds: ['conquistadorQuilted'], styles: ['espadaRodela'], make: (random) => europeanSoldier(random, 'rodelero') },
      arquebusier: { label: 'Arquebusier', kinds: ['conquistadorQuilted'], styles: ['matchlock'], make: (random) => europeanSoldier(random, 'arquebusier') },
      horse: { label: 'Jinete', kinds: ['conquistadorPlate'], mounted: true, styles: ['lance', 'espada'], make: (random, style) => conquistadorHorseman(random, style) },
    },
  },
  inca: {
    label: "Atahualpa's retinue",
    // No horse, no steel, no gun: the commons and the lords of 1532, unarmed or with the champi (the sling is not in the game).
    ranks: {
      lord: { label: 'Lord', kinds: ['incaNoble'], styles: ['unskilled', 'champi'], make: (random, style) => incaMan(random, style, 'noble') },
      commoner: { label: 'Attendant', kinds: ['incaUncu'], styles: ['unskilled', 'champi'], make: (random, style) => incaMan(random, style, 'commoner') },
    },
  },
  dutch: {
    label: 'The VOC',
    ranks: {
      musketeer: { label: 'Musketeer', kinds: ['conquistadorQuilted'], styles: ['matchlock'], make: (random) => europeanSoldier(random, 'musketeer') },
      pikeman: { label: 'Pikeman', kinds: ['conquistadorPlate'], styles: ['spear', 'halberd'], make: (random, style) => europeanSoldier(random, style === 'halberd' ? 'halberdier' : 'pikeman') },
      officer: { label: 'Officer', kinds: ['conquistadorPlate'], styles: ['espada'], make: (random) => europeanSoldier(random, 'officer') },
    },
  },
  koxinga: {
    label: "Koxinga's army",
    ranks: {
      // His iron men (OUTFITS ironMan: their own scale, Japanese limb pieces and iron faces).
      ironMan: { label: 'Iron man', kinds: ['ironMan'], styles: ['zhanmadao', 'swordShield'], make: mingRank('ironMan', MING_PEOPLE.koxinga) },
      brigandine: { label: 'Brigandine', kinds: ['mingBrigandine'], designs: [0, 1, 2], styles: ['swordShield', 'spear', 'matchlock'], make: mingRank('brigandine', MING_PEOPLE.koxinga) },
      lamellar: { label: 'Iron lamellar', kinds: ['mingBrigandine'], designs: [3, 4], styles: ['spear', 'swordShield'], make: mingRank('brigandine', MING_PEOPLE.koxinga, 3) },
      garrison: { label: 'Garrison', kinds: ['mingGarrison'], styles: ['spear', 'dao', 'matchlock'], make: mingRank('garrison', MING_PEOPLE.koxinga) },
      ronin: { label: 'Rōnin', kinds: ['ronin'], styles: ['ronin'], same: { nito: 'ronin' }, make: (random, style) => roninWarrior(random, style) },
    },
  },
  hospitallers: {
    label: 'The Order of St John',
    ranks: {
      knight: { label: 'Knight', kinds: ['knight'], styles: ['longsword', 'warhammer'], make: (random, style) => hospitaller(random, style, 'knight') },
      sergeant: { label: 'Sergeant', kinds: ['footman'], styles: ['spear', 'matchlock'], make: (random, style) => hospitaller(random, style, 'sergeant') },
    },
  },
  ottomans: {
    label: 'The Ottomans',
    ranks: {
      heavy: { label: 'Heavy', kinds: ['ottomanHeavy'], styles: ['maceShield', 'kilijShield'], make: (random, style) => ottomanSoldier(random, style, 'heavy') },
      janissary: { label: 'Janissary', kinds: ['janissary'], styles: ['yatagan', 'matchlock'], make: (random, style) => ottomanSoldier(random, style, 'janissary') },
      azap: { label: 'Azap', kinds: ['azap'], styles: ['spear', 'steppeBow'], make: (random, style) => ottomanSoldier(random, style, 'azap') },
    },
  },
  raiders: {
    label: 'The wokou',
    ranks: {
      ronin: { label: 'Rōnin', kinds: ['ronin'], styles: ['ronin'], same: { nito: 'ronin' }, make: (random, style) => roninWarrior(random, style) },
      // (The raiders' long swords were their terror, the ōdachi and the katana: still, most carried the polearm.)
      samurai: { label: 'Samurai', kinds: ['samurai', 'samuraiTosei'], styles: ['katana', 'odachi', 'yari', 'naginata'], weights: { yari: 2.5, naginata: 2.5, odachi: 1.5, katana: 0.8 }, make: (random, style) => wokouSamurai(random, style) },
      japanese: { label: 'Japanese raider', kinds: RAIDER_KINDS, styles: ['katana', 'odachi', 'naginata', 'archerYumi'], weights: { naginata: 2.5, archerYumi: 1.5, odachi: 1, katana: 0.8 }, make: (random, style) => wokouRaider(random, style, 'japanese') },
      chinese: { label: 'Chinese raider', kinds: ['wokou', 'wokouArmoured'], styles: ['dao', 'spear', 'matchlock'], make: (random, style) => wokouRaider(random, style, 'chinese') },
    },
  },
  coast: {
    label: 'The coast garrison',
    ranks: {
      garrison: { label: 'Garrison', kinds: ['mingGarrison'], styles: ['spear', 'dao', 'mingBow'], make: mingRank('garrison', MING_PEOPLE.coast, WOKOU.design.garrison) },
      brigandine: { label: 'Brigandine', kinds: ['mingBrigandine'], styles: ['swordShield', 'spear', 'mingBow'], make: mingRank('brigandine', MING_PEOPLE.coast, WOKOU.design.brigandine) },
    },
  },
  qi: {
    label: "Qi Jiguang's army",
    // His law and his drill go with his men wherever they are set up (muster.js armyDiscipline): QI_DISCIPLINE.
    discipline: QI_DISCIPLINE,
    ranks: {
      // His squads' men (the mandarin-duck squad's arms), all in the elite infantry's kit; their own arms the gun and the brush.
      eliteInfantry: { label: 'Elite infantry', kinds: ['mingEliteInfantry'], styles: ['matchlock', 'langxian', 'swordShield', 'spear', 'dao'], make: mingRank('eliteInfantry', MING_PEOPLE.qi, QI.design.eliteInfantry) },
      elite: { label: 'Guard', kinds: ['mingElite'], styles: ['guandao', 'swordShield', 'spear'], make: mingRank('elite', MING_PEOPLE.qi, QI.design.elite) },
    },
  },
  swat: {
    label: 'SWAT',
    ranks: { officer: { label: 'Officer', kinds: ['swat'], styles: ['handgun', 'baton'], make: (random, style) => swatOfficer(random, style) } },
  },
  // Modern infantry: riflemen with the M4, each carrying one frag grenade (outfits.js infantry).
  infantry: {
    label: 'Infantry',
    ranks: { rifleman: { label: 'Rifleman', kinds: ['infantry'], styles: ['rifle'], make: (random) => infantrySoldier(random) } },
  },
  yakuza: {
    label: 'The yakuza',
    ranks: { soldier: { label: 'Yakuza', kinds: ['yakuza'], styles: ['knife', 'katana', 'handgun'], make: (random, style) => yakuza(random, style) } },
  },
  // ---- The horse peoples and the armies that met them (Mobei, Carrhae, the Catalaunian Plains) ----
  xiongnu: {
    label: 'The Xiongnu',
    ranks: { rider: { label: 'Xiongnu horseman', kinds: ['xiongnu'], mounted: true, styles: ['steppeBow', 'spear'], make: (random, style) => xiongnuRider(random, style) } },
  },
  crassus: {
    label: "Crassus's army",
    ranks: {
      legionary: { label: 'Legionary', kinds: ['republicanLegionary'], styles: ['legionary'], make: (random) => republicanLegionary(random) },
      gauls: { label: 'Gallic horse', kinds: ['romanAuxiliary'], mounted: true, styles: ['spear', 'longsword'], make: (random, style) => gallicHorseman(random, style) },
    },
  },
  parthians: {
    label: "Surena's army",
    ranks: {
      archer: { label: 'Horse archer', kinds: ['parthianArcher'], mounted: true, styles: ['steppeBow'], make: (random, style) => parthianRider(random, style, 'archer') },
      cataphract: { label: 'Cataphract', kinds: ['cataphract'], mounted: true, styles: ['kontos', 'spatha'], make: (random, style) => parthianRider(random, style, 'cataphract') },
    },
  },
  lateRome: {
    label: "Aetius's Romans",
    ranks: { soldier: { label: 'Late Roman foot', kinds: ['lateRoman'], styles: ['spearOval', 'spathaOval', 'steppeBow'], make: (random, style) => lateRomanSoldier(random, style) } },
  },
  visigoths: {
    label: 'The Visigoths',
    ranks: {
      warrior: { label: 'Visigoth', kinds: ['goth'], styles: ['spearRound', 'spathaRound'], make: (random, style) => gothWarrior(random, style) },
      noble: { label: 'Visigoth noble', kinds: ['gothNoble'], styles: ['spathaRound', 'spearRound'], make: (random, style) => gothWarrior(random, style, 'noble') },
      horse: { label: 'Visigoth horse', kinds: ['gothNoble'], mounted: true, styles: ['spear', 'spatha'], make: (random, style) => gothWarrior(random, style, 'noble', { mounted: true }) },
    },
  },
  huns: {
    label: 'The Huns',
    ranks: {
      rider: { label: 'Hun horse archer', kinds: ['hun'], mounted: true, styles: ['steppeBow', 'spatha'], make: (random, style) => hunRider(random, style) },
      noble: { label: "Attila's noble", kinds: ['hunNoble'], mounted: true, styles: ['steppeBow', 'spatha'], make: (random, style) => hunRider(random, style, 'noble') },
    },
  },
  // Attila's Germanic subjects, the Ostrogoths and Gepids, on foot.
  germans: {
    label: 'Ostrogoths and Gepids',
    ranks: { warrior: { label: 'Ostrogoth or Gepid', kinds: ['goth'], styles: ['spearRound', 'spathaRound'], make: (random, style) => gothWarrior(random, style) } },
  },
};

/**
 * Wings of horse. A battle map that history had cavalry in (`wings` on its
 * scenario) is played on a wider floor with a wing of horsemen to a side, in
 * the kit of the time, on the flanks of the foot line: they wait there
 * (formation.js) and charge the enemy's flank and shooters when the foot lines
 * close. A scenario's own `arena`, `formation` and `cast` are the line of
 * battle on foot (the sandbox's fixtures, and the fingerprint's: tools/fingerprint.js);
 * `battleOf` joins the wings to them:
 * - `arena`: the wider floor (the charge needs a run up, and room to wheel),
 * - `camera`: its framing,
 * - `zones`: where a side set up by hand may stand on it (muster.js zoneOf), if not its half of the floor,
 * - `formation`: per side, over the foot's, with `wings` (the placing and release
 *   of formation.js WINGS) to name the riders' place,
 * - `cast(random, sides)`: the sides as the foot cast made them, with the horse added
 *   (or the foot thinned where horse takes their place).
 */
export function battleOf(key, { themes = true } = {}) {
  const scenario = SCENARIOS[key];
  const wings = scenario.wings;
  const level = wings ? drawnApart({ ...scenario, arena: wings.arena, camera: wings.camera ?? scenario.camera, ...(wings.zones ? { zones: wings.zones } : {}), formation: Object.fromEntries(['red', 'blue'].map((corner) => [corner, { ...scenario.formation?.[corner], ...wings.formation?.[corner] }])), cast: (random) => wings.cast(random, scenario.cast(random)) }) : drawnApart(scenario);
  // Each side in its army's colours (armythemes.js: colour only), unless asked without (the themes' test).
  const sides = themes && level.cast ? battleThemes(key, scenario.armies) : null;
  if (!sides) return level;
  const cast = level.cast;
  return { ...level, themes: sides, cast: (random) => themedSides(cast(random), sides) };
}

/**
 * The armies of a battle start further apart than a level's own numbers put
 * them: room for the bows and guns to shoot before the lines meet, and for a
 * line to be seen coming. Each side's `front` (m from the middle to its first
 * row) is drawn back by `factor` (so the gap between the two front lines is
 * that much wider), to at least `least` m between them; a `layout`'s men
 * (Qi Jiguang's squads) stand where they did, behind a front drawn back the
 * same. The floor is lengthened by as much as the further side went back, so
 * each army keeps the ground it had behind it (the width, across, is as it
 * was: the lines are no wider), but never past what the
 * place's fixed scenery leaves open (`room`: the town's house fronts, the
 * port's lane of containers, the water town's shops); the camera draws back
 * with the floor, short of a `room`'s `camera` (the square's house fronts).
 * Where the place's fixed scenery stops the floor short (`room`), the armies are
 * drawn apart only as far as it leaves (`fit`: the further side's front back by
 * no more than the floor can grow), but never less than they were before the
 * lines were set further apart (`before`: 1.5 and 12 m, until 2026-11-27).
 * A level may draw its armies apart by a factor of its own (`spread`): one
 * whose place is too small for the whole of it.
 * Only the battles: a duel (no `cast`) and the levels' own data
 * (SCENARIOS[key], the sandbox's fixtures and the fingerprint's) are left as they are.
 */
export const SPREAD = {
  // (Half as far again as the 1.5 and 12 m before: `before`.)
  factor: 2.25,
  least: 18,
  before: { factor: 1.5, least: 12 },
  room: {
    // The fort's beach: the wet sand and the surf from 22.6 m (render.js buildCoast `shoreX`).
    coastFort: { halfX: 21 },
    // Maidstone's square: the house fronts stand at 12.5 m (render.js buildTown); the camera never further out than they are.
    town: { halfX: 11.5, camera: 10.5 },
    // The water town's square: its shops at ±19.5 m (props/jiangnan.js JIANGNAN_PLAN), wine jars before them.
    jiangnan: { halfX: 18 },
    // The lane between the container stacks: their ends at ±11.3 m (props/harbour.js).
    port: { halfX: 11 },
    // Pyongyang's broad street at the market street (places/pyongyang-city.js PY_TOWN_FIGHT): the Japanese barricade's
    // gateway 26 m to the east (and the lane at x 33 as far to the west).
    pyongyangtown: { halfX: 26 },
  },
};

/** How much each front is drawn back (SPREAD): by `factor`, to at least `least` m between the lines, both sides drawn back alike. */
function spreadScale(fronts, factor = SPREAD.factor, least = SPREAD.least) {
  const gap = fronts.red + fronts.blue;
  return gap > 0 ? Math.max(factor, least / gap) : factor;
}

/** How much a level's fronts are drawn back (SPREAD): its own `spread` or SPREAD's, as far as its scene's `room` leaves, never less than `before`. */
function apartScale(fronts, { spread, scene, arena }) {
  const room = SPREAD.room[scene];
  const before = spreadScale(fronts, spread ?? SPREAD.before.factor, SPREAD.before.least);
  const fit = room ? 1 + (room.halfX - arena.halfX) / Math.max(1e-6, fronts.red, fronts.blue) : Infinity;
  return Math.max(before, Math.min(spreadScale(fronts, spread), fit));
}

/** A battle with its armies drawn apart (SPREAD). */
export function drawnApart(level) {
  if (!level.cast || !level.formation) return level;
  // An ambush (a side's `ambush`: Cajamarca) is laid where it was laid: its men are not in lines to draw apart.
  if (level.formation.red?.ambush || level.formation.blue?.ambush) return level;
  const fronts = Object.fromEntries(['red', 'blue'].map((corner) => [corner, level.formation[corner]?.front ?? 0]));
  const room = SPREAD.room[level.scene];
  const scale = apartScale(fronts, level);
  const formation = Object.fromEntries(['red', 'blue'].map((corner) => [corner, level.formation[corner]?.front === undefined ? level.formation[corner] : { ...level.formation[corner], front: fronts[corner] * scale }]));
  const back = Math.max(...['red', 'blue'].map((corner) => fronts[corner] * (scale - 1)));
  const halfX = Math.min(room?.halfX ?? Infinity, level.arena.halfX + back);
  const grown = halfX / level.arena.halfX;
  const camera = level.camera && {
    ...level.camera,
    distance: Math.min(room?.camera ?? Infinity, level.camera.distance * grown),
    ...(level.camera.maxDistance !== undefined ? { maxDistance: Math.min(room?.camera ?? Infinity, level.camera.maxDistance * grown) } : {}),
  };
  return { ...level, arena: { ...level.arena, halfX }, camera, formation };
}

// ---- Agincourt and Cerignola: battles won from behind what was dug, planted and soaked ----
//
// Two defenders' victories, each fought on ground that did half the work: the field, its mud and its
// fieldworks are the level's `arena.works` (physics/fieldworks.js: stakes, walls, ditches, soft ground),
// as they were there; the armies are what they were, in proportion, thirty-five or so a side
// (the game keeps every level to about seventy men in all: the physics steps each of them every frame).
// The defender stands (formation `drill`, advance false: formation.js) and shoots; the attacker comes on,
// his horse released from the flanks first, as each battle opened. (Qi Jiguang's trench, with the same works, is with his level.)
// Red attacks from -x, blue holds at +x. These levels keep their own spacing (`spread` 1): the works stand
// where the lines are drawn up, and a battle map's drawing apart (SPREAD) would leave them behind.

// Agincourt, 25 October 1415. Henry V's ~8,500 (five archers to every man-at-arms) across the end of a
// ploughed field between the woods of Agincourt and Tramecourt, ~750 m wide where he stood; the French
// host of some 12–15,000, most of it men-at-arms dismounted in plate, came on across ~300 m of fresh
// ploughland soaked by a night's rain, the woods crowding them together as the field narrowed. The
// cavalry on their wings rode first at the archers and were stopped by the stakes; the men-at-arms of
// the vanguard reached the English line spent, pressed so tight they could not lift their arms, and went
// down in heaps in the mud, where the archers fell on them with mallets, swords and daggers.
const AGINCOURT = {
  // The field's length is part of what it did: the French came on across some 250-300 m of it, under the arrows and
  // sinking at every step. Here 55 m of it (the floor's length, `front.french`): as long as a battle can be drawn.
  arena: { halfX: 50, halfZ: 11.5 },
  // Thirty-five: thirty archers and five men-at-arms (the war hammer stands for the poleaxe): six archers to a man-at-arms,
  // as the host had five or six. The men-at-arms most with the poleaxe, the English man-at-arms' weapon on foot (was three
  // swords and two: the user's call, 2026-11-30). Of the archers, two in five (`maul`) carry the lead maul they drove the
  // stakes in with at their belts in place of the falchion (WEAPONS.maul): the mallets were the company's, not every man's;
  // the archers who went in among the French in the mud did it with these, hatchets and swords. Spread through both wings and
  // every rank (`maulEvery`: the first `maul` of every five, in cast order).
  english: { archer: 30, men: { longsword: 1, warhammer: 4 }, maul: 2, maulEvery: 5 },
  // Thirty-five: twenty-eight men-at-arms on foot, three lances on the wings (the cavalry wings were ~1,000 of the host,
  // and fewer mounted when the charge went in), four crossbowmen behind. Of the men-at-arms, the knights and esquires
  // in full harness (`foot`) and the men of their retinues in what a lesser man-at-arms had in 1415, a brigandine or a
  // mail shirt with plate at the limbs and a kettle hat or a bascinet (`retinue`: the foot soldier's kit).
  french: { foot: { longsword: 11, warhammer: 7 }, retinue: { longsword: 6, spear: 4 }, horse: { lance: 3 }, crossbow: 4 },
  // The English line's first rank and the French vanguard's, m from the middle.
  front: { english: 7, french: 43 },
  // The archers on the wings, three ranks deep (`rows` back, m), a man every `every` m across from `inner` m out;
  // the men-at-arms in the middle, two ranks of three. (Five archers to a rank: fifteen to a wing in three ranks, a man
  // every metre, so a wing still reaches the woods.)
  archers: { inner: 3.2, every: 1.0, rows: [0, 1.1, 2.2], perRow: 5 },
  men: { every: 1.15, rows: [0, 1.2], perRow: 3 },
  // The field, as it was that morning: fresh plough soaked by a night's rain and churned by the horse. The reference
  // man sinks calf-deep (0.26 m); a man in plate, pressing half as hard again, to the knee; nothing past the plough's
  // pan (0.5 m). Wet clay: a stiff mud (viscosity of the castle's sludge) with little grip. And a film of rain-water standing on it, in the furrows and over
  // the trodden ground (`water`, 4 cm: a puddled field, not a lake): it is over the men's feet as the mud is, drawn, rung and splashed as the castle's water
  // is (worksview.js), and heard as a splash with the squelch (audio/sfx/step.js).
  mud: { x: [-50, 50], z: [-11.5, 11.5], depth: 0.26, firm: 0.5, viscosity: 2, footing: 0.7, surface: 'mud', edge: 0.1, water: 0.04 },
  // The woods' edges: the field ~23 m across where the French formed, narrowing to ~17 where the English stood (some
  // 1,200 yards across at the French end, 900 at the English: the French were squeezed together as they came on).
  woods: [[-50, 11.6], [-20, 11.2], [-8, 10.2], [3, 8.5], [50, 8.5]],
  // The French men-at-arms' walk to the English line: ~250 m of the field (the lower of the estimates: 250-300), of which the floor holds the last
  // 36 m (`front`); the rest walked before it begins (physics.js marchBefore), at the pace of men in plate wading the plough (~0.8 m/s, a slow walk).
  marched: { metres: 215, pace: 0.8 },
  // The archers' stakes before each wing: two staggered rows, the points leaning out at a horse's chest.
  stakes: { first: 1.6, rows: 2, every: 0.95, rowGap: 0.9, height: 1.05, reach: 0.95 },
};

/** Agincourt's English line: its men-at-arms in the middle, the archers on both wings (formation `layout`, in cast order). */
function agincourtLayout() {
  const layout = [];
  const { archers, men } = AGINCOURT;
  for (let index = 0; index < AGINCOURT.english.archer; index += 1) {
    const wing = index % 2 === 0 ? 1 : -1;
    const at = Math.floor(index / 2);
    const row = Math.floor(at / archers.perRow);
    const file = at % archers.perRow;
    layout.push([archers.rows[row] ?? row * 1.1, wing * (archers.inner + (file + (row % 2) * 0.5) * archers.every)]);
  }
  const count = Object.values(AGINCOURT.english.men).reduce((sum, value) => sum + value, 0);
  for (let index = 0; index < count; index += 1) {
    const row = Math.floor(index / men.perRow);
    layout.push([men.rows[row] ?? row * 1.2, ((index % men.perRow) - (men.perRow - 1) / 2) * men.every]);
  }
  return layout;
}

/** Agincourt's archers: the longbow, a share with the lead maul at the belt (AGINCOURT.english `maul`), the rest the falchion. */
function agincourtArchers(random) {
  const { archer, maul, maulEvery } = AGINCOURT.english;
  return company({ longbow: archer }, (style) => englishArcher(random, style)).map((man, index) => (index % maulEvery < maul ? { ...man, arms: { second: 'maul' } } : man));
}

/** Agincourt's works: the mud over the whole field, the woods closing it in, the stakes before the archers. */
function agincourtWorks() {
  const { front, stakes, archers } = AGINCOURT;
  const x = front.english - stakes.first;
  const outer = archers.inner + (archers.perRow - 0.5) * archers.every + 0.3;
  const stakeLine = (sign) => ({ from: [x, sign * (archers.inner - 0.3)], to: [x, sign * outer], rows: stakes.rows, every: stakes.every, rowGap: stakes.rowGap, toward: -1, height: stakes.height, reach: stakes.reach, stagger: 0.5 });
  return {
    soft: [AGINCOURT.mud],
    walls: [1, -1].map((sign) => ({ points: AGINCOURT.woods.map(([wx, wz]) => [wx, sign * wz]), height: 6, kind: 'wood' })),
    stakes: [stakeLine(1), stakeLine(-1)],
  };
}

// Cerignola, 28 April 1503. Gonzalo Fernández de Córdoba's ~6,300 Spaniards and Germans stood on a vineyard
// slope behind a ditch they had deepened that afternoon, its spoil thrown up into a bank; ~1,000
// arquebusiers lined it, the Landsknecht pikes and the sword-and-buckler men behind. The French (~9,000:
// the gendarmes in plate on barded horses, the Swiss columns, Gascon crossbowmen) attacked at dusk: Nemours
// led the gendarmes at the ditch, could not cross it and was shot dead before it; the Swiss came on, stalled
// at the ditch and the bank under the volleys, and broke. The first battle won by hand guns.
const CERIGNOLA = {
  // The French came on across the open plain below the slope under the guns: room for that (`front.french`).
  arena: { halfX: 32, halfZ: 11 },
  spanish: { arquebusier: 12, pike: 15, rodelero: 8 },
  french: { gendarme: 8, swiss: 22, crossbow: 5 },
  front: { spanish: 7.2, french: 24 },
  // The ditch: its line at x = 4 across the whole front; across it (m toward the Spanish, the ground's height): the
  // French side's lip, down 1.2 m to a bottom a metre wide, up the inner face to the bank's top 0.7 m over the field
  // (1.9 m from the bottom), the bank's back sloping down to the field. Dug by hand in an afternoon: a ditch a horse
  // could not cross, and a man only climbing.
  ditch: { x: 4, reach: 75, profile: [[-2.4, 0], [-1.6, -1.2], [-0.5, -1.2], [0.3, 0.7], [1.5, 0.7], [2.6, 0]] },
  // The Spanish line, close-ordered: a rank of Landsknecht pikes along the back of the bank (`pikes` abreast, a file
  // every `files` m: shoulder to shoulder, as pike files stood, a metre to a man), the pikes levelled over the ditch;
  // the arquebusiers close behind them (`shot`: `ranks` deep, the first `behind` m behind the pikes, `rankSpacing` m
  // between ranks), a file of guns in every `every`th gap between two pikes' files, firing between them past the
  // pikemen's shoulders (physics/ranged.js FIRE_LANE) and changing places by ranks (formation.js volleyDue); the rest
  // of the pikes and the sword-and-buckler men a body `reserve` m behind the guns, in the pikes' files, to step up into
  // the front rank as it thins (formation.js closeRanks).
  line: { pikes: 8, files: 1.0, shot: { ranks: 3, behind: 1.0, rankSpacing: 0.9, every: 2 }, reserve: 1.5, reserveSpacing: 1.0 },
};

/**
 * The Spanish line at Cerignola (CERIGNOLA.line), a formation `layout` in cast order: the pikes (the front rank, then
 * the reserve), the sword-and-buckler men (the reserve), the arquebusiers (in the gaps behind the pikes).
 */
function cerignolaLayout() {
  const { spanish, line } = CERIGNOLA;
  const fileAt = (file) => (file - (line.pikes - 1) / 2) * line.files;
  const lanes = [];
  for (let gap = 0; gap < line.pikes - 1; gap += line.shot.every) lanes.push(fileAt(gap + 0.5));
  const shotRanks = Math.ceil(spanish.arquebusier / lanes.length);
  const reserveFront = line.shot.behind + (shotRanks - 1) * line.shot.rankSpacing + line.reserve;
  const layout = [];
  const reserve = spanish.pike + spanish.rodelero - line.pikes;
  for (let index = 0; index < line.pikes; index += 1) layout.push([0, fileAt(index)]);
  for (let index = 0; index < reserve; index += 1) layout.push([reserveFront + Math.floor(index / line.pikes) * line.reserveSpacing, fileAt(index % line.pikes)]);
  for (let index = 0; index < spanish.arquebusier; index += 1) layout.push([line.shot.behind + Math.floor(index / lanes.length) * line.shot.rankSpacing, lanes[index % lanes.length]]);
  return layout;
}

/** Cerignola's works: the ditch and its bank before the Spanish line. */
function cerignolaWorks() {
  // (Dug right across the field and on beyond the floor's sides, out of sight: the place's ground is open over all of it.)
  const { ditch } = CERIGNOLA;
  return { ditches: [{ from: [ditch.x, -ditch.reach], to: [ditch.x, ditch.reach], profile: ditch.profile }] };
}

// The defenders hold their ground and shoot (formation.js: drilled, not advancing).
const HOLD_GROUND = { advance: false };
// Gonzalo's arquebusiers, behind his pikes: they hold their fire until the French are within its effective range
// (`holdFire`: formation.js DRILL.holdFire), then fire by ranks, each man who has fired changing places with a loaded
// man behind him in his file (the countermarch: formation.js volleyDue, relieveShooters), the pikes before them
// holding the enemy off while they load and fire.
const HOLD_AND_VOLLEY = { advance: false, holdFire: true };
// The attackers' horse goes first, as it did in both: released from the flanks almost at once (formation.js WINGS).
const HORSE_FIRST = { by: 3, release: 40 };

const AGINCOURT_LEVEL = {
  title: 'Agincourt',
  place: 'Agincourt, Artois · 25 October 1415',
  blurb: { en: "King Henry's archers stand behind their stakes at the narrow end of a ploughed field, soaked by a night's rain, between two woods. The French men-at-arms come on across it on foot in plate, sinking to the knee, crowded together as the woods close in; their horse rides first at the archers. Thirty archers and five men-at-arms against twenty-eight men-at-arms, three lances and four crossbows.", zh: '亨利王的弓手守在田地窄头的木桩后面：地刚犁过，夹在两片树林中间，昨夜一场雨浇了个透。法国重甲兵披着板甲徒步过来，一脚泥陷到膝盖，林子越往前越收，人越挤越紧；他们的骑兵先朝弓手冲。弓手三十、重甲兵五，对重甲兵二十八、骑枪三、弩手四。' },
  // Its own place: flat plough between the two woods (the works' edges, planted by the open air) on a grey wet October
  // morning (env/config.js PLACE_ENV.agincourt; the older looks, render.js buildAgincourt and PLACE_LIGHT). The field's
  // mud lies level over the floor (lie.js envLieOf), which is what Sekigahara's valley was borrowed for.
  scene: 'agincourt',
  arena: { ...AGINCOURT.arena, works: agincourtWorks() },
  spread: 1,
  // From behind the English line, looking down the field between the woods (further round, the woods stand in the way).
  camera: { yaw: 1.25, pitch: 1.0, distance: 44, maxDistance: 46 },
  roster: { en: 'Thirty-two French on foot and three on horse · thirty English archers and five men-at-arms', zh: '法军步行三十二人、骑马三人 · 英格兰弓手三十人、重甲兵五人' },
  formation: {
    // The vanguard packed close, shoulder to shoulder and rank on rank (so tight, the chroniclers say, they could hardly raise their arms).
    // (The ~250 m of the field they had crossed before the floor's last 36: physics.js marchBefore, at a laden walk through the plough.)
    red: { front: AGINCOURT.front.french, spacing: 0.85, rowSpacing: 1.0, perRow: 12, loose: 0.15, wings: HORSE_FIRST, marched: AGINCOURT.marched },
    // Quarter (ai.js AI.quarter): the English took prisoners for ransom, then, with the French third line still on the field
    // and the baggage attacked, Henry had most of them killed; an army that spared fewer than most.
    blue: { front: AGINCOURT.front.english, layout: agincourtLayout(), loose: 0.08, drill: HOLD_GROUND, quarter: 0.3 },
  },
  cast: (random) => ({
    red: [...company(AGINCOURT.french.foot, (style) => frenchKnight(random, style)), ...company(AGINCOURT.french.retinue, (style) => frenchFoot(random, style)), ...company({ crossbow: AGINCOURT.french.crossbow }, (style) => frenchFoot(random, style)), ...company(AGINCOURT.french.horse, (style) => frenchKnight(random, style, { mounted: true }))],
    blue: [...agincourtArchers(random), ...company(AGINCOURT.english.men, (style) => englishManAtArms(random, style))],
  }),
  armies: { red: ['france1415'], blue: ['england'] },
  fighters: [],
};

const CERIGNOLA_LEVEL = {
  title: 'Cerignola',
  place: 'Cerignola, Apulia · 28 April 1503',
  blurb: { en: "Gonzalo de Córdoba's men stand behind a fresh ditch and its bank on a vineyard slope: a rank of German pikes along the bank, his arquebusiers three deep close behind them firing between the pikemen's files, the rest of the pikes and the sword-and-buckler men behind. At dusk the French gendarmes in plate on barded horses charge it, and the Swiss columns follow them in: the ditch stops the horse, the pikes hold the bank, and the volleys come rank after rank. Thirty-five of Spain against eight gendarmes, twenty-two Swiss and five crossbowmen.", zh: '贡萨洛·德·科尔多瓦的人守在葡萄园坡上，前面一道新挖的壕沟、一道土堤：堤上一排德意志长枪，火绳枪手三排紧贴在后，从枪兵行间开火；其余长枪和圆盾剑士押在后头。黄昏，法兰西重骑披板甲、骑披甲马冲上来，瑞士方阵跟着压上：沟挡住了马，枪守住了堤，排枪一排接一排。西班牙三十五人，对法兰西重骑八名、瑞士枪兵二十二名、弩手五名。' },
  scene: 'cerignola',
  // (No weather of its own: the dusk is the place's, env/config.js PLACE_ENV.cerignola, and the older looks' render.js PLACE_LIGHT.)
  arena: { ...CERIGNOLA.arena, works: cerignolaWorks() },
  spread: 1,
  camera: { yaw: -0.5, pitch: 0.42, distance: 22, maxDistance: 30 },
  roster: { en: 'Eight gendarmes, twenty-two Swiss pikes and five crossbowmen · twelve arquebusiers, fifteen pikes and eight sword-and-buckler men', zh: '法兰西重骑八人、瑞士长枪二十二人、弩手五人 · 火绳枪手十二人、长枪十五人、圆盾剑士八人' },
  formation: {
    red: { front: CERIGNOLA.front.french, spacing: 0.95, rowSpacing: 1.0, perRow: 8, loose: 0.2, wings: HORSE_FIRST },
    blue: { front: CERIGNOLA.front.spanish, layout: cerignolaLayout(), drill: HOLD_AND_VOLLEY },
  },
  cast: (random) => ({
    red: [...company({ pike: CERIGNOLA.french.swiss }, (style) => pikeman(random, 'swiss', style)), ...company({ crossbow: CERIGNOLA.french.crossbow }, (style) => frenchFoot(random, style)), ...company({ lance: CERIGNOLA.french.gendarme }, (style) => frenchKnight(random, style, { mounted: true }))],
    // In the order of their places (cerignolaLayout): the pikes, the sword-and-buckler men, the arquebusiers.
    blue: [...company({ pike: CERIGNOLA.spanish.pike }, (style) => pikeman(random, 'landsknecht', style)), ...company({ rodelero: CERIGNOLA.spanish.rodelero }, (type) => europeanSoldier(random, type)), ...company({ arquebusier: CERIGNOLA.spanish.arquebusier }, (type) => europeanSoldier(random, type))],
  }),
  armies: { red: ['france1503'], blue: ['gonzalo'] },
  fighters: [],
};

// ---- Japan: Nagashino (1575), Byeokjegwan (1593), the Akō rōnin (1703), Shiroyama (1877) ----

// Nagashino (Shitaragahara), 29 June 1575 (Tenshō 3, the 5th month, the 21st day). Takeda Katsuyori (~15,000) had laid siege
// to Nagashino castle; Oda Nobunaga and Tokugawa Ieyasu (~38,000) came to relieve it and drew up on the low rise west of the
// Rengo stream behind a horse fence (umayoke-saku) of posts and rails, open in places to sally through, with their teppō
// behind it (a thousand picked gunners in the Shinchō kōki; three thousand in later tellings; the three ranks firing in turn
// are a later story). Katsuyori's men came across the stream at the fence in attack after attack from dawn into the
// afternoon, the horse among them, and were shot down at it; the Oda-Tokugawa came out through the fence after them. The
// Takeda lost perhaps ten thousand, Yamagata Masakage, Baba Nobuharu and Naitō Masatoyo among them; the allies some six
// thousand (the later chronicles' figures; Turnbull, Nagashino 1575, 2000). Here, about as outnumbered as the Takeda were (some
// two and a half to one): forty-eight of the allies (eighteen teppō at the fence, spears and samurai behind) against
// twenty-two Takeda, six of them mounted samurai (most of the Takeda samurai went at the fence on foot); the stream before the
// fence. The fence, its gaps, the stream and the guns held until the Takeda are in range (HOLD_AND_VOLLEY) are the allies'
// whole advantage besides their numbers: nothing else is the battle's own.
const NAGASHINO = {
  arena: { halfX: 34, halfZ: 12 },
  oda: { ashigaru: { matchlock: 18, spear: 18 }, samurai: { katana: 4, naginata: 3, yari: 5 } },
  takeda: { samurai: { katana: 3, naginata: 2, yari: 2 }, ashigaru: { spear: 7, matchlock: 2 } },
  takedaHorse: { yari: 5, katana: 1 },
  front: { oda: 9, takeda: 18 },
  // The fence: `before` m in front of the allies' front rank, the whole width, `height` m (posts and two rails, to a man's
  // chest), open for `gap` m every `every` m along it (the sally ports).
  fence: { before: 1.6, height: 1.5, gap: 2, every: 7 },
  // The Rengo stream: a few metres of shallow water over a soft bed across the field, on the Takeda's side of the fence.
  stream: { x: [-1.5, 1.5], depth: 0.12, firm: 0.2, viscosity: 1, footing: 0.65, surface: 'water', edge: 0.5, water: 0.25 },
};
// Oda's colours (the black lacquer of the East: Tokugawa's men stood with him) and the Takeda's red.
const NAGASHINO_ODA = SEKIGAHARA_EAST;
const NAGASHINO_TAKEDA = { tint: { armor: '#a3241c', lace: '#1a1a1d' }, banner: '#b3161b' };
// A rainy-season morning in Mikawa: the night's rain over, a low haze over the stream.
// (The valley out of autumn: no leaves falling, its maples green: env/config.js PLACE_ENV.sengoku.variants.)
const NAGASHINO_WEATHER = { fog: [14, 110], sky: 0.7, pale: 0.55, sun: 0.8, variant: 'summer' };

/** Nagashino's works: the horse fence before the allies' line, and the stream before it. */
function nagashinoWorks() {
  const { arena, front, fence, stream } = NAGASHINO;
  const x = front.oda - fence.before;
  const reach = arena.halfZ + 1;
  const gaps = [];
  for (let at = fence.every / 2; at + fence.gap < 2 * reach; at += fence.every) gaps.push([at, at + fence.gap]);
  return {
    walls: [{ points: [[x, -reach], [x, reach]], height: fence.height, kind: 'palisade', gaps }],
    soft: [{ ...stream, z: [-reach, reach] }],
  };
}

const NAGASHINO_LEVEL = {
  title: 'Nagashino',
  place: 'Shitaragahara, Mikawa · 29 June 1575',
  blurb: {
    en: "Takeda Katsuyori's army comes across the Rengo stream at the allies' line: the mounted samurai first, in red lacquer, then the foot. Oda Nobunaga and Tokugawa Ieyasu wait behind a fence of posts and rails on the rise beyond it, open only here and there, eighteen teppō at the fence holding their fire and the spears behind. Forty-eight of the allies against twenty-two of the Takeda, six of them on horse.\nThe Takeda horse had been the finest in Japan. Most of its captains died at the fence that day.",
    zh: '武田胜赖的军队渡过连吾川，扑向联军的阵线：红漆铠甲的骑马武士在前，步卒在后。织田信长与德川家康守在对岸坡上的一道马防栅后面，栅栏只在几处留着缺口；十八挺铁炮伏在栅前，按住不放，长枪排在后头。联军四十八人，对武田二十二人，其中骑马者六人。\n武田的骑兵曾是日本最好的骑兵。那一天，它的大将多半死在了栅栏前。',
  },
  scene: 'sengoku',
  weather: NAGASHINO_WEATHER,
  climate: 'nagashino',
  arena: { ...NAGASHINO.arena, works: nagashinoWorks(), camps: false },
  // (The fence stands where it stood: the lines are not drawn further apart.)
  spread: 1,
  camera: { yaw: -0.5, pitch: 0.42, distance: 24, maxDistance: 32 },
  roster: { en: 'Twenty-two Takeda (six mounted samurai) · forty-eight of Oda and Tokugawa behind the fence: eighteen teppō, eighteen spears, twelve samurai', zh: '武田二十二人（骑马武士六人） · 织田、德川四十八人守在栅后：铁炮十八、长枪十八、武士十二' },
  formation: {
    red: { front: NAGASHINO.front.takeda, spacing: 1.3, rowSpacing: 1.6, perRow: 8, loose: 0.3, wings: HORSE_FIRST },
    blue: { front: NAGASHINO.front.oda, spacing: 1.1, rowSpacing: 1.4, shootersFront: 2.5, perRow: 16, loose: 0.1, drill: HOLD_AND_VOLLEY },
  },
  cast: (random) => {
    const oda = shootersBehind(Object.entries(NAGASHINO.oda).flatMap(([rank, styles]) => company(styles, (style) => sengokuWarrior(random, NAGASHINO_ODA, style, rank))));
    const takeda = shootersBehind(Object.entries(NAGASHINO.takeda).flatMap(([rank, styles]) => company(styles, (style) => sengokuWarrior(random, NAGASHINO_TAKEDA, style, rank))));
    const horse = company(NAGASHINO.takedaHorse, (style) => samuraiHorseman(random, NAGASHINO_TAKEDA, style));
    // Led by Nobunaga (forty-one that summer) and Katsuyori (twenty-nine), each among his samurai.
    const nobunaga = oda.findIndex((man) => man.outfit.kind !== 'ashigaru');
    oda[nobunaga] = { ...oda[nobunaga], name: 'Oda Nobunaga', age: 41, leads: true };
    takeda[0] = { ...takeda[0], name: 'Takeda Katsuyori', age: 29, leads: true };
    return { red: [...takeda, ...horse], blue: oda };
  },
  armies: { red: ['takeda'], blue: ['oda'] },
  fighters: [],
};

// Byeokjegwan (碧蹄馆), 27 February 1593. After Pyongyang, Li Rusong rode on toward Hanseong ahead of his foot and his guns
// with his Liaodong horse, a few thousand, and was caught in the valley below the post station by the Japanese army that
// had come out of the city, some fifteen to twenty thousand under Kobayakawa Takakage, Tachibana Muneshige in its van: they
// came at the horse from the front and down both hillsides, on a valley floor of thawing paddy. Yang Yuan's horse came up
// and got Li out; the Ming fell back north and did not try Hanseong again (Swope, A Dragon's Head and a Serpent's Tail, 2009;
// Turnbull, Samurai Invasion, 2002). Li reported 264 killed and 276 horses lost; the Joseon officials thought three to six
// hundred a side; the Japanese claimed thousands. Here at one man to some 400: twelve of Li's horsemen in the paddy, five
// still mounted and seven fighting on foot in their lamellar, fifty Japanese ahead of them on the road and closing from either hillside (the layout below), on the mud of the
// story's paddy (story/battles/04-byeokjegwan.js BYEOKJEGWAN_1593.paddy: the same ground).
const BYEOKJEGWAN = {
  arena: { halfX: 24, halfZ: 14 },
  // Li's horsemen in the paddy: most of them off their horses in the mud (the accounts: the Ming fought dismounted), a few
  // still mounted.
  ming: { mounted: { dao: 2, spear: 2, threeEyed: 1 }, foot: { dao: 3, spear: 2, threeEyed: 2 } },
  // Tachibana's van on the road ahead; Kobayakawa's men on the two hillsides (`flank`: a body each side, `ahead` m before
  // the van's front and `across` m out).
  van: { samurai: { katana: 3, naginata: 1 }, ashigaru: { spear: 9, matchlock: 5 } },
  flank: { samurai: { katana: 1, yari: 1 }, ashigaru: { spear: 6, matchlock: 5, archerYumi: 3 } },
  front: { ming: 9, japanese: 9 },
  ahead: 10,
  across: 10.5,
  paddy: { x: [-18, 18], z: [-6, 6], depth: 0.12, firm: 0.15, viscosity: 2, footing: 0.7, surface: 'mud', edge: 0.6, water: 0.02 },
};
// Kobayakawa's and Tachibana's men in the black of the Japanese army in Korea (as at Pyongyang).
const BYEOKJEGWAN_COLOURS = SEKIGAHARA_WEST;
const menIn = (ranks) => Object.values(ranks).reduce((sum, styles) => sum + total(styles), 0);
const BYEOKJEGWAN_LAYOUT = [
  ...block(menIn(BYEOKJEGWAN.van), { perRow: 8, spacing: 1.3, rowSpacing: 1.6 }),
  ...[1, -1].flatMap((side) => block(menIn(BYEOKJEGWAN.flank), { back: -BYEOKJEGWAN.ahead, across: side * BYEOKJEGWAN.across, perRow: 8, spacing: 1.3, rowSpacing: 1.4 })),
];

/** The Japanese at Byeokjegwan in cast order (the van, then each hillside's body: BYEOKJEGWAN_LAYOUT's). */
function byeokjegwanJapanese(random) {
  const body = (ranks) => shootersBehind(Object.entries(ranks).flatMap(([rank, styles]) => company(styles, (style) => sengokuWarrior(random, BYEOKJEGWAN_COLOURS, style, rank))));
  return [body(BYEOKJEGWAN.van), body(BYEOKJEGWAN.flank), body(BYEOKJEGWAN.flank)];
}

const BYEOKJEGWAN_LEVEL = {
  title: 'Byeokjegwan',
  place: 'Byeokjegwan, north of Hanseong · 27 February 1593',
  blurb: {
    en: "Li Rusong has ridden ahead of his army toward Hanseong with his Liaodong horse, and in the valley below the post station the Japanese are waiting for him: Tachibana Muneshige's men on the road ahead, Kobayakawa Takakage's coming down both hillsides. The valley floor is paddy, thawing to mud under the hooves. Twelve of the Ming horsemen, most of them off their horses in the mud, against fifty Japanese.\nYang Yuan's horse came up and got Li out. The Ming went back north, and the war turned to talk.",
    zh: '李如松撇下大军，带着辽东骑兵直奔汉城，在碧蹄馆驿下的山谷里撞上了等着他的日军：立花宗茂的人堵在前头的大路上，小早川隆景的人从两边山坡压下来。谷底是水田，正在化冻，马蹄一踩就是泥。明军骑兵十二人，多半陷在泥里下了马，对日军五十人。\n杨元的骑兵赶到，把李如松救了出去。明军退回北边，这场仗从此转到了谈判桌上。',
  },
  scene: 'sarhu',
  weather: { fog: [10, 90], sky: 0.65, pale: 0.6, sun: 0.75 },
  climate: 'byeokjegwan',
  arena: { ...BYEOKJEGWAN.arena, works: { soft: [BYEOKJEGWAN.paddy] } },
  // (The hillsides' bodies stand where the ambush was laid.)
  spread: 1,
  camera: { yaw: -0.5, pitch: 0.42, distance: 22, maxDistance: 30 },
  roster: { en: "Twelve of Li Rusong's horsemen, five still mounted · fifty Japanese: eighteen in the van on the road, sixteen on each hillside", zh: '李如松的骑兵十二人，五人仍在马上 · 日军五十人：大路上前锋十八人，两侧山坡各十六人' },
  formation: {
    red: { front: BYEOKJEGWAN.front.ming, spacing: 2.6, rowSpacing: 3.2, perRow: 5, loose: 0.2 },
    blue: { front: BYEOKJEGWAN.front.japanese, layout: BYEOKJEGWAN_LAYOUT, loose: 0.25 },
  },
  cast: (random) => {
    const red = [...company(BYEOKJEGWAN.ming.mounted, (style) => mingHorseman(random, style)), ...company(BYEOKJEGWAN.ming.foot, (style) => ({ ...mingHorseman(random, style), mounted: false }))];
    red[0] = { ...red[0], name: 'Li Rusong', age: 44, leads: true };
    const [van, ...hills] = byeokjegwanJapanese(random);
    van[0] = { ...van[0], name: 'Tachibana Muneshige' };
    hills[0][0] = { ...hills[0][0], name: 'Kobayakawa Takakage', age: 60, leads: true };
    return { red, blue: [...van, ...hills.flat()] };
  },
  armies: { red: ['ming'], blue: ['west'] },
  fighters: [],
};

// The Akō rōnin, 30 January 1703 (Genroku 15, the 12th month, the 14th day), before dawn, in the snow. Asano Naganori had been
// made to cut himself open for drawing his sword on Kira Yoshinaka in the shogun's castle; his house was put down and its
// samurai turned rōnin. Two years on forty-seven of them, mail and iron-plated hoods under their black coats, spears, swords,
// bows and mallets for the doors, broke into Kira's mansion at Honjo by the front gate (Ōishi Kuranosuke) and the back (his
// son Chikara) at once. Kira's household, some sixty or more (the counts run past a hundred with the servants), were asleep;
// many fought in their nightclothes with what they could find in the dark, some never came out of their rooms. The rōnin
// lost no one; of Kira's men some sixteen were killed and twenty-odd wounded, and Kira was found in a charcoal shed and
// beheaded (Ōishi's own account; the Bakufu's inquiry; Mitford, Tales of Old Japan, 1871). Here: twenty-four rōnin, fourteen
// at the front gate and ten at the back, in the kikkō manchira under their coats and resolved to die (cast.js edoSamurai:
// their own `courage` 1 and `frenzy`), against thirty of the household roused from sleep, frightened (their own `courage`),
// unarmoured, a third with only the short sword, scattered where they woke (their places, loose) and not drawn up: nothing else.
const RONIN47 = {
  arena: { halfX: 18, halfZ: 10 },
  front: { yari: 4, katana: 8, archerYumi: 2 },
  back: { yari: 3, katana: 6, archerYumi: 1 },
  // Half-dressed, some with only the short sword they slept beside (the wakizashi).
  household: { katana: 14, wakizashi: 10, yari: 4, archerYumi: 2 },
  // The front gate's men `fronts.ronin` m from the middle; the back gate's `through` m on from them, past the house.
  fronts: { ronin: 16, household: 2 },
  through: 30,
  // The household where they slept: a loose scatter through the house, `apart` m between them.
  apart: 3,
  // Woken in the dark by the noise (WORLD.surprise): each man comes to it in his own time, within this many seconds.
  surprised: 20,
};

const RONIN47_LEVEL = {
  title: 'The Forty-seven Rōnin',
  place: "Kira's mansion, Honjo, Edo · 30 January 1703",
  blurb: {
    en: "Two years after their lord was made to cut himself open, his rōnin come over the walls of Kira Yoshinaka's mansion before dawn, in the snow: Ōishi Kuranosuke's men by the front gate, his son Chikara's by the back. They wear mail and iron hoods under their black coats. Kira's household wakes in the dark to the noise, in its nightclothes, and comes out with what it can find. Twenty-four rōnin against thirty of the household.\nNot one rōnin died that night. The shogunate praised their loyalty, and ordered them all to cut themselves open.",
    zh: '主公被迫切腹两年后，他的浪人们在雪夜黎明前翻进了吉良义央的宅邸：大石内藏助带人走正门，他的儿子主税带人走后门。他们黑色外衣下贴身穿着锁甲，头戴铁钵卷。吉良家的人在黑暗里被喊杀声惊醒，穿着睡衣，摸到什么就拿什么冲出来。浪人二十四人，对吉良家三十人。\n那一夜，没有一个浪人死去。幕府赞其忠义，随后命他们全数切腹。',
  },
  // (Kira's mansion: its own night, moon and falling snow, render.js buildEdoMansion and env/config.js PLACE_ENV.)
  scene: 'edoMansion',
  climate: 'edo1703',
  arena: { ...RONIN47.arena, camps: false },
  // (The back gate's men stand beyond the house, where they came in.)
  spread: 1,
  camera: { yaw: -0.5, pitch: 0.5, distance: 17, maxDistance: 22 },
  roster: { en: "Twenty-four rōnin in hidden mail, fourteen at the front gate and ten at the back · thirty of Kira's household, roused from sleep", zh: '暗着锁甲的浪人二十四人，正门十四、后门十 · 从睡梦中惊起的吉良家臣三十人' },
  formation: {
    red: {
      front: RONIN47.fronts.ronin,
      layout: [...block(total(RONIN47.front), { perRow: 5, spacing: 1.2, rowSpacing: 1.4 }), ...block(total(RONIN47.back), { back: -RONIN47.through, perRow: 5, spacing: 1.2, rowSpacing: 1.4 })],
      loose: 0.15,
    },
    blue: { front: RONIN47.fronts.household, layout: block(total(RONIN47.household), { perRow: 8, spacing: RONIN47.apart, rowSpacing: RONIN47.apart }), loose: 0.9, surprised: RONIN47.surprised },
  },
  cast: (random) => {
    const front = company(RONIN47.front, (style) => edoSamurai(random, style, 'ako'));
    const back = company(RONIN47.back, (style) => edoSamurai(random, style, 'ako'));
    front[0] = { ...front[0], name: 'Ōishi Kuranosuke', age: 44, leads: true };
    back[0] = { ...back[0], name: 'Ōishi Chikara', age: 15 };
    const household = company(RONIN47.household, (style) => edoSamurai(random, style, 'retainer'));
    household[0] = { ...household[0], name: 'Kobayashi Heihachirō', leads: true };
    return { red: [...front, ...back], blue: household };
  },
  armies: { red: ['ako'], blue: ['kira'] },
  fighters: [],
};

// Shiroyama, 24 September 1877. The Satsuma Rebellion's end: Saigō Takamori and the last of his men, some three to five
// hundred, had fought their way back into Kagoshima and held the hill of Shiroyama above it; Yamagata Aritomo closed it with
// some thirty thousand of the Imperial Army behind ditches and bamboo fences. Before dawn the guns and the warships
// bombarded the hill; then the infantry went up. Saigō's men, their cartridges long gone, came down at them with the sword.
// Saigō was hit in the hip and died (by his own hand or a friend's, as the story is told); by seven in the morning every one
// of them was dead (Ravina, The Last Samurai, 2004; Buck, The Satsuma Rebellion, 1973). Here: eighteen of Saigō's men, sword
// and spear, against forty-eight conscripts with the Snider-Enfield (weapons.js SNIDER), three ranks deep, holding their fire.
const SHIROYAMA = {
  arena: { halfX: 24, halfZ: 12 },
  satsuma: { katana: 15, yari: 3 },
  imperial: { flintlock: 48 },
  front: { satsuma: 14, imperial: 6 },
};
// The grey after the night's bombardment: smoke and the morning's mist on the hill.
// (A subtropical September: the wood green, no autumn leaves: env/config.js PLACE_ENV.sengoku.variants.)
const SHIROYAMA_WEATHER = { fog: [12, 100], sky: 0.6, pale: 0.65, sun: 0.6, variant: 'summer' };

const SHIROYAMA_LEVEL = {
  title: 'Shiroyama',
  place: 'Shiroyama, Kagoshima · 24 September 1877',
  blurb: {
    en: "The last of Saigō Takamori's rebels hold the hill above Kagoshima. The night's bombardment is over and the Imperial Army is coming up: conscripts, farmers' sons in dark blue with breech-loading rifles, three ranks deep. The samurai have no cartridges left. Saigō leads eighteen of them down the hill with the sword against forty-eight.\nThe men who had stood beside Saigō ten years before made the conscript army to end the samurai. By seven in the morning it had.",
    zh: '西乡隆盛最后的叛军守在鹿儿岛城后的城山上。一夜的炮击停了，政府军正爬上山来：征来的兵，农家子弟，深蓝军服，后膛步枪，列成三排。武士们的子弹早已打光。西乡率十八人持刀冲下山，迎着四十八人。\n十年前与西乡并肩的人，建起了这支征兵制的军队，为的是终结武士。到早上七点，它做到了。',
  },
  scene: 'sengoku',
  weather: SHIROYAMA_WEATHER,
  climate: 'kagoshima1877',
  arena: { ...SHIROYAMA.arena, camps: false },
  camera: { yaw: -0.5, pitch: 0.42, distance: 20, maxDistance: 28 },
  roster: { en: "Eighteen of Saigō's samurai, sword and spear · forty-eight Imperial conscripts with the Snider rifle", zh: '西乡的武士十八人，持刀与枪 · 政府军征兵四十八人，持斯奈德步枪' },
  formation: {
    red: { front: SHIROYAMA.front.satsuma, spacing: 1.4, rowSpacing: 1.6, perRow: 9, loose: 0.35 },
    blue: { front: SHIROYAMA.front.imperial, spacing: 0.9, rowSpacing: 1.0, perRow: 16, loose: 0.06, drill: HOLD_AND_VOLLEY },
  },
  cast: (random) => {
    const red = company(SHIROYAMA.satsuma, (style) => edoSamurai(random, style, 'satsuma'));
    red[0] = { ...red[0], name: 'Saigō Takamori', age: 49, leads: true };
    const blue = company(SHIROYAMA.imperial, (style) => imperialSoldier(random, style));
    const middle = Math.floor(blue.length / 2);
    blue[middle] = { ...blue[middle], name: 'Yamagata Aritomo', age: 39, leads: true };
    return { red, blue };
  },
  armies: { red: ['satsuma'], blue: ['imperial1877'] },
  fighters: [],
};

// Their armies, for the setup screen (muster.js): Oda's and the Takeda's men (the Sengoku's ranks, in their colours), the
// Akō rōnin and Kira's household, Saigō's men and the Imperial Army of 1877.
Object.assign(ARMIES, {
  oda: { label: 'Oda and Tokugawa', ...sengokuArmy(NAGASHINO_ODA) },
  takeda: { label: 'The Takeda', ...sengokuArmy(NAGASHINO_TAKEDA) },
  ako: {
    label: 'The Akō rōnin',
    ranks: { ronin: { label: 'Akō rōnin', kinds: ['ronin'], styles: ['katana', 'yari', 'archerYumi'], weights: { katana: 3, yari: 2, archerYumi: 0.5 }, make: (random, style) => edoSamurai(random, style, 'ako') } },
  },
  kira: {
    label: "Kira's household",
    ranks: { retainer: { label: 'Retainer', kinds: ['ronin'], styles: ['katana', 'wakizashi', 'yari', 'archerYumi'], weights: { katana: 4, wakizashi: 3, yari: 1, archerYumi: 0.3 }, make: (random, style) => edoSamurai(random, style, 'retainer') } },
  },
  satsuma: {
    label: "Saigō's army",
    ranks: { samurai: { label: 'Satsuma samurai', kinds: ['ronin'], styles: ['katana', 'yari'], weights: { katana: 5, yari: 1 }, make: (random, style) => edoSamurai(random, style, 'satsuma') } },
  },
  imperial1877: {
    label: 'Imperial Army, 1877',
    ranks: { conscript: { label: 'Conscript', kinds: ['imperialArmy'], styles: ['flintlock'], make: (random, style) => imperialSoldier(random, style) } },
  },
});

// ---- The Opium War: Canton and Sanyuanli, May 1841 ----

// Canton, 25 May 1841: Gough's force (some 2,400, the 49th, the 26th Cameronians, the 18th Royal Irish, the Madras Native
// Infantry, marines and seamen) landed up the river at Tsingpu and went up the heights north of the city against the four
// forts on them and the Green Standard camped below its walls (Bingham 1842; Ouchterlony 1844; Lin Zexu's successor's
// memorials as quoted in Fay, The Opium War, 1975). The garrison fired its matchlocks and gingals from far off and broke
// when the line came on; the British lost some fifteen killed and a hundred and twelve wounded in the whole of the
// operations. Here: eighteen of Gough's (fourteen of the line, four sepoys) against thirty-six of the Green Standard,
// two to one: the line walks on holding its fire (the flintlock's `holdFire`: ai.js gunfight; DRILL.holdFire), fires
// close, and closes with the bayonet; the undernourished garrison (body.js greenStandard, `courage` 0.25) fires at will.
const CANTON = {
  arena: { halfX: 22, halfZ: 11 },
  british: { line: { flintlock: 14 }, sepoy: { flintlock: 4 } },
  qing: { greenStandard: { matchlock: 20, spear: 10, dao: 6 } },
  front: { british: 15, qing: 6 },
};
// The line goes forward drilled and dressed, holding its fire until the enemy is within the musket's effective range.
const ADVANCE_HOLDING_FIRE = { advance: true, holdFire: true };
// The garrison holds where it stands and fires as it likes, each man when he is ready (`atWill`: formation.js volleyDue).
const HOLD_AT_WILL = { advance: false, atWill: true };
// (`env`: in the open air, the place's own humid clear day, not the classic look's haze drawn as mist.)
const CANTON_WEATHER = { fog: [14, 120], sky: 0.8, pale: 0.55, sun: 0.85, env: 'clear' };

// Sanyuanli, 30 May 1841: the villagers of a hundred and three villages north of Canton (the 三元里 temple's banner), after
// the British dug into their graves and plundered the villages, came out in thousands; in a storm of rain a company of the
// 37th Madras Native Infantry under two British officers was cut off, its muskets wet and hardly firing, and stood with
// the bayonet until two companies of marines with percussion muskets brought it out (Bingham 1842; Ouchterlony 1844; the
// villagers' proclamations, as given in Wakeman, Strangers at the Gate, 1966). Here the marines do not come: fourteen
// sepoys and two of the line in the rain (`rules.rain`: weapons.js `rainMisfire`), close together, holding their ground,
// against forty-three villagers with spear, hoe, sword and carrying pole and a gentry militia leader at their head (the
// local gentry raised and led the militia; the Qing officials, treating with the British, had it disperse).
const SANYUANLI = {
  arena: { halfX: 20, halfZ: 11 },
  british: { sepoy: { flintlock: 14 }, line: { flintlock: 2 } },
  villagers: { spear: 15, pitchfork: 12, dao: 8, staff: 8 },
  front: { british: 7, villagers: 8 },
};
// The storm: in the open air the rain itself (`env`: env/config.js ENV_WEATHER.rain), the older looks a close grey fog.
const SANYUANLI_WEATHER = { env: 'rain', fog: [5, 50], sky: 0.38, pale: 0.8, sun: 0.2 };

/**
 * The Qing side with its general (cast.js qingGeneral) among its hand-to-hand men, in the middle of them: the shooters
 * (in front by the formation's `shootersFront`) left where they are, the general at the middle of the rest.
 */
function withGeneral(men, general) {
  const fighting = men.filter((man) => !STYLES[man.style]?.ranged);
  const at = men.indexOf(fighting[Math.floor(fighting.length / 2)]);
  return [...men.slice(0, at), general, ...men.slice(at)];
}

/**
 * Sanyuanli's leader: He Yucheng, a juren of the local gentry, who called the villages out and led their militia (团练),
 * in a villager's clothes with the sword; he leads and charges as the Qing general does (cast.js qingGeneral).
 */
function sanyuanliLeader(random) {
  return { ...qingMan(random, 'dao', 'villager'), name: 'He Yucheng', age: 40, leads: true, charging: 2.5 };
}

/** Gough's men at Canton or Sanyuanli, the British line first (`styles`: { rank: { style: count } }). */
function goughsMen(random, ranks) {
  return Object.entries(ranks).flatMap(([rank, styles]) => company(styles, (style) => britishSoldier(random, style, rank)));
}

const CANTON_LEVEL = {
  title: 'Canton',
  place: 'The heights north of Canton · 25 May 1841',
  blurb: {
    en: "Gough's force has landed up the river and comes up the heights north of the city against its forts. Fourteen of the British line in red and four Madras sepoys walk on in two ranks, their muskets levelled and unfired. Thirty-six of the Green Standard wait on the slope: matchlocks in front, spears and swords behind, thin men on a short ration, many of them smokers of the opium the red coats came to sell. The matchlocks go off at sixty paces. The line does not answer until it is close enough to hit.\nThe city paid six million dollars not to be stormed.",
    zh: "郭富的部队溯江登岸，攻上广州城北的高地，直取城外诸炮台。英军线列步兵十四人、马德拉斯土兵四人，分作两列向前，枪口平端，一枪不发。绿营三十六人守在坡上：鸟枪在前，长矛、腰刀在后；都是口粮短少的瘦弱之人，许多人抽的鸦片，正是这些红衣兵来卖的。鸟枪在六十步外就放了。英军的队列一枪不回，直到近得打得中。\n广州城付了六百万元，免于被攻。",
  },
  scene: 'pearlRiver',
  weather: CANTON_WEATHER,
  climate: 'jiangnan',
  // (The hills north of the city with two of its forts on them: props/pearlriver.js `forts`.)
  arena: { ...CANTON.arena, forts: true },
  camera: { yaw: -0.5, pitch: 0.42, distance: 20, maxDistance: 27 },
  roster: { en: 'Fourteen of the British line and four Madras sepoys · a banner officer and thirty-six of the Green Standard: twenty matchlocks, ten spears, six swords', zh: '英军线列步兵十四人、马德拉斯土兵四人 · 八旗军官一名、绿营三十六人：鸟枪二十、长矛十、腰刀六' },
  formation: {
    red: { front: CANTON.front.british, spacing: 0.8, rowSpacing: 1.0, perRow: 9, loose: 0.06, drill: ADVANCE_HOLDING_FIRE },
    blue: { front: CANTON.front.qing, spacing: 1.2, rowSpacing: 1.5, shootersFront: SHOOTERS_FRONT_GAP, perRow: 12, loose: 0.4, drill: HOLD_AT_WILL },
  },
  cast: (random) => ({
    red: goughsMen(random, CANTON.british),
    blue: withGeneral(Object.entries(CANTON.qing).flatMap(([rank, styles]) => company(styles, (style) => qingMan(random, style, rank))), qingGeneral(random)),
  }),
  armies: { red: ['british1841'], blue: ['qing1841'] },
  fighters: [],
};

const SANYUANLI_LEVEL = {
  title: 'Sanyuanli',
  place: 'Sanyuanli, north of Canton · 30 May 1841',
  blurb: {
    en: "The British on the heights have dug into the villagers' family graves and plundered their villages. The gong has gone round a hundred and three of them, and the men have come out under the temple's banner with spears, hoes, swords and carrying poles. A storm breaks over the paddies. Fourteen sepoys of the 37th Madras Native Infantry and two of the line are cut off in it, and close up together. Their powder is wet: most of their muskets will not fire. He Yucheng, of the local gentry, brings forty-three villagers on through the rain.\nIn 1841 two companies of marines with percussion muskets came and brought the sepoys out. Not here.",
    zh: "高地上的英军掘了乡民的祖坟，又抢了村子。铜锣传遍一百零三乡，各乡男丁聚到古庙的旗下，拿着长矛、锄头、刀和扁担出来。水田上空下起暴雨。马德拉斯第三十七土著步兵团的土兵十四人、英军两人被困在雨里，挤成一团。他们的火药湿了：多半的枪打不响。乡绅何玉成领着四十三个乡民冒雨围了上来。\n一八四一年，两连带着火帽枪的英国海军陆战队赶来，把这队土兵接了出去。这里没有。",
  },
  scene: 'pearlRiver',
  weather: SANYUANLI_WEATHER,
  climate: 'jiangnan',
  rules: { rain: true },
  // (Paddies round the field, the temple's banner, and rain: props/pearlriver.js `paddies`, `storm`.)
  arena: { ...SANYUANLI.arena, paddies: true, storm: true },
  camera: { yaw: -0.5, pitch: 0.42, distance: 18, maxDistance: 25 },
  roster: { en: 'Fourteen Madras sepoys and two of the British line, in the rain · a gentry militia leader and forty-three villagers: spears, hoes, swords and carrying poles', zh: '马德拉斯土兵十四人、英军线列步兵两人，困于雨中 · 士绅团练首领一名、乡民四十三人：长矛、锄头、刀、扁担' },
  formation: {
    red: { front: SANYUANLI.front.british, spacing: 0.75, rowSpacing: 0.9, perRow: 4, loose: 0.05, drill: HOLD_GROUND },
    blue: { front: SANYUANLI.front.villagers, spacing: 1.1, rowSpacing: 1.3, perRow: 13, loose: 0.6 },
  },
  cast: (random) => ({
    red: goughsMen(random, SANYUANLI.british),
    blue: withGeneral(company(SANYUANLI.villagers, (style) => qingMan(random, style, 'villager')), sanyuanliLeader(random)),
  }),
  armies: { red: ['british1841'], blue: ['qing1841'] },
  fighters: [],
};

// Their armies, for the setup screen (muster.js): Gough's men, and the Qing side's: the garrison, the villagers and, from
// forty years on, Feng Zicai's Guangxi braves (the army that beat the French at Zhennan Pass in 1885), for a Canton
// fought by better men.
Object.assign(ARMIES, {
  british1841: {
    label: "Gough's force, 1841",
    ranks: {
      line: { label: 'British line', kinds: ['lineInfantry'], designs: [0, 1], styles: ['flintlock'], make: (random, style) => britishSoldier(random, style, 'line') },
      sepoy: { label: 'Madras sepoy', kinds: ['lineInfantry'], designs: [5], styles: ['flintlock'], make: (random, style) => britishSoldier(random, style, 'sepoy') },
    },
  },
  qing1841: {
    label: 'The Qing of Guangdong',
    ranks: {
      greenStandard: { label: 'Green Standard', kinds: ['greenStandard'], designs: [0, 1, 2, 3], styles: ['matchlock', 'spear', 'dao'], make: (random, style) => qingMan(random, style, 'greenStandard') },
      villager: { label: 'Villager of Sanyuanli', kinds: ['cantonVillager'], styles: ['spear', 'pitchfork', 'dao', 'staff'], make: (random, style) => qingMan(random, style, 'villager') },
      brave: { label: 'Guangxi brave (1885)', kinds: ['greenStandard'], designs: [4], styles: ['dao', 'spear', 'matchlock'], make: (random, style) => qingMan(random, style, 'brave') },
    },
  },
});

// ---- The Mongol wars: Mohi (1241), Ain Jalut (1260) and Tumu (1449) ----
// Battles of the steppe's horse against the armies that met it, on the open floors of the horse-archer battles (Mobei,
// Carrhae: wide and long, `spread` 1, the gaps already a horse archer's range). Each is set up as it was, as far as the
// game's numbers go: who came, in what kit, how many to how many, in what order, in what air; nothing in it is set to an
// outcome.

// Mohi, 11 April 1241. Batu and Subutai came over the Carpathians into Hungary; King Béla IV's army (perhaps 25-30,000)
// lay in a camp ringed with its wagons on the plain by the Sajó. In the night the Mongols forced the bridge with
// stone-throwers while Subutai crossed downstream; at dawn they ringed the camp and shot into it, then left a gap in the
// ring, and the Hungarians who broke out through it were cut down for two days' ride (Rogerius, Carmen miserabile;
// Thomas of Split, Historia Salonitana 36-37; Juvaini). Archbishop Ugrin, Archbishop Matthias and the Templars' master
// fell; Béla escaped, his brother Koloman died of his wounds. Here: the camp's men come out against the ring, the foot
// in its block holding its ground, the bows and crossbows in front, a few knights on horse on its flank, the knights in
// the mail, surcoat and great helm of their day (cast.js hungarian: the Templar's kit, not the knight's plate of two
// centuries on, which with its barded horse made the few knights near proof against the steppe's arrows), the foot in
// the footman's kit; against them the Mongols, nearly all horse archers in the deel, the rest in leather lamellar with bow and lance.
// The two sides about even, as the chroniclers' numbers make them.
const MOHI = {
  // The camp taken unawares at dawn (WORLD.surprise): the bridge's guard had been forced in the night and the king told
  // late; the knights armed and came out by companies, Koloman's and Ugrin's first, the rest slow (Rogerius; Thomas of Split).
  surprised: 15,
  hungary: { knight: { lance: 6 }, foot: { spear: 16, bow: 8, crossbow: 6 } },
  // (Some two in five of a Mongol army in lamellar, the rest light horse archers: Carpini, Ystoria Mongalorum 16; Smith,
  // 'Mongol society and military in the Middle East', 1997.)
  mongols: { light: { steppeBow: 18 }, medium: { kheshigBow: 6 }, heavy: { spear: 8 } },
  arena: { halfX: 60, halfZ: 38 },
  front: { hungary: 24, mongols: 22 },
};

// Ain Jalut, 3 September 1260. Hülegü had taken Baghdad (1258) and Aleppo and Damascus (1260), then gone east with most
// of his army on the Great Khan Möngke's death, leaving Kitbuqa in Syria with perhaps 10-20,000 (Mongols, and Georgian
// and Armenian allies). Sultan Qutuz brought the Mamluks of Egypt north, about as many or more, and met him by the Spring
// of Goliath in the valley of Jezreel: Baybars's vanguard drew the Mongols on into the hills where the main army waited;
// the Mongols broke the Mamluk left, Qutuz rallied it, and Kitbuqa was taken and beheaded (al-Maqrizi, Kitab al-suluk;
// Rashid al-Din; Amitai-Preiss, Mongols and Mamluks, 1995). Qutuz's army was not all Mamluks: the royal and the emirs'
// Mamluks its core, the rest Turkmen, Khwarazmian and Bedouin horse and the Syrian troops who had fled the Mongols. Here:
// a core of Mamluks, Kipchaks bought as boys and trained for years to the bow and the lance in the saddle (peoples.js
// mamluk), in mail and plate (cast.js mamluk), and more light horse archers of the Turkmen and Khwarazmians beside them
// (the steppe's light rider: they were steppe Turks); against Kitbuqa's Mongols, two in five of them in lamellar, three
// to two: horse against horse, archer against archer.
const AIN_JALUT = {
  mamluks: { trooper: { steppeBow: 8, spear: 4 }, emir: { maceShield: 2 } },
  auxiliaries: { steppeBow: 14, spear: 6 },
  mongols: { light: { steppeBow: 13 }, medium: { kheshigBow: 4 }, heavy: { spear: 6, maceShield: 1 } },
  arena: { halfX: 60, halfZ: 38 },
  front: { mamluks: 22, mongols: 22 },
};

// Tumu, 1 September 1449 (正統十四年八月十五). The Zhengtong Emperor, twenty-one, marched out of Beijing against Esen's
// Oirats at his eunuch Wang Zhen's urging with an army the histories call half a million (some 200,000 at most), and
// turned back at Datong; his rearguards were destroyed at Yaoerling. The army camped on the dry rise at Tumu, short of
// Huailai's walls: wells dug two zhang deep found no water, the river to the south was held by the enemy, and the men
// went two days without drinking. On the second day Esen offered a truce; the army broke camp for the river, out of
// order, and the Oirat horse (some 20,000) came down on it from every side. Half the army was killed, Wang Zhen and
// the ministers with it, and the emperor taken (Ming shilu, Yingzong; Ming shi 10, 170; Frederick Mote, 'The T'u-mu
// incident of 1449', 1974). Here: fifty of the Ming as they come off the rise: garrison men with spear, sword and
// crossbow, regulars of the capital's camps in brigandine with spear, shield and the three-eyed gun (the hand gun of
// the Shenji ying, as near as the game has it), the emperor among his guard, a few horse; scattered and undrilled, no
// discipline of their own, in the late summer's heat. Against them twenty-five Oirat riders, two to one, as near as
// the game's numbers come to the day's (the Ming outnumbered Esen's horse many times over). Their thirst: two days without
// water (`worn`, WORLD.worn).
const TUMU = {
  worn: 0.6,
  ming: { elite: { guandao: 3 }, brigandine: { spear: 6, swordShield: 4, threeEyed: 4 }, garrison: { spear: 13, dao: 6, nu: 10 }, horse: { spear: 2, dao: 2 } },
  oirats: { light: { steppeBow: 14 }, medium: { kheshigBow: 4 }, heavy: { spear: 6, maceShield: 1 } },
  arena: { halfX: 60, halfZ: 38 },
  front: { ming: 24, oirats: 22 },
};

/** A steppe army's riders (`ranks`: { light | medium | heavy: { style: count } }), every man mounted (cast.js steppeWarrior). */
function steppeRiders(random, ranks) {
  return Object.entries(ranks).flatMap(([rank, styles]) => company(styles, (style) => steppeWarrior(random, style, rank, { mounted: true })));
}

/** Béla's army at Mohi: the knights on horse, the foot (its shooters in front: shootersBehind); Batu's Mongols. */
function mohiSides(random) {
  const knights = company(MOHI.hungary.knight, (style) => hungarian(random, style, 'knight', { mounted: true }));
  knights[0] = { ...knights[0], name: 'Béla IV', age: 34, leads: true };
  knights[1] = { ...knights[1], name: 'Koloman of Galicia', age: 33 };
  knights[2] = { ...knights[2], name: 'Ugrin Csák' };
  const foot = shootersBehind(company(MOHI.hungary.foot, (style) => hungarian(random, style, 'foot')));
  const mongols = steppeRiders(random, MOHI.mongols);
  const heavy = mongols.length - total(MOHI.mongols.heavy);
  mongols[heavy] = { ...mongols[heavy], name: 'Batu', age: 34, leads: true };
  mongols[heavy + 1] = { ...mongols[heavy + 1], name: 'Subutai', age: 65 };
  return { red: [...foot, ...knights], blue: mongols };
}

/** Qutuz's Mamluks and Kitbuqa's Mongols at Ain Jalut. */
function ainJalutSides(random) {
  const mamluks = Object.entries(AIN_JALUT.mamluks).flatMap(([rank, styles]) => company(styles, (style) => mamluk(random, style, rank, { mounted: true })));
  const emirs = mamluks.length - total(AIN_JALUT.mamluks.emir);
  mamluks[emirs] = { ...mamluks[emirs], name: 'Qutuz', leads: true };
  mamluks[emirs + 1] = { ...mamluks[emirs + 1], name: 'Baybars', age: 37 };
  const auxiliaries = company(AIN_JALUT.auxiliaries, (style) => steppeWarrior(random, style, 'light', { mounted: true }));
  const mongols = steppeRiders(random, AIN_JALUT.mongols);
  mongols[mongols.length - 1] = { ...mongols[mongols.length - 1], name: 'Kitbuqa', leads: true };
  return { red: [...mamluks, ...auxiliaries], blue: mongols };
}

/** The Ming army coming off the rise at Tumu (in no order: the shooters among the rest), and Esen's Oirats. */
function tumuSides(random) {
  const { horse, ...foot } = TUMU.ming;
  const ming = Object.entries(foot).flatMap(([rank, styles]) => company(styles, (style) => mingSoldier(random, style, rank, { people: 'ming' })));
  ming[0] = { ...ming[0], name: 'Zhu Qizhen, the Zhengtong Emperor', age: 21, leads: true };
  ming[1] = { ...ming[1], name: 'Wang Zhen', age: 49 };
  ming[2] = { ...ming[2], name: 'Fan Zhong' };
  const oirats = steppeRiders(random, TUMU.oirats);
  oirats[oirats.length - 1] = { ...oirats[oirats.length - 1], name: 'Esen Taishi', age: 42, leads: true };
  return { red: [...ming, ...company(horse, (style) => mingHorseman(random, style))], blue: oirats };
}

const MOHI_LEVEL = {
  title: 'Mohi',
  place: 'The Sajó by Muhi, Hungary · 11 April 1241',
  blurb: {
    en: "Batu and Subutai have come over the Carpathians. King Béla IV's army lies in a camp ringed with its wagons on the plain by the Sajó; in the night the Mongols forced the bridge with their stone-throwers, and Subutai has crossed the river downstream. At first light the camp is ringed with riders shooting into it. Six of Béla's knights in mail on their horses and thirty of his foot — spearmen, bowmen and crossbowmen — come out to meet thirty-two Mongols: horse archers in their deels, and men in leather lamellar with bow and lance.\nIn 1241 the Mongols left a gap in their ring, and cut the Hungarians down as they fled through it, for two days' ride.",
    zh: '拔都和速不台翻过了喀尔巴阡山。匈牙利国王贝拉四世的大军驻在绍约河边的平原上，营外一圈车阵；夜里蒙古人用抛石机打下了桥，速不台又从下游渡了河。天一亮，营地四面都是放箭的骑兵。贝拉的骑士六人披锁甲骑马，步兵三十人——长枪手、弓手、弩手——出营迎战三十二名蒙古兵：穿蒙古袍的骑射手，还有披皮札甲、带弓提枪的。\n一二四一年，蒙古人在包围圈上留了一道口子，匈牙利人从那里逃，一路被追杀了两天。',
  },
  scene: 'field',
  // First light in April: the field in spring, under a dawn mist.
  weather: dawnMist('spring'),
  climate: 'mohi',
  arena: MOHI.arena,
  spread: 1,
  camera: { yaw: -0.5, pitch: 0.42, distance: 40, maxDistance: 60 },
  roster: { en: 'Six Hungarian knights on horse and thirty foot: sixteen spears, eight bows, six crossbows · thirty-two Mongols on horse: eighteen horse archers, fourteen in lamellar', zh: '匈牙利骑士六人（骑马）、步兵三十人：长枪十六、弓八、弩六 · 蒙古骑兵三十二人：骑射手十八人、披札甲者十四人' },
  // The camp's foot in a block, holding, its shooters in front; the knights on its flank; the Mongols a loose mass of riders.
  formation: {
    red: { front: MOHI.front.hungary, spacing: 1.1, rowSpacing: 1.4, shootersFront: SHOOTERS_FRONT_GAP, perRow: 10, loose: 0.15, drill: HOLD_GROUND, surprised: MOHI.surprised, wings: { back: 0 } },
    blue: { front: MOHI.front.mongols, spacing: RIDERS_LOOSE.spacing, rowSpacing: RIDERS_LOOSE.rowSpacing, perRow: 10, loose: RIDERS_LOOSE.loose },
  },
  cast: (random) => mohiSides(random),
  armies: { red: ['hungary1241'], blue: ['mongols'] },
  fighters: [],
};

const AIN_JALUT_LEVEL = {
  title: 'Ain Jalut',
  place: 'The Spring of Goliath, the valley of Jezreel · 3 September 1260',
  blurb: {
    en: "Hülegü has taken Baghdad and Aleppo and gone home with most of his army, leaving Kitbuqa in Syria with the rest. Sultan Qutuz has brought the Mamluks of Egypt north to meet him by the Spring of Goliath. Fourteen Mamluks — Kipchaks bought as boys and raised to the bow and the lance in the saddle, in mail and plate — and twenty Turkmen and Khwarazmian horse archers ride against twenty-four of Kitbuqa's Mongols, horse archers and men in lamellar with bow and lance.\nIn 1260 Baybars drew the Mongols on into the hills where Qutuz waited. Kitbuqa was taken and beheaded, and the Mongols never came so far west again.",
    zh: '旭烈兀拿下巴格达和阿勒颇之后，带着大部分兵马回了东方，只留怯的不花领着余部驻在叙利亚。苏丹忽都斯把埃及的马穆鲁克带到北边，在歌利亚泉边迎战。马穆鲁克十四人——都是小时候被买来的钦察人，在马背上练弓练枪长大，披锁甲、缀铁板——加上土库曼与花剌子模的骑射手二十人，迎战怯的不花的蒙古兵二十四人：骑射手，还有披札甲、带弓提枪的。\n一二六〇年，拜巴尔斯把蒙古人引进了忽都斯埋伏的山里。怯的不花被擒斩首，蒙古人此后再没往西打到这么远。',
  },
  scene: 'mobei',
  climate: 'ainJalut',
  arena: AIN_JALUT.arena,
  spread: 1,
  camera: { yaw: -0.5, pitch: 0.42, distance: 40, maxDistance: 60 },
  roster: { en: 'Fourteen Mamluks on horse (eight archers, four lances, two emirs) and twenty Turkmen and Khwarazmian horse · twenty-four Mongols on horse: thirteen horse archers, eleven in lamellar', zh: '马穆鲁克骑兵十四人（弓手八、长枪四、埃米尔二）、土库曼与花剌子模骑兵二十人 · 蒙古骑兵二十四人：骑射手十三人、披札甲者十一人' },
  // Horse against horse: the Mamluks closer ordered than the Mongols' loose mass.
  formation: {
    red: { front: AIN_JALUT.front.mamluks, spacing: 3, rowSpacing: 4, perRow: 10, loose: 0.4 },
    blue: { front: AIN_JALUT.front.mongols, spacing: RIDERS_LOOSE.spacing, rowSpacing: RIDERS_LOOSE.rowSpacing, perRow: 8, loose: RIDERS_LOOSE.loose },
  },
  cast: (random) => ainJalutSides(random),
  armies: { red: ['mamluks'], blue: ['mongols'] },
  fighters: [],
};

const TUMU_LEVEL = {
  title: 'Tumu Fortress',
  place: 'Tumu, by Huailai · 1 September 1449',
  blurb: {
    en: "The Zhengtong Emperor marched out against the Oirats at his eunuch Wang Zhen's urging, and is marching home. The army has camped on the dry rise at Tumu, short of the walls of Huailai; the wells dug there found no water, and the river is held by the enemy. On the second morning Esen offers a truce, and the army breaks camp for the river. Fifty of the Ming — garrison spearmen, crossbowmen and swordsmen, regulars in brigandine with three-eyed guns, the emperor among his guard — straggle down off the rise, thirsty and out of order. Twenty-five Oirat riders come at them out of the hills.\nIn 1449 the army was destroyed and the emperor taken. Esen held him for a year.",
    zh: '正统皇帝听了太监王振的话，御驾亲征瓦剌，这会儿正往回撤。大军扎在土木堡的高岗上，离怀来城只差一步；营里掘井两丈不见水，河又在敌人手里。第二天早上，也先遣使议和，大军拔营往河边去。明军五十人——卫所的长枪手、弩手、刀手，穿布面甲、拿三眼铳的京营兵，皇帝在亲兵当中——渴着嗓子，乱哄哄地走下高岗。瓦剌骑兵二十五人从山里冲了出来。\n一四四九年，这支大军全军覆没，皇帝被俘。也先把他扣了一年。',
  },
  // The dry, bare rise and the hills round the Huailai basin (the wells found no water): the steppe's edge, not green pasture.
  scene: 'mobei',
  // (A clear September day, not the Gobi's dust storm that is the place's own.)
  weather: { env: 'clear' },
  climate: 'tumu',
  arena: TUMU.arena,
  spread: 1,
  camera: { yaw: -0.5, pitch: 0.42, distance: 40, maxDistance: 60 },
  roster: { en: 'Fifty Ming: the emperor and two of his guard, fourteen regulars in brigandine, twenty-nine garrison men, four horse · twenty-five Oirat riders, Esen Taishi among them', zh: '明军五十人：皇帝与亲兵二人、布面甲兵十四人、卫所兵二十九人、骑兵四人 · 瓦剌骑兵二十五人，也先太师在其中' },
  // The Ming in no order to speak of (`loose`), their few horse on the flank; the Oirats a loose mass of riders.
  formation: {
    red: { front: TUMU.front.ming, spacing: 1.3, rowSpacing: 1.6, perRow: 12, loose: 0.5, worn: TUMU.worn, wings: { back: 0 } },
    blue: { front: TUMU.front.oirats, spacing: RIDERS_LOOSE.spacing, rowSpacing: RIDERS_LOOSE.rowSpacing, perRow: 9, loose: RIDERS_LOOSE.loose },
  },
  cast: (random) => tumuSides(random),
  armies: { red: ['ming1449'], blue: ['oirats'] },
  fighters: [],
};

// Their armies, for the setup screen (muster.js). The steppe's riders (the Mongols of 1241-60, Esen's Oirats of 1449: one
// kit, two centuries apart) as two ranks, the deel and the lamellar, every man of them mounted.
const steppeHorse = (label) => ({
  label,
  ranks: {
    rider: { label: 'Horse archer', kinds: ['steppeLight'], mounted: true, styles: ['steppeBow', 'spear'], make: (random, style) => steppeWarrior(random, style, 'light', { mounted: true }) },
    armoured: { label: 'Lamellar horseman', kinds: ['steppeMedium'], mounted: true, styles: ['spear', 'kheshigBow', 'maceShield', 'saberShield'], make: (random, style) => steppeWarrior(random, style, ['kheshigBow', 'saberShield'].includes(style) ? 'medium' : 'heavy', { mounted: true }) },
  },
});
const ming1449Rank = (rank) => (random, style) => mingSoldier(random, style, rank, { people: 'ming' });
Object.assign(ARMIES, {
  mongols: steppeHorse('The Mongol army'),
  oirats: steppeHorse("Esen's Oirats"),
  hungary1241: {
    label: "Béla's army",
    ranks: {
      knight: { label: 'Knight, mounted', kinds: ['templar'], designs: [3], mounted: true, styles: ['lance', 'longsword'], make: (random, style) => hungarian(random, style, 'knight', { mounted: true }) },
      knightFoot: { label: 'Knight', kinds: ['templar'], designs: [3], styles: ['longsword', 'warhammer'], make: (random, style) => hungarian(random, style, 'knight') },
      foot: { label: 'Foot soldier', kinds: ['footman'], styles: ['spear', 'bow', 'crossbow'], make: (random, style) => hungarian(random, style, 'foot') },
    },
  },
  mamluks: {
    label: 'The Mamluks',
    ranks: {
      trooper: { label: 'Mamluk', kinds: ['ottomanHeavy'], mounted: true, styles: ['steppeBow', 'spear', 'kilijShield'], make: (random, style) => mamluk(random, style, 'trooper', { mounted: true }) },
      emir: { label: 'Emir', kinds: ['ottomanHeavy'], mounted: true, styles: ['maceShield'], make: (random, style) => mamluk(random, style, 'emir', { mounted: true }) },
      // Qutuz's Turkmen, Khwarazmian and Bedouin horse: steppe Turks most of them, light horse archers (the steppe's light rider).
      auxiliary: { label: 'Turkmen horse', kinds: ['steppeLight'], mounted: true, styles: ['steppeBow', 'spear'], make: (random, style) => steppeWarrior(random, style, 'light', { mounted: true }) },
    },
  },
  // No matchlock: the guns of 1449 the hand guns of the capital's firearms camp (the three-eyed gun, as near as the game has).
  ming1449: {
    label: 'The Ming army, 1449',
    ranks: {
      garrison: { label: 'Garrison', kinds: ['mingGarrison'], styles: ['spear', 'dao', 'nu'], make: ming1449Rank('garrison') },
      brigandine: { label: 'Brigandine', kinds: ['mingBrigandine'], styles: ['spear', 'swordShield', 'threeEyed'], make: ming1449Rank('brigandine') },
      elite: { label: 'Guard', kinds: ['mingElite'], styles: ['guandao', 'swordShield'], make: ming1449Rank('elite') },
      horse: { label: 'Horse', kinds: ['mingIronLamellar'], mounted: true, styles: ['spear', 'dao'], make: (random, style) => mingHorseman(random, style) },
    },
  },
});

// Their armies, for the setup screen (muster.js): each the kinds of men the level's own side is drawn from.
Object.assign(ARMIES, {
  england: {
    label: 'The English, 1415',
    ranks: {
      archer: { label: 'Archer', kinds: ['archer'], styles: ['longbow', 'shortSword'], make: (random, style) => englishArcher(random, style) },
      manAtArms: { label: 'Man-at-arms', kinds: ['knight'], styles: ['longsword', 'warhammer'], make: (random, style) => englishManAtArms(random, style) },
    },
  },
  france1415: {
    label: 'The French, 1415',
    ranks: {
      knight: { label: 'Man-at-arms', kinds: ['knight'], styles: ['longsword', 'warhammer'], make: (random, style) => frenchKnight(random, style) },
      horse: { label: 'Man-at-arms, mounted', kinds: ['knight'], mounted: true, styles: ['lance', 'longsword'], make: (random, style) => frenchKnight(random, style, { mounted: true }) },
      retinue: { label: 'Man-at-arms of a retinue', kinds: ['footman'], styles: ['longsword', 'spear', 'crossbow'], make: (random, style) => frenchFoot(random, style) },
    },
  },
  gonzalo: {
    label: "Gonzalo's army",
    ranks: {
      arquebusier: { label: 'Arquebusier', kinds: ['conquistadorQuilted'], styles: ['matchlock'], make: (random) => europeanSoldier(random, 'arquebusier') },
      pike: { label: 'Landsknecht', kinds: ['footman'], styles: ['pike'], make: (random, style) => pikeman(random, 'landsknecht', style) },
      rodelero: { label: 'Rodelero', kinds: ['conquistadorQuilted'], styles: ['espadaRodela'], make: (random) => europeanSoldier(random, 'rodelero') },
    },
  },
  france1503: {
    label: 'The French, 1503',
    ranks: {
      gendarme: { label: 'Gendarme', kinds: ['knight'], mounted: true, styles: ['lance', 'longsword'], make: (random, style) => frenchKnight(random, style, { mounted: true }) },
      swiss: { label: 'Swiss pike', kinds: ['footman'], styles: ['pike'], make: (random, style) => pikeman(random, 'swiss', style) },
      crossbow: { label: 'Gascon crossbowman', kinds: ['footman'], styles: ['crossbow', 'spear'], make: (random, style) => frenchFoot(random, style) },
    },
  },
});

// ---- Pavia, 1525 ----

// Pavia, 24 February 1525. Francis I had besieged Pavia since October, his camp in the walled hunting park of Mirabello
// north of the town. In the night Lannoy and Pescara's Imperial army (~23,000: some 12,000 Landsknechts under
// Frundsberg, ~5,000 Spaniards, ~4,000 horse) broke through the park wall, and at first light, in fog, came on through the
// woods. Francis (~26,000: the gendarmes, ~6,000 Swiss, the Black Band's ~5,000 Landsknechts) led his gendarmes in a
// charge that broke the Imperial horse, masking his own guns; then halted among the trees, his horse blown, they were shot
// down by Pescara's arquebusiers firing in loose order from the woods and hedges, the Landsknechts coming on with them;
// the Swiss stalled, the Black Band was destroyed by Frundsberg's men, and the king was unhorsed and taken. French losses
// ~10,000 and more (most of the nobility of France dead or captured), the Imperial ~1,000-1,500 (Konstam, Pavia 1525,
// 1996; Oman, Art of War in the Sixteenth Century, 1937). Here the French that fought (Alençon's rearguard, perhaps a third of the
// army with much of its horse, drew off without engaging, and many of the Swiss left the field early; and of a gendarme's
// lance only the man-at-arms rode in full plate on a barded horse): the king and five gendarmes, fourteen Swiss and ten of
// the Black Band against Lannoy and four horse, twenty Landsknechts (four of them
// Doppelsöldner with the two-hand sword) and fourteen Spanish arquebusiers in open order on both flanks.
const PAVIA = {
  arena: { halfX: 30, halfZ: 14 },
  french: { gendarme: { lance: 5 }, swiss: { pike: 14 }, blackBand: { pike: 10 } },
  imperial: { doppelsoeldner: { zweihander: 4 }, pike: { pike: 16 }, arquebusier: 14, horse: { lance: 4 } },
  front: { french: 18, imperial: 6 },
  // The Landsknechts' block (five abreast, close: a pike's file a metre) in the middle; the arquebusiers in loose order on
  // both its flanks (`shot`: `perRow` abreast and `spacing` m apart, the first `out` m out from the block's edge, `back` m
  // before or behind its front), as they went into the hedges and the trees.
  block: { perRow: 5, spacing: 1.0, rowSpacing: 1.0 },
  shot: { perRow: 4, spacing: 1.8, rowSpacing: 1.9, out: 3.5, back: -1.5 },
  // The park's hedges and the edges of its copses, where Pescara's men stood and shot (the gendarmes could not ride into
  // them): a line before each flank's arquebusiers, `x` m from the middle, from `inner` m out to past the floor's side; the
  // ground between them, before the Landsknechts, open. Shot goes through (a wood's edge: physics/fieldworks.js walls).
  hedges: { x: 2.6, inner: 5.6, outer: 16, height: 2.2 },
};
// The fog of that morning in the park.
const PAVIA_WEATHER = { fog: [10, 90], sky: 0.72, pale: 0.72, sun: 0.55 };

/** The Imperial line at Pavia (a formation `layout`, in cast order): the Landsknechts' block, then the arquebusiers half to each flank. */
function paviaLayout() {
  const { imperial, block: pikes, shot } = PAVIA;
  const foot = total(imperial.doppelsoeldner) + total(imperial.pike);
  const width = (pikes.perRow - 1) * pikes.spacing;
  const flank = (count, sign) => block(count, { back: shot.back, across: sign * (width / 2 + shot.out + ((shot.perRow - 1) * shot.spacing) / 2), perRow: shot.perRow, spacing: shot.spacing, rowSpacing: shot.rowSpacing });
  const half = Math.ceil(imperial.arquebusier / 2);
  return [...block(foot, pikes), ...flank(half, 1), ...flank(imperial.arquebusier - half, -1)];
}

/** Pavia's works: the hedges and copses on the Imperial flanks (PAVIA.hedges). */
function paviaWorks() {
  const { x, inner, outer, height } = PAVIA.hedges;
  return { walls: [1, -1].map((sign) => ({ points: [[x, sign * inner], [x + 0.6, sign * (inner + outer) / 2], [x, sign * outer]], height, kind: 'wood' })) };
}

const PAVIA_LEVEL = {
  title: 'Pavia',
  place: 'The park of Mirabello, Pavia · 24 February 1525',
  blurb: {
    en: "The Emperor's army has broken through the wall of the king's hunting park in the night, and comes on through the trees in the morning fog. Francis I leads his gendarmes in plate on barded horses at it, and the Imperial horse goes down before them; behind him come fourteen Swiss pikes and ten Landsknechts of the Black Band. Before them Frundsberg's Landsknechts stand in a block, four Doppelsöldner with the two-hand sword in its front rank, and on both its flanks fourteen of Pescara's Spanish arquebusiers wait in open order among the hedges. The king's charge has carried him in front of his own guns.\nBy noon the flower of the French nobility lay dead in the park, and the king was a prisoner. 'All is lost save honour.'",
    zh: '皇帝的军队连夜在国王狩猎园的围墙上打开缺口，趁着晨雾穿林而来。弗朗索瓦一世亲率披板甲、骑披甲马的重骑冲上去，帝国骑兵在他们面前纷纷落马；他身后跟着十四名瑞士长枪兵和十名黑团雇佣兵。对面是弗伦茨贝格的雇佣步兵，结成一个方阵，前排四名双饷大剑兵；方阵两侧，佩斯卡拉的十四名西班牙火绳枪手散开在树篱之间等着。国王这一冲，把自己挡在了自家炮口前面。\n到中午，法兰西贵族的精华横尸园中，国王成了俘虏。“一切尽失，唯余荣誉。”',
  },
  scene: 'field',
  weather: PAVIA_WEATHER,
  climate: 'pavia',
  arena: { ...PAVIA.arena, works: paviaWorks() },
  spread: 1,
  camera: { yaw: -0.5, pitch: 0.42, distance: 26, maxDistance: 36 },
  roster: { en: 'Francis I and five gendarmes, fourteen Swiss pikes and ten of the Black Band · Lannoy and four horse, sixteen Landsknecht pikes, four Doppelsöldner and fourteen Spanish arquebusiers', zh: '弗朗索瓦一世及重骑五人、瑞士长枪十四人、黑团十人 · 拉努瓦及骑兵四人、德意志雇佣长枪十六人、双饷大剑兵四人、西班牙火绳枪手十四人' },
  formation: {
    // The king's horse goes first (HORSE_FIRST), the pikes after it in their columns.
    red: { front: PAVIA.front.french, spacing: 0.95, rowSpacing: 1.0, perRow: 7, loose: 0.15, wings: HORSE_FIRST },
    // The Imperials stand and shoot as the gendarmes come on (the arquebusiers holding their fire till they can hit).
    blue: { front: PAVIA.front.imperial, layout: paviaLayout(), loose: 0.2, drill: HOLD_AND_VOLLEY, wings: { back: 4 } },
  },
  cast: (random) => {
    const gendarmes = company(PAVIA.french.gendarme, (style) => frenchKnight(random, style, { mounted: true }));
    // Francis I, thirty, 'a head taller than the rest' (his armour in the Musée de l'Armée is cut for a man near 1.9 m).
    gendarmes.unshift({ ...frenchKnight(random, 'lance', { mounted: true }), name: 'Francis I', age: 30, heightCm: 190, leads: true });
    const horse = company(PAVIA.imperial.horse, (style) => conquistadorHorseman(random, style));
    horse.unshift({ ...conquistadorHorseman(random, 'lance'), name: 'Charles de Lannoy', age: 38, leads: true });
    const landsknechts = [...company(PAVIA.imperial.doppelsoeldner, (style) => landsknecht(random, style)), ...company(PAVIA.imperial.pike, (style) => landsknecht(random, style))];
    landsknechts[7] = { ...landsknechts[7], name: 'Georg von Frundsberg', age: 51 };
    return {
      red: [...company(PAVIA.french.swiss, (style) => frenchPike(random, style, 'swiss')), ...company(PAVIA.french.blackBand, (style) => frenchPike(random, style, 'blackBand')), ...gendarmes],
      blue: [...landsknechts, ...company({ arquebusier: PAVIA.imperial.arquebusier }, (type) => europeanSoldier(random, type)), ...horse],
    };
  },
  armies: { red: ['france1525'], blue: ['imperial1525'] },
  fighters: [],
};

// ---- Otumba, 1520 ----

// Otumba, 7 July 1520. A week after the Noche Triste, when Cortés's army lost half its men, its guns, nearly all its powder
// and most of its horses getting out of Tenochtitlan, the survivors (some 400-500 Spaniards, most wounded, twenty-odd horse,
// and perhaps a thousand or two Tlaxcalans) going round the lakes toward Tlaxcala met the Mexica's army drawn up across the
// plain of Otumba: tens of thousands (the chroniclers' 40,000 and more), under the cihuacoatl, Matlatzincatzin, borne high
// with the army's standard on his back. Surrounded and worn down by hours of it, Cortés with a few horsemen (Sandoval, Olid,
// Alvarado, Juan de Salamanca) rode through the press at the standard; Salamanca speared the cihuacoatl and took it, and
// the Mexica army broke (Cortés, Second Letter; Bernal Díaz, Historia verdadera, ch. 128; Hassig, Mexico and the Spanish
// Conquest, 2006). Here thirty against fifty (the real odds were twenty and more to one): Cortés and four horse, nine
// sword-and-buckler men, three hidalgos with the sword, the two arquebuses that had powder left, and eleven Tlaxcalans,
// against the cihuacoatl among nine jaguar and eagle warriors, thirty-two warriors with club and spear and eight bows. How
// the battle goes is the generals' morale's alone (ai.js generalFear): no rule of its own.
const OTUMBA = {
  arena: { halfX: 30, halfZ: 15 },
  spanish: { horse: { lance: 4 }, rodelero: 9, hidalgo: 3, arquebusier: 2 },
  tlaxcalans: { macuahuitl: 7, tepoztopilli: 4 },
  mexica: { warrior: { bow: 8, macuahuitl: 18, tepoztopilli: 14 }, elite: { macuahuitl: 5, tepoztopilli: 4 } },
  front: { spanish: 6, mexica: 8 },
};

const OTUMBA_LEVEL = {
  title: 'Otumba',
  place: 'The plain of Otumba, Valley of Mexico · 7 July 1520',
  blurb: {
    en: "A week after the Noche Triste Cortés's survivors, wounded, their guns lost and their powder nearly gone, come round the lakes toward Tlaxcala and find the Mexica's army drawn up across the plain of Otumba to finish them. Nineteen Spaniards, five of them on what horses are left, and eleven Tlaxcalan allies stand together; fifty Mexica come on, warriors in quilted cotton with obsidian-edged clubs, spears and bows, jaguar and eagle warriors among them, and behind them the cihuacoatl, Matlatzincatzin, the army's standard of gold and feathers on his back.\nCortés saw the standard, and rode at it.",
    zh: '“悲痛之夜”过去一周，科尔特斯的残部身上带伤，火炮丢光，火药也所剩无几，绕湖往特拉斯卡拉退，却在奥通巴平原上撞见墨西加大军列阵拦路，要把他们赶尽杀绝。十九名西班牙人，其中五人骑着仅剩的马，同十一名特拉斯卡拉盟军挤在一处；五十名墨西加人压上来：身披棉甲的战士，拿黑曜石刃的木棍、长矛和弓，当中夹着美洲豹与雄鹰武士；后面是副王马特拉钦卡钦，背上插着全军那面金羽大旗。\n科尔特斯看见那面旗，便策马朝它冲去。',
  },
  scene: 'plain',
  climate: 'otumba',
  arena: OTUMBA.arena,
  spread: 1,
  camera: { yaw: -0.5, pitch: 0.45, distance: 26, maxDistance: 36 },
  roster: { en: 'Cortés and four horse, nine sword-and-buckler men, three hidalgos, two arquebusiers and eleven Tlaxcalans · the cihuacoatl, nine jaguar and eagle warriors, thirty-two warriors and eight bows', zh: '科尔特斯及骑兵四人、圆盾剑士九人、贵族剑士三人、火绳枪手两人、特拉斯卡拉人十一人 · 副王一人、美洲豹与雄鹰武士九人、战士三十二人、弓手八人' },
  formation: {
    // The Spaniards and their allies close together, the horse on the flanks; the Mexica a wide, loose mass, their bows in front.
    red: { front: OTUMBA.front.spanish, spacing: 1.0, rowSpacing: 1.2, perRow: 9, loose: 0.1, wings: {} },
    blue: { front: OTUMBA.front.mexica, spacing: 1.2, rowSpacing: 1.5, shootersFront: SHOOTERS_FRONT_GAP, perRow: 14, loose: 0.5 },
  },
  cast: (random) => {
    const horse = company(OTUMBA.spanish.horse, (style) => conquistadorHorseman(random, style));
    ['Gonzalo de Sandoval', 'Cristóbal de Olid', 'Pedro de Alvarado', 'Juan de Salamanca'].forEach((name, index) => { horse[index] = { ...horse[index], name }; });
    horse.unshift({ ...conquistadorHorseman(random, 'lance'), name: 'Hernán Cortés', age: 35, leads: true });
    const spaniards = company({ rodelero: OTUMBA.spanish.rodelero, hidalgo: OTUMBA.spanish.hidalgo, arquebusier: OTUMBA.spanish.arquebusier }, (type) => europeanSoldier(random, type));
    const warriors = Object.entries(OTUMBA.mexica).flatMap(([rank, styles]) => company(styles, (style) => otumbaWarrior(random, style, rank)));
    // The cihuacoatl in his eagle's suit, behind the press among the orders (the last of the cast: the rearmost rank).
    const cihuacoatl = { ...otumbaWarrior(random, 'macuahuitl', 'elite'), name: 'Matlatzincatzin', age: 45, leads: true };
    cihuacoatl.outfit = { ...cihuacoatl.outfit, design: 1 };
    return {
      red: [...spaniards, ...company(OTUMBA.tlaxcalans, (style) => otumbaWarrior(random, style, 'tlaxcalan')), ...horse],
      blue: [...warriors, cihuacoatl],
    };
  },
  armies: { red: ['spanish', 'tlaxcala'], blue: ['mexica'] },
  fighters: [],
};

// Their armies, for the setup screen (muster.js).
Object.assign(ARMIES, {
  france1525: {
    label: 'The French, 1525',
    ranks: {
      gendarme: { label: 'Gendarme', kinds: ['knight'], mounted: true, styles: ['lance', 'longsword'], make: (random, style) => frenchKnight(random, style, { mounted: true }) },
      swiss: { label: 'Swiss pike', kinds: ['footman'], designs: [0, 1, 2, 3], styles: ['pike'], make: (random, style) => frenchPike(random, style, 'swiss') },
      blackBand: { label: 'Black Band Landsknecht', kinds: ['footman'], designs: [4], styles: ['pike'], make: (random, style) => frenchPike(random, style, 'blackBand') },
    },
  },
  imperial1525: {
    label: "The Emperor's army, 1525",
    ranks: {
      pike: { label: 'Landsknecht', kinds: ['footman'], styles: ['pike'], make: (random, style) => landsknecht(random, style) },
      doppelsoeldner: { label: 'Doppelsöldner', kinds: ['landsknecht'], styles: ['zweihander'], make: (random, style) => landsknecht(random, style) },
      arquebusier: { label: 'Spanish arquebusier', kinds: ['conquistadorQuilted'], styles: ['matchlock'], make: (random) => europeanSoldier(random, 'arquebusier') },
      horse: { label: 'Spanish horse', kinds: ['conquistadorPlate'], mounted: true, styles: ['lance', 'espada'], make: (random, style) => conquistadorHorseman(random, style) },
    },
  },
  // Cortés's allies: the Mexica's own kit and arms under Tlaxcala's red.
  tlaxcala: {
    label: 'Tlaxcalan allies',
    ranks: { warrior: { label: 'Tlaxcalan warrior', kinds: ['mexicaWarrior'], designs: [1], styles: ['macuahuitl', 'tepoztopilli', 'bow'], make: (random, style) => otumbaWarrior(random, style, 'tlaxcalan') } },
  },
  // No horse and no powder (the Americas had neither).
  mexica: {
    label: 'The Mexica',
    ranks: {
      warrior: { label: 'Mexica warrior', kinds: ['mexicaWarrior'], styles: ['macuahuitl', 'tepoztopilli', 'bow'], make: (random, style) => otumbaWarrior(random, style, 'warrior') },
      elite: { label: 'Jaguar or eagle warrior', kinds: ['mexicaElite'], styles: ['macuahuitl', 'tepoztopilli'], make: (random, style) => otumbaWarrior(random, style, 'elite') },
    },
  },
});

// ---- Hattin, 4 July 1187 ----

// Guy of Lusignan's army of the kingdom of Jerusalem (some 1,200 knights, a few thousand mounted sergeants and turcopoles,
// ~15,000 foot) marched from the springs of Sepphoris on 3 July to relieve Tiberias, across the dry plateau of Lower
// Galilee in the July heat, harried all day by Saladin's horse archers; it camped that night at Meskenah without water,
// the Muslims firing the scrub upwind of it. On the 4th it went on for the springs of Hattin, under the arrows and the
// smoke, and was hemmed on the twin hill of the Horns: the foot broke for the summit, the knights charged again and again
// and were shot down or cut off; Raymond of Tripoli's charge got through and away, and at last the king's red tent fell.
// Guy was taken with the True Cross; the Templars and Hospitallers taken were beheaded (Ibn al-Athir; Imad ad-Din; the
// Itinerarium; the Old French Continuation of William of Tyre). Saladin had some 30,000 men, most of them horse, and
// seventy camels of spare arrows behind his lines. Here: thirty Franks on the hill against thirty-six of his horse:
// the Frankish foot come up the last of the morning's march in the heat without water (`marched`: physics.js marchBefore,
// physics/heat.js in the Galilee July, WORLD.heat.climates.hattin), the knights on their wings; the horse archers loose
// round them, their camels behind (`train`), the sultan's mamluks held back as his heavy horse.
const HATTIN = {
  arena: { halfX: 60, halfZ: 40 },
  franks: { brother: { lance: 4, templar: 2 }, foot: { spear: 15, crossbow: 8 } },
  ayyubids: { light: { steppeBow: 26 }, askari: { kilijShield: 5, maceShield: 4 } },
  front: { franks: 14, ayyubids: 34 },
  // The morning's march from Meskenah toward the springs of Hattin, some five kilometres of it at the pace of an army halting
  // to beat off the horse at its rear (the Templars of the rearguard were held up all morning), ~0.6 m/s.
  marched: { metres: 5000, pace: 0.6 },
  // And come in worn (WORLD.worn): a day's march on the 3rd and the night at Meskenah without water, ringed, kept awake by
  // the shooting and the drums, the scrub fired upwind at dawn; the foot "so tormented by thirst" they would not fight
  // (the Old French Continuation; Imad ad-Din).
  worn: 0.7,
  // The knights on the Franks' flanks charge when the horse comes near or strikes them; the sultan keeps his mamluks back.
  wings: { franks: { back: 0, by: 90 }, ayyubids: { styles: ['kilijShield', 'maceShield'], back: 2, by: 120 } },
};

const HATTIN_LEVEL = {
  title: 'Hattin',
  place: 'The Horns of Hattin, Galilee · 4 July 1187',
  blurb: {
    en: "The army of the kingdom of Jerusalem has marched a day and a night across the Galilee plateau in July with no water, and the scrub burns upwind of it. Its foot come up the last of the slope toward the springs of Hattin spent and parched, spears and crossbows round the knights of the Temple and their Grand Master. Saladin's horse ride round the hill and shoot: Turkman horse archers, camels of fresh arrows behind them, and his mamluks held back for the knights' charge.\nKing Guy was taken there with the True Cross. Jerusalem fell three months later.",
    zh: '七月，耶路撒冷王国的大军在加利利高原上走了一天一夜，滴水未得；上风处的灌木正烧着。步兵拖着干渴疲惫的身子爬上最后一段坡，往哈丁泉走，长矛手和弩手护着圣殿骑士和他们的大团长。萨拉丁的骑兵绕着山头放箭：突厥骑射手身后有骆驼驮着新箭，他的马穆鲁克按兵不动，专等骑士冲锋。\n居伊国王在这里连同真十字架一起被俘。三个月后，耶路撒冷陷落。',
  },
  scene: 'carrhae',
  climate: 'hattin',
  arena: HATTIN.arena,
  spread: 1,
  camera: { yaw: -0.5, pitch: 0.42, distance: 40, maxDistance: 60 },
  roster: { en: 'Seven Templar knights on horse and twenty-three foot: fifteen spears, eight crossbows · Saladin, twenty-six horse archers and nine mamluks', zh: '圣殿骑士七骑、步兵二十三人：长矛十五、弩八 · 萨拉丁、骑射手二十六、马穆鲁克九骑' },
  formation: {
    red: { front: HATTIN.front.franks, spacing: 0.9, rowSpacing: 1.0, perRow: 8, loose: 0.1, drill: HOLD_GROUND, marched: HATTIN.marched, worn: HATTIN.worn, wings: HATTIN.wings.franks },
    blue: { front: HATTIN.front.ayyubids, spacing: RIDERS_LOOSE.spacing, rowSpacing: RIDERS_LOOSE.rowSpacing, perRow: 9, loose: RIDERS_LOOSE.loose, train: { back: 3 }, wings: HATTIN.wings.ayyubids },
  },
  cast: (random) => {
    const ridefort = { ...crusader(random, 'templar', 'brother', { mounted: true }), name: 'Gérard de Ridefort', leads: true };
    const knights = company(HATTIN.franks.brother, (style) => crusader(random, style, 'brother', { mounted: true }));
    const foot = company(HATTIN.franks.foot, (style) => crusader(random, style, 'foot'));
    const riders = [...company(HATTIN.ayyubids.light, (style) => ayyubidRider(random, style, 'light')), ...company(HATTIN.ayyubids.askari, (style) => ayyubidRider(random, style, 'askari'))];
    return { red: [...foot, ridefort, ...knights], blue: [saladinAtHattin(), ...riders] };
  },
  armies: { red: ['crusaders1187'], blue: ['ayyubids1187'] },
  fighters: [],
};

// ---- The Combat of the Thirty, 26 March 1351 ----

// In the war of the Breton succession, Jean de Beaumanoir, captain of Josselin for Charles of Blois, challenged Robert
// Bemborough, captain of Ploërmel for the Montfort party and the English, over his men's plundering of the countryside: thirty
// a side, by the oak of Mi-Voie halfway between the two castles, on a day agreed, before a crowd. Bemborough's thirty were
// some twenty English, six Germans and four Bretons. They fought on foot in harness with swords, daggers, axes, maces and
// lances cut down, for hours, with a pause to drink and bind wounds (Beaumanoir, asking for water, told to drink his blood);
// Bemborough and about eight more of his were killed and the rest taken; the Bretons lost three or four, nearly all on both
// sides wounded (Froissart; the poem La Bataille des Trente). Here: the two thirties, armoured men against armoured men, as even
// as the day was meant to be: what kills a man in harness is the whole question.
const THIRTY = {
  arena: { halfX: 16, halfZ: 9 },
  bretons: { longsword: 12, warhammer: 10, spear: 8 },
  english: { longsword: 12, warhammer: 10, spear: 8 },
  front: 5,
};

const THIRTY_LEVEL = {
  title: 'The Combat of the Thirty',
  place: 'The oak of Mi-Voie, between Josselin and Ploërmel, Brittany · 26 March 1351',
  blurb: {
    en: "Jean de Beaumanoir, captain of Josselin, has challenged Robert Bemborough, captain of Ploërmel, over his men's plundering of the country: thirty a side, at the oak halfway between their castles, on foot in harness, before a crowd that has come to watch. Bemborough's thirty are English, a few Germans and Bretons of the other party. Swords, hammers and axes, lances cut down for the foot. There are no archers and no horse: only armoured men, and how hard it is to kill one.\nThe day was remembered as the finest feat of arms of the age.",
    zh: '若斯兰城的守将让·德·博马努瓦，为对方部下劫掠乡里，向普洛埃梅勒的守将罗伯特·本伯勒下了战书：每边三十人，在两座城堡中间的那棵橡树下，徒步披甲，当着赶来观看的人群一决高下。本伯勒的三十人里有英格兰人，也有几个德意志人和另一派的布列塔尼人。刀剑、战锤、斧头，骑枪截短了步战用。没有弓手，没有马：只有披甲的人，和杀死一个披甲的人有多难。\n这一天被后人传为那个时代最壮丽的武功。',
  },
  scene: 'field',
  climate: 'josselin',
  arena: { ...THIRTY.arena, camps: false },
  camera: { yaw: -0.5, pitch: 0.38, distance: 15, maxDistance: 20 },
  roster: { en: 'Thirty Bretons under Beaumanoir · thirty of Bemborough\'s English, Germans and Bretons: men-at-arms on foot', zh: '博马努瓦麾下布列塔尼人三十 · 本伯勒麾下英格兰、德意志与布列塔尼人三十：徒步重甲兵' },
  formation: {
    red: { front: THIRTY.front, spacing: 1.0, rowSpacing: 1.2, perRow: 10, loose: 0.12 },
    blue: { front: THIRTY.front, spacing: 1.0, rowSpacing: 1.2, perRow: 10, loose: 0.12 },
  },
  cast: (random) => {
    const side = (people, captain) => {
      const men = company(people === 'breton' ? THIRTY.bretons : THIRTY.english, (style) => thirtyMan(random, style, people));
      men[0] = { ...men[0], name: captain, leads: true };
      return men;
    };
    return { red: side('breton', 'Jean de Beaumanoir'), blue: side('english', 'Robert Bemborough') };
  },
  armies: { red: ['bretons1351'], blue: ['bemborough1351'] },
  fighters: [],
};

// ---- The Great Siege of Malta, 1565 ----

// Malta, 7 August 1565: Mustafa Pasha's general assault on Senglea and on the Post of Castile at Birgu, the breaches the
// Ottoman batteries had opened in their walls. Jean de Valette's garrison (~500 knights of the Order, ~1,000 Spanish and
// Italian soldiers, ~4,000 Maltese militia) held the breaches with pike, sword, arquebus and fire against the Janissaries and
// the levied foot sent up the rubble ahead of them, for hours, until the assault was called off; by September the Ottomans
// had lost perhaps 20-30,000 of their ~40,000 and sailed away, the garrison some 2,500-3,000 (Balbi di Correggio, who stood on
// the walls of Senglea; Bosio). The mirror of Rhodes (SIEGE `rhodes`): the same Order against the same enemy, the same kind of
// wave at a breach. What differs is the ground and the numbers at it: here the gap in the wall is all the Ottomans have to come
// through, a few men abreast (`breach`: the curtain's stubs either side as stone walls, works), and the defenders stand
// behind it half the wave's number (Rhodes' fifteen against fifty).
const MALTA = {
  arena: { halfX: 15, halfZ: 10 },
  order: { knight: { longsword: 6, warhammer: 2 }, sergeant: { spear: 3, matchlock: 2 } },
  spanish: { arquebusier: 4, rodelero: 3 },
  maltese: { spear: 5 },
  // The same wave as at Rhodes: fifty, most of them azaps, a core of Janissaries and heavy men.
  ottomans: RHODES.ottomans,
  front: { garrison: 3, ottomans: 8 },
  // The breach: the curtain's line at `x` (m: the Ottoman side of the defenders' first rank, once drawn apart), broken for
  // `gap` m in the middle; the stubs `height` m high, run out past the floor's sides.
  breach: { x: -3.5, gap: 6, height: 4.5 },
};

// How thick the curtain is through at a breach (m: the Order's land walls, props/hospitaller.js HOSPITALLER_PLAN.thick).
const BREACH_THICK = 3.6;

/**
 * A breach's works (Rhodes', Malta's): the curtain's broken ends either side of it, out past the floor's sides, as thick as
 * the wall (`thick` m back from its outer face at `x`): each stub's outline its face, its broken end and its inner face, so
 * no man stands inside the masonry. Drawn by the works as the wall's broken ends (worksview.js worksBreach: stepped down,
 * their rubble spilt), not as a thin wall (`placeDraws`).
 */
function breachWorks({ x, gap, height }, arena) {
  const out = arena.halfZ + 1;
  const back = x - BREACH_THICK;
  const walls = [1, -1].map((sign) => ({ points: [[x, sign * out], [x, sign * (gap / 2)], [back, sign * (gap / 2)], [back, sign * out]], height, kind: 'stone' }));
  return { walls, placeDraws: true, breach: { x, gap, height, thick: BREACH_THICK, out } };
}

const MALTA_LEVEL = {
  title: 'Siege of Malta',
  place: 'The breach at Senglea, Malta · 7 August 1565',
  blurb: {
    en: "Forty-three years after Rhodes, the Order of St John and the Sultan's army meet again. Mustafa Pasha's guns have opened the walls of Senglea, and the general assault goes up the rubble: azaps first, then the Janissaries and the heavy men. Behind the gap stand knights of the Order in plate, their sergeants, Spanish soldiers with arquebus and buckler, and Maltese militia with spears. The wall either side of the breach is still standing; the gap is all the Ottomans have to come through.\nThe Ottomans lost perhaps two in three of their army that summer. Malta held.",
    zh: '罗得岛之后四十三年，圣约翰骑士团与苏丹的大军再度交锋。穆斯塔法帕夏的炮轰开了森格莱阿的城墙，总攻顺着瓦砾往上涌：先是阿扎普，再是耶尼切里和重兵。缺口后面站着披板甲的骑士团骑士、他们的军士、拿火绳枪和圆盾的西班牙兵，还有执长矛的马耳他民兵。缺口两边的城墙还立着；奥斯曼人只能从这道缺口进来。\n那个夏天，奥斯曼大军折损了大约三分之二。马耳他守住了。',
  },
  scene: 'hospitallerFort',
  arena: { ...MALTA.arena, works: breachWorks(MALTA.breach, MALTA.arena) },
  camera: { yaw: -0.5, pitch: 0.42, distance: 16, maxDistance: 20 },
  roster: { en: 'Twenty-five at the breach: thirteen of the Order, seven Spanish soldiers, five Maltese · a wave of fifty Ottomans', zh: '缺口守军二十五人：骑士团十三、西班牙兵七、马耳他民兵五 · 奥斯曼军一波五十人' },
  formation: {
    red: { front: MALTA.front.garrison, spacing: 1.0, rowSpacing: 1.2, perRow: 7, loose: 0.1, drill: HOLD_GROUND },
    blue: { front: MALTA.front.ottomans, spacing: 1.2, rowSpacing: 1.6, shootersFront: SHOOTERS_FRONT_GAP, perRow: 10, loose: 0.4 },
  },
  cast: (random) => {
    const knights = company(MALTA.order.knight, (style) => hospitaller(random, style, 'knight'));
    knights[0] = { ...knights[0], name: 'Jean de Valette', age: 70, leads: true };
    const spanish = company(MALTA.spanish, (type) => europeanSoldier(random, type));
    return {
      red: shootersBehind([...knights, ...company(MALTA.order.sergeant, (style) => hospitaller(random, style, 'sergeant')), ...spanish, ...company(MALTA.maltese, (style) => malteseMan(random, style))]),
      blue: shootersBehind([...company(MALTA.ottomans.heavy, (style) => ottomanSoldier(random, style, 'heavy')), ...company(MALTA.ottomans.janissary, (style) => ottomanSoldier(random, style, 'janissary')), ...company(MALTA.ottomans.azap, (style) => ottomanSoldier(random, style, 'azap'))]),
    };
  },
  armies: { red: ['malta1565'], blue: ['ottomans'] },
  fighters: [],
};

/** A man as he is, not leading (a level's general set up as one of his army's men). */
const withoutLead = ({ leads, ...man }) => man;

// Their armies, for the setup screen (muster.js).
Object.assign(ARMIES, {
  crusaders1187: {
    label: 'The kingdom of Jerusalem, 1187',
    ranks: {
      brother: { label: 'Templar knight', kinds: ['templar'], designs: [0], mounted: true, styles: ['lance', 'templar'], make: (random, style) => crusader(random, style, 'brother', { mounted: true }) },
      sergeant: { label: 'Sergeant brother', kinds: ['templar'], designs: [1], styles: ['templar', 'spear'], make: (random, style) => crusader(random, style, 'sergeant') },
      foot: { label: 'Frankish foot', kinds: ['footman'], styles: ['spear', 'crossbow'], make: (random, style) => crusader(random, style, 'foot') },
    },
  },
  ayyubids1187: {
    label: "Saladin's army",
    ranks: {
      light: { label: 'Turkman horse archer', kinds: ['steppeLight'], mounted: true, styles: ['steppeBow'], make: (random, style) => ayyubidRider(random, style, 'light') },
      askari: { label: 'Mamluk', kinds: ['ottomanHeavy'], mounted: true, styles: ['kilijShield', 'maceShield'], make: (random, style) => ayyubidRider(random, style, 'askari') },
      // The sultan himself (a man of record: one of him, not varied), who leads where his battle names him (Hattin's cast).
      sultan: { label: 'Saladin', kinds: ['saladin'], mounted: true, styles: ['saladin'], make: () => withoutLead(saladinAtHattin()) },
    },
  },
  bretons1351: {
    label: "Beaumanoir's Bretons",
    ranks: {
      manAtArms: { label: 'Breton man-at-arms', kinds: ['knight'], styles: ['longsword', 'warhammer', 'spear'], make: (random, style) => thirtyMan(random, style, 'breton') },
    },
  },
  bemborough1351: {
    label: "Bemborough's company",
    ranks: {
      manAtArms: { label: 'English man-at-arms', kinds: ['knight'], styles: ['longsword', 'warhammer', 'spear'], make: (random, style) => thirtyMan(random, style, 'english') },
    },
  },
  malta1565: {
    label: 'The garrison of Malta',
    ranks: {
      knight: { label: 'Knight of St John', kinds: ['knight'], styles: ['longsword', 'warhammer'], make: (random, style) => hospitaller(random, style, 'knight') },
      sergeant: { label: 'Sergeant', kinds: ['footman'], designs: [0, 1], styles: ['spear', 'matchlock'], make: (random, style) => hospitaller(random, style, 'sergeant') },
      spanish: { label: 'Spanish soldier', kinds: ['conquistadorQuilted'], styles: ['matchlock', 'espadaRodela'], make: (random, style) => europeanSoldier(random, style === 'matchlock' ? 'arquebusier' : 'rodelero') },
      maltese: { label: 'Maltese militia', kinds: ['footman'], designs: MALTESE_DESIGNS, styles: ['spear'], make: (random, style) => malteseMan(random, style) },
    },
  },
});

export const SCENARIOS = {
  // A what-if, not a battle that was: a legion of the early Empire against
  // a Han army of crossbowmen, as Li Ling's five thousand (99 BC) stood
  // against the Xiongnu. Two drilled armies of thirty-five, in ranks
  // (formation.js): the legion walks up in its lines, the Han hold theirs
  // and shoot, the ranks relieving each other.
  legion: {
    title: 'Rome against Han',
    place: 'A what-if · the 1st century',
    blurb: { en: 'A legion of the early Empire meets a Han army of crossbowmen: twenty-nine legionaries in segmented iron with scutum and gladius, closed up under their shields in the testudo as they walk up into twenty-nine crossbows; the front ranks meet, the rest hold their places. Six auxiliary horse in mail ride on one flank and six Han horsemen on the other, and charge it when the lines close.', zh: '帝国初年的罗马军团，撞上一支汉军弩兵：二十九名军团兵，环片甲，大盾短剑，盾叠成龟甲阵，顶着二十九张弩一步步往上走；前排接战，其余原地不动。一翼是六名披锁甲的辅助骑兵，另一翼是六名汉骑，两阵一接，就冲进去。' },
    scene: 'plain',
    arena: LEGION.arena,
    camera: { yaw: -0.5, pitch: 0.45, distance: 20, maxDistance: 26 },
    roster: { en: 'Thirty-five a side: twenty-nine legionaries and six auxiliary horse · twenty-nine Han crossbowmen and six horsemen', zh: '每方三十五人：军团兵二十九人、辅助骑兵六人 · 汉军弩手二十九人、骑兵六人' },
    formation: { red: { ...LEGION.ranks, front: LEGION.romanFront }, blue: { ...LEGION.ranks, front: LEGION.hanFront } },
    cast: (random) => legionSides(random),
    // Six horse of an auxiliary ala to the legion's side, six Han horsemen to theirs, in place of the rear rank of the foot.
    wings: {
      arena: LEGION.wingsArena,
      camera: { yaw: -0.5, pitch: 0.45, distance: 31, maxDistance: 40 },
      formation: { red: { wings: { side: 1 } }, blue: { wings: { side: -1 } } },
      cast: (random, sides) => ({
        red: [...sides.red.slice(0, LEGION.perSide - total(LEGION_HORSE.roman)), ...company(LEGION_HORSE.roman, (style) => romanHorseman(random, style))],
        blue: [...sides.blue.slice(0, LEGION.perSide - total(LEGION_HORSE.han)), ...company(LEGION_HORSE.han, (style) => hanHorseman(random, style))],
      }),
    },
    // The armies its sides may be set up from (ARMIES; muster.js).
    armies: { red: ['legion'], blue: ['han'] },
    fighters: [],
  },
  mobei: {
    title: 'Mobei',
    place: 'North of the Gobi · 119 BC',
    blurb: { en: "Wei Qing has crossed the desert to the chanyu's own ground. His foot stand at the edge of the plain, nine dao-and-shield men in iron lamellar before ten crossbowmen who shoot through the gaps between the shields; on both flanks his horse, armoured lancers with the long spear in front, sabre and bow behind; against them come thirty-five Xiongnu, every man a horse archer in felt and leather, riding in to shoot and wheeling away.", zh: '卫青穿过大漠，打到了单于的家门口。他的步兵列在平原边上：九名身披铁札甲的刀盾手在前，十名弩手在后，从盾牌之间的空隙放弩；两翼是他的骑兵，持长矛的甲骑在前，刀骑、弓骑在后；迎面来的是三十五个匈奴人，个个是穿毡裹皮的骑射手，冲上来放一轮箭，拨马就走。' },
    scene: 'mobei',
    arena: MOBEI.arena,
    spread: 1,
    camera: { yaw: -0.5, pitch: 0.42, distance: 40, maxDistance: 60 },
    roster: { en: 'Nine Han shield bearers, ten crossbowmen and fifteen horse · thirty-five Xiongnu horsemen', zh: '汉军刀盾手九人、弩手十人、骑兵十五人 · 匈奴骑兵三十五人' },
    // The shields in front, the crossbowmen in the intervals behind them (`layout`), the horse on both flanks; the Xiongnu a loose mass of riders.
    formation: {
      red: {
        front: MOBEI.hanFront, facing: 'ahead', wings: { back: 0 },
        layout: [...block(MOBEI.shield, { perRow: MOBEI.shield, spacing: MOBEI.interval, rowSpacing: LEGION.ranks.rowSpacing }), ...block(MOBEI.crossbow, { back: LEGION.ranks.rowSpacing, perRow: MOBEI.crossbow, spacing: MOBEI.interval, rowSpacing: LEGION.ranks.rowSpacing })],
      },
      blue: { front: MOBEI.xiongnuFront, spacing: RIDERS_LOOSE.spacing, rowSpacing: RIDERS_LOOSE.rowSpacing, perRow: 9, loose: RIDERS_LOOSE.loose },
    },
    cast: (random) => {
      const shields = Array.from({ length: MOBEI.shield }, () => hanShieldman(random));
      const crossbowmen = Array.from({ length: MOBEI.crossbow }, (_, index) => drilledSoldier(PRESETS.hanCrossbow, random, index === Math.floor(MOBEI.crossbow / 2) ? { name: 'Wei Qing' } : {}));
      // (Each named commander leads his side, `leads`: its general, wherever he stands in its order; sidegeneral.js.)
      crossbowmen[Math.floor(MOBEI.crossbow / 2)].leads = true;
      const lancers = Array.from({ length: MOBEI.lancer }, () => hanHorseman(random, 'hanLance'));
      const xiongnu = company(MOBEI.xiongnu, (style) => xiongnuRider(random, style));
      xiongnu[0] = { ...xiongnu[0], name: 'Yizhixie', leads: true };
      return { red: [...shields, ...crossbowmen, ...lancers, ...company(MOBEI.horse, (style) => hanHorseman(random, style))], blue: xiongnu };
    },
    armies: { red: ['han'], blue: ['xiongnu'] },
    fighters: [],
  },
  carrhae: {
    title: 'Carrhae',
    place: 'The plain by Harran, Mesopotamia · June 53 BC',
    blurb: { en: "Crassus's legion stands in a square under a sky of arrows. Forty legionaries of the Republic in mail and bronze, shields locked, and five of Publius Crassus's Gallic horse; round them ride twenty-one Parthian horse archers, who never close and never run short — the camel train behind them brings fresh arrows — and three cataphracts, man and horse in iron scale, held back for anyone who breaks out.", zh: '克拉苏的军团结成方阵，头顶是满天的箭。四十名共和国军团兵，锁甲铜盔，盾牌相扣，外加小克拉苏手下五名高卢骑兵；二十一名帕提亚骑射手绕着他们打转，从不近身，箭也从不见底——后头骆驼队一驮一驮往上送；另有三名人马俱披铁鳞的具装骑兵，专等谁冲出阵来。' },
    scene: 'carrhae',
    arena: CARRHAE.arena,
    spread: 1,
    camera: { yaw: -0.5, pitch: 0.42, distance: 40, maxDistance: 60 },
    roster: { en: 'Forty legionaries and five Gallic horse · twenty-one horse archers and three cataphracts', zh: '军团兵四十人、高卢骑兵五人 · 骑射手二十一人、具装骑兵三人' },
    formation: {
      // The square stands (`drill`: over the legion's own, which walks up to the enemy), its outer ring facing out every way, shields a wall, the inner ring's a roof (formation.js).
      red: { front: CARRHAE.romanFront, facing: 'ahead', layout: hollowSquare(CARRHAE.square), spacing: CARRHAE.square.spacing, perRow: CARRHAE.square.sides[0], loose: 0.05, drill: CARRHAE.drill, wings: CARRHAE.wings.red },
      blue: { front: CARRHAE.parthianFront, spacing: RIDERS_LOOSE.spacing, rowSpacing: RIDERS_LOOSE.rowSpacing, perRow: 8, loose: RIDERS_LOOSE.loose, train: CARRHAE.train, wings: CARRHAE.wings.blue },
    },
    cast: (random) => {
      const parthians = [...company(CARRHAE.parthians.archer, (style) => parthianRider(random, style, 'archer')), ...company(CARRHAE.parthians.cataphract, (style) => parthianRider(random, style, 'cataphract'))];
      parthians[CARRHAE.parthians.archer.steppeBow] = { ...parthians[CARRHAE.parthians.archer.steppeBow], name: 'Surena', leads: true };
      const legion = Array.from({ length: CARRHAE.legionaries }, (_, index) => republicanLegionary(random, index === 0 ? { name: 'Marcus Licinius Crassus' } : {}));
      legion[0].leads = true;
      const gauls = company(CARRHAE.gauls, (style) => gallicHorseman(random, style));
      gauls[0] = { ...gauls[0], name: 'Publius Licinius Crassus' };
      return { red: [...legion, ...gauls], blue: parthians };
    },
    armies: { red: ['crassus'], blue: ['parthians'] },
    fighters: [],
  },
  catalaunian: {
    title: 'The Catalaunian Plains',
    place: 'Champagne, Gaul · 20 June 451',
    blurb: { en: "Aetius's Romans and Theoderic's Visigoths stand against Attila. Twelve Roman foot in mail with oval shields and spears, and six Roman archers on their flank, hold the line beside eleven Visigoths, six Visigoth horse on the flank; eleven Huns ride round them shooting — horse archers and a few of Attila's nobles — and twenty-four Ostrogoths and Gepids, Attila's subject peoples, come on behind them on foot.", zh: '埃提乌斯的罗马人和狄奥多里克的西哥特人，一同迎战阿提拉。十二名罗马步兵，锁甲、椭圆盾、长矛，侧翼六名罗马弓手，跟十一名西哥特人并肩守住阵线，六名西哥特骑兵护住一翼；十一个匈人绕阵放箭——骑射手，加上几个阿提拉的贵族——后面，二十四名东哥特人和格皮德人，阿提拉治下的附庸，徒步压上来。' },
    scene: 'catalaunian',
    arena: CATALAUNIAN.arena,
    spread: 1,
    camera: { yaw: -0.5, pitch: 0.42, distance: 40, maxDistance: 60 },
    roster: { en: 'Eighteen Romans (six of them archers), eleven Visigoths and six Visigoth horse · eleven Huns on horse, twenty-four Ostrogoths and Gepids', zh: '罗马人十八名（其中弓手六名）、西哥特人十一名、西哥特骑兵六名 · 匈人骑兵十一名、东哥特与格皮德人二十四名' },
    // The Romans and the Visigoths side by side, three deep, the Visigoth horse on the Goths' flank; the Huns in a loose mass of riders, their Germans behind.
    formation: {
      red: {
        front: CATALAUNIAN.front,
        facing: 'ahead',
        layout: [...block(total(CATALAUNIAN.romans), { across: -4, perRow: 6, spacing: 1, rowSpacing: 1.2 }), ...block(total(CATALAUNIAN.archers), { across: -10.5, perRow: 6, spacing: 1, rowSpacing: 1.2 }), ...block(total(CATALAUNIAN.visigoths), { across: 4, perRow: 6, spacing: 1, rowSpacing: 1.2 })],
        spacing: 1, perRow: 14, loose: 0.1, wings: { side: 1, back: 0 },
      },
      blue: {
        front: CATALAUNIAN.front,
        layout: [...block(total(CATALAUNIAN.huns.rider) + total(CATALAUNIAN.huns.noble), { perRow: 9, spacing: RIDERS_LOOSE.spacing, rowSpacing: RIDERS_LOOSE.rowSpacing }), ...block(total(CATALAUNIAN.germans), { back: 25, perRow: 7, spacing: 1.2, rowSpacing: 1.5 })],
        loose: 0.5,
      },
    },
    cast: (random) => {
      const romans = company(CATALAUNIAN.romans, (style) => lateRomanSoldier(random, style));
      romans[0] = { ...romans[0], name: 'Flavius Aetius', leads: true };
      const horse = company(CATALAUNIAN.visigothHorse, (style) => gothWarrior(random, style, 'noble', { mounted: true }));
      horse[0] = { ...horse[0], name: 'Theoderic' };
      horse[1] = { ...horse[1], name: 'Thorismund' };
      const nobles = company(CATALAUNIAN.huns.noble, (style) => hunRider(random, style, 'noble'));
      nobles[0] = { ...nobles[0], name: 'Attila', leads: true };
      return {
        red: [...romans, ...company(CATALAUNIAN.archers, (style) => lateRomanSoldier(random, style)), ...company(CATALAUNIAN.visigoths, (style) => gothWarrior(random, style)), ...horse],
        blue: [...nobles, ...company(CATALAUNIAN.huns.rider, (style) => hunRider(random, style)), ...company(CATALAUNIAN.germans, (style) => gothWarrior(random, style))],
      };
    },
    armies: { red: ['lateRome', 'visigoths'], blue: ['huns', 'germans'] },
    fighters: [],
  },
  rebellion: {
    title: 'Peasant Rebellion',
    place: 'The market square, Maidstone, Kent · June 1381',
    blurb: { en: 'The town has risen. A lord in plate rides in on his destrier, with three of his foot soldiers behind him, to put it down — and meet twenty peasants with spears in the market square.', zh: '镇子反了。一位老爷披着板甲、骑着战马进城来镇压，身后跟着三个步卒——集市广场上，迎面是二十个攥着长矛的农民。' },
    scene: 'town',
    weather: { fog: WEATHER_MIST.rebellion, sky: 0.55, pale: 0.55, sun: 0.9 },
    arena: { halfX: 9, halfZ: 7 },
    // Never further out than the house fronts.
    camera: { yaw: -0.55, pitch: 0.42, distance: 10, maxDistance: 10.5 },
    roster: { en: 'A mounted knight and three foot soldiers · twenty rebels with spears', zh: '骑士一名（骑马）、步卒三名 · 持矛乱民二十名' },
    // Drawn apart a quarter (not SPREAD's half): the square holds no more between its house fronts, the lords' horses behind their foot.
    spread: 1.25,
    // Knights in a tight line, shoulder to shoulder; the rebels a loose crowd, well across the square.
    formation: { red: { front: 4.5, spacing: 0.85 }, blue: { front: 5, spacing: 1.5, rowSpacing: 1.6, loose: 0.55 } },
    // The whole cast, made fresh for each visit (the rebels differ every time).
    cast: (random) => ({
      red: [nobleKnight(random, 'longsword'), footSoldier(random, 'spear'), footSoldier(random, 'bow'), footSoldier(random, 'longsword')],
      blue: Array.from({ length: 20 }, () => rebel(random)),
    }),
    // The lord rides in on his destrier, the foot behind him (the square is only so wide between the house fronts).
    wings: {
      arena: { halfX: 11, halfZ: 8.5 },
      formation: { red: { front: 7.5, spacing: 1.2, wings: { out: 2, back: 1, spacing: 3, release: 14, by: 6 } } },
      cast: (random, sides) => ({ red: sides.red.map((inputs) => (inputs.outfit.kind === 'knight' ? { ...inputs, mounted: true } : inputs)), blue: sides.blue }),
    },
    // The armies its sides may be set up from (ARMIES; muster.js).
    armies: { red: ['lords'], blue: ['commons'] },
    fighters: [],
  },
  hattin: HATTIN_LEVEL,
  thirty: THIRTY_LEVEL,
  agincourt: AGINCOURT_LEVEL,
  cerignola: CERIGNOLA_LEVEL,
  pavia: PAVIA_LEVEL,
  otumba: OTUMBA_LEVEL,
  canton: CANTON_LEVEL,
  sanyuanli: SANYUANLI_LEVEL,
  sekigahara: {
    title: 'Sekigahara',
    place: 'Sekigahara, Mino · 21 October 1600',
    blurb: { en: 'The battle that ends the Sengoku. Thirty-four of the East in red against thirty-five of the West in black and blue, in the morning fog: bows and teppō in front, spears, blades and polearms behind, and three mounted samurai on a flank of each army to charge when the lines close.', zh: '终结战国的一战。晨雾里，东军三十四人着红，西军三十五人着黑蓝：弓和铁炮在前，长枪、刀、长柄兵器在后，两军侧翼各有三名骑马武士，阵线一接就冲进去。' },
    scene: 'sengoku',
    weather: SEKIGAHARA_WEATHER,
    arena: { halfX: 17, halfZ: 11 },
    camera: { yaw: -0.5, pitch: 0.42, distance: 17, maxDistance: 22 },
    roster: { en: 'Thirty-four of the East and thirty-five of the West: mostly ashigaru, a few samurai, three of them on horse a side', zh: '东军三十四人、西军三十五人：多为足轻，武士寥寥，每方三名武士骑马' },
    // Ten abreast: the bows and teppō in the front rows, the blades and polearms behind them.
    formation: { red: { front: 6, spacing: 1.3, rowSpacing: 1.6, shootersFront: SHOOTERS_FRONT_GAP, perRow: 10, loose: 0.3 }, blue: { front: 6, spacing: 1.3, rowSpacing: 1.6, shootersFront: SHOOTERS_FRONT_GAP, perRow: 10, loose: 0.3 } },
    cast: (random) => ({ red: sekigaharaSide(random, 'east', SEKIGAHARA_EAST), blue: sekigaharaSide(random, 'west', SEKIGAHARA_WEST) }),
    // Each army's mounted samurai on its flanks: six a side, in the armies' colours.
    wings: {
      arena: { halfX: 30, halfZ: 16 },
      camera: { yaw: -0.5, pitch: 0.42, distance: 28, maxDistance: 36 },
      formation: { red: { wings: { side: 1 } }, blue: { wings: { side: -1 } } },
      cast: (random, sides) => ({
        red: [...sides.red, ...company(SEKIGAHARA_HORSE, (style) => samuraiHorseman(random, SEKIGAHARA_EAST, style))],
        blue: [...sides.blue, ...company(SEKIGAHARA_HORSE, (style) => samuraiHorseman(random, SEKIGAHARA_WEST, style))],
      }),
    },
    // The armies its sides may be set up from (ARMIES; muster.js).
    armies: { red: ['east'], blue: ['west'] },
    fighters: [],
  },
  nagashino: NAGASHINO_LEVEL,
  pyongyang: {
    title: 'Pyongyang',
    place: 'Pyongyang, Joseon · 8 February 1593',
    blurb: { en: 'The Ming army retakes the city from the Japanese. Twenty-four Ming foot — elites in plated brigandine with guandao and guns, brigandine men with sword and shield, spear and gun, and a few of the drilled southern infantry with the wolf-brush spear — and thirteen of Li Rusong\'s horsemen in iron lamellar on the flank, against thirty-four Japanese samurai and ashigaru and three mounted samurai.', zh: '明军从日军手里夺回平壤。明军步卒二十四人——精锐披钉甲，使大刀、放火铳；布面甲兵持刀牌、长枪、鸟铳；还有几名操练有素的南兵，持狼筅——侧翼是李如松的十三名铁札甲骑兵，对阵日本武士和足轻三十四人，另有骑马武士三人。' },
    // Fought in the town (places/pyongyang-city.js PY_TOWN_FIGHT): on the broad street where the market street crosses it,
    // the Ming come on from the west gate quarter they broke into, the Japanese out through their barricade's gateway
    // before the governor's quarter to throw them back; a junction 20 m wide between the yard walls, the houses solid
    // (the arena's `terrain`). It was the gate square's east side, where the lines met in the avenue's 7 m mouth among
    // the shops and the bell pavilion (the user's call, 2026-11-27: the armies to meet in a slightly open space).
    scene: 'pyongyangtown',
    climate: 'pyongyang',
    arena: { halfX: 14, halfZ: 9, get terrain() { return pyongyangTownTerrain(); } },
    camera: { yaw: -0.5, pitch: 0.42, distance: 15, maxDistance: 19 },
    roster: { en: 'Thirty-seven Ming (thirteen on horse) · thirty-seven Japanese (three on horse)', zh: '明军三十七人（十三骑） · 日军三十七人（三骑）' },
    formation: { red: { front: 5, spacing: 1.3, rowSpacing: 1.6, shootersFront: SHOOTERS_FRONT_GAP, perRow: 8, loose: 0.3 }, blue: { front: 5, spacing: 1.3, rowSpacing: 1.6, shootersFront: SHOOTERS_FRONT_GAP, perRow: 8, loose: 0.3 } },
    cast: (random) => pyongyangSides(random),
    wings: {
      // (No longer than the street's room: SPREAD.room.pyongyangtown. As wide as the side streets' mouths at the crossing;
      // the street itself is 20 m between its yard walls, which the terrain holds.)
      arena: { halfX: 26, halfZ: 15, get terrain() { return pyongyangTownTerrain(); } },
      camera: { yaw: -0.5, pitch: 0.42, distance: 26, maxDistance: 33 },
      // The horse two abreast close outside the foot's line ends (`out` 1 m; WINGS' 2.5 m and three abreast would put the
      // outer files in the yards beyond the street's walls, PY_CITY.broad).
      formation: { red: { wings: { side: 1, out: 1, abreast: 2 } }, blue: { wings: { side: -1, out: 1, abreast: 2 } } },
      // Where a side set up by hand may stand (muster.js zoneOf): its half of the street between the yard walls (|z| under
      // PY_CITY.broad's 10 m less a man's room), from 3 m short of the middle to its end of the field.
      zones: { red: { x: [-25.4, -3], z: [-9.2, 9.2] }, blue: { x: [3, 25.4], z: [-9.2, 9.2] } },
      cast: (random, sides) => ({ red: [...sides.red, ...company(PYONGYANG_HORSE, (style) => mingHorseman(random, style))], blue: [...sides.blue, ...company(PYONGYANG_JAPANESE_HORSE, (style) => samuraiHorseman(random, SEKIGAHARA_WEST, style))] }),
    },
    // The armies its sides may be set up from (ARMIES; muster.js).
    armies: { red: ['ming'], blue: ['west'] },
    fighters: [],
  },
  byeokjegwan: BYEOKJEGWAN_LEVEL,
  ronin47: RONIN47_LEVEL,
  shiroyama: SHIROYAMA_LEVEL,
  sarhu: {
    title: 'Sarhu',
    place: 'Sarhu and Jiefan, by the Hun River, Liaodong · 14 April 1619',
    blurb: { en: "Du Song's column has crossed the Hun River ahead of the other three, and Nurhaci has brought his eight banners against it alone. Thirty of the Ming — a few of Du Song's household elite, regulars in brigandine and garrison men, a handful of gunners in front — meet twenty-eight banner men in studded coats of plates, spears, sabres and guandao before the archers with the heavy Manchu bow, and three Bayara of the guard riding on the flank with the heavy spear. The Ming had more guns; the fight went on into the dusk and the mist, and wet powder and the columns' distance from each other did the rest.", zh: '杜松这一路抢在另外三路前头渡过浑河，努尔哈赤就把八旗全压在他一路上。明军三十人——杜松的几个家丁精锐，布面甲兵，卫所兵，前头一小撮火铳手——迎面是二十八名八旗兵：钉甲，长枪、腰刀、大刀在前，后头是拉重弓的弓手，侧翼还有三骑巴牙喇，提着重枪包抄。明军火器多；可仗打进了黄昏和雾里，火药受了潮，四路兵又隔得老远——剩下的就不用说了。' },
    scene: 'sarhu',
    weather: { fog: WEATHER_MIST.sarhu, sky: 0.6, pale: 0.6, sun: 0.7 },
    arena: { halfX: 14, halfZ: 9 },
    camera: { yaw: -0.5, pitch: 0.42, distance: 15, maxDistance: 19 },
    roster: { en: 'Thirty Ming: three elite, seventeen in brigandine, ten garrison men · thirty-one of the Eight Banners, three of them Bayara on horse', zh: '明军三十人：精锐三人、布面甲兵十七人、卫所兵十人 · 八旗兵三十一人，其中巴牙喇三骑' },
    formation: { red: { front: 5, spacing: 1.3, rowSpacing: 1.6, shootersFront: SHOOTERS_FRONT_GAP, perRow: 8, loose: 0.3 }, blue: { front: 5, spacing: 1.2, rowSpacing: 1.5, perRow: 8, loose: 0.2 } },
    cast: (random) => sarhuSides(random),
    wings: {
      arena: { halfX: 28, halfZ: 15 },
      camera: { yaw: -0.5, pitch: 0.42, distance: 26, maxDistance: 33 },
      formation: { blue: { wings: { side: -1 } } },
      cast: (random, sides) => {
        const bayara = company(SARHU.bayara, (style) => bannerman(random, style, 'bayara', { mounted: true }));
        bayara[0] = { ...bayara[0], name: 'Yangguri' };
        return { red: sides.red, blue: [...sides.blue, ...bayara] };
      },
    },
    // The armies its sides may be set up from (ARMIES; muster.js).
    armies: { red: ['ming'], blue: ['banners'] },
    fighters: [],
  },
  cajamarca: {
    title: 'Cajamarca',
    place: 'The square of Cajamarca, Peru · 16 November 1532',
    blurb: { en: "Late in the afternoon Atahualpa is carried into the walled square among his lords and attendants, unarmed by his own order, in their finest woven tunics. Pizarro's men wait out of sight in the doorways of the long halls round it: steel, horses and guns these people have never seen. At the signal Candia's gun fires and horse and foot burst out from every side.", zh: '日头偏西，阿塔瓦尔帕被抬进四面围墙的广场，身边簇拥着贵族和侍从，个个穿最好的织袍，照他自己的命令，谁都没带兵器。皮萨罗的人藏在四周长厅的门洞里，不露面：钢铁、马、火枪，这些人一样也没见过。信号一到，坎迪亚的炮一响，马兵步兵从四面八方杀出来。' },
    scene: 'cajamarca',
    arena: { halfX: 16, halfZ: 11 },
    camera: { yaw: -0.5, pitch: 0.48, distance: 19, maxDistance: 25 },
    roster: { en: 'Fourteen Spaniards, five of them on horse · Atahualpa and fifty-one of his retinue', zh: '西班牙人十四名，五名骑马 · 阿塔瓦尔帕及扈从五十一人' },
    // Each man where the ambush put him (`layout`, from no front); the Spaniards hidden till the signal (`ambush`: ai.js springAmbush).
    formation: {
      red: { front: 0, layout: cajamarcaLayout('red', CAJAMARCA.spanish.map(([, , spot]) => spot)), loose: 0.1, ambush: { signal: CAJAMARCA.signal } },
      blue: { front: 0, layout: cajamarcaLayout('blue', crowdSpots(CAJAMARCA_INCA, CAJAMARCA.crowd)), loose: CAJAMARCA.crowd.loose },
    },
    cast: (random) => ({ red: cajamarcaSpaniards(random), blue: cajamarcaInca(random) }),
    // The armies its sides may be set up from (ARMIES; muster.js).
    armies: { red: ['spanish'], blue: ['inca'] },
    fighters: [],
  },
  zeelandia: {
    title: 'Fort Zeelandia',
    place: 'Baxemboy, Formosa · 1661',
    blurb: { en: "Koxinga lands to take Fort Zeelandia. The VOC's musketeers, pikemen and halberdiers march out to meet his army on the sand: a few iron men in scale and iron faces with their long sabres and rattan shields, garrison troops and a few Japanese.", zh: '郑成功登陆，要拿热兰遮城。荷兰东印度公司的火枪手、长枪兵和戟兵开出城，在沙滩上迎战他的大军：几名戴铁面、披鳞甲的铁人，营兵，还有几个日本人。' },
    scene: 'coastFort',
    arena: { halfX: 15, halfZ: 10 },
    camera: { yaw: -0.5, pitch: 0.42, distance: 16, maxDistance: 20 },
    roster: { en: 'Eighteen Dutch · twenty-six of Koxinga\'s army', zh: '荷兰人十八名 · 郑成功部二十六人' },
    formation: { red: { front: 5, spacing: 1.2, rowSpacing: 1.5, shootersFront: SHOOTERS_FRONT_GAP, perRow: 9, loose: 0.15 }, blue: { front: 5, spacing: 1.2, rowSpacing: 1.6, shootersFront: SHOOTERS_FRONT_GAP, perRow: 10, loose: 0.35 } },
    cast: (random) => {
      const army = ZEELANDIA.koxinga;
      // The iron men (OUTFITS ironMan): the long zhanmadao, or the dao behind the great rattan shield.
      const ironMen = company(army.ironMan, (style) => mingSoldier(random, style, 'ironMan', { people: 'mingSouth' }));
      const regulars = company(army.brigandine, (style) => mingSoldier(random, style, 'brigandine', { people: 'mingSouth' }));
      const lamellar = company(army.lamellar, (style) => mingSoldier(random, style, 'brigandine', { people: 'mingSouth', design: 3 + Math.floor(random() * 2) }));
      const garrison = company(army.garrison, (style) => mingSoldier(random, style, 'garrison', { people: 'mingSouth' }));
      return {
        red: shootersBehind(company(ZEELANDIA.dutch, (type) => europeanSoldier(random, type))),
        blue: shootersBehind([...ironMen, ...regulars, ...lamellar, ...garrison, ...company(army.ronin, (style) => roninWarrior(random, style))]),
      };
    },
    // The armies its sides may be set up from (ARMIES; muster.js).
    armies: { red: ['dutch'], blue: ['koxinga'] },
    fighters: [],
  },
  nanjing: {
    title: 'Nanjing',
    place: 'The hills outside Nanjing · 9 September 1659',
    blurb: { en: "Koxinga's army has sat before Nanjing for a fortnight, waiting for the city to yield. At dawn the garrison comes out: Manchu horse round the flank, the banners up the hill. In front of his line, his iron men in scale and iron faces with their long sabres and rattan shields; behind them the coast's levies.", zh: '郑成功大军围南京半月，坐等开城。拂晓，城中守军杀出：满洲骑兵绕侧翼，八旗步卒上山。阵前是他的铁人，鳞甲铁面，长柄斩马刀，大藤牌；身后是沿海的乡兵。' },
    scene: 'field',
    // The sortie at dawn: the field at first light under a mist.
    weather: dawnMist('dawn'),
    // The lower Yangzi in early September: hot and close.
    climate: 'nanjing1659',
    arena: { halfX: 14, halfZ: 9 },
    camera: { yaw: -0.5, pitch: 0.42, distance: 15, maxDistance: 19 },
    roster: { en: 'Thirty-four of Koxinga\'s army, eight of them iron men · thirty-four of the Eight Banners, eight Bayara on horse', zh: '郑成功部三十四人，其中铁人八名 · 八旗兵三十四人，其中巴牙喇八骑' },
    // His line close and in order (the iron men's whole worth was the line, `loose` low); the banners' looser.
    formation: { red: { front: 6, spacing: 1.15, rowSpacing: 1.45, shootersFront: SHOOTERS_FRONT_GAP, perRow: 8, loose: 0.12 }, blue: { front: 5, spacing: 1.2, rowSpacing: 1.5, perRow: 8, loose: 0.25 } },
    cast: (random) => nanjingSides(random),
    wings: {
      arena: { halfX: 28, halfZ: 15 },
      camera: { yaw: -0.5, pitch: 0.42, distance: 26, maxDistance: 33 },
      formation: { blue: { wings: { side: -1 } } },
      cast: (random, sides) => ({ red: sides.red, blue: [...sides.blue, ...company(NANJING.bayara, (style) => bannerman(random, style, 'bayara', { mounted: true }))] }),
    },
    armies: { red: ['koxinga'], blue: ['banners'] },
    // (His rōnin were Zeelandia's few, not this army's: muster.js unitsOf `leave`.)
    leave: { red: ['koxinga.ronin'] },
    fighters: [],
  },
  mohi: MOHI_LEVEL,
  ainJalut: AIN_JALUT_LEVEL,
  tumu: TUMU_LEVEL,
  rhodes: {
    title: 'Siege of Rhodes',
    place: 'Bastion of Aragon, Rhodes · 24 September 1522',
    blurb: { en: "Süleyman's general assault on the breaches. The Knights of St John in plate, with their sergeants and gunners, meet a wave of azaps, levied foot in tunics and iron caps with spear and bow, and behind them a core of Janissaries with yatagan and gun and a few heavy men in mail-and-plate.", zh: '苏莱曼对城墙缺口发起总攻。圣约翰骑士团的骑士披板甲，带军士和炮手迎战：对面先涌上来一波阿扎普，征来的步卒，穿布袍、戴铁盔，拿长矛和弓；后面是挥弯刀、放火枪的耶尼切里骨干，和几个披锁子连板甲的重兵。' },
    // The breach in the Order's walls (render.js buildHospitallerFort), its stubs the level's works.
    scene: 'hospitallerFort',
    arena: { halfX: 15, halfZ: 10, works: breachWorks(RHODES.breach, { halfX: 15, halfZ: 10 }) },
    camera: { yaw: -0.5, pitch: 0.42, distance: 16, maxDistance: 20 },
    roster: { en: 'Fifteen of the Order · a wave of fifty Ottomans', zh: '骑士团十五人 · 奥斯曼军一波五十人' },
    // In the breach as Malta's garrison is (MALTA.front): their first rank in the gap, holding it; the wave drawn up in the ditch.
    formation: { red: { front: MALTA.front.garrison, spacing: 1.1, rowSpacing: 1.3, shootersFront: SHOOTERS_FRONT_GAP, perRow: 7, loose: 0.1, drill: HOLD_GROUND }, blue: { front: MALTA.front.ottomans, spacing: 1.2, rowSpacing: 1.6, shootersFront: SHOOTERS_FRONT_GAP, perRow: 10, loose: 0.4 } },
    cast: (random) => ({
      red: shootersBehind([...company(RHODES.hospitallers.knight, (style) => hospitaller(random, style, 'knight')), ...company(RHODES.hospitallers.sergeant, (style) => hospitaller(random, style, 'sergeant'))]),
      blue: shootersBehind([...company(RHODES.ottomans.heavy, (style) => ottomanSoldier(random, style, 'heavy')), ...company(RHODES.ottomans.janissary, (style) => ottomanSoldier(random, style, 'janissary')), ...company(RHODES.ottomans.azap, (style) => ottomanSoldier(random, style, 'azap'))]),
    }),
    // The armies its sides may be set up from (ARMIES; muster.js).
    armies: { red: ['hospitallers'], blue: ['ottomans'] },
    fighters: [],
  },
  malta: MALTA_LEVEL,
  wokou: {
    title: 'Wokou raid',
    place: 'A water town, Zhejiang · 1554',
    blurb: { en: 'Sea raiders come up the canals in the morning mist: Chinese pirates of the coast with dao and spears, and out ahead of them at a run a few rōnin and one samurai without his helmet, the long swords of the band. Hardly a gun among them. In the market square by the bridge they meet the town\'s garrison, more of them than the raiders: old men, thin boys and the underfed in hemp vests, spears and dao and a few bows, no guns, and a pair of brigandine regulars among them.', zh: '晨雾里，一伙海寇顺着河道摸上来：多是沿海的中国海盗，提着腰刀长枪；前头冲着几个浪人，还有一个没戴头盔的武士，是这伙人里使长刀的。几乎不见火器。桥边集市上，他们撞上了镇里的守军，人比倭寇多：老头、瘦小子、吃不饱的穷汉，一身麻布坎肩，长枪腰刀，几张弓，没有火器，当中夹着两个穿布面甲的正兵。' },
    scene: 'jiangnan',
    weather: { fog: WEATHER_MIST.wokou, sky: 0.75, pale: 0.7, mistLine: [-1, 7], sun: 0.85 },
    arena: { halfX: 14, halfZ: 9 },
    camera: { yaw: -0.5, pitch: 0.42, distance: 15, maxDistance: 19 },
    roster: { en: 'Twenty-six raiders · thirty-four garrison', zh: '倭寇二十六人 · 守军三十四人' },
    formation: { red: raidersOrder(WOKOU.raid), blue: WOKOU_GARRISON_ORDER },
    cast: (random) => ({
      red: wokouRaiders(random, WOKOU.raid),
      blue: shootersBehind([...company(WOKOU.garrison.brigandine, (style) => mingSoldier(random, style, 'brigandine', { people: 'mingCoast', design: WOKOU.design.brigandine })), ...company(WOKOU.garrison.garrison, (style) => mingSoldier(random, style, 'garrison', { people: 'mingCoast', design: WOKOU.design.garrison }))]),
    }),
    // The armies its sides may be set up from (ARMIES; muster.js).
    armies: { red: ['raiders'], blue: ['coast'] },
    fighters: [],
  },
  qiJiguang: qiJiguangLevel(),
  port: {
    title: 'Pier 9',
    place: 'Container port, Yokohama · 2:15 a.m.',
    blurb: { en: 'A raid on a handover between the containers. Four SWAT officers — two pistols, two batons — against six yakuza: four knives, a katana, and one gun.', zh: '集装箱堆里一场交货，被人堵了。四名特警——两把手枪、两根警棍——对六个极道：四把刀，一把武士刀，一支枪。' },
    scene: 'port',
    arena: { halfX: 10, halfZ: 6 },
    camera: { yaw: -0.6, pitch: 0.36, distance: 9, maxDistance: 11 },
    weather: WEATHER_SEA_FOG,
    roster: { en: 'Four SWAT officers · six yakuza', zh: '特警四名 · 极道六人' },
    formation: { red: { front: 4.5, spacing: 1.4 }, blue: { front: 4.5, spacing: 1.3, loose: 0.4 } },
    cast: (random) => ({
      red: [swatOfficer(random, 'handgun'), swatOfficer(random, 'baton'), swatOfficer(random, 'baton'), swatOfficer(random, 'handgun')],
      blue: [yakuza(random, 'knife'), yakuza(random, 'katana'), yakuza(random, 'knife'), yakuza(random, 'handgun'), yakuza(random, 'knife'), yakuza(random, 'knife')],
    }),
    // The armies its sides may be set up from (ARMIES; muster.js).
    armies: { red: ['swat', 'infantry'], blue: ['yakuza'] },
    fighters: [],
  },
  pride: {
    title: 'Frye vs. Takayama',
    place: 'Saitama Super Arena, Japan · 23 June 2002',
    blurb: { en: 'Two big men, one hand each on the back of the other\'s neck, trading punches face to face until one of them drops.', zh: '两个大块头，各用一只手扣住对方后颈，脸贴着脸对轰，直到有一个先倒下。' },
    scene: 'stadium',
    arena: { halfX: 3, halfZ: 3 },
    // Stood up again after a knockdown, as the referee would: it ends standing.
    rules: { noPins: true },
    camera: { yaw: -0.35, pitch: 0.14, distance: 4.6 },
    // Bodies given by fat, not weight: the training sets the muscle, and the weight follows.
    fighters: [
      {
        name: 'Don Frye', style: 'clinchBrawl', sex: 'male', heightCm: 185, bodyFat: 0.12, frame: 'large', age: 36, exercise: 0.82,
        outfit: { kind: 'mma', design: 0, colors: { bottom: '#16161a' } }, accessories: [],
        look: { skinTone: 'lightTan', hairStyle: 'buzz', hairColor: '#3a2a1c', facialHair: 'handlebar', eyeColor: 'brown', faceShape: 'seinen' },
      },
      {
        name: 'Yoshihiro Takayama', style: 'clinchBrawl', sex: 'male', heightCm: 196, bodyFat: 0.14, frame: 'large', age: 35, exercise: 0.65,
        outfit: { kind: 'mma', design: 0, colors: { bottom: '#1f2a52' } }, accessories: [],
        look: { skinTone: 'lightTan', hairStyle: 'long', hairColor: '#c9a25e', facialHair: 'none', eyeColor: 'brown', faceShape: 'seinen' },
      },
    ],
  },
  subway: {
    title: 'Last Train',
    place: 'New York subway platform, 1:40 a.m.',
    blurb: { en: 'A shoulder barged on the stairs. No ring, no gloves, no referee — a strip of platform between the pillars and the yellow edge.', zh: '楼梯上撞了一下肩膀。没有擂台，没有拳套，没有裁判——只有柱子和黄线之间的一窄条站台。' },
    scene: 'subway',
    // The platform between the stair wall and the edge strip; past the strip, the edge drops to the tracks.
    arena: SUBWAY_ARENA,
    camera: { yaw: -0.25, pitch: 0.14, distance: 5.4 },
    fighters: [
      {
        name: 'Simon', style: 'street', sex: 'male', heightCm: 183, weightKg: 72, frame: 'medium', age: 27, exercise: 0.35,
        outfit: { kind: 'casual', design: 1, colors: { top: '#24324a', bottom: '#2b3550' } }, accessories: ['headset'],
        look: { skinTone: 'lightTan', hairStyle: 'midLong', hairColor: '#120d0a', facialHair: 'none', eyeColor: 'brown' },
      },
      {
        name: 'Dre', style: 'street', sex: 'male', heightCm: 180, weightKg: 75, frame: 'medium', age: 25, exercise: 0.4,
        outfit: { kind: 'casual', design: 2, colors: { top: '#7a2230', bottom: '#26262b' } }, accessories: [],
        look: { skinTone: 'deep', hairStyle: 'dreads', hairColor: '#1a120c', facialHair: 'stubble', eyeColor: 'brown' },
      },
    ],
    // Each side's friends, for a team fight: changes to that side's lead.
    crews: {
      red: [
        { name: 'Tomo', heightCm: 176, weightKg: 68, age: 24, outfit: { kind: 'casual', design: 2, colors: { top: '#1c1c20', bottom: '#2b3550' } }, accessories: [], look: { hairStyle: 'spiky', skinTone: 'lightTan' } },
        { name: 'Jae', heightCm: 185, weightKg: 84, age: 29, exercise: 0.5, outfit: { kind: 'casual', design: 1, colors: { top: '#e4e4e6', bottom: '#26262b' } }, accessories: [], look: { hairStyle: 'fade', skinTone: 'light' } },
      ],
      blue: [
        { name: 'Marco', heightCm: 174, weightKg: 79, age: 30, outfit: { kind: 'casual', design: 1, colors: { top: '#4a5233', bottom: '#2b3550' } }, look: { hairStyle: 'buzz', skinTone: 'tan', facialHair: 'beard' } },
        { name: 'Kofi', heightCm: 188, weightKg: 82, age: 23, exercise: 0.45, outfit: { kind: 'casual', design: 2, colors: { top: '#6b6e74', bottom: '#1c1c20' } }, look: { hairStyle: 'cornrows', skinTone: 'deep' } },
      ],
    },
  },
};

// A battle's named men stand as their units are, not varied (cast.js pinNamed): its generals and the men it names.
for (const scenario of Object.values(SCENARIOS)) {
  for (const owner of [scenario, scenario.wings]) {
    if (!owner?.cast) continue;
    const cast = owner.cast;
    owner.cast = (...args) => pinNamedSides(cast(...args));
  }
}

/** Fighter inputs for a scenario: each body fed to its stated weight. */
export function scenarioFighters(scenario) {
  return scenario.fighters.map((entry, index) => {
    const { weightKg, bodyFat, ...rest } = entry;
    const inputs = normaliseInputs(rest);
    const lean = (FRAMES[inputs.frame] ?? FRAMES.medium).lean;
    inputs.calories = Math.round(bodyFat ? caloriesForBodyFat(inputs, bodyFat, lean) : caloriesForWeight(inputs, weightKg, lean));
    return { inputs, corner: index === 0 ? 'red' : 'blue' };
  });
}

/** A crew member: the side's lead, changed as the crew entry says, fed to its weight. */
export function crewFighter(lead, entry) {
  const { weightKg, ...changes } = entry;
  const inputs = normaliseInputs({ ...lead, ...changes, outfit: { ...lead.outfit, ...changes.outfit }, look: { ...lead.look, ...changes.look } });
  inputs.calories = Math.round(caloriesForWeight(inputs, weightKg, (FRAMES[inputs.frame] ?? FRAMES.medium).lean));
  return inputs;
}

/** A world for a scenario: its fighters on its floor. */
export function scenarioWorld(key, seed = 1) {
  const scenario = battleOf(key);
  // A battle's armies are drawn from its cast, at the same seed.
  const fighters = scenario.cast ? Object.entries(scenario.cast(seededRandom(seed))).flatMap(([corner, side]) => side.map((inputs) => ({ inputs, corner }))) : scenarioFighters(scenario);
  return createWorld(fighters, { seed, arena: scenario.arena, rules: scenario.rules, formation: scenario.formation, place: scenario.scene, climate: scenario.climate });
}

// ---- The Order of the Plumb Line (factions.js optimal): a hypothetical army ----

// What a rich empire of c. 1520-1550 would field if it bought only for effect and cost: a fictional militant order, its every
// man drilled and steady (`discipline` 1, as Qi Jiguang's; its kits' `courage`, outfitsets.js). Five tiers (cast.js ORDER_RANKS):
// alpha the brother-knights on barded horse, sent in to break a stalemate; beta the brothers on foot in the same harness with
// the pollaxe, who hold; gamma the light horse, who take ground and hunt horse and shot; delta pike and shot, who shape the
// field; epsilon the lay brothers with the spear-gun, one shot and then the point set for horse.
Object.assign(ARMIES, {
  optimal: {
    label: 'The Order of the Plumb Line',
    discipline: 1,
    // It fights by doctrine, not orders (doctrine.js: its pods, no general on the field, no order bar).
    doctrine: 'pods',
    // It musters by promotion, not by the roll (randomarmy.js pyramidCounts): a man rises a tier by results, so its tiers stand
    // in a fixed pyramid, these shares of its men (scaled to the silver or the men asked; the alpha one at least in an army of
    // `alphaFrom` men; what is left over goes to the base). Two bases (the user's, 2026-12-03): the epsilon lancer, the design (the
    // least cost that brings down the enemy's most elite man), and the epsilon gunner kept to switch back to. Measured against
    // the enemy panel at equal silver (nine armies, the open field): gunners won 9/9, K:D 6.2, silver lost 2.7:1, the epsilons
    // 33% of the losses and 1 elite man; lancers (shot 8, lancers 8) won 8/9, K:D 5.1, 2.0:1, the epsilons 55% of the losses
    // and 34 elite men. Three shot traded for four lancers (the shot were the line's dearest losses): 9/9, K:D 5.3, 2.2:1, the
    // epsilons 62% of the losses and 44 elite men; one alpha lost in nine battles.
    // A pyramid's `styles` ({ rank: { style: share } }, the first style's men first, so the front ranks) arms a rank's men by
    // data, else each carries the rank's first style: delta's foot the pike (set for horse) or the halberd (not set: it stood
    // inside the square), or pikes in front and halberds behind as the pike-and-shot blocks carried them.
    pyramids: {
      lancers: { shares: { alpha: 1, beta: 4, gamma: 4, pike: 10, shot: 5, lancer: 12 }, alphaFrom: 12, top: 'alpha', base: 'lancer' },
      gunners: { shares: { alpha: 1, beta: 4, gamma: 4, pike: 10, shot: 8, epsilon: 8 }, alphaFrom: 12, top: 'alpha', base: 'epsilon' },
    },
    ranks: {
      alpha: { label: 'Alpha — brother-knight', kinds: ['knight'], designs: [5], mounted: true, styles: ['lance'], make: (random, style) => orderMan(random, 'alpha', style) },
      beta: { label: 'Beta — brother on foot', kinds: ['knight'], designs: [6], styles: ['warhammer'], make: (random, style) => orderMan(random, 'beta', style) },
      gamma: { label: 'Gamma — light horse', kinds: ['conquistadorPlate'], designs: [6], mounted: true, styles: ['espadaRodela'], make: (random, style) => orderMan(random, 'gamma', style) },
      pike: { label: 'Delta — pikeman', kinds: ['conquistadorPlate'], designs: [5], styles: ['pike', 'halberd'], make: (random, style) => orderMan(random, 'pike', style) },
      shot: { label: 'Delta — arquebusier', kinds: ['footman'], designs: [5], styles: ['matchlock'], make: (random, style) => orderMan(random, 'shot', style) },
      epsilon: { label: 'Epsilon — lay brother', kinds: ['conquistadorPlate'], designs: [7], styles: ['spearGun'], make: (random, style) => orderMan(random, 'epsilon', style) },
      lancer: { label: 'Epsilon — lancer on the Plan', kinds: ['conquistadorPlate'], designs: [7], mounted: true, styles: ['lance'], make: (random, style) => orderMan(random, 'lancer', style) },
    },
  },
});
// The pyramid it musters by: the lancers (the design); ARMIES.optimal.pyramids.gunners to switch back.
ARMIES.optimal.pyramid = ARMIES.optimal.pyramids.lancers;
