// The game's own view of the heads (the bundled page), three screenshots: a 200-man fight (two heroes, 198 crowd men
// of several kits), a duel of helmeted men, and a duel of bearded men, each as the game frames it; and whether the page
// loaded without errors. Usage: node tools/headbench/battle.mjs OUT-PREFIX   (-battle.jpg, -helmets.jpg, -beards.jpg)
import { writeFileSync } from 'node:fs';
import { openPage, sleep } from './cdp.mjs';
const prefix = process.argv[2];
const page = await openPage();
await page.send('Emulation.setDeviceMetricsOverride', { width: 1400, height: 800, deviceScaleFactor: 1, mobile: false });
const up = await page.game();
const shot = async (name) => { const answer = await page.send('Page.captureScreenshot', { format: 'jpeg', quality: 82 }); writeFileSync(`${prefix}-${name}.jpg`, Buffer.from(answer.result.data, 'base64')); };
const kits = ['knight', 'samurai', 'legionary', 'bannerman', 'contender'];
const side = (count, hero) => Array.from({ length: count }, (_, n) => ({ preset: n === 0 ? hero : kits[n % kits.length], name: `${hero}-${n}`, simple: n !== 0 }));
if (up) {
  await page.evaluate(`(() => { boxer.skipIntro?.(); boxer.closeMenus?.(); boxer.fight(${JSON.stringify(side(100, 'knight'))}, ${JSON.stringify(side(100, 'samurai'))}, { place: 'field', seed: 5 }); boxer.finishBuilding?.(); })()`);
  await sleep(9000); await shot('battle');
  await page.evaluate(`(() => { boxer.fight([{ preset: 'knight' }], [{ preset: 'samurai' }], { place: 'meadow', seed: 3 }); boxer.finishBuilding?.(); })()`);
  await sleep(3500); await shot('helmets');
  await page.evaluate(`(() => { const look = boxer.presets.contender.look ?? {}; boxer.fight([{ preset: 'contender', sex: 'male', look: { ...look, skinShade: undefined, skinTone: undefined, facialHair: 'beard', faceRegion: 'iranian', faceId: 'iranian-m1' } }], [{ preset: 'contender', sex: 'male', look: { ...look, skinShade: undefined, skinTone: undefined, facialHair: 'longBeard', faceRegion: 'westAfrican', faceId: 'westAfrican-m1' } }], { place: 'meadow', seed: 3 }); boxer.finishBuilding?.(); })()`);
  await sleep(3500); await shot('beards');
}
console.log('game up:', up, 'errors:', JSON.stringify(page.errors.slice(0, 8)).slice(0, 800));
await page.close();
