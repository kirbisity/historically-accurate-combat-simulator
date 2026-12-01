// A side's default general (the user's call, 2026-12-01: "a side's default general is its best-equipped unit, and he tends
// to be in the middle rear of his army"). The man who leads in his battle's own data (`inputs.leads`: a named commander, Wei
// Qing, Pizarro, a banner officer, a random army's general) is its general; else its best-equipped man (armycost.js
// kitLevel: his armour, his weapons, his horse and its armour). Men within KIT_LEVEL_SLACK of the best are of his level: of
// them the eldest (the senior man), then the first cast. Nothing here reads where a man stands, so the page (main.js, the
// man played), the setup screen (musterview.js) and the world (physics.js raiseStandards) pick the same man from the cast.
//
// Where he stands (physics.js rearGeneral): at the middle of his side, `behind` m behind its rearmost rank (a horse's
// `mounted` m further), as a random army's general stands (randomarmy.js armyPlaces), unless the battle drew its side up
// man by man (a `layout`: each man's place its own, Wei Qing in the crossbow line).

import { KIT_LEVEL_SLACK, kitLevel } from './armycost.js';

export const SIDE_GENERAL = {
  // m behind the side's rearmost man (randomarmy.js RANDOM_ARMY's `behind`), and a horse's length more for a rider.
  behind: 3,
  mounted: 1,
  // Where the floor ends nearer than that, as far back as it lets him, but no nearer his rear rank than `least` m (a horse's
  // `mounted` more): else he changes places with the man of his arm nearest that spot.
  least: 1,
};

/** The index of the general of a side cast as `team` (inputs, in order): the man who `leads`, else the best equipped; -1 for none. */
export function defaultGeneralIndex(team) {
  if (!team.length) return -1;
  const leads = team.findIndex((inputs) => inputs?.leads);
  if (leads >= 0) return leads;
  const levels = team.map((inputs) => kitLevel(inputs));
  const best = Math.max(...levels);
  let pick = -1;
  for (let index = 0; index < team.length; index += 1) {
    if (levels[index] * (1 + KIT_LEVEL_SLACK) < best) continue;
    if (pick < 0 || (team[index].age ?? 0) > (team[pick].age ?? 0)) pick = index;
  }
  return pick;
}
