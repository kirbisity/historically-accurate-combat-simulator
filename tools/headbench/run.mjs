// Evaluate a page-side script in the bundled game and print its answer (for one-off probes of the head as built).
//   HEADBENCH_PAGE=... HEADBENCH_PORT=... node tools/headbench/run.mjs SCRIPT.js [OUT.png]
// The script is an expression (an async function called at once is usual); if its answer is an object with `url` (a
// data URL) and OUT is given, the picture is written there and the rest printed.
import { readFileSync, writeFileSync } from 'node:fs';
import { openPage } from './cdp.mjs';
const [script, out] = process.argv.slice(2);
const page = await openPage();
if (!(await page.game())) { console.log('the game did not come up; errors:', JSON.stringify(page.errors.slice(0, 6))); await page.close(); process.exit(1); }
try {
  // (NAPE_FACES, NAPE_PRESET: napeclose.js's faces and body.)
  if (process.env.NAPE_FACES) await page.evaluate(`window.NAPE_FACES = ${JSON.stringify(process.env.NAPE_FACES.split(','))}`);
  // (EXPR: expr.js's settings, as JSON: { EXPR_FACES: [...], EXPR_SIZE: 400, ... }.)
  if (process.env.EXPR) await page.evaluate(`Object.assign(window, ${process.env.EXPR})`);
  if (process.env.NAPE_PRESET) await page.evaluate(`window.NAPE_PRESET = ${JSON.stringify(process.env.NAPE_PRESET)}`);
  const answer = await page.evaluate(readFileSync(script, 'utf8'));
  const parsed = typeof answer === 'string' && answer.startsWith('{') ? JSON.parse(answer) : answer;
  if (parsed && parsed.url && out) { writeFileSync(out, Buffer.from(parsed.url.split(',')[1], 'base64')); delete parsed.url; }
  console.log(JSON.stringify(parsed, null, 1));
} catch (error) { console.log('failed:', String(error).slice(0, 1500)); }
console.log('errors:', JSON.stringify(page.errors.slice(0, 8)).slice(0, 1200));
await page.close();
