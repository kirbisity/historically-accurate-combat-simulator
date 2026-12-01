# The drawn record

What the presentation (views, sound, HUD and UI, camera) reads of the simulation, as plain data. The simulation can then run
somewhere else (a Web Worker now, a simulation thread or jobs in the native port) while the presentation reads a
double-buffered snapshot and interpolates. The owner chose this on 2026-11-30 to close the last ~3x gap on a phone. The
schema is `DRAWN_RECORD` in `src/drawnrecord.js`, and `tools/exportdata.js` exports it as `data/drawnrecord.json` for the C# side.

## Where it is used

- **The flag off (the default):** the page steps its own world. Before each step it fills the record's `before` section,
  where it used to snapshot every man's arrays each step. Drawing blends from it (`blendDrawn`) and puts the world back
  after. `drawnReader` reads it for the views moved off the fighter objects:
  - the battle's middle and each man's distance for the view budget (`main.js drawWorld`);
  - each man's head distance (expressions, near faces);
  - the watching camera's men and their spread.
- **The flag on (`?simworker=1`, or `boxer.simWorker(true)` from the next bout):**
  - The bout is stepped in `src/simworker.js`, and `src/simhost.js` is the page's side.
  - The page's world is a mirror: made from the same setup by `sim.js createSim`, checked against the worker's world hash,
    and never stepped.
  - Each tick's record is applied to it (`applyDrawnSlow`, then `applyDrawn`). Every page module that reads fighters
    therefore keeps working unchanged, reading the presentation's copy rather than the simulation's.

## The survey

Method (tool and data: the evidence folder `move/simworker/survey/`):
- Every property of the world's object graph was made an accessor that counts reads and writes made outside the simulation's
  steps and actions. "Outside" was marked by a temporary flag around `stepBout` and `act`, which is not committed.
- The objects covered were the fighters, the horses, the debris, the events and the world, up to seven levels deep, with new
  objects and fields picked up every 3 s.
- Three fights were surveyed: S1 (a 102-man custom battle on the open field), a duel (full models) and S3 (102 men on the
  Sarhu hills). Each ran from just before the clash to 20 s after it.
- A second run of each fight sampled every field read at three moments, to tell what a fight changes from what is set up.

| Fight | Accessors | Field paths read | Top-level fields | Reads |
|---|---|---|---|---|
| S1, 102 men | 173,319 | 254 | 89 | 34.6 M |
| Duel | 8,719 | 253 | 107 | 2.1 M |
| S3 Sarhu, 102 men | 178,382 | 319 | 120 | 33.5 M |

What is read, grouped by field (F a fighter, H a horse, D debris, W the world):

| Group | Fields | Who reads | Changes | Where in the record |
|---|---|---|---|---|
| Pose | F.x (7.2 M reads in S1), F.root, F.yaw, F.rootVelocity, F.v; the proxies' F.proxyFrom, proxyDirs, proxyAt, proxyEvery | all views, camera, near faces, view budget, blood, faces, sound | every step | hot: `man` |
| Weapons | F.weapon.dir (591 k), spin, draw, facing; held, kind, main, off, rope, colour, saddled; spec (by table) | weapon views, trails, arrows on the bow, HUD | dir and spin every step; the rest on events | hot: dir, offDir, weaponSpin, weaponDraw. slow: the weapon without its hot fields, `weapon.spec` by identity |
| Tier | F.detail (241 k), with ghost, poseFar, tableDuel, unperceived (main since e2dae1fb: any battle over 70 men has the tiers, tableduel.js largeBattleOf) | crowd LOD, view budget, proxies' blend, batches | every few steps in a large battle | hot: tier, tierFlags |
| State | F.state (1.3 M), dormant, player, crawling, floored, fled, outFor, panicked, knockdowns, dazed, stagger, fainted, jump, pin, clinch, finisher, netted, burning, throwing, reloading | views (pose kind, ink, crowd LOD), HUD, drama, marks, rings, camera | on events | slow |
| Body damage | F.broken, severed, severedCapsules (1.1 M), halves, cutParts, trauma (1.2 M), traumaDue, damage, damageVersion, armourWear, injuries, legDamage, limp, gunshot | wound and blood views, armour wear, severed parts, HUD | on events | slow |
| Condition | F.bloodLost, bleed, vessels, concussion, stamina, fear, adrenaline, heat, cold, stats, aiConfidence, aiWorth, motorScale | HUD bars, sweat and breath, faces, battle bar | a little every step | slow, `every` 4 or 15 ticks |
| Kit as made | F.body (3.7 M; built once), F.corner, id, radius, arena, style; F.body.gear.protection, F.body.inputs | everything | almost never (a helmet lost) | the mirror's own from the setup; slow `every` 30 for the two that can change |
| Horses | H.at, yaw, stride, speed, roll, bank; state, fall, rider, dead, lame, sunk, wounds; static: gaits, shape, paces, withers | horse views, riders, sound | gait every step; state on events | hot: `horse`; slow: `horse` |
| Debris | D.x, q (373 k); kind, id, colour, weapon, resting, taken | debris views | moving pieces every step | hot: `debris`; new pieces whole, then slow |
| Arrows, helmets | W.arrows[].x, v, done, landed, length; W.props[].x, turn, attached, kind, owner, resting | arrow batches, loose helmets | in flight every step | hot: `arrow`, `prop`; new items whole, then slow |
| Battle | W.time, steps, verdict, collapseSince, generals, commanders, holdFire, commands, groupCommands, worksState, detailLoad, stepLoad | HUD, battle bar, banner, fight UI, generals' marks | on events | header and slow `world` |
| Queues | W.events (13 k reads), W.sounds, W.soundsCount | consumeEvents (blood, sparks, marks, drama, log), the ear | append-only | queues |
| Page to sim | W.ear (written each frame by the audio engine) | the sound log's filter | every frame | sent with each tick |

Writes made by the page outside the steps:
- F.weapon.dir, F.mount.* and D.x/q are the blend, put back after drawing.
- W.ear is the listener, now a tick input.
- W.collapseSince and W.verdict were written by `judgeBattle`, called on the page after each tick; with the flag on it runs
  in the worker.
- F.limbCache is a cache filled by a read on the page.
- W.place.

## The schema (version 1)

One `ArrayBuffer` per record:
- a Float64 layout header (version, men, horses, and room for debris, arrows and props);
- then two sections, `before` (the world as its last step found it) and `now` (after it).

Each section has a Float64 header (time, steps, and the counts of debris, arrows and props), then struct-of-arrays fields
per list. Doubles are used where the page blends, so that the picture blended from the record is bit for bit the one blended
from the world's own numbers. Singles are used for what is only shown.

| List | Field | Type x width | What |
|---|---|---|---|
| man | x | f64 x 45 | the 15 particles |
| man | dir, offDir | f64 x 3 | the weapons' ways (flags) |
| man | root, yaw | f64 x 2, x 1 | place on the floor, facing |
| man | rootVelocity | f32 x 2 | floor speed |
| man | v | f32 x 45 | particle velocities |
| man | weaponSpin, weaponDraw | f32 x 3, x 4 | turn rate; bow draw and facing |
| man | proxyFrom, proxyDirs, proxyAt, proxyEvery | f32 x 45, f32 x 6, f64, u8 | a far man's last pose, for the proxies' own blend |
| man | flags | u8 | dormant, hasDir, hasOffDir, hasProxy, hasProxyDir, hasProxyOffDir |
| man | tier | u8 | the large battle's simulation tier, `fighter.detail`, as its index in `DETAIL_TIERS` (full, coarse, proxy, unseen, low; 255 none): what the views, the crowd LOD and the batches choose his drawing by |
| man | tierFlags | u8 | `TIER_FLAGS`: ghost, poseFar, tableDuel, unperceived |
| horse | at, gait | f64 x 2, f64 x 5 | place; yaw, stride, speed, roll, bank |
| debris | x, q, flags | f64 x 3, f64 x 4, u8 | place, turn |
| arrow | x, v | f32 x 3 each | point, velocity |
| prop | x, turn | f32 x 3 each | a loose helmet's place and tumble |

The room for loose lists is 64 debris, 512 arrows and 16 props beyond the counts when the record is made. A record that
runs out of room is remade. For S1 a record is 207 KB, both sections. It is handed over, not copied: zero-copy transfer
both ways, from a pool the page hands back.

The slow channel is `DRAWN_RECORD.slow`:
- **What it carries:** per man, horse, world, debris, arrow and prop, the discrete fields the page reads, sent only when
  they change.
- **How a change is found:** by a 32-bit fingerprint of the value, an FNV-1a hash over its numbers' bits and its strings,
  with no encoding.
- **Entry options:**
  - `skip`: keys left out, such as a weapon's hot fields;
  - `only`: the keys kept, such as `punch`'s;
  - `identity`: compared by which object it is, such as a weapon's grip table;
  - `every`: looked at for a given man only every N ticks, staggered over the men. This is for what only shows and changes a
    little every step: the HUD's numbers, sweat, breath.
- **References to the world's own objects** become tags resolved on the other side:
  - `{ $f: id }` a fighter, `{ $h }` a horse, `{ $d }` debris, `{ $a }` an arrow;
  - `{ $arena }`, `{ $world }`;
  - Sets and Maps become `{ $set }` and `{ $map }`; functions are left out.
- **Merging:** plain objects and arrays are merged into the mirror's in place, so whatever holds them keeps them. New loose
  items are sent whole.

The queues are append-only, each read from a cursor:
- world.events (encoded with tags);
- the sound log (audio/log.js, plain already).

Level mode's UI messages are not carried. Level-mode stages are not stepped in the worker.

The exchange, with one tick in flight at a time, so a slow simulation runs the fight slower than real time rather than
queuing ticks:
- **To the worker:** `tick { seconds, command, orders (changed keys), actions [{ id, action }], ear, buffers }`.
- **Back to the page:** `frame { buffer, since, steps, ms, slow, events, sounds, orders, results }`.
- **The worker's loop:** it steps fixed `SIM_STEP`s from its own accumulator, within `SIM_WORKER.budgetMs` (45 ms) and at
  most 6 steps a tick. It fills `before` ahead of each step and `now` after the last, judges the battle (`battleend.js`) as
  the page did, and posts.
- **On the page:** it applies every frame that came back, keeps the last record for drawing, and blends by its `since`.
- **Actions:** they answer through `then` callbacks (the charge arrow).
- **Orders:** they are merged key by key. A list the page added to since the tick was sent keeps what it added.

## Costs (headless, S1, 102 men, M1 Pro, node)

| Per tick, in the worker | ms |
|---|---|
| step (the simulation) | ~10-19 (machine load varies) |
| record fills (before each step, and now) | 0.27-0.38 |
| slow channel (fingerprints, encode) | 0.82 |
| events and sounds | 0.01 |
| structured clone of a tick's discrete data | 0.12 |
| discrete data per tick | ~4.6 KB JSON |

## Measured (phase D, 2026-11-30; tools/mobilebench.mjs, phone = 844x390 at 3 with the CPU 4x slower)

Chrome's CPU throttle reaches the page's thread only:
- **The finding:** a worker's step cost was the same with the page at 1x and at 4x (3.8 and 3.9 ms a step), and the
  DevTools protocol refuses to throttle a worker ("only supported for pages").
- **Consequence:** a plain `?simworker=1` phone run gives the simulation a desktop core.
- **The stand-in:** `&workerthrottle=4` makes the worker wait out three times its own work each tick. Its budget reads that
  time too. The `on, worker 4x` rows below are the honest phone proxy.

Medians and 90th percentiles, ms. The 4x worker's ms per step comes from its own tick timing. The two runs were made on the
same machine about an hour apart. The second ran while other sessions were fighting battles headless, so compare within a
run, not across.

| Run | Scenario | Flag | Frame p50 / p90 | Page's simulation p50 | Worker ms per step | Real-time share of the fight | Frames over 100 ms |
|---|---|---|---|---|---|---|---|
| 1 | S1 | off | 58.4 / 73.6 | 28.4 | (24.9 on the page) | 0.33 | 7 |
| 1 | S1 | on, desktop-speed worker | 43.6 / 58.4 | 2.3 | 5.6 | 0.95 | 9 |
| 1 | S1 | on, worker 4x | 43.4 / 57.9 | 0.2 | ~25 | 0.42 | 8 |
| 1 | S2 | off | 66.5 / 83.2 | 31.8 | (27.6) | 0.27 | 117 |
| 1 | S2 | on, worker 4x | 48.0 / 59.3 | 1.5 | ~30 | 0.50 | 64 |
| 1 | S3 | off | 74.7 / 85.2 | 45.3 | (40.9) | 0.24 | 19 |
| 1 | S3 | on, worker 4x | 41.7 / 51.6 | 0.1 | ~37 | 0.40 | 5 |
| 2 | S1 | off | 81.7 / 99.2 | 43.4 | (38.7) | 0.24 | 178 |
| 2 | S1 | on, worker 4x | 32.9 / 40.2 | 0 | 25.5 | 0.50 | 1 |
| 2 | S1 | on, desktop-speed worker | 33.9 / 42.8 | 2.4 | 6.8 | 0.99 | 1 |
| 2 | S3 | off | 82.3 / 107 | 48.4 | (45.1) | 0.21 | 339 |
| 2 | S3 | on, worker 4x | 26.0 / 34.3 | 0 | 36.7 | 0.36 | 1 |
| 2 | S3 | on, desktop-speed worker | 33.3 / 41.8 | 2.2 | 9.0 | 0.99 | 1 |

Desktop (1440x900 at 2, unthrottled):

| Scenario | Off: frame p50 / p90 | On: frame p50 / p90 | On: page's simulation p50 | Real-time share, off then on |
|---|---|---|---|---|
| S1 | 58.0 / 75.0 | 58.3 / 83.1 | 0.6 (was 22.2) | 0.76, then 0.90 |
| S2 | 50.1 / 67.8 | 50.0 / 76.1 | 0.6 | 0.82, then 0.90 |
| S3 | 58.3 / 75.3 | 58.3 / 99.6 | 0.6 | 0.60, then 0.70 |

On the desktop the frame did not move: the render submit took up what the simulation left, so this machine's frame there is
bound by the picture, not the processor.

What it means:
- **The page:** the simulation leaves the page's thread. On the phone proxy the page then needs about 2 ms a frame for the
  simulation (applying what came back), where it needed 28-48 ms, so the frame drops by about a third to a half.
- **The simulation:** it gets a whole core instead of a share of the frame. On a phone-speed core it still costs about 25-37 ms
  a step for 102 men, so the fight runs at 0.36-0.50 of real time, against 0.21-0.33 on the page. The simulation itself is
  still about 1.5-2.5x short of real time on a phone.
- **What is left:** that gap is the simulation's own cost (perfsim's work), not where it runs. The bar's 12 ms of simulation
  in a frame no longer applies as such: the worker's bar is 16.7 ms a step on one core.

## What still reads the simulation's own state with the flag on

With the flag on, the page reads only the mirror. What the mirror may hold stale (not in the record):
- **The world's moving machinery:** `world.artillery` (the guns' traverse and fire), `world.siegeLadders`, `world.nets`,
  `world.thrown`, `world.flame`, `world.fireBy`/`fireSerial`. They are carried whole by the slow channel when they change,
  but no surveyed battle had any, so they are untried. Try them before the flag goes on for Canton, Zeelandia, the siege
  battles and the gladiators.
- **`fighter.limbCache`:** a cache a read on the page fills from other fields, so the mirror fills its own from what it
  has.
- **Simulation-internal fields:** the AI's (`ai*`), the gait's and the press. They are read on the page only by
  `judgeBattle`, which runs in the worker with the flag on.
- **A bug found and fixed on the way:** the slow channel merged a changed weapon grip into the mirror's, which was the
  page's shared WEAPONS table, so dropped weapons were drawn with NaN vertices. Grips are now put in place, and the world's
  own objects are never merged into one another.
- **What a mid-fight failure leaves:** if the worker dies mid-fight, the page steps on from the mirror, whose
  simulation-only state is stale. The console says so.

What is stepped on the page whatever the flag says:
- story mode (the scenes' hooks);
- the training yard and the battle tutorial (their staging gives orders and places men outside the steps);
- level mode's stages (UI messages drained on the page);
- Last Stand Squad, the intro;
- a recorded bout (`boxer.record`);
- the test hooks that step synchronously (`exactFrames`, `boxer.playFrames` stepping through `tick` gets no steps back in
  the same frame);
- the duel and preview hooks that make worlds with `createWorld` (`fight`, `duelDemo`).

## Port notes

- **Unity:**
  - The simulation runs on its own thread, or as jobs on a fixed tick.
  - It writes the hot record into one of two (or three) `NativeArray` sets laid out as this schema: struct of arrays, doubles
    only where the presentation blends.
  - The presentation reads the last two and interpolates by `since`.
  - The slow channel is a change list per tick (`NativeList` of {object, field, value}), and the queues are append-only.
- **What C# must keep:**
  - the schema's field order and meaning;
  - the `before`/`now` pair and the blend rules: the stride wraps, yaw and quaternions blend the short way, weapon ways blend
    then normalise;
  - references as indices into the men, horses, debris and arrows;
  - the `every` stagger for presentation-only values;
  - one tick in flight, with no catch-up beyond the budget.
- **Unity may differ:**
  - singles throughout; the blend's error is then under a micrometre at a battle's distances;
  - version counters on the simulation's discrete fields in place of fingerprints, the cheaper way to know a change.
