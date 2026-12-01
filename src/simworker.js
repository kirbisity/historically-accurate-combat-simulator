// The simulation's worker: the fight stepped in a thread of its own (the user's call, 2026-11-30: the last ~3x a phone needs for
// a hundred-man battle is the simulation given a whole frame instead of a share of the page's), shaped as the native port's
// split is (a simulation thread or jobs; the presentation reading a double-buffered snapshot and interpolating). The page's
// side is simhost.js; what crosses is drawnrecord.js's drawn record (docs/drawnrecord.md).
//
// It holds the one live world, made from the bout's setup (sim.js createSim: plain data, so the same world is made here as on
// the page, whose copy is never stepped: the presentation's mirror, kept by the record). A tick from the page carries the
// seconds of the frame, the step's command (sim.js newCommand), what changed in the player's orders and the actions made
// since (sim.js applyAction, in order, before the steps); it is stepped here as main.js tick steps it (fixed SIM_STEP steps
// of an accumulator, within a budget), the record filled before the last step and after it, and posted back with the
// discrete changes, the new events and sounds, the orders as the steps left them and what each action returned.
// Plain numbers only: no Three.js, no page.

import { createSim, stepSim, applyAction, SIM_STEP, worldHash } from './sim.js';
import { newOrders } from './control.js';
import { judgeBattle } from './battleend.js';
import { createDrawnRecord, createSlowTracker, drawnFits, encodeDrawn, fillDrawn, newEventsOf, newSoundsOf, slowChanges, DRAWN_RECORD } from './drawnrecord.js';

// The worker's own budget (ms of stepping a tick): with the whole frame its own, more than the page's 20 (main.js
// SIM_BUDGET_MS); past it the time left is dropped, so a battle that cannot keep up runs slower than real time rather than
// owing steps (the same rule as the page's).
export const SIM_WORKER = { budgetMs: 45, mostSteps: 6 };

/** A worker's state, made by its first message (`start`). */
function newWorkerState() {
  return { world: null, orders: newOrders(), accumulator: 0, pool: [], tracker: null, eventCursor: 0, soundCursor: 0 };
}

/** The page's changes to the orders (keys and their values: a whole value per key) laid over the worker's. */
function patchOrders(orders, patch) {
  if (!patch) return;
  for (const key of Object.keys(patch)) orders[key] = patch[key];
}

/** One tick: actions, steps, the record. Returns the message and what it hands over. */
export function workerTick(host, { seconds, command, orders, actions = [], ear = null, buffers = [] }) {
  const world = host.world;
  const started = performance.now();
  for (const buffer of buffers) host.pool.push(buffer);
  patchOrders(host.orders, orders);
  if (ear) world.ear = ear;
  const results = [];
  for (const { id, action } of actions) {
    let result = null;
    try {
      result = applyAction(world, action, host.orders);
    } catch (error) {
      result = { error: String(error?.message ?? error) };
    }
    results.push({ id, result: encodeDrawn(result, world) });
  }
  host.accumulator += seconds;
  const due = Math.min(SIM_WORKER.mostSteps, Math.floor(host.accumulator / SIM_STEP));
  let record = takeRecord(host);
  // (The budget in the stand-in processor's time when the phone bench slows the worker: `throttle`, below.)
  const spent = () => (performance.now() - started) * (host.throttle ?? 1);
  let steps = 0;
  for (; steps < due; steps += 1) {
    // (The record's `before`: the world as the last step found it, so the page blends the last step as main.js draw does;
    // filled before each step, a copy of a few thousand numbers, since the budget may make any step the last.)
    fillDrawn(record, 'before', world);
    stepSim(world, command, host.orders);
    host.accumulator -= SIM_STEP;
    if (spent() > SIM_WORKER.budgetMs) {
      steps += 1;
      host.accumulator = Math.min(host.accumulator, SIM_STEP * 0.999);
      break;
    }
  }
  if (!steps) fillDrawn(record, 'before', world);
  // (A battle decided as the page decides it after a tick: battleend.js, the verdict then the world's.)
  if (!world.stage) judgeBattle(world);
  // (Outgrown in the steps, more debris or arrows than it has room for: a bigger one, its `before` the world now, one frame unblended.)
  if (!drawnFits(record, world)) {
    record = createDrawnRecord(world);
    fillDrawn(record, 'before', world);
  }
  fillDrawn(record, 'now', world);
  const events = newEventsOf(host, world);
  const sounds = newSoundsOf(host, world);
  const slow = slowChanges(host.tracker, world);
  // (A slower processor stood in for, for the phone bench: Chrome's throttle slows the page's thread but not a worker's, so the
  // tick's work is made to take `throttle` times as long by waiting out the rest. Pacing only: what the steps do is unchanged.)
  if (host.throttle > 1) {
    const until = started + (performance.now() - started) * host.throttle;
    while (performance.now() < until);
  }
  const message = {
    kind: 'frame', buffer: record.buffer, since: host.accumulator / SIM_STEP, steps, ms: performance.now() - started,
    slow, events, sounds, orders: host.orders, results,
  };
  return { message, transfer: [record.buffer] };
}

/** A record buffer from the pool the page hands back, or a new one for this world. */
function takeRecord(host) {
  while (host.pool.length) {
    const record = createDrawnRecord(host.world, host.pool.pop());
    if (record) return record;
  }
  return createDrawnRecord(host.world);
}

/** The worker's answer to one message from the page. */
export function workerAnswer(host, data) {
  if (data.kind === 'start') {
    host.world = createSim(data.setup);
    host.throttle = data.throttle ?? 1;
    host.orders = data.orders ?? newOrders();
    host.accumulator = 0;
    host.eventCursor = host.world.events.length;
    host.soundCursor = host.world.soundsCount ?? 0;
    host.tracker = createSlowTracker(host.world);
    const hash = worldHash(host.world);
    return { message: { kind: 'ready', hash, same: hash === data.hash, version: DRAWN_RECORD.version, slow: slowChanges(host.tracker, host.world) }, transfer: [] };
  }
  if (data.kind === 'tick') return workerTick(host, data);
  throw new Error(`simworker: no message '${data.kind}'`);
}

if (typeof WorkerGlobalScope !== 'undefined' && typeof self !== 'undefined' && self instanceof WorkerGlobalScope) {
  const host = newWorkerState();
  self.onmessage = ({ data }) => {
    try {
      const { message, transfer } = workerAnswer(host, data);
      self.postMessage(message, transfer);
    } catch (error) {
      self.postMessage({ kind: 'error', error: String(error?.stack ?? error) });
    }
  };
}
