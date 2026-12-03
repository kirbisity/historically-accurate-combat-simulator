// What a battle came to, side by side: for each side its men, how many were
// killed, wounded (the knocked cold and the disabled lying on the field among
// them: down, but alive), taken (gave themselves up and were spared: ai.js
// AI.yield), broke, crawled away, fled the field, came back, and were still
// standing at the end. Read from the world as the
// battle left it and from its events, so the end-of-battle summary on the
// page and the level tool (tools/levels.js), which fights the same battles
// headless over many seeds, count the same way and always agree.

import { hurtShare } from './ai.js';
import { inFight, legShare } from './physics.js';
import { t } from './i18n/words.js';

/**
 * How hurt a man who lived must be to count as wounded (0..1, of hurtShare or
 * legShare: the worst of his concussion, blood lost, gunshot wounds and
 * knockdowns, or how far gone his legs are). A quarter: past the bruises and
 * scratches every man in a battle takes, a man who was really hurt. A broken
 * bone or a limb cut off counts whatever the rest of him is.
 */
export const WOUNDED_AT = 0.25;

/**
 * The kinds of event that are a man's death: cut or shot down, bled out (collapsed of it: on a battlefield, left to
 * die where he lies), died of the blood lost later (maiming.js: a limb lost, down or crawling off), drowned.
 */
const DEATHS = new Set(['killed', 'bledOut', 'died', 'drowned']);

/** A death among the events, or his head off (a severed neck goes down as 'out', but no man lives through it). */
export const isDeath = (event) => DEATHS.has(event.kind) || (event.kind === 'severed' && event.joint === 'neck');

/** Killed: a death among the events. */
function killedIds(events) {
  return new Set(events.filter(isDeath).map((event) => event.fighter));
}

/** Still in the fight and not broken: the summary's still standing, the strength bar's fit (battlebar.js). */
export function stillStanding(fighter) {
  return inFight(fighter) && !fighter.panicked;
}

/** Down on the field and not off it: knocked cold, or past going on (dead, or out of the fight alive: wounded). */
export const lyingDown = (fighter) => fighter.state === 'out' && !fighter.fled;

/**
 * Who finished each man, one event at a time: the blow that put him down for good, a knockout as much as a death, each man
 * counted once, to the first such event. Folds `event` into `finisher` (Map: the man's id → his finisher's id, or null where
 * he finished himself: bled out of his own wound, drowned with nobody near). The summary's most kills (notableFacts) and
 * the strength bar's kills by the player's hand (battlebar.js) both count from it.
 */
export function noteFinisher(finisher, event, fighters) {
  if ((!isDeath(event) && event.kind !== 'knockout') || finisher.has(event.fighter)) return;
  finisher.set(event.fighter, fighters[event.attacker] && event.attacker !== event.fighter ? event.attacker : null);
}

/** Taken: gave himself up, was spared, and is still on the field at the end (ai.js AI.yield, AI.quarter): a prisoner. */
export const taken = (fighter) => Boolean(fighter.yielded && fighter.spared && !fighter.fled);

/** Wounded: lived, and hurt past WOUNDED_AT, or a bone broken or a limb lost. */
export function wounded(fighter) {
  return Math.max(hurtShare(fighter), legShare(fighter)) >= WOUNDED_AT || (fighter.broken?.size ?? 0) > 0 || (fighter.severed?.length ?? 0) > 0;
}

/**
 * Each side's tally at the end of a battle: { red, blue }, each
 * - men: how many it had;
 * - killed: dead (DEATHS, or beheaded);
 * - wounded: alive and not taken, and down on the field at the end (knocked cold, disabled) or wounded (wounded()), wherever he is;
 * - taken: alive, yielded and spared, still on the field (taken());
 * - down: on the ground at the end and still on the field (the dead too: the level tool's figure);
 * - broke: broke at some point (a 'panic' event);
 * - crawled: went down on his knees to crawl away as his side broke (the rout's crawl);
 * - crawling: still crawling off at the end, out of the fight, though neither down nor fled;
 * - fled: off the field (ran or crawled off it);
 * - rallied: each time one of them came back to the fight from the field's edge (a man may come back twice);
 * - standing: still in the fight at the end, and not broken.
 */
export function battleTally(world) {
  const events = world.events;
  const killed = killedIds(events);
  const broke = new Set(events.filter((event) => event.kind === 'panic').map((event) => event.fighter));
  // Broken in the rout (ai.js AI.rout): who went down to crawl, and each time one came back to the fight.
  const crawled = new Set(events.filter((event) => event.kind === 'crawl' && event.effects[0] === 'crawls away in the rout').map((event) => event.fighter));
  const rallies = events.filter((event) => event.kind === 'rally' && event.effects[0] === 'comes back to the fight').map((event) => event.fighter);
  const tally = {};
  for (const corner of ['red', 'blue']) {
    const men = world.fighters.filter((fighter) => fighter.corner === corner);
    const count = (test) => men.filter(test).length;
    const down = lyingDown;
    tally[corner] = {
      men: men.length,
      killed: count((fighter) => killed.has(fighter.id)),
      wounded: count((fighter) => !killed.has(fighter.id) && !taken(fighter) && (down(fighter) || wounded(fighter))),
      taken: count((fighter) => !killed.has(fighter.id) && taken(fighter)),
      down: count(down),
      broke: count((fighter) => broke.has(fighter.id)),
      crawled: count((fighter) => crawled.has(fighter.id)),
      crawling: count((fighter) => fighter.crawling && fighter.state !== 'out' && !fighter.fled),
      fled: count((fighter) => fighter.fled),
      rallied: rallies.filter((id) => world.fighters[id].corner === corner).length,
      standing: count(stillStanding),
    };
    // Lost: every man no longer standing in the fight (killed, wounded, taken, crawled off, fled), the brief's one figure.
    tally[corner].lost = tally[corner].men - tally[corner].standing;
  }
  return tally;
}

/**
 * How the beaten side lost, in a few words. Half or more of it broke: it
 * broke and ran (and fled the field, if half or more got off it), whatever
 * then became of the runners; else it was cut down.
 */
export function howBeaten(side) {
  if (side.broke * 2 >= side.men && side.broke > 0) return t(side.fled * 2 >= side.men ? 'tally.brokeFled' : 'tally.brokeRan');
  return t(side.killed === side.men ? 'tally.cutLast' : 'tally.cut');
}

/** The summary's rows, in order: [field, label], each shown only when some side has any (men always); tallyRows gives the label in the language in force (tally.<field>). */
export const TALLY_ROWS = [
  ['men', 'Men'],
  ['lost', 'Lost'],
  ['killed', 'Killed'],
  ['wounded', 'Wounded'],
  ['taken', 'Taken'],
  ['crawled', 'Crawled away'],
  ['fled', 'Fled the field'],
  ['rallied', 'Rallied'],
  ['standing', 'Still standing'],
];

/** The rows worth showing for a tally: men, and every other row some side has any of. */
export function tallyRows(tally) {
  return TALLY_ROWS.filter(([field]) => field === 'men' || tally.red[field] > 0 || tally.blue[field] > 0).map(([field]) => [field, t(`tally.${field}`)]);
}

/**
 * One fact worth a line, or null: the man with the most kills (two or more),
 * else the most blows landed (three or more); and the arrows loosed and shots fired, if any were.
 * `nameOf(fighter)` names a man.
 */
export function notableFacts(world, nameOf = (fighter) => fighter.body.inputs.name) {
  const facts = [];
  const best = (counts, least) => {
    let most = null;
    for (const [id, count] of counts) if (count >= least && (!most || count > most.count)) most = { id, count };
    return most && { fighter: world.fighters[most.id], count: most.count };
  };
  const top = (kinds, least) => {
    const counts = new Map();
    for (const event of world.events) if (kinds(event) && world.fighters[event.attacker] && event.attacker !== event.fighter) counts.set(event.attacker, (counts.get(event.attacker) ?? 0) + 1);
    return best(counts, least);
  };
  // A kill: the blow that put a man down for good (noteFinisher), each man counted once, to the first.
  const finisher = new Map();
  for (const event of world.events) noteFinisher(finisher, event, world.fighters);
  const killCounts = new Map();
  for (const id of finisher.values()) if (id !== null) killCounts.set(id, (killCounts.get(id) ?? 0) + 1);
  const kills = best(killCounts, 2);
  const blows = kills ? null : top((event) => event.kind === 'landed', 3);
  if (kills) facts.push({ label: t('tally.mostKills'), who: kills.fighter, name: nameOf(kills.fighter), count: kills.count });
  else if (blows) facts.push({ label: t('tally.mostBlows'), who: blows.fighter, name: nameOf(blows.fighter), count: blows.count });
  const arrows = world.events.filter((event) => event.kind === 'loosed').length;
  const shots = world.events.filter((event) => event.kind === 'shot').length;
  // A general cut down, or broken, and command passed (ai.js AI.general).
  const generals = world.events.filter((event) => event.kind === 'generalFell').length;
  if (generals) facts.push({ label: t(generals > 1 ? 'tally.generals' : 'tally.general'), count: generals });
  if (arrows) facts.push({ label: t('tally.arrows'), count: arrows });
  if (shots) facts.push({ label: t('tally.shots'), count: shots });
  return facts;
}

/** A battle's length as m:ss. */
export function clock(seconds) {
  const whole = Math.max(0, Math.round(seconds));
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
}
