// Heads against headgear, measured: tools/clipcheck's poke-through detector (every drawn vertex read back from the
// vertex stage; the area of an inner surface out through the one over it, cm2) on men and women wearing a spread of
// helmets and hats over given reference faces' own heads, at rest and at four moments of a duel, counting only what
// lies on the head's bone (`head`: skin, hair or a liner out through the headgear, and the headgear through itself)
// and on the neck's. The same on unchanged main (which has no such face ids and deals a face of the same origin) is the
// gate: no worse.
//   HEADBENCH_PAGE=... node tools/headbench/gear.mjs OUT.jsonl faceId [faceId ...]
// A line a run: { key, head: { rest, mean, max }, neck: {...}, pairs: the commonest pairs on the head }, and a
// summary by helmet at the end. CASES=knight,templar limits the helmets.
import { readFileSync, appendFileSync, writeFileSync } from 'node:fs';
import { openPage } from './cdp.mjs';
const [out, ...faces] = process.argv.slice(2);
const CASES = {
  knight: { preset: 'knight' }, greatHelm: { preset: 'templar' }, kabuto: { preset: 'samurai' }, toseiKabuto: { preset: 'kanabo' },
  galea: { preset: 'legionary' }, mongol: { preset: 'kheshig' }, steppeHelm: { preset: 'saber' }, mingHelm: { preset: 'guandao' },
  mingHat: { preset: 'swordShield' }, turban: { preset: 'azap', outfit: { kind: 'azap', design: 3 } }, hood: { preset: 'sohei' }, kettleHat: { preset: 'pike' },
};
const wanted = (process.env.CASES ?? Object.keys(CASES).join(',')).split(',');
const page = await openPage();
if (!(await page.game(300))) { console.log('the game did not come up', JSON.stringify(page.errors.slice(0, 5))); await page.close(); process.exit(1); }
for (const file of ['clipdetect.js', 'cliprun.js']) await page.evaluate(`(async () => { ${readFileSync(new URL(`../clipcheck/${file}`, import.meta.url), 'utf8')} })()`);
writeFileSync(out, '');
const rows = [];
for (const name of wanted) {
  for (const face of faces) {
    const sex = /-w[1-4]$/.test(face) ? 'female' : 'male';
    const result = JSON.parse(await page.evaluate(`(async () => {
      boxer.skipIntro?.(); boxer.closeMenus?.();
      const c = ${JSON.stringify(CASES[name])}; const base = boxer.presets[c.preset].look ?? {};
      const worn = __clipRun.man({ preset: c.preset, sex: '${sex}', ...(c.outfit ? { outfit: c.outfit } : {}), look: { ...base, skinShade: undefined, skinTone: undefined, faceRegion: '${face.replace(/-[mw][1-4]$/, '')}', faceId: '${face}' } }, { preset: 'contender' });
      await new Promise((resolve) => setTimeout(resolve, 600));
      const ref = __clip.capture(0); const frames = [ref];
      for (let n = 0; n < 4; n += 1) { boxer.playFrames(15); frames.push(__clip.capture(0)); }
      const analysed = __clip.analyse(frames);
      const view = boxer.state.views[0];
      const of = (bone) => { const values = analysed.map((r) => r.byBone[bone] ?? 0); const motion = values.slice(1); return { rest: values[0], mean: +(motion.reduce((a, b) => a + b, 0) / motion.length).toFixed(2), max: Math.max(...motion) }; };
      const pairs = {}; for (const r of analysed) for (const [label, count] of r.top) if (/@head$/.test(label)) pairs[label] = Math.max(pairs[label] ?? 0, count);
      boxer.capture(false);
      return JSON.stringify({ head: of('head'), neck: of('neck'), pairs, photoHead: Boolean(view.head?.shell?.mesh?.material?.userData?.photoFace), faceHidden: Boolean(view.faceHidden), outfit: worn[0] });
    })()`).catch((error) => JSON.stringify({ error: String(error).slice(0, 300) })));
    const row = { key: `${name}/${face}`, ...result }; rows.push(row);
    appendFileSync(out, JSON.stringify(row) + '\n');
    console.log(row.key, result.error ?? `head rest ${result.head.rest} mean ${result.head.mean} max ${result.head.max} | neck rest ${result.neck.rest} mean ${result.neck.mean} | photo head ${result.photoHead}`);
  }
}
console.log('errors:', JSON.stringify(page.errors.slice(0, 8)).slice(0, 800));
await page.close();
