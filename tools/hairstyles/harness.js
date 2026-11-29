// Page side of the hair evidence (not part of the game; injected by cdp.mjs): each style on a fighter shot from four sides
// under a portrait's lights, a wind and a turn sequence, close frames with the head turned. window.__hair.
(() => {
  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  let bench = null;
  async function texturesIn() {
    for (let waited = 0; waited < 8000; waited += 50) {
      if ((window.__photoFaces?.stats().pending ?? 0) === 0) break;
      await sleep(50);
    }
    window.boxer.playFrames(1);
  }
  async function jpeg(name, crop = null, quality = 0.88) {
    await texturesIn();
    const shot = await window.__looks.capture(name, { save: false });
    const image = new Image();
    await new Promise((resolve) => { image.onload = resolve; image.src = shot.dataUrl; });
    const [x, y, w, h] = crop ?? [0, 0, image.width, image.height];
    const canvas = Object.assign(document.createElement('canvas'), { width: w, height: h });
    canvas.getContext('2d').drawImage(image, x, y, w, h, 0, 0, w, h);
    return { name, dataUrl: canvas.toDataURL('image/jpeg', quality) };
  }
  function aimAtHead(index, { turn = 0.2, distance = 0.8, fov = 28, pitch = 0.04, drop = 0 } = {}) {
    const scene = window.boxer.scene;
    const view = window.boxer.state.views[index];
    const matrix = view.head.group.matrixWorld.elements;
    const length = Math.hypot(matrix[0], matrix[1], matrix[2]);
    scene.orbit.target.set(matrix[12], matrix[13] + 0.01 - drop, matrix[14]);
    scene.orbit.yaw = Math.atan2(matrix[2] / length, matrix[0] / length) + turn;
    scene.orbit.pitch = pitch;
    scene.orbit.distance = distance;
    scene.camera.fov = fov;
    scene.camera.updateProjectionMatrix();
    window.boxer.state.paused = true;
    window.boxer.playFrames(1);
  }
  // The arms let down by the sides (the guard's gloves would hide the hair).
  function armsDown(index) {
    const view = window.boxer.state.views[index];
    const x = view.fighter.x;
    const forward = new THREE.Vector3().setFromMatrixColumn(view.head.group.matrixWorld, 0).setY(0).normalize();
    for (const [shoulder, elbow, hand] of [[2, 4, 6], [3, 5, 7]]) {
      x[elbow * 3] = x[shoulder * 3] - forward.x * 0.03;
      x[elbow * 3 + 1] = x[shoulder * 3 + 1] - 0.28;
      x[elbow * 3 + 2] = x[shoulder * 3 + 2] - forward.z * 0.03;
      x[hand * 3] = x[elbow * 3] + forward.x * 0.04;
      x[hand * 3 + 1] = x[elbow * 3 + 1] - 0.26;
      x[hand * 3 + 2] = x[elbow * 3 + 2] + forward.z * 0.04;
    }
  }
  // Frames with the physics paused: the hair stepped by hand on the body's capsules as the page last drew them.
  function playHair(frames, dt = 1 / 60) {
    for (let frame = 0; frame < frames; frame += 1) {
      window.boxer.playFrames(1);
      for (const view of window.boxer.state.views) {
        const swing = view.head?.hairSwing;
        if (swing) swing.update(dt, view.head.group, swing.colliders ?? []);
      }
    }
  }
  function sinkOthers(index) {
    window.boxer.state.views.forEach((view, other) => {
      if (other === index) return;
      for (let p = 1; p < view.fighter.x.length; p += 3) view.fighter.x[p] -= 10;
    });
  }
  const scene = (id, red, blue, extra = {}) => ({
    about: id, place: 'ring', seed: 70, frames: 8, distance: 2.8, red, blue,
    camera: { focus: { centre: true, height: 1.25 }, yaw: 1.25, pitch: 0.1, distance: 4.4, fov: 40 }, ...extra,
  });
  const fighter = ({ style, female, region, preset, colour, outfit, name, skin }) => ({
    preset: preset ?? (female ? 'contender' : 'amateur'), name: name ?? `${female ? 'f' : 'm'}-${style}`, faceRegion: region, age: 27, sex: female ? 'female' : 'male',
    ...(outfit ? { outfit } : {}),
    look: { skinTone: skin ?? (female ? 'light' : 'medium'), hairStyle: style, hairColor: colour ?? (female ? '#3a2a1c' : '#1d1510'), facialHair: 'none', eyeColor: 'brown' },
  });
  // (Every staging begins the page's random numbers again from one seed: a blow throws the hair a random way, face.js, and
  // two runs of one bout otherwise differ by where each blow threw it.)
  function seedRandom(seed = 12345) {
    let state = seed >>> 0;
    Math.random = () => {
      state = (state + 0x6d2b79f5) >>> 0;
      let t = state;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  async function stage(id, spec) {
    seedRandom();
    bench ??= await import('./src/looksbench.js');
    bench.COMPARE_SCENES[id] = spec;
    await window.__looks.stage(id);
    window.boxer.finishBuilding?.();
    window.boxer.finishSkins?.();
    window.boxer.playFrames(2);
  }
  // A portrait's lights for the sheets: a key from the camera's left and above, a rim from behind, so dark hair shows its form.
  let rig = null;
  function lightHead() {
    const three = window.boxer.scene;
    if (!rig) {
      rig = { key: new THREE.DirectionalLight(0xfff4e6, 0.7), rim: new THREE.DirectionalLight(0xdfe8ff, 1.3), fill: new THREE.AmbientLight(0x808080, 0.15) };
      for (const light of Object.values(rig)) three.scene.add(light);
      three.scene.add(rig.key.target, rig.rim.target);
    }
    const target = three.orbit.target;
    const toCam = three.camera.position.clone().sub(target).normalize();
    const side = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), toCam).normalize();
    rig.key.position.copy(target).addScaledVector(toCam, 2).addScaledVector(side, -1.5).add(new THREE.Vector3(0, 1.8, 0));
    rig.rim.position.copy(target).addScaledVector(toCam, -2).addScaledVector(side, 1.2).add(new THREE.Vector3(0, 1.2, 0));
    rig.key.target.position.copy(target);
    rig.rim.target.position.copy(target);
    window.boxer.playFrames(1);
  }
  async function views(list, { tag = '', size = 1.2, settle = 90 } = {}) {
    const shots = [];
    for (const entry of list) {
      await stage(`hair-${entry.style}${entry.tag ?? ''}`, scene(entry.style, [fighter(entry)], [fighter({ ...entry, name: 'other', female: !entry.female, preset: undefined })], entry.scene ?? {}));
      // (Paused before anything is moved: left running, the bout went on while the hair settled, and under load the man was
      // sometimes made again from his preset, in its hair, before the frames were taken.)
      window.boxer.state.paused = true;
      sinkOthers(0);
      armsDown(0);
      playHair(settle);
      for (const [turn, label] of [[0.0, 'front'], [0.75, 'q'], [Math.PI / 2, 'side'], [Math.PI, 'back']]) {
        aimAtHead(0, { turn, distance: size, pitch: 0.06, drop: 0.07 });
        lightHead();
        shots.push(await jpeg(`${entry.style}${entry.tag ?? ''}${tag}-${label}`, [440, 40, 400, 520]));
      }
    }
    return { shots };
  }
  // A sequence of one style: 'wind' (a 4 m/s wind across him gusting by half again and back, clothwind.js AIR_NOW set each
  // frame, the body still) or 'turn' (the body turned 115 degrees in a quarter second, then held); frames every `every`.
  async function sequence(entry, mode, { frames = 120, every = 8, size = 1.6 } = {}) {
    const { AIR_NOW } = await import('./src/clothwind.js');
    await stage(`seq-${entry.style}-${mode}`, { ...scene(entry.style, [fighter(entry)], [fighter({ ...entry, name: 'other', female: !entry.female })]), place: 'field' });
    sinkOthers(0);
    armsDown(0);
    const set = (t) => {
      if (mode === 'wind') {
        const speed = 4 * (1 + 0.45 * Math.sin(Math.PI * 2 * 0.35 * t) + 0.15 * Math.sin(Math.PI * 2 * 1.3 * t));
        Object.assign(AIR_NOW, { x: 0, z: speed, speed, time: t });
      } else Object.assign(AIR_NOW, { x: 0, z: 0, speed: 0, time: t });
    };
    const step = (n, t0, each) => {
      for (let k = 0; k < n; k += 1) {
        window.boxer.playFrames(1);
        set(t0 + k / 60);
        each?.(k);
        for (const view of window.boxer.state.views) {
          const swing = view.head?.hairSwing;
          if (swing) swing.update(1 / 60, view.head.group, swing.colliders ?? []);
        }
      }
    };
    step(60, -1);
    // (In the wind the camera is behind him, the wind blowing across his back, so the hair streams in the picture's plane.)
    aimAtHead(0, { turn: mode === 'wind' ? Math.PI - 0.35 : 0.9, distance: size, pitch: 0.08, drop: 0.14 });
    lightHead();
    const x = window.boxer.state.views[0].fighter.x;
    const rest = Float32Array.from(x);
    let cx = 0;
    let cz = 0;
    for (let p = 0; p < x.length; p += 3) { cx += x[p]; cz += x[p + 2]; }
    cx /= x.length / 3;
    cz /= x.length / 3;
    const shots = [];
    for (let f = 0; f < frames; f += every) {
      step(every, f / 60, (k) => {
        if (mode !== 'turn') return;
        const angle = Math.min(1, (f + k) / 15) * 2.0;
        const c = Math.cos(angle);
        const s = Math.sin(angle);
        for (let p = 0; p < x.length; p += 3) {
          const dx = rest[p] - cx;
          const dz = rest[p + 2] - cz;
          x[p] = cx + dx * c - dz * s;
          x[p + 2] = cz + dx * s + dz * c;
        }
      });
      shots.push(await jpeg(`${mode}-${entry.style}-${String(f).padStart(3, '0')}`, [440, 40, 400, 560], 0.85));
    }
    return shots;
  }
  // Close frames of a style with the head turned and tilted (the head particle moved round the neck), helmet taken off.
  async function closeup(entry, tag) {
    const P = (await import('./src/body.js')).P;
    await stage(`close-${entry.style}-${tag}`, scene(entry.style, [fighter(entry)], [fighter({ ...entry, name: 'other', female: !entry.female, preset: undefined })]));
    sinkOthers(0);
    const view = window.boxer.state.views[0];
    armsDown(0);
    playHair(60);
    const x = view.fighter.x;
    const forward = new THREE.Vector3().setFromMatrixColumn(view.head.group.matrixWorld, 0).setY(0).normalize();
    const side = new THREE.Vector3(-forward.z, 0, forward.x);
    x[P.head * 3] += side.x * 0.07 + forward.x * 0.03;
    x[P.head * 3 + 1] -= 0.015;
    x[P.head * 3 + 2] += side.z * 0.07 + forward.z * 0.03;
    playHair(60);
    const shots = [];
    for (const [turn, label] of [[0.9, 'q'], [Math.PI / 2, 'side'], [Math.PI - 0.5, 'back']]) {
      aimAtHead(0, { turn, distance: 1.25, pitch: 0.12, drop: 0.2 });
      lightHead();
      shots.push(await jpeg(`close-${entry.style}-${tag}-${label}`, [440, 60, 400, 540]));
    }
    return shots;
  }
  window.__hair = {
    sleep, jpeg, aimAtHead, armsDown, playHair, sinkOthers, stage, scene, fighter, lightHead, views,
    async sequences(list, modes = ['wind', 'turn']) {
      const shots = [];
      for (const entry of list) for (const mode of modes) shots.push(...(await sequence(entry, mode)));
      return { shots };
    },
    async closeups(list) {
      const shots = [];
      for (const [entry, tag] of list) shots.push(...(await closeup(entry, tag)));
      return { shots };
    },
  };
})();
