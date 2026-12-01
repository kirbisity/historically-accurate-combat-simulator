// The page's side of the simulation's worker (simworker.js; the user's call, 2026-11-30): behind a flag (`?simworker=1` in
// the address, or boxer.simWorker(true)), a bout the worker can fight is stepped there, and the page draws the presentation's
// mirror: a copy of the same world made from the same setup (sim.js createSim), never stepped, kept by the drawn record the
// worker posts each tick (drawnrecord.js; docs/drawnrecord.md). The page's code that reads fighters reads the mirror's,
// as the native port's presentation reads its double-buffered snapshot and never the simulation's own state.
//
// The exchange, one tick in flight at a time (the page sends the next when the last has come back, the seconds of the frames
// between summed into it), so a slow simulation runs the fight slower than real time, as the page's own budget does, rather
// than queuing ticks:
// - out: { kind: 'tick', seconds, command (sim.js newCommand), orders (the keys the page changed), actions ([{ id, action }],
//   sim.js applyAction, applied before the steps, in order), ear (the sound log's listener, audio/engine.js), buffers (the
//   records the page is done with, handed back) };
// - back: { kind: 'frame', buffer (the record: the world before its last step and after it), since (the share of a step the
//   clock is past it), steps, ms, slow (the discrete changes), events, sounds, orders (as the steps left them), results }.
//
// What a bout needs the worker for: made by the page's newBout from a setup (sim.js createSim), with no page hooks in its steps
// (not the training yard, the battle tutorial, a story scene; not level mode's stages, whose UI messages are drained on the
// page), and no recording (boxer.record: the recorder sits beside the page's own steps). Anything else is stepped on the page,
// as with the flag off.

import { applyDrawn, applyDrawnSlow, appendDrawnEvents, appendDrawnSounds, decodeDrawn, recordFrom } from './drawnrecord.js';

/** The host's tuning (named, engine-neutral). */
export const SIM_HOST = {
  // Seconds the page may owe the worker before the rest is dropped (a stalled tab, a breakpoint): the fight runs on from where
  // it is rather than racing to catch up.
  mostOwed: 0.25,
  // Frames the page waits for the worker's first answer (the world made there) before it gives up and steps the bout itself:
  // counted in frames the fight would have stepped, not in time, since a page busy building an army delivers no message until it
  // is done (the answer is there, waiting); 900 is 15 s of frames at 60 a second.
  startWaitFrames: 900,
};

/**
 * The worker made from the page's own copy of its code when the game is one bundled file (a script element `sim-worker-source`,
 * tools/bundle.js), else from the module beside this one; null where none can be had.
 */
export function makeSimWorker() {
  if (typeof Worker === 'undefined' || typeof document === 'undefined') return null;
  try {
    const source = document.getElementById('sim-worker-source')?.textContent;
    if (source) return new Worker(URL.createObjectURL(new Blob([source], { type: 'text/javascript' })));
    // (A custom page, packed: no copy of the simulation for a worker; the bout is stepped on the page.)
    if (document.getElementById('packed-main')) return null;
    const main = document.querySelector('script[type="module"][src]')?.src ?? document.baseURI;
    return new Worker(new URL('simworker.js', new URL('.', main)), { type: 'module' });
  } catch {
    return null;
  }
}

/** The orders as plain data, key by key (what the page and the worker compare). */
const ordersText = (orders) => Object.fromEntries(Object.keys(orders).map((key) => [key, JSON.stringify(orders[key]) ?? 'undefined']));

/**
 * A host for one bout: `world` the page's mirror (made from `setup` by createSim), `orders()` the page's orders object as it is
 * now (control.js newOrders: the page's copy, kept in step with the worker's; the page replaces it at times), `worldHash` sim.js's, to check both made the same world.
 * `onFail(reason)` when the worker cannot fight it (the page then steps the bout itself, from the mirror as it stands).
 */
export function createSimHost({ worker, setup, world, orders, worldHash, onFail }) {
  const host = {
    worker, world, ordersOf: orders,
    // 'starting' (the world being made there), 'running', 'failed'.
    phase: 'starting',
    inFlight: false,
    owed: 0,
    packets: [],
    record: null,
    spare: [],
    nextAction: 1,
    actions: [],
    waiting: new Map(),
    sent: null,
    echo: ordersText(orders()),
    // The worker's own ms and steps since the page last read them (main.js frameLog: the simulation's cost off the page).
    workMs: 0,
    workSteps: 0,
    since: 0,
    waited: 0,
  };
  const fail = (reason) => {
    if (host.phase === 'failed') return;
    host.phase = 'failed';
    worker.terminate();
    onFail?.(reason);
  };
  host.fail = fail;
  worker.onerror = (event) => fail(`worker error: ${event.message ?? event}`);
  worker.onmessage = ({ data }) => {
    if (host.phase === 'failed') return;
    if (data.kind === 'error') return fail(data.error);
    if (data.kind === 'ready') {
      if (!data.same) return fail('the worker made another world from the setup');
      // (Its discrete fields as the worker has them, from which it sends only changes.)
      applyDrawnSlow(host.world, data.slow);
      host.phase = 'running';
      return;
    }
    if (data.kind === 'frame') {
      host.inFlight = false;
      host.packets.push(data);
    }
  };
  worker.postMessage({ kind: 'start', setup, hash: worldHash(world), orders: structuredClone(orders()), throttle: simWorkerThrottle() });
  return host;
}

/**
 * At a frame's start: every tick come back applied to the mirror in order (its discrete changes, events, sounds, the orders
 * as the steps left them, what each action returned), the last one's record kept for drawing. Returns the steps and the
 * worker's ms they took, or null if nothing came.
 */
export function drainSimHost(host) {
  if (host.phase === 'starting' && (host.waited += 1) > SIM_HOST.startWaitFrames) host.fail('the worker did not answer');
  if (!host.packets.length) return null;
  let steps = 0;
  let ms = 0;
  for (const packet of host.packets) {
    applyDrawnSlow(host.world, packet.slow);
    appendDrawnEvents(host.world, packet.events);
    appendDrawnSounds(host.world, packet.sounds);
    takeOrders(host, packet.orders);
    for (const { id, result } of packet.results) {
      const then = host.waiting.get(id);
      host.waiting.delete(id);
      then?.(decodeDrawn(result, host.world));
    }
    steps += packet.steps;
    ms += packet.ms;
    // (The record before this one is done with: handed back with the next tick, for the worker to fill again.)
    if (host.record) host.spare.push(host.record.buffer);
    host.record = recordFrom(packet.buffer);
    host.since = packet.since;
  }
  host.packets.length = 0;
  // The last record's world after its steps put on the mirror (positions, weapons' ways, horses, debris, arrows, the clock):
  // what the page's logic between frames reads, and what drawing blends from the record's `before` toward.
  applyDrawn(host.record, host.world);
  host.workMs += ms;
  host.workSteps += steps;
  return { steps, ms };
}

/**
 * The orders as the worker's steps left them, laid over the page's, but for keys the page changed since it sent the tick: those
 * keep the page's; a list the page added to since (a blow asked for: `requests`, `evasions`) keeps what it added after the
 * worker's (what was sent is the worker's to have used).
 */
function takeOrders(host, orders) {
  const sent = host.sent ?? {};
  const mine = host.ordersOf();
  const now = ordersText(mine);
  for (const key of Object.keys(orders)) {
    if ((now[key] ?? 'undefined') === (sent[key] ?? 'undefined')) {
      mine[key] = orders[key];
      continue;
    }
    const before = host.sentValues?.[key];
    if (Array.isArray(mine[key]) && Array.isArray(before) && Array.isArray(orders[key]) && JSON.stringify(mine[key].slice(0, before.length)) === JSON.stringify(before)) mine[key] = orders[key].concat(mine[key].slice(before.length));
  }
  host.echo = ordersText(orders);
}

/** The frame's seconds to the worker, with the step's command; sent now if no tick is out, else owed to the next. */
export function tickSimHost(host, seconds, command) {
  if (host.phase !== 'running') return false;
  host.owed = Math.min(SIM_HOST.mostOwed, host.owed + seconds);
  if (host.inFlight) return false;
  const mine = host.ordersOf();
  const now = ordersText(mine);
  const patch = {};
  let changed = false;
  for (const key of Object.keys(now)) {
    if (now[key] === host.echo[key]) continue;
    patch[key] = mine[key];
    changed = true;
  }
  host.sent = now;
  host.sentValues = structuredClone(mine);
  const buffers = host.spare;
  host.spare = [];
  const ear = host.world.ear ? { ...host.world.ear } : null;
  host.worker.postMessage({ kind: 'tick', seconds: host.owed, command, orders: changed ? structuredClone(patch) : null, actions: host.actions, ear, buffers }, buffers);
  host.actions = [];
  host.owed = 0;
  host.inFlight = true;
  return true;
}

/** One of the player's actions, applied by the worker before its next steps; `then(result)` when it comes back. */
export function actSimHost(host, action, then = null) {
  const id = host.nextAction++;
  host.actions.push({ id, action: structuredClone(action) });
  if (then) host.waiting.set(id, then);
  return null;
}

/** The worker let go (a new bout, the flag off, the page leaving the fight). */
export function stopSimHost(host) {
  if (!host || host.phase === 'failed') return;
  host.phase = 'failed';
  host.worker.terminate();
}

/**
 * The phone bench's stand-in for a slower processor in the worker (`&workerthrottle=4`): Chrome's CPU throttle slows the page's
 * thread only, and the DevTools protocol cannot throttle a worker, so the worker waits out the rest of each tick itself.
 */
export function simWorkerThrottle() {
  if (typeof location === 'undefined') return 1;
  return Number(/[?&#]workerthrottle=([\d.]+)/.exec(location.search + location.hash)?.[1] ?? 1);
}

/** Whether the flag asks for the worker: `?simworker=1` in the address (boxer.simWorker sets it for the session). */
export function simWorkerAsked() {
  if (typeof location === 'undefined') return false;
  return /[?&#]simworker=1\b/.test(location.search + location.hash);
}
