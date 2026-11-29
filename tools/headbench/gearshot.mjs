// Where a head stands through its headgear, drawn: one helmet case of gear.mjs on one face, tools/clipcheck's marked
// pictures of the standing man from in front, behind and close on the head from each side, and the pairs counted on the
// head and the neck with the points' heights (in the head's own frame, cm under its joint: the skirt under the jaw is the lowest).
//   HEADBENCH_PAGE=... node tools/headbench/gearshot.mjs OUT-PREFIX PRESET faceId
import { readFileSync, writeFileSync } from 'node:fs';
import { openPage } from './cdp.mjs';
const [prefix, preset, face] = process.argv.slice(2);
const page = await openPage();
if (!(await page.game(300))) { console.log('the game did not come up'); await page.close(); process.exit(1); }
for (const file of ['clipdetect.js', 'cliprun.js']) await page.evaluate(`(async () => { ${readFileSync(new URL(`../clipcheck/${file}`, import.meta.url), 'utf8')} })()`);
const result = JSON.parse(await page.evaluate(`(async () => {
  boxer.skipIntro?.(); boxer.closeMenus?.();
  const base = boxer.presets['${preset}'].look ?? {};
  __clipRun.man({ preset: '${preset}', sex: '${/-w[1-4]$/.test(face) ? 'female' : 'male'}', look: { ...base, skinShade: undefined, skinTone: undefined, faceRegion: '${face.replace(/-[mw][1-4]$/, '')}', faceId: '${face}' } }, { preset: 'contender' });
  await new Promise((resolve) => setTimeout(resolve, 600));
  const ref = __clip.capture(0); const rest = __clip.analyse([ref], { keepPoints: true })[0];
  const view = boxer.state.views[0]; view.head.group.updateWorldMatrix(true, false);
  const toHead = new THREE.Matrix4().copy(view.head.group.matrixWorld).invert(); const v = new THREE.Vector3();
  const at = new THREE.Vector3().setFromMatrixPosition(view.head.group.matrixWorld);
  const onHead = rest.points.filter((p) => p[4] === 4 || p[4] === 3);
  const byLabel = {};
  for (const p of onHead) { v.set(p[0], p[1], p[2]).applyMatrix4(toHead); const row = (byLabel[p[6]] ??= { count: 0, low: Infinity, high: -Infinity, deepest: 0, forward: 0 }); row.count += 1; row.low = Math.min(row.low, v.y * 100); row.high = Math.max(row.high, v.y * 100); row.deepest = Math.max(row.deepest, p[3] * 1000); row.forward += v.x * 100; }
  for (const row of Object.values(byLabel)) { row.forward = +(row.forward / row.count).toFixed(1); row.low = +row.low.toFixed(1); row.high = +row.high.toFixed(1); row.deepest = +row.deepest.toFixed(1); }
  const focus = [at.x, at.y - 0.03, at.z];
  const pictures = { front: __clip.picture(rest.points, { yaw: 0 }), back: __clip.picture(rest.points, { yaw: Math.PI }), headA: __clip.picture(onHead, { yaw: 0.6, focus, distance: 0.6, width: 500, height: 500 }), headB: __clip.picture(onHead, { yaw: Math.PI + 0.6, focus, distance: 0.6, width: 500, height: 500 }), headC: __clip.picture(onHead, { yaw: Math.PI / 2, focus, distance: 0.6, width: 500, height: 500 }) };
  boxer.capture(false);
  return JSON.stringify({ byBone: rest.byBone, byLabel, pictures });
})()`));
for (const [name, url] of Object.entries(result.pictures)) if (typeof url === 'string' && url.startsWith('data:')) writeFileSync(`${prefix}-${name}.${url.startsWith('data:image/png') ? 'png' : 'jpg'}`, Buffer.from(url.split(',')[1], 'base64'));
console.log(JSON.stringify({ byBone: result.byBone, byLabel: result.byLabel }, null, 1), 'pictures:', Object.entries(result.pictures).map(([name, url]) => `${name} ${typeof url} ${String(url).slice(0, 30)}`).join('; '), 'errors:', JSON.stringify(page.errors.slice(0, 5)));
await page.close();
