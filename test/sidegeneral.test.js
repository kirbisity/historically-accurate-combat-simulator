import { test } from 'node:test';
import assert from 'node:assert/strict';
import { kitLevel, KIT_LEVEL_SLACK } from '../src/armycost.js';
import { createWorld, seededRandom } from '../src/physics.js';
import { battleOf } from '../src/scenarios.js';
import { defaultGeneralIndex, SIDE_GENERAL } from '../src/sidegeneral.js';

/** A set battle's world (scenarios.js), nobody played, and its cast. */
function battle(key, seed = 1) {
  const level = battleOf(key);
  const cast = level.cast(seededRandom(seed));
  const fighters = ['red', 'blue'].flatMap((corner) => cast[corner].map((inputs) => ({ inputs, corner })));
  return { world: createWorld(fighters, { seed, arena: level.arena, rules: level.rules, formation: level.formation, place: level.scene, climate: level.climate }), cast };
}

const sideOf = (world, corner) => world.fighters.filter((fighter) => fighter.corner === corner);

test('a side\'s default general: the man who leads, else its best equipped, of equals the eldest', () => {
  const { cast } = battle('sekigahara');
  const team = cast.red;
  const pick = defaultGeneralIndex(team);
  const best = Math.max(...team.map(kitLevel));
  assert.ok(kitLevel(team[pick]) * (1 + KIT_LEVEL_SLACK) >= best, 'of the best equipped');
  for (const [index, inputs] of team.entries()) {
    if (kitLevel(inputs) * (1 + KIT_LEVEL_SLACK) >= best) assert.ok((inputs.age ?? 0) <= (team[pick].age ?? 0), `${index}: none of his level older`);
  }
  const led = team.map((inputs, index) => (index === team.length - 1 ? { ...inputs, leads: true } : inputs));
  assert.equal(defaultGeneralIndex(led), team.length - 1, 'one who leads leads, however equipped');
  assert.equal(defaultGeneralIndex([]), -1);
});

test('the default general stands at the middle of his side\'s rear; a named commander leads, and a side drawn up man by man keeps him where it put him', () => {
  for (const key of ['sekigahara', 'nanjing', 'rhodes']) {
    const { world } = battle(key);
    for (const corner of ['red', 'blue']) {
      const general = world.fighters[world.standards[corner].leader];
      const body = sideOf(world, corner).filter((fighter) => fighter !== general && !fighter.wing);
      // (Red faces +x, blue -x: behind is the other way.)
      const back = (fighter) => (corner === 'red' ? -fighter.root[0] : fighter.root[0]);
      const rearmost = Math.max(...body.map(back));
      assert.ok(back(general) >= rearmost - 0.01, `${key} ${corner}: behind his men (or in the rear rank where the floor ends)`);
      const across = body.reduce((sum, fighter) => sum + fighter.root[1] / body.length, 0);
      assert.ok(Math.abs(general.root[1] - across) < 3, `${key} ${corner}: at the middle, ${general.root[1].toFixed(1)} against ${across.toFixed(1)}`);
      assert.ok(back(general) - rearmost <= SIDE_GENERAL.behind + SIDE_GENERAL.mounted + 0.5, `${key} ${corner}: not far off`);
    }
  }
  // Mobei: Wei Qing in the crossbow line, where the battle puts him (its `layout`), commands though a lancer is better armed.
  const { world } = battle('mobei');
  const weiQing = world.fighters[world.standards.red.leader];
  assert.equal(weiQing.body.inputs.name, 'Wei Qing');
});
