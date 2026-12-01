// Horses: the breeds men rode to war, the armour some of them wore, and who
// rode. A man rides if his kit says so (an outfit's `horse`: the breed his
// people rode) and his horse is barded if it says that too (`barding`).
// Nothing here names a character; the outfits name their horses.

import { FACTIONS, factionOf, OUTFITS, outfitOf } from './outfits.js';
import { ROBOT_DOGS, ROBOT_SHELL } from './robotdogs.js';

/**
 * The breeds, each as it went to war. `mass` (kg) unladen; `withers` (m)
 * the height at the shoulder (everything else is drawn and struck to that
 * scale); `gallop`, `canter`, `trot`, `walk` (m/s) its paces unladen;
 * `accel` (m/s²) how hard it gets away and pulls up; `lateral` (m/s²) the
 * sideways pull it can lean into a turn at speed (a turn's radius is
 * speed² / lateral); `spin` (rad/s) turning on the spot. Its load
 * (rider, his kit, the barding) slows it (`HORSE_LOAD`).
 * Sources: the weights and heights of medieval horse bones (Clark, *The
 * Medieval Horse and its Equipment*; Ameen et al. 2021: few war horses over
 * 14.2–15 hands); racing and polo figures for speed and turning (a gallop
 * 12–17 m/s unladen at best, a polo pony's turns at ~0.7 g). Each breed's
 * height and weight by its own line below. Paces go with size and build: the
 * small horses no faster than the riding horses, the heaviest the slowest
 * away and the widest in a turn; none tuned to a fight.
 * Gallops raised and `accel` eased a fifth (2026-11-13, the user's call: a horse fight a fight of momentum): a ridden
 * horse's flat-out sprint is ~14-16 m/s (polo ponies 14-15 timed, endurance Arabs ~15, a Thoroughbred's 17-19 unladen
 * and lightly ridden), the heavy great horse ~11-12; and from a stand a horse takes 4-6 s to its full gallop (its first
 * strides ~3 m/s² falling off as it gathers speed), not 3: so a man who must turn or check loses ground he cannot buy back.
 */
export const HORSES = {
  // The great horse of the knights: deep and strong, not fast, and no giant: most war horses' bones stand 14–15.2 hands
  // (142–157 cm) and few over 15 (Clark 2004; Ameen et al. 2021, the English medieval horse bones), a heavy-boned horse of
  // that height ~550 kg (was 1.58 m, 600 kg).
  destrier: { label: 'Destrier', mass: 560, withers: 1.55, gallop: 11.5, canter: 5.8, trot: 3.6, walk: 1.6, accel: 2.6, lateral: 5.5, spin: 1.3, coats: ['#3a2a1e', '#5a3a22', '#2a2622', '#8a8a86'] },
  // The riding warhorse (courser, jennet, Andalusian; a Han or Ferghana horse; the Romans' cavalry horses): lighter, quicker.
  // The courser of the same bones as the destrier's lower half (Clark 2004); the Roman cavalry horses of the frontier finds
  // 1.40–1.50 m (Junkelmann, *Die Reiter Roms*, 1990–92); ~14.3 hands, ~470 kg (was 1.52 m, 480 kg).
  warhorse: { label: 'Warhorse', mass: 470, withers: 1.5, gallop: 14, canter: 6, trot: 3.6, walk: 1.6, accel: 2.9, lateral: 6.5, spin: 1.5, coats: ['#6a3a1c', '#4a2a18', '#2a2420', '#9a6a3a'] },
  // The Arab horse of Saladin's horsemen: light, fast, quick to turn. The breed stands 142–152 cm and weighs 380–450 kg
  // (the breed societies' standard; Edwards, *The Arabian*, 1973) (was 1.48 m, 430 kg).
  arabian: { label: 'Arabian', mass: 420, withers: 1.47, gallop: 14.5, canter: 6.2, trot: 3.7, walk: 1.7, accel: 3.2, lateral: 7, spin: 1.7, coats: ['#d8d2c6', '#7a4a24', '#5a3a22', '#3a2a20'] },
  // The Turkoman (Turkmen) horse of Central Asia, the Akhal-Teke's kind: the Nisaean horse of the Parthian and Persian
  // cataphracts, the Turkmen frontier warriors' and the Ottoman sipahi's: tall, lean, long in the leg, a racer's
  // endurance. 145–160 cm, 400–450 kg (the Akhal-Teke's breed figures, Hendricks, *International Encyclopedia of Horse
  // Breeds*, 1995); quick, a little less handy than the smaller Arab.
  turkoman: { label: 'Turkoman horse', mass: 430, withers: 1.53, gallop: 14.5, canter: 6.2, trot: 3.7, walk: 1.7, accel: 3.1, lateral: 6.8, spin: 1.6, coats: ['#b08a52', '#6a4a2a', '#3a2a20', '#c8b89a', '#4a3a30'] },
  // The steppe horse (Mongol and Kipchak; the Jurchen picks are HORSES.manchu): small, hardy, quick to turn. 12–14 hands (122–142 cm), the
  // Mongolian horse's mean 127–128 cm (Oklahoma State University, *Breeds of Livestock*), the Chinese Mongolian horse's
  // 1.28 m, 300–360 kg (Hendricks 1995); a little under its old 1.34 m and 320 kg. Its gallop is a long-distance runner's
  // (Mongolian horses race 15–30 km), no faster than a riding horse's over a sprint.
  steppe: { label: 'Steppe horse', mass: 300, withers: 1.3, gallop: 13, canter: 5.8, trot: 3.4, walk: 1.6, accel: 3.0, lateral: 7, spin: 1.8, coats: ['#8a6a42', '#5a4030', '#2a2420', '#b8a888', '#6a5a4a'] },
  // The Ming border army's horse: steppe-bred, but the pick of what the Ming bought at the Liaodong horse markets (from
  // the Mongols and Jurchens) and through the tea-horse trade of the northwest (the tea-horse offices of Xining, Hezhou and
  // Taozhou, horses of the Tibetan uplands: Rossabi, 'The Tea and Horse Trade with Inner Asia during the Ming', *Journal
  // of Asian History* 4, 1970), the Hequ kind among them, larger than the Mongolian (the Hequ horse ~1.32–1.40 m, ~350 kg:
  // Chinese breed surveys, as quoted secondhand). The generals' household cavalry rode the best of it. A little bigger than the Japanese horse: at
  // Byeokjegwan (1593) the Japanese coveted the Ming's big horses (Tachibana house papers, as quoted secondhand).
  // The generals' household riders had the pick of it: the top of the Hequ's height and over its weight, a sturdier horse
  // than the herd's (the user's call, 2026-11-09; was 1.36 m, 350 kg), a little slower away and wider in a turn for it.
  mingBorder: { label: 'Ming border horse', mass: 380, withers: 1.4, gallop: 13, canter: 5.8, trot: 3.5, walk: 1.6, accel: 2.8, lateral: 6.6, spin: 1.65, coats: ['#6a4a2a', '#8a6a42', '#2a2420', '#5a3a22', '#b8a888'] },
  // The Manchurian horse of the Jurchen heavy horsemen (the Jin's Iron Pagoda, 1140; the Later Jin's Bayara guard, 1619):
  // the steppe horse's kind, bred on the grass of the Liao and Sungari valleys and bought from the Khorchin and Khalkha
  // Mongols, the guard's picked from the herds as the Ming generals' were from theirs: a little over the Mongolian's size
  // (the user's call, 2026-11-09; they rode HORSES.steppe), under the Ming border army's pick.
  manchu: { label: 'Manchurian horse', mass: 330, withers: 1.34, gallop: 13, canter: 5.8, trot: 3.4, walk: 1.6, accel: 3.0, lateral: 6.9, spin: 1.75, coats: ['#5a4030', '#8a6a42', '#2a2420', '#6a4a2a', '#b8a888'] },
  // The Japanese horse of the samurai (the Kiso and Misaki kind): small and stocky. The horse bones of medieval Kamakura
  // (the Zaimokuza site, 1333) stand ~109–140 cm, most about 130 (Hayashida Shigeyuki 1957, as quoted secondhand in the
  // surveys of Japan's native breeds); the Kiso horse today ~133 cm, the Misaki ~130 cm: ~1.29 m, ~300 kg (was
  // 1.30 m, 320 kg). Slower than the steppe horse and less handy (shorter-legged, heavier in the forehand).
  japanese: { label: 'Japanese horse', mass: 300, withers: 1.29, gallop: 11.5, canter: 5.4, trot: 3.3, walk: 1.5, accel: 2.7, lateral: 6.5, spin: 1.7, coats: ['#3a2a1e', '#6a4a2a', '#2a2420', '#8a6a4a'] },
};

/**
 * What a load does to a horse: comfortable up to `easy` of its own weight
 * (cavalry manuals: a fifth to a quarter); past that its paces fall by
 * `slows` per unit of weight over (a 300 kg steppe horse under a 100 kg
 * man in iron and 30 kg of barding gallops a fifth slower). Getting away
 * and pulling up go as its own weight to its weight laden.
 */
// `tires`: and it is blown the sooner at a gallop, by `tires` per unit of its weight over `easy` (physics/mounted.js
// horseTiring): a horse's cost of carrying grows with the load, and past a fifth of its weight faster than the load
// (Wickler et al., J. Exp. Biol. 2001, loaded trotting horses; the cavalry manuals' fifth to a quarter for a long march, a
// third for a short one only). A horse carrying 30% of its weight is blown at the gallop in ~70% of the time of one carrying
// a fifth (60 s → ~43 s), the Iron Pagoda's Manchurian horse (330 kg under ~175 kg of man, iron and barding: over half its
// weight) in under 30 s.
export const HORSE_LOAD = { easy: 0.2, slows: 0.9, least: 0.6, tires: 4 };

/**
 * Horse armour (barding), by the part of the horse it covers (the capsules of physics/mounted.js HORSE_SHAPE: head, neck,
 * chest, body, legs). Protection as an outfit's (0–1 of a blow's blunt, cut and pierce harm kept out; `deflects`: plate
 * turns an edge). `mass` (kg) of the whole. `from` (of the withers' height): a part's armour reaches down only so far, and
 * a blow landing below it meets the bare horse (the forearms and the belly under the peytral's hem). As drawn: horsebard.js.
 * - plate, the full bard of c. 1480–1560: the shaffron over the whole face (head); the crinet's lames over the crest and
 *   upper sides of the neck, mail under the throat (neck: the lames turn an edge; a point finds the mail); the peytral round
 *   the breast and the shoulders to above the forearm (chest, down to 0.6 of the withers); the flanchards under the saddle
 *   and the crupper over the hindquarters (body); the legs and the belly bare. Surviving bards weigh 30–40 kg: the
 *   Wallace Collection's Landshut bard (A21, c. 1480) 30.07 kg; 1–1.5 mm plate over ~3 m² of horse.
 * - lamellar, the Song and Jin bard (Wujing Zongyao, 1044: face, neck, breast, body and rump pieces) the Jurchen 'iron
 *   pagoda' and the khans' guards rode: the face under an iron brow plate and lamellae, the whole neck, the breast, and
 *   a skirt down the flanks below the belly and over the rump, all small iron lamellae laced in overlapping rows
 *   (~4.5 m², much of it doubled where the rows lap). No weights survive; at the 0.7–1 mm of the riders' own
 *   lamellae (Met 788894), ~38 kg.
 * - brigandine, the Later Jin and Qing guard's bard (the horse armour of the Qing's ceremonial and guard harness, the
 *   Palace Museum's and the Shenyang palace's; the Ming 'iron horse armour' of the Wubei zhi's cavalry before it), made as
 *   the rider's own coat is: small iron plates riveted inside a cloth facing of his colours, the rivets' gilt heads
 *   studding the outside in rows. The same pieces as the lamellar bard, the horse fully clad (a face piece under an iron
 *   brow plate, the whole neck, the breast, a skirt down the flanks below the belly and over the rump). Guarded as a
 *   brigandine is (the Ming brigandine's coat: the plates turn an edge, a point finds the seams between them, the cloth and
 *   its quilting spread a blow a little less than lamellar's laced rows), no mail under it; the plates smaller and thinner
 *   than the lamellar bard's (~0.7 mm, 48 x 24 mm): ~30 kg over ~4.5 m². Not plate: an edge is not turned aside (no
 *   `deflects`), and proof enough against an edge (cut 0.9) that a slide along it parts nothing (weapons.js sliceGain).
 * - mingFront, the late Ming elite charger's (the user's description and the Ming manual's figure of horse armour, 馬甲散式
 *   and 馬披甲全式, 2026-11-09): armoured for the charge, from the front only. The face guard (護面), one iron plate over
 *   the face with tubes over the ears, brass fittings and red tassels; the throat and breast (喉甲, 胸甲) in one bib of
 *   horizontal iron bands hung by cords: down the front of the neck under the throat (`faces` forward and down, `within`
 *   ~70 degrees of it: the crest with its mane and the upper sides of the neck bare), then over the breast (`faces`
 *   forward, within ~55 degrees: the points of the shoulders bare) to the elbow (`from` 0.55 of the withers, near the
 *   plate peytral's 0.6). The flanks, the hindquarters and the legs bare under the saddle cloth, the horse kept light for
 *   the sprint. The face guarded as a plate shaffron is (a plate turns an edge); the bands as
 *   plate. ~12 kg: the face plate ~1.5, the throat ~4, the breast ~6.
 * - bare: a saddle and tack only.
 */
// (`pierce` by the material, as a man's armour, outfits.js PIERCE_SCALE (the user's figures, 2026-11-09): plate 0.95 (was
// 0.88), mail with plates over it 0.8 (the crinet; was 0.72), iron lamellar 0.85 (was 0.7), brigandine 0.85 (was 0.9, 0.55),
// banded iron plates as plate. What it covers is in `parts` and `from`, not here.)
// The same stuff guards a horse as it guards a man (2026-12-01, the user's call: horse armour as effective as a man's): its
// `cut` and `blunt` the figures of a man's armour of the same make, less only the padding a man wears under his (the arming
// doublet, the quilted coat: a bard is lined with canvas or leather and laid over the saddle cloth, not a padded coat), and
// what gets through it the man's rules (physics/mounted.js barded: an edge's proof, a point's puncture). Was: lamellar cut
// 0.86, blunt 0.42 (a man in one layer of iron lamellar, the kheshig's and the cataphract's, cut 0.92-0.94, blunt
// 0.55-0.65); brigandine cut 0.82, blunt 0.4 (the Ming coat of plates cut 0.92, blunt 0.6); plate blunt 0.55 and 0.45 (a
// harness 0.8 over its doublet); the crinet blunt 0.42.
// `bullet`: of a ball, the share it stops (as an outfit's `bullet`, physics/ranged.js bulletHit: of a ball heavier than a
// pistol's only as much as it is proof against, weapons.js bulletProof): the bard's thinner steel (1-1.5 mm against a
// breastplate's 2-3) under the man's plate's 0.7, as the lamellar and the coat of plates are under the riders' (0.4, 0.5).
const PLATE_BARD = { blunt: 0.65, cut: 1, pierce: 0.95, deflects: true, bullet: 0.5 };
// The crinet: lames over the crest and upper sides, mail under the throat (a point goes through the mail's rings; mail spreads little of a blow).
const CRINET = { blunt: 0.5, cut: 1, pierce: 0.8, deflects: true, bullet: 0.35 };
const LAMELLAR_BARD = { blunt: 0.55, cut: 0.92, pierce: 0.85, bullet: 0.4 };
const BRIGANDINE_BARD = { blunt: 0.5, cut: 0.9, pierce: 0.85, bullet: 0.35 };
// Banded iron: horizontal plates riveted to leathers, each lapping the next (the Ming horse's throat and breast, mingFront):
// guarded as plate is (0.95, a slanting point and an edge turned), not as the tōsei dō's lacquered lames (the user's call,
// 2026-11-09; was 0.9, no glance).
const BANDED_BARD = { blunt: 0.55, cut: 1, pierce: 0.95, deflects: true, bullet: 0.5 };
const NONE = { blunt: 0, cut: 0, pierce: 0 };
export const BARDING = {
  plate: { label: 'Steel plate barding', mass: 36, parts: { head: PLATE_BARD, neck: CRINET, chest: { ...PLATE_BARD, from: 0.6 }, body: { ...PLATE_BARD, blunt: 0.6, from: 0.56 }, legs: NONE } },
  lamellar: { label: 'Steel lamellar barding', mass: 38, parts: { head: LAMELLAR_BARD, neck: LAMELLAR_BARD, chest: LAMELLAR_BARD, body: LAMELLAR_BARD, legs: NONE } },
  // (`covering`: what a blow on it sounds like, audio/log.js COVERINGS: the small plates under cloth rattle as scale does.)
  brigandine: { label: 'Brigandine barding', mass: 30, covering: 'scale', parts: { head: BRIGANDINE_BARD, neck: BRIGANDINE_BARD, chest: BRIGANDINE_BARD, body: BRIGANDINE_BARD, legs: NONE } },
  mingFront: { label: 'Ming front barding', mass: 12, covering: 'plate', parts: { head: PLATE_BARD, neck: { ...BANDED_BARD, faces: [0.6, -0.8], within: 1.2 }, chest: { ...BANDED_BARD, faces: [1, 0], within: 0.95, from: 0.55 }, body: NONE, legs: NONE } },
  bare: { label: 'Bare horse', mass: 0, parts: { head: NONE, neck: NONE, chest: NONE, body: NONE, legs: NONE } },
  // (a robot dog's shell, robotdogs.js.)
  robotShell: ROBOT_SHELL,
};

/**
 * What a horse's armour keeps out at one of its parts, struck at `height` (m above the ground under it; omitted: anywhere
 * the armour covers): the part's protection, or none below the armour's reach (`from`, of the withers' height).
 */
export function bardingAt(barding, part, height = Infinity, withers = 1.5, facing = null) {
  const protection = BARDING[barding]?.parts[part] ?? NONE;
  if (protection.from !== undefined && height < protection.from * withers) return NONE;
  // (A piece hung on one side of the part, `faces` [forward, up] in the horse's frame, covers within `within` rad of that
  // way: struck where the part's surface faces further off (`facing`: { normal, yaw }, the struck surface's outward normal
  // and the horse's heading), the bare horse.)
  if (protection.faces && facing) {
    const ahead = facing.normal[0] * Math.cos(facing.yaw) - facing.normal[2] * Math.sin(facing.yaw);
    const [forward, up] = protection.faces;
    if ((ahead * forward + facing.normal[1] * up) / Math.hypot(forward, up) < Math.cos(protection.within)) return NONE;
  }
  return protection;
}

/** A mount's breed: a horse, or a robot dog (robotdogs.js). */
export const breedOf = (key) => HORSES[key] ?? ROBOT_DOGS[key];

/**
 * The breed he rides: his own (`outfit.horse`, a breed key: a man of an army that bought its horses bigger than his kit's
 * people rode, the Ming border cavalry in a Mongol-cut coat) before his kit's; null if he does not ride.
 */
export function breedKeyOf(inputs) {
  const own = inputs.outfit?.horse;
  const spec = outfitOf(inputs).spec;
  const kit = spec.horse ?? peopleHorse(spec, inputs.outfit?.kind);
  if (!breedOf(kit)) return null;
  return HORSES[own] ? own : kit;
}

// Who never rides: beasts (the primates) and machines (a robot rides only what it is bolted to: robotdogs.js).
const HORSELESS_FACTIONS = new Set(['primates', 'machines']);

/**
 * The horse a man of a kit that names none rides (2026-11-13, the user's call: any man may be put on a horse, a bannerman
 * or a Ming line soldier as readily as a born horseman): the breed his own army's riders ride (the riding kits of his
 * faction whose names begin as his kit's does: a Ming garrison man on the Ming riders' horse, not the Han cavalry's), else
 * the commonest among all his faction's riding kits, else the riding warhorse (a people with no horses of its own mounted
 * on bought or taken ones, as the Spanish horses came to the Mexica and the Inca); none for a beast or a machine.
 */
function peopleHorse(spec, kind) {
  if (HORSELESS_FACTIONS.has(spec.faction) || spec.machine) return null;
  const line = /^[a-z]+/.exec(kind ?? '')?.[0];
  const riders = Object.entries(OUTFITS).filter(([, kit]) => kit.faction === spec.faction && HORSES[kit.horse]);
  const own = riders.filter(([key]) => line && /^[a-z]+/.exec(key)?.[0] === line);
  const tally = new Map();
  for (const [, kit] of own.length ? own : riders) tally.set(kit.horse, (tally.get(kit.horse) ?? 0) + 1);
  // (The commonest; a tie goes to the kit listed first.)
  let best = null;
  for (const [breed, count] of tally) if (!best || count > best[1]) best = [breed, count];
  return best?.[0] ?? 'warhorse';
}

/** Whether a character can ride: any man (his kit's horse, or his people's: peopleHorse); not a beast or a machine. */
export function canRide(inputs) {
  return Boolean(breedKeyOf(inputs));
}

/** Whether his kit itself is a rider's (names its horse): what a story's coat for a mounted place is chosen by (story/battles/north.js). */
export function kitRides(inputs) {
  return Boolean(breedOf(outfitOf(inputs).spec.horse));
}

/**
 * His horse and its armour (null if he does not ride): { breed, barding, finish }. The bard is finished as his own
 * harness is (`finish`: `style` fluted, etched or plain plate; `steel` its colour; `lace` a laced bard's lacing, as his
 * lamellar's: his kit's cord, else his people's, else his lace; `cloth` and `gold` a brigandine bard's facing and its
 * studs, his own coat's: its cloth, else its colour, and its gilt).
 */
export function mountOf(inputs) {
  const { spec, look } = outfitOf(inputs);
  const breed = breedKeyOf(inputs);
  if (!breed) return null;
  const armor = look?.armor ?? {};
  const finish = {
    style: armor.fluted ? 'fluted' : armor.joust ? 'etched' : 'plain',
    steel: armor.color ?? null,
    lace: armor.cord ?? FACTIONS[factionOf(inputs)]?.lamellarCord ?? armor.lace ?? null,
    cloth: armor.cloth ?? armor.color ?? null,
    gold: armor.gold ?? null,
  };
  return { breed, barding: BARDING[spec.barding] ? spec.barding : 'bare', finish };
}

/** Whether his kit is bolted to its mount (a robot dog's: robotdogs.js): he is always on it, never on foot. */
export function boltedOn(inputs) {
  return Boolean(outfitOf(inputs).spec.bolted);
}

/** Whether he is on a horse: set to ride (`inputs.mounted`) and his kit rides; or bolted to his mount (boltedOn). */
export function isMounted(inputs) {
  return (Boolean(inputs.mounted) || boltedOn(inputs)) && canRide(inputs);
}

/** The fighters of a roster who can ride, set to ride (`on`) or to fight on foot; the rest are left as they are. Returns how many ride. */
export function mountAll(roster, on) {
  let riders = 0;
  for (const inputs of roster) {
    if (!canRide(inputs)) continue;
    inputs.mounted = on || boltedOn(inputs);
    riders += 1;
  }
  return riders;
}

/** The sides an older setup's side-level `mounted` ('red', 'blue', 'both', true for both, or { red: bool, blue: bool }) names. */
export function sidesMounted(value) {
  if (value === 'both' || value === true) return ['red', 'blue'];
  if (value === 'red' || value === 'blue') return [value];
  if (value && typeof value === 'object') return ['red', 'blue'].filter((corner) => value[corner]);
  return [];
}

/**
 * A setup file's fighters with each one's own `mounted` set. A fighter's own
 * `mounted` wins; one with none rides if his side was named in the file's
 * side-level `mounted` (or `mountedSides`: an older setup) and his kit rides.
 * Returns { red: [inputs...], blue: [inputs...] } as copies.
 */
export function mountedTeams(file) {
  const named = new Set(sidesMounted(file.mounted ?? file.mountedSides ?? file.teams?.mounted ?? file.teams?.mountedSides));
  const team = (corner) => file.teams[corner].map((entry) => {
    const inputs = { ...entry };
    if (inputs.mounted === undefined && named.has(corner) && canRide(inputs)) inputs.mounted = true;
    return inputs;
  });
  return { red: team('red'), blue: team('blue') };
}
