// The arm slot (outfits.js armPieceOf, armChoices, setArmSlot): a kit's arm guard worn with another kit's body, or none.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ARMOUR_TIERS, armChoices, armPieceOf, armSlotOf, armSlotOpen, firstDesignOf, gearTraits, OUTFITS, pickableSets, setArmSlot, wornCard } from '../src/outfits.js';
import { protectionAt } from '../src/physics.js';
import { gapZoneAt } from '../src/physics/gaps.js';
import { gearSnapshot } from '../tools/armour-snapshot.js';

const design = (kind, key) => firstDesignOf(kind, key);
const cutAt = (gear, key, along) => protectionAt(gear, key, along).cut ?? 0;

test('every kit worn with its own arm guard in the slot keeps exactly its figures, weight and arms', () => {
  for (const { kind, key } of pickableSets()) {
    const at = design(kind, key);
    // (A kit whose arms are only cloth has no arm guard to take off: its slot holds it as its own.)
    if (!armSlotOpen(kind, at) || !armPieceOf(kind, at).armour) continue;
    const whole = gearSnapshot(gearTraits({ outfit: { kind, design: at } }));
    const pieced = gearSnapshot(gearTraits({ outfit: { kind, design: at, arms: { kind, design: at } } }));
    assert.deepEqual(pieced.at, whole.at, `${kind}/${key}`);
    assert.ok(Math.abs(pieced.extraMass - whole.extraMass) < 1e-9, `${kind}/${key} weight`);
  }
});

test('separable arm guards: the Ming elite, the tosei kote, the soldier\'s vambraces, the manica; mail sleeves and whole harnesses are not', () => {
  const kinds = new Set(armChoices().map((choice) => choice.kind));
  for (const kind of ['mingElite', 'samuraiTosei', 'footman', 'murmillo', 'thraex', 'legionary']) assert.ok(kinds.has(kind), kind);
  for (const kind of ['knight', 'templar', 'romanAuxiliary', 'gothNoble', 'combatBot', 'exoArmoured']) assert.ok(!kinds.has(kind), kind);
  assert.equal(armPieceOf('knight', 0).integral, true);
  assert.equal(armPieceOf('templar', 0).integral, true);
  for (const choice of armChoices()) assert.ok(ARMOUR_TIERS.includes(choice.tier), choice.key);
});

test('a sleeveless breastplate with the Ming elite\'s arm guard: the arms its figures, the hands bare, the weight added', () => {
  const plain = { outfit: { kind: 'footman', design: design('footman', 'breastplate') } };
  const armed = { outfit: { ...plain.outfit } };
  setArmSlot(armed, armChoices().find((choice) => choice.kind === 'mingElite').key);
  assert.equal(armSlotOf(armed), armSlotOf({ outfit: { kind: 'footman', design: 0, arms: { kind: 'mingElite', design: 0 } } }));
  const before = gearTraits(plain);
  const after = gearTraits(armed);
  assert.equal(cutAt(before, 'rUpperArm', 0.5), 0);
  assert.ok(cutAt(after, 'rUpperArm', 0.5) > 0.9);
  assert.ok(cutAt(after, 'lForearm', 0.5) > 0.9);
  assert.equal(cutAt(after, 'rHand', null), 0);
  const figures = ({ blunt, cut, pierce, stuff }) => ({ blunt, cut, pierce, stuff });
  assert.deepEqual(figures(protectionAt(after, 'trunk', 0.5)), figures(protectionAt(before, 'trunk', 0.5)));
  assert.ok(after.extraMass > before.extraMass);
  assert.ok(wornCard(armed).kg > wornCard(plain).kg);
});

test('pieces that do not meet leave the gap between them: the brigandine soldier\'s spaulder and vambrace leave the elbow bare', () => {
  const gear = gearTraits({ outfit: { kind: 'footman', design: design('footman', 'breastplate'), arms: { kind: 'footman', design: design('footman', 'brigandineKettle') } } });
  assert.ok(cutAt(gear, 'rUpperArm', 0.2) > 0.5);
  assert.equal(cutAt(gear, 'rUpperArm', 0.8), 0);
  assert.ok(cutAt(gear, 'rForearm', 0.5) > 0.5);
});

test('no arm guard: the arms bare, the elbow\'s gaps gone with the piece, the kit lighter', () => {
  const kit = { outfit: { kind: 'samuraiTosei', design: 0 } };
  const bare = { outfit: { kind: 'samuraiTosei', design: 0 } };
  setArmSlot(bare, 'none');
  assert.equal(armSlotOf(bare), 'none');
  const gear = gearTraits(bare);
  assert.equal(cutAt(gear, 'lUpperArm', 0.3), 0);
  assert.equal(cutAt(gear, 'lForearm', 0.5), 0);
  assert.ok(!gear.gaps.mail.includes('elbow'));
  assert.ok(gearTraits(kit).gaps.mail.includes('elbow'));
  assert.ok(gear.extraMass < gearTraits(kit).extraMass);
  setArmSlot(bare, 'own');
  assert.equal(armSlotOf(bare), 'own');
  assert.deepEqual(gearSnapshot(gearTraits(bare)), gearSnapshot(gearTraits(kit)));
});

test('the kote on a Ming elite body carries its elbow mail; the armpit stays the body\'s gap', () => {
  const gear = gearTraits({ outfit: { kind: 'mingElite', design: 0, arms: { kind: 'samuraiTosei', design: 0 } } });
  assert.ok(gear.gaps.mail.includes('elbow'));
  assert.ok(gear.gaps.closed.includes('groin'));
  assert.equal(typeof gapZoneAt, 'function');
});

test('a body whose arms are of a piece with it keeps them: the slot is shut', () => {
  const gear = gearTraits({ outfit: { kind: 'templar', design: 0, bareArms: true } });
  assert.deepEqual(gearSnapshot(gear), gearSnapshot(gearTraits({ outfit: { kind: 'templar', design: 0 } })));
  assert.equal(armSlotOpen('templar', 0), false);
  assert.ok(OUTFITS.templar);
});
