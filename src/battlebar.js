// Battle Mode's strength bar (spec goal 7, mock-up E), its numbers: for the player's side and the enemy's, the men each began
// with, the men still fit to fight, and the lost (wounded, dead and routed, one number), the dead among them for the bar's
// darker grey; and the enemies the player has put out with his own hand. Read off the world as it stands, with
// battletally.js's own definitions (stillStanding, killed, the finisher of each man), so the bar during the battle and the
// summary at its end always agree. The page draws it (battlebarview.js); nothing here touches the page.

import { isDeath, lyingDown, noteFinisher, stillStanding } from './battletally.js';

/**
 * What the events have said so far, kept per world and read on from where it left off: the bar is read every frame, and a
 * big battle's events run to thousands (every blow landed), too many to read again from the start each time.
 */
const eventsRead = new WeakMap();

function barEvents(world) {
  let read = eventsRead.get(world);
  // (A new list of events, or the same list emptied and grown again: the last event read is no longer where it was.)
  if (!read || read.events !== world.events || read.seen > world.events.length || (read.seen > 0 && world.events[read.seen - 1] !== read.last)) {
    read = { events: world.events, seen: 0, last: null, killed: new Set(), finisher: new Map() };
    eventsRead.set(world, read);
  }
  for (; read.seen < world.events.length; read.seen += 1) {
    const event = world.events[read.seen];
    if (isDeath(event)) read.killed.add(event.fighter);
    noteFinisher(read.finisher, event, world.fighters);
    read.last = event;
  }
  return read;
}

/**
 * The strength bar's counts, from `playerCorner`'s side ('red' or 'blue': the player's side is "mine" whichever colour it
 * plays): { mine, theirs, kills }, each side { start, fit, lost, dead }:
 * - start: its men at the start, the general's guards among them;
 * - fit: still in the fight and not broken (battletally.js stillStanding: not down and out, not fled, not crawling off, not
 *   running);
 * - lost: start − fit, the wounded out of it, the dead and the routed together;
 * - dead: the killed among the lost (battleTally's killed: dead, or down for good on the field), the bar's darker grey.
 * kills: the enemies finished by `played` (a Set of ids), the men the player has played this battle (main.js: the general and every man
 * he woke as after him), each man counted once, to the first blow that finished him (battletally.js noteFinisher).
 */
export function battleCounts(world, playerCorner, played = new Set()) {
  const read = barEvents(world);
  const theirCorner = playerCorner === 'red' ? 'blue' : 'red';
  const side = (corner) => {
    let start = 0;
    let fit = 0;
    let dead = 0;
    for (const fighter of world.fighters) {
      if (fighter.corner !== corner) continue;
      start += 1;
      if (stillStanding(fighter)) fit += 1;
      else if (read.killed.has(fighter.id) || lyingDown(fighter)) dead += 1;
    }
    return { start, fit, lost: start - fit, dead };
  };
  let kills = 0;
  for (const [id, by] of read.finisher) if (by !== null && played.has(by) && world.fighters[id]?.corner === theirCorner) kills += 1;
  return { mine: side(playerCorner), theirs: side(theirCorner), kills };
}

/**
 * The bar's parts, each a share (%) of its whole width, the player's side on the left. The front (the gilt diamond) is where
 * the two sides' fit meet, pushed by the fit alone: the left side holds the share of the bar its fit men are of all the fit
 * men on the field. At the start that is its men's share (each side as wide as its men); as men fall it moves, and when one
 * side has none fit, the front is at that side's end of the bar. Within a side, outward from the front: its fit in its
 * colour, then the lost who live (wounded, routed), then the dead at the outer end, each its share of the men the side began
 * with; `tick`, ten of that side's men, for its ticks counted from its outer end. With nobody fit on either side, each side
 * keeps its men's share; on a field with nobody on it, all nought and the front in the middle.
 */
export function barLayout({ mine, theirs }) {
  const total = mine.start + theirs.start;
  const fitBoth = mine.fit + theirs.fit;
  const front = fitBoth > 0 ? (mine.fit / fitBoth) * 100 : total > 0 ? (mine.start / total) * 100 : 50;
  const parts = (side, width) => {
    const share = (n) => (side.start > 0 ? (n / side.start) * width : 0);
    return { width, fit: share(side.fit), hurt: share(side.lost - side.dead), dead: share(side.dead), tick: share(10) };
  };
  return { mine: parts(mine, front), theirs: parts(theirs, 100 - front), front };
}
