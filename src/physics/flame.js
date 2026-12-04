// The flamethrower's fire (weapons.js FLAMER, moves.js STYLES.flamethrower; drawn by flameview.js, heard by audio/flamesound.js).
// Removing it is this file, those three entries and the hooks that name `flame`.
//
// The trigger held (the automatic fire of physics.js), each "round" opens the valve a tenth of a second longer (`flamePulse`). While it is
// open, lumps of thickened fuel leave the nozzle (`FLAME.blobs` a second, pooled, capped) aimed up for the range (`aimJet`: gravity and
// the air's drag solved for the mark), and fly under gravity. A lump that meets a man (the line from his feet to his head, `radius`)
// leaves part of its fuel on him, the rest at his feet; one that meets a horse or a robot dog (its capsules), the same on it; one that
// meets the floor leaves a burning patch there (merged with one near).
//
// A man with fuel on him, or whose clothes caught from a patch underfoot, burns (`fighter.burning`): heat 0..1 by the fuel on him
// (plate over most of him keeps most of it off), harm a share of each part's injury capacity a second through physics.js addDamage (the
// trunk's mark kills, as any injury does), a cry every second or so. Caught well alight, a man drops and rolls (the drilled more often:
// rolling smothers it `roll` times as fast, rolled by pushes side to side) or panics and runs (`burning.running`: ai.js runs him from
// it), letting go of his weapon. Water under him smothers his clothes, not the fuel, which floats and burns on. A man on fire, a man burning near him, or the stream going past
// frightens him (`flameFright`, read by ai.js shockFear: fear as any other, so men break and run from it).
//
// A machine (a robot, a robot dog) has no flesh to burn and nothing to fear: the fuel on it burns off all the same, and what of the
// fire's heat goes into it warms it (`heatC`, K over the air, by its mass's heat capacity). A burst it shrugs off; kept burning, it
// overheats past its cut-outs' limit and stops (FLAME.machine). A horse burns as a man's trunk does, against its own limit.
//
// A torch carried lit (a weapon with `torch`, weapons.js: in either hand) is fire too: its flames touching a man (any man, its bearer
// as well) heat what he wears there, each part apart, as long as they touch and cooling between (`searClothes`, FLAME.torch); cloth
// that comes to its ignition catches, as clothes catch from a patch underfoot (igniteMan, no fuel on him), and he burns by all the
// above. A blow with the torch is a blow (physics.js); only the touch sets anything alight. Its bearer carries its light
// (`carriesLight`, read by a stage's watch: levelmode/awareness.js lightAt).

import { soundVoice } from '../audio/log.js';
import { surfaceAt } from '../audio/surface.js';
import { BODY, buildBody, P } from '../body.js';
import { ARMOUR_COVER } from '../coverage.js';
import { outfitOf, OUTFITS } from '../outfits.js';
import { addDamage, capsuleEnds, capsules, closestBetween, dropWeapon, fall, knockOut, point, protectionAt, toWorld } from '../physics.js';
import { vec } from '../pose.js';
import { WORLD } from './config.js';
import { bringDown } from './mounted.js';
import { floorAt } from './terrain.js';

export const FLAME = {
  // The jet (the M2-2): thickened fuel leaves the nozzle at `speed` m/s, `flow` kg/s (its two tanks' ~18 L, ~14.4 kg of thickened
  // petrol at ~0.8 kg/L, in ~8 s: weapons.js FLAMER), drawn as `blobs` lumps a second, slowed by the air (`drag`, 1/s: the rope of
  // fuel breaking up as it goes): ~29 m at its best angle (`bestAngle` rad) from the shoulder, ~13 m aimed flat; `jitter` rad of
  // wander; a lump burns out in the air after `life` s (longer than the longest arc's flight). At most `maxBlobs` in flight.
  speed: 23, flow: 1.8, blobs: 50, drag: 0.42, bestAngle: 0.62, jitter: 0.025, life: 3.5, maxBlobs: 260,
  // A man is struck within `radius` m of the line from his feet to his head (ahead of a shooter's own nozzle after `clear` s of flight);
  // `stick` of the lump stays on him (thickened fuel clings), the rest falls at his feet.
  radius: 0.26, clear: 0.2, stick: 0.5,
  // A patch on the floor: burns its fuel at `burn` kg/s (`wet` times faster spread thin on water or mud), lumps within `merge` m join it,
  // its flames reach `reach` m round it (and more as it holds more fuel, to `reachMost`). At most `most`, the oldest put out first.
  patch: { burn: 0.035, wet: 1.6, merge: 0.6, reach: 0.35, reachMost: 0.8, most: 80 },
  man: {
    // The fuel on him burns off at `burn` kg/s: thickened fuel clings and burns slowly, a film soaked into his clothes and kit
    // (napalm-type gels burn for minutes), so what sticks keeps burning until it has killed him; `cover` kg of it wraps him (full
    // heat). His clothes, once caught, burn `clothes` s at `clothesHeat`. Plate over most of him (a cutProof kit) keeps `plate` of
    // the heat off.
    burn: 0.001, cover: 0.3, clothes: 4, clothesHeat: 0.5, plate: 0.6,
    // A film of it, however thin, burns as hot as a soaking (`stuckHeat` at least, from `stuckFrom` kg): the gel burns where it
    // clings, it does not thin out to a glow.
    stuckHeat: 0.8, stuckFrom: 0.01,
    // The harm at full heat: a share of the part's injury capacity a second (physics.js addDamage; 2.5 of the trunk's kills).
    trunk: 0.14, limbs: 0.08, head: 0.06,
    // Alight past `catchFrom` (heat), he reacts once: drops and rolls (`rollShare` from the least skilled to the best), down `rollSeconds`
    // s, pushed over each `rollEvery` s by `rollPush` N·s; or runs. Rolling and water smother burning clothes (`roll`, `wet` times
    // as fast), not the thickened fuel: it sticks, floats and burns on (`fuelRoll`, `fuelWet`).
    catchFrom: 0.25, rollShare: [0.2, 0.75], rollSeconds: 3, rollEvery: 0.45, rollPush: 9, roll: 3, wet: 4, fuelRoll: 1, fuelWet: 1,
    // A cry every `cryEvery` s while he burns.
    cryEvery: 1.6,
    // The heat flux of the fire on him at full heat (kW/m²): a man wrapped in burning hydrocarbon (~800-1200 °C) takes
    // ~50-150 kW/m² as a pool fire's engulfed object does (https://iomosaic.com/resources/publications/presentation-detail/docs/default-source/papers/consistency-and-limitations-of-api521-equation-a1-for-pool-fires);
    // `radiant` of it as radiation, the rest by the hot gases' touch (convection), as the flash-fire and TPP tests mix it (50/50 at
    // 84 kW/m²). Read by a fireproof suit (fireproofThrough), not by the burns: they are the heat's share as before.
    flux: 120, radiant: 0.5,
  },
  // A fireproof suit (an outfit's `fireproof`: { tpp, reflect, leak, breach }): rated by its thermal protective performance `tpp`
  // (cal/cm²: the incident energy, at 84 kW/m² half radiant and half convective, its layers let through before the skin under it
  // takes a second-degree burn: TPP = 2 x seconds at 2 cal/cm²/s; ASTM D4108 / ISO 17492, NFPA 1971 >= 35 for a proximity
  // ensemble: https://www.ppe101.com/wp-content/uploads/2020/03/TPP-explanation.doc.pdf). Its aluminized face reflects `reflect` of
  // the radiant heat (>90%: https://www.firerescue1.com/fire-products/personal-protective-equipment-ppe/articles/what-you-need-to-know-about-proximity-suits-8hocPfz9S5NdMdGS),
  // none of the convective. What it does not reflect its layers soak up: they hold `tpp` of the test's absorbed energy
  // (`tppRadiant` of it radiant) before the skin burns; till then only `leak` of the heat reaches him. Spent, its layers
  // char and the foil delaminates (aramid breaks down ~425-550 °C), and the heat comes through at a share rising to all of it
  // over another `breach` of that budget. The foil does not let the gel soak in: on the intact face it burns off as an open
  // film does (FLAME.machine.burn); charred, it soaks into the cloth as into any clothes. Nor does the shell catch from a
  // burning patch: the flames lick it only while he stands in them. The budget is never given back (the char, the stored heat).
  suit: { tppRadiant: 0.5, calPerCm2: 41.84 },
  // A machine: of the fire's heat (`fuelHeat` J a kg of fuel burned), `absorbed` goes into it (the rest goes up with the flame); its
  // body holds `specificHeat` J/kg·K (aluminium, steel, plastic) and sheds `cooling` W/K to the air. Past `limit` K over the air its
  // motors' and battery's thermal cut-outs stop it. Standing in a burning patch heats it at `patch` of full.
  // `burn`: on a hard shell the gel cannot soak in, so it burns off as fast as an open film (kg/s).
  machine: { burn: 0.025, fuelHeat: 43e6, absorbed: 0.05, specificHeat: 900, cooling: 15, limit: 60, patch: 0.3 },
  // Fear: himself on fire, `self`; a man burning within `near` m, up to `nearby`; the stream (another side's) within `stream` m,
  // `passing`. It fades with a half-life of `halfLife` s.
  fright: { self: 1, nearby: 0.4, near: 8, passing: 0.5, stream: 2, halfLife: 3 },
  // A torch's fire (a weapon with `torch`, weapons.js), and what it does to what it touches:
  // - Its flames: a fire of `power` kW on the head (fatwood, ~20 MJ/kg, burning the head's ~0.55 kg in some 35 minutes, as a
  //   hand torch of the kind lasts half an hour to an hour), standing over the head as high as Heskestad's flame height for a fire
  //   that size and the head's width (L = 0.235 Q^0.4 - 1.02 D: ~0.37 m), and `lick` m out round the burning head (the flame's
  //   sheath on the splints).
  // - What they do: on what they touch, `flux` kW/m² (the incident flux of the flame in the flame-contact test for protective
  //   clothing, ISO 9151 / EN 367: 80 kW/m², a flame lapping cloth), which heats it as a thin sheet does: its heat capacity a
  //   square metre (`areal`, kJ/m²·K) rises by flux over that a second, less what it sheds to the air (`loss` kW/m²·K, its own
  //   convection and radiation both sides at a few hundred degrees); it catches at its ignition (`ignites`, °C, from the air's
  //   temperature: physics/heat.js climate). Cloth (`cloth`): a winter garment's outer layer of cotton, hemp or ramie, ~0.2 kg/m²
  //   at ~1.3 kJ/kg·K, ignites at ~260 °C with a flame at it (the figure the fire-safety tables give cotton): about a second of
  //   flame on it in a freezing night, as the US apparel test's one second of a small flame (16 CFR 1610) catches light cotton;
  //   between touches it cools with a time of areal/loss, ~6.5 s. A hard shell (`shell`: where the piece over that part is armour,
  //   coverage.js ARMOUR_COVER.armour, its quilted coat aside, or a head guarded past `hard` against a cut: a helmet and mask)
  //   takes ~1.5 mm of iron's (11.8 kg/m² at 0.45 kJ/kg·K) before its lacquer and the silk lacing on it catch at ~300 °C: some
  //   20 s of flame held on it, so a lacquered harness does not catch in a moment, from another's torch or its bearer's own.
  // - The flames touch where his parts (physics.js capsules) come within `lick` of the head, or into the flames standing over it
  //   (as wide as round the head at their foot, narrowing to their tip).
  torch: { power: 5, lick: 0.05, flux: 80, loss: 0.04, cloth: { areal: 0.26, ignites: 260 }, shell: { areal: 5.3, ignites: 300 }, hard: 0.5 },
  // The full tanks on his back (kg: the M2-2's ~32 kg less its wand); `keptKg` of his own kit kept on under them (helmet, plate
  // carrier and plates; a rifleman's magazines and the rest of his fighting load left behind). His sidearm (a style): a pistol.
  // `keptKg` 6.6 (was 12): the armour cut with all armour to 0.55 of its weight.
  tanksKg: 30, keptKg: 6.6, sidearm: 'handgun',
};

const BURNED_LIMBS = ['lUpperArm', 'rUpperArm', 'lThigh', 'rThigh', 'lShank', 'rShank'];

/** The fire's state on the world, made when first wanted. */
function flameStateOf(world) {
  return (world.flame ??= { blobs: [], free: [], patches: [], valves: new Map() });
}

/**
 * A man to carry the flamethrower: his kit's weight cut to what he keeps on under the tanks (FLAME.keptKg) and the full tanks
 * added, carried on his back (`packKg`: body.js, a load that costs him wind), a pistol for his sidearm.
 */
export function withTanks(inputs) {
  const own = buildBody({ ...inputs, outfit: { ...inputs.outfit, extraMass: 0 } }).bodyMassKg;
  const base = inputs.outfit?.extraMass ?? (OUTFITS[inputs.outfit?.kind] ? outfitOf(inputs).spec.extraMass : 0) ?? 0;
  const kept = Math.min(base, FLAME.keptKg / own);
  return { ...inputs, sidearm: inputs.sidearm ?? FLAME.sidearm, outfit: { ...inputs.outfit, extraMass: kept + FLAME.tanksKg / own, packKg: FLAME.tanksKg, carriedShare: 0 } };
}

/**
 * The elevation (rad) to put a jet leaving at `speed` with linear `drag` onto a mark `distance` m off and `rise` m above: the lower of the
 * two arcs, by bisection on the closed-form flight; the best angle when it is out of reach.
 */
export function aimJet(distance, rise, speed = FLAME.speed, drag = FLAME.drag, gravity = WORLD.gravity) {
  const heightAt = (angle) => {
    const across = speed * Math.cos(angle);
    const share = (distance * drag) / across;
    if (share >= 1) return -Infinity;
    const t = -Math.log(1 - share) / drag;
    return ((speed * Math.sin(angle) + gravity / drag) * distance) / across - (gravity * t) / drag;
  };
  const most = FLAME.bestAngle;
  if (heightAt(most) < rise) return most;
  let low = -0.6;
  let high = most;
  for (let pass = 0; pass < 22; pass += 1) {
    const middle = (low + high) / 2;
    if (heightAt(middle) < rise) low = middle;
    else high = middle;
  }
  return (low + high) / 2;
}

/** The trigger held one more round: the valve open another 1/rate s (from fire(), physics/ranged.js), the jet's push back in his hands. */
export function flamePulse(world, fighter, weapon) {
  const flame = flameStateOf(world);
  const rate = weapon.spec.shot.automatic?.rate ?? 10;
  let valve = flame.valves.get(fighter.id);
  if (!valve) flame.valves.set(fighter.id, (valve = { until: -Infinity, open: false, burst: 0, carry: 0, at: [0, 0, 0] }));
  if (!(valve.until > world.time)) valve.burst += 1;
  valve.until = world.time + 1 / rate + 0.02;
  const hand = P[`${weapon.main}Hand`];
  world.pendingImpulses.push({ fighter, shares: [[hand, 1], [P[`${weapon.main}Elbow`], 0.5], [P[`${weapon.main}Shoulder`], 0.9]], direction: vec.scale(weapon.dir, -1), impulse: (FLAME.flow * FLAME.speed) / rate });
}

/** The fire, each step: the jets, the lumps in flight, the patches, the torches' touch, what burns (men, machines, horses), and the fear of it. */
export function stepFlame(world, dt) {
  const flame = world.flame;
  for (const [id, valve] of flame.valves) {
    const fighter = world.fighters[id];
    valve.open = valve.until > world.time && Boolean(fighter?.weapon?.held && fighter.weapon.spec.shot?.flame) && fighter.state === 'up';
    if (valve.open) emitJet(world, flame, fighter, valve, dt);
  }
  if (flame.blobs.length) flyFuel(world, flame, dt);
  if (flame.patches.length) burnFirePatches(world, flame, dt);
  if (flame.torches) {
    carryTorchLight(world);
    searClothes(world, dt);
  }
  for (const fighter of world.fighters) {
    if (fighter.burning?.machine || fighter.heatC > 0) burnOnMachine(world, fighter, dt);
    else if (fighter.burning) burnOnMan(world, fighter, dt);
  }
  for (const horse of world.horses ?? []) if (horse.burning || horse.heatC > 0) burnOnHorse(world, horse, dt);
  frightenOfFire(world, flame, dt);
}

/** Lumps out of the nozzle this step, aimed up for the range to his mark. */
function emitJet(world, flame, fighter, valve, dt) {
  const weapon = fighter.weapon;
  const random = world.random;
  const muzzle = vec.add(point(fighter.x, P[`${weapon.main}Hand`]), vec.scale(weapon.dir, weapon.spec.muzzle[0]));
  valve.at = muzzle;
  // His mark: the blow's aim while he holds the trigger; else the man he has his weapon on (his trunk); else straight on.
  const on = fighter.aimAt === undefined ? null : world.fighters[fighter.aimAt];
  const mark = fighter.punch?.aim ? toWorld(fighter, fighter.punch.aim) : on ? vec.lerp(point(on.x, P.pelvis), point(on.x, P.neck), 0.5) : vec.add(muzzle, vec.scale(weapon.dir, 10));
  const flat = [mark[0] - muzzle[0], mark[2] - muzzle[2]];
  const distance = Math.max(0.5, Math.hypot(flat[0], flat[1]));
  const angle = aimJet(distance, mark[1] - muzzle[1]);
  valve.carry += FLAME.blobs * dt;
  while (valve.carry >= 1) {
    valve.carry -= 1;
    if (flame.blobs.length >= FLAME.maxBlobs) continue;
    const yaw = Math.atan2(flat[1], flat[0]) + (random() - 0.5) * 2 * FLAME.jitter;
    const pitch = angle + (random() - 0.5) * 2 * FLAME.jitter;
    const speed = FLAME.speed * (0.96 + random() * 0.08);
    const blob = flame.free.pop() ?? { x: [0, 0, 0], v: [0, 0, 0], fuel: 0, age: 0, owner: 0, corner: '' };
    blob.v[0] = Math.cos(pitch) * Math.cos(yaw) * speed;
    blob.v[1] = Math.sin(pitch) * speed;
    blob.v[2] = Math.cos(pitch) * Math.sin(yaw) * speed;
    // Spread along the step, so the jet is a rope and not beads.
    const lead = random() * dt;
    for (let axis = 0; axis < 3; axis += 1) blob.x[axis] = muzzle[axis] + blob.v[axis] * lead;
    blob.fuel = FLAME.flow / FLAME.blobs;
    blob.age = lead;
    blob.owner = fighter.id;
    blob.corner = fighter.corner;
    flame.blobs.push(blob);
  }
}

/** The floor's height under a point (the stage's terrain, or the flat floor). */
function floorUnderFlame(world, x, y, z) {
  const terrain = world.arena.terrain;
  return terrain ? floorAt(terrain, x, z, y + 0.5) ?? -Infinity : 0;
}

/** The part of a man a point is on (head, trunk, a thigh), or null: within FLAME.radius of the line from his feet to his head. */
export function struckPart(fighter, at) {
  const x = fighter.x;
  const dx = at[0] - x[P.pelvis * 3];
  const dz = at[2] - x[P.pelvis * 3 + 2];
  if (dx * dx + dz * dz > 1.7) return null;
  const feet = vec.scale(vec.add(point(x, P.lFoot), point(x, P.rFoot)), 0.5);
  const axis = vec.sub(point(x, P.head), feet);
  const along = Math.max(0, Math.min(1, vec.dot(vec.sub(at, feet), axis) / Math.max(1e-6, vec.dot(axis, axis))));
  const off = vec.sub(at, vec.add(feet, vec.scale(axis, along)));
  if (vec.dot(off, off) > FLAME.radius * FLAME.radius) return null;
  if (along > 0.86) return 'head';
  if (along > 0.48) return 'trunk';
  const left = vec.length(vec.sub(at, point(x, P.lKnee))) < vec.length(vec.sub(at, point(x, P.rKnee)));
  return left ? 'lThigh' : 'rThigh';
}

/** The horse (or robot dog) standing that a point is in (within one of its capsules), or null. */
export function struckHorse(world, at) {
  for (const horse of world.horses ?? []) {
    if (horse.state === 'down') continue;
    const dx = at[0] - horse.at[0];
    const dz = at[2] - horse.at[1];
    if (dx * dx + dz * dz > 9 * horse.withers * horse.withers) continue;
    for (const capsule of horse.capsules) {
      const along = vec.sub(capsule.b, capsule.a);
      const share = Math.max(0, Math.min(1, vec.dot(vec.sub(at, capsule.a), along) / Math.max(1e-9, vec.dot(along, along))));
      const off = vec.sub(at, vec.add(capsule.a, vec.scale(along, share)));
      if (vec.dot(off, off) < capsule.radius * capsule.radius) return horse;
    }
  }
  return null;
}

function flyFuel(world, flame, dt) {
  const blobs = flame.blobs;
  const slow = Math.exp(-FLAME.drag * dt);
  for (let index = blobs.length - 1; index >= 0; index -= 1) {
    const blob = blobs[index];
    blob.v[1] -= WORLD.gravity * dt;
    for (let axis = 0; axis < 3; axis += 1) {
      blob.v[axis] *= slow;
      blob.x[axis] += blob.v[axis] * dt;
    }
    blob.age += dt;
    let done = blob.age > FLAME.life;
    if (!done) {
      for (const fighter of world.fighters) {
        if (fighter.dormant || fighter.hidden || (fighter.id === blob.owner && blob.age < FLAME.clear)) continue;
        const part = struckPart(fighter, blob.x);
        if (!part) continue;
        // A robot dog's load (its sensor head, its turret) is the robot's own: the fuel on it is on the dog.
        if (fighter.mount?.spec?.machine && fighter.mount.state !== 'down') igniteHorse(world, fighter.mount, blob.fuel * FLAME.stick, blob.owner);
        else igniteMan(world, fighter, blob.fuel * FLAME.stick, part, blob.owner);
        addFirePatch(world, flame, [blob.x[0], floorUnderFlame(world, blob.x[0], fighter.x[P.pelvis * 3 + 1], blob.x[2]), blob.x[2]], blob.fuel * (1 - FLAME.stick));
        done = true;
        break;
      }
    }
    if (!done && world.horses?.length) {
      const horse = struckHorse(world, blob.x);
      if (horse && !(horse.rider === blob.owner && blob.age < FLAME.clear)) {
        igniteHorse(world, horse, blob.fuel * FLAME.stick, blob.owner);
        addFirePatch(world, flame, [blob.x[0], floorUnderFlame(world, blob.x[0], blob.x[1], blob.x[2]), blob.x[2]], blob.fuel * (1 - FLAME.stick));
        done = true;
      }
    }
    if (!done) {
      const floor = floorUnderFlame(world, blob.x[0], blob.x[1], blob.x[2]);
      if (blob.x[1] <= floor) {
        addFirePatch(world, flame, [blob.x[0], floor, blob.x[2]], blob.fuel);
        done = true;
      }
    }
    if (done) {
      blobs[index] = blobs[blobs.length - 1];
      blobs.pop();
      flame.free.push(blob);
    }
  }
}

function addFirePatch(world, flame, at, fuel) {
  if (!Number.isFinite(at[1])) return;
  const spec = FLAME.patch;
  for (const patch of flame.patches) {
    const dx = patch.x[0] - at[0];
    const dz = patch.x[2] - at[2];
    if (dx * dx + dz * dz < spec.merge * spec.merge && Math.abs(patch.x[1] - at[1]) < 0.3) {
      patch.fuel += fuel;
      return;
    }
  }
  if (flame.patches.length >= spec.most) flame.patches.shift();
  const ground = surfaceAt(world, at[0], at[1], at[2]);
  flame.patches.push({ x: at, fuel, age: 0, wet: ground === 'water' || ground === 'mud', seed: world.random() });
}

/** How far a patch's flames reach (m): more as it holds more fuel. */
export const patchReach = (patch) => Math.min(FLAME.patch.reachMost, FLAME.patch.reach + patch.fuel);

function burnFirePatches(world, flame, dt) {
  const spec = FLAME.patch;
  for (const patch of flame.patches) {
    patch.fuel -= spec.burn * (patch.wet ? spec.wet : 1) * dt;
    patch.age += dt;
    const reach = patchReach(patch);
    for (const fighter of world.fighters) {
      if (fighter.dormant || fighter.mount || fighter.burning?.clothes > 0) continue;
      for (const foot of [P.lFoot, P.rFoot]) {
        const dx = fighter.x[foot * 3] - patch.x[0];
        const dz = fighter.x[foot * 3 + 2] - patch.x[2];
        if (dx * dx + dz * dz < reach * reach && fighter.x[foot * 3 + 1] - patch.x[1] < 0.4) {
          igniteMan(world, fighter, 0, foot === P.lFoot ? 'lThigh' : 'rThigh');
          break;
        }
      }
    }
  }
  flame.patches = flame.patches.filter((patch) => patch.fuel > 0);
}

// ---- Torches -------------------------------------------------------------------------------------------------------------

/** A torch's flame height over its head (m): Heskestad's, from its fire's power and the head's width (FLAME.torch). */
export const torchFlameHeight = (spec) => 0.235 * FLAME.torch.power ** 0.4 - 1.02 * spec.radius * 2;

/** The torch in each of his hands, lit (a held weapon with `torch` whose head burns), or null: his weapon's, then his off hand's. */
export function litTorch(fighter, second = false) {
  const weapon = second ? fighter.offWeapon : fighter.weapon;
  return weapon?.held && weapon.lit && weapon.spec.torch ? weapon : null;
}

/**
 * A torch's fire now, into `out` (its parts' places, m): `base` and `tip`, the burning head along the stave; `top`, the flames'
 * height over the head's middle.
 */
export function torchFire(fighter, torch, out) {
  const spec = torch.spec;
  const hand = P[`${torch.main}Hand`] * 3;
  const x = fighter.x;
  const from = spec.length - spec.torch.head;
  for (let axis = 0; axis < 3; axis += 1) {
    out.base[axis] = x[hand + axis] + torch.dir[axis] * from;
    out.tip[axis] = x[hand + axis] + torch.dir[axis] * spec.length;
    out.top[axis] = (out.base[axis] + out.tip[axis]) / 2;
  }
  out.top[1] += torchFlameHeight(spec);
  return out;
}

/** Whether the world holds a torch alight: the fire's state made for it (stepFlame steps the torches' touch). From createWorld, joinWorld. */
export function kindleTorches(world) {
  if (!world.fighters.some((fighter) => litTorch(fighter) || litTorch(fighter, true))) return;
  flameStateOf(world).torches = true;
}

// Scratch (nothing allocated a step): a torch's fire.
const TORCH_FIRE = { base: [0, 0, 0], tip: [0, 0, 0], top: [0, 0, 0] };

/**
 * Each step: a man with a torch alight in his hand carries its light (`fighter.carriesLight`, a torch's, at that hand: read by the watch,
 * levelmode/awareness.js lightAt, so a man near him is made out the farther); one whose torch is gone or out, no longer.
 */
function carryTorchLight(world) {
  for (const fighter of world.fighters) {
    const torch = litTorch(fighter) ?? litTorch(fighter, true);
    const carried = fighter.carriesLight;
    if (!torch) {
      if (carried?.kind === 'torch') fighter.carriesLight = undefined;
      continue;
    }
    const hand = `${torch.main}Hand`;
    if (carried?.kind !== 'torch' || carried.hand !== hand) fighter.carriesLight = { kind: 'torch', hand };
  }
}

/**
 * The torches' touch, each step (FLAME.torch): each part of each man that a lit torch's flames touch heats as a thin sheet in the
 * flame (its cloth or its shell, by what covers it there: torchCover), every part cooling to the air between touches; a part come
 * to its ignition sets his clothes alight there, as a patch underfoot does (igniteMan), by the torch's bearer.
 */
function searClothes(world, dt) {
  const spec = FLAME.torch;
  const air = world.climate?.air ?? WORLD.heat.reference.air;
  // What was heated cools (its own time: areal / loss), and is forgotten once within a hundredth of a degree of the air.
  for (const man of world.fighters) {
    const seared = man.seared;
    if (!seared) continue;
    let any = false;
    for (const key in seared) {
      const part = seared[key];
      part.rise -= ((spec.loss * part.rise) / part.areal) * dt;
      if (part.rise < 0.01) delete seared[key];
      else any = true;
    }
    if (!any) man.seared = undefined;
  }
  for (const bearer of world.fighters) {
    if (bearer.dormant || bearer.hidden) continue;
    for (const second of [false, true]) {
      const torch = litTorch(bearer, second);
      if (!torch) continue;
      const fire = torchFire(bearer, torch, TORCH_FIRE);
      const head = torch.spec.radius + spec.lick;
      for (const man of world.fighters) {
        if (man.dormant || man.hidden || man.body.gear.machine || man.burning?.clothes > 0) continue;
        // (Nothing of a man stands 1.5 m from his hips: the rest are passed over at once.)
        const dx = man.x[P.pelvis * 3] - fire.tip[0];
        const dz = man.x[P.pelvis * 3 + 2] - fire.tip[2];
        if (dx * dx + dz * dz > 2.25) continue;
        for (const capsule of capsules(man)) {
          const [a, b] = capsuleEnds(man, capsule);
          const onHead = closestBetween(fire.base, fire.tip, a, b);
          const inFlame = closestBetween(fire.tip, fire.top, a, b);
          // (The flames over the head as wide as round it at their foot, narrowing to their tip.)
          const touched = vec.length(vec.sub(onHead.onFirst, onHead.onSecond)) - capsule.radius < head || vec.length(vec.sub(inFlame.onFirst, inFlame.onSecond)) - capsule.radius < head * (1 - inFlame.s);
          if (!touched) continue;
          const cover = torchCover(man, capsule.key);
          const seared = (man.seared ??= {});
          const part = (seared[capsule.key] ??= { rise: 0, areal: cover.areal });
          part.areal = cover.areal;
          part.rise += ((spec.flux - spec.loss * part.rise) / cover.areal) * dt;
          if (part.rise >= cover.ignites - air) {
            igniteMan(world, man, 0, capsule.key, bearer.id);
            man.seared = undefined;
            world.events.push({ time: world.time, kind: 'alight', fighter: man.id, attacker: bearer.id, effects: ['his clothes catch from the torch'] });
            break;
          }
        }
      }
    }
  }
}

/** What covers a part of him, as a torch's flames meet it (FLAME.torch): cloth, or a hard shell (his armour there; a helmet and mask). */
function torchCover(man, key) {
  const guard = protectionAt(man.body.gear, key);
  const stuff = guard.stuff;
  const hard = stuff === undefined ? (guard.cut ?? 0) >= FLAME.torch.hard : stuff !== 'pad' && ARMOUR_COVER.armour.includes(stuff);
  return hard ? FLAME.torch.shell : FLAME.torch.cloth;
}

/**
 * Fuel on a man (kg; 0: only his clothes caught, or a machine stood in the fire), on a part of him, by `by` (who threw it). A
 * machine has no clothes to catch: the fuel burns on its shell (burnOnMachine).
 */
function igniteMan(world, fighter, fuel, part, by) {
  const machine = Boolean(fighter.body.gear.machine);
  const burning = (fighter.burning ??= { fuel: 0, clothes: 0, heat: 0, through: 1, part, reacted: false, rolling: false, running: false, rollClock: 0, cryClock: 0, side: 1, since: world.time, machine });
  burning.fuel += fuel;
  // (A machine in a burning patch, or a man in an unburnt fireproof suit: the flames on him this moment, `clothes` his time
  // left in them; nothing of his catches.)
  burning.clothes = machine || suitIntact(fighter) ? 0.1 : FLAME.man.clothes;
  if (by !== undefined) burning.by = by;
  if (part === 'trunk' || part === 'head') burning.part = part;
}

/** Fuel on a horse or a robot dog (kg). */
function igniteHorse(world, horse, fuel, by) {
  const burning = (horse.burning ??= { fuel: 0, heat: 0, since: world.time });
  burning.fuel += fuel;
  if (by !== undefined) horse.lastHitBy = by;
}

/** The share of the heat that reaches him: plate over most of him keeps much of it off. */
const fireExposure = (fighter) => 1 - (fighter.body.gear.cutProof ? FLAME.man.plate : 0);

/** A fireproof suit's budget (kJ/m² its layers soak up before the skin under them burns), from its rating (FLAME.suit). */
export const suitBudget = (suit) => suit.tpp * FLAME.suit.calPerCm2 * (1 - suit.reflect * FLAME.suit.tppRadiant);

/** The share of the fire's heat a fireproof suit lets through, its budget `spent` (a share of it): `leak`, then rising to all. */
export const suitThrough = (suit, spent) => suit.leak + (1 - suit.leak) * Math.min(1, Math.max(0, (spent - 1) / suit.breach));

/** Whether he wears a fireproof suit not yet burnt through (FLAME.suit). */
const suitIntact = (fighter) => Boolean(fighter.body.gear.fireproof) && (fighter.suitSpent ?? 0) < 1;

/**
 * The share of the fire's heat (`heat`, 0..1 of FLAME.man.flux) that reaches his skin this moment: all of it unsuited; through a
 * fireproof suit, what its spent budget lets through, the suit taking what it does not reflect into its budget for `dt` s.
 */
function fireproofThrough(fighter, heat, dt) {
  const suit = fighter.body.gear.fireproof;
  if (!suit) return 1;
  const absorbed = heat * FLAME.man.flux * (1 - suit.reflect * FLAME.man.radiant) * dt;
  fighter.suitSpent = (fighter.suitSpent ?? 0) + absorbed / suitBudget(suit);
  return suitThrough(suit, fighter.suitSpent);
}

/** Whether he stands or lies in water; or, down, lies on snow (`down`): pressed into burning cloth, it melts and soaks it as water does. */
function inWaterNow(world, fighter, down = false) {
  if (fighter.wading) return true;
  const ground = surfaceAt(world, fighter.x[P.pelvis * 3], fighter.x[P.pelvis * 3 + 1] - 0.9, fighter.x[P.pelvis * 3 + 2]);
  return ground === 'water' || (down && ground === 'snow');
}

function burnOnMan(world, fighter, dt) {
  const spec = FLAME.man;
  const burning = fighter.burning;
  const down = fighter.state === 'down' || fighter.state === 'out';
  const wet = inWaterNow(world, fighter, down);
  const smother = (down ? spec.roll : 1) * (wet ? spec.wet : 1);
  // (On a fireproof suit's unburnt foil the gel cannot soak in: it burns off as an open film.)
  const burnOff = suitIntact(fighter) ? FLAME.machine.burn : spec.burn;
  burning.fuel = Math.max(0, burning.fuel - burnOff * (down ? spec.fuelRoll : 1) * (wet ? spec.fuelWet : 1) * dt);
  burning.clothes = Math.max(0, burning.clothes - smother * dt);
  burning.heat = Math.min(1, Math.max(burning.fuel / spec.cover, burning.fuel >= spec.stuckFrom ? spec.stuckHeat : 0, burning.clothes > 0 ? spec.clothesHeat : 0)) * fireExposure(fighter);
  if (burning.heat <= 0.01) {
    fighter.burning = undefined;
    return;
  }
  // `heat`: the fire on him (as it is seen and heard); `through`, its share that reaches his skin (a fireproof suit's); `felt`, that.
  burning.through = fireproofThrough(fighter, burning.heat, dt);
  const felt = burning.heat * burning.through;
  if (fighter.state === 'out') return;
  // The burns: the trunk, the limbs, the head, as much as the heat.
  for (const [key, rate] of [['trunk', spec.trunk], ['head', spec.head], ...BURNED_LIMBS.map((limb) => [limb, spec.limbs])]) {
    const capacity = (WORLD.damageCapacity[key.replace(/^[lr](?=[A-Z])/, '')] ?? 20) * BODY.toughness;
    addDamage(fighter, key, felt * rate * dt * capacity, false);
  }
  burning.cryClock -= dt;
  if (burning.cryClock <= 0 && felt > 0.05) {
    burning.cryClock = spec.cryEvery;
    soundVoice(world, fighter, 'struck', felt, { striker: 'burn' });
  }
  if (!burning.reacted && felt >= spec.catchFrom && fighter.state === 'up' && !fighter.player) catchAlight(world, fighter, burning);
  if (burning.rolling && fighter.state === 'down') rollOver(world, fighter, burning, dt);
}

/** The heat a fire puts into a machine this moment (W): its share of the fire's, as much as it burns (`heat` 0..1). */
const machineHeating = (heat) => heat * FLAME.machine.burn * FLAME.machine.fuelHeat * FLAME.machine.absorbed;

/** A machine's heat (K over the air) after `dt` s taking `watts` in, its heat capacity `capacity` J/K, cooling as it does. */
function warmed(heatC, watts, capacity, dt) {
  return Math.max(0, (heatC ?? 0) + ((watts - FLAME.machine.cooling * (heatC ?? 0)) * dt) / capacity);
}

/** Fuel burning on a robot (or one stood in the fire): it burns off; the robot warms; past its limit, it cuts out. */
function burnOnMachine(world, fighter, dt) {
  const spec = FLAME.machine;
  const burning = fighter.burning;
  let heat = 0;
  if (burning) {
    burning.fuel = Math.max(0, burning.fuel - FLAME.machine.burn * (inWaterNow(world, fighter) ? FLAME.man.wet : 1) * dt);
    burning.clothes = Math.max(0, burning.clothes - dt);
    heat = Math.min(1, Math.max(burning.fuel / FLAME.man.cover, burning.clothes > 0 ? spec.patch : 0));
    burning.heat = heat;
    if (heat <= 0.01) fighter.burning = undefined;
  }
  fighter.heatC = warmed(fighter.heatC, machineHeating(heat), fighter.body.massKg * spec.specificHeat, dt);
  if (fighter.heatC < 0.05 && !fighter.burning) fighter.heatC = 0;
  if (fighter.heatC > spec.limit && (fighter.state === 'up' || fighter.state === 'rising' || fighter.state === 'down')) {
    knockOut(world, fighter, { attacker: burning?.by ?? -1, effects: [] }, 'overheats: its cut-outs stop it');
  }
}

/** Fuel burning on a horse (as a man's trunk, against its own limit) or a robot dog (it warms, and past its limit goes down). */
function burnOnHorse(world, horse, dt) {
  const burning = horse.burning;
  let heat = 0;
  if (burning) {
    burning.fuel = Math.max(0, burning.fuel - FLAME.man.burn * dt);
    heat = Math.min(1, burning.fuel / FLAME.man.cover);
    burning.heat = heat;
    if (heat <= 0.01) horse.burning = undefined;
  }
  if (horse.state !== 'up') return;
  if (horse.spec?.machine) {
    const riderKg = world.fighters[horse.rider]?.body.massKg ?? 0;
    horse.heatC = warmed(horse.heatC, machineHeating(heat), (horse.mass + riderKg) * FLAME.machine.specificHeat, dt);
    if (horse.heatC < 0.05 && !horse.burning) horse.heatC = 0;
    if (horse.heatC > FLAME.machine.limit) bringDown(world, horse, 'overheats: its cut-outs stop it');
    return;
  }
  const limit = { ...WORLD.mount.horse, ...horse.spec?.harm }.trunkFatal * BODY.toughness;
  horse.trauma += heat * FLAME.man.trunk * limit * dt;
  if (horse.trauma > limit) bringDown(world, horse, 'burned');
}

/** Alight: he drops and rolls (the drilled, the skilled the more often), or panics and runs, letting his weapon go. */
function catchAlight(world, fighter, burning) {
  const [least, most] = FLAME.man.rollShare;
  burning.reacted = true;
  if (world.random() < least + (most - least) * (fighter.body.skill ?? 0.5)) {
    dropAndRoll(world, fighter);
    return;
  }
  fighter.panicked = true;
  fighter.panics = (fighter.panics ?? 0) + 1;
  fighter.calmFor = 0;
  fighter.punch = null;
  fighter.clinch = null;
  burning.running = true;
  if (fighter.weapon?.held) dropWeapon(world, fighter, 'dropped');
  world.events.push({ time: world.time, kind: 'panic', fighter: fighter.id, effects: ['on fire: runs'] });
}

/**
 * Alight and on his feet (or his knees), he drops and rolls: down for FLAME.man.rollSeconds, pushed over side to side (rollOver)
 * while it burns. An AI man's choice when he catches (catchAlight); the man played's, by the Crawl button (control.js toggleCrawl).
 * False if he is not burning or not up.
 */
export function dropAndRoll(world, fighter) {
  const burning = fighter.burning;
  if (!burning || burning.rolling || fighter.state !== 'up') return false;
  burning.reacted = true;
  fall(world, fighter, 'on fire: drops and rolls');
  fighter.downTimer = FLAME.man.rollSeconds;
  burning.rolling = true;
  return true;
}

/** Rolling on the floor: pushed over one way and back, kept down while it still burns and his time to roll lasts. */
function rollOver(world, fighter, burning, dt) {
  const spec = FLAME.man;
  burning.rollClock -= dt;
  if (world.time - burning.since < spec.rollSeconds * 2 && burning.heat > 0.1) fighter.downTimer = Math.max(fighter.downTimer ?? 0, 0.3);
  if (burning.rollClock > 0) return;
  burning.rollClock = spec.rollEvery;
  burning.side = -burning.side;
  const across = vec.sub(point(fighter.x, P.rShoulder), point(fighter.x, P.lShoulder));
  const direction = vec.normalize([across[0] * burning.side, 0.25, across[2] * burning.side]);
  world.pendingImpulses.push({ fighter, shares: [[P.lShoulder, 1], [P.rShoulder, 1], [P.pelvis, 0.6], [P.lHip, 0.5], [P.rHip, 0.5]], direction, impulse: spec.rollPush });
}

/** The fear of fire on each man: on him, near him, going past him; fading as it goes. */
function frightenOfFire(world, flame, dt) {
  const spec = FLAME.fright;
  const fade = 0.5 ** (dt / spec.halfLife);
  const burning = world.fighters.filter((fighter) => fighter.burning?.heat > 0.1 && fighter.state !== 'out');
  for (const fighter of world.fighters) {
    if (fighter.state === 'out' || fighter.body.gear.machine) continue;
    const pelvis = point(fighter.x, P.pelvis);
    let felt = fighter.burning?.heat > 0.1 ? spec.self : 0;
    for (const other of burning) {
      if (other === fighter) continue;
      const apart = Math.hypot(other.x[P.pelvis * 3] - pelvis[0], other.x[P.pelvis * 3 + 2] - pelvis[2]);
      if (apart < spec.near) felt = Math.max(felt, spec.nearby * (1 - apart / spec.near));
    }
    if (felt < spec.passing) {
      for (let index = 0; index < flame.blobs.length; index += 4) {
        const blob = flame.blobs[index];
        if (blob.corner === fighter.corner) continue;
        const dx = blob.x[0] - pelvis[0];
        const dy = blob.x[1] - pelvis[1];
        const dz = blob.x[2] - pelvis[2];
        if (dx * dx + dy * dy + dz * dz < spec.stream * spec.stream) {
          felt = spec.passing;
          break;
        }
      }
    }
    if (felt > 0 || fighter.flameFright) fighter.flameFright = Math.max((fighter.flameFright ?? 0) * fade, felt);
  }
}
