#!/bin/bash
# Where one style's hair is in the body at rest (not part of the game): the hair-in-body measure (tools/clipcheck/hairclip.js)
# on a fighter with his arms down, its points more than 4 mm inside marked red over the picture from behind, the side and
# above, and for each which of the hang's chains it is drawn between and how far down them.
# tools/hairstyles/clipshot.sh OUT.jpg STYLE f|m [PRESET]   (RIM=true: with the vertices beside an open rim, as counted before 2026-11-29)
here=$(dirname "$0"); dir=$(dirname "$1")
female=$([ "$3" = f ] && echo true || echo false)
preset=$([ -n "$4" ] && echo "'$4'" || echo undefined)
node $here/cdp.mjs ${PORT:-9357} $dir/cliptmp "(async () => {
await (async () => { $(cat $here/../clipcheck/clipdetect.js)
})();
await (async () => { $(cat $here/../clipcheck/hairclip.js)
})();
const h = window.__hair; const e = { style: '$2', female: $female, preset: $preset, colour: '#8a6a3a' };
await h.stage('clipshot-$2', h.scene(e.style, [h.fighter(e)], [h.fighter({ ...e, name: 'other', female: !e.female, preset: undefined, style: 'buzz' })]));
const v = boxer.state.views[0]; boxer.state.paused = true; h.sinkOthers(0); if (!${GUARD:-0}) h.armsDown(0); h.playHair(150);
window.__hairClipRim = ${RIM:-false};
const m = await window.__hairClip.measure(0);
const sw = v.head.hairSwing;
// Each deep point's vertex: the moving hair vertex nearest it, and its binding.
const world = new THREE.Vector3(); const rows = {};
for (const p of m.deep) {
  let best = null; let least = 1e-6;
  for (const { mesh, binding } of sw.entries) {
    const pos = mesh.geometry.attributes.position;
    for (let i = 0; i < pos.count; i += 1) {
      world.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld);
      const d = (world.x - p[0]) ** 2 + (world.y - p[1]) ** 2 + (world.z - p[2]) ** 2;
      if (d < least) { least = d; best = [binding[i * 4], binding[i * 4 + 1], +binding[i * 4 + 2].toFixed(2), +binding[i * 4 + 3].toFixed(2), mesh.userData.hairLocks ? 'card' : 'mass']; }
    }
  }
  const key = best ? best[4] + ' chains ' + best[0] + '-' + best[1] : 'unmatched';
  (rows[key] ??= []).push(best ? 'share ' + best[2] + ' down ' + best[3] + ' depth ' + (p[3] * 1000).toFixed(0) + 'mm' : '');
}
const marks = new THREE.Group();
for (const p of m.deep) { const dot = new THREE.Mesh(new THREE.SphereGeometry(0.004, 6, 4), new THREE.MeshBasicMaterial({ color: 0xff0000, depthTest: false })); dot.position.set(p[0], p[1], p[2]); dot.renderOrder = 999; marks.add(dot); }
boxer.scene.scene.add(marks);
const s = [];
for (const [t, n, p, d] of [[Math.PI, 'a', 0.05, 0.2], [Math.PI / 2, 'b', 0.05, 0.2], [Math.PI * 0.8, 'c', 0.8, 0.12], [-Math.PI / 2, 'd', 0.05, 0.2]]) { h.aimAtHead(0, { turn: t, distance: 1.1, drop: d, pitch: p }); h.lightHead(); s.push(await h.jpeg('clip-' + n, [340, 0, 600, 720])); }
return { shots: s, visible: m.visible, touching: m.touching, deepest: m.deepest, regions: m.regions, sectors: sw.chains.map((c, i) => (c.ring ? i + ':s' + c.sector : i + ':p')).join(' '), rows };
})()" ${URL:-http://127.0.0.1:8987/index.html?shoot\&look=probe-lite} 2>&1 | grep -v UNDICI | grep -v trace-warnings
python3 -c "
from PIL import Image
import sys
c=Image.new('RGB',(2400,720))
for i,n in enumerate('abcd'): c.paste(Image.open(sys.argv[1]+f'/clip-{n}.jpg'),(600*i,0))
c.resize((1800,540)).save(sys.argv[2])" $dir/cliptmp $1
