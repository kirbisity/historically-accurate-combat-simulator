// The face customiser end to end on its own page (facecustom.html, the modules as they are in src): a photo face
// picked from the picker, a slider moved to its end, a preset taken, a photo face again with a makeup look, another
// view, another hair style; a screenshot after each and the page's errors.
//   node tools/headbench/custom.mjs OUT-PREFIX [faceId] [look]
import { writeFileSync } from 'node:fs';
import { openPage, sleep } from './cdp.mjs';
const [prefix, faceId = 'japanese-w4', look = 'korean'] = process.argv.slice(2);
const base = (process.env.HEADBENCH_PAGE ?? 'http://127.0.0.1:8997/dist/x').replace(/\/dist\/.*$/, '');
// (IN_GAME=1: the screen opened inside the bundled game instead, as its Settings opens it.)
const inGame = Boolean(process.env.IN_GAME);
const page = await openPage(inGame ? process.env.HEADBENCH_PAGE : `${base}/facecustom.html`);
if (inGame) { await page.game(); await page.evaluate(`(() => { boxer.skipIntro?.(); boxer.closeMenus?.(); document.querySelectorAll('.screen').forEach((s) => { s.hidden = true; }); const root = document.getElementById('face-screen'); root.hidden = false; root.style.display = ''; globalThis.faceCustom = faceCustomScreen(root, {}); })()`); }
await page.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 860, deviceScaleFactor: 1, mobile: false });
for (let tries = 0; tries < 120 && !(await page.evaluate('Boolean(globalThis.faceCustom)').catch(() => false)); tries += 1) await sleep(500);
const shot = async (name) => { await sleep(3500); const { result } = await page.send('Page.captureScreenshot', { format: 'jpeg', quality: 80 }); writeFileSync(`${prefix}-${name}.jpg`, Buffer.from(result.data, 'base64')); };
const run = (code) => page.evaluate(`(() => { ${code} })()`);
const said = [];
await shot('1-open');
said.push(await run(`const s = document.querySelector('.face-photo-set'); s.value = ${JSON.stringify(faceId.replace(/-[mw][1-4]$/, ''))}; s.dispatchEvent(new Event('change', { bubbles: true })); const b = document.querySelector('button[data-face="${faceId}"]'); if (!b) return 'no picker button'; b.click(); return 'picked ' + faceCustom.face().photo + ', sex ' + faceCustom.face().sex;`));
await shot('2-photo');
said.push(await run(`const ranges = [...document.querySelectorAll('.face-panel input[type=range]')]; if (!ranges.length) return 'no sliders'; const r = ranges.find((x) => /jaw/i.test(x.closest('label, div')?.textContent ?? '')) ?? ranges[0]; const before = JSON.stringify(faceCustom.face().sliders ?? {}).length; r.value = r.max; r.dispatchEvent(new Event('input', { bubbles: true })); r.dispatchEvent(new Event('change', { bubbles: true })); return ranges.length + ' sliders; moved "' + (r.closest('label, div')?.textContent ?? '').trim().slice(0, 30) + '" to ' + r.value + '; photo still ' + faceCustom.face().photo;`));
await shot('3-slider');
said.push(await run(`const s = document.querySelector('.face-preset'); const other = [...s.options].map((o) => o.value).find((v) => v !== s.value); s.value = other; s.dispatchEvent(new Event('change', { bubbles: true })); return 'preset ' + faceCustom.face().preset + ', photo ' + faceCustom.face().photo;`));
await shot('4-preset');
said.push(await run(`const b = document.querySelector('button[data-face="${faceId}"]') ?? (() => { const s = document.querySelector('.face-photo-set'); s.value = ${JSON.stringify(faceId.replace(/-[mw][1-4]$/, ''))}; s.dispatchEvent(new Event('change', { bubbles: true })); return document.querySelector('button[data-face="${faceId}"]'); })(); b.click(); const selects = [...document.querySelectorAll('.face-panel select')]; const m = selects.find((x) => [...x.options].some((o) => o.value === 'softGlam')); if (!m) return 'no makeup select'; m.value = ${JSON.stringify(look)}; m.dispatchEvent(new Event('change', { bubbles: true })); return 'photo ' + faceCustom.face().photo + ', makeup ' + JSON.stringify(faceCustom.face().makeup).slice(0, 80);`));
await shot('5-makeup');
said.push(await run(`const v = [...document.querySelectorAll('.face-views button')]; const q = v.find((x) => /quarter|three/i.test(x.dataset.view)) ?? v[1]; q?.click(); return 'view ' + (q?.dataset.view ?? 'none') + ' of ' + v.map((x) => x.dataset.view).join(',');`));
await shot('6-view');
said.push(await run(`const s = document.querySelector('.face-hair-style'); const options = [...s.options].map((o) => o.value); s.value = options.find((o) => /bun|long|braid/i.test(o)) ?? options[options.length - 1]; s.dispatchEvent(new Event('change', { bubbles: true })); return 'hair ' + s.value + ' of ' + options.length;`));
await shot('7-hair');
console.log(said.join('\n')); console.log('errors:', JSON.stringify(page.errors.slice(0, 8)));
await page.close();
