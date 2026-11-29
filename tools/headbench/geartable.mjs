// gear.mjs's runs as a table by headgear case: for each, over the faces run, how many pairs fail and why. A pair fails where
// the face is cut by the piece's rim (`cut`: points drawn in 5 mm or more that can still be seen) or where a brim or peak
// comes lower over the eyes than headfit.js's clearance less a centimetre's slack (`low`, eye under CLEAR cm, not on a piece
// made to cover the eyes, which gear.mjs cannot tell from a low brim, so `closed` pieces are listed apart).
//   node tools/headbench/geartable.mjs BEFORE.jsonl [AFTER.jsonl] [--md]
import { readFileSync } from 'node:fs';
const CLEAR = 0.7;
const files = process.argv.slice(2).filter((arg) => !arg.startsWith('--'));
const read = (file) => {
  const by = new Map();
  for (const line of readFileSync(file, 'utf8').trim().split('\n')) {
    const row = JSON.parse(line);
    const [name, face] = row.key.split('/');
    if (!by.has(name)) by.set(name, []);
    by.get(name).push({ face, ...row.look, error: row.error });
  }
  return by;
};
const tables = files.map(read);
const summary = (rows = []) => {
  const cut = rows.filter((row) => row.cut > 0);
  const low = rows.filter((row) => !row.closed && row.eye !== null && row.eye !== undefined && row.eye < CLEAR);
  const closed = rows.filter((row) => row.closed).length;
  const fails = rows.filter((row) => row.cut > 0 || (!row.closed && row.eye !== null && row.eye !== undefined && row.eye < CLEAR)).length;
  return { n: rows.length, fails, cut: cut.length, cutMax: Math.max(0, ...rows.map((row) => row.cutMax ?? 0)), low: low.length, eye: Math.min(...rows.map((row) => row.eye ?? Infinity)), closed, errors: rows.filter((row) => row.error).length };
};
const md = process.argv.includes('--md');
const header = ['case', ...files.flatMap((file, k) => [`fails ${k ? 'after' : 'before'}`, 'cut (deepest mm)', 'low', 'closed'])];
if (md) console.log(`| ${header.join(' | ')} |\n|${header.map(() => '---').join('|')}|`);
const totals = files.map(() => ({ n: 0, fails: 0 }));
for (const name of tables[0].keys()) {
  const cells = tables.map((table, k) => {
    const s = summary(table.get(name));
    totals[k].n += s.n; totals[k].fails += s.fails;
    return [`${s.fails}/${s.n}`, `${s.cut} (${s.cutMax.toFixed(0)})`, `${s.low}${s.low ? ` (${s.eye.toFixed(1)} cm)` : ''}`, `${s.closed}${s.errors ? ` ERR ${s.errors}` : ''}`];
  });
  if (md) console.log(`| ${name} | ${cells.flat().join(' | ')} |`);
  else console.log(name.padEnd(22), cells.map((cell) => cell.map((c) => c.padEnd(12)).join('')).join(' || '));
}
console.log(md ? `\n**Pairs failing:** ${totals.map((t, k) => `${k ? 'after' : 'before'} ${t.fails} of ${t.n}`).join(', ')}` : `pairs failing: ${totals.map((t) => `${t.fails}/${t.n}`).join(' -> ')}`);
