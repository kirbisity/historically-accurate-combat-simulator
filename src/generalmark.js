// The mark over each side's general (ai.js AI.general): his faction's emblem in a ring of his side's colour (ours blue,
// theirs red: emblems.js sideHue; by corner in a battle only watched), floating over his head, so the man his side forms on
// and guards can be found in the crowd, and the moment command passes is seen. A side whose faction is not known keeps the
// small crown it had before the emblems (the user's call, 2026-11-30).
// Light: one sprite a side, its picture made again only when its faction or colour changes; hidden when a side has no
// general in the fight (a duel, a small fight, a level's stage, or nobody left to lead).

/* global THREE */

import { P } from './body.js';
import { generalOf } from './ai.js';
import { drawEmblem, sideHue } from './emblems.js';

export const GENERAL_MARK = {
  // m over the top of his head, and the sprite's size on the screen (a share of its height: the same near or far, to be found in a crowd).
  lift: 0.55,
  size: 0.035,
  // Each side's colour (lighter than the standards', to read against the field).
  colour: { red: '#ff6a5c', blue: '#79a6ff' },
};

/** The crown, on a 64 px canvas in `colour`, with a dark outline to read on a bright field (a side whose faction is not known). */
function drawGeneralCrown(context, colour) {
  context.beginPath();
  context.moveTo(10, 48);
  context.lineTo(6, 18);
  context.lineTo(20, 32);
  context.lineTo(32, 12);
  context.lineTo(44, 32);
  context.lineTo(58, 18);
  context.lineTo(54, 48);
  context.closePath();
  context.lineJoin = 'round';
  context.lineWidth = 6;
  context.strokeStyle = 'rgba(10, 12, 18, 0.85)';
  context.stroke();
  context.fillStyle = colour;
  context.fill();
}

/** A side's mark as a texture: `faction`'s emblem on a dark disc ringed in `colour`, or the crown with no faction. */
function generalMarkTexture(faction, colour) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const context = canvas.getContext('2d');
  const texture = new THREE.CanvasTexture(canvas);
  if (!faction) {
    drawGeneralCrown(context, colour);
    return texture;
  }
  context.beginPath();
  context.arc(32, 32, 27, 0, Math.PI * 2);
  context.fillStyle = 'rgba(16, 14, 12, 0.82)';
  context.fill();
  context.lineWidth = 5;
  context.strokeStyle = colour;
  context.stroke();
  context.beginPath();
  context.arc(32, 32, 30, 0, Math.PI * 2);
  context.lineWidth = 1.5;
  context.strokeStyle = 'rgba(10, 12, 18, 0.85)';
  context.stroke();
  drawEmblem(context, faction, 14, 14, 36).then(() => { texture.needsUpdate = true; });
  return texture;
}

/** The marks, in the view's scene: `update(world, { us, factions })` each frame (`us` the corner played or null, `factions` each corner's). */
export function createGeneralMarks(view) {
  const sprites = {};
  for (const corner of ['red', 'blue']) {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: null, transparent: true, depthTest: false, depthWrite: false, fog: false, sizeAttenuation: false }));
    sprite.scale.setScalar(GENERAL_MARK.size);
    sprite.renderOrder = 6;
    sprite.visible = false;
    sprite.name = `general-${corner}`;
    sprite.userData.drawn = null;
    view.scene.add(sprite);
    sprites[corner] = sprite;
  }
  return {
    update(world, { us = null, factions = null } = {}) {
      for (const corner of ['red', 'blue']) {
        // (Not over the man played: the camera is at his shoulder, and he knows he leads; the log says so.)
        const found = world && !world.stage ? generalOf(world, corner) : null;
        const general = found && !found.player ? found : null;
        const sprite = sprites[corner];
        sprite.visible = Boolean(general);
        if (!general) continue;
        const faction = factions?.[corner] ?? null;
        const colour = GENERAL_MARK.colour[sideHue(corner, us)];
        const drawn = `${faction}|${colour}`;
        if (sprite.userData.drawn !== drawn) {
          sprite.material.map?.dispose();
          sprite.material.map = generalMarkTexture(faction, colour);
          sprite.material.needsUpdate = true;
          sprite.userData.drawn = drawn;
        }
        sprite.position.set(general.x[P.head * 3], general.x[P.head * 3 + 1] + GENERAL_MARK.lift, general.x[P.head * 3 + 2]);
      }
    },
  };
}
