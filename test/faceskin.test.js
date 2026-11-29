import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// One skin colour a fighter: a fighter with a photo face has his face's own tone on head and body alike. The head's
// material takes its colour from his cast (photoface.js photoSkinMaterial); the body, the hands and a crowd's batch are
// painted in fighterSkin's (render.js lookOf); makeup reads the cast's too. They must all be the cast's one `skin`.

import { normaliseInputs, PRESETS } from '../src/body.js';

const MANIFEST = JSON.parse(readFileSync(new URL('../assets/faces/manifest.json', import.meta.url), 'utf8'));
const source = (file) => readFileSync(new URL(`../src/${file}`, import.meta.url), 'utf8');

// (Just enough of THREE's colour for the casting: faceorigin.test.js's.)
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

test('a fighter with a photo face has one skin colour: his cast\'s, which is his own face\'s photograph\'s', async () => {
  globalThis.THREE = { Color };
  globalThis.fetch = async () => ({ ok: true, json: async () => MANIFEST });
  const photo = await import('../src/photoface.js');
  await photo.loadPhotoFaces();
  for (const [sex, faceId, origin] of [['male', 'westAfrican-m1', 'westAfrican'], ['female', 'japanese-w4', 'japanese'], ['male', 'british-m2', 'british']]) {
    const inputs = normaliseInputs({ ...structuredClone(PRESETS.contender), sex, name: `Skin ${faceId}` });
    inputs.look = { ...inputs.look, skinTone: undefined, skinShade: undefined, faceRegion: origin, faceId };
    photo.resetPhotoCasting();
    const cast = photo.photoFaceFor(inputs);
    assert.equal(cast.faceId, faceId);
    photo.resetPhotoCasting();
    // (What the body is painted in is what the head's material is made from.)
    assert.equal(photo.fighterSkin(inputs), cast.skin, faceId);
    // (And it is that face's own tone: the manifest's, within the little a fighter varies about his face.)
    const own = new Color(MANIFEST.faces[faceId].skin); const worn = new Color(cast.skin);
    for (const channel of ['r', 'g', 'b']) assert.ok(Math.abs(own[channel] - worn[channel]) < 0.08, `${faceId} ${channel}: ${cast.skin} against ${MANIFEST.faces[faceId].skin}`);
  }
});

test('head, body, crowd and makeup all read that one colour', () => {
  const render = source('render.js'); const face = source('photoface.js'); const crowd = source('crowdbatch.js');
  // The body: lookOf gives the look its skinColor from fighterSkin, and every body builder takes its skin from lookOf's look.
  assert.match(render, /const skin = look\.skinColor \|\| look\.faceColor \? null : fighterSkin\(inputs, outfitOf\(inputs\)\.faceRegion\);\s*return skin \? \{ \.\.\.look, skinColor: skin \} : look;/);
  for (const builder of ['function detailedView(view, fighter, simple)', 'function crowdView(view, fighter, template)']) {
    const body = render.slice(render.indexOf(builder), render.indexOf(builder) + 400);
    assert.match(body, /const look = lookOf\(body\.inputs\);[\s\S]*const skinColor = skinHex\(look\);/, builder);
  }
  // The head: its material's colour is the cast's skin over the atlas's neutral; makeup is worked from the same.
  assert.match(face, /const skin = new THREE\.Color\(cast\.skin\);/);
  assert.match(face, /makeupValues\(makeup, cast\.skin, photoManifest\.neutral\)/);
  // The crowd's batch keeps each man's own.
  assert.match(crowd, /fighterView\.skinColor/);
});
