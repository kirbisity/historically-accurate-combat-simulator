// The era a man fights in, by his kit (else his faction): `ancient` (Rome, the arena, Han), `medieval` (to the 1400s),
// `earlyModern` (the 1500s-1600s: pike and shot, the Ming and the banners, the Sengoku, the conquest of Mexico),
// `modern` (the 1800s on: police, soldiers, the ring and the street, machines) and `beasts`.
// It lives here, not in tools/ratings.js, so the game (the Random fight) and the rating tool read one table: the tool
// pulls in node-only code the browser page cannot carry.

import { factionOf } from './outfits.js';
import { STYLES } from './moves.js';

export const ERAS = {
  byFaction: { gladiators: 'ancient', romans: 'ancient', knights: 'medieval', steppe: 'medieval', ottomans: 'earlyModern', manchu: 'earlyModern', mexica: 'earlyModern', japanese: 'earlyModern', chinese: 'earlyModern', law: 'modern', street: 'modern', ring: 'modern', machines: 'modern', primates: 'beasts' },
  byKit: {
    hanSoldier: 'ancient', guanYu: 'ancient',
    ironPagoda: 'medieval', wuxia: 'medieval', oyoroi: 'medieval', samurai: 'medieval', sohei: 'medieval', saladin: 'medieval', gaziAlp: 'medieval',
    tournament: 'earlyModern', conquistadorPlate: 'earlyModern', conquistadorQuilted: 'earlyModern',
    kungfu: 'modern', imperialArmy: 'modern',
  },
  // A medieval foot soldier with a gun is pike and shot.
  byWeapon: { matchlock: 'earlyModern' },
};

/** The era of a man's inputs: his weapon's, else his kit's, else his faction's (`modern` if none). */
export function fightingEraOf(inputs) {
  const weapon = STYLES[inputs.style]?.weapon ?? null;
  const kit = inputs.outfit?.kind;
  return ERAS.byWeapon[weapon] ?? ERAS.byKit[kit] ?? ERAS.byFaction[factionOf(inputs) ?? 'none'] ?? 'modern';
}
