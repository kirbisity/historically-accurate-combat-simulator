// A fighter's skin on head and body, as the game's own renderer draws it (the bundled page): a contender of each named
// origin close to the game's camera, a screenshot each, and the colours his materials carry: the body's commonest
// vertex colour, and the head's material colour brought back to a skin colour (times the manifest's neutral).
//   node tools/headbench/skin.mjs OUT-PREFIX [URL] origin[:faceId] [origin[:faceId] ...]
import { writeFileSync } from 'node:fs';
import { openPage, sleep, PAGE } from './cdp.mjs';
const [prefix, ...rest] = process.argv.slice(2);
const url = rest[0]?.startsWith('http') ? rest.shift() : PAGE;
const page = await openPage(url);
await page.send('Emulation.setDeviceMetricsOverride', { width: 1000, height: 800, deviceScaleFactor: 1, mobile: false });
if (!(await page.game())) { console.log('the game did not come up'); await page.close(); process.exit(1); }
for (const entry of rest) {
  const [origin, faceId] = entry.split(':');
  const look = JSON.stringify(faceId ? { faceRegion: origin, faceId } : { faceRegion: origin });
  await page.evaluate(`(() => { boxer.skipIntro?.(); boxer.closeMenus?.(); const look = boxer.presets.contender.look ?? {}; boxer.fight([{ preset: 'contender' }], [{ preset: 'contender', look: { ...look, skinShade: undefined, skinTone: undefined, ...${look} } }], { place: 'meadow', seed: 3 }); boxer.finishBuilding?.(); })()`);
  await sleep(6000);
  console.log(entry, await page.evaluate(`(() => { const v = boxer.state.views[1]; const g = v.skinMesh.geometry.attributes.color; const counts = {}; for (let i = 0; i < g.count; i += 1) { const k = [g.getX(i), g.getY(i), g.getZ(i)].map((c) => Math.round(Math.min(1, c) * 255).toString(16).padStart(2, '0')).join(''); counts[k] = (counts[k] ?? 0) + 1; } const body = Object.entries(counts).sort((a, b) => b[1] - a[1])[0][0]; const m = v.head.shell.mesh.material; const head = [m.color.r, m.color.g, m.color.b].map((c) => Math.round(Math.min(1, c * 0.45) * 255).toString(16).padStart(2, '0')).join(''); return JSON.stringify({ body, head, face: m.userData.photoFace ?? null }); })()`));
  const answer = await page.send('Page.captureScreenshot', { format: 'jpeg', quality: 85 });
  writeFileSync(`${prefix}-${entry.replace(':', '-')}.jpg`, Buffer.from(answer.result.data, 'base64'));
}
await page.close();
