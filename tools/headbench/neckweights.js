// Page side (run with tools/headbench/run.mjs): how the body's skin under the head is bound, and where it stands when
// posed. A contender wearing british-m2 in the fight's own guard: the skin's points behind the ears (azimuth past 110
// degrees) within 14 cm under the head's joint, by height under the head group's origin in centimetre bins (bind pose):
// how many, their mean share of the head's bone, and (posed, in the head's own frame) how far back of the head's axis
// they stand at rest and now. (The head's bone is the neck's segment's own frame, rig.js: the two never turn on one
// another, and the neck's skin is the neck's bone's to its top; what moves these points off the head is their share of
// the chest's.)
(async () => {
  boxer.skipIntro?.(); boxer.closeMenus?.();
  const base = boxer.presets.contender.look ?? {};
  boxer.fight([{ preset: 'contender', sex: 'male', look: { ...base, skinShade: undefined, skinTone: undefined, hairStyle: 'cleanShort', faceRegion: 'british', faceId: 'british-m2' } }], [{ preset: 'contender' }], { place: 'meadow', seed: 3 });
  boxer.finishBuilding?.(); boxer.finishSkins?.();
  await new Promise((resolve) => setTimeout(resolve, 4500));
  boxer.state.paused = true;
  const view = boxer.state.views[0]; const mesh = view.skinMesh; const geometry = mesh.geometry;
  // (The view's bones in rig.js BONE's order: 3 the neck, 4 the head.)
  const skeleton = mesh.skeleton; const names = skeleton.bones.map((bone) => view.bones.indexOf(bone));
  const headBone = skeleton.bones.indexOf(view.bones[4]); const neckBone = skeleton.bones.indexOf(view.bones[3]);
  view.head.group.updateWorldMatrix(true, false); mesh.updateWorldMatrix(true, false);
  const p = geometry.attributes.position; const si = geometry.attributes.skinIndex; const sw = geometry.attributes.skinWeight;
  // The head's frame in bind pose: its bone's bind matrix (the inverse of boneInverses) and the head group's place on it now.
  const bind = new THREE.Matrix4().copy(skeleton.boneInverses[headBone]).invert();
  const groupInBone = new THREE.Matrix4().copy(skeleton.bones[headBone].matrixWorld).invert().multiply(view.head.group.matrixWorld);
  const restHead = new THREE.Matrix4().copy(mesh.matrixWorld).multiply(bind).multiply(groupInBone); const toRest = new THREE.Matrix4().copy(restHead).invert();
  const toNow = new THREE.Matrix4().copy(view.head.group.matrixWorld).invert();
  const v = new THREE.Vector3(); const w = new THREE.Vector3(); const rows = {};
  const skinned = new THREE.Vector3(); const part = new THREE.Vector3(); const m = new THREE.Matrix4();
  for (let i = 0; i < p.count; i += 1) {
    v.fromBufferAttribute(p, i).applyMatrix4(mesh.matrixWorld); w.copy(v).applyMatrix4(toRest);
    if (w.y > 0 || w.y < -0.14 || Math.hypot(w.x, w.z) > 0.12) continue;
    const azimuth = (Math.atan2(Math.abs(w.z), w.x) * 180) / Math.PI; if (azimuth < 110) continue;
    let head = 0; skinned.set(0, 0, 0);
    for (let k = 0; k < 4; k += 1) {
      const bone = [si.getX(i), si.getY(i), si.getZ(i), si.getW(i)][k]; const share = [sw.getX(i), sw.getY(i), sw.getZ(i), sw.getW(i)][k];
      if (!share) continue; if (bone === headBone) head += share;
      m.multiplyMatrices(skeleton.bones[bone].matrixWorld, skeleton.boneInverses[bone]);
      skinned.addScaledVector(part.fromBufferAttribute(p, i).applyMatrix4(mesh.bindMatrix).applyMatrix4(m), share);
    }
    skinned.applyMatrix4(toNow);
    const bin = Math.round(w.y * 100); const row = (rows[bin] ??= { count: 0, head: 0, backRest: 0, backNow: 0, downNow: 0 });
    row.count += 1; row.head += head; row.backRest += Math.hypot(w.x, w.z); row.backNow += Math.hypot(skinned.x, skinned.z); row.downNow += skinned.y;
  }
  const table = Object.keys(rows).map(Number).sort((a, b) => b - a).map((bin) => { const r = rows[bin]; return `${bin} cm: ${r.count} points, head's share ${(r.head / r.count).toFixed(2)}, from the axis at rest ${(r.backRest / r.count * 1000).toFixed(0)} mm, posed ${(r.backNow / r.count * 1000).toFixed(0)} mm at ${(r.downNow / r.count * 100).toFixed(1)} cm`; });
  return JSON.stringify({ bones: names.join(','), headBone, neckBone, table });
})()
