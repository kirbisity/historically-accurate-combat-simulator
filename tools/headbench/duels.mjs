// The page loads and three duels of helmeted and hatted men run with no page errors (the headgear fit at build).
//   HEADBENCH_PAGE=... node tools/headbench/duels.mjs
import { openPage, sleep } from './cdp.mjs';
const page = await openPage();
const up = await page.game(300);
const out = [];
if (up) for (const [a, b, place] of [['samurai', 'lineInfantry', 'meadow'], ['kheshig', 'sohei', 'colosseum'], ['pike', 'swordShield', 'meadow']]) {
  out.push(await page.evaluate(`(async () => { boxer.skipIntro?.(); boxer.closeMenus?.(); boxer.duelDemo('${a}', '${b}', '${place}', 3); boxer.finishBuilding?.(); boxer.playFrames(240); await new Promise((r) => setTimeout(r, 500)); return '${a} v ${b}: ' + boxer.state.world.fighters.map((f) => (f.health ?? f.hp ?? '?')).join(', '); })()`).catch((e) => `${a} v ${b} failed ${String(e).slice(0, 200)}`));
  await sleep(500);
}
console.log(up ? 'game up' : 'game did not come up', out, 'errors:', JSON.stringify(page.errors.filter((e) => !/favicon/.test(e)).slice(0, 8)));
await page.close();
