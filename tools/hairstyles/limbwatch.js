// Page side (not part of the game; evaluated by cdp.mjs after harness.js with CASE and FRAMES set): hair and the arms through
// a duel. Every frame, each chain node that lies inside an arm's, a forearm's or a glove's collider (hairswing.js
// `depthsAt`) by more than DEEP: how many, how many of them more than a hand's breadth of hair from their root (FREE: what
// could have gone round; the rest is hair near the scalp a glove pressed to the head lies on), and the deepest. And how
// many of a hang's nodes cut behind the face stand forward of it (AHEAD of the head's centre), with the longest run of
// frames any did. Needs a tree whose swing has `depthsAt`.
(async () => {
  const h = window.__hair;
  const DEEP = 0.005;
  const FREE = 0.1;
  const AHEAD = 0.06;
  await h.stage(`limbwatch-${CASE.style}`, h.scene(CASE.style, [h.fighter(CASE)], [h.fighter({ ...CASE, name: 'other', female: !CASE.female, preset: undefined, style: 'buzz' })]));
  const swing = window.boxer.state.views[0].head.hairSwing;
  if (!swing?.depthsAt) return { error: 'no depthsAt on this tree' };
  const limbs = ['arm', 'forearm', 'hand'];
  let inLimb = 0;
  let inLimbFree = 0;
  let worstFrame = 0;
  let worstAt = 0;
  let deepest = 0;
  let ahead = 0;
  let run = 0;
  let longest = 0;
  let framesAhead = 0;
  const series = [];
  for (let frame = 1; frame <= FRAMES; frame += 1) {
    window.boxer.state.paused = false;
    window.boxer.playFrames(1);
    let now = 0;
    let free = 0;
    let forward = 0;
    for (const chain of swing.chains) {
      if (chain.shell) continue;
      let down = 0;
      for (let k = 1; k < chain.count; k += 1) {
        down += chain.segments[k];
        const i = k * 3;
        if (chain.ring && chain.behind[k] && chain.local[i] > AHEAD) forward += 1;
        for (const [, part, depth] of swing.depthsAt(chain.world[i], chain.world[i + 1], chain.world[i + 2])) {
          if (!limbs.includes(part) || depth < DEEP) continue;
          now += 1;
          if (down > FREE) free += 1;
          deepest = Math.max(deepest, depth);
          break;
        }
      }
    }
    inLimb += now;
    inLimbFree += free;
    ahead += forward;
    if (free > worstFrame) { worstFrame = free; worstAt = frame; }
    run = forward > 0 ? run + 1 : 0;
    if (forward > 0) framesAhead += 1;
    longest = Math.max(longest, run);
    if (frame % 10 === 0) series.push(`${frame}:${now}/${free}/${forward}`);
  }
  window.boxer.state.paused = true;
  return {
    case: `${CASE.female ? 'woman' : 'man'}/${CASE.style}`, frames: FRAMES, inLimbPerFrame: +(inLimb / FRAMES).toFixed(2), freeInLimbPerFrame: +(inLimbFree / FRAMES).toFixed(2),
    worstFrameFree: worstFrame, worstAt, deepestMm: +(deepest * 1000).toFixed(1), aheadPerFrame: +(ahead / FRAMES).toFixed(2), framesAhead, longestRunAhead: longest, series: series.join(' '),
  };
})()
