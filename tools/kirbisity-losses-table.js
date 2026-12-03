// Kirbisity's loss anatomy: tables of tools/kirbisity-losses.js runs (JSON lines), by tier, cause, enemy weapon, region, state.
// Usage: node tools/kirbisity-losses-table.js <runs.jsonl> [--detail]
import { readFileSync } from 'node:fs';
const tag = process.argv[2];
const rows = readFileSync(tag, 'utf8').trim().split('\n').filter(Boolean).map((l) => JSON.parse(l));
const TIER = { epsilonHorse: 'lancer', delta: 'pike', deltaShot: 'shot' };
const tierName = (t) => TIER[t] ?? t;
const GUN = /arquebus|musket|matchlock|wheellock|pistol|gun|caliver|harquebus|fowler|blunderbuss/i;
const BOW = /bow|arrow|crossbow|yumi|javelin/i;
function cause(l) {
  const why = l.why ?? '';
  const last = [...l.hits].reverse().find((h) => h.by && h.by !== 'red');
  if (l.fled) return 'fled';
  if (l.table) return 'TABLE duel (abstract)';
  if (l.end === 'bledOut') return 'bled out';
  if (/skull broken/.test(why)) return 'skull fracture';
  if (/knocked out cold/.test(why)) return 'head blunt KO';
  if (/moved his whole body/.test(why)) return 'body knocked flat (KO)';
  if (/died of his injuries/.test(why)) return 'trunk trauma';
  if (/stabbed through the head/.test(why)) return 'pierced head';
  if (/shot|arrow/.test(why)) { const w = last?.w ?? l.killerW ?? ''; return BOW.test(w) ? 'arrow' : GUN.test(w) ? 'bullet' : (/arrow/.test(why) ? 'arrow' : 'missile ' + w); }
  if (/: dead$/.test(why)) return `killed (${why.replace(/: dead$/, '')})`;
  if (l.end === 'stopped') return 'stopped (knockdowns)';
  if (l.end === 'pinned') return 'pinned';
  return `${l.end}: ${why}`;
}
const weaponOf = (l) => { const last = [...l.hits].reverse().find((h) => h.by && h.by !== 'red' && (h.k === 'landed' || h.k === 'shot' || h.k === 'crash' || h.k === 'trampled')); if (!last) return l.killerW ?? '?'; if (last.k === 'trampled' || last.k === 'crash') return 'horse ' + last.k; return last.w ?? l.killerW ?? '?'; };
const regionOf = (l) => { const last = [...l.hits].reverse().find((h) => h.by && h.by !== 'red' && h.tg); return last?.tg?.replace(/^[lr](?=[A-Z])/, '') ?? '?'; };
const enemyUnitOf = (l) => l.killer ?? [...l.hits].reverse().find((h) => h.by && h.by !== 'red')?.by ?? '?';
const all = rows.flatMap((r) => r.losses.map((l) => ({ ...l, enemy: r.enemy, map: r.map, seed: r.seed, tierN: tierName(l.tier) })));
console.log(`${tag}: ${rows.length} battles, ${rows.filter((r) => r.winner === 'red').length} won, ${all.length} lost`);
const table = (title, key, col = (l) => l.tierN) => {
  const m = new Map(); const cols = new Set();
  for (const l of all) { const k = key(l); const c = col(l); cols.add(c); const row = m.get(k) ?? new Map(); row.set(c, (row.get(c) ?? 0) + 1); row.set('ALL', (row.get('ALL') ?? 0) + 1); m.set(k, row); }
  const cs = [...cols].sort(); cs.push('ALL');
  console.log(`\n## ${title}`); console.log(['', ...cs].map((c, i) => i ? String(c).slice(0, 9).padStart(10) : ''.padEnd(34)).join(''));
  for (const [k, row] of [...m].sort((a, b) => b[1].get('ALL') - a[1].get('ALL'))) console.log([String(k).slice(0, 33).padEnd(34), ...cs.map((c) => String(row.get(c) ?? '').padStart(10))].join(''));
};
table('resolved by x tier', (l) => l.fled ? 'fled' : l.table ? 'table duel' : 'physics');
table('cause x tier', cause);
table('PHYSICS-only cause x tier', (l) => l.table || l.fled ? '(table/fled)' : cause(l));
table('cause x enemy', cause, (l) => l.enemy);
table('enemy weapon (last hit) x tier', weaponOf);
table('region (last hit) x tier', regionOf);
table('state x tier', (l) => `${l.mounted0 ? (l.mounted ? 'mounted' : (l.unhorsed ? 'unhorsed' : 'dismounted')) : 'foot'}${['down', 'rising'].includes(l.before) || l.crawling ? ' on ground' : ''}`);
table('isolation (foes:friends within 4 m) x tier', (l) => l.foes === 0 ? 'no foe near' : l.friends === 0 ? `alone vs ${Math.min(l.foes, 3)}${l.foes >= 3 ? '+' : ''}` : l.foes > l.friends ? 'outnumbered' : 'supported');
table('time x tier', (l) => l.t < 30 ? '<30s' : l.t < 60 ? '30-60s' : l.t < 120 ? '60-120s' : '120s+');
table('enemy unit x tier', enemyUnitOf);
table('big head hit (hdv>2) before loss', (l) => l.hits.some((h) => h.tg === 'head' && h.hdv > 2) ? 'had big head hit' : 'no big head hit');
table('helmet knocked off', (l) => l.hits.some((h) => (h.fx ?? []).some((x) => /knocked off/.test(x))) ? 'helmet off' : 'helmet on');
if (process.argv.includes('--detail')) for (const l of all) console.log(l.enemy, l.map, l.seed, l.tierN, l.t, cause(l), weaponOf(l), regionOf(l), JSON.stringify(l.hits.slice(-3).map((h) => [h.k, h.w, h.tg, h.harm, h.hdv, (h.fx ?? []).join('|')])));
