// The townspeople cut down in Pyongyang the night before (places/pyongyang-slaughter.js PY_SLAUGHTER: who lies where),
// posed as the fallen are: each one a plain man, woman or child of the town (story/scenes/sets.js setCivilian, in the
// white and indigo of Joseon's common people), laid down on a world of their own as a story set lays its dead (story/
// scenes/stage.js layDead: thrown down as a man falls, his own way, then left to his own weight a moment), then carried
// to where he lies in the town and set on its floor. A limb cut off (`cut`, `limbs`) is the same body's limb laid
// apart (physics.js SEVER_PARTS: which bones go with it), its cut ends' places and sizes given for the wound's face.
//
// Drawing only: nothing here is in any fight's world, and nothing there meets them (slaughterview.js draws them,
// baked still, as the fallen after a battle are: fallenview.js).

import { advance, createWorld, seededRandom, SEVER_PARTS } from './physics.js';
import { P, PARTICLES } from './body.js';
import { BONE } from './rig.js';
import { layDead, STORY_SCENE } from './story/scenes/stage.js';
import { setCivilian, STORY_SET, storyChildHeight } from './story/scenes/sets.js';
import { PY_SLAUGHTER, pySlaughterDead } from './places/pyongyang-slaughter.js';

const DEAD_POINTS = PARTICLES.length;

/**
 * Who they are: age, height (cm), hair; the town's grown people at the heights Joseon's own remains give (men about 161
 * cm, women about 149: approximate, from the published skeletal series), children by age (STORY_SET.childHeight).
 * `clothes`: Joseon's common people went in undyed hemp and cotton (the "white-clad people"), some in faded indigo or
 * brown; a woman's skirt indigo or undyed. All of it smoke- and mud-soiled by the night. `settle`: s of the ragdoll
 * after he is laid down (the story's own, STORY_SCENE.sprawl.settle, past which he is left lying unsimulated), and a
 * step or two more.
 */
export const PY_DEAD_WHO = {
  man: { sex: 'male', age: 36, heightCm: 161, hair: 'topknot' },
  woman: { sex: 'female', age: 32, heightCm: 149, hair: 'bun' },
  old: { sex: 'male', age: 64, heightCm: 159, hair: 'topknot' },
  boy: { sex: 'male', age: 11, hair: 'topknot' },
  girl: { sex: 'female', age: 10, hair: 'bun' },
};
export const PY_DEAD = {
  clothes: {
    male: [{ top: '#aca697', bottom: '#9d978a' }, { top: '#8a857a', bottom: '#77736a' }, { top: '#46505e', bottom: '#a29c8c' }, { top: '#655744', bottom: '#4e463a' }],
    female: [{ top: '#b3ad9e', bottom: '#4f5a6a' }, { top: '#a8a291', bottom: '#9a9484' }, { top: '#7a6650', bottom: '#3e4656' }],
  },
  settle: STORY_SCENE.sprawl.settle + 0.1,
  // Apart on their own world (m): nobody lies across anyone.
  apart: 5,
};

/** One of the dead made: his inputs, seeded by his place in the list. */
export function slaughterInputs(who, index, seed = PY_SLAUGHTER.seed) {
  const random = seededRandom(seed * 1009 + index * 7919);
  const kind = PY_DEAD_WHO[who] ?? PY_DEAD_WHO.man;
  const heightCm = (kind.heightCm ?? storyChildHeight(kind.age)) + Math.round((random() - 0.5) * 8);
  const choices = PY_DEAD.clothes[kind.sex];
  const clothes = choices[Math.floor(random() * choices.length)];
  return setCivilian(random, { sex: kind.sex, age: kind.age + Math.round((random() - 0.5) * 10), heightCm, clothes, hair: kind.hair });
}

const deadPoint = (x, index) => [x[index * 3], x[index * 3 + 1], x[index * 3 + 2]];
const deadSide = (joint, side) => (joint === 'neck' ? '' : side);

/** The bones a cut at `joint` takes off (SEVER_PARTS), as rig bone indices. */
export function slaughterCutBones({ joint, side }) {
  const part = SEVER_PARTS[joint];
  return new Set(part.bones.map((bone) => BONE[joint === 'neck' ? bone : `${deadSide(joint, side)}${bone}`]));
}

/**
 * The cut through `joint` on a body lying as `x` (its points): where it is, the way out along the limb (the stump's face
 * looks that way; the piece's the other), and the limb's girth there (m).
 */
function deadCut(fighter, x, { joint, side }) {
  const part = SEVER_PARTS[joint];
  const name = (piece) => (joint === 'neck' ? piece : `${side}${piece}`);
  const at = deadPoint(x, P[name(part.base)]);
  const beyond = part.particles.length ? deadPoint(x, P[name(part.particles[0])]) : deadPoint(x, P[name(part.base)]);
  const way = beyond.map((value, axis) => value - at[axis]);
  const long = Math.hypot(...way) || 1;
  const radius = fighter.body.segments[name(part.capsules[0] ?? 'Forearm')]?.skinRadius ?? 0.04;
  return { at, out: way.map((value) => value / long), radius };
}

/**
 * The dead at `tier` (pySlaughterDead) and the lone limbs (PY_SLAUGHTER.limbs), posed. `floor` (x, z): the town's floor
 * (places/pyongyang-slaughter.js pySlaughterFloor). Returns [{ fighter, pieces }]: each piece the points to draw him
 * at (Float32Array, the town's frame), `bones` (rig index => kept, or null for all of him), `only` (a limb alone: his
 * head and what he wore on it left out), and `faces` ([{ at, normal, radius }]: a cut's raw face, the stump's and the
 * piece's).
 */
export function slaughterFigures(tier = 'high', floor = () => 0) {
  const dead = pySlaughterDead(tier);
  const lone = PY_SLAUGHTER.limbs;
  const people = [...dead.map((one) => ({ ...one })), ...lone.map((limb) => ({ at: limb.at, head: limb.head, who: limb.who, limb }))];
  const inputs = people.map((one, index) => slaughterInputs(one.who, index));
  const spot = (index) => [0, index * PY_DEAD.apart];
  const world = createWorld(inputs.map((each) => ({ inputs: each, corner: 'red' })), { seed: PY_SLAUGHTER.seed, arena: { halfX: 400, halfZ: 400 }, rules: { noStandards: true } });
  world.fighters.forEach((fighter, index) => {
    const [x, z] = spot(index);
    const one = people[index];
    const dx = x - fighter.x[P.pelvis * 3];
    const dz = z - fighter.x[P.pelvis * 3 + 2];
    for (let k = 0; k < DEAD_POINTS; k += 1) {
      fighter.x[k * 3] += dx;
      fighter.x[k * 3 + 2] += dz;
    }
    fighter.prev.set(fighter.x);
    layDead(world, fighter, { up: !!one.up, yaw: one.head, reason: 'cut down in the night' });
  });
  advance(world, PY_DEAD.settle);
  // Carried to the town: the hips' spot on its own world to where he lies, each point set on the floor under it.
  const carried = (x, from, to) => {
    const out = new Float32Array(DEAD_POINTS * 3);
    for (let k = 0; k < DEAD_POINTS; k += 1) {
      const px = x[k * 3] - from[0] + to[0];
      const pz = x[k * 3 + 2] - from[1] + to[1];
      out[k * 3] = px;
      out[k * 3 + 1] = x[k * 3 + 1] + floor(px, pz);
      out[k * 3 + 2] = pz;
    }
    return out;
  };
  return world.fighters.map((fighter, index) => {
    const one = people[index];
    if (one.limb) {
      // A limb alone: the body carried so the limb's middle lies at its place.
      const cut = { joint: one.limb.joint, side: one.limb.side };
      const bones = slaughterCutBones(cut);
      const part = SEVER_PARTS[cut.joint];
      const members = [part.base, ...part.particles].map((piece) => P[`${deadSide(cut.joint, cut.side)}${piece}`]);
      const middle = [0, 2].map((axis) => members.reduce((sum, at) => sum + fighter.x[at * 3 + axis], 0) / members.length);
      const points = carried(fighter.x, middle, one.at);
      const face = deadCut(fighter, points, cut);
      return { fighter, pieces: [{ points, bones: (bone) => bones.has(bone), only: true, faces: [{ at: face.at, normal: face.out.map((value) => -value), radius: face.radius }] }] };
    }
    const points = carried(fighter.x, spot(index), one.at);
    if (!one.cut) return { fighter, pieces: [{ points, bones: null, only: false, faces: [] }] };
    // A body with a limb off: the body less the limb, and the limb lying `away` from where it came off.
    const bones = slaughterCutBones(one.cut);
    const stump = deadCut(fighter, points, one.cut);
    // (Set on the floor where it now lies.)
    const limb = new Float32Array(points.length);
    for (let k = 0; k < DEAD_POINTS; k += 1) {
      const [x, z] = [points[k * 3] + one.cut.away[0], points[k * 3 + 2] + one.cut.away[1]];
      [limb[k * 3], limb[k * 3 + 1], limb[k * 3 + 2]] = [x, points[k * 3 + 1] - floor(points[k * 3], points[k * 3 + 2]) + floor(x, z), z];
    }
    const piece = deadCut(fighter, limb, one.cut);
    return {
      fighter,
      pieces: [
        { points, bones: (bone) => !bones.has(bone), only: false, faces: [{ at: stump.at, normal: stump.out, radius: stump.radius * 1.05 }] },
        { points: limb, bones: (bone) => bones.has(bone), only: true, faces: [{ at: piece.at, normal: piece.out.map((value) => -value), radius: piece.radius }] },
      ],
    };
  });
}
