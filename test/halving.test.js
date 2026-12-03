// A man cut in two at the waist (BLADES.trunkCut): a full-power level cut of a great blade at a clothed man whose guard is up
// goes through him most of the time; mail and plate still stop it; a weak blow stops in him; and a cut out through one man goes
// on into the next one standing in its way.
import assert from 'node:assert/strict';
import test from 'node:test';
import { MOVES } from '../src/moves.js';
import { advance, createWorld, placeFighter, reachOf, throwPunch } from '../src/physics.js';

const SWORDSMAN = { name: 'Swordsman', sex: 'male', heightCm: 172, frame: 'medium', age: 28, exercise: 0.7, calories: 3600, skill: 0.6 };
const MAN = { name: 'Ordinary man', sex: 'male', heightCm: 172, frame: 'medium', age: 30, exercise: 0.45, calories: 2900 };
// His hands up over his head (a sword raised, or surrendering): the waist open to a level cut.
const RAISED = { hands: { l: [0.08, 1.1, 0.1], r: [0.08, 1.1, -0.1] } };

const halvedIn = (world, man) => world.events.some((event) => event.kind === 'severed' && event.fighter === man.id && (event.joint === 'waist' || event.joint === 'chest'));

/** The ōdachi's level cut (yokogiri) at full power at men standing before him, at a spread of distances and turns. */
function levelCuts(kit, { tilt = null, second = false } = {}) {
  const rows = [];
  for (const share of [0.85, 0.95, 1.05]) {
    for (const turn of [-0.3, 0, 0.3]) {
      const man = { ...MAN, style: 'street', corner: 'blue', ...(kit ? { outfit: { kind: kit, design: 0 } } : {}) };
      const world = createWorld([{ ...SWORDSMAN, style: 'odachi' }, man, ...(second ? [man] : [])], { seed: 7 });
      const [attacker, target, next] = world.fighters;
      const distance = reachOf(attacker) * share;
      placeFighter(attacker, -distance / 2, 0);
      // (The second man beside the first, on the far side of the blade's way across him.)
      placeFighter(target, distance / 2, second ? -0.18 : 0);
      if (next) placeFighter(next, distance / 2, 0.18);
      for (const each of [target, next]) if (each) {
        each.yaw += turn;
        each.ease = RAISED;
      }
      advance(world, 0.8);
      world.events.length = 0;
      throwPunch(world, attacker, 'yokogiri', 'body', { heavy: true, man: target });
      // (The edge turned off true, punch.edgeTilt: the rest lands as the flat.)
      if (tilt) attacker.punch.edgeTilt = tilt;
      advance(world, MOVES.yokogiri.duration + 0.3);
      rows.push({ world, attacker, target, next, halved: halvedIn(world, target), lodged: world.events.some((event) => event.kind === 'lodged' && event.fighter === attacker.id) });
    }
  }
  return rows;
}

test('a full-power ōdachi level cut halves a clothed man at the waist most of the time', () => {
  // (A kimono. Through a levy's padded clothes or a gambeson, which take ~30-70 J of it, it goes through some of the time.)
  for (const kit of ['ronin']) {
    const rows = levelCuts(kit);
    const halved = rows.filter((row) => row.halved).length;
    assert.ok(halved > rows.length / 2, `${kit}: ${halved}/${rows.length} halved`);
  }
});

test('mail and plate still stop it', () => {
  for (const kit of ['templar', 'knight']) {
    const halved = levelCuts(kit).filter((row) => row.halved).length;
    assert.equal(halved, 0, `${kit}: ${halved} halved`);
  }
});

test('a cut with its edge turned off true stops in him, and may be held there', () => {
  const rows = levelCuts('ronin', { tilt: 0.9 });
  assert.equal(rows.filter((row) => row.halved).length, 0);
  assert.ok(rows.filter((row) => row.lodged).length > 0, 'held in him');
});

test('out through one man, the blade goes on into the next in its way, with what it has left', () => {
  const rows = levelCuts(null, { second: true });
  const through = rows.filter((row) => row.halved);
  assert.ok(through.length > 0);
  const struckNext = through.filter((row) => row.world.events.some((event) => event.kind === 'landed' && event.attacker === row.attacker.id && event.defender === row.next.id));
  assert.ok(struckNext.length > through.length / 2, `${struckNext.length}/${through.length} went on into the second man`);
  for (const row of struckNext) {
    const [first, then] = [row.target, row.next].map((man) => row.world.events.find((event) => event.kind === 'landed' && event.attacker === row.attacker.id && event.defender === man.id));
    assert.ok(then.cut < first.cut, `the second man met with less: ${then.cut.toFixed(0)} J after ${first.cut.toFixed(0)}`);
  }
});
