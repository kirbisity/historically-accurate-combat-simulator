// Every outfit's armour as worn whole (each design of each kit): the protection protectionAt finds at each struck part along
// it, the kit's weight, gaps and cover. `node tools/armour-snapshot.js` writes test/data/armour-snapshot.json, the reference
// test/armoursnapshot.test.js holds the kits to (the arm slot, outfits.js armChoices, must leave every whole set as it was).
import { writeFileSync, mkdirSync } from 'node:fs';
import { gearTraits, OUTFITS, OUTFIT_KEYS } from '../src/outfits.js';
import { protectionAt } from '../src/physics.js';

const KEYS = ['trunk', 'head', 'lUpperArm', 'rUpperArm', 'lForearm', 'rForearm', 'lHand', 'rHand', 'lThigh', 'rThigh', 'lShank', 'rShank'];
const ALONG = [null, 0.05, 0.2, 0.35, 0.5, 0.65, 0.8, 0.9, 0.97];
const round = (value) => (typeof value === 'number' ? Math.round(value * 1e6) / 1e6 : value);

/** One kit's armour as protectionAt finds it, its weight, gaps and cover. */
export function gearSnapshot(gear) {
  const at = {};
  for (const key of KEYS) {
    at[key] = ALONG.map((along) => {
      const guard = protectionAt(gear, key, along);
      return [round(guard.blunt ?? 0), round(guard.cut ?? 0), round(guard.pierce ?? 0), guard.stuff ?? null, Boolean(guard.deflects)];
    });
  }
  return JSON.parse(JSON.stringify({ extraMass: round(gear.extraMass), gaps: gear.gaps, handCover: gear.handCover, cover: gear.cover, helmFace: gear.helmFace, at }));
}

export function armourSnapshot() {
  const out = {};
  for (const kind of OUTFIT_KEYS) {
    OUTFITS[kind].designs.forEach((_, design) => {
      out[`${kind}/${design}`] = gearSnapshot(gearTraits({ outfit: { kind, design } }));
    });
  }
  return out;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  mkdirSync(new URL('../test/data/', import.meta.url), { recursive: true });
  writeFileSync(new URL('../test/data/armour-snapshot.json', import.meta.url), JSON.stringify(armourSnapshot()));
  console.log('wrote test/data/armour-snapshot.json');
}
