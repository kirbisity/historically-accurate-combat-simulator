import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildBody, normaliseInputs, P, PRESETS } from '../src/body.js';
import { buildSkinMesh } from '../src/bodystyles.js';
import { garmentCut } from '../src/loftbody.js';
import { outfitOf } from '../src/outfits.js';

// How clothes are cut (loftbody.js LOFT.ease, garmentCut; the user's call, 2026-12-04): close to the body, not bulky, and
// fluttering only where they hang loose.
const man = (kind, design = 0) => normaliseInputs({ ...structuredClone(PRESETS.amateur), heightCm: 178, frame: 'medium', outfit: { kind, design }, accessories: [], mounted: false });
const lookOf = (kind) => outfitOf(man(kind)).look;

test('each garment is cut by its kind and stuff: a suit fitted, a kosode and hakama loose, a gambeson padded, Kirbisity tight', () => {
  assert.equal(garmentCut(lookOf('business'), 'top'), 'fitted');
  assert.equal(garmentCut(lookOf('business'), 'kit', 'lShin'), 'fitted');
  assert.equal(garmentCut(lookOf('ronin'), 'top', 'lUpper'), 'loose');
  assert.equal(garmentCut(lookOf('ronin'), 'kit', 'lThigh'), 'loose');
  assert.equal(garmentCut(lookOf('archer'), 'cloth', 'trunk', { outfit: 'archer' }), 'padded');
  assert.equal(garmentCut(lookOf('proximity'), 'top'), 'padded');
  assert.equal(garmentCut(lookOf('steppeLight'), 'cloth'), 'loose');
  assert.equal(garmentCut({ ...lookOf('business'), fit: 'tight' }, 'top'), 'tight');
  // (By region: a design may be cut close at the trunk and loose below the knee.)
  assert.equal(garmentCut({ ...lookOf('business'), fit: { shin: 'loose' } }, 'kit', 'rShin'), 'loose');
  assert.equal(garmentCut({ ...lookOf('business'), fit: { shin: 'loose' } }, 'top', 'trunk'), 'fitted');
  // (Not a garment's cloth: skin, steel, a belt.)
  assert.equal(garmentCut(lookOf('business'), 'skin'), null);
  assert.equal(garmentCut(lookOf('business'), 'belt'), null);
});

test('a sleeve\'s head lies in the shoulder, not as a ball above it: no coat cloth over the shoulder stands 7 cm above its joint', () => {
  for (const kind of ['business', 'police', 'commoner']) {
    const mesh = buildSkinMesh(buildBody(man(kind)), 'base');
    const joint = mesh.bindPoints[P.lShoulder];
    let highest = -Infinity;
    for (let vertex = 0; vertex < mesh.regions.length; vertex += 1) {
      if (mesh.regions[vertex] !== 'top' && mesh.regions[vertex] !== 'shirt') continue;
      const [x, y, z] = [0, 1, 2].map((axis) => mesh.positions[vertex * 3 + axis]);
      if (Math.hypot(x - joint[0], z - joint[2]) < 0.03) highest = Math.max(highest, y - joint[1]);
    }
    assert.ok(highest < 0.07, `${kind}: ${(highest * 100).toFixed(1)} cm above the shoulder joint`);
  }
});

test('a suit stirs in the soft swing only where it hangs (its skirt, below the knee); a ronin\'s kosode and hakama all over', () => {
  // (Points that stir: some looseness, and not marked still, clothsway.js: their share of the wind not negative.)
  const stirring = (kind, above) => {
    const mesh = buildSkinMesh(buildBody(man(kind)), 'base');
    let count = 0;
    for (let vertex = 0; vertex < mesh.sway.length; vertex += 1) if (mesh.sway[vertex] > 0 && mesh.air[vertex] >= 0 && mesh.positions[vertex * 3 + 1] > above) count += 1;
    return count;
  };
  const waist = buildBody(man('business')).heightM * 0.6;
  // (Over the chest and shoulders: the lapels and collar a few, not the coat.)
  assert.ok(stirring('business', waist) < 150, `suit: ${stirring('business', waist)}`);
  assert.ok(stirring('ronin', waist) > 600, `ronin: ${stirring('ronin', waist)}`);
});
