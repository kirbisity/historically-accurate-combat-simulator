import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SCENARIOS, WEATHER_MIST } from '../src/scenarios.js';
import { JIANGNAN_PLAN } from '../src/props/jiangnan.js';

test('the misty levels are the two wokou levels, the rebellion, Sekigahara, Sarhu (an April dusk by the Hun River), Mohi and Nanjing (dawn), Canton and Sanyuanli, Pavia (the morning fog in the park) and Pier 9 (sea fog); Pyongyang, in its own town, is not fogged', () => {
  const misty = Object.entries(SCENARIOS).filter(([, scenario]) => scenario.weather?.fog).map(([id]) => id).sort();
  assert.deepEqual(misty, ['byeokjegwan', 'canton', 'mohi', 'nagashino', 'nanjing', 'pavia', 'port', 'qiJiguang', 'rebellion', 'sanyuanli', 'sarhu', 'sekigahara', 'shiroyama', 'wokou']);
  // Pier 9's fog is a night fog: dim and warm (the sodium light in it), and the lamps glow.
  const sea = SCENARIOS.port.weather;
  const [r, g, b] = [(sea.colour >> 16) & 255, (sea.colour >> 8) & 255, sea.colour & 255];
  assert.ok(r >= g && g >= b && r < 80, 'dim warm grey');
  assert.equal(sea.halos, true);
  // (Fought in the town's gate square since 2026-11-20, under the place's own weathers: places/pyongyang.js.)
  assert.equal(SCENARIOS.pyongyang.scene, 'pyongyangtown');
  assert.equal(SCENARIOS.pyongyang.weather, undefined);
});

test('the Forty-seven Rōnin are fought in Kira\'s mansion: its own snowy moonlit night, the floor clear of its walls, the two gates where the two bands start', async () => {
  const { EDO_MANSION_PLAN } = await import('../src/props/edomansion.js');
  const { PLACE_ENV } = await import('../src/env/config.js');
  const { PLACE_ARENAS } = await import('../src/props/arenasize.js');
  const level = SCENARIOS.ronin47;
  assert.equal(level.scene, 'edoMansion');
  // (No weather of the level's own: a dim or coloured one would turn the open air off; the place brings its night.)
  assert.equal(level.weather, undefined);
  assert.equal(PLACE_ENV.edoMansion.weather, 'snow');
  assert.ok(PLACE_ENV.edoMansion.weatherHere.fall.kind === 'snow' && PLACE_ENV.edoMansion.weatherHere.grade.ev < -1);
  const { halfX, halfZ } = level.arena;
  assert.ok(halfX <= PLACE_ARENAS.edoMansion.halfX && halfZ <= PLACE_ARENAS.edoMansion.halfZ);
  const { nagaya, hall, lanterns, pines, gate } = EDO_MANSION_PLAN;
  assert.ok(nagaya.west < -halfX - 1 && nagaya.east > halfX + 1 && nagaya.south > halfZ + 1 && hall.edge < -halfZ - 1);
  for (const [x, z] of [...lanterns, ...pines]) assert.ok(Math.abs(x) > halfX || Math.abs(z) > halfZ, `${x}, ${z} off the floor`);
  // The rōnin's two bands start before the two gates (z = 0), the household's in the yard.
  assert.ok(gate.half >= 1.5);
});

test('the mist is light and its far edge leaves the sky inside the camera\'s reach', () => {
  for (const [id, [near, far]] of Object.entries(WEATHER_MIST)) {
    assert.ok(near >= 0 && near < far, `${id}: near ${near} before far ${far}`);
    // The camera's far plane comes in to just past the fog's far edge: the sky dome (radius 40) and the photograph (30) must stay inside it.
    assert.ok(far >= 45, `${id}: fog far ${far} m`);
    // Light: the far edge of the level's own fighting floor is at most half fogged from its centre.
    const arena = SCENARIOS[id].arena;
    const edge = Math.hypot(arena.halfX, arena.halfZ);
    assert.ok((edge - near) / (far - near) <= 0.5, `${id}: ${(((edge - near) / (far - near)) * 100).toFixed(0)}% at the floor's corner`);
  }
});

test('the wokou levels are fought in the water town, the floor clear of the houses, the canal and the bridge', () => {
  for (const wokou of [SCENARIOS.wokou, SCENARIOS.qiJiguang]) {
    assert.equal(wokou.scene, 'jiangnan');
    const { halfX, halfZ } = wokou.arena;
    const { canal, west, east, north } = JIANGNAN_PLAN;
    assert.ok(-halfX > west + 1 && halfX < east - 1, 'between the west and east rows');
    assert.ok(-halfZ > north + 1, 'short of the north row');
    assert.ok(halfZ < canal.near - 1, 'short of the canal');
    // The bridge's foot on the square's side (src/props/jiangnan.js: it starts 1.9 m short of the canal).
    assert.ok(canal.near - 1.9 > halfZ, 'short of the bridge');
  }
});

test('the Hun River (story chapter 8) is fought in the open field\'s own evening: no weather of its own, the place\'s clear day with the sun 7 degrees up', async () => {
  const { BATTLE_HUNRIVER } = await import('../src/story/battles/08-hunriver.js');
  const { storyNorthLife } = await import('../tools/storynorth.js');
  const { PLACE_ENV } = await import('../src/env/config.js');
  const setup = BATTLE_HUNRIVER.setup(storyNorthLife(BATTLE_HUNRIVER, { rank: 'officer' }), 1);
  assert.equal(setup.view.scene, 'sarhu');
  assert.equal(setup.view.weather, null, 'no mist for the smoke: the open air shows the place\'s own day');
  assert.equal(PLACE_ENV.sarhu.weather, 'clear');
  assert.equal(PLACE_ENV.sarhu.sun.elevation, 7);
});

test('a level may name an open-air weather (rain, snow) and a place variant on its weather; Agincourt is its own grey wet place', async () => {
  const { PLACE_ENV, ENV_WEATHER } = await import('../src/env/config.js');
  assert.equal(SCENARIOS.sanyuanli.weather.env, 'rain');
  assert.ok(ENV_WEATHER[SCENARIOS.sanyuanli.weather.env]);
  for (const id of ['nagashino', 'shiroyama']) {
    const variant = PLACE_ENV[SCENARIOS[id].scene].variants[SCENARIOS[id].weather.variant];
    assert.ok(!variant.drift.some((drift) => drift.kind === 'leaves'), `${id}: no autumn leaves`);
    assert.ok(!variant.trees.some((stand) => stand.kind === 'autumn'), `${id}: no autumn trees`);
  }
  for (const id of ['mohi', 'nanjing']) assert.ok(PLACE_ENV.field.variants[SCENARIOS[id].weather.variant].sun.elevation < 10, `${id}: first light`);
  assert.equal(SCENARIOS.agincourt.scene, 'agincourt');
  assert.ok(PLACE_ENV.agincourt);
  assert.equal(SCENARIOS.tumu.scene, 'mobei');
});
