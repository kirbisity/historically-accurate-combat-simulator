// Each face set's tone on the game's ladder (src/skintones.js SKIN_TONES), read off its faces' cheeks (the manifest's `skin`):
// the median brightness of its eight faces against the ladder's tones' brightness, the nearest tone. Prints the table for
// src/faceregions.js REGION_TONES (which keeps their order, a step lighter: the photos are exposed darker than the ladder).
// Usage: node tools/photofaces/ft_tones.mjs [assets/faces/manifest.json]
import { readFileSync } from 'node:fs';
import { SKIN_LADDER, SKIN_TONES, luminance } from '../../src/skintones.js';

const manifest = JSON.parse(readFileSync(process.argv[2] ?? 'assets/faces/manifest.json', 'utf8'));
const bySet = {};
for (const face of Object.values(manifest.faces)) (bySet[face.set] ??= []).push(luminance(parseInt(face.skin.slice(1), 16)));
const ladder = SKIN_LADDER.map((tone) => [tone, luminance(SKIN_TONES[tone])]);
const out = {};
for (const [set, values] of Object.entries(bySet)) {
  values.sort((a, b) => a - b);
  const median = (values[3] + values[4]) / 2;
  out[set] = ladder.reduce((best, entry) => (Math.abs(entry[1] - median) < Math.abs(best[1] - median) ? entry : best))[0];
  console.error(set.padEnd(20), median.toFixed(3), out[set]);
}
console.log(JSON.stringify(out));
