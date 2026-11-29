// Page side (tools/headbench/run.mjs SCRIPT OUT.png): the brow under a helmet's peak, close: NAPE_PRESET's man (default
// samurai) wearing each of NAPE_FACES, from in front and below, from three quarters and from the side at the height of
// the eyes; where a head stands through its helmet's brow or its peak it shows here.
(async () => {
  boxer.skipIntro?.(); boxer.closeMenus?.();
  const preset = window.NAPE_PRESET ?? 'samurai'; const faces = window.NAPE_FACES ?? ['westAfrican-m4', 'ethiopian-m2']; const size = 440;
  const views = [[1, 0, -0.45], [0.8, 0.6, -0.1], [0.05, 1, 0]];
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1); renderer.setSize(size * views.length, size * faces.length); renderer.setScissorTest(true);
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x6a7078);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8a7a6a, 1.1));
  const sun = new THREE.DirectionalLight(0xfff2e0, 0.6); scene.add(sun);
  for (let row = 0; row < faces.length; row += 1) {
    const face = faces[row]; const base = boxer.presets[preset].look ?? {};
    boxer.fight([{ preset, sex: /-w[1-4]$/.test(face) ? 'female' : 'male', look: { ...base, skinShade: undefined, skinTone: undefined, faceRegion: face.replace(/-[mw][1-4]$/, ''), faceId: face } }], [{ preset: 'contender' }], { place: 'meadow', seed: 3 });
    boxer.finishBuilding?.(); boxer.finishSkins?.();
    boxer.capture(true); boxer.playFrames(30); await new Promise((resolve) => setTimeout(resolve, 2500)); boxer.playFrames(1); boxer.capture(false); boxer.state.paused = true;
    const view = boxer.state.views[0]; const head = view.head; head.group.updateWorldMatrix(true, false);
    const at = new THREE.Vector3().setFromMatrixPosition(head.group.matrixWorld);
    const forward = new THREE.Vector3(1, 0, 0).transformDirection(head.group.matrixWorld); const left = new THREE.Vector3(0, 0, 1).transformDirection(head.group.matrixWorld);
    const home = view.group.parent; scene.add(view.group);
    views.forEach(([x, z, up], n) => {
      const camera = new THREE.PerspectiveCamera(9, 1, 0.05, 200);
      camera.position.copy(at).addScaledVector(forward, x * 1.5).addScaledVector(left, z * 1.5); camera.position.y += up;
      camera.lookAt(at.x + forward.x * 0.04, at.y + 0.01, at.z + forward.z * 0.04); camera.updateMatrixWorld();
      sun.position.copy(at).addScaledVector(forward, x * 2).addScaledVector(left, z * 2); sun.position.y += up * 2; sun.target.position.copy(at); sun.target.updateMatrixWorld();
      const bottom = (faces.length - 1 - row) * size;
      renderer.setViewport(n * size, bottom, size, size); renderer.setScissor(n * size, bottom, size, size); renderer.render(scene, camera);
    });
    (home ?? scene).add(view.group); if (!home) scene.remove(view.group);
  }
  const url = renderer.domElement.toDataURL('image/png'); renderer.dispose();
  return JSON.stringify({ faces, url });
})()
