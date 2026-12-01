// A horse's armour by a man's rules (physics/mounted.js barded), its own wind under its load (horseTiring), and what it
// balks at: a hedge of points and gunfire near it, not blows (startleHorses, WORLD.mount.crash `shrug`).
import test from 'node:test';
import assert from 'node:assert/strict';
import { PRESETS } from '../src/body.js';
import { BARDING, HORSES } from '../src/horses.js';
import { barded, horseLoadTiring, horseTiring, startleHorses } from '../src/physics/mounted.js';
import { createWorld } from '../src/physics.js';
import { WORLD } from '../src/physics/config.js';
import { chargePace } from '../src/riding.js';

const CUT = { cut: 0.85, pierce: 0, blunt: 0.15 };

test('barding stops a sword cut as a man\'s armour of the same stuff does: none of it through lamellar or a coat of plates, only the blow', () => {
  for (const kind of ['lamellar', 'brigandine', 'plate']) {
    const through = barded(BARDING[kind].parts.chest, 120, CUT, { edgeDraw: 0.5 });
    assert.equal(through.cut, 0, `${kind}: a 120 J cut`);
    assert.ok(through.blunt > 0, `${kind}: the cut stopped lands as a blow`);
  }
  // A heavy polearm's cut gets a little through lamellar, far less than its (1 - cut) share of the whole (the old rule's 34 J).
  const heavy = barded(BARDING.lamellar.parts.chest, 300, { cut: 0.8, pierce: 0, blunt: 0.2 }, { edgeDraw: 0.5 });
  assert.ok(heavy.cut > 0 && heavy.cut < 10, `a 300 J cut through lamellar: ${heavy.cut.toFixed(1)} J`);
  // The bare horse takes the edge whole.
  assert.ok(barded(BARDING.bare.parts.chest, 120, CUT).cut > 100);
});

test('a horse in the same armour as its rider stands as he does: the bard\'s cut figure no lower than a man\'s in one layer of that stuff', () => {
  assert.ok(BARDING.lamellar.parts.body.cut >= 0.92);
  assert.ok(BARDING.brigandine.parts.body.cut >= 0.9);
  for (const kind of ['plate', 'lamellar', 'brigandine', 'mingFront']) assert.ok(BARDING[kind].parts.chest.bullet > 0, `${kind} stops some of a ball`);
});

test('a horse is blown the sooner the heavier its load, and a blown horse is charged at a canter until the last stretch', () => {
  assert.equal(horseLoadTiring(0.15), 1);
  assert.ok(horseLoadTiring(0.3) > 1.3 && horseLoadTiring(0.3) < 1.5);
  const gallopFor = (burden) => {
    const horse = { speed: 12, paces: { gallop: 12 }, burden, tire: 0 };
    let seconds = 0;
    while (horse.tire < 1 && seconds < 600) {
      horse.tire = horseTiring(horse, 1, 0.1);
      seconds += 0.1;
    }
    return seconds;
  };
  const light = gallopFor(0.2);
  const heavy = gallopFor(0.55);
  assert.ok(Math.abs(light - WORLD.mount.stamina.gallopSeconds) < 1, `easily laden: blown in ${light.toFixed(0)} s`);
  assert.ok(heavy < 0.5 * light, `over half its weight: blown in ${heavy.toFixed(0)} s`);
  // Through mud that holds it to half its gallop, half its gallop is full effort.
  const mired = { speed: 6, paces: { gallop: 12 }, burden: 0.2, tire: 0 };
  assert.ok(horseTiring(mired, 0.5, 1) > horseTiring({ ...mired }, 1, 1));
  // The load lays it on from the start: the Iron Pagoda's horse under more than half its weight, slower than a light horse.
  const world = createWorld([{ inputs: { ...structuredClone(PRESETS.ironPagoda), mounted: true }, corner: 'red' }, { inputs: { ...structuredClone(PRESETS.saber), mounted: true }, corner: 'blue' }], { seed: 1 });
  const [pagoda] = world.fighters;
  assert.ok(pagoda.mount.burden > 0.4, `the Iron Pagoda's horse carries ${(pagoda.mount.burden * 100).toFixed(0)}% of its weight`);
  assert.ok(pagoda.mount.paces.gallop < HORSES.manchu.gallop * 0.8);
  const fresh = { tire: 0, paces: { gallop: 10, canter: 5.8 } };
  const blown = { tire: 0.8, paces: { gallop: 10, canter: 5.8 } };
  assert.equal(chargePace(fresh, 80), 10);
  assert.equal(chargePace(blown, 80), 5.8);
  assert.equal(chargePace(blown, 8), 10);
});

test('a horse starts only at gunfire near it: checked a moment, the nearer the longer; the shooter\'s own horse not', () => {
  const world = createWorld([{ inputs: { ...structuredClone(PRESETS.knight), mounted: true }, corner: 'red' }, { inputs: { ...structuredClone(PRESETS.saber), mounted: true }, corner: 'blue' }], { seed: 1 });
  const [knight, rider] = world.fighters;
  knight.mount.at = [0, 0];
  rider.mount.at = [30, 0];
  startleHorses(world, [3, 1, 0], 1, rider);
  assert.ok(knight.mount.startledUntil > world.time, 'a shot 3 m off');
  assert.equal(rider.mount.startledUntil, undefined, 'out of its reach');
  startleHorses(world, [30, 1, 1], 1, rider);
  assert.equal(rider.mount.startledUntil, undefined, 'his own shot');
  assert.ok(WORLD.mount.crash.shrug > 0.1, 'a hand blow does not check a horse');
});
