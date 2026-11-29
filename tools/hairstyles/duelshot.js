// Page side (not part of the game; evaluated after harness.js, clipdetect.js and hairclip.js with CASE, AT and VIEWS set):
// one fighter's hair through a duel on this tool's clock, and at each frame of AT the hair-in-body measure with its points
// marked over the picture: red those in the body or what is worn, yellow those the measure counted before it knew a
// forearm's and a glove's own inside (hair between a raised glove and the neck). VIEWS: [turn, distance, drop, pitch] each.
(async () => {
  const h = window.__hair;
  const e = CASE;
  await h.stage(`duelshot-${e.style}`, h.scene(e.style, [h.fighter(e)], [h.fighter({ ...e, name: 'other', female: !e.female, preset: undefined, style: 'buzz' })]));
  window.boxer.capture?.(true);
  const rows = [];
  const shots = [];
  let frame = 0;
  for (const at of AT) {
    window.boxer.state.paused = false;
    window.boxer.playFrames(at - frame);
    frame = at;
    window.boxer.state.paused = true;
    const m = await window.__hairClip.measure(0);
    rows.push({ frame, hair: m.hair, places: m.hairPlaces, visible: m.visible, visiblePlaces: m.visiblePlaces, hand: m.visibleHand, trunkOnly: m.visibleTrunkOnly, pressed: m.pressed, deepest: m.deepest, regions: m.regions });
    const marks = new THREE.Group();
    const dot = (p, colour) => { const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.004, 6, 4), new THREE.MeshBasicMaterial({ color: colour, depthTest: false })); mesh.position.set(p[0], p[1], p[2]); mesh.renderOrder = 999; marks.add(mesh); };
    for (const [n, [turn, distance, drop, pitch]] of VIEWS.entries()) {
      h.aimAtHead(0, { turn, distance, drop, pitch });
      h.lightHead();
      shots.push(await h.jpeg(`duelshot-${frame}-${n}-plain`, [340, 0, 600, 720]));
      if (n === 0) { for (const p of m.onlyTrunk) dot(p, 0xffee00); for (const p of m.deep) dot(p, 0xff0000); }
      window.boxer.scene.scene.add(marks);
      window.boxer.playFrames(1);
      shots.push(await h.jpeg(`duelshot-${frame}-${n}-marked`, [340, 0, 600, 720]));
      window.boxer.scene.scene.remove(marks);
    }
  }
  window.boxer.capture?.(false);
  return { rows, shots };
})()
