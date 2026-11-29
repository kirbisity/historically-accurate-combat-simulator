// A 200-man battle timed (not part of the game; evaluated in the page by cdp.mjs): Mexica against medieval commoners, all
// bare-headed, every man's hair dealt from his people's custom; boxer.bench four times, the median. SHOOT: also two frames.
(async () => {
  const P = boxer.presets;
  const mk = (preset, i, corner) => ({ preset, name: `${corner}${i}`, heightCm: P[preset].heightCm + (i % 9) - 4, age: 20 + (i % 15), look: { ...P[preset].look, hairDealt: true } });
  const red = Array.from({ length: 100 }, (_, i) => mk(i % 2 ? 'macuahuitl' : 'tepoztopilli', i, 'r'));
  const blue = Array.from({ length: 100 }, (_, i) => mk(i % 2 ? 'unskilled' : 'starved', i, 'b'));
  boxer.fight(red, blue, { place: 'field', seed: 3 });
  boxer.finishBuilding();
  boxer.finishSkins?.();
  boxer.state.paused = false;
  boxer.playFrames(90);
  const runs = [];
  for (let k = 0; k < 4; k += 1) runs.push(boxer.bench(90));
  const median = (key) => runs.map((r) => r[key]).sort((a, b) => a - b)[Math.floor(runs.length / 2)];
  const full = boxer.state.views.filter((v) => v.head?.hairSwing && !v.baked).length;
  const shots = [];
  if (SHOOT) {
    const scene = boxer.scene;
    const xs = boxer.state.world.fighters.map((f) => [f.x[0], f.x[2]]);
    const cx = xs.reduce((t, p) => t + p[0], 0) / xs.length;
    const cz = xs.reduce((t, p) => t + p[1], 0) / xs.length;
    boxer.state.paused = true;
    scene.orbit.target.set(cx, 1.3, cz);
    scene.orbit.yaw = 0.6; scene.orbit.pitch = 0.12; scene.orbit.distance = 7; scene.camera.fov = 40; scene.camera.updateProjectionMatrix();
    boxer.playFrames(2);
    shots.push(await window.__hair.jpeg('battle-wide'));
    scene.orbit.distance = 3.5; boxer.playFrames(2);
    shots.push(await window.__hair.jpeg('battle-near'));
  }
  return { runs, median: { frame: median('frame'), views: median('views'), render: median('render'), physics: median('physics') }, fighters: boxer.state.world.fighters.length, fullHair: full, shots };
})()
