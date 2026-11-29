// Heads against headgear, measured: tools/clipcheck's poke-through detector (every drawn vertex read back from the
// vertex stage; the area of an inner surface out through the one over it, cm2) on men and women wearing a spread of
// helmets and hats over given reference faces' own heads, at rest and at four moments of a duel, counting only what
// lies on the head's bone (`head`: skin, hair or a liner out through the headgear, and the headgear through itself)
// and on the neck's; and what the detector cannot see because headtuck.js has drawn the head in under it (gearlook.js):
// the face cut by a rim (`cut`, points that can still be seen, `cutMax` mm), the rim's height over the eyes and the brow
// (`eye`, `brow`, cm) and whether the piece closes over the eyes.
//   HEADBENCH_PAGE=... node tools/headbench/gear.mjs OUT.jsonl faceId [faceId ...]
// A line a run: { key, head: { rest, mean, max }, neck: {...}, look: {...}, pairs: the commonest pairs on the head }.
// CLIP=1 runs the clip detector too (slow). CASES=knight,templar limits the cases; CASES=all takes every headgear kind an outfit's design wears (gearkinds.mjs), the
// animals' and machines' heads left out, and the props an unarmed man wears (`unskilled`).
import { readFileSync, appendFileSync, writeFileSync } from 'node:fs';
import { openPage } from './cdp.mjs';
import { gearKinds } from './gearkinds.mjs';
const [out, ...faces] = process.argv.slice(2);
// (CLIP=1: the clip detector too, a duel in the Colosseum and five captures a case; without it, the man stood in a meadow.)
const CLIP = process.env.CLIP === '1';
const NAMED = {
  knight: { preset: 'knight' }, greatHelm: { preset: 'templar' }, kabuto: { preset: 'samurai' }, toseiKabuto: { preset: 'kanabo' },
  galea: { preset: 'legionary' }, mongol: { preset: 'kheshig' }, steppeHelm: { preset: 'saber' }, mingHelm: { preset: 'guandao' },
  mingHat: { preset: 'swordShield' }, turban: { preset: 'azap', outfit: { kind: 'azap', design: 3 } }, hood: { preset: 'sohei' }, kettleHat: { preset: 'pike' },
  shako: { preset: 'lineInfantry' }, unskilled: { preset: 'unskilled' },
};
const NOT_WORN = /Head$|^proximityHood$/;
const CASES = { ...NAMED };
for (const [key, value] of Object.entries(gearKinds())) if (!NOT_WORN.test(value.kind)) CASES[key] = { preset: 'contender', outfit: { kind: value.outfit, design: value.index } };
const wanted = process.env.CASES === 'all' ? Object.keys(CASES) : !process.env.CASES ? Object.keys(NAMED) : process.env.CASES.split(',');
const page = await openPage();
if (!(await page.game(300))) { console.log('the game did not come up', JSON.stringify(page.errors.slice(0, 5))); await page.close(); process.exit(1); }
for (const file of [...(CLIP ? ['../clipcheck/clipdetect.js', '../clipcheck/cliprun.js'] : []), 'gearlook.js']) await page.evaluate(`(async () => { ${readFileSync(new URL(file, import.meta.url), 'utf8')} })()`);
writeFileSync(out, '');
for (const name of wanted) {
  for (const face of faces) {
    const sex = /-w[1-4]$/.test(face) ? 'female' : 'male';
    const result = JSON.parse(await page.evaluate(`(async () => {
      boxer.skipIntro?.(); boxer.closeMenus?.();
      const c = ${JSON.stringify(CASES[name])}; const base = boxer.presets[c.preset].look ?? {};
      const entry = { preset: c.preset, sex: '${sex}', ...(c.outfit ? { outfit: c.outfit } : {}), look: { ...base, skinShade: undefined, skinTone: undefined, faceRegion: '${face.replace(/-[mw][1-4]$/, '')}', faceId: '${face}' } };
      let worn = null; let of = () => null; const pairs = {};
      if (${CLIP}) {
        worn = __clipRun.man(entry, { preset: 'contender' });
        await new Promise((resolve) => setTimeout(resolve, 300));
        const ref = __clip.capture(0); const frames = [ref];
        for (let n = 0; n < 4; n += 1) { boxer.playFrames(15); frames.push(__clip.capture(0)); }
        const analysed = __clip.analyse(frames);
        of = (bone) => { const values = analysed.map((r) => r.byBone[bone] ?? 0); const motion = values.slice(1); return { rest: values[0], mean: +(motion.reduce((a, b) => a + b, 0) / motion.length).toFixed(2), max: Math.max(...motion) }; };
        for (const r of analysed) for (const [label, count] of r.top) if (/@head$/.test(label)) pairs[label] = Math.max(pairs[label] ?? 0, count);
        boxer.capture(false);
      } else {
        boxer.fight([entry], [{ preset: 'contender' }], { place: 'meadow', seed: 1 });
        boxer.finishBuilding(); boxer.playFrames(2);
        worn = boxer.state.world.fighters.map((fighter) => fighter.inputs?.outfit ?? null);
      }
      const view = boxer.state.views[0];
      const fit = view.helmetWorn?.userData.headFit ?? (view.headProps ?? []).map((prop) => prop.worn.userData.headFit).find(Boolean) ?? null; const t0 = performance.now(); const look = __gearLook.measure(view); look.ms = Math.round(performance.now() - t0); look.fit = fit;
      return JSON.stringify({ head: of('head'), neck: of('neck'), look, pairs, photoHead: Boolean(view.head?.shell?.mesh?.material?.userData?.photoFace), faceHidden: Boolean(view.faceHidden), outfit: worn[0] });
    })()`).catch((error) => JSON.stringify({ error: String(error).slice(0, 300) })));
    const row = { key: `${name}/${face}`, ...result };
    appendFileSync(out, JSON.stringify(row) + '\n');
    const look = result.look ?? {};
    console.log(row.key, result.error ?? `${result.head ? `head rest ${result.head.rest} mean ${result.head.mean} max ${result.head.max} | ` : ''}cut ${look.cut} dent ${look.dent} (${look.cutMax} mm) eye ${look.eye} brow ${look.brow}${look.closed ? " closed" : ""}${look.cut && process.env.WHERE ? ' at ' + JSON.stringify(look.cutAt) : ''}${look.fit ? ' fit ' + JSON.stringify(look.fit) : ''}`);
  }
}
console.log('errors:', JSON.stringify(page.errors.slice(0, 8)).slice(0, 800));
await page.close();
