import { test } from 'node:test';
import assert from 'node:assert/strict';
import { P, PRESETS } from '../src/body.js';
import { confidence, numbersNerve, think, thinkAll } from '../src/ai.js';
import { crowdBout } from '../tools/crowds.js';
import { advance, boutWinner, createWorld, point } from '../src/physics.js';
import { fearProfile } from '../tools/fear.js';

const team = (red, blue) => createWorld([
  ...red.map((key) => ({ inputs: { ...PRESETS[key], style: 'boxing' }, corner: 'red' })),
  ...blue.map((key) => ({ inputs: { ...PRESETS[key], style: 'boxing' }, corner: 'blue' })),
], { seed: 4 });

test('a team lines up abreast and each fighter takes the opponent in front of him', () => {
  const world = team(['heavy', 'veteran'], ['light', 'amateur']);
  advance(world, 0.3, (current, dt) => thinkAll(current, dt));
  const [a, b, c, d] = world.fighters;
  assert.ok(Math.abs(point(a.x, P.pelvis)[2] - point(b.x, P.pelvis)[2]) > 0.8, 'team-mates side by side');
  assert.notEqual(a.focus, b.focus, 'team-mates do not both take the same man');
  assert.notEqual(c.focus, d.focus);
});

test('hit by someone else, a fighter turns to him at once', () => {
  const world = team(['heavy', 'veteran'], ['light']);
  advance(world, 0.3, (current, dt) => thinkAll(current, dt));
  const [heavy, veteran, light] = world.fighters;
  light.focus = heavy.id;
  world.events.push({ time: world.time, kind: 'landed', attacker: veteran.id, defender: light.id, punch: 'hook', target: 'trunk', effects: [] });
  think(world, light, 1 / 60);
  assert.equal(light.focus, veteran.id);
});

test('when his man goes down, a fighter moves on to the nearest one still standing', () => {
  const world = team(['heavy'], ['light', 'amateur']);
  advance(world, 0.3, (current, dt) => thinkAll(current, dt));
  const [heavy, light, amateur] = world.fighters;
  heavy.focus = light.id;
  light.state = 'down';
  light.downTimer = 99;
  think(world, heavy, 1 / 60);
  assert.equal(heavy.focus, amateur.id);
});

test('a three-a-side fight runs on the same physics: everyone fights, and it ends when a side is out or time is up', () => {
  const world = team(['heavy', 'veteran', 'amateur'], ['light', 'contender', 'amateur']);
  let elapsed = 0;
  while (elapsed < 120 && !boutWinner(world)) {
    advance(world, 0.5, (current, dt) => thinkAll(current, dt));
    elapsed += 0.5;
  }
  assert.ok(world.fighters.every((fighter) => fighter.stats.thrown > 0), 'all six threw');
  assert.ok(world.fighters.every((fighter) => Array.from(fighter.x).every(Number.isFinite)));
  const switches = world.events.filter((event) => event.kind === 'focus').length;
  assert.ok(switches >= 6, `${switches} changes of focus`);
});

test('fear and confidence: the stronger man presses and covers up less, the weaker keeps away and defends more', () => {
  const pair = ['heavy', 'light'];
  // Twenty-four bouts: a light man's defences a minute swing from ~40 to ~65
  // between runs of twelve (holds, injuries and falls end some early).
  const on = fearProfile(pair, { bouts: 24, seconds: 45 });
  const off = fearProfile(pair, { bouts: 24, seconds: 45, enabled: false });
  const [heavy, light] = [0, 1];
  assert.ok(on[heavy].confidence > 0.3 && on[light].confidence < -0.3, `confidence ${on[heavy].confidence.toFixed(2)} / ${on[light].confidence.toFixed(2)}`);
  assert.ok(on[heavy].advancing > off[heavy].advancing, 'the confident man presses forward more');
  // (Covering up is measured as the time behind a guard: a trained man's guard is held up through the blows that follow,
  // one defence however many it meets, longer the more afraid he is: ai.js guardLinger.)
  assert.ok(on[heavy].guarding < off[heavy].guarding, `and covers up less (${on[heavy].guarding.toFixed(3)} / ${off[heavy].guarding.toFixed(3)})`);
  assert.ok(on[light].advancing < off[light].advancing, 'the afraid man keeps away');
  assert.ok(on[light].guarding > off[light].guarding, `and defends more (${on[light].guarding.toFixed(3)} / ${off[light].guarding.toFixed(3)})`);
});

test('uneven sides, up to eight a side: everyone fits the floor, team-mates rarely hit each other, nothing breaks', () => {
  // A rate needs a sample: ten short crowd fights of each shape, pooled (five swung from 3.5% to 5.6% on one change of breath).
  for (const [red, blue] of [[1, 5], [8, 3]]) {
    const total = { broken: 0, friendly: 0, landed: 0, pops: 0, fighterMinutes: 0 };
    for (const seed of [2, 3, 4, 5, 6, 7, 8, 9, 10, 11]) {
      const tally = crowdBout(red, blue, { seconds: 30, seed });
      for (const key of Object.keys(total)) total[key] += tally[key];
    }
    assert.equal(total.broken, 0, `${red} v ${blue}`);
    assert.ok(total.friendly <= total.landed * 0.05, `${red} v ${blue}: ${total.friendly} of ${total.landed} landed blows on a team-mate`);
    assert.ok(total.pops / total.fighterMinutes < 0.5, `${red} v ${blue}: pops`);
  }
});

test('outnumbered is less sure; outnumbering, bolder; a little, and the less the better the few are than the many', () => {
  const world = team(['amateur'], ['amateur', 'amateur', 'amateur']);
  const [alone, ...gang] = world.fighters;
  const even = team(['amateur'], ['amateur']);
  const [one, other] = even.fighters;
  const [outnumbered, outnumbering, evenly] = [confidence(alone, gang[0], world), confidence(gang[0], alone, world), confidence(one, other, even)];
  assert.ok(outnumbered < evenly - 0.1 && outnumbered > evenly - 0.3, `alone ${outnumbered.toFixed(2)} (even ${evenly.toFixed(2)})`);
  assert.ok(outnumbering > evenly + 0.1, `gang ${outnumbering.toFixed(2)}`);
  // A heavyweight against three amateurs, once the sides are sized up: the heads count for little.
  const mismatch = team(['heavy'], ['amateur', 'amateur', 'amateur']);
  thinkAll(mismatch, 0.01);
  assert.ok(Math.abs(numbersNerve(mismatch, 'red', 'blue')) < Math.abs(numbersNerve(world, 'red', 'blue')) * 0.8, 'the better man counts their heads the less');
});
