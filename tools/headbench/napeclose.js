// Page side (tools/headbench/run.mjs SCRIPT OUT.png): the nape and the jaw's angle close up on the fight's own fighter,
// 90 frames in (the same pose every run), from behind-left, the side and three quarters behind; each view twice: as
// drawn, and with the head's own skin tinted red and its hair hidden, so what is head (its wall and the skirt under its
// jaw line) and what is the body's neck can be told apart along the join. window.NAPE_FACES names the faces (default two
// narrow-skulled men and a wide one), window.NAPE_PRESET the fighter preset whose body they are on (default contender):
// run.mjs takes them as NAPE_FACES=a,b and NAPE_PRESET=name in the environment.
(async () => {
  boxer.skipIntro?.(); boxer.closeMenus?.();
  const faces = window.NAPE_FACES ?? ['westAfrican-m1', 'british-m2', 'ethiopian-m2']; const size = 420;
  const views = [[-0.75, 0.66], [0.02, 1], [-0.35, 0.94]];
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1); renderer.setSize(size * views.length * 2, size * faces.length); renderer.setScissorTest(true);
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x6a7078);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x554433, 0.9));
  const sun = new THREE.DirectionalLight(0xfff2e0, 0.7); scene.add(sun);
  for (let row = 0; row < faces.length; row += 1) {
    const face = faces[row]; const base = boxer.presets[window.NAPE_PRESET ?? 'contender'].look ?? {};
    boxer.fight([{ preset: window.NAPE_PRESET ?? 'contender', sex: /-w[1-4]$/.test(face) ? 'female' : 'male', look: { ...base, skinShade: undefined, skinTone: undefined, hairStyle: 'buzz', faceRegion: face.replace(/-[mw][1-4]$/, ''), faceId: face } }], [{ preset: 'contender' }], { place: 'meadow', seed: 3 });
    boxer.finishBuilding?.(); boxer.finishSkins?.();
    boxer.capture(true); boxer.playFrames(90); await new Promise((resolve) => setTimeout(resolve, 2500)); boxer.playFrames(1); boxer.capture(false); boxer.state.paused = true;
    const view = boxer.state.views[0]; const head = view.head; head.group.updateWorldMatrix(true, false);
    const at = new THREE.Vector3().setFromMatrixPosition(head.group.matrixWorld);
    const forward = new THREE.Vector3(1, 0, 0).transformDirection(head.group.matrixWorld); const left = new THREE.Vector3(0, 0, 1).transformDirection(head.group.matrixWorld);
    const home = view.group.parent; scene.add(view.group);
    const material = head.shell.mesh.material; const kept = material.color.clone();
    for (const tinted of [0, 1]) {
      if (tinted) { material.color.setRGB(kept.r * 1.6, kept.g * 0.45, kept.b * 0.45); head.group.traverse((node) => { if (node.userData.photoHair) { node.userData.was = node.visible; node.visible = false; } }); }
      views.forEach(([x, z], n) => {
        const camera = new THREE.PerspectiveCamera(8, 1, 0.05, 200);
        camera.position.copy(at).addScaledVector(forward, x * 1.5).addScaledVector(left, z * 1.5); camera.position.y -= 0.02;
        camera.lookAt(at.x - forward.x * 0.03, at.y - 0.085, at.z - forward.z * 0.03); camera.updateMatrixWorld();
        sun.position.copy(at).addScaledVector(forward, x * 2).addScaledVector(left, z * 2); sun.position.y += 1.2; sun.target.position.copy(at); sun.target.updateMatrixWorld();
        const edge = (tinted * views.length + n) * size; const bottom = (faces.length - 1 - row) * size;
        renderer.setViewport(edge, bottom, size, size); renderer.setScissor(edge, bottom, size, size); renderer.render(scene, camera);
      });
    }
    material.color.copy(kept); head.group.traverse((node) => { if (node.userData.photoHair) node.visible = node.userData.was ?? node.visible; });
    (home ?? scene).add(view.group); if (!home) scene.remove(view.group);
  }
  const url = renderer.domElement.toDataURL('image/png'); renderer.dispose();
  return JSON.stringify({ faces, url });
})()
