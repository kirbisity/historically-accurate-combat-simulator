// Page side of the hair's stability gates (not part of the game; evaluated after harness.js with CASE, FRAMES, SHOTS set):
// one fighter's hair through a duel, every frame: how far each moving vertex is from its root against the length of hair
// between them (its stretch), how far any stands above the crown with the head upright, and, the bout stopped, where the
// hang comes to rest after two seconds. Needs hairswing.js's `entries` (each mesh's rest positions and bindings).
(async () => {
  const h = window.__hair;
  const e = CASE;
  Object.assign((await import('./src/hairswing.js')).HAIR_SWING, SET);
  await h.stage(`stab-${e.style}-${e.female ? 'f' : 'm'}`, h.scene(e.style, [h.fighter(e)], [h.fighter({ ...e, name: 'other', female: !e.female, preset: undefined, style: 'buzz' })]));
  // (The bout on this tool's clock alone, so every run of a case is the same bout.)
  window.boxer.capture?.(true);
  const view = window.boxer.state.views[0];
  const swing = view.head.hairSwing;
  if (!swing?.entries) return { error: 'no swinging hair, or hairswing.js without entries' };
  // Each moving vertex's root (its chains' roots, by its share) and the hair between: as far down its chain as it is bound,
  // and as far off the chain's axis there as it was cut.
  const lists = swing.entries.map(({ mesh, rest, binding }) => {
    const out = [];
    for (let v = 0; v < rest.length / 3; v += 1) {
      const down = binding[v * 4 + 3];
      if (down <= 0) continue;
      const a = swing.chains[binding[v * 4]];
      const b = swing.chains[binding[v * 4 + 1]];
      const share = binding[v * 4 + 2];
      const at = (chain, k, axis) => chain.rest[k * 3 + axis];
      const onAxis = (chain, axis) => {
        const last = chain.count - 1;
        const along = Math.min(last, (down / (chain.length || 1)) * last);
        const k = Math.min(last - 1, Math.floor(along));
        return at(chain, k, axis) + (at(chain, k + 1, axis) - at(chain, k, axis)) * (along - k);
      };
      const root = [0, 1, 2].map((axis) => at(a, 0, axis) * (1 - share) + at(b, 0, axis) * share);
      const axisAt = [0, 1, 2].map((axis) => onAxis(a, axis) * (1 - share) + onAxis(b, axis) * share);
      const off = Math.hypot(rest[v * 3] - axisAt[0], rest[v * 3 + 1] - axisAt[1], rest[v * 3 + 2] - axisAt[2]);
      const straight = Math.hypot(rest[v * 3] - root[0], rest[v * 3 + 1] - root[1], rest[v * 3 + 2] - root[2]);
      out.push({ v, root, length: Math.max(down + off, straight) });
    }
    return { mesh, out };
  });
  const result = { stretch: 0, stretchAt: -1, above: 0, aboveAt: -1, over105: 0, over2cm: 0, over2cmStill: 0, over2cmStillHalf: 0, frames: 0 };
  const shots = [];
  // Over the crown, in the world: how far the highest moving vertex stands over the highest point of the hair as it was
  // cut, carried by the head. A frame counts as the head's doing (hair left behind by a head that drops) when the head
  // has accelerated downward faster than gravity, or been tipped over, within the last quarter second; the rest are
  // `over2cmStill`: hair over the crown with nothing to put it there.
  let lastY = null;
  let lastVy = null;
  let droppedAt = -Infinity;
  const measure = (frame) => {
    const m = view.head.group.matrixWorld.elements;
    const scale = Math.hypot(m[4], m[5], m[6]);
    const upright = m[5] / scale > 0.7;
    const vy = lastY === null ? 0 : (m[13] - lastY) * 60;
    const ay = lastVy === null ? 0 : (vy - lastVy) * 60;
    lastY = m[13];
    lastVy = vy;
    if (ay < -9.81 || !upright) droppedAt = frame;
    const worldY = (p, v) => m[1] * p[v * 3] + m[5] * p[v * 3 + 1] + m[9] * p[v * 3 + 2] + m[13];
    let top = -Infinity;
    for (const { rest } of swing.entries) for (let v = 0; v < rest.length / 3; v += 8) top = Math.max(top, worldY(rest, v));
    let stretch = 0;
    let above = 0;
    for (const { mesh, out } of lists) {
      const p = mesh.geometry.attributes.position.array;
      for (const { v, root, length } of out) {
        const d = Math.hypot(p[v * 3] - root[0], p[v * 3 + 1] - root[1], p[v * 3 + 2] - root[2]);
        if (!(d / length <= stretch)) stretch = d / length;
        const over = worldY(p, v) - top;
        if (over > above) above = over;
      }
    }
    if (!(stretch <= result.stretch)) Object.assign(result, { stretch, stretchAt: frame });
    if (above > result.above) Object.assign(result, { above, aboveAt: frame });
    if (!(stretch <= 1.05)) result.over105 += 1;
    if (above > 0.02) result.over2cm += 1;
    if (above > 0.02 && frame - droppedAt > 15) result.over2cmStill += 1;
    // (And by the gate's own half second.)
    if (above > 0.02 && frame - droppedAt > 30) result.over2cmStillHalf += 1;
    result.frames += 1;
    return { stretch, above };
  };
  window.boxer.state.paused = false;
  let worst = null;
  for (let frame = 0; frame < FRAMES; frame += 1) {
    window.boxer.playFrames(1);
    const now = measure(frame);
    if (SHOTS && (frame % Math.floor(FRAMES / SHOTS) === Math.floor(FRAMES / SHOTS) - 1)) {
      window.boxer.state.paused = true;
      h.aimAtHead(0, { turn: 1.1 + shots.length * 1.3, distance: 1.9, drop: 0.15 });
      h.lightHead();
      shots.push(await h.jpeg(`${TAG}-${e.style}-${e.female ? 'f' : 'm'}-${shots.length}`, [340, 0, 600, 720]));
      window.boxer.state.paused = false;
    }
    void now;
    void worst;
  }
  // The bout stopped: two seconds for the hair to come to rest, then where its hang's chains end (the head's space, cm), and
  // how fast they still move.
  // (Each run's hair thrown its own way first, 1.6 m/s at the tips as a blow throws it: the same pose reached by different
  // ways, so the runs differ only in where the hair chooses to lie.)
  window.boxer.state.paused = true;
  swing.kick(new THREE.Vector3(Math.cos(RUN * 1.2566), 0.3, Math.sin(RUN * 1.2566)).normalize(), 1.6);
  const ends = () => swing.chains.filter((chain) => !chain.shell).map((chain) => [0, 1, 2].map((axis) => 100 * (chain.rest[(chain.count - 1) * 3 + axis] + chain.raw[(chain.count - 1) * 3 + axis])));
  const speedNow = () => {
    const a = ends();
    h.playHair(6);
    const b = ends();
    return Math.max(...a.map((tip, k) => Math.hypot(tip[0] - b[k][0], tip[1] - b[k][1], tip[2] - b[k][2]))) / 0.1;
  };
  // (Its speed 1.5 s after the kick, and the most it moves at any time in the two seconds after that: a slow creep or a
  // late slide shows there.)
  h.playHair(84);
  const speed15 = speedNow();
  h.playHair(30);
  const tips = swing.chains.filter((chain) => !chain.shell).map((chain) => [0, 1, 2].map((axis) => +(100 * (chain.rest[(chain.count - 1) * 3 + axis] + chain.raw[(chain.count - 1) * 3 + axis])).toFixed(2)));
  h.playHair(6);
  const after = swing.chains.filter((chain) => !chain.shell).map((chain) => [0, 1, 2].map((axis) => 100 * (chain.rest[(chain.count - 1) * 3 + axis] + chain.raw[(chain.count - 1) * 3 + axis])));
  const moving = Math.max(...tips.map((tip, k) => Math.hypot(tip[0] - after[k][0], tip[1] - after[k][1], tip[2] - after[k][2]))) / 0.1;
  let late = moving;
  for (let k = 0; k < 19; k += 1) late = Math.max(late, speedNow());
  if (SHOTS) {
    h.aimAtHead(0, { turn: Math.PI - 0.5, distance: 1.9, drop: 0.2 });
    h.lightHead();
    shots.push(await h.jpeg(`${TAG}-${e.style}-${e.female ? 'f' : 'm'}-rest`, [340, 0, 600, 720]));
  }
  // (Every run's resting place, from behind and from the front quarter: the states the hair chooses between.)
  for (const [turn, name] of [[Math.PI - 0.5, 'back'], [0.6, 'front']]) {
    h.aimAtHead(0, { turn, distance: 1.9, drop: 0.2 });
    h.lightHead();
    shots.push(await h.jpeg(`${TAG}-${e.style}-${e.female ? 'f' : 'm'}-run${RUN}-${name}`, [340, 0, 600, 720]));
  }
  window.boxer.capture?.(false);
  return { ...result, stretch: +result.stretch.toFixed(3), above: +(100 * result.above).toFixed(1), tips, restSpeed: +moving.toFixed(2), speed15: +speed15.toFixed(2), late: +late.toFixed(2), shots };
})()
