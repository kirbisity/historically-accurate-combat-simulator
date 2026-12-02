// Hair by people and period: how the men and women of each of the game's peoples wore their hair in the period its units are
// from, as a weighted choice (HAIR_CUSTOMS), and the one place a fighter's drawn hair is decided (hairStyleFor). Drawing only:
// the simulation never reads hair.
//
// A fighter made on the spot (cast.js: a team-mate, a soldier of an army, `look.hairDealt`) is dealt a style from his
// people's custom by his own seed (his name, build and kit: the same man is dealt the same style every time, and the men of a
// unit differ); a kit that dresses every man in it one way (outfits.js `hairStyle`: the samurai's sakayaki) holds for every
// man in it, as it did; a named character keeps the hair he was given; and a design that sets the hair (a sumo's topknot, a
// monk's shaven head) sets it. A custom is found by the fighter's kit (KIT_HAIR), else his faction's (FACTION_HAIR), else
// today's ('modern'): the styles of the twentieth century and after are in the modern customs only, so they are never dealt
// to a fighter of an earlier period, though anyone can be given any style in the builders.
//
// Shares are by history (the sources named beside each), not by the reference sheet's captions: the sheet's Viking undercut
// and its Mongol braid are modern screen inventions, dealt to no one (the Mongols are dealt the kegül the friars described);
// the sheet's Maasai braids are the young warrior's (moran's), not a woman's (Maasai women shave the head), and there are no
// East African, Plains or Norse units for its Maasai, Native American or shieldmaiden braids to be dealt to.

import { OUTFITS, factionOf } from './outfits.js';
import { hairShapeOf, hairStyleKey } from './hairmass.js';

/**
 * Each custom: `male` and `female`, each { style: share } (shares need not sum to 1), and `why`, its sources in a line. The
 * keys are the hairmass.js styles (aliases resolved).
 */
export const HAIR_CUSTOMS = {
  // Rome, Republic and early Empire: soldiers and citizens cropped short (the portraits from Caesar to Trajan; Hadrian's beard
  // and fuller hair after 117); women's hair dressed up, the Flavian and Antonine braided buns.
  rome: { male: { caesar: 0.7, cleanShort: 0.2, buzz: 0.1 }, female: { matronUpdo: 0.75, bun: 0.25 }, why: 'Imperial portrait busts and the soldiers of Trajan\'s Column: cropped hair; matrons\' braided buns (Flavian, Antonine portraits).' },
  // The late Empire's soldiers (4th-5th c.): longer, the fringe cut round (the mosaics of Piazza Armerina, the Missorium of
  // Theodosius), many of them Germanic recruits wearing their hair long.
  lateRome: { male: { pageboy: 0.45, caesar: 0.3, cleanShort: 0.15, long: 0.1 }, female: { matronUpdo: 0.5, bun: 0.5 }, why: 'Late Roman soldiers on the Piazza Armerina mosaics and the Missorium of Theodosius: hair to the collar, cut round at the brow.' },
  // The arena: slaves and freedmen, hair cropped; the retiarius bare-headed with it short.
  gladiators: { male: { caesar: 0.5, buzz: 0.3, cleanShort: 0.2 }, female: { bun: 1 }, why: 'Gladiator reliefs and mosaics (Zliten, Borghese): cropped hair under the helmet.' },
  // The Goths and the Germanic peoples under Attila: free men wore the hair long (the Visigothic nobles were the capillati,
  // the long-haired), the Suebi in a knot (Tacitus, Germania 38); women's long hair braided or knotted.
  goths: { male: { long: 0.35, longWaves: 0.25, pageboy: 0.2, bun: 0.1, ponytail: 0.1 }, female: { braidedUpdo: 0.4, long: 0.3, bun: 0.3 }, why: 'The Visigothic capillati (long-haired nobles), the Suebian knot (Tacitus, Germania 38), Roman depictions of Germanic warriors.' },
  // Parthia: full curled hair bound with a fillet (the Arsacid coins, the Shami bronze), worn bushy at the sides.
  parthians: { male: { renaissanceCurls: 0.5, longWaves: 0.3, bun: 0.2 }, female: { long: 0.5, braidedUpdo: 0.5 }, why: 'Arsacid coin portraits and the Shami bronze: full, curled hair bushed out at the sides under a fillet.' },
  // The steppe under the Mongols and after (13th-15th c.): the kegül, the crown shaved, a forelock, two braids looped behind
  // the ears (John of Plano Carpini, William of Rubruck); women's hair in two braids before the shoulders under the headdress.
  steppe: { male: { kegul: 0.85, long: 0.15 }, female: { nativeBraids: 0.7, long: 0.3 }, why: 'Carpini and Rubruck (1240s-50s): the Mongols shave the crown in a band, leave a forelock and plait the rest behind the ears; women wear two braids.' },
  // The Xiongnu and the Huns: unbound hair or braids (the Chinese "pifa", hair let down; the Noin-Ula braids buried with the
  // dead); not the Mongols' shaved band, which is later.
  hunnic: { male: { long: 0.45, ponytail: 0.3, kegul: 0.25 }, female: { nativeBraids: 0.6, long: 0.4 }, why: 'Chinese accounts of the Xiongnu letting the hair down; braids among the Noin-Ula burials; Hunnic customs little recorded.' },
  // The Cumans and Kipchaks: long hair in braids at the back (the stone figures, kamennye baby, of the Pontic steppe), the
  // crown partly shaved as other Turkic peoples did.
  cumans: { male: { kegul: 0.55, ponytail: 0.25, long: 0.2 }, female: { nativeBraids: 0.7, long: 0.3 }, why: 'Cuman stone figures of the Pontic steppe show braids down the back; Turkic shaving of the crown as among the Mongols.' },
  // Medieval Europe (11th-15th c.): men's hair cut round at the jaw or the ears with a fringe (the bowl cut and pageboy of the
  // Bayeux Tapestry's Normans to the 15th century), shorter in war, long locks in the 12th century; women's hair braided and
  // pinned up (married women covered it).
  medieval: { male: { pageboy: 0.45, cleanShort: 0.25, longWaves: 0.15, caesar: 0.15 }, female: { braidedUpdo: 0.55, long: 0.25, bun: 0.2 }, why: 'Bayeux Tapestry to 15th-c. painting: hair cut round with a fringe (the bowl and pageboy), long locks in the 12th c.; women\'s braids pinned up.' },
  // The military orders: the Templar Rule has the brothers' hair cut short (and the beard kept).
  orders: { male: { cleanShort: 0.6, caesar: 0.3, buzz: 0.1 }, female: { braidedUpdo: 1 }, why: 'The Rule of the Templars (c. 1129): hair cropped short, beards kept.' },
  // The turn of the 16th century: shoulder-length hair cut straight with a fringe at the courts (Maximilian I's portraits by
  // Dürer and Strigel), long waves.
  courtly1500: { male: { longWaves: 0.45, pageboy: 0.45, renaissanceCurls: 0.1 }, female: { braidedUpdo: 0.6, long: 0.4 }, why: 'Dürer\'s and Strigel\'s portraits of Maximilian I and his court: hair to the shoulders, cut straight, a fringe.' },
  // The 1520s and after: short hair came in with Francis I and Charles V (by 1530 the long cut was out); the landsknechts and
  // conquistadors cropped.
  early1500s: { male: { cleanShort: 0.5, caesar: 0.3, pageboy: 0.2 }, female: { braidedUpdo: 0.6, bun: 0.4 }, why: 'Charles V and Francis I set the short cut c. 1520-30; landsknecht woodcuts (Graf, Beham) and the conquistadors\' portraits show it.' },
  // Sengoku and Edo Japan's warriors: the sakayaki, the pate shaved and the queue folded forward (the Sengoku helmet's cause
  // and the Edo period's rule); a foot soldier's or a ronin's sometimes grown out and tied back (the chasen and the ronin's
  // unshaven pate); women's hair long and tied back low.
  japanese: { male: { sakayaki: 0.8, topknot: 0.1, ponytail: 0.1 }, female: { ponytail: 0.5, long: 0.3, hime: 0.2 }, why: 'Sengoku and Edo portraiture: the sakayaki for warriors; a grown-out pate on ronin; women\'s hair long and tied back low (suberakashi).' },
  ashigaru: { male: { sakayaki: 0.55, topknot: 0.25, ponytail: 0.2 }, female: { ponytail: 0.7, long: 0.3 }, why: 'Zōhyō monogatari and Sengoku screens: foot soldiers with the sakayaki or the hair grown and tied in a chasen.' },
  ronin: { male: { topknot: 0.5, sakayaki: 0.3, ponytail: 0.2 }, female: { ponytail: 1 }, why: 'Edo prints: a masterless man lets the pate grow out (sakayaki unshaven) and ties the hair back.' },
  // Han Chinese men before the Qing: all the hair grown and drawn up into a knot on the crown, under the net (wangjin) or the
  // cap: the Ming and the Han dynasty alike; women's hair in buns.
  han: { male: { topknot: 0.9, bun: 0.1 }, female: { bun: 0.6, braidedUpdo: 0.2, long: 0.2 }, why: 'Han tomb figures to Ming portraits: men\'s hair grown whole and knotted on the crown (the topknot under the wangjin net).' },
  // The Jurchen and the Manchu (the Jin's Iron Pagoda, Nurhaci's banners, the Qing): the front of the head shaved and the rest
  // in a queue, by Jurchen custom and, from 1645, by the Qing's queue order for every man.
  manchu: { male: { queue: 1 }, female: { bun: 0.6, braidedUpdo: 0.4 }, why: 'Jurchen custom (the Jin) and the Qing\'s queue order (1645): the forehead shaved, a single plait down the back.' },
  // The wokou of the 1550s: Japanese and Chinese crews together (the Ming records count most of them Chinese).
  wokou: { male: { sakayaki: 0.45, topknot: 0.45, ponytail: 0.1 }, female: { ponytail: 1 }, why: 'Ming records of the 1550s raids: crews of Japanese and Chinese together; the Wokou scroll shows the sakayaki.' },
  // Chinese martial artists of the 1920s and after (Chen Fake's time): the queue gone after 1912, the hair cropped.
  republicChina: { male: { cleanShort: 0.5, sidePart: 0.3, buzz: 0.2 }, female: { bun: 0.5, fingerWave: 0.5 }, why: 'Photographs of the 1920s-30s martial artists: hair cropped short after the queue was cut in 1912.' },
  // Wuxia: the screen's Ming swordsmen, hair long or knotted.
  wuxia: { male: { topknot: 0.6, long: 0.4 }, female: { long: 0.5, bun: 0.5 }, why: 'The genre\'s swordsmen: the Han topknot or long hair loose behind.' },
  // The Ottomans and the Sultanates: the head shaved under the turban (the Janissaries and the sipahis, by Ottoman custom and
  // the travellers' accounts, Busbecq's among them).
  ottomans: { male: { buzz: 0.65, cleanShort: 0.25, bald: 0.1 }, female: { long: 0.5, braidedUpdo: 0.5 }, why: 'Busbecq and other travellers, Ottoman miniatures: the head shaved beneath the turban or the börk.' },
  // The Mexica: a warrior's hair long behind and cut at the brow; the veteran's (a taker of captives) gathered up on the crown
  // in the temillotl, tied with a red cord (Codex Mendoza).
  mexica: { male: { pageboy: 0.55, topknot: 0.25, long: 0.2 }, female: { nativeBraids: 0.6, long: 0.4 }, why: 'Codex Mendoza and the Florentine Codex: hair cut at the brow and grown behind; the veteran\'s temillotl knot on the crown.' },
  mexicaElite: { male: { topknot: 0.55, pageboy: 0.3, long: 0.15 }, female: { nativeBraids: 1 }, why: 'Codex Mendoza: the temillotl, hair tied up on the crown, the mark of a warrior who had taken captives.' },
  // The Inca: men's hair cut short, held by the llautu round the head (Guaman Poma's drawings).
  inca: { male: { cleanShort: 0.5, pageboy: 0.5 }, female: { long: 0.6, nativeBraids: 0.4 }, why: 'Guaman Poma\'s drawings: Inca men\'s hair cut short under the llautu headband; women\'s long, parted.' },
  // The Napoleonic armies (1800-1845): the queue and powder went from the British army in 1808 and the French line by 1805
  // (the cut "à la Titus" in their place); a few older officers and the heavy cavalry kept them to the turn of the century.
  napoleonic: { male: { cleanShort: 0.45, sidePart: 0.25, caesar: 0.2, powderedWig: 0.1 }, female: { victorianUpdo: 0.6, braidedUpdo: 0.4 }, why: 'Queues abolished in the British army (1808) and the French line (c. 1805); the Titus cut of the 1800s.' },
  // Victorian Britain: men's hair parted and oiled; women's parted and drawn into a knot at the back, the Gibson girl's at the
  // century's end.
  victorian: { male: { sidePart: 0.75, cleanShort: 0.25 }, female: { victorianUpdo: 0.55, gibson: 0.3, braidedUpdo: 0.15 }, why: 'Victorian photographs: men\'s side parting, oiled; women\'s parted hair in a knot behind, the Gibson girl of the 1890s-1900s.' },
  // The Upper Palaeolithic hunter: hair uncut, long and matted (no evidence beyond that; the figurines show women's hair in
  // rows or caps).
  palaeolithic: { male: { long: 0.4, dreads: 0.3, longWaves: 0.3 }, female: { long: 0.5, dreads: 0.5 }, why: 'No direct evidence: uncut hair; the Venus figurines show women\'s hair worked in rows.' },
  // Today, the street: every cut of the last century.
  modern: {
    male: { cleanShort: 0.18, fade: 0.12, buzz: 0.12, sidePart: 0.06, caesar: 0.05, twoBlock: 0.05, sweptBack: 0.05, topKnotFade: 0.05, bun: 0.04, spiky: 0.04, dreads: 0.04, cornrows: 0.04, afro: 0.03, mullet: 0.03, mopTop: 0.03, long: 0.03, bald: 0.04 },
    female: { ponytail: 0.18, long: 0.14, bun: 0.12, longWaves: 0.1, precisionBob: 0.1, modBob: 0.05, pageboy: 0.04, hime: 0.04, cornrows: 0.05, dreads: 0.04, afro: 0.04, fingerWave: 0.02, gibson: 0.02, maasaiBraids: 0.02, cleanShort: 0.04 },
    why: 'Today\'s cuts, every one of the last century.',
  },
  // Fighting sports: short, tied, braided out of the way.
  ring: {
    male: { buzz: 0.25, fade: 0.2, cleanShort: 0.2, cornrows: 0.08, dreads: 0.05, topKnotFade: 0.05, spiky: 0.05, twoBlock: 0.04, bun: 0.04, mullet: 0.02, afro: 0.02 },
    female: { ponytail: 0.4, bun: 0.25, cornrows: 0.1, long: 0.1, precisionBob: 0.05, dreads: 0.05, shieldmaiden: 0.05 },
    why: 'Combat sports today: hair cropped, or tied and braided out of the way.',
  },
  // Police and soldiers today: regulation cuts; women's hair in a bun or tied back.
  law: { male: { buzz: 0.35, fade: 0.25, cleanShort: 0.35, sidePart: 0.05 }, female: { bun: 0.7, ponytail: 0.3 }, why: 'Today\'s police and army regulations: short back and sides; long hair worn up.' },
};

/** The custom of each kit whose people or period is not its faction's (the rest go by FACTION_HAIR). */
export const KIT_HAIR = {
  lateRoman: 'lateRome', ashigaru: 'ashigaru', ronin: 'ronin', templar: 'orders', tournament: 'courtly1500',
  landsknecht: 'early1500s', conquistadorPlate: 'early1500s', conquistadorQuilted: 'early1500s',
  ironPagoda: 'manchu', imperialArmy: 'napoleonic', wokou: 'wokou', wokouArmoured: 'wokou', kungfu: 'republicChina', wuxia: 'wuxia',
  victorianGent: 'victorian', victorianLady: 'victorian', mexicaElite: 'mexicaElite', cumanHeavy: 'cumans',
  xiongnu: 'hunnic', hun: 'hunnic', hunNoble: 'hunnic', hides: 'palaeolithic',
};

/** Each faction's custom. */
export const FACTION_HAIR = {
  romans: 'rome', gladiators: 'gladiators', goths: 'goths', parthians: 'parthians', steppe: 'steppe', knights: 'medieval',
  japanese: 'japanese', chinese: 'han', manchu: 'manchu', ottomans: 'ottomans', mexica: 'mexica', inca: 'inca',
  napoleonic: 'napoleonic', street: 'modern', ring: 'ring', law: 'law', primates: 'palaeolithic', machines: 'law',
};

/** The custom a fighter's hair is dealt from: his kit's, his faction's, or today's. */
export function hairCustomOf(inputs) {
  const kind = inputs.outfit?.kind;
  return HAIR_CUSTOMS[KIT_HAIR[kind] ?? FACTION_HAIR[factionOf(inputs)] ?? 'modern'] ?? HAIR_CUSTOMS.modern;
}

/** A fighter's own seed for his hair: his name, build and kit (FNV-1a), 0..1. */
function hairSeed(inputs) {
  const text = `${inputs.name ?? ''}|${inputs.heightCm ?? 0}|${inputs.age ?? 0}|${Math.round(inputs.calories ?? 0)}|${Math.round((inputs.exercise ?? 0) * 100)}|${inputs.outfit?.kind ?? ''}|${inputs.outfit?.design ?? ''}`;
  let hash = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0) / 4294967296;
}

/** A style from `shares` ({ style: share }) at `at` (0..1 of the way through them). */
function pickShare(shares, at) {
  const entries = Object.entries(shares).filter(([, share]) => share > 0);
  const total = entries.reduce((sum, [, share]) => sum + share, 0);
  let left = at * total;
  for (const [style, share] of entries) {
    left -= share;
    if (left < 0) return style;
  }
  return entries.at(-1)?.[0] ?? 'cleanShort';
}

/**
 * What of a fighter's hair a crowd's far head shows (its painted scalp only: photohair.js, by the style's length, shaved pate
 * and stubble): the men of one template, or one batch, differ in nothing else of it, so a template need not be baked for
 * every style dealt in a unit, only for each painted scalp (and the man drawn near is the same man drawn far).
 */
export function hairPaintKey(inputs, designHair = null) {
  const shape = hairShapeOf(hairStyleFor(inputs, designHair));
  return shape ? `${shape.length ?? 'short'}|${shape.scalp ?? ''}|${shape.stubble ?? ''}` : 'short';
}

/**
 * The style a fighter's hair is drawn in: the design's (`designHair`: a sumo's, a monk's), a kit's that dresses every man
 * in it (outfits.js `hairStyle`, men only), one dealt from his people's custom by his own seed if he was made on the spot
 * (`look.hairDealt`), else his own.
 */
export function hairStyleFor(inputs, designHair = null) {
  if (designHair) return hairStyleKey(designHair);
  const female = inputs.sex === 'female';
  const kit = OUTFITS[inputs.outfit?.kind]?.hairStyle;
  if (kit && !female) return hairStyleKey(kit);
  if (inputs.look?.hairDealt) {
    const custom = hairCustomOf(inputs);
    return pickShare(custom[female ? 'female' : 'male'], hairSeed(inputs));
  }
  return hairStyleKey(inputs.look?.hairStyle ?? 'cleanShort');
}
