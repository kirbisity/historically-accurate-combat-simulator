// Summarise headmeasure.js's answer (stdin: run.mjs's output): a line a face, its outline by height with -v; with --pick, the
// faces at the extremes of each measure for each sex and the median (the heads gear.mjs puts headgear on), and --save=FILE
// keeps the whole answer as JSON.
import { writeFileSync } from 'node:fs';
let text = '';
process.stdin.on('data', (chunk) => { text += chunk; }).on('end', () => {
  const json = JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('errors:')));
  const save = process.argv.find((arg) => arg.startsWith('--save='));
  if (save) writeFileSync(save.slice(7), JSON.stringify(json));
  const keys = ['crown', 'breadth', 'length', 'browOverEye', 'browX', 'eyeY'];
  if (process.argv.includes('--pick')) {
    const picks = new Set();
    for (const sex of ['m', 'w']) {
      const faces = Object.entries(json).filter(([face]) => new RegExp(`-${sex}[1-4]$`).test(face));
      for (const key of keys) {
        const sorted = [...faces].sort((a, b) => a[1][key] - b[1][key]);
        const [low, high, mid] = [sorted[0], sorted.at(-1), sorted[Math.floor(sorted.length / 2)]];
        console.log(sex, key.padEnd(12), 'low', low[0], low[1][key], 'median', mid[0], mid[1][key], 'high', high[0], high[1][key]);
        picks.add(low[0]); picks.add(high[0]);
      }
    }
    console.log('picked:', [...picks].join(','));
    return;
  }
  for (const [face, m] of Object.entries(json)) {
    console.log(face, keys.map((key) => `${key} ${m[key]}`).join(' '));
    if (process.argv.includes('-v')) for (const [y, band] of Object.entries(m.bands)) console.log('   ', y, JSON.stringify(band));
  }
});
