// Page side (tools/headbench/run.mjs SCRIPT OUT.png): the open jaw on made faces (a made face wears its reference
// face and has expressions; a shout opens the jaw furthest). Each face (NAPE_FACES, default a man and a woman) at rest
// and shouting at the most the game's driver asks (faceexpr.js FACE_EXPRESSION.most: 0.8; window.JAW_WEIGHTS for other
// weights, as { shout: 1, jawOpen: 1 }, far more than the game asks), from three quarters, the side and from below in front (where a skirt that did not follow would show the
// neck's top or a tear under the chin); and measured on the head's own mesh: how far the shout moves the chin, the
// points of the jaw line's ring under it and the skirt's rows below them (a skirt that follows moves as its rim does),
// and the longest edge of the skirt's triangles shouting against at rest (a tear is an edge stretched many times over).
(async () => {
  boxer.skipIntro?.(); boxer.closeMenus?.();
  const faces = window.NAPE_FACES ?? ['british-m2', 'japanese-w4']; const size = 400;
  const views = [[0.8, 0.6, 0], [0.02, 1, 0], [0.9, 0.25, -0.75]];
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1); renderer.setSize(size * views.length * 2, size * faces.length); renderer.setScissorTest(true);
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x6a7078);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x554433, 0.9));
  const sun = new THREE.DirectionalLight(0xfff2e0, 0.7); scene.add(sun);
  const info = [];
  for (let row = 0; row < faces.length; row += 1) {
    const face = faces[row]; const sex = /-w[1-4]$/.test(face) ? 'female' : 'male'; const base = boxer.presets.contender.look ?? {};
    boxer.fight([{ preset: 'contender', sex, look: { ...base, skinShade: undefined, skinTone: undefined, hairStyle: 'buzz', faceRegion: face.replace(/-[mw][1-4]$/, ''), faceId: face, faceCustom: { sex, photo: face } } }], [{ preset: 'contender' }], { place: 'meadow', seed: 3 });
    boxer.finishBuilding?.(); boxer.finishSkins?.();
    boxer.capture(true); boxer.playFrames(60); await new Promise((resolve) => setTimeout(resolve, 2500)); boxer.playFrames(1); boxer.state.paused = true;
    const view = boxer.state.views[0]; const head = view.head; const mesh = head.shell.mesh;
    const read = () => { mesh.updateWorldMatrix(true, false); head.shell.update?.(0); const p = mesh.geometry.attributes.position; return Float32Array.from(p.array); };
    const draw = (first) => {
      head.group.updateWorldMatrix(true, false);
      const at = new THREE.Vector3().setFromMatrixPosition(head.group.matrixWorld);
      const forward = new THREE.Vector3(1, 0, 0).transformDirection(head.group.matrixWorld); const left = new THREE.Vector3(0, 0, 1).transformDirection(head.group.matrixWorld);
      const home = view.group.parent; scene.add(view.group);
      views.forEach(([x, z, up], n) => {
        const camera = new THREE.PerspectiveCamera(10, 1, 0.05, 200);
        camera.position.copy(at).addScaledVector(forward, x * 1.5).addScaledVector(left, z * 1.5); camera.position.y += up - 0.03;
        camera.lookAt(at.x, at.y - 0.07, at.z); camera.updateMatrixWorld();
        sun.position.copy(at).addScaledVector(forward, x * 2 + 0.5).addScaledVector(left, z * 2); sun.position.y += 1.2 + up; sun.target.position.copy(at); sun.target.updateMatrixWorld();
        const edge = (first + n) * size; const bottom = (faces.length - 1 - row) * size;
        renderer.setViewport(edge, bottom, size, size); renderer.setScissor(edge, bottom, size, size); renderer.render(scene, camera);
      });
      (home ?? scene).add(view.group); if (!home) scene.remove(view.group);
    };
    const made = Boolean(head.faceCustom);
    // (The frame's own driver hands the head its weights every frame, render.js: the view's `expression` held to ours.)
    const setTo = (weights) => { Object.defineProperty(view, 'expression', { get: () => weights, set() {}, configurable: true }); boxer.playFrames(3); return true; };
    setTo({}); const rest = read(); draw(0);
    const took = setTo(window.JAW_WEIGHTS ?? { shout: 0.8 }); draw(views.length);
    // (An expression's moves are the shell's `extra`, an offset a point laid over the mesh as it is drawn: soft.js.)
    const extra = head.shell.extra; const open = rest.map((value, i) => value + (extra?.[i] ?? 0));
    // The mesh by its lattice: rows of `stride` points; the chin the lowest point in front; the skirt the rows under the widest low ring.
    const count = rest.length / 3; const moved = (i) => Math.hypot(open[i * 3] - rest[i * 3], open[i * 3 + 1] - rest[i * 3 + 1], open[i * 3 + 2] - rest[i * 3 + 2]) * 1000;
    let most = 0; for (let i = 0; i < count; i += 1) most = Math.max(most, moved(i));
    const index = mesh.geometry.index.array; let lowY = Infinity; for (let i = 0; i < count; i += 1) lowY = Math.min(lowY, rest[i * 3 + 1]);
    const span = (() => { let top = -Infinity; for (let i = 0; i < count; i += 1) top = Math.max(top, rest[i * 3 + 1]); return top - lowY; })();
    // (The lowest tenth of the head's height: the skirt and the jaw line's ring over it.)
    const low = (i) => rest[i * 3 + 1] < lowY + 0.1 * span;
    let lowMost = 0; let lowLeast = Infinity; let stretch = 0;
    for (let i = 0; i < count; i += 1) if (low(i) && rest[i * 3] > 0) { lowMost = Math.max(lowMost, moved(i)); lowLeast = Math.min(lowLeast, moved(i)); }
    const edge = (p, a, b) => Math.hypot(p[a * 3] - p[b * 3], p[a * 3 + 1] - p[b * 3 + 1], p[a * 3 + 2] - p[b * 3 + 2]);
    for (let k = 0; k < index.length; k += 3) for (const [a, b] of [[index[k], index[k + 1]], [index[k + 1], index[k + 2]], [index[k + 2], index[k]]]) if (low(a) || low(b)) { const before = edge(rest, a, b); if (before > 1e-5) stretch = Math.max(stretch, edge(open, a, b) / before); }
    info.push({ face, made, shoutTaken: took, mostMovedMm: +most.toFixed(1), lowFrontMovedMm: [+lowLeast.toFixed(1), +lowMost.toFixed(1)], worstEdgeStretch: +stretch.toFixed(2) });
    delete view.expression; boxer.capture(false);
  }
  const url = renderer.domElement.toDataURL('image/png'); renderer.dispose();
  return JSON.stringify({ info, url });
})()
