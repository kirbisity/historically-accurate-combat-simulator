// Page side (tools/headbench/run.mjs SCRIPT OUT.jpg): the fight's expressions on dealt photo faces (no made face: the
// heads every fighter is given). Each face of window.EXPR_FACES (default three men and three women of different
// origins) in each state of window.EXPR_STATES (default calm, fury, fear, shout, pain at the most the game's driver
// asks, faceexpr.js FACE_EXPRESSION.most, and a blink; a state is [name, weights, lid 0..1, gaze [x, y]]), from the front and from three quarters; one row a face. The
// weights are forced as jaw.js forces them (the view's `expression` held to ours, the frame's own driver handing them
// to the head). Measured on the head's own mesh for each state: whether the head took the weights, the most any point
// moved (mm), how far the lips parted at the middle (mm) and what the head's `mouthOpen` came to; and the cost of one
// change of weights on one head (ms: the blend and the mesh's rewrite, averaged over a hundred).
(async () => {
  boxer.skipIntro?.(); boxer.closeMenus?.();
  const faces = window.EXPR_FACES ?? ['british-m2', 'westAfrican-m1', 'japanese-m2', 'thai-w1', 'mexican-w4', 'westAfrican-w4'];
  const size = window.EXPR_SIZE ?? 230;
  const most = { fury: 0.6, fear: 0.55, shout: 0.8, pain: 0.55 };
  const states = window.EXPR_STATES ?? [['calm', { calm: 1 }], ['fury', { fury: most.fury }], ['fear', { fear: most.fear, fearParts: true }], ['shout', { shout: most.shout }], ['pain', { pain: most.pain }], ['blink', { calm: 1 }, 1]];
  // (Front, and three quarters: forward and to his left.)
  const views = window.EXPR_VIEWS ?? [[1, 0, 0], [0.75, 0.66, 0]];
  const distance = window.EXPR_DISTANCE ?? 1.5; const fov = window.EXPR_FOV ?? 10;
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1); renderer.setSize(size * views.length * states.length, size * faces.length); renderer.setScissorTest(true);
  renderer.outputEncoding = boxer.renderer?.outputEncoding ?? renderer.outputEncoding;
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x6a7078);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x554433, 0.9));
  const sun = new THREE.DirectionalLight(0xfff2e0, 0.7); scene.add(sun);
  const info = [];
  // (window.EXPR_LOD 'far' or 'near': every head drawn from that set of triangles, face.js HEAD_LOD.force; the unbundled page only.)
  const lod = window.EXPR_LOD ? (await import('/src/face.js')).HEAD_LOD : null; if (lod) lod.force = window.EXPR_LOD;
  for (let row = 0; row < faces.length; row += 1) {
    const face = faces[row]; const sex = /-w[1-4]$/.test(face) ? 'female' : 'male'; const base = boxer.presets.contender.look ?? {};
    boxer.fight([{ preset: 'contender', sex, look: { ...base, skinShade: undefined, skinTone: undefined, hairStyle: 'buzz', faceRegion: face.replace(/-[mw][1-4]$/, ''), faceId: face, ...(window.EXPR_LOOK ?? {}) } }], [{ preset: 'contender' }], { place: 'meadow', seed: 3 });
    boxer.finishBuilding?.(); boxer.finishSkins?.();
    boxer.capture(true); boxer.playFrames(60); await new Promise((resolve) => setTimeout(resolve, 2500)); boxer.playFrames(1); boxer.state.paused = true;
    const view = boxer.state.views[0]; const head = view.head; const mesh = head.shell.mesh;
    const draw = (first) => {
      head.group.updateWorldMatrix(true, false);
      const at = new THREE.Vector3().setFromMatrixPosition(head.group.matrixWorld);
      const forward = new THREE.Vector3(1, 0, 0).transformDirection(head.group.matrixWorld); const left = new THREE.Vector3(0, 0, 1).transformDirection(head.group.matrixWorld);
      const home = view.group.parent; scene.add(view.group);
      views.forEach(([x, z, up], n) => {
        const camera = new THREE.PerspectiveCamera(fov, 1, 0.05, 200);
        camera.position.copy(at).addScaledVector(forward, x * distance).addScaledVector(left, z * distance); camera.position.y += up - 0.02;
        camera.lookAt(at.x, at.y - 0.02, at.z); camera.updateMatrixWorld();
        sun.position.copy(at).addScaledVector(forward, 2).addScaledVector(left, 0.8); sun.position.y += 1.2; sun.target.position.copy(at); sun.target.updateMatrixWorld();
        const edge = (first + n) * size; const bottom = (faces.length - 1 - row) * size;
        renderer.setViewport(edge, bottom, size, size); renderer.setScissor(edge, bottom, size, size); renderer.render(scene, camera);
      });
      (home ?? scene).add(view.group); if (!home) scene.remove(view.group);
    };
    const count = mesh.geometry.attributes.position.count;
    const grid = head.grid ?? null;
    const entry = { face, made: Boolean(head.faceCustom), states: {} };
    states.forEach(([name, weights, blink = 0, gaze = [0, 0]], n) => {
      // (The frame's own driver hands the head its weights every frame, render.js: the view's `expression` held to ours.
      // The page is paused, so nothing eases: a blink is the lid put down itself, and the rig's own brow and
      // mouth, whatever the fight's first second left them at, are put at rest.)
      Object.defineProperty(view, 'expression', { get: () => weights, set() {}, configurable: true });
      if (head.face) { head.face.blinking = blink ? 9 : 0; head.face.lid = blink; head.face.blinkIn = 99; head.face.gaze = gaze; head.face.gazeIn = 99; head.face.brow = 0; head.face.mouth = 0; }
      boxer.playFrames(3);
      const extra = head.shell.extra; let far = 0;
      if (extra) for (let i = 0; i < count; i += 1) far = Math.max(far, Math.hypot(extra[i * 3], extra[i * 3 + 1], extra[i * 3 + 2]) * 1000);
      entry.states[name] = { movedMm: +far.toFixed(1), mouthOpen: +(head.mouthOpen?.() ?? 0).toFixed(3), lid: +(head.face?.lid ?? 0).toFixed(2) };
      draw(n * views.length);
    });
    // One change of weights on this head: the blend, and the mesh written again (soft.js update).
    if (head.setExpression) {
      const a = { fury: 0.3, shout: 0.5, frown: 0.05 }; const b = { fury: 0.31, shout: 0.2, pain: 0.2, smirk: 0.05 };
      const before = performance.now(); let took = 0;
      for (let k = 0; k < 100; k += 1) { if (head.setExpression(k % 2 ? a : b)) took += 1; head.shell.update(0); }
      entry.msPerChange = +((performance.now() - before) / 100).toFixed(3); entry.changesTaken = took;
      const still = performance.now();
      for (let k = 0; k < 1000; k += 1) { head.setExpression(a); head.shell.update(0); }
      entry.msUnchanged = +((performance.now() - still) / 1000).toFixed(4);
    }
    entry.points = count; entry.grid = grid ? `${grid.rowCount}x${grid.stride}` : null;
    info.push(entry);
    delete view.expression; boxer.capture(false);
  }
  if (lod) lod.force = null;
  const url = renderer.domElement.toDataURL('image/jpeg', window.EXPR_QUALITY ?? 0.86); renderer.dispose();
  return JSON.stringify({ info, columns: states.map((state) => state[0]), url });
})()
