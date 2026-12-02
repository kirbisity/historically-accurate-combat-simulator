import test from 'node:test';
import assert from 'node:assert/strict';
import { PRESETS } from '../src/body.js';
import { STYLE_KEYS, STYLES } from '../src/moves.js';
import { atahualpa, englishArcher, PERIOD_BUILD, randomCharacter, UNIT_VARIATION, unitVariation, varyCharacter, weightOf } from '../src/cast.js';
import { seededRandom } from '../src/physics.js';
import { headgearOptions } from '../src/outfits.js';

test('every style has a character, dressed for it; the knight and samurai wear their plume and crest', () => {
  // (A style that is another's one-blade form, its `single`, is that character's with a blade lost.)
  const single = new Set(STYLE_KEYS.map((key) => STYLES[key].single).filter(Boolean));
  for (const style of STYLE_KEYS) assert.ok(Object.values(PRESETS).some((preset) => preset.style === style) || single.has(style), style);
  assert.deepEqual(PRESETS.knight.accessories, ['plume']);
  assert.deepEqual(PRESETS.samurai.accessories, ['crest']);
  for (const preset of Object.values(PRESETS)) {
    for (const item of preset.accessories ?? []) assert.ok(headgearOptions(preset.outfit?.kind ?? 'boxing').includes(item), `${preset.name}: ${item}`);
  }
});

test('a team-mate is the lead again, a little different, his armour in another design', () => {
  const random = seededRandom(3);
  const lead = PRESETS.samurai;
  const mates = Array.from({ length: 12 }, () => varyCharacter(lead, random));
  for (const mate of mates) {
    assert.equal(mate.style, lead.style);
    assert.equal(mate.outfit.kind, lead.outfit.kind);
    // The same armour, in any of its designs: designs shuffle in the game.
    assert.ok(mate.outfit.design >= 0 && mate.outfit.design < 5);
    assert.deepEqual(mate.accessories, lead.accessories);
    assert.ok(Math.abs(mate.heightCm - lead.heightCm) <= 20);
  }
  assert.ok(new Set(mates.map((mate) => mate.sex)).size === 2, 'some are the other sex');
  assert.ok(new Set(mates.map((mate) => mate.heightCm)).size > 3, 'builds differ');
  assert.ok(new Set(mates.map((mate) => mate.outfit.design)).size > 2, 'designs shuffle');
});

test('a unit\'s men vary about its man within the bounds, most near the middle, the taller heavier; a man of record does not', () => {
  const random = seededRandom(11);
  const draws = Array.from({ length: 2000 }, () => unitVariation(random));
  for (const [key, bound] of [['height', UNIT_VARIATION.height], ['weight', UNIT_VARIATION.weight], ['skill', UNIT_VARIATION.skill]]) {
    const values = draws.map((draw) => draw[key] - 1);
    assert.ok(values.every((value) => Math.abs(value) <= bound + 1e-9), key);
    assert.ok(values.filter((value) => Math.abs(value) < bound / 2).length > draws.length * 0.6, `${key}: most near the middle`);
  }
  const mean = (values) => values.reduce((sum, value) => sum + value, 0) / values.length;
  const [h, w] = [draws.map((draw) => draw.height), draws.map((draw) => draw.weight)];
  const [mh, mw] = [mean(h), mean(w)];
  const cov = mean(h.map((value, index) => (value - mh) * (w[index] - mw)));
  assert.ok(cov / Math.sqrt(mean(h.map((value) => (value - mh) ** 2)) * mean(w.map((value) => (value - mw) ** 2))) > 0.4, 'the taller heavier');
  // An archer's men about their rank's build, their skill their own share of the kit's.
  const build = PERIOD_BUILD.english.archer;
  for (const man of Array.from({ length: 60 }, () => englishArcher(random))) {
    assert.ok(Math.abs(man.heightCm / build.heightCm - 1) <= UNIT_VARIATION.height + 0.004, `height ${man.heightCm}`);
    assert.ok(Math.abs(weightOf(man) / build.weightKg - 1) <= UNIT_VARIATION.weight + 0.01, `weight ${weightOf(man)}`);
    assert.ok(Math.abs(man.aptitude - 1) <= UNIT_VARIATION.skill);
  }
  assert.equal(atahualpa(random).aptitude, undefined);
  assert.equal(randomCharacter(random).aptitude, undefined);
});

test('the dice make anyone at all', () => {
  const random = seededRandom(9);
  const styles = new Set(Array.from({ length: 30 }, () => randomCharacter(random).style));
  assert.ok(styles.size >= 6, `styles: ${[...styles]}`);
});

test('a prize fight pairs boxers in gloves, within a weight class', async () => {
  const { randomBoxer, weightOf } = await import('../src/cast.js');
  const { STYLES } = await import('../src/moves.js');
  let seed = 11;
  const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let round = 0; round < 6; round += 1) {
    const player = randomBoxer(random);
    const opponent = randomBoxer(random, { weightKg: weightOf(player) });
    for (const fighter of [player, opponent]) {
      assert.equal(fighter.outfit.kind, 'boxing');
      assert.ok(!STYLES[fighter.style].weapon, `${fighter.style} is unarmed`);
    }
    assert.ok(Math.abs(weightOf(player) - weightOf(opponent)) < 5, `${weightOf(player)} v ${weightOf(opponent)}`);
  }
});

test('the rebellion: a lord and three foot soldiers against twenty simply drawn rebels with pitchforks', async () => {
  const { SCENARIOS } = await import('../src/scenarios.js');
  const cast = SCENARIOS.rebellion.cast(Math.random);
  assert.equal(cast.red.length, 4);
  assert.equal(cast.blue.length, 20);
  // A lord in full plate, three foot soldiers each with his own weapon.
  const lords = cast.red.filter((fighter) => fighter.outfit.kind === 'knight');
  assert.equal(lords.length, 1);
  assert.ok(lords.every((lord) => /^(Sir|Lord) /.test(lord.name)), 'named for their rank');
  const soldiers = cast.red.filter((fighter) => fighter.outfit.kind === 'footman');
  assert.equal(soldiers.length, 3);
  assert.equal(new Set(soldiers.map((soldier) => soldier.style)).size, 3, 'different weapons');
  assert.ok(cast.blue.every((fighter) => fighter.style === 'pitchfork' && fighter.simple));
  assert.ok(new Set(cast.blue.map((fighter) => fighter.heightCm)).size > 5, 'rebels differ in build');
});

test('Pier 9: four SWAT (two pistols, two batons) against six yakuza (four knives, a katana, a pistol)', async () => {
  const { SCENARIOS } = await import('../src/scenarios.js');
  const cast = SCENARIOS.port.cast(seededRandom(4));
  const styles = (side) => side.map((fighter) => fighter.style).sort();
  assert.deepEqual(styles(cast.red), ['baton', 'baton', 'handgun', 'handgun']);
  assert.deepEqual(styles(cast.blue), ['handgun', 'katana', 'knife', 'knife', 'knife', 'knife']);
  assert.ok(cast.red.every((fighter) => fighter.outfit.kind === 'swat'));
  assert.ok(cast.blue.every((fighter) => fighter.outfit.kind === 'yakuza'));
});

test('the rebellion opens with the knights in a tight line and the rebels a loose crowd, well apart', async () => {
  const { SCENARIOS } = await import('../src/scenarios.js');
  const { createWorld } = await import('../src/physics.js');
  const level = SCENARIOS.rebellion;
  const cast = level.cast(seededRandom(2));
  const world = createWorld([...cast.red.map((inputs) => ({ inputs, corner: 'red' })), ...cast.blue.map((inputs) => ({ inputs, corner: 'blue' }))], { seed: 2, arena: level.arena, formation: level.formation });
  const knights = world.fighters.filter((fighter) => fighter.corner === 'red');
  const rebels = world.fighters.filter((fighter) => fighter.corner === 'blue');
  assert.ok(knights.every((fighter) => Math.abs(fighter.root[0] - knights[0].root[0]) < 0.01), 'one straight line');
  const gaps = knights.map((fighter) => fighter.root[1]).sort((a, b) => a - b).slice(1).map((z, index, list) => z - (index ? list[index - 1] : knights.map((f) => f.root[1]).sort((a, b) => a - b)[0]));
  assert.ok(gaps.every((gap) => gap < 1), `shoulder to shoulder: ${gaps.map((gap) => gap.toFixed(2))}`);
  assert.ok(Math.min(...rebels.map((fighter) => fighter.root[0])) - knights[0].root[0] > 8, 'well apart');
  assert.ok(new Set(rebels.map((fighter) => fighter.root[0].toFixed(1))).size > 6, 'not in ranks');
});

test('Sekigahara: the East in black lacquer under white sashimono (Ii\'s horse in red), the West in navy and indigo under dark blue, one more of the West, mostly ashigaru, teppō and spears and three horse a side; Agincourt\'s archers and men-at-arms; Cerignola\'s arquebusiers, Landsknechts, gendarmes and Swiss', async () => {
  const { SCENARIOS, battleOf } = await import('../src/scenarios.js');
  const sekigahara = SCENARIOS.sekigahara.cast(seededRandom(7));
  const { red: east, blue: west } = battleOf('sekigahara').cast(seededRandom(7));
  assert.equal(sekigahara.red.length, 31, 'the East on foot');
  assert.equal(sekigahara.blue.length, 32, 'the West on foot');
  assert.equal(east.length, 34, 'with its three horse');
  assert.equal(west.length, 35, 'the West one more');
  for (const side of [east, west]) {
    assert.equal(side.filter((man) => man.mounted).length, 3, 'three mounted samurai a flank');
    assert.ok(side.filter((man) => man.outfit.kind !== 'ashigaru').length <= 7, 'samurai about one in six');
    assert.equal(side.filter((man) => man.style === 'matchlock' && man.outfit.kind === 'ashigaru').length, 7, 'seven teppō ashigaru');
    assert.ok(side.filter((man) => man.style === 'yari' && man.outfit.kind === 'ashigaru').length >= 8, 'the yari');
    // One lacquer and one sashimono to an army (armythemes.js), but Ii Naomasa's red horse with the East; a kit of bare iron or
    // polished steel takes no lacquer.
    const foot = side.filter((man) => !man.mounted);
    const lacquers = new Set(foot.map((man) => man.outfit.tint?.armor).filter(Boolean));
    assert.equal(lacquers.size, 1, 'one lacquer to an army');
    assert.ok(foot.every((man) => man.outfit.banner === foot[0].outfit.banner), 'one sashimono to an army');
  }
  assert.notEqual(east[0].outfit.tint.armor, west[0].outfit.tint.armor, 'each army in its own colour');
  const agincourt = SCENARIOS.agincourt.cast(seededRandom(7));
  assert.equal(agincourt.blue.filter((man) => man.style === 'longbow' && man.outfit.kind === 'archer').length, 30, 'thirty archers');
  assert.equal(agincourt.blue.filter((man) => man.outfit.kind === 'knight').length, 5, 'five men-at-arms');
  assert.equal(agincourt.red.filter((man) => man.outfit.kind === 'knight').length, 21, 'the French knights in plate, three of them mounted');
  assert.equal(agincourt.red.filter((man) => man.outfit.kind === 'footman').length, 14, 'their retinues and the crossbows');
  const cerignola = SCENARIOS.cerignola.cast(seededRandom(7));
  assert.equal(cerignola.blue.filter((man) => man.style === 'matchlock').length, 12, 'arquebusiers');
  assert.equal(cerignola.blue.filter((man) => man.style === 'pike').length, 15, 'the Landsknechts');
  assert.equal(cerignola.red.filter((man) => man.mounted && man.style === 'lance' && man.outfit.kind === 'knight').length, 8, 'gendarmes with the lance');
  assert.equal(cerignola.red.filter((man) => man.style === 'pike').length, 22, 'the Swiss');
});

test("a battle's named men are not varied: its generals and the men it names stand at their unit's height, weight and skill", async () => {
  const { battleOf, SCENARIOS } = await import('../src/scenarios.js');
  // (Each battle's generals, `leads`; the men it names besides, Theoderic or Crassus's son, share their names with men of the
  // name pools, so are looked for by the rule's own mark below.)
  const named = (cast) => Object.values(cast).flat().filter((man) => man.leads);
  let seen = 0;
  for (const key of Object.keys(SCENARIOS)) {
    if (!SCENARIOS[key].cast) continue;
    const [one, two] = [1, 2].map((seed) => named(battleOf(key).cast(seededRandom(seed))));
    for (const man of one) {
      seen += 1;
      assert.equal(man.aptitude, undefined, `${key}: ${man.name} has his own skill`);
      const other = two.find((each) => each.name === man.name);
      if (!other || !man.leads) continue;
      assert.equal(other.heightCm, man.heightCm, `${key}: ${man.name}'s height varies with the seed`);
      assert.ok(Math.abs(weightOf(other) - weightOf(man)) < 1.5, `${key}: ${man.name}'s weight varies with the seed`);
    }
  }
  assert.ok(seen >= 12, `${seen} named men`);
  // A man the battle names without his leading is pinned too; one only drawn with his name is not.
  const { pinNamed, UNIT_MEAN } = await import('../src/cast.js');
  const drawn = englishArcher(seededRandom(4), 'longbow');
  assert.ok(drawn[UNIT_MEAN] && drawn.aptitude !== undefined);
  assert.equal(pinNamed(drawn), drawn);
  const renamed = pinNamed({ ...drawn, name: 'Thomas Erpingham' });
  assert.equal(renamed.aptitude, undefined);
  assert.equal(renamed.heightCm, PERIOD_BUILD.english.archer.heightCm);
  assert.ok(Math.abs(weightOf(renamed) - PERIOD_BUILD.english.archer.weightKg) < 0.5);
  // What the battle gave him of its own (a height of record) is his.
  assert.equal(pinNamed({ ...drawn, name: 'Thomas Erpingham', heightCm: 181 }).heightCm, 181);
});
