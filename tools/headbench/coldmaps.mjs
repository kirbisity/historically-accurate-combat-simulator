// Does a head stand black until its face's maps arrive? The page loaded with its cache off; then (THROTTLE=kB/s, the
// network slowed from here on: the repository's own page fetches each face's maps, the bundle decodes them from itself)
// a duel of two faces never drawn before and a 30-a-side battle, each shot as the game frames it on its first frame and
// 0.3, 1, 3 and 8 s on (PREFIX-duel-0.jpg ...), with how many of the two first fighters' maps were still on their way.
// The duel is framed from in front of the first man (the game's own camera stands behind him).
//   HEADBENCH_PAGE=... node tools/headbench/coldmaps.mjs PREFIX
import { writeFileSync } from 'node:fs';
import { openPage, sleep } from './cdp.mjs';
const prefix = process.argv[2];
const page = await openPage();
await page.send('Emulation.setDeviceMetricsOverride', { width: 1400, height: 800, deviceScaleFactor: 1, mobile: false });
const up = await page.game(300);
if (!up) { console.log('the game did not come up', JSON.stringify(page.errors.slice(0, 5))); await page.close(); process.exit(1); }
const rate = Number(process.env.THROTTLE ?? 0);
if (rate) await page.send('Network.emulateNetworkConditions', { offline: false, latency: 300, downloadThroughput: rate * 1024, uploadThroughput: rate * 1024 });
const shot = async (name) => { const answer = await page.send('Page.captureScreenshot', { format: 'jpeg', quality: 85 }); writeFileSync(`${prefix}-${name}.jpg`, Buffer.from(answer.result.data, 'base64')); };
const state = () => page.evaluate(`JSON.stringify(boxer.state.views.slice(0, 2).map((view) => {
  const material = view?.head?.shell?.mesh?.material; if (!material) return 'no head';
  const textures = [material.map, material.normalMap, material.roughnessMap, ...(material.userData?.faceTextures ?? [])].filter(Boolean);
  const waiting = textures.filter((texture) => texture.userData?.pending ?? (!texture.image || texture.image.complete === false || !(texture.image.width > 0))).length;
  return { face: material.userData.photoFace, maps: textures.length, waiting };
}))`);
const look = (face) => `{ ...(boxer.presets.contender.look ?? {}), skinShade: undefined, skinTone: undefined, hairStyle: 'buzz', faceRegion: '${face.replace(/-[mw][1-4]$/, '')}', faceId: '${face}' }`;
const runs = {
  duel: `boxer.fight([{ preset: 'contender', sex: 'male', look: ${look('iranian-m3')} }], [{ preset: 'contender', sex: 'male', look: ${look('korean-m2')} }], { place: 'meadow', seed: 3 }); `,
  battle: `boxer.fight(Array.from({ length: 30 }, (_, n) => ({ preset: 'contender', name: 'a' + n, sex: 'male', simple: n > 2, look: n === 0 ? ${look('swiss-m3')} : undefined })), Array.from({ length: 30 }, (_, n) => ({ preset: 'contender', name: 'b' + n, simple: n > 2 })), { place: 'field', seed: 5 });`,
};
for (const [name, start] of Object.entries(runs)) {
  await page.evaluate(`(() => { boxer.skipIntro?.(); boxer.closeMenus?.(); ${start} boxer.finishBuilding?.(); })()`);
  let waited = 0;
  for (const at of [0, 300, 1000, 3000, 8000]) {
    await sleep(at - waited); waited = at;
    console.log(name, at, 'ms:', await state()); await shot(`${name}-${at}`);
  }
}
console.log('errors:', JSON.stringify(page.errors.slice(0, 8)).slice(0, 800));
await page.close();
