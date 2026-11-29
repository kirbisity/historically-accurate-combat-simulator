// A battle frame with hair dealt by history on both sides (not part of the game; evaluated by cdp.mjs): Mexica warriors
// (fringe and long back, the veteran's topknot) against medieval
// English commoners and their pageboy crops, all bare-headed; a wide frame and a near one, under the field's light.
(async () => {
  const P = boxer.presets;
  const mk = (preset, i, corner) => ({ preset, name: `${corner}${i}`, heightCm: P[preset].heightCm + (i % 9) - 4, age: 20 + (i % 15), look: { ...P[preset].look, hairDealt: true } });
  const red = Array.from({ length: 12 }, (_, i) => mk(i % 2 ? 'macuahuitl' : 'tepoztopilli', i, 'r'));
  const blue = Array.from({ length: 12 }, (_, i) => mk(i % 2 ? 'unskilled' : 'starved', i, 'b'));
  boxer.fight(red, blue, { place: 'field', seed: 5 });
  boxer.finishBuilding();
  boxer.finishSkins?.();
  boxer.state.paused = false;
  boxer.playFrames(150);
  boxer.state.paused = true;
  const scene = boxer.scene;
  const xs = boxer.state.world.fighters.map((f) => [f.x[0], f.x[2]]);
  const cx = xs.reduce((t, p) => t + p[0], 0) / xs.length;
  const cz = xs.reduce((t, p) => t + p[1], 0) / xs.length;
  const shots = [];
  for (const [distance, yaw, name] of [[6, 1.4, 'battle-wide'], [3.2, 1.2, 'battle-near'], [3.2, -1.9, 'battle-near-other-side']]) {
    scene.orbit.target.set(cx, 1.4, cz);
    scene.orbit.yaw = yaw; scene.orbit.pitch = 0.1; scene.orbit.distance = distance; scene.camera.fov = 40; scene.camera.updateProjectionMatrix();
    boxer.playFrames(2);
    shots.push(await window.__hair.jpeg(name));
  }
  return { shots, hair: boxer.state.views.map((v) => v.head?.group ? (() => { let n = 0; v.head.group.traverse((o) => { if (o.userData.photoHair && o.visible) n += 1; }); return n; })() : 0) };
})()
