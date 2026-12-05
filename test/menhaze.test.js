// Men in the open air hazed as the place is (env/air.js envDress, envDressAll, envHazeThrough), and a stage's draw range: a man the
// haze has taken is not drawn (levelmode/visibility.js drawnThroughHaze, a stage's `drawRange`).

import test from 'node:test';
import assert from 'node:assert/strict';
import { ENV } from '../src/env/config.js';
import { ENV_UNIFORMS, envDress, envDressAll, envHazeThrough } from '../src/env/air.js';
import { P } from '../src/body.js';
import { drawnThroughHaze, hazedMen, VISIBILITY } from '../src/levelmode/visibility.js';
import { PY_NIGHT } from '../src/places/pyongyang.js';
import { PYONGYANG_NIGHT } from '../src/levelmode/stages/pyongyang-night.js';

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

test('the draw range: a man is drawn while the haze leaves him the share, farther as he is lit, never popping', () => {
  const { share, litGain } = VISIBILITY.haze;
  assert.equal(share, 0.03);
  const drawn = (distance, light = 0, y = 1.7) => drawnThroughHaze({ distance, eyeY: EYE, y, light }, NIGHT);
  // The first distance (to 5 cm) he is no longer drawn at.
  const cut = (light, y = 1.7) => {
    let distance = 0;
    while (drawn(distance, light, y)) distance += 0.05;
    return distance;
  };
  assert.ok(drawn(12) && !drawn(25), 'drawn at 12 m, not at 25 m');
  const dark = cut(0);
  const lit = cut(1);
  // (Read at his head, the part of him the haze takes least: 21 m in the night's 16 m of visibility thinning over 4.5 m.)
  assert.ok(dark > 18 && dark < 24, `dark: ${dark}`);
  assert.ok(lit > dark, 'a lit man is drawn farther');
  // (By the light on him, and bounded: fully lit, his own light is 1 + litGain times a dark man's, so the haze needs that many
  // times less of him to hide him: ln(1 + litGain) / extinction metres more.)
  const extinction = NIGHT.rayleigh + NIGHT.extinction * Math.exp(-((EYE + 1.7) / 2) / NIGHT.height);
  assert.ok(Math.abs(lit - dark - Math.log(1 + litGain) / extinction) < 0.5, `${lit} - ${dark}`);
  assert.ok(cut(0.5) > dark && cut(0.5) < lit);
  // Where he stops being drawn the haze has left less than the share of a dark man's light: he does not pop.
  for (const light of [0, 0.5, 1]) {
    const at = cut(light);
    assert.ok(envHazeThrough(NIGHT, at, EYE, 1.7) * (1 + litGain * light) < share);
  }
  // Higher up the haze is thinner: a man on a wall's walk is drawn farther than one in the street.
  assert.ok(cut(0, 6) > dark);
  // A clear day's haze (30 km) leaves a man drawn across any field.
  assert.ok(drawnThroughHaze({ distance: 2000, eyeY: EYE, y: 1.7, light: 0 }, { extinction: ENV.air.koschmieder / 30000, rayleigh: NIGHT.rayleigh, height: 900 }));
});

test('each frame: the man played is never hidden, however far; the nearest enemy is not spared; a torch-bearer is drawn farther', () => {
  // A man standing with his head at 1.7 m, `away` m down the street from the eye.
  const man = (id, away, more = {}) => {
    const x = new Float64Array(P.head * 3 + 3);
    x[P.head * 3 + 1] = 1.7;
    x[P.head * 3 + 2] = away;
    return { id, x, ...more };
  };
  const fighters = [man(0, 40, { player: true }), man(1, 12), man(2, 24), man(3, 24, { torch: true }), man(4, 60, { dormant: true })];
  const lit = (fighter) => (fighter.torch ? 1 : 0);
  assert.deepEqual([...hazedMen(fighters, [0, EYE, 0], NIGHT, lit)], [2]);
  // (No open air, no haze: nobody.)
  assert.equal(hazedMen(fighters, [0, EYE, 0], null, lit).size, 0);
});

test('the night asks for the draw range', () => {
  assert.equal(PYONGYANG_NIGHT.drawRange, true);
});
