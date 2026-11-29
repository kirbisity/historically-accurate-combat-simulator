// Reference faces in the game itself (the bundled page), for likeness and for finding faults: each named face (a
// catalogue id) worn by a contender of that face's origin (so the body is in the face's skin), its head drawn by a second renderer from the head the fight built, at a portrait
// lens (24 cm of head from 1.5 m; the photographs are portraits; the game's own close-up, the customiser's stage, is
// 30 degrees from about a metre) under a soft light from the camera's side, the lids as the photograph has them.
//
//   node tools/headbench/heads.mjs OUT.png SIZE KINDS faceId [faceId ...]
//
// KINDS, comma separated, a tile each: front, quarter, profile (as the game draws the head, hair and all);
// plain (the bare shape from the front); quarter-fine0 (three quarters without the face's own normal map),
// quarter-relief0 (without the base's relief map either), quarter-plain (the bare shape); gain0, gain1, gain2
// (the front with the face's own normal map at that strength); body-front, body-quarter, body-profile (the head on its
// body under this bench's light, 42 cm of it: the neck's join is judged there; with body-front the answer carries the
// drawn colours of cheek, chin, neck and upper chest). The answer printed: each head's lid at rest, and the
// page's errors. BEARD=beard (or longBeard, mustache, handlebar, stubble: the game's own keys, face.js; any other key grows nothing) in the environment gives the men that beard;
// MAKEUP=<a look of facecustom/makeup.js> makes each a made face that wears its reference face with that makeup;
// HAIRS=a,b,... gives the faces those hair styles in turn (hairmass.js's keys; else a bun and a clean short cut).
// FRAMES=n steps the fight exactly n frames before the pictures (the same pose every run).
// PRESET=<a fighter preset> dresses each as that preset (its helmet and hair kept: the body tiles show the headgear on the face's head).
import { writeFileSync } from 'node:fs';
import { openPage } from './cdp.mjs';
const [out, sizeText, kindsText, ...faces] = process.argv.slice(2);
const page = await openPage();
if (!(await page.game())) { console.log('the game did not come up; errors:', JSON.stringify(page.errors.slice(0, 6))); await page.close(); process.exit(1); }
const result = await page.evaluate(`(async () => {
  boxer.skipIntro?.(); boxer.closeMenus?.();
  const process_preset = ${JSON.stringify(process.env.PRESET ?? 'contender')}; const base = boxer.presets[process_preset].look ?? {}; const geared = process_preset !== 'contender';
  const process_hairs = ${JSON.stringify((process.env.HAIRS ?? '').split(',').filter(Boolean))}; const process_frames = ${Number(process.env.FRAMES ?? 0)}; const process_beard = ${JSON.stringify(process.env.BEARD ?? 'none')}; const process_makeup = ${JSON.stringify(process.env.MAKEUP ?? null)};
  const faces = ${JSON.stringify(faces)}; const kinds = ${JSON.stringify(kindsText.split(','))}; const size = ${Number(sizeText)};
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1); renderer.setSize(size * kinds.length, size * faces.length); renderer.setScissorTest(true);
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x6a7078);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x554433, 0.9));
  const sun = new THREE.DirectionalLight(0xfff2e0, 0.7); scene.add(sun);
  const camera = new THREE.PerspectiveCamera(9.15, 1, 0.01, 10);
  const plain = new THREE.MeshStandardMaterial({ color: 0xb9a79a, roughness: 0.85 });
  const info = [];
  for (let row = 0; row < faces.length; row += 1) {
    const sex = /-w[1-4]$/.test(faces[row]) ? 'female' : 'male';
    boxer.fight([{ preset: process_preset, name: 'Face ' + faces[row], sex, look: { ...base, skinShade: undefined, skinTone: undefined, ...(geared ? {} : { hairStyle: process_hairs[row] ?? (sex === 'female' ? 'bun' : 'cleanShort') }), facialHair: process_beard, faceRegion: faces[row].replace(/-[mw][1-4]$/, ''), faceId: faces[row], ...(process_makeup ? { faceCustom: { sex, photo: faces[row], makeup: process_makeup } } : {}) } }], [{ preset: 'contender' }], { place: 'meadow', seed: 3 });
    boxer.finishBuilding?.(); boxer.finishSkins?.();
    // (Not paused from the start: the body is painted in the face's skin over the fight's first frames, and a fight
    // paused at once shows a head on a body still in its kit's skin.)
    // (FRAMES=n: the fight stepped exactly n frames instead, the same pose every run, for before-and-after pictures of the
    // body under the head; the maps still given their time to come.)
    if (process_frames) { boxer.capture(true); boxer.playFrames(process_frames); await new Promise((resolve) => setTimeout(resolve, 2500)); boxer.playFrames(1); boxer.capture(false); } else await new Promise((resolve) => setTimeout(resolve, 4500));
    boxer.state.paused = true;
    // (On the body first, while the head is still the fight's: the whole fighter under this bench's light, and in the
    // front view the drawn colour of four patches down him: cheek, chin, neck, upper chest.)
    const patches = {};
    {
      const fighterView = boxer.state.views[0]; const head = fighterView.head; head.group.updateWorldMatrix(true, false);
      const lid = head.shell.mesh.material.userData.lid; if (lid) lid.value = 0;
      const at = new THREE.Vector3().setFromMatrixPosition(head.group.matrixWorld);
      const forward = new THREE.Vector3(1, 0, 0).transformDirection(head.group.matrixWorld); const left = new THREE.Vector3(0, 0, 1).transformDirection(head.group.matrixWorld);
      const wide = new THREE.PerspectiveCamera(16, 1, 0.05, 200);
      const home = fighterView.group.parent; scene.add(fighterView.group);
      const gl = renderer.getContext();
      kinds.forEach((kind, tile) => {
        const [view, how] = kind.split('-');
        if (view !== 'body') return;
        const [x, z] = how === 'quarter' ? [0.8, 0.6] : how === 'profile' ? [0.02, 1] : [1, 0];
        wide.position.copy(at).addScaledVector(forward, x * 1.5).addScaledVector(left, z * 1.5); wide.position.y -= 0.05;
        wide.lookAt(at.x, at.y - 0.06, at.z); wide.updateMatrixWorld();
        sun.position.copy(at).addScaledVector(forward, x * 2 + 0.5).addScaledVector(left, z * 2); sun.position.y += 1.2; sun.target.position.copy(at); sun.target.updateMatrixWorld();
        const leftEdge = tile * size; const bottom = (faces.length - 1 - row) * size;
        renderer.setViewport(leftEdge, bottom, size, size); renderer.setScissor(leftEdge, bottom, size, size);
        renderer.render(scene, wide);
        if (how !== 'front') return;
        const read = (into) => {
          for (const [name, across, down] of [['cheek', 0.035, 0.03], ['jaw', 0.03, 0.075], ['chin', 0, 0.092], ['underJaw', 0.045, 0.098], ['upperNeck', 0.045, 0.122], ['neck', 0, 0.15], ['chest', 0, 0.25]]) {
            const point = at.clone().addScaledVector(left, across).addScaledVector(forward, 0.06); point.y -= down; point.project(wide);
            const px = Math.round(leftEdge + (point.x * 0.5 + 0.5) * size); const py = Math.round(bottom + (point.y * 0.5 + 0.5) * size);
            const bytes = new Uint8Array(9 * 9 * 4); gl.readPixels(px - 4, py - 4, 9, 9, gl.RGBA, gl.UNSIGNED_BYTE, bytes);
            into[name] = [0, 1, 2].map((c) => Math.round(bytes.filter((_, i) => i % 4 === c).reduce((sum, v) => sum + v, 0) / 81));
          }
        };
        read(patches);
        // (And the same with the face's map a flat neutral and no relief: the head in the body's plain skin, shaded as it
        // is. What differs between the two is the map's doing; what differs between patches in this one is the light's.)
        // (A face wholly hidden by its helmet, a great helm or a bascinet, is given the drawn head, not a photo head: no scalp uniforms.)
        const skinMaterial = head.shell.mesh.material; const uniformsNow = skinMaterial.userData.scalp ?? {}; uniformsNow.faceFineGain ??= { value: 0 };
        const kept = [skinMaterial.map, uniformsNow.faceFineGain.value, skinMaterial.normalScale.x];
        const neutral = new THREE.DataTexture(new Uint8Array(4).fill(Math.round(0.45 * 255)), 1, 1, THREE.RGBAFormat); neutral.needsUpdate = true;
        skinMaterial.map = neutral; uniformsNow.faceFineGain.value = 0; skinMaterial.normalScale.set(0, 0);
        renderer.render(scene, wide); patches.flat = {}; read(patches.flat);
        skinMaterial.map = kept[0]; uniformsNow.faceFineGain.value = kept[1]; skinMaterial.normalScale.set(kept[2], kept[2]);
        renderer.render(scene, wide);
      });
      (home ?? scene).add(fighterView.group); if (!home) scene.remove(fighterView.group);
      sun.target.position.set(0, 0, 0); sun.target.updateMatrixWorld();
    }
    const head = boxer.state.views[0].head; const mesh = head.shell.mesh; const painted = mesh.material; const uniforms = painted.userData.scalp ?? {}; uniforms.faceFineGain ??= { value: 0 };
    info.push({ face: faces[row], worn: painted.userData.photoFace ?? null, lid: painted.userData.lid?.value ?? null, patches });
    if (painted.userData.lid) painted.userData.lid.value = 0;
    if (mesh.geometry.userData.headLod) mesh.geometry.setIndex(mesh.geometry.userData.headLod.near);
    mesh.onBeforeRender = () => {};
    scene.add(head.group); head.group.matrixAutoUpdate = false; head.group.matrix.identity(); head.group.matrixWorldNeedsUpdate = true;
    const fine = uniforms.faceFineGain.value; const relief = painted.normalScale.x;
    kinds.forEach((kind, tile) => {
      const [view, how = ''] = kind.split('-');
      if (view === 'body') return;
      const [x, z] = view === 'quarter' ? [0.8, 0.6] : view === 'profile' ? [0.02, 1] : [1, 0];
      const bare = view === 'plain' || how === 'plain';
      head.group.traverse((node) => { if (node.isMesh && node !== mesh) { if (!('shown' in node.userData)) node.userData.shown = node.visible; node.visible = !bare && node.userData.shown; } });
      mesh.material = bare ? plain : painted;
      uniforms.faceFineGain.value = /^gain/.test(view) ? Number(view.slice(4)) : how === 'fine0' || how === 'relief0' ? 0 : fine;
      painted.normalScale.set(how === 'relief0' ? 0 : relief, how === 'relief0' ? 0 : relief);
      camera.position.set(x * 1.5, -0.012, z * 1.5); camera.lookAt(0, -0.017, 0); sun.position.set(x * 2 + 0.5, 1.2, z * 2);
      const left = tile * size; const bottom = (faces.length - 1 - row) * size;
      renderer.setViewport(left, bottom, size, size); renderer.setScissor(left, bottom, size, size);
      renderer.render(scene, camera);
    });
    mesh.material = painted; uniforms.faceFineGain.value = fine; painted.normalScale.set(relief, relief); scene.remove(head.group);
  }
  return JSON.stringify({ info, url: renderer.domElement.toDataURL('image/png') });
})()`);
const { info, url } = JSON.parse(result);
writeFileSync(out, Buffer.from(url.split(',')[1], 'base64'));
console.log(JSON.stringify(info), 'errors:', JSON.stringify(page.errors.slice(0, 8)));
await page.close();
