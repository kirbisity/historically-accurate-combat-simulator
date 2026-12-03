// Whether a place on a man turns an edge (protectionAt `deflects`) is the piece drawn there (coverage.js EDGE_TURNS), not the
// kit's whole flag a region without its own took: solid steel glances an edge, mail and a brigandine's cloth face stop it
// without glancing, lamellar keeps what its kit says.
import test from 'node:test';
import assert from 'node:assert/strict';
import { gearTraits, OUTFITS, OUTFIT_KEYS } from '../src/outfits.js';
import { protectionAt } from '../src/physics.js';

const gearOf = (kind, design = 0) => gearTraits({ outfit: { kind, design } });
const at = (kind, key, along, design = 0) => protectionAt(gearOf(kind, design), key, along);

test('solid steel turns an edge: a dō of solid lames, tassets, vambraces, greaves', () => {
  for (const [kind, key, along] of [['samuraiTosei', 'trunk', 0.5], ['samuraiTosei', 'trunk', null], ['landsknecht', 'lThigh', 0.05], ['conquistadorPlate', 'lThigh', 0.05], ['kheshig', 'lForearm', 0.5], ['cumanHeavy', 'lForearm', 0.5], ['templar', 'lShank', 0.5], ['ottomanHeavy', 'trunk', 0.5], ['knight', 'trunk', 0.5]]) {
    const guard = at(kind, key, along);
    assert.equal(guard.stuff, 'steel', `${kind} ${key}`);
    assert.equal(guard.deflects, true, `${kind} ${key}`);
  }
});

test('mail stops an edge by its rings but does not glance it', () => {
  for (const [kind, key, along] of [['templar', 'trunk', 0.5], ['conquistadorPlate', 'lUpperArm', 0.5], ['saladin', 'trunk', 0.5], ['cumanHeavy', 'trunk', 0.5]]) {
    const guard = at(kind, key, along);
    assert.equal(guard.stuff, 'mail', `${kind} ${key}`);
    assert.equal(guard.deflects, false, `${kind} ${key}`);
    assert.ok(guard.cut >= 0.8, `${kind} ${key} still stops a cut`);
  }
});

test('a brigandine does not glance an edge, though its plates may turn a slanting point (`bites`)', () => {
  const guard = at('footman', 'trunk', 0.5);
  assert.equal(guard.stuff, 'studded');
  assert.equal(guard.deflects, false);
  assert.ok(guard.bites > 0);
});

test('lamellar keeps what its kit says: laced plates on a give, heavy iron lamellar turning it', () => {
  assert.equal(at('oyoroi', 'trunk', 0.5).stuff, 'kozane');
  assert.equal(at('oyoroi', 'trunk', 0.5).deflects, false);
  assert.equal(at('mingIronLamellar', 'trunk', 0.5).deflects, false);
  assert.equal(at('ironPagoda', 'trunk', 0.5).stuff, 'lamellae');
  assert.equal(at('ironPagoda', 'trunk', 0.5).deflects, true);
});

test('cloth does not turn an edge, but a piece the kit wears where the table draws only cloth keeps its own (a manica)', () => {
  assert.equal(at('conquistadorQuilted', 'trunk', 0.5).deflects, false);
  const manica = at('murmillo', 'rUpperArm', 0.5);
  assert.equal(manica.stuff, 'cloth');
  assert.equal(manica.deflects, true);
});

test('every kit: steel turns an edge and mail or a brigandine does not, wherever it is drawn', () => {
  const along = [null, 0.05, 0.2, 0.35, 0.5, 0.65, 0.8, 0.9, 0.97];
  const keys = ['trunk', 'lUpperArm', 'rUpperArm', 'lForearm', 'rForearm', 'lHand', 'lThigh', 'rThigh', 'lShank', 'rShank'];
  for (const kind of OUTFIT_KEYS) {
    OUTFITS[kind].designs.forEach((_, design) => {
      const gear = gearOf(kind, design);
      for (const key of keys) for (const t of along) {
        const guard = protectionAt(gear, key, t);
        if (t !== null && guard.stuff === 'steel') assert.equal(guard.deflects, true, `${kind}/${design} ${key} ${t}`);
        if (['mail', 'studded'].includes(guard.stuff) && t !== null) assert.equal(Boolean(guard.deflects), false, `${kind}/${design} ${key} ${t}`);
      }
    });
  }
});
