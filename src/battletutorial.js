// The battle tutorial (spec goal 18): the second part of the tutorial, after the yard. The player is a general on
// horseback with two mounted samurai retainers (his guards, battlegeneral.js), leading a company of matchlock ashigaru
// who start scattered; across the plain stands a body of ashigaru spearmen. Hold fire is on from the start. He forms
// a line, tries another formation and comes back to the line, advances and falls back and halts, holds his fire as the
// spearmen come on and opens it at the matchlock's effective range, then rides round and charges them from behind.
// Nothing is scripted: the volleys, the spearmen's charge and his own charge are the sim's. What this file holds is
// plain data and functions (tested in Node): the battle itself (a custom battle, custombattle.js), the steps and their
// done rules, the mistiming detector (fire too early or too late, a charge before the line is broken or into its
// face), and what each frame of the world means for them (createBattleWatch). main.js stages it and draws the guides.

import { effectiveRange } from './ai.js';
import { P } from './body.js';
import { settleBattle } from './custombattle.js';
import { seededRandom } from './physics.js';

export const BATTLE_TUTORIAL = {
  // The plain: room to ride round a line, not so much that the spearmen take a minute to come on.
  map: 'plain',
  faction: 'japanese',
  // The man played, his men, and theirs (custombattle.js customUnitsOf ids).
  generalUnit: 'east.horse.katana',
  shotUnit: 'east.ashigaru.matchlock',
  spearUnit: 'west.ashigaru.yari',
  shot: 12,
  spears: 12,
  // His mounted retainers: two, whatever the side's size (a side of 13 would give him one: battlegeneral.js guardCount);
  // the spearmen's leader none (the body of spearmen is the twelve). Twelve, not sixteen: a matchlock reloads in about 15 s
  // and the spearmen come from its range to his line in about 9, so the guns have one volley; against sixteen it dropped 1-3
  // and the melee then ate the guns, against twelve it thins or breaks them more often than not (measured headless, 10 seeds).
  guards: 2,
  // Where he sits his horse, where his men stand about (a box round him, no two nearer than `apart` m), and where the
  // spearmen stand: two ranks, `perRank` abreast, `spacing` m apart, their front at `spearsAt` m.
  generalAt: [-17, 0],
  scatter: { x: [-22, -10], z: [-8, 8], apart: 1.6, seed: 7 },
  spearsAt: 15,
  perRank: 6,
  spacing: 1.2,
  rankSpacing: 1.4,
  // A shape is formed when this share of its men stand within `formedWithin` m of their places.
  formedWithin: 1.2,
  formedShare: 0.8,
  // The advance counts once it has carried the line this far (m).
  advanceFor: 1,
  // The fire: opened with the nearest spearman further than the matchlock's effective range plus `earlySlack` m is too
  // early; still held with him nearer than `lateShare` of that range (about 8 m: inside it the spearmen break into their
  // charge, command.js COMMAND.march.chargeAt) is too late.
  earlySlack: 0.5,
  lateShare: 0.55,
  // The spearmen's line is broken once no more than this share of them still stand (on their feet, not fled or running).
  breakShare: 0.75,
  // s after a guide is put away before another mistake stops the fight again.
  mistakeGrace: 6,
  // Defeat (the general out, or every gunner down) starts the part again at the step it was on, or here for the last two.
  restartFrom: 'fire',
};

// The shapes the Formation menu offers that are not the line (command.js ORDER_SHAPES).
const OTHER_SHAPES = ['wedge', 'square', 'crescent', 'original'];

/**
 * The steps, in order: a title, what to do by touch and by mouse and keys, and when it is done (from the step's progress:
 * createBattleRun). `stage` names what the battle does as the step begins (main.js); `restartFrom` where a defeat in it
 * starts the part again.
 */
export const BATTLE_STEPS = [
  {
    key: 'line', title: 'Form a line',
    touch: 'Your matchlock men stand scattered. On the order bar tap <b>Formation</b>, then <b>Line</b>: they draw up in ranks before you, the guns in front. Wait till they are in their places.',
    mouse: 'Your matchlock men stand scattered. Press <b>G</b> (Formation), then <b>Z</b> (Line): they draw up in ranks before you, the guns in front. Wait till they are in their places.',
    done: (progress) => progress.lineFormed,
  },
  {
    key: 'toggle', title: 'Change formation',
    touch: 'Try another shape from <b>Formation</b>: a <b>Wedge</b>, a <b>Square</b>, a <b>Crescent</b> or the <b>Original</b>. Then back into <b>Line</b>, and let them dress their ranks.',
    mouse: 'Try another shape: <b>X</b> (Wedge), <b>B</b> (Square), <b>;</b> (Crescent) or <b>=</b> (Original). Then back into <b>Z</b> (Line), and let them dress their ranks.',
    done: (progress) => progress.otherShape && progress.lineFormed,
    stage: 'line',
  },
  {
    key: 'march', title: 'Advance and fall back',
    touch: 'Tap <b>Advance</b>: the line walks toward the spearmen as one body. Then <b>Fall back</b> (slower, still facing them), then <b>Hold</b> to halt.',
    mouse: 'Press <b>6</b> (Advance): the line walks toward the spearmen as one body. Then <b>5</b> (Fall back: slower, still facing them), then <b>9</b> (Hold) to halt.',
    done: (progress) => progress.advanced >= BATTLE_TUTORIAL.advanceFor && progress.fellBack && progress.halted,
    stage: 'line',
  },
  {
    key: 'fire', title: 'Hold your fire',
    touch: 'The spearmen come on. Your men <b>hold their fire</b> (the fire button is lit). A matchlock is no use far off: let them come, and tap <b>Fire at will</b> when they are <b>about fourteen paces</b> away. Close in, even the balls that miss make them flinch. Too soon wastes the volley; too late and they are on you.',
    mouse: 'The spearmen come on. Your men <b>hold their fire</b> (H is lit). A matchlock is no use far off: let them come, and press <b>H</b> (Fire at will) when they are <b>about fourteen paces</b> away. Close in, even the balls that miss make them flinch. Too soon wastes the volley; too late and they are on you.',
    done: (progress) => progress.fire === 'good',
    stage: 'enemyAdvance',
    restartFrom: 'fire',
  },
  {
    key: 'charge', title: 'Charge from behind',
    touch: 'Your volley has torn their line (sometimes it breaks them outright). Now ride <b>round the end of your line</b>, get <b>behind the spearmen</b>, and charge into their backs: your two retainers ride with you; men who run are ridden down from behind. Wait till their line is broken; never ride into its face.',
    mouse: 'Your volley has torn their line (sometimes it breaks them outright). Now ride <b>round the end of your line</b>, get <b>behind the spearmen</b>, and charge into their backs: your two retainers ride with you; men who run are ridden down from behind. Wait till their line is broken; never ride into its face.',
    // He and his retainers both strike them from behind; or none of them is left in the fight (out, or fled the field).
    done: (progress) => (progress.generalRear >= 1 && progress.guardRear >= 1) || progress.won,
    restartFrom: BATTLE_TUTORIAL.restartFrom,
    finale: true,
  },
];

/** The steps' words in Chinese, by step. */
export const BATTLE_STEPS_ZH = {
  line: {
    title: '列阵',
    touch: '你的铁炮足轻散乱站着。在号令栏点<b>阵形</b>，再点<b>横队</b>：他们在你面前排成几列，铁炮在最前。等他们各就各位。',
    mouse: '你的铁炮足轻散乱站着。按 <b>G</b>（阵形），再按 <b>Z</b>（横队）：他们在你面前排成几列，铁炮在最前。等他们各就各位。',
  },
  toggle: {
    title: '变阵',
    touch: '在<b>阵形</b>里换一个：<b>锥形</b>、<b>方阵</b>或<b>原阵</b>。然后再变回<b>横队</b>，等他们把队列站齐。',
    mouse: '换一个阵形：<b>X</b>（锥形）、<b>B</b>（方阵）或 <b>=</b>（原阵）。然后按 <b>Z</b> 变回横队，等他们把队列站齐。',
  },
  march: {
    title: '前进与后撤',
    touch: '点<b>前进</b>：整条横队一齐朝枪兵走去。再点<b>后撤</b>（更慢，仍面朝敌人），然后点<b>坚守</b>停下。',
    mouse: '按 <b>6</b>（前进）：整条横队一齐朝枪兵走去。再按 <b>5</b>（后撤，更慢，仍面朝敌人），然后按 <b>9</b>（坚守）停下。',
  },
  fire: {
    title: '压住火力',
    touch: '枪兵压上来了。你的人<b>不许开火</b>（开火键亮着）。铁炮离远了没用：放他们过来，等到<b>大约十四步</b>远时点<b>自由开火</b>。离得近了，连打偏的弹丸都能吓得他们一缩。开早了白费一轮齐射，开晚了他们就冲到眼前了。',
    mouse: '枪兵压上来了。你的人<b>不许开火</b>（H 亮着）。铁炮离远了没用：放他们过来，等到<b>大约十四步</b>远时按 <b>H</b>（自由开火）。离得近了，连打偏的弹丸都能吓得他们一缩。开早了白费一轮齐射，开晚了他们就冲到眼前了。',
  },
  charge: {
    title: '背后突击',
    touch: '这一轮齐射撕开了他们的阵线（有时直接打得他们溃逃）。现在<b>绕过你横队的一端</b>，骑到<b>枪兵背后</b>，从背后冲进去：两名旗本骑马跟着你；逃跑的就从背后追杀。等他们的阵线崩了再冲，千万别正面撞上去。',
    mouse: '这一轮齐射撕开了他们的阵线（有时直接打得他们溃逃）。现在<b>绕过你横队的一端</b>，骑到<b>枪兵背后</b>，从背后冲进去：两名旗本骑马跟着你；逃跑的就从背后追杀。等他们的阵线崩了再冲，千万别正面撞上去。',
  },
};

/** What each mistake says (English and Chinese), and which guide it draws on the field ('range': the ring; 'flank': the way round). */
export const BATTLE_MISTAKES = {
  earlyFire: {
    guide: 'range',
    title: 'Too soon', zhTitle: '开火太早',
    text: 'They were still out of range: most of the volley went into the grass, and now the guns must load again. Fire when the spearmen reach the <b>gold ring</b>. Hold fire is back on; try again.',
    zhText: '他们还在射程之外：这一轮齐射大半打进了草里，现在还得重新装填。等枪兵踏进<b>金色的圈</b>再开火。已重新下令压住火力，再试一次。',
  },
  lateFire: {
    guide: 'range',
    title: 'Too late', zhTitle: '开火太晚',
    text: 'They are already breaking into their charge: one ragged volley, and the spears are among your guns. Fire as they cross the <b>gold ring</b>. The spearmen will come on again.',
    zhText: '他们已经开始冲锋了：只来得及乱放一轮，长枪就扎进你的铁炮队里。等他们跨过<b>金色的圈</b>就开火。枪兵会重新压上来。',
  },
  earlyCharge: {
    guide: 'flank',
    title: 'Not yet', zhTitle: '还不是时候',
    text: 'Their line still stands whole: a horseman among unbroken spears is a dead man. Let the guns thin them first, then go the way the <b>gold arrow</b> shows: round the end of your line and into their backs.',
    zhText: '他们的阵线还完整：一骑冲进没乱的枪阵，必死无疑。先让铁炮把他们打薄，再照<b>金色箭头</b>走：绕过你横队的一端，冲他们后背。',
  },
  frontCharge: {
    guide: 'flank',
    title: 'Not from the front', zhTitle: '别从正面冲',
    text: 'That was into their faces, where the spear points are. Ride the way the <b>gold arrow</b> shows: round the end of your line and in from behind them.',
    zhText: '这是正面撞上枪尖。照<b>金色箭头</b>骑：绕过你横队的一端，从他们背后冲进去。',
  },
};

/** A mistake's words in the language asked for ('zh' or English). */
export function mistakeWords(kind, lang = 'en') {
  const mistake = BATTLE_MISTAKES[kind];
  if (!mistake) return null;
  return lang === 'zh' ? { title: mistake.zhTitle, text: mistake.zhText } : { title: mistake.title, text: mistake.text };
}

// ---- The battle ---------------------------------------------------------------------------------------------------

/** His men's places about him: scattered in the box (BATTLE_TUTORIAL.scatter), no two nearer than `apart`, the same each time. */
export function scatteredPlaces(count = BATTLE_TUTORIAL.shot, spec = BATTLE_TUTORIAL.scatter, avoid = [BATTLE_TUTORIAL.generalAt]) {
  const random = seededRandom(spec.seed);
  const places = [];
  for (let tries = 0; places.length < count && tries < 4000; tries += 1) {
    const place = [spec.x[0] + random() * (spec.x[1] - spec.x[0]), spec.z[0] + random() * (spec.z[1] - spec.z[0])];
    if ([...avoid, ...places].every((other) => Math.hypot(other[0] - place[0], other[1] - place[1]) >= spec.apart)) places.push(place);
  }
  return places;
}

/**
 * The battle tutorial's battle, as the custom battle's setup screen would hand one over (custombattle.js): on the plain, the
 * general (red's first man, played) on horse with BATTLE_TUTORIAL.guards retainers added, his gunners scattered round him;
 * the spearmen in two ranks across the field.
 */
export function tutorialBattle() {
  const spec = BATTLE_TUTORIAL;
  const red = [{ unit: spec.generalUnit, at: [...spec.generalAt] }, ...scatteredPlaces().map((at) => ({ unit: spec.shotUnit, at }))];
  const blue = Array.from({ length: spec.spears }, (_, index) => {
    const rank = Math.floor(index / spec.perRank);
    const file = index % spec.perRank;
    return { unit: spec.spearUnit, at: [spec.spearsAt + rank * spec.rankSpacing, (file - (spec.perRank - 1) / 2) * spec.spacing] };
  });
  const battle = settleBattle({ map: spec.map, factions: { red: spec.faction, blue: spec.faction }, sides: { red: { men: red, formation: 'hand' }, blue: { men: blue, formation: 'hand' } }, lead: { corner: 'red', index: 0 } });
  // (Kept past settleBattle, which knows nothing of it: the level reads it, custombattle.js customLevel.)
  return { ...battle, guards: { red: spec.guards, blue: 0 } };
}

// ---- The rules ----------------------------------------------------------------------------------------------------

/** The share (0..1) of a shape's men standing within `within` m of their places (`places`: id -> [x, z]; `at(id)`: [x, z] or null for a man gone). */
export function formedShare(places, at, within = BATTLE_TUTORIAL.formedWithin) {
  let counted = 0;
  let formed = 0;
  for (const [id, place] of Object.entries(places ?? {})) {
    const spot = at(Number(id));
    if (!spot) continue;
    counted += 1;
    if (Math.hypot(spot[0] - place[0], spot[1] - place[1]) <= within) formed += 1;
  }
  return counted ? formed / counted : 0;
}

/** The nearest two men of two lists apart (m: [x, z] each), or Infinity if either is empty. */
export function nearestApart(ours, theirs) {
  let least = Infinity;
  for (const a of ours) for (const b of theirs) least = Math.min(least, Math.hypot(a[0] - b[0], a[1] - b[1]));
  return least;
}

/**
 * Whether a blow came from the enemy's rear half: the striker (`from`) further back than the man struck (`at`) along the
 * way their line faces (`facing`, a unit [x, z] toward his own men). Read in the line's frame, not the man's: a spearman
 * who turns to meet the horse is still struck from behind his line.
 */
export function fromRear(at, from, facing) {
  return (from[0] - at[0]) * facing[0] + (from[1] - at[1]) * facing[1] < 0;
}

/**
 * The fire step's verdict this frame: the fire opened (`wasHolding` then not `holding`) with the nearest spearman
 * (`nearest` m) beyond `range` + slack is 'early', within it 'good'; still held with him inside `lateShare` of it, 'late';
 * otherwise null.
 */
export function judgeFire({ wasHolding, holding, nearest, range, earlySlack = BATTLE_TUTORIAL.earlySlack, lateShare = BATTLE_TUTORIAL.lateShare }) {
  if (wasHolding && !holding) return nearest > range + earlySlack ? 'early' : 'good';
  if (holding && nearest < range * lateShare) return 'late';
  return null;
}

/**
 * A blow in the charge step, judged: by the general into a line not yet broken (`standing` share of the spearmen still
 * up above `breakShare`) is 'early'; by him from their front half 'front'; from their rear half 'rear' (his or a
 * retainer's); a retainer's from the front is nothing.
 */
export function judgeStrike({ byGeneral, rear, standing, breakShare = BATTLE_TUTORIAL.breakShare }) {
  if (byGeneral && standing > breakShare) return 'early';
  if (rear) return 'rear';
  if (byGeneral) return 'front';
  return null;
}

// ---- The run ------------------------------------------------------------------------------------------------------

const battleProgress = () => ({ lineFormed: false, otherShape: false, advanced: 0, fellBack: false, halted: false, fire: null, generalRear: 0, guardRear: 0, won: false, lastSerial: null });

/**
 * One run through the battle's steps. `observe(seen, dt)` takes the world each frame (createBattleWatch's `see`):
 * { order: { kind, serial } | null (the newest order to his side or an arm of it), formed (its shape's formed share, or 0),
 * advanced (m the standing advance has carried), holding (his shot holds fire), wasHolding, nearest (m, the nearest
 * spearman up to a gunner), range (the matchlock's effective range), standing (share of the spearmen still up), strikes
 * ([{ byGeneral, byGuard, rear }] this frame), enemyLeft (spearmen still in the fight, broken and running included) }. A mistake (BATTLE_MISTAKES' key) is held in
 * `mistake` till `clearMistake()`, and no step goes on while one is. Returns { step, index, finished, done, mistake,
 * progress, observe, clearMistake, next, restartAt }.
 */
export function createBattleRun(steps = BATTLE_STEPS) {
  const run = { index: 0, progress: battleProgress(), done: false, finished: false, mistake: null, graceUntil: -Infinity, time: 0 };
  const step = () => steps[run.index] ?? null;
  const fault = (kind) => {
    if (run.time < run.graceUntil) return;
    run.mistake = kind;
  };
  return {
    get index() { return run.index; },
    get step() { return step(); },
    get finished() { return run.finished; },
    get done() { return run.done; },
    get mistake() { return run.mistake; },
    get progress() { return run.progress; },
    observe(seen, dt = 0) {
      run.time += dt;
      if (run.finished || run.done || run.mistake) return;
      const key = step()?.key;
      const progress = run.progress;
      // A new order seen: the shapes and the march, in the order given.
      const order = seen.order ?? null;
      const fresh = order && order.serial !== progress.lastSerial;
      if (fresh) progress.lastSerial = order.serial;
      if (key === 'line') progress.lineFormed = order?.kind === 'line' && seen.formed >= BATTLE_TUTORIAL.formedShare;
      else if (key === 'toggle') {
        // (Another shape first; the line again after it, and its ranks dressed.)
        if (fresh && OTHER_SHAPES.includes(order.kind)) progress.otherShape = true;
        progress.lineFormed = progress.otherShape && order?.kind === 'line' && seen.formed >= BATTLE_TUTORIAL.formedShare;
      } else if (key === 'march') {
        if (order?.kind === 'advance') progress.advanced = Math.max(progress.advanced, seen.advanced ?? 0);
        if (fresh && order.kind === 'fallback' && progress.advanced >= BATTLE_TUTORIAL.advanceFor) progress.fellBack = true;
        // (Halted: Hold given once he has fallen back.)
        if (fresh && order.kind === 'hold' && progress.fellBack) progress.halted = true;
      } else if (key === 'fire') {
        const verdict = judgeFire({ wasHolding: seen.wasHolding, holding: seen.holding, nearest: seen.nearest, range: seen.range });
        if (verdict === 'good') progress.fire = 'good';
        else if (verdict === 'early') fault('earlyFire');
        else if (verdict === 'late') fault('lateFire');
      } else if (key === 'charge') {
        for (const strike of seen.strikes ?? []) {
          const verdict = judgeStrike({ byGeneral: strike.byGeneral, rear: strike.rear, standing: seen.standing });
          if (verdict === 'early') fault('earlyCharge');
          // (Into their face is his mistake only before he has gone in from behind: once among them, blows fall every way.)
          else if (verdict === 'front' && progress.generalRear === 0) fault('frontCharge');
          else if (verdict === 'rear' && strike.byGeneral) progress.generalRear += 1;
          else if (verdict === 'rear' && strike.byGuard) progress.guardRear += 1;
          if (run.mistake) break;
        }
        if (!run.mistake && seen.enemyLeft === 0) progress.won = true;
      }
      if (!run.mistake && step()?.done(progress)) run.done = true;
    },
    /** The mistake shown and its guide put away: the step goes on, no other stopping it for BATTLE_TUTORIAL.mistakeGrace s. */
    clearMistake() {
      run.mistake = null;
      run.graceUntil = run.time + BATTLE_TUTORIAL.mistakeGrace;
    },
    next() {
      if (run.finished) return null;
      run.index += 1;
      Object.assign(run, { progress: battleProgress(), done: false, mistake: null });
      if (run.index >= steps.length) run.finished = true;
      return step();
    },
    restartAt(key) {
      const at = steps.findIndex((each) => each.key === key);
      if (at < 0) return null;
      Object.assign(run, { index: at, progress: battleProgress(), done: false, finished: false, mistake: null });
      return step();
    },
  };
}

/** Where a defeat in the step of `key` starts the part again: its own `restartFrom`, else the step itself. */
export function restartStepFor(key, steps = BATTLE_STEPS) {
  const step = steps.find((each) => each.key === key);
  return step ? step.restartFrom ?? step.key : steps[0].key;
}

// ---- Reading the world --------------------------------------------------------------------------------------------

const tutorialSpot = (fighter) => [fighter.x[P.pelvis * 3], fighter.x[P.pelvis * 3 + 2]];
// Up and fighting: on his feet (or his horse), not fled, not broken and running.
const standingUp = (fighter) => fighter.state === 'up' && !fighter.fled && !fighter.panicked && !fighter.crawling;

/**
 * Whether a blow on `victim` by `striker` came from behind: a man running (broken) by the way he runs, his back the side he
 * runs from; any other by their line's frame (fromRear, `facing`).
 */
export function struckFromBehind(victim, striker, facing) {
  const at = tutorialSpot(victim);
  const from = tutorialSpot(striker);
  const running = victim.panicked ? victim.rootVelocity ?? [0, 0] : [0, 0];
  const speed = Math.hypot(running[0], running[1]);
  if (speed > 0.8) return fromRear(at, from, [running[0] / speed, running[1] / speed]);
  return fromRear(at, from, facing);
}

/** His side's newest order, to all or to an arm (command.js world.commands, world.groupCommands), or null. */
export function newestOrder(world, corner) {
  const candidates = [world.commands?.[corner], ...Object.values(world.groupCommands?.[corner] ?? {})].filter(Boolean);
  return candidates.reduce((best, command) => (!best || command.serial > best.serial ? command : best), null);
}

/** The middle ([x, z]) of some men, or null. */
function middleOf(men) {
  if (!men.length) return null;
  const spots = men.map(tutorialSpot);
  return [spots.reduce((sum, at) => sum + at[0], 0) / spots.length, spots.reduce((sum, at) => sum + at[1], 0) / spots.length];
}

/**
 * The battle's watcher: `see()` each frame reads the world for the run (createBattleRun's `seen`), the world's events
 * from where it last read them. `generalId` is the man played; `enemy` the spearmen's corner. Also `shotCentre()` and
 * `enemyFacing()` for the guides (main.js).
 */
export function createBattleWatch(world, { generalId, corner = 'red', enemy = 'blue' } = {}) {
  let cursor = world.events.length;
  let wasHolding = Boolean(world.holdFire?.[corner]);
  const enemyStart = world.fighters.filter((fighter) => fighter.corner === enemy).length || 1;
  const general = world.fighters[generalId];
  // The matchlock's effective range, read once from a gun in a gunner's hands (one who has drawn his sword since still has it).
  const gun = world.fighters.map((fighter) => [fighter.weapon, fighter.offWeapon, fighter.stowed?.weapon]).flat().find((weapon) => weapon?.spec?.shot && weapon.kind === 'matchlock')
    ?? world.fighters.map((fighter) => fighter.weapon).find((weapon) => weapon?.spec?.shot);
  const range = gun ? effectiveRange(gun) : 0;
  const shot = () => world.fighters.filter((fighter) => fighter.corner === corner && fighter.id !== generalId && !fighter.mount && fighter.guardOf === undefined && fighter.state !== 'out');
  const foes = () => world.fighters.filter((fighter) => fighter.corner === enemy && standingUp(fighter));
  // The way the spearmen's line faces: from their middle toward his gunners' (or toward him, with none left).
  const enemyFacing = () => {
    const from = middleOf(foes());
    const to = middleOf(shot()) ?? tutorialSpot(general);
    if (!from) return [-1, 0];
    const length = Math.hypot(to[0] - from[0], to[1] - from[1]) || 1;
    return [(to[0] - from[0]) / length, (to[1] - from[1]) / length];
  };
  return {
    enemyStart,
    range,
    shotCentre: () => middleOf(shot()),
    enemyCentre: () => middleOf(foes()),
    enemyFacing,
    /** Forget the events till now (the part begun again, or a guide put away). */
    skip() {
      cursor = world.events.length;
      wasHolding = Boolean(world.holdFire?.[corner]);
    },
    see() {
      const order = newestOrder(world, corner);
      const at = (id) => (world.fighters[id] && world.fighters[id].state !== 'out' ? tutorialSpot(world.fighters[id]) : null);
      const standing = foes();
      const gunners = shot();
      const facing = enemyFacing();
      const strikes = [];
      for (; cursor < world.events.length; cursor += 1) {
        const event = world.events[cursor];
        // A blow landed or a man ridden down, by the general or one of his retainers, on a spearman.
        const struck = event.kind === 'landed' ? event.defender : event.kind === 'trampled' ? event.fighter : undefined;
        if (struck === undefined || event.attacker === undefined) continue;
        const victim = world.fighters[struck];
        const striker = world.fighters[event.attacker];
        if (!victim || !striker || victim.corner !== enemy) continue;
        const byGeneral = striker.id === generalId;
        const byGuard = striker.guardOf === generalId;
        if (!byGeneral && !byGuard) continue;
        strikes.push({ byGeneral, byGuard, rear: struckFromBehind(victim, striker, facing) });
      }
      const holding = Boolean(world.holdFire?.[corner]);
      const seen = {
        order: order ? { kind: order.kind, serial: order.serial } : null,
        formed: order?.places ? formedShare(order.places, at) : 0,
        advanced: order?.kind === 'advance' && order.offset ? Math.hypot(order.offset[0], order.offset[1]) : 0,
        holding,
        wasHolding,
        nearest: nearestApart(gunners.map(tutorialSpot), standing.map(tutorialSpot)),
        range,
        standing: standing.length / enemyStart,
        // (Still in the fight: up, down or running, not out or fled. Broken men running are still there to be ridden down.)
        enemyLeft: world.fighters.filter((fighter) => fighter.corner === enemy && fighter.state !== 'out' && !fighter.fled).length,
        strikes,
        generalOut: !general || general.state === 'out' || Boolean(general.fled),
        shotLeft: gunners.length,
      };
      wasHolding = holding;
      return seen;
    },
  };
}
