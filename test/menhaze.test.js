// Men in the open air hazed as the place is (env/air.js envDress, envDressAll, envHazeThrough).

import test from 'node:test';
import assert from 'node:assert/strict';
import { ENV } from '../src/env/config.js';
import { ENV_UNIFORMS, envDress, envDressAll, envHazeThrough } from '../src/env/air.js';
import { PY_NIGHT } from '../src/places/pyongyang.js';

// The Last Night's haze (places/pyongyang.js PY_NIGHT: 16 m of visibility thinning over 4.5 m), as the open air works it.
const NIGHT = { extinction: ENV.air.koschmieder / PY_NIGHT.visibility, rayleigh: ENV.air.rayleighPerMetre[1], height: PY_NIGHT.hazeHeight };
const EYE = 1.65;

// A stand-in for a three material: its kind, the renderer's fog on, the default hook and key (r128: the hook's own source).
function material(kind = 'isMeshStandardMaterial', extra = {}) {
  const made = { [kind]: true, fog: true, userData: {}, onBeforeCompile() {}, needsUpdate: false, ...extra };
  made.customProgramCacheKey = () => made.onBeforeCompile.toString();
  return made;
}
// A program's sources as r128's standard material has them, at the parts the patches look for.
const SHADER = () => ({
  uniforms: {},
  vertexShader: 'void main() {\n#include <begin_vertex>\n#include <project_vertex>\n#include <fog_vertex>\n}',
  fragmentShader: 'void main() {\n#include <normal_fragment_maps>\n#include <emissivemap_fragment>\n#include <tonemapping_fragment>\n#include <encodings_fragment>\n#include <fog_fragment>\n}',
});
// (The open air's uniforms taken as made: their values are the renderer's, and none is read here.)
ENV_UNIFORMS.uEnvSunDir.value ??= {};
const compiled = (made) => {
  const shader = SHADER();
  made.onBeforeCompile(shader, null);
  return shader;
};
const HAZE = 'if ( uEnvOn > 0.5 ) gl_FragColor.rgb = envHazeGrain( gl_FragColor.rgb, cameraPosition, vEnvWorld, envGrain( gl_FragCoord.xy ) );\n#include <tonemapping_fragment>';
const count = (text, part) => text.split(part).length - 1;

test('a man\'s materials take the haze the land takes, before the curve, the renderer\'s fog only with the open air off', () => {
  const wall = envDress(material('isMeshLambertMaterial'));
  // A man's skin, his outline (basic) and his kit in a batch, as the open air finds them in the scene.
  const skin = material();
  const ink = material('isMeshBasicMaterial');
  const kit = material('isMeshLambertMaterial');
  const scene = { children: [{ material: skin, children: [{ material: ink, children: [] }] }, { material: kit, children: [] }] };
  envDressAll(scene);
  const wallShader = compiled(wall).fragmentShader;
  for (const man of [skin, ink, kit]) {
    const fragment = compiled(man).fragmentShader;
    assert.equal(count(fragment, HAZE), 1, 'hazed once, before the tone curve');
    assert.ok(fragment.indexOf('envHazeGrain(') < fragment.indexOf('#include <tonemapping_fragment>'));
    assert.match(fragment, /if \( uEnvOn < 0\.5 \) \{\n#include <fog_fragment>\n\}/);
    assert.ok(wallShader.includes(HAZE), 'the same haze as the wall\'s');
  }
});

test('the sweep leaves the place, a material of its own haze, an unfogged one, a shader, and dresses each once', () => {
  const place = { material: material(), children: [] };
  const own = material('isMeshStandardMaterial', { userData: { envOwn: true } });
  const glow = material('isMeshBasicMaterial', { fog: false });
  const shader = { isShaderMaterial: true, fog: true, userData: {}, onBeforeCompile() {}, customProgramCacheKey: () => 'x' };
  const man = material();
  const scene = { children: [place, { material: [own, glow, shader, man], children: [] }] };
  envDressAll(scene, place);
  envDressAll(scene, place);
  assert.equal(place.material.needsUpdate, false);
  for (const left of [own, glow]) assert.equal(left.needsUpdate, false);
  assert.equal(count(compiled(man).fragmentShader, HAZE), 1);
  // (A copy of a man's material made without his hooks, which carries his userData, is dressed again: the hook is the mark.)
  const copy = material('isMeshStandardMaterial', { userData: { ...man.userData } });
  envDressAll({ children: [{ material: copy, children: [] }] });
  assert.equal(count(compiled(copy).fragmentShader, HAZE), 1);
});

test('a hazed man baked still under snow takes the snow alone; a material whose own patch took the fog over is left to it', () => {
  const man = envDress(material());
  const still = material('isMeshStandardMaterial', { onBeforeCompile: man.onBeforeCompile });
  const laid = { value: 1 };
  envDress(still, { snow: laid });
  const fragment = compiled(still).fragmentShader;
  assert.equal(count(fragment, HAZE), 1);
  assert.ok(fragment.includes('float envSnow'), 'the snow lies on him');
  assert.ok(compiled(still).vertexShader.includes('attribute float envBare'));
  assert.notEqual(still.customProgramCacheKey(), man.customProgramCacheKey());
  const own = material('isMeshStandardMaterial', { onBeforeCompile: (shader) => { shader.fragmentShader = shader.fragmentShader.replace('#include <fog_fragment>', '/* its own fog */'); } });
  envDress(own);
  assert.equal(count(compiled(own).fragmentShader, HAZE), 0);
});

test('the haze through a sight line, on the processor: its closed form against the haze summed along the line', () => {
  for (const [distance, from, to] of [[15, EYE, 1.3], [20, EYE, 0], [8, 0.2, 3], [12, EYE, EYE]]) {
    const steps = 4000;
    let depth = 0;
    for (let k = 0; k < steps; k += 1) {
      const y = from + ((to - from) * (k + 0.5)) / steps;
      depth += (NIGHT.rayleigh + NIGHT.extinction * Math.exp(-y / NIGHT.height)) * (distance / steps);
    }
    assert.ok(Math.abs(envHazeThrough(NIGHT, distance, from, to) - Math.exp(-depth)) < 1e-4, `${distance} m`);
  }
});

test('the night: a man shows as much of his own colour as a wall at the same distance and height (within 3 points)', () => {
  // (The renderer's fog the men had: exponential squared, matched to the haze at ENV.air.fogMatch m.)
  const fogged = (distance) => Math.exp(-(NIGHT.extinction / ENV.air.fogMatch) * distance * distance);
  const rows = [];
  for (const distance of [5, 10, 15, 20]) {
    const wall = envHazeThrough(NIGHT, distance, EYE, 1.3);
    const man = envHazeThrough(NIGHT, distance, EYE, 1.3);
    rows.push([distance, +(100 * man).toFixed(1), +(100 * wall).toFixed(1), +(100 * fogged(distance)).toFixed(1)]);
    assert.ok(Math.abs(man - wall) <= 0.03, `${distance} m: ${man} against ${wall}`);
  }
  // (At 15 m the wall shows 7 % of itself, where the renderer's fog left a man a quarter.)
  assert.ok(rows[2][2] < 8 && rows[2][3] > 20, JSON.stringify(rows));
});
