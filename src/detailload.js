// Large battles (KB spec 2026-11-21-large-battles): the simulation's load shed by a cost model, not by the clock (the native
// port's rule, KB spec 2026-11-26-native-port: what changes a fight's outcome is decided from the fight itself, the same on
// every machine and in every replay). When the men in the physics would cost more than the device's budget, the circle of men
// kept in full round the man played and the camera shrinks (tableduel.js fullCircle: `far`, `inFull` and the reach he watches
// exchanges within, by the world's `detailShare`), and when there is room again it grows back. Only where the table is on
// (tableduel.js tableOn); a world with it off (the tools, the tests, every battle under the large battles' size) is as before.
//
// - SIM_COST: what a step costs, in ms on the reference machine (an M1 Pro, Node 22), by what its men and horses are that
//   step (physics.js physicalMen counts them: world.stepLoad). A model, not a measure: the same counts give the same cost
//   anywhere.
// - SIM_BUDGET: ms of that cost a step may take, by the picture's quality tier's name (levelmode/quality.js: high, medium,
//   low), which the bout is made with (sim.js createSim `simQuality`: a phone's 'low'), and the least share of the circle.
// - keepDetailLoad: the share's slow walk down and slower walk back (a hysteresis over the modelled cost), run by the
//   simulation each step (sim.js thinkStep) on the world's own state (world.detailLoad).
//
// Until 2026-11-30 the page measured the steps' wall-clock time and handed the share in (main.js tick): a slow phone and a
// fast desk fought different battles from one seed, and a replay had to be told the share step by step. The page may still
// pin a share (boxer.detailLoad(share): the command's `detailShare`), for a review.
//
// Measured before the model (Sarhu at 500 men, the think and step run alone, 30 s): 53.0 ms a step at a share of 1, 38.7 at
// 0.7, 36.9 at 0.5, the men down (red, blue) 89/11, 92/8 and 85/8; at 0.5 over two seeds and 60 s, 131/12 and 158/15 against
// 143/18 and 147/14 at 1.

/**
 * A step's cost by its parts (ms on the reference machine): `full` a man stepped every substep and thought for every step;
 * `unseen` one in an exchange the player does not perceive (half the substeps); `coarse` one not in an exchange (a quarter of
 * them in a big fight); `pose` a pose (no substeps: his intent, his parts and his timers on his beat); `horseFull` and
 * `horseCoarse` a horse stepped every substep or with the coarse men (and what its rider costs above a man on foot); `base`
 * what is no man's.
 * Fitted by least squares (tools/crowdbench.js --fit --fit-pool, 2026-11-30) to 14,468 steps of six battles: the phone bar's
 * custom battle of 110 men played standing and fighting at shares of 1 and 0.3, one of 80 men without horse, one of 160, and
 * Sarhu at 100. The fit's error is 3.0 ms a step on a mean of 12.1 (a step's cost swings with what its men are doing, which
 * the counts do not say), and it was made on a machine busy with other work, so the parts stand some tenths high of an idle
 * one's: good for weighing one step against another and against a budget set on the same machine, not as a timing. The fit
 * gave the base nothing (it cannot be told from a hundred poses).
 */
export const SIM_COST = { base: 0, full: 0.49, unseen: 0.29, coarse: 0.09, pose: 0.032, horseFull: 0.8, horseCoarse: 0.24 };

/**
 * The budget by quality tier: `ms` of modelled cost a step may take before the circle shrinks, and `floor` the least share.
 * - high: a desk's 60 Hz frame is 16.7 ms and takes one step; the simulation has about half of it (the drawing the rest).
 *   The floor is the circle the wall-clock rule had: in full within 7.2 m of the man played and the camera, and the 22 nearest.
 * - medium: half the budget (a laptop on battery, a tablet), the circle to 5.4 m and the 12 nearest.
 * - low: a phone. The bar (2026-11-30) is 12 ms of a 33 ms frame for the simulation at a quarter of the reference machine's
 *   speed, and a 30 Hz frame takes two steps: 12 / 4 / 2 = 1.5 ms a step of the reference machine's time. The floor: in
 *   full within 3.6 m (the men he can reach and who can reach him, a spear's length and a step) and the 5 nearest besides.
 */
export const SIM_BUDGET = {
  high: { ms: 8, floor: 0.6 },
  medium: { ms: 4, floor: 0.45 },
  low: { ms: 1.5, floor: 0.3 },
};

/** A quality tier's budget by its name (anything unknown, or none, is `high`: the tools and the tests name none). */
export const simBudgetOf = (quality) => SIM_BUDGET[quality] ?? SIM_BUDGET.high;

/**
 * The modelled cost of a step (ms on the reference machine) from its counts (`load`: world.stepLoad, { full, unseen, coarse,
 * pose, horseFull, horseCoarse }).
 */
export function modelledCost(load, cost = SIM_COST) {
  return cost.base + cost.full * load.full + cost.unseen * load.unseen + cost.coarse * load.coarse + cost.pose * load.pose + cost.horseFull * load.horseFull + cost.horseCoarse * load.horseCoarse;
}

export const DETAIL_LOAD = {
  // The share of the budget at or under which there is room to grow the circle back (the old rule's 7 ms of 12).
  easyShare: 0.6,
  // Weight of each step's cost in the smoothed one: a moment's press (a charge going home) is not a slow second.
  smoothing: 0.1,
  // s the smoothed cost must stay over the budget before one step down, easy before one step up (slower up: a grown circle
  // that cannot be kept is shrunk again within slowSeconds, and men passing in and out of full would show).
  slowSeconds: 0.5,
  easySeconds: 4,
  // Each step's change of the share. (0.7 saved nearly all 0.5 did at 500 men: under 0.6 the poses come nearer him for little;
  // a phone's floor is lower because its budget is.)
  by: 0.1,
};

export function newDetailLoad() {
  return { share: 1, smoothed: null, slowFor: 0, easyFor: 0 };
}

/**
 * One step's measure: `cost` what it cost by the model (modelledCost), over `seconds` of the world's time, against `budget`
 * ({ ms, floor }: SIM_BUDGET's). The share after it (`load.share`, changed in place).
 */
export function keepDetailLoad(load, cost, seconds, budget = SIM_BUDGET.high, config = DETAIL_LOAD) {
  if (!(cost >= 0)) return load.share;
  load.smoothed = load.smoothed === null ? cost : load.smoothed + (cost - load.smoothed) * config.smoothing;
  load.slowFor = load.smoothed > budget.ms ? load.slowFor + seconds : 0;
  load.easyFor = load.smoothed <= budget.ms * config.easyShare ? load.easyFor + seconds : 0;
  const round = (share) => Math.round(share * 1000) / 1000;
  if (load.slowFor >= config.slowSeconds && load.share > budget.floor) {
    load.share = round(Math.max(budget.floor, load.share - config.by));
    load.slowFor = 0;
  } else if (load.easyFor >= config.easySeconds && load.share < 1) {
    load.share = round(Math.min(1, load.share + config.by));
    load.easyFor = 0;
  }
  return load.share;
}

/**
 * A large battle's share for the step about to be taken, from the last step's counts (world.stepLoad; none yet, the share as
 * it is): the world's own state (world.detailLoad), walked by keepDetailLoad against its quality's budget (world.simQuality).
 */
export function worldDetailShare(world, seconds) {
  const load = (world.detailLoad ??= newDetailLoad());
  if (!world.stepLoad) return load.share;
  return keepDetailLoad(load, modelledCost(world.stepLoad), seconds, simBudgetOf(world.simQuality));
}
