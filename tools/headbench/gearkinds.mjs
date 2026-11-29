// Every headgear kind the outfits' designs wear (outfits.js OUTFITS), with the first outfit and design that wears it (and its
// helmet design, helmforms.js HELM_DESIGNS, where it names one): the cases gear.mjs can put on a head.
//   node tools/headbench/gearkinds.mjs [--json]
import { OUTFITS } from '../../src/outfits.js';
export function gearKinds() {
  const kinds = {};
  for (const [outfit, spec] of Object.entries(OUTFITS)) {
    (spec.designs ?? []).forEach((design, index) => {
      const head = design.head; if (!head?.kind) return;
      const key = head.design ? `${head.kind}:${head.design}` : head.kind;
      (kinds[key] ??= { kind: head.kind, design: head.design ?? null, outfit, index, count: 0 }).count += 1;
    });
  }
  return kinds;
}
if (import.meta.url === `file://${process.argv[1]}`) {
  const kinds = gearKinds();
  if (process.argv.includes('--json')) console.log(JSON.stringify(kinds));
  else for (const [key, value] of Object.entries(kinds).sort()) console.log(key.padEnd(28), value.outfit, value.index, value.count);
}
