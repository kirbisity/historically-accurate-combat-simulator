// The faction and period assignment table (not part of the game), from haircustoms.js: node tools/hairstyles/assign.mjs
globalThis.THREE = {};
const root = new URL('../../src/', import.meta.url).href;
const { HAIR_CUSTOMS, KIT_HAIR, FACTION_HAIR } = await import(root + 'haircustoms.js');
const { OUTFITS } = await import(root + 'outfits.js');
const { HAIR_STYLE_KEYS } = await import(root + 'hairmass.js');
const users = {};
for (const [kind, o] of Object.entries(OUTFITS)) {
  const key = KIT_HAIR[kind] ?? FACTION_HAIR[o.faction] ?? 'modern';
  (users[key] ??= []).push(kind + (o.hairStyle ? ` (kit: ${o.hairStyle} for every man)` : ''));
}
const pct = (o) => Object.entries(o).map(([s, v]) => `${s} ${Math.round((v * 100) / Object.values(o).reduce((a, b) => a + b, 0))}%`).join(', ');
let out = '| Custom | Kits (units) | Men | Women | Why |\n|---|---|---|---|---|\n';
for (const [key, c] of Object.entries(HAIR_CUSTOMS)) out += `| ${key} | ${(users[key] ?? []).join(', ') || '-'} | ${pct(c.male)} | ${pct(c.female)} | ${c.why} |\n`;
let per = '\n| Style | Dealt to (custom: men% / women%) |\n|---|---|\n';
for (const s of HAIR_STYLE_KEYS) {
  const where = [];
  for (const [key, c] of Object.entries(HAIR_CUSTOMS)) {
    const t = (o) => (o[s] ? Math.round((o[s] * 100) / Object.values(o).reduce((a, b) => a + b, 0)) : 0);
    if (t(c.male) || t(c.female)) where.push(`${key} ${t(c.male)}/${t(c.female)}`);
  }
  per += `| ${s} | ${where.join('; ') || 'nowhere: builder and face customizer only'} |\n`;
}
console.log(out + per);
