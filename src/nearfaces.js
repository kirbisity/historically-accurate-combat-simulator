// The men near the camera in a battle given faces, a few at a time: pure decisions, no drawing.
//
// In a fight of more than a few men every man but the leads is one of a crowd: one baked body shared with those who look
// like him (crowdview.js), his head baked into it, painted, a few hundred points. It has no face to move: no photo, no
// lids, no jaw. So the battle's expressions (faceexpr.js) showed on nobody in a battle. A crowd man who comes near the
// camera is therefore given a photo head of his own on his crowd body (render.js faceCrowdMan), and gives it back when he
// is far again: a level of detail by distance.
//
// main.js asks once a frame (`nearFaceStep`) with every man's distance from the camera and applies the one change it is
// given, so at most one head is built in a frame.

export const NEAR_FACES = {
  on: true,
  // A crowd man within `promote` m of the camera, in front of it, is built in full; he goes back to the crowd past
  // `demote` m. 6 m: a head (0.23 m) is 40 rows of a 1080-row picture in the game's 50-degree lens there, about where a
  // photo face first tells from the painted one and an open mouth is three rows; nearer than that the painted head reads
  // as a mask. The 3 m between the two is the hysteresis: a man who sways on the line is not built and unbuilt, and one
  // who turns out of view keeps his face until he is really gone.
  promote: 6,
  demote: 9,
  // At most this many at once. Measured (tools/headbench/promote.js, a 200-man battle from the front rank, 2026-11-29):
  // some 40 men stand within 6 m there, about 24 of them in front of the camera with a face to show (the rest behind it
  // or in closed helms). 16 heads: the frame's posing 6.1 to 6.3 ms, the whole frame within its noise (70 and 74 ms in
  // the test's browser), the page's heap 417 to 440 MB; each head's build (14 ms, 19 with hair) and first drawing make
  // its one frame some 35 ms longer (80 ms against 46, the worst 131). At 24 heads the posing was 0.3 ms more than at
  // none. 16 is the nearest two ranks. With the cap full, a nearer man takes the place of the furthest only if he is
  // `swap` m nearer: the front rank facing the camera is kept, not shuffled.
  most: 16,
  swap: 2,
  // No sooner than this (s, real time) after the last build: the builds of a rank walked into are spread over a second or
  // two, one hitch at a time, not one long stall.
  every: 0.15,
  // In front of the camera: the cosine of the widest angle off its forward at which a man is built (a little wider than
  // the picture, so a man is ready as the camera turns to him).
  front: 0.35,
};

/** A fresh state: the men built in full for being near (their ids) and when the last was built (s). */
export const createNearFaces = () => ({ near: new Set(), lastAt: -Infinity, byId: new Map() });

/**
 * One frame's decision. `men`: [{ id, distance (m, his head from the camera), ahead (the cosine of his angle off the
 * camera's forward), crowd (whether he would be a crowd man if not near: not a lead), gone (not drawn at all: dormant,
 * detached) }]; `now` real seconds. Returns { demote: id | null, promote: id | null }: at most one of each, and a
 * promotion with the cap full always comes with the demotion that makes room for it. `state.near` is kept in step.
 */
export function nearFaceStep(state, men, now, config = NEAR_FACES) {
  const change = { demote: null, promote: null };
  if (!config.on) {
    // (Turned off: everyone back to the crowd, one a frame.)
    const first = state.near.values().next();
    if (!first.done) { state.near.delete(first.value); change.demote = first.value; }
    return change;
  }
  // (The same map each frame: a battle's hundred men are not a new map a frame.)
  const byId = (state.byId ??= new Map());
  byId.clear();
  for (const man of men) byId.set(man.id, man);
  // A man gone from the fight's drawing, or past the far line, goes back first: the furthest of them.
  let furthest = null;
  for (const id of state.near) {
    const man = byId.get(id);
    // (A man who has since become a lead is drawn in full for that, and is no longer this module's to give back.)
    if (man && !man.crowd && !man.gone) { state.near.delete(id); continue; }
    if (!man || man.gone) { state.near.delete(id); change.demote = id; return change; }
    if (!furthest || man.distance > furthest.distance) furthest = man;
  }
  if (furthest && furthest.distance > config.demote) {
    state.near.delete(furthest.id);
    change.demote = furthest.id;
    return change;
  }
  if (now - state.lastAt < config.every) return change;
  let nearest = null;
  for (const man of men) {
    if (!man.crowd || man.gone || state.near.has(man.id) || man.distance > config.promote || man.ahead < config.front) continue;
    if (!nearest || man.distance < nearest.distance) nearest = man;
  }
  if (!nearest) return change;
  if (state.near.size >= config.most) {
    if (!furthest || furthest.distance - nearest.distance < config.swap) return change;
    state.near.delete(furthest.id);
    change.demote = furthest.id;
  }
  state.near.add(nearest.id);
  state.lastAt = now;
  change.promote = nearest.id;
  return change;
}
