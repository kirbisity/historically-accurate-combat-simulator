// Hair on the reference faces' own heads (the bundled page): each face with each style, still and after four seconds
// of a duel, as the game draws it (a second renderer on the fight's own fighter); and measured: every hair vertex over
// the skull (above the ears' level) against the head's own mesh (how far off it the hair stands: least, median, most;
// a negative least is hair sunk in the head), and every swinging node against the same (the solver's head table is an
// envelope of the mesh, so a node inside the mesh by more than a few mm is a table that does not follow the head).
//   node tools/headbench/hair.mjs OUT-PREFIX SIZE STYLES faceId [faceId ...]     (a sheet a face: PREFIX-<face>.png)
// Tiles: close front, close quarter, front, profile, back; then front, profile, back after the duel.
import { writeFileSync } from 'node:fs';
import { openPage } from './cdp.mjs';
const [prefix, sizeText, stylesText, ...faces] = process.argv.slice(2);
const page = await openPage();
if (!(await page.game())) { console.log('the game did not come up; errors:', JSON.stringify(page.errors.slice(0, 6))); await page.close(); process.exit(1); }
for (const face of faces) {
  const result = await page.evaluate(`(async () => {
    boxer.skipIntro?.(); boxer.closeMenus?.();
    const base = boxer.presets.contender.look ?? {}; const face = ${JSON.stringify(face)}; const styles = ${JSON.stringify(stylesText.split(','))}; const size = ${Number(sizeText)};
    const sex = /-w[1-4]$/.test(face) ? 'female' : 'male';
    const tiles = 8;
    const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    renderer.setPixelRatio(1); renderer.setSize(size * tiles, size * styles.length); renderer.setScissorTest(true);
    const scene = new THREE.Scene(); scene.background = new THREE.Color(0x6a7078);
    scene.add(new THREE.HemisphereLight(0xffffff, 0x554433, 0.9));
    const sun = new THREE.DirectionalLight(0xfff2e0, 0.7); scene.add(sun);
    const info = [];
    const measure = (view) => {
      const head = view.head; head.group.updateWorldMatrix(true, true);
      const skin = head.shell.mesh; const p = skin.geometry.attributes.position; const v = new THREE.Vector3();
      const box = new THREE.Box3(); const points = [];
      for (let i = 0; i < p.count; i += 1) { v.fromBufferAttribute(p, i).applyMatrix4(skin.matrixWorld); points.push(v.x, v.y, v.z); box.expandByPoint(v); }
      const up = new THREE.Vector3(0, 1, 0).transformDirection(head.group.matrixWorld); const forward = new THREE.Vector3(1, 0, 0).transformDirection(head.group.matrixWorld); const left = new THREE.Vector3(0, 0, 1).transformDirection(head.group.matrixWorld);
      const centre = new THREE.Vector3().setFromMatrixPosition(head.group.matrixWorld);
      const rows = 46; const columns = 90; const table = new Float32Array(rows * columns);
      const cell = (d) => { const length = d.length(); const y = d.dot(up) / length; return [(Math.asin(Math.max(-1, Math.min(1, y))) / Math.PI + 0.5) * (rows - 1), (Math.atan2(d.dot(left), d.dot(forward)) / (2 * Math.PI) + 0.5) * columns, length, y]; };
      for (let i = 0; i < points.length; i += 3) { const [row, column, length] = cell(v.set(points[i], points[i + 1], points[i + 2]).sub(centre)); for (const r of [Math.floor(row), Math.floor(row) + 1]) for (const c of [Math.floor(column), Math.floor(column) + 1]) { const k = Math.min(rows - 1, r) * columns + (c % columns + columns) % columns; if (length > table[k]) table[k] = length; } }
      const gapOf = (d) => { const [row, column, length, y] = cell(d); return y > 0.1 ? length - table[Math.min(rows - 1, Math.round(row)) * columns + (Math.round(column) % columns + columns) % columns] : null; };
      const gaps = [];
      head.group.traverse((node) => { if (!node.isMesh || !node.userData.photoHair || !node.visible) return; const q = node.geometry.attributes.position; for (let i = 0; i < q.count; i += 1) { const gap = gapOf(v.fromBufferAttribute(q, i).applyMatrix4(node.matrixWorld).sub(centre)); if (gap !== null) gaps.push(gap); } });
      gaps.sort((a, b) => a - b);
      const nodes = [];
      for (const chain of head.hairSwing?.chains ?? []) { if (chain.shell) continue; for (let k = 0; k < chain.count; k += 1) { const gap = gapOf(v.set(chain.world[k * 3], chain.world[k * 3 + 1], chain.world[k * 3 + 2]).sub(centre)); if (gap !== null) nodes.push(gap); } }
      nodes.sort((a, b) => a - b);
      const mm = (x) => (x === undefined ? null : Math.round(x * 10000) / 10);
      return { hairMm: { count: gaps.length, least: mm(gaps[0]), p05: mm(gaps[Math.floor(gaps.length * 0.05)]), median: mm(gaps[gaps.length >> 1]), most: mm(gaps[gaps.length - 1]) }, nodesMm: { count: nodes.length, least: mm(nodes[0]), median: mm(nodes[nodes.length >> 1]) }, headWidthMm: mm(box.max.clone().sub(box.min).dot(new THREE.Vector3(Math.abs(left.x), Math.abs(left.y), Math.abs(left.z)))) };
    };
    const draw = (view, row, first, kinds) => {
      const head = view.head; head.group.updateWorldMatrix(true, false);
      const at = new THREE.Vector3().setFromMatrixPosition(head.group.matrixWorld);
      const forward = new THREE.Vector3(1, 0, 0).transformDirection(head.group.matrixWorld); const left = new THREE.Vector3(0, 0, 1).transformDirection(head.group.matrixWorld);
      const home = view.group.parent; scene.add(view.group);
      kinds.forEach(([x, z, lens, drop], n) => {
        const camera = new THREE.PerspectiveCamera(lens, 1, 0.05, 200);
        camera.position.copy(at).addScaledVector(forward, x * 1.5).addScaledVector(left, z * 1.5); camera.position.y -= drop * 0.5;
        camera.lookAt(at.x, at.y - drop, at.z); camera.updateMatrixWorld();
        sun.position.copy(at).addScaledVector(forward, x * 2 + 0.5).addScaledVector(left, z * 2); sun.position.y += 1.2; sun.target.position.copy(at); sun.target.updateMatrixWorld();
        const edge = (first + n) * size; const bottom = (styles.length - 1 - row) * size;
        renderer.setViewport(edge, bottom, size, size); renderer.setScissor(edge, bottom, size, size);
        renderer.render(scene, camera);
      });
      (home ?? scene).add(view.group); if (!home) scene.remove(view.group);
    };
    const wide = [[1, 0, 26, 0.16], [0.02, 1, 26, 0.16], [-1, 0.02, 26, 0.16]];
    for (let row = 0; row < styles.length; row += 1) {
      boxer.fight([{ preset: 'contender', name: face + ' ' + styles[row], sex, look: { ...base, skinShade: undefined, skinTone: undefined, hairStyle: styles[row], faceRegion: face.replace(/-[mw][1-4]$/, ''), faceId: face } }], [{ preset: 'contender' }], { place: 'meadow', seed: 3 });
      boxer.finishBuilding?.(); boxer.finishSkins?.();
      await new Promise((resolve) => setTimeout(resolve, 4500));
      boxer.state.paused = true;
      const view = boxer.state.views[0];
      const still = measure(view);
      draw(view, row, 0, [[1, 0, 11, 0.02], [0.8, 0.6, 11, 0.02], ...wide]);
      boxer.state.paused = false; boxer.capture?.(true); boxer.playFrames(240); boxer.capture?.(false); boxer.state.paused = true;
      const after = measure(view);
      draw(view, row, 5, wide);
      info.push({ face, style: styles[row], worn: view.head.shell.mesh.material.userData.photoFace ?? null, chains: view.head.hairSwing?.chains.length ?? 0, still, after, state: boxer.state.world.fighters.map((f) => f.state).join(',') });
      boxer.state.paused = false;
    }
    const url = renderer.domElement.toDataURL('image/png'); renderer.dispose();
    return JSON.stringify({ info, url });
  })()`);
  const { info, url } = JSON.parse(result);
  writeFileSync(`${prefix}-${face}.png`, Buffer.from(url.split(',')[1], 'base64'));
  for (const line of info) console.log(JSON.stringify(line));
}
console.log('errors:', JSON.stringify(page.errors.slice(0, 8)));
await page.close();
