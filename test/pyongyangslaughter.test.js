import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PY_NIGHT_FIRES, pyongyangPlan } from '../src/places/pyongyang.js';
import { PY_SLAUGHTER, PY_SLAUGHTER_SWITCH, pySlaughterDead, pySlaughterDraw, pySlaughterFloor, pySlaughterShown } from '../src/places/pyongyang-slaughter.js';
import { tkgBuilder } from '../src/townkit/geo.js';
import { TK_STIR } from '../src/townkit/stir.js';
import { tkWeather } from '../src/townkit/weather.js';

const drawn = (tier = 'high') => {
  const builder = tkgBuilder({ near: false });
  const laid = pySlaughterDraw(builder, pyongyangPlan(), PY_NIGHT_FIRES, tier);
  return { builder, laid };
};

test('the slaughter\'s dressing: a burnt house at every fire of the night, the same each time it is drawn', () => {
  const one = drawn();
  const two = drawn();
  assert.equal(one.laid.ruins.length, PY_NIGHT_FIRES.ruins.length);
  assert.ok(one.laid.ruins.some((ruin) => ruin.kind === 'tile') && one.laid.ruins.some((ruin) => ruin.kind === 'thatch'), 'as the houses round them: tiled and thatched');
  const corners = (builder) => builder.batches().map((batch) => [batch.material, Array.from(batch.position)]);
  assert.deepEqual(corners(one.builder), corners(two.builder));
  for (const batch of one.builder.batches()) assert.ok(batch.position.every(Number.isFinite), batch.material);
  // A phone's share: some 13 thousand triangles in all, in five materials.
  const triangles = one.builder.batches().reduce((sum, batch) => sum + batch.position.length / 9, 0);
  assert.ok(triangles < 30000, `${triangles} triangles`);
  assert.ok(one.builder.batches().length <= 6);
});

test('the coals of each ruin are left clear, so their glow shows as before', () => {
  const plan = pyongyangPlan();
  const floor = pySlaughterFloor(plan);
  const { builder } = drawn();
  for (const ruin of PY_NIGHT_FIRES.ruins) {
    const coals = (TK_STIR.bed.size * TK_STIR.bed.coals * (ruin.scale ?? 1)) / 2;
    for (const batch of builder.batches()) {
      // (The posts stand on the house's line, outside them; the beams fall across, as beams do.)
      if (batch.material === 'char' || batch.material === 'scorched') continue;
      const p = batch.position;
      for (let k = 0; k < p.length; k += 3) {
        if (Math.hypot(p[k] - ruin.at[0], p[k + 2] - ruin.at[1]) > coals * 0.8) continue;
        assert.ok(p[k + 1] - floor(p[k], p[k + 2]) <= PY_SLAUGHTER.ruin.flat + 1e-6, `${batch.material} over the coals at ${ruin.at}`);
      }
    }
  }
});

test('the dead lie in the open: not in a house, not in a yard wall; the low tier draws fewer', () => {
  const city = pyongyangPlan().city;
  const inHouse = (h, x, z) => {
    const [c, s] = [Math.cos(h.yaw ?? 0), Math.sin(h.yaw ?? 0)];
    const [dx, dz] = [x - h.at[0], z - h.at[1]];
    return Math.abs(dx * c - dz * s) < h.width / 2 + 0.5 && Math.abs(dx * s + dz * c) < h.depth / 2 + 0.5;
  };
  const toWall = (x, z) => Math.min(...city.walls.flatMap((wall) => wall.run.slice(1).map((b, k) => {
    const a = wall.run[k];
    const [vx, vz] = [b[0] - a[0], b[1] - a[1]];
    const t = Math.max(0, Math.min(1, ((x - a[0]) * vx + (z - a[1]) * vz) / (vx * vx + vz * vz || 1)));
    return Math.hypot(x - a[0] - vx * t, z - a[1] - vz * t);
  })));
  const spots = [...PY_SLAUGHTER.dead.map((one) => one.at), ...PY_SLAUGHTER.limbs.map((limb) => limb.at), ...PY_SLAUGHTER.things.jars.map((jar) => jar.at)];
  for (const [x, z] of spots) {
    assert.ok(![...city.houses, ...city.halls].some((h) => inHouse(h, x, z)), `${[x, z]} in a house`);
    assert.ok(toWall(x, z) > 1, `${[x, z]} against a wall`);
  }
  assert.ok(PY_SLAUGHTER.dead.length <= 16, 'occasional, not a heap');
  assert.equal(pySlaughterDead('low').length, PY_SLAUGHTER.low);
  assert.ok(drawn('low').laid.shoes <= drawn('high').laid.shoes);
});

test('shown by night only (the weather\'s smoulder), or as a stage holds it', () => {
  // (The weather's fires as townkit/weather.js tkSetWeather sets them: [lit, smoulder].)
  const kept = tkWeather.uTkFire.value;
  tkWeather.uTkFire.value = { x: 0, y: 0 };
  assert.equal(pySlaughterShown(), false);
  tkWeather.uTkFire.value.y = 1;
  assert.equal(pySlaughterShown(), true);
  PY_SLAUGHTER_SWITCH.on = false;
  assert.equal(pySlaughterShown(), false);
  PY_SLAUGHTER_SWITCH.on = true;
  tkWeather.uTkFire.value.y = 0;
  assert.equal(pySlaughterShown(), true);
  PY_SLAUGHTER_SWITCH.on = null;
  tkWeather.uTkFire.value = kept;
});
