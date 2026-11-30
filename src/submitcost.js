// What the picture costs the processor to hand to the card each frame (render.js render: three's walk of the scene, the data
// it sends up, its draw calls), kept to what changed. On a phone's processor this submission, not the card, was the larger
// part of a battle's picture (the phone proxy, 2026-11-30: 15 to 26 ms a frame of it at a hundred men): every skinned body's
// bones were worked out and sent up every frame though half the men stood or lay still, the far men's bone texture was sent
// whole for a few rows written, and every batch's copies were sent whole, to its capacity, whether a copy had moved or not.
// Only the picture: nothing here is read by the simulation. Each rule is engine-neutral: a native build keeps the same
// dirty flags and ranges on its own buffers (see Port notes in the commit).

export const RENDER_SUBMIT = {
  // A skeleton's palette (each bone's world matrix times its inverse, what a skinned body is drawn from) is worked out and sent
  // to the card only on a frame one of its bones moved: a man lying still, a man in the ranks posed every other frame
  // (render.js updateFighterView), a horse standing, keep the palette they had. Telling whether a bone moved is sixteen
  // comparisons a bone, against sixteen multiplications and adds and a texture sent up.
  stillSkeletons: true,
  // A shared bone texture (crowdbatch.js, the far men's; horseview.js, the far horses') sends up only the rows written this
  // frame, the span from the first to the last, not the whole texture.
  rowUploads: true,
  // An instanced batch sends up its copies only as far as it has copies (not its whole capacity, which doubles as it grows),
  // and not at all on a frame where none of them changed (the weapons lying on the field, a dead man's helmet).
  instanceRanges: true,
};

const stillSkeletonUpdate = { installed: false, three: null };

/**
 * Every skeleton's update (three works its palette out once a frame for each skinned body drawn) skipped where none of its
 * bones' world matrices has changed since its palette was last worked out (RENDER_SUBMIT.stillSkeletons). Installed once, at
 * the scene's making. A bone's inverse is set once, when the skeleton is made, so only the bones' matrices need watching.
 */
export function installStillSkeletons() {
  if (stillSkeletonUpdate.installed || typeof THREE === 'undefined') return;
  stillSkeletonUpdate.installed = true;
  const three = THREE.Skeleton.prototype.update;
  stillSkeletonUpdate.three = three;
  THREE.Skeleton.prototype.update = function stillSkeletonsUpdate() {
    if (!RENDER_SUBMIT.stillSkeletons) return three.call(this);
    const bones = this.bones;
    let held = this.posedAt;
    let moved = false;
    if (!held || held.length !== bones.length * 16) {
      held = this.posedAt = new Float64Array(bones.length * 16).fill(NaN);
      moved = true;
    }
    for (let bone = 0; bone < bones.length; bone += 1) {
      const elements = (bones[bone] ?? IDENTITY).matrixWorld.elements;
      const at = bone * 16;
      for (let index = 0; index < 16; index += 1) {
        if (held[at + index] !== elements[index]) {
          held[at + index] = elements[index];
          moved = true;
        }
      }
    }
    if (moved) three.call(this);
  };
}
const IDENTITY = { matrixWorld: { elements: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1] } };

/**
 * Rows `first` up to (not including) `end` of a float RGBA texture (a THREE.DataTexture whose image.data the caller writes) sent
 * to the card, the rest left as it was there (RENDER_SUBMIT.rowUploads). Where the texture is not on the card yet, or was
 * changed whole since (its version), or partial sending is off or not had (WebGL 1), it is marked to be sent whole as before.
 */
export function uploadTextureRows(renderer, texture, first, end) {
  if (end <= first) return;
  const held = RENDER_SUBMIT.rowUploads && renderer?.capabilities?.isWebGL2 ? renderer.properties.get(texture) : null;
  if (!held?.__webglTexture || held.__version !== texture.version) {
    texture.needsUpdate = true;
    return;
  }
  const gl = renderer.getContext();
  const { width, data } = texture.image;
  // (Bound through three's own state, so its note of what each unit holds stays true.)
  renderer.state.bindTexture(gl.TEXTURE_2D, held.__webglTexture);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
  gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, first, width, end - first, gl.RGBA, gl.FLOAT, data, first * width * 4);
}

/**
 * An instanced attribute (an instanced mesh's matrices or colours, a batch's per-copy slots) sent up for its first `count`
 * copies only, and only where `dirty` (a copy written differs from what was there) or it holds more copies than the card was
 * last sent (RENDER_SUBMIT.instanceRanges). `attribute.sentCount`: how many copies the card holds as the array has them.
 */
export function sendInstances(attribute, count, dirty) {
  if (!attribute || count <= 0) return;
  if (!RENDER_SUBMIT.instanceRanges) {
    attribute.needsUpdate = true;
    return;
  }
  const sent = attribute.sentCount ?? 0;
  if (!dirty && count <= sent) return;
  attribute.updateRange.offset = 0;
  attribute.updateRange.count = count * attribute.itemSize;
  attribute.needsUpdate = true;
  attribute.sentCount = Math.max(sent, count);
}
