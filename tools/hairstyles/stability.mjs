// The hair's stability gates over cases and runs (not part of the game): node tools/hairstyles/stability.mjs URL OUT TAG RUNS [SHOTS] [FRAMES]
// For each case (the woman with long, hime, ringlets and dreads, the man with long): the worst stretch of any moving vertex
// over the duel (gate 1.05), the most any stands over the crown with the head upright (gate 2 cm), and how far apart the
// hang's resting places are across the runs (gate 1 cm). Shots of the first run into OUT.
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const [url, out, tag, runs = '5', shots = '4', frames = '480'] = process.argv.slice(2);
const here = dirname(fileURLToPath(import.meta.url));
const page = readFileSync(join(here, 'stability.js'), 'utf8');
const cases = [
  { style: 'long', female: true, region: 'japan', colour: '#241a14' },
  { style: 'hime', female: true, region: 'japan', colour: '#5a3a22' },
  { style: 'ringlets', female: true, region: 'england', colour: '#5a3a22' },
  { style: 'dreads', female: true, region: 'westAfrica', colour: '#241a14', skin: 'deep' },
  { style: 'long', female: false, region: 'sweden', colour: '#8a6a3a' },
];
// (ONLY=woman/long,man/long: those cases alone. SET='{"friction":0.2}': HAIR_SWING values for the run, to try one.)
const only = process.env.ONLY ? process.env.ONLY.split(',') : null;
const set = process.env.SET ?? '{}';
const rows = [];
for (const entry of cases) {
  if (only && !only.includes(`${entry.female ? 'woman' : 'man'}/${entry.style}`)) continue;
  const results = [];
  for (let run = 0; run < Number(runs); run += 1) {
    const expression = `const CASE = ${JSON.stringify(entry)}; const FRAMES = ${frames}; const SHOTS = ${run === 0 ? shots : 0}; const RUN = ${run}; const TAG = ${JSON.stringify(tag)}; const SET = ${set};\n${page}`;
    const text = execFileSync('node', [join(here, 'cdp.mjs'), process.env.PORT ?? '9357', out, expression, url], { stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 1 << 26 }).toString();
    results.push(JSON.parse(text.slice(text.indexOf('{'))));
  }
  const ok = results.filter((r) => r.tips);
  // The resting places' spread: the furthest any chain's end lies from its mean place over the runs.
  let spread = 0;
  for (let k = 0; k < (ok[0]?.tips.length ?? 0); k += 1) {
    const mean = [0, 1, 2].map((axis) => ok.reduce((sum, r) => sum + r.tips[k][axis], 0) / ok.length);
    for (const r of ok) spread = Math.max(spread, Math.hypot(...[0, 1, 2].map((axis) => r.tips[k][axis] - mean[axis])));
  }
  const row = {
    case: `${entry.female ? 'woman' : 'man'}/${entry.style}`, runs: ok.length,
    stretch: Math.max(...ok.map((r) => r.stretch)), framesOver105: Math.max(...ok.map((r) => r.over105)),
    aboveCrownCm: Math.max(...ok.map((r) => r.above)), framesOver2cm: Math.max(...ok.map((r) => r.over2cm)), ofThemHeadStill: Math.max(...ok.map((r) => r.over2cmStill)), headStillHalfSecond: Math.max(...ok.map((r) => r.over2cmStillHalf ?? -1)),
    restSpreadCm: +spread.toFixed(2), speedAt1p5sCmS: Math.max(...ok.map((r) => r.speed15)), restSpeedCmS: Math.max(...ok.map((r) => r.restSpeed)), latestSlideCmS: Math.max(...ok.map((r) => r.late)), errors: results.filter((r) => !r.tips).map((r) => r.error ?? 'failed'),
  };
  rows.push(row);
  console.log(JSON.stringify(row));
}
writeFileSync(join(out, `${tag}-stability.json`), JSON.stringify(rows, null, 1));
