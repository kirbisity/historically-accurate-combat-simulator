import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

// The face sets (facecatalog.js) and who is cast with which face (photoface.js photoFaceFor): every face has its maps,
// a fighter gets one face of his origin's set, the master sheets' pick no likelier than the rest, by a seed of his own and
// never from the simulation's random stream.

import { FACE_GROUPS, FACE_IDS, FACE_SETS, faceIdSex, faceSetOf, nearestFaceSet } from '../src/facecatalog.js';
import { KIT_REGIONS, LEGACY_REGION_SETS, REGION_PLACES, REGION_TONES, toOrigin, TONE_REGIONS } from '../src/faceregions.js';
import { ETHNICITY_PRESETS, normalizeFace, setPhotoFace, faceToJSON, defaultFace } from '../src/facecustom/schema.js';

const MANIFEST = JSON.parse(readFileSync(new URL('../assets/faces/manifest.json', import.meta.url), 'utf8'));

test('the catalogue: 29 sets of four men and four women, each face with its maps and its manifest entry', () => {
  assert.equal(Object.keys(FACE_SETS).length, 29);
  assert.equal(FACE_IDS.length, 232);
  for (const [id, set] of Object.entries(FACE_SETS)) {
    assert.ok(set.label && set.labelZh && FACE_GROUPS[set.group], id);
    assert.ok(Math.abs(set.place[0]) <= 90 && Math.abs(set.place[1]) <= 180, `${id}'s place`);
    assert.deepEqual(set.faces.male, [1, 2, 3, 4].map((k) => `${id}-m${k}`));
    assert.deepEqual(set.faces.female, [1, 2, 3, 4].map((k) => `${id}-w${k}`));
    assert.ok(set.faces.male.includes(set.picks.male) && set.faces.female.includes(set.picks.female), `${id}'s picks are its faces`);
    assert.ok(REGION_TONES[id], `${id} has a tone`);
  }
  for (const faceId of FACE_IDS) {
    for (const file of [`${faceId}-albedo.jpg`, `${faceId}-normal.png`]) assert.ok(existsSync(new URL(`../assets/faces/${file}`, import.meta.url)), file);
    const entry = MANIFEST.faces[faceId];
    assert.ok(entry, `${faceId} in the manifest`);
    assert.equal(entry.set, faceSetOf(faceId));
    assert.equal(entry.sex, faceIdSex(faceId));
    assert.match(entry.skin, /^#[0-9a-f]{6}$/);
  }
  assert.equal(Object.keys(MANIFEST.faces).length, 232, 'no other faces');
  assert.deepEqual(MANIFEST.size, [1024, 512]);
  assert.equal(nearestFaceSet([45, 126]), 'jurchen');
});

test('every kit, tone and old region names sets there are; every preset names sets', () => {
  for (const [kit, sets] of Object.entries(KIT_REGIONS)) for (const set of sets) assert.ok(FACE_SETS[set], `${kit}: ${set}`);
  for (const [tone, sets] of Object.entries(TONE_REGIONS)) for (const set of sets) assert.ok(FACE_SETS[set], `${tone}: ${set}`);
  for (const [region, set] of Object.entries(LEGACY_REGION_SETS)) assert.ok(FACE_SETS[set], `${region}: ${set}`);
  for (const [id, preset] of Object.entries(ETHNICITY_PRESETS)) for (const set of preset.regions) assert.ok(REGION_PLACES[set], `${id}: ${set}`);
  assert.equal(toOrigin('england'), 'british');
  assert.equal(toOrigin('jurchen'), 'jurchen');
  assert.equal(toOrigin('atlantis'), null);
  // The historical peoples' kits.
  assert.deepEqual(KIT_REGIONS.bannerArmour, ['jurchen']);
  assert.deepEqual(KIT_REGIONS.legionary, ['graecoRoman']);
  assert.deepEqual(KIT_REGIONS.incaNoble, ['preColonialAndean']);
});

test('a made face records the photo face it wears, and keeps it through its text', () => {
  const face = setPhotoFace(defaultFace('mediterranean', 'female'), 'irish-w2');
  assert.equal(face.photo, 'irish-w2');
  assert.equal(face.preset, 'northEuropean', 'the preset follows the face\'s set');
  assert.equal(normalizeFace(JSON.parse(faceToJSON(face))).photo, 'irish-w2');
  assert.equal(normalizeFace({ ...face, photo: 'nowhere-w9' }).photo, null, 'only a face of the catalogue');
  const kept = setPhotoFace({ ...defaultFace('northEuropean', 'male'), sliders: { ...defaultFace('northEuropean', 'male').sliders, jawWidth: 200 } }, 'british-m3');
  assert.equal(kept.sliders.jawWidth, 200, 'the same preset: the sliders stay');
});

class Color {
  constructor(value = 0) {
    const hex = typeof value === 'string' ? parseInt(value.replace('#', ''), 16) : value;
    this.setRGB(((hex >> 16) & 255) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255);
  }
  setRGB(r, g, b) { Object.assign(this, { r, g, b }); return this; }
  lerp(other, t) { return this.setRGB(this.r + (other.r - this.r) * t, this.g + (other.g - this.g) * t, this.b + (other.b - this.b) * t); }
  getHSL(target) { return Object.assign(target, { h: 0, s: 0, l: (this.r + this.g + this.b) / 3 }); }
  setHSL() { return this; }
  getHexString() { return [this.r, this.g, this.b].map((value) => Math.round(value * 255).toString(16).padStart(2, '0')).join(''); }
}

test('casting: a face of the origin\'s set, each of its four as likely, the cast keyed for the head; never the simulation\'s random', async () => {
  globalThis.THREE = { Color };
  globalThis.fetch = async () => ({ ok: true, json: async () => MANIFEST });
  const photo = await import('../src/photoface.js');
  await photo.loadPhotoFaces();
  const keptRandom = Math.random;
  Math.random = () => { throw new Error('casting drew from Math.random'); };
  try {
    const counts = {};
    photo.resetPhotoCasting();
    for (let n = 0; n < 800; n += 1) {
      const cast = photo.photoFaceFor({ name: `Banner ${n}`, sex: 'male', outfit: { kind: 'bannerArmour' }, look: {} });
      assert.equal(cast.set, 'jurchen');
      assert.equal(cast.sex, 'male');
      assert.equal(cast.faceId, cast.id);
      assert.equal(faceSetOf(cast.faceId), 'jurchen');
      counts[cast.faceId] = (counts[cast.faceId] ?? 0) + 1;
    }
    assert.deepEqual(Object.keys(counts).sort(), FACE_SETS.jurchen.faces.male);
    for (const [faceId, count] of Object.entries(counts)) assert.ok(count > 150 && count < 250, `${faceId}: ${count} of 800, a quarter each`);
    // A woman of an old region's people: its set's women.
    photo.resetPhotoCasting();
    const sepoy = photo.photoFaceFor({ name: 'Sepoy', sex: 'female', look: { faceRegion: 'southIndia' } });
    assert.ok(FACE_SETS.afghan.faces.female.includes(sepoy.faceId));
    // His own face, named.
    photo.resetPhotoCasting();
    assert.equal(photo.photoFaceFor({ name: 'Named', sex: 'male', look: { faceId: 'mongolian-m3' } }).faceId, 'mongolian-m3');
    // The same fight, the same faces.
    photo.resetPhotoCasting();
    const again = photo.photoFaceFor({ name: 'Banner 0', sex: 'male', outfit: { kind: 'bannerArmour' }, look: {} });
    photo.resetPhotoCasting();
    assert.equal(photo.photoFaceFor({ name: 'Banner 0', sex: 'male', outfit: { kind: 'bannerArmour' }, look: {} }).faceId, again.faceId);
    // A made face wears its own photo face, or its preset's pick; the other sex its twin.
    assert.equal(photo.customPhotoCast(setPhotoFace(defaultFace('eastAsian', 'female'), 'korean-w2')).faceId, 'korean-w2');
    assert.equal(photo.customPhotoCast(defaultFace('indigenousAmerican', 'male')).faceId, FACE_SETS.preColonialAndean.picks.male);
    assert.equal(photo.customPhotoCast(setPhotoFace(defaultFace('eastAsian', 'female'), 'korean-w2'), { sex: 'male' }).faceId, 'korean-m2');
  } finally {
    Math.random = keptRandom;
  }
});
