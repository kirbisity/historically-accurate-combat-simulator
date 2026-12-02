// The custom battle's first screen (custombattle.js is the reckoning): the ground, and a faction for each side, picked in
// one screen that fits without scrolling (on a phone each row of choices scrolls sideways). A side may hold allies: with
// its Ally button on, a faction tapped is added to the side (or, held already, taken off it); off, a faction tapped is the
// side's alone. Then on to the setup screen
// (musterview.js), where each side's fighters are counted in and placed, and the battle fought. Whatever is picked is
// kept in the browser at once, so the last battle is there to change and fight again.

import { addBattleThumb } from './battlethumbs.js';
import { changeBattle, CUSTOM_BATTLE, customCounts, customSetup, customFactions, customLevel, customWeathersOf, matchEnemy, playerCorner, readCustomBattle, rollSide, settleBattle, sideFactions, writeCustomBattle } from './custombattle.js';
import { manUnitKeyOf } from './unitedit.js';
import { POLITIES, politiesIn, FACTION_REGIONS, REGION_KEYS } from './factions.js';
import { factionEmblem, regionEmblem } from './emblems.js';
import { uiIcon } from './uiicons.js';
import { unitOf } from './muster.js';
import { musterScreen } from './musterview.js';
import { getLang, onLangChange, SEP, t, tname } from './i18n.js';

const customEl = (tag, props = {}, ...children) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children.filter((child) => child !== null && child !== undefined));
  return node;
};

/** A side's men in a line: "12 men · 4 Noble Knight, 4 …" (the commonest kinds first). */
function sideLine(battle, corner) {
  const level = customLevel(battle);
  const counts = Object.entries(customCounts(battle.sides[corner])).sort((a, b) => b[1] - a[1]);
  const named = counts.map(([id, count]) => {
    const unit = level.units[corner].find((each) => each.id === id);
    return `${count} ${String(unit.label).split(SEP).map(tname).join(SEP)}${unit.mounted ? t('unit.mounted') : ''}`;
  });
  return t('battle.sideLine', { n: battle.sides[corner].men.length, named: named.length ? ` · ${named.join(getLang() === 'zh' ? '、' : ', ')}` : '' });
}

/** A side's factions by name, joined as the language joins them ("Romans & Goths"). */
function factionNames(keys) {
  return keys.map((key) => tname(POLITIES[key]?.label ?? key)).join(getLang() === 'zh' ? '与' : ' & ');
}

/**
 * Open the custom battle in `root`: `onBack()` to Battle Mode's list, `onFight(setup)` to fight it (muster.js
 * musterLevel's setup, with the battle itself as `setup.battle`: main.js makes its level of it), `storage` where it is kept
 * (and its saved setups), `portrait(key, inputs)` a man drawn live where the pre-drawn sheet has none (main.js).
 */
export function customBattleScreen(root, { onBack, onFight, storage = globalThis.localStorage, portrait = null }) {
  let battle = readCustomBattle(storage);
  let keepTimer = null;
  const keep = () => {
    clearTimeout(keepTimer);
    keepTimer = null;
    writeCustomBattle(battle, storage);
  };
  // (While men are dragged the battle changes at every move: written a moment after the last, not at each.)
  const keepSoon = () => {
    clearTimeout(keepTimer);
    keepTimer = setTimeout(keep, 300);
  };

  // On a switch of language while the first screen is open, it is drawn again (the setup screen redraws itself: musterview.js).
  let pickerHead = null;
  const off = onLangChange(() => {
    if (!root.isConnected || !pickerHead) return;
    if (root.contains(pickerHead)) picker();
    else if (!root.querySelector('.muster-head')) off();
  });

  // The region each side's picker shows (factions.js): its faction's, until another is opened.
  const regionShown = { red: null, blue: null };
  // Whether a side's Ally button is on: a faction tapped is then added to the side, or taken off it.
  const adding = { red: false, blue: false };

  /** A faction tapped on a side: its alone; or, adding allies, added (or, held already, taken off, so long as one is left). */
  const pickFaction = (corner, key) => {
    const held = sideFactions(battle, corner);
    if (!adding[corner]) return changeBattle(battle, { factions: { [corner]: key } });
    if (held.includes(key)) {
      if (held.length === 1) return battle;
      const left = held.filter((each) => each !== key);
      return changeBattle(battle, { factions: { [corner]: left[0] }, allies: { [corner]: left.slice(1) } });
    }
    if (held.length > CUSTOM_BATTLE.allies) return battle;
    return changeBattle(battle, { allies: { [corner]: [...held.slice(1), key] } });
  };

  function picker() {
    root.replaceChildren();
    root.className = 'screen custom-battle';
    const head = customEl('header', { className: 'custom-head' },
      customEl('button', { className: 'back', type: 'button', textContent: t('common.back'), onclick: onBack }),
      customEl('div', { className: 'titles' }, customEl('h1', { textContent: tname(CUSTOM_BATTLE.title) }), customEl('p', { className: 'lede', textContent: t('battle.customLede') })));
    pickerHead = head;
    const maps = customEl('div', { className: 'custom-maps', role: 'radiogroup', ariaLabel: t('battle.ground') }, ...Object.entries(CUSTOM_BATTLE.maps).map(([key, map]) => {
      const card = customEl('button', {
        type: 'button', role: 'radio', className: `custom-map${battle.map === key ? ' on' : ''}`, ariaChecked: String(battle.map === key),
        onclick: () => { battle = changeBattle(battle, { map: key }); keep(); picker(); },
      }, uiIcon(map.icon), customEl('b', { textContent: tname(map.label) }));
      return addBattleThumb(card, `map-${key}`);
    }));
    // The ground's own weathers, its default first: picked beside the ground, shown only where it has more than one.
    const weathers = customWeathersOf(battle.map);
    const weatherRow = weathers.length > 1 ? customEl('div', { className: 'custom-weathers', role: 'radiogroup', ariaLabel: t('battle.weather') },
      customEl('span', { className: 'custom-weathers-head', textContent: t('battle.weather') }),
      ...weathers.map((weather) => customEl('button', {
        type: 'button', role: 'radio', className: `custom-weather${battle.weather === weather.key ? ' on' : ''}`, ariaChecked: String(battle.weather === weather.key),
        onclick: () => { battle = changeBattle(battle, { weather: weather.key }); keep(); picker(); },
      }, uiIcon(weather.icon), customEl('span', { textContent: tname(weather.label) })))) : null;
    const factions = customFactions();
    // Two levels: a row of regions, then the factions of the one open (factions.js).
    const side = (corner) => {
      const region = regionShown[corner] ?? POLITIES[battle.factions[corner]]?.region ?? REGION_KEYS[0];
      const inRegion = new Set(politiesIn(region));
      const regions = REGION_KEYS.filter((key) => factions.some((faction) => faction.region === key));
      const held = sideFactions(battle, corner);
      const full = held.length > CUSTOM_BATTLE.allies;
      return customEl('section', { className: `custom-side ${corner}${adding[corner] ? ' adding' : ''}` },
      customEl('div', { className: 'custom-side-top' },
        customEl('h2', { className: 'custom-side-head' }, ...held.map((key) => factionEmblem(key)), customEl('span', { textContent: t(corner === 'red' ? 'battle.redSide' : 'battle.blueSide') })),
        customEl('button', {
          type: 'button', className: `custom-ally${adding[corner] ? ' on' : ''}`, ariaPressed: String(adding[corner]), title: t('battle.allyHint'),
          textContent: t('battle.ally'),
          onclick: () => { adding[corner] = !adding[corner]; picker(); },
        })),
      customEl('div', { className: 'custom-weathers custom-regions', role: 'tablist', ariaLabel: t('battle.region') }, ...regions.map((key) => customEl('button', {
        type: 'button', role: 'tab', className: `custom-weather${key === region ? ' on' : ''}`, ariaSelected: String(key === region),
        onclick: () => { regionShown[corner] = key; picker(); },
        style: `--faction:${FACTION_REGIONS[key].colour}`,
      }, regionEmblem(key) ?? uiIcon(FACTION_REGIONS[key].glyph), customEl('span', { textContent: tname(FACTION_REGIONS[key].label) })))),
      customEl('div', { className: 'custom-factions', role: 'group', ariaLabel: t('battle.faction', { side: t(`muster.${corner}`) }) }, ...factions.filter((faction) => inRegion.has(faction.key)).map((faction) => customEl('button', {
        type: 'button', className: `custom-faction${held.includes(faction.key) ? ' on' : ''}`, ariaPressed: String(held.includes(faction.key)),
        disabled: adding[corner] && full && !held.includes(faction.key),
        onclick: () => { battle = pickFaction(corner, faction.key); keep(); picker(); },
        style: `--faction:${POLITIES[faction.key].colour}`,
      }, factionEmblem(faction.key) ?? customEl('i', { ariaHidden: 'true' }, uiIcon(faction.glyph)), customEl('span', { textContent: tname(faction.label) })))),
      customEl('p', { className: 'custom-line', ariaLive: 'polite', textContent: adding[corner] ? t('battle.allyHint') : `${held.length > 1 ? `${factionNames(held)} · ` : ''}${sideLine(battle, corner)}` }));
    };
    const foot = customEl('div', { className: 'custom-foot' },
      customEl('button', { type: 'button', className: 'custom-quick', textContent: t('battle.fightAsIs'), disabled: !battle.sides.red.men.length || !battle.sides.blue.men.length, onclick: () => onFight(customSetup(battle)) }),
      customEl('button', { type: 'button', className: 'primary custom-next', textContent: t('battle.placing'), onclick: placing }));
    root.append(head,
      customEl('div', { className: 'custom-body' },
        customEl('section', { className: `custom-ground${weatherRow ? ' has-weather' : ''}` }, customEl('div', { className: 'custom-ground-head' }, customEl('h2', { textContent: t('battle.ground') }), weatherRow), maps),
        customEl('div', { className: 'custom-sides' }, side('red'), side('blue'))),
      foot);
    root.querySelector('.custom-map.on')?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
    // A row wider than its room scrolls sideways: a mouse wheel turns it (a trackpad's own sideways swipe passes through),
    // and the region and faction picked are brought into view in their row (the row only, not the page).
    for (const row of root.querySelectorAll('.custom-regions, .custom-factions, .custom-maps')) {
      row.addEventListener('wheel', (wheel) => {
        if (row.scrollWidth <= row.clientWidth || Math.abs(wheel.deltaX) > Math.abs(wheel.deltaY)) return;
        row.scrollLeft += wheel.deltaY;
        wheel.preventDefault();
      }, { passive: false });
      const chosen = row.querySelector('.custom-weather.on, .custom-faction.on');
      if (chosen && row.scrollWidth > row.clientWidth) {
        const at = chosen.getBoundingClientRect();
        row.scrollLeft += at.left - row.getBoundingClientRect().left - (row.clientWidth - at.width) / 2;
      }
    }
  }

  /**
   * The setup screen (musterview.js): one side at a time, its men placed from the unit strip, rolled at random, edited by
   * unit and saved; every change kept. `start` where it opens ({ corner }: after a setup is loaded, the side it went onto).
   */
  function placing(start = null) {
    const level = customLevel(battle);
    const formations = { red: battle.sides.red.formation, blue: battle.sides.blue.formation };
    /** A side of the battle as the screen hands it back: each man by his unit (a man loaded from a saved setup with his own inputs), the general, the edits, whether the game rolled it. */
    const battleSide = (sides, corner) => ({
      men: sides[corner].men.map((inputs, index) => {
        const { leads, ...own } = inputs;
        return {
          unit: unitOf(level.units[corner], inputs)?.id ?? manUnitKeyOf(inputs),
          at: sides[corner].places[index],
          ...(inputs === sides[corner].leader ? { leads: true } : {}),
          ...(inputs.saved ? { inputs: own } : {}),
        };
      }),
      formation: sides[corner].formation,
      ...(sides[corner].generated ? { generated: true } : {}),
      edits: sides[corner].edits,
    });
    /** A side of the battle as the screen shows it: its men made, their places, its general (his index), whether the game rolled it, its edits. */
    const screenSide = (corner) => {
      const made = customLevel(battle);
      return { men: made.cast()[corner], places: made.places[corner], leader: made.leaders[corner], generated: made.generated[corner], edits: made.edits[corner] };
    };
    const enemyOf = () => (playerCorner(battle) === 'red' ? 'blue' : 'red');
    // The custom battle's part of the screen: random armies, the enemy matched to the player's cost, setups loaded.
    const army = {
      tier: battle.tier,
      budgetScale: battle.budgetScale,
      budget: CUSTOM_BATTLE.budget,
      storage,
      faction: (corner) => battle.factions[corner],
      factions: (corner) => sideFactions(battle, corner),
      /** A side rolled afresh at the tier (the player's own: the enemy matched to it again). */
      roll: (corner, options) => {
        battle = rollSide({ ...battle, ...options }, corner);
        keep();
        if (corner === enemyOf()) return { sides: { [corner]: screenSide(corner) } };
        return { sides: { red: screenSide('red'), blue: screenSide('blue') }, lead: battle.lead };
      },
      /** The enemy, if the game rolled it, rolled again to cost what the player's side costs now; null if it is his. */
      match: () => {
        const next = matchEnemy(battle);
        if (next === battle) return null;
        battle = next;
        keep();
        return { sides: { [enemyOf()]: screenSide(enemyOf()) } };
      },
      /**
       * A saved setup put onto a side (savedsetups.js): its faction, its men with their own inputs where they stood (turned to
       * face the way this side faces), its edits; the player's own side's general played if he was playing on it, and the enemy
       * matched to it. The screen opened again on that side: another faction is other units.
       */
      load: (corner, setup) => {
        const sign = corner === 'red' ? -1 : 1;
        const offered = new Set(customFactions().map((each) => each.key));
        const faction = offered.has(setup.faction) ? setup.faction : battle.factions[corner];
        const allies = offered.has(setup.faction) ? (setup.allies ?? []).filter((key) => offered.has(key)) : battle.allies?.[corner] ?? [];
        const men = setup.men.map((man) => ({ unit: man.unit, at: [sign * man.at[0], sign * man.at[1]], ...(man.leads ? { leads: true } : {}), inputs: { ...man.inputs, saved: true } }));
        const general = men.findIndex((man) => man.leads);
        // (Onto the player's side when he plays on it or plays nobody: its general is the man played.)
        const ownSide = battle.lead ? battle.lead.corner === corner : corner === playerCorner(battle);
        const lead = ownSide ? (general >= 0 ? { corner, index: general } : null) : battle.lead;
        battle = settleBattle({ ...battle, lead, factions: { ...battle.factions, [corner]: faction }, allies: { ...battle.allies, [corner]: allies }, sides: { ...battle.sides, [corner]: { men, formation: 'hand', edits: setup.edits } } });
        if (corner === playerCorner(battle)) battle = matchEnemy(battle);
        keep();
        placing({ corner });
      },
    };
    musterScreen(root, {
      key: CUSTOM_BATTLE.key,
      level,
      formations,
      lead: battle.lead,
      army,
      portrait,
      start,
      backLabel: () => t('battle.backGround'),
      resetLabel: () => t('battle.resetCustom'),
      onBack: () => { keep(); picker(); },
      onChange: (sides, lead, options) => {
        battle = settleBattle({
          ...battle,
          ...options,
          sides: { red: battleSide(sides, 'red'), blue: battleSide(sides, 'blue') },
          lead: lead && lead.index >= 0 ? lead : null,
        });
        keepSoon();
      },
      onStart: (setup) => {
        keep();
        onFight({ ...setup, battle });
      },
    });
  }

  picker();
}
