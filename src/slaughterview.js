// The townspeople lying dead in Pyongyang the night after the slaughter (slaughter.js poses them, places/pyongyang-
// slaughter.js says where), drawn as the fallen after a battle are (fallenview.js): each built once as a crowd man,
// posed where he lies, baked and merged with the rest by material, so all of them cost a few draw calls and nothing a
// frame. Drawn props, not fallen fighters: they are in no fight's world, nothing there sees or meets them, and a man
// crawls over them as over the ground (the user's call, 2026-12-04: they may want the player to crawl among them; they
// lie within a hand's breadth of the floor). Shown with the night's dressing only (pySlaughterShown).

/* global THREE */

import { buildFighterView, disposeFighterView, updateFighterView } from './render.js';
import { mergeFallen } from './fallenview.js';
import { envDress } from './env/air.js';
import { roundWoundFace } from './woundview.js';
import { activeLook } from './looks.js';
import { tkTier } from './townkit/place.js';
import { pyongyangPlan } from './places/pyongyang.js';
import { pySlaughterFloor, pySlaughterShown } from './places/pyongyang-slaughter.js';
import { slaughterFigures } from './slaughter.js';

/**
 * `place`: the place they lie in (render.js view.places' key). `frost` (cm of the open air's settled snow, env/air.js
 * envDress: a few millimetres speckle cloth, ENV_SETTLED; at 0.3 it lay in white patches): the hoar a body takes lying out a winter night and a day,
 * dead and cold through (no warm skin left bare), with the ash coming down on it. By eye, approximate.
 */
export const SLAUGHTER_VIEW = { place: 'pyongyang', frost: 0.12 };

/** A crowd man's far body shown in place of his near one (render.js crowdView: the same bones), for the low tier. */
function farOnly(fighterView) {
  for (const [body, on] of [[fighterView.near, false], [fighterView.far, true]]) {
    if (!body) continue;
    for (const mesh of [body.mesh, body.outline, body.steel, body.steelOutline]) if (mesh) mesh.visible = on;
  }
}

/** The dead baked into `view` (a scene view, render.js) at `tier`. Returns fallenview.js mergeFallen's, with `figures`. */
function buildSlaughter(view, tier) {
  const floor = pySlaughterFloor(pyongyangPlan());
  const figures = slaughterFigures(tier, floor);
  const made = [];
  const bodies = [];
  const faces = new THREE.Group();
  for (const { fighter, pieces } of figures) {
    for (const piece of pieces) {
      fighter.x.set(piece.points);
      fighter.prev?.set(piece.points);
      const drawn = buildFighterView(view, fighter, { simple: true });
      updateFighterView(drawn, 0, 0);
      if (tier === 'low') farOnly(drawn);
      // (A limb alone: what he wore on his head and his other things are not on it.)
      if (piece.only) {
        if (drawn.head?.group) drawn.head.group.visible = false;
        for (const { object } of drawn.attachments ?? []) object.visible = false;
      }
      made.push(drawn);
      bodies.push({ view: drawn, share: 'dead', bones: piece.bones });
      for (const face of piece.faces) faces.add(roundWoundFace(face.at, face.normal, face.radius));
    }
  }
  bodies.push({ view: { group: faces }, share: 'dead' });
  const frost = { value: SLAUGHTER_VIEW.frost };
  const merged = mergeFallen(view.scene, bodies, { dress: (material) => envDress(material, { snow: frost }) });
  for (const drawn of made) disposeFighterView(view, drawn);
  for (const face of faces.children) face.geometry.dispose();
  merged.group.name = 'pyongyang:dead';
  return Object.assign(merged, { figures: figures.length });
}

/** Let go of the dead drawn in `view` (`view.slaughter`). */
export function slaughterReset(view) {
  view.slaughter?.drawn.dispose();
  view.slaughter = null;
}

/**
 * Once a frame: in Pyongyang by night (or as a stage holds the switch: places/pyongyang-slaughter.js PY_SLAUGHTER_SWITCH),
 * the dead shown, made the first time (and again for another look, or a town built afresh); anywhere else, hidden.
 */
export function slaughterFrame(view) {
  const root = view.places?.[SLAUGHTER_VIEW.place] ?? null;
  if (view.slaughter && view.slaughter.root !== root) slaughterReset(view);
  const shown = view.place === SLAUGHTER_VIEW.place && root !== null && pySlaughterShown();
  if (!shown) {
    if (view.slaughter) view.slaughter.drawn.group.visible = false;
    return;
  }
  const look = activeLook().id;
  if (!view.slaughter || view.slaughter.look !== look) {
    slaughterReset(view);
    view.slaughter = { drawn: buildSlaughter(view, tkTier()), look, root };
  }
  view.slaughter.drawn.group.visible = true;
}

/** What is drawn of the dead (measures): figures, draw calls, triangles; null if none. */
export function slaughterInfo(view) {
  const drawn = view.slaughter?.drawn;
  return drawn ? { figures: drawn.figures, draws: drawn.draws, triangles: drawn.triangles, shown: drawn.group.visible } : null;
}
