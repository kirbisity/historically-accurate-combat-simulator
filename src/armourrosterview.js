// The armour roster (armourroster.js entries) on the generic roster page (rosterview.js): each set as a compact card (its
// portrait, name, the first line of its description, a small radar and its guard on trunk and head) with a line of its tier,
// people, period and price; its full card in the pop-up. Opened from the home screen's bottom links, and as a picker from the
// character creator's and the builder's armour choice ("Browse armour").

import { armourRoster, priceText } from './armourroster.js';
import { ARMOUR_TIERS, FACTION_KEYS, FACTIONS } from './outfits.js';
import { openRoster } from './rosterview.js';
import { setCardElement } from './setcard.js';
import { t, tname } from './i18n.js';

/** A tier's name: the builder's armour picker's words (builder.tier.*), and the roster's own for no armour. */
const armourTierName = (tier) => (tier === 'none' ? t('roster.armour.tier.none') : t(`builder.tier.${tier}`));

/** The line under a set's card: its tier, people, period and price. */
function armourMetaLine(entry) {
  const line = document.createElement('div');
  line.className = 'roster-meta';
  const bits = [armourTierName(entry.tier), tname(FACTIONS[entry.faction]?.label ?? entry.faction), t(`roster.armour.era.${entry.era}`)];
  line.append(...bits.map((text) => Object.assign(document.createElement('span'), { textContent: text })),
    Object.assign(document.createElement('b'), { className: 'roster-price', textContent: t('roster.armour.price', { n: priceText(entry.price) }) }));
  return line;
}

/**
 * Open the armour roster. `portrait(kind, key)`: a promise of a set's portrait URL (main.js's setPortrait), or none for no
 * pictures. With `onPick(entry)` it is a picker (`chosen`: the 'kind/key' worn); returns the function that closes it.
 */
export function openArmourRoster({ portrait = null, chosen = null, onPick = null, onClose = null } = {}) {
  const entries = armourRoster().map((entry) => ({ ...entry, filters: { tier: entry.tier, people: entry.faction } }));
  const picture = (entry) => (portrait ? () => portrait(entry.kind, entry.key) : null);
  const factions = FACTION_KEYS.filter((faction) => entries.some((entry) => entry.faction === faction));
  return openRoster({
    title: t('roster.armour.title'),
    lede: onPick ? t('roster.armour.pickLede') : t('roster.armour.lede'),
    entries,
    filters: [
      { key: 'tier', label: t('roster.armour.tier'), options: ARMOUR_TIERS.map((tier) => [tier, armourTierName(tier)]) },
      { key: 'people', label: t('roster.armour.people'), options: factions.map((faction) => [faction, tname(FACTIONS[faction].label)]) },
    ],
    tile: (entry) => {
      const card = setCardElement(entry.card, picture(entry), { compact: true });
      card.querySelector('.set-text').append(armourMetaLine(entry));
      return card;
    },
    detail: (entry) => {
      const card = setCardElement(entry.card, picture(entry));
      card.querySelector('.set-text').append(armourMetaLine(entry), Object.assign(document.createElement('p'), { className: 'roster-note', textContent: t('roster.armour.priceNote') }));
      return card;
    },
    detailLabel: (entry) => t('builder.storyOf', { name: tname(entry.name) }),
    chosen, onPick, onClose,
  });
}
