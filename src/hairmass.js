// Hair for photo faces (photoface.js): each style built from its own shape
// (HAIR_SHAPES), read from the real cut, so no two read alike at a glance.
// Every style is made of the same few generic pieces, each a parameter of
// what the hair physically is:
//
//   a cap: one smooth surface over the scalp, from the crown to where the
//   hair leaves it (hairProfile: for each column round the head, the path
//   the hair takes), as thick as the style is full, thinning to its edge,
//   fuller in front where it is lifted (a pompadour, hair swept back),
//   grooved along a parting, rippled where it is set in finger waves, rough
//   where it curls, and blown out to a rounded volume where it stands off the
//   head (an afro, a mop top, a wig's crown); a fade's, an undercut's or a
//   topknot's stops short of the shaved sides (the painted scalp, photohair.js,
//   shows the stubble below it), a shaved pate's starts behind it;
//
//   a hang: the same surface carried on down from the hairline to where it is
//   cut: a hime's blunt fringe at the brow and side locks at the chin, a bob
//   to the jaw, long hair over the shoulders to the shoulder blades; waved,
//   curled or coiled along its length as the hair's texture is, flaring out
//   where curls stand off one another;
//
//   parts: what is not one surface: knots (a bun, a topknot, an updo's puffs,
//   a coiled plait), plaits and tails hanging from a tie (a queue, a pair of
//   braids before the shoulders, a ponytail), rows of braids along the scalp
//   (cornrows, a shieldmaiden's, the strip of an undercut), ropes over the
//   scalp hanging free (locs, fine braids), rolls (a wig's side curls, a
//   pompadour's roll), ringlets, spikes, the chonmage; and what is worn in
//   it, in its own colours: pins, beads, ribbons and bows.
//
// What hangs free swings: every hanging part is bound to a chain (hairswing.js:
// a ring of chains round the head for the hang, one chain for each plait,
// rope, ribbon and ringlet, a few short ones for a volume that springs), each
// vertex to its chain(s) and how far down it is. Each chain carries what the
// hair on it is (`matter`: how it is bound, how thick, its texture), and
// hairswing.js gives it its stiffness, damping and the wind it catches from
// that by one rule. Everything is drawn with strand textures and a sheen along
// the strands; a cap and hang in one alpha-tested mesh (ragged, or blunt,
// tips), the parts in one opaque mesh, what is worn in another. Under a
// helmet (buildHairRim) only what hangs below its rim is kept, sharing the
// hair's vertices (it swings the same).
// (The mass over painted scalp was picked in the pilot over dense layered
// cards, a mass with cards over it, and tube clumps.)

/* global THREE */

import { HAIR_LOCKS, buildHairLocks, hairFlowOf, hairHeading, lockDetail, lockTexture } from './hairlocks.js';

export const HAIR_MASS = {
  // Columns round the head (a column a 6.4° slice: enough for a smooth silhouette at a portrait's size) and rows over the
  // scalp and down the hang (a hang to the shoulder blades in 16 rows, 2.5 cm each: it bends smoothly as it swings).
  columns: 56,
  scalpRows: 12,
  hangRows: 16,
  // Chains for the hang: one each 4 columns (26° apart, some 5 cm), and one between each two of those over the shoulders
  // (`chainFiner`: where the column's azimuth from the face is between these, from before the shoulder's point round to
  // the shoulder blade: 13° apart there, some 2.5 cm). The drawn sheet is what lies between two chains and nothing else
  // keeps it out of the body, hairswing.js, so two neighbours lying on a shoulder's round must leave no more than a
  // millimetre or two of it sagging in between; down the flat of the back 5 cm does. (A chain each 2 columns all round
  // cost a long hang's solving half as much again, tools/hairstyles/headtime.js: 1.5 to 2.4 ms a head.) The column
  // midway between two chains is drawn twice, once joined to each side, with no surface across: where the body parts
  // the two chains the sheet opens there into two, each going with its own chain (one sheet across, the strip between
  // two parted chains was drawn through the shoulder).
  chainEvery: 4,
  chainFiner: [0.6, 1.9],
  // The ear (for a cap drawn down over it, `overEars`): its middle and spread round the head (rad from the face), and how far
  // (of r) the hair over its top stands off the scalp to clear it (the head's fitted surface leaves the ear out).
  ear: [1.6, 0.32, 0.17],
  // A roll's pinches (capRollSwell): at the temple and behind the ear (rad from the face), each this wide.
  rollPinch: [0.8, 2.15, 0.28],
  // A cap with a roll has its scalp rows bunched towards the hairline by this power (a row's share of the way is
  // 1 - (1 - k/rows)^rollWarp): the roll turns under over the last fifth of the way, which even rows drew in two or three
  // straight cuts, a point in profile.
  rollWarp: 1.7,
  // (A column is not bound to a chain shorter than this share of its own hang: hairCapAndHang.)
  stepShare: 0.6,
  // A hang's chain has a node each `link` (of r, some 4.5 cm: a link lying over a shoulder's round sags under half a
  // centimetre into it), between `ringNodes` in all.
  link: 0.45,
  ringNodes: [4, 11],
  // A hang needs this much below the hairline to swing (of r): a fringe's 3 cm does not.
  shortest: 0.3,
  // Nodes in a chain (the hang's, a plait's, a rope's, a ringlet's): five links bend in a curve, not a hinge.
  nodes: 6,
  // A plait's chain has more (a queue to the waist is 50-60 cm: nine links keep each under 7 cm, so it lies along the back's
  // curve and not across it in straight cuts).
  longNodes: 10,
  // A plait or rope longer than this (m) takes the longer chain.
  longFrom: 0.3,
  // The hang's strands gather in clumps: each column pushed in or out this much at the tips (of r), so the hang's edge and
  // surface are broken, not a smooth shell.
  clump: 0.05,
  // Uncut (not blunt) hair ends unevenly: each column's length varies by this share of how far it hangs.
  ragged: 0.08,
  bluntShare: 0.3,
  // The sheen along the strands (Kajiya-Kay, two lobes): a white primary, a tinted secondary, their widths (higher: tighter).
  sheen: { primary: 0.18, secondary: 0.12, width: [90, 24] },
  // Pieces hung beside the face (ropes, ringlets) start no nearer the face than this (rad from it: behind the cheekbone, in
  // front of the ear: 1.4 rad, the ear being at 1.6) and lean out and back from the head as they fall.
  sideFrom: 1.4,
  // Such a piece (its root forward of -0.35 r: in front of the back of the ear) swings forward of its rest by 0.04 r at most.
  besideFace: -0.35,
  ahead: 0.04,
  // Under a helmet: kept only below this (of r: under the rim of an open helmet's neck guard) and behind this (behind the
  // ears: a cheek plate or a closed face covers the sides), or anywhere below `chin` (of r: under the jaw no helmet's rim
  // reaches, so a braid hanging before the shoulder shows below a helmet as it does behind it).
  rim: { below: -0.62, behind: -0.2, chin: -1.25 },
  // Each texture's waves along a hang (of r: their height and length), and the bumps of a cap's surface where it curls (of r).
  // Straight hair hangs in a sheet; wavy in long soft S-bends (about a 9 cm wavelength); curly in tighter ones that stand off
  // each other; tightly coiled hair does not hang as a sheet at all but stands out as a mass (an afro), its surface a felt of
  // small bumps.
  // `lock`: how deep (of r) the hang's locks stand out from the gaps between them: hair falls in locks of a few
  // centimetres, more parted the more it curls.
  // `curl`: curly hair's locks are wound (hairlocks.js layCurl): the spiral's radius and its pitch (of r: a loose curl
  // 2 cm across turning each 3 cm); a style may give its own (`curl` on the shape: a ringlet set on an iron, big soft curls).
  // `gloss`: how much of the sheen it shows (strands lying side by side shine as one band; a curl's turn every way and
  // scatter it; coiled hair is matt: with the straight hair's sheen an afro's lit side went pale grey).
  textures: {
    straight: { wave: 0, length: 1, bump: 0, lock: 0.035, gloss: 1 },
    wavy: { wave: 0.08, length: 0.8, bump: 0.01, lock: 0.05, gloss: 0.85 },
    curly: { wave: 0.12, length: 0.45, bump: 0.03, lock: 0.07, gloss: 0.5, curl: { radius: 0.11, pitch: 0.34 } },
    // (Coiled hair's bumps 0.035: an afro is combed out to an even round, its felt fine; at 0.1 its lumps were a centimetre
    // and shaded as dark and light patches face-on, the tufts over them flakes.)
    coily: { wave: 0.07, length: 0.25, bump: 0.035, lock: 0.05, gloss: 0.12 },
  },
  // Columns to a lock round the head (three: a lock some 2.5 cm wide at the head, wider as it falls), and how much shorter a
  // ragged lock's sides are than its middle (of how far it hangs: an uncut lock tapers to a point).
  lockColumns: 3,
  // A hang falls in towards the head from where it leaves a volume by this share of its reach a row (5%: a bob's sides come
  // in to the jaw over its length), and stands off the skin at most `hangStand` (of r) over the cap's edge.
  fallIn: 0.05,
  // (No further in than this share of where it left the head: below the ear the head's fitted surface runs in under the jaw,
  // which the hair falls past, not into.)
  fallFloor: 0.9,
  hangStand: 0.06,
  // Hair hanging beside the head comes in above a swell below it (the nape's, a jaw's) by at most this much a unit of height:
  // it drapes over the swell on a slant (hairProfile).
  drapeIn: 0.5,
  // How far (of r) a fringe stands off the brow over the skin's fitted surface.
  fringeOff: 0.06,
  lockPoint: 0.06,
  // Where a cap ends without hanging, it thins to this share of its thickness over the last fifth of the way to the
  // hairline (the hairs there are fewer and lie flat: it meets the painted scalp softly, not as a ledge).
  edgeThin: 0.15,
  // A cap with nothing hanging ends at its hairline this far up its texture (v): in among the ragged tips (which begin below
  // 0.18 of it), so the mass's own edge is broken strand by strand under the locks that lie over it (hairlocks.js), not a line.
  capEdgeV: 0.13,
  // At a cut (a fringe's, a bob's, a hem's) the mass's own edge is broken into lock points this deep (of r: `ragged` an
  // uncut or layered end's 4 cm, `blunt` a straight cut's half centimetre: a clean line at a glance, not ruled close up), whatever the column's length: its texture's tips are
  // drawn over that much of the column's end (the texture's own share of a fringe's few centimetres was 2 mm of comb
  // teeth, and every fringe ended in a ruled line under its locks). The locks' tips over it are the edge (hairlocks.js).
  tips: { ragged: 0.4, blunt: 0.05 },
  // How much of the mass texture's height is its tips (massSheet): the points a cut's locks end in.
  tipShare: { ragged: 0.18, blunt: 0.05 },
  // The mass's tips are locks' points: each `tipLock` texels wide (of 256 round a sixth of the head: 1 to 2.5 cm), longest
  // at its middle, and `tipFine` of the depth each strand's own.
  // (A blunt cut's points are the cut's own unevenness, a few millimetres each: `tipLockBlunt`.)
  tipLock: [10, 28],
  tipLockBlunt: [3, 8],
  tipFine: 0.3,
  // Where a face is left open (no fringe) the hang beside it may begin nearer the face than the sides do, `hang.curtain`
  // (rad from the face), its hair cut shorter the nearer the face it lies: hair parted and falling past the brow crosses
  // the corner of the forehead on a slant (a curtain's edge), where a hang begun at the temple alone has a straight
  // upright edge and a square corner under the hairline. Its edge falls `curtainFall` (of r a rad round the head) from
  // the hairline's height: past the eye 15 degrees on, the jaw at the cheekbone.
  curtainFall: 3.6,
  // A blunt cut's fringe turns down into its sides over this much of the head's round (rad either side of where the
  // sides begin, 0.62 from the face): cut on the head, the line rounds the temple. (A hime cut's is a step, `hang.stepped`.)
  fringeTurn: 0.22,
  // A blunt cut's sides run into the back's length over this much of the head's round (rad either side of `sidesTo`): a bob
  // cut level all round, a little longer to the front, is one line round the head, not a step behind the ear. (A hime cut's
  // side locks are a step: `hang.stepped`.)
  sidesTurn: 0.5,
  // The mass begins behind the head's painted hairline (hairProfile `painted`): each column backed up by `step` rad to where
  // the paint is `full`, at most `most` (further, the paint is not this style's: a shaved pate, an ear), and `behind` more
  // (half a centimetre: the painted hairs thin out over about a centimetre before the mass's edge).
  // `away`: only where the hair's way at the hairline is less than this along the way down over it (its cosine).
  // `ease`: columns either way each column's draw-back is averaged over (three: 20 degrees, a temple's turn).
  hairlineIn: { step: 0.02, most: 0.5, full: 0.85, behind: 0.04, away: 0.35, ease: 3 },
  // The inner side of the mass and of a lock keeps this much of its light (sheenMaterial `inner`).
  inner: 0.4,
  // (But a coiled felt's tufts, which lie every way and are as often seen from behind as before: no hair over them shades
  // their inner side, and at `inner` an afro face-on was dark patches wherever a tuft's tip tilted away.)
  innerFelt: 0.9,
  // A cap standing off the scalp by more than this (of r) has a volume that springs: a few short chains rooted in the head
  // (`shellChains` round it, hairswing.js `shell`), the cap's points following them by how far out they stand.
  volumeFrom: 0.2,
  shellChains: 6,
  // How thick a bundle of hair is (a plait, a tail, a row, a loc), from how much of the head's hair goes into it (`share` on
  // the part): a head carries about 100 000 hairs of 0.07 mm, and a bundle is that much hair over how much of its section is
  // hair (`packing`: a three-strand plait is loose with air between its strands, a tail looser still, a cornrow drawn tight
  // to the scalp, a loc a coiled felt that swells). So a queue of the hair behind the crown (six tenths of it) is some 3 cm
  // across, a single braid of a moran's thirty under 1 cm.
  bundle: { strands: 100000, strand: 0.00007, packing: { plait: 0.3, tail: 0.25, row: 0.35, loc: 0.2 } },
  // A ringlet (addHairRinglet): a turn each `pitch` (of r: 2.6 cm, a curl set on a finger-thick iron), `perTurn` points a
  // turn, the spiral's radius at the root and at the end (of r: it opens as it falls), the lock's band `band` of the pitch
  // wide (the turns all but touch) and bowed by `bow` of its width.
  ringlet: { pitch: 0.26, perTurn: 8, radius: [0.09, 0.13], band: 0.92, bow: 0.16 },
  // A plait: a crossing of its strands every `pitch` of its width (a three-strand plait crosses about once per width), each
  // crossing swelling it by `lobe` and shifting it by `zig` of its radius side to side.
  braid: { pitch: 1.1, lobe: 0.22, zig: 0.18 },
};

/**
 * Each style's shape (lengths of the head's radius r, heights from the head's centre, down negative; angles in radians;
 * polar angle from the crown, azimuth from the face, + to the head's left):
 *   cap: `crown` thickness over the crown thinning to `edge` at the hairline; `top`, the lowest polar angle it reaches (the
 *        shaved sides of a fade or an undercut below it); `shaved`, where a shaved pate's hair begins (polar at the sides and
 *        back; none in front); `front`, more thickness at the front (lifted, swept back); `part`, a parting at this side
 *        offset (of r, + left); `round` [front, back, up, side, lift], a rounded volume (an ellipsoid about a centre lifted
 *        `lift`) the surface is blown out to; `ripple` [height, waves], finger waves; `hairline`, how far (rad) forward of the head's
 *        own hairline it comes down in front (a wig's); `roll` { out, at, atBack, sweep, width, sag, front, side, back, pinch }, a roll round the
 *        head above the hairline that the hair is combed up into (capRollSwell: a pompadour's, a wing's); `overEars`, how much further
 *        down (rad) it is drawn over the ears' tops (HAIR_MASS.ear); none: painted only (a buzz).
 *   hang: how far down it is cut at the front (`fringe`, null: the face left open), sides and back (null: not hanging
 *        there); `blunt` (cut straight) or ragged; `slope`: the sides longer to the front (an A-line bob); `drape`: how far
 *        the long hair below the jaw falls back behind the shoulders; `curl`: a bob's tips turned under; `flare`: how far
 *        the hang stands out as it falls (curls bushing out); `curtain`: with no fringe, how near the face (rad) the hang
 *        beside it begins (HAIR_MASS.curtainFall); `stepped`: a blunt fringe meets the sides in a step (a hime cut); `sidesTo`: how far round
 *        (rad from the face) a blunt cut's sides run before the back's length begins (1.45: before the ear).
 *   parts: what else is drawn (see buildHairParts).
 *   texture: 'straight' (the default), 'wavy', 'curly', 'coily'; `wave` { wave, length }: its own waves' height and length
 *        in place of the texture's; `curl` { radius, pitch, from, calm }: its own curls (hairlocks.js layCurl;
 *        `calm`, how much the combed hair under them waves, HAIR_LOCKS.curlCalm). colour: the style's own (a powdered wig), else the
 *        fighter's. length: the painted scalp's class (photohair.js); stubble: how dense the painted scalp is where it is
 *        shaved to stubble (an undercut's sides: the crop's density otherwise). scalp: what of the scalp is shaved bare ('pate': the
 *        front and crown; 'front': the forehead back to the crown; 'band': a band over the top). drawn: the nearest style of
 *        the drawn (not photo) head (face.js buildHair). sex: whose style it is in the builder's lists ('any' both).
 */
export const HAIR_SHAPES = {
  // ---- Short and cropped ----------------------------------------------------------------------------------------------
  // Clipped to the scalp: the painted stubble alone (the buzz cut).
  buzz: { length: 'crop', drawn: 'buzz', sex: 'any' },
  // The Roman crop (Caesar's): short all over, a little fuller on top, combed forward to a short ragged fringe high on the
  // brow; the sides and nape close.
  caesar: {
    cap: { crown: 0.07, edge: 0.025, front: 0.04 },
    hang: { fringe: 0.48, sides: null, back: null },
    length: 'short', drawn: 'cleanShort', sex: 'male',
  },
  // A short back and sides: full on top and lifted at the front, parted at the side, tapered to almost nothing over the ears
  // and nape.
  cleanShort: { cap: { crown: 0.08, edge: 0.018, front: 0.2, part: -0.42 }, length: 'short', drawn: 'cleanShort', sex: 'any' },
  // The Victorian side part: longer than a short back and sides on top, oiled flat and combed over from a deep parting on
  // the left, a soft wave at the front; the sides short over the ears.
  // (Its locks the longer hair's, laid over from the parting: as short hair's they stood.)
  // (Its front lifted 0.13, a soft wave: oiled flat, it is not a pompadour; at 0.26 the parting's groove cut a crest either
  // side of it and the locks at the lifted front edge stood off it in a tuft.)
  sidePart: { cap: { crown: 0.12, edge: 0.03, front: 0.13, part: 0.5 }, length: 'medium', drawn: 'cleanShort', sex: 'male' },
  // Short, cut close at the sides, the top in stiff spikes standing up and back.
  spiky: { cap: { crown: 0.05, edge: 0.02 }, parts: [{ kind: 'spikes', count: 26, length: 0.34 }], length: 'short', drawn: 'spiky', sex: 'male' },
  // A fade: a raised flat top over sides shaved to stubble (the cap ends 60° down from the crown; the stubble is painted).
  fade: { cap: { crown: 0.18, edge: 0.02, top: 1.05 }, stubble: 0.45, length: 'crop', drawn: 'fade', sex: 'male' },
  // The Korean two-block: the sides and back clipped short, the top grown long and falling over them, a heavy fringe to the
  // brows.
  twoBlock: {
    stubble: 0.55,
    cap: { crown: 0.14, edge: 0.08, top: 1.15, front: 0.05 },
    hang: { fringe: 0.36, sides: 0.05, back: -0.05 },
    length: 'crop', drawn: 'fade', sex: 'male',
  },
  // Braids lying flat in rows from the hairline back over the crown to the nape, the scalp painted between them.
  cornrows: { parts: [{ kind: 'rows', rows: 9, across: 0.7, from: 0.95, to: 2.05, share: 0.11 }], length: 'crop', drawn: 'cornrows', sex: 'any' },
  bald: { length: 'bald', drawn: 'bald', sex: 'any' },

  // ---- Medium and long, loose ------------------------------------------------------------------------------------------
  // The medieval pageboy (the bowl crop's grown-out form): a blunt fringe straight across the brow, the rest cut level at the
  // jaw and its ends turned under; short, so it bounces rather than swings.
  pageboy: {
    cap: { crown: 0.09, edge: 0.05 },
    hang: { fringe: 0.3, sides: -0.82, back: -0.95, blunt: true, curl: 0.13 },
    length: 'medium', drawn: 'midLong', sex: 'any',
  },
  // The 1960s mop top: a rounded mass over the head, a thick fringe to the brows, over the ears, to the collar behind.
  mopTop: {
    cap: { crown: 0.13, edge: 0.07, round: [1.18, 1.2, 1.22, 1.22, 0.06] },
    hang: { fringe: 0.33, sides: -0.45, back: -0.9, flare: 0.04 },
    length: 'medium', drawn: 'midLong', sex: 'male',
  },
  // The 1960s mod bob: a heavy blunt fringe to the brows, the rest cut straight at the chin, the ends curving in.
  modBob: {
    cap: { crown: 0.1, edge: 0.06, round: [1.12, 1.16, 1.18, 1.18, 0.04] },
    hang: { fringe: 0.27, sides: -1.08, back: -1.12, blunt: true, curl: 0.1 },
    length: 'medium', drawn: 'midLong', sex: 'female',
  },
  // A precision bob: no fringe, a deep side parting, cut sharp and level just below the jaw, a little longer to the front.
  precisionBob: {
    cap: { crown: 0.09, edge: 0.05, part: 0.45 },
    hang: { fringe: null, sides: -1.05, back: -0.85, blunt: true, slope: -0.18, curl: 0.06, curtain: 0.25 },
    length: 'medium', drawn: 'midLong', sex: 'female',
  },
  // The 1980s mullet: short and feathered on top and at the sides, the back grown long to the shoulders.
  mullet: {
    cap: { crown: 0.11, edge: 0.04, front: 0.05 },
    hang: { fringe: 0.45, sides: -0.25, back: -2.1 },
    texture: 'wavy', length: 'medium', drawn: 'midLong', sex: 'male',
  },
  // Swept back, long: lifted off the brow and combed straight back, behind the ears, to the collar.
  sweptBack: {
    cap: { crown: 0.12, edge: 0.05, front: 0.24 },
    hang: { fringe: null, sides: -0.45, back: -1.45 },
    // (Combed back and smooth, a slow bend only: with wavy hair's own waves its ends at the nape were a tangle.)
    wave: { wave: 0.035, length: 1.3 },
    texture: 'wavy', length: 'medium', drawn: 'midLong', sex: 'male',
  },
  // Renaissance curls: a full head of curls to the collar, standing out from the head and bushing as they fall.
  renaissanceCurls: {
    cap: { crown: 0.16, edge: 0.09, round: [1.15, 1.25, 1.25, 1.25, 0.04] },
    hang: { fringe: 0.52, sides: -0.95, back: -1.35, flare: 0.1 },
    // (Big soft curls, three fingers across, curling from the root all over the head: wound up over 0.08 r, the crown is
    // curls as the reference's; over 0.2 the curls rooted on the crown lay flat across it before they turned, and the crown
    // read as combed straight hair over a head of curls.)
    // (`calm` 1: the hair under the curls over the crown waves as the texture does, not combed flat.)
    curl: { radius: 0.15, pitch: 0.42, from: 0.08, calm: 1 },
    texture: 'curly', length: 'medium', drawn: 'midLong', sex: 'male',
  },
  // The 1920s finger-wave bob: set flat to the head in deep S-waves from a side parting, the ends in pin curls at the jaw.
  fingerWave: {
    cap: { crown: 0.06, edge: 0.04, part: 0.45, ripple: [0.06, 9] },
    hang: { fringe: null, sides: -0.62, back: -0.55, curl: 0.14, blunt: true },
    // (Pin curls set flat in a row along the ends, from the jaw before each ear round the nape: each a lock coiled flat,
    // two fingers across.)
    parts: [
      // (Lifted clear of the bob's own thickness, on which they lie.)
      { kind: 'knot', at: [2.05, Math.PI], size: [0.07, 0.19, 0.19], coil: true, lift: 0.13 },
      { kind: 'knot', at: [2.0, 2.6], size: [0.07, 0.19, 0.19], coil: true, lift: 0.13, mirror: true },
      { kind: 'knot', at: [1.92, 2.05], size: [0.07, 0.2, 0.2], coil: true, lift: 0.14, mirror: true },
      { kind: 'knot', at: [1.82, 1.4], size: [0.07, 0.21, 0.21], coil: true, lift: 0.17, mirror: true },
    ],
    // (Straight hair, set: the waves are the set's, the cap's `ripple`, not the hair's own curl.)
    texture: 'wavy', length: 'medium', drawn: 'midLong', sex: 'female',
  },
  // Long, parted, falling straight past the face and over the shoulders to the shoulder blades (the long straight curtain).
  long: {
    cap: { crown: 0.09, edge: 0.05, part: 0 },
    // (The curtain begins nearer the parting: the reference's hair falls from the part over the corners of the forehead, the
    // face open in a narrow strip at the top; begun at 0.2 the corner showed as a bare notch at the temple. At 0.12 it framed
    // the face as the reference's does but crossed the eyes in a duel three times as often, tools/clipcheck/hairrun.mjs
    // `eyes`: 0.16 between.)
    hang: { fringe: null, sides: -2.5, back: -3.7, drape: 0.55, curtain: 0.16 },
    length: 'long', drawn: 'long', sex: 'any',
  },
  // Renaissance long waves: parted in the middle, falling in soft waves past the shoulders.
  longWaves: {
    cap: { crown: 0.1, edge: 0.06, part: 0 },
    hang: { fringe: null, sides: -2.3, back: -3.2, drape: 0.5, flare: 0.05, curtain: 0.2 },
    // (Deep waves, a hand's width from crest to crest: its own, deeper than wavy hair's.)
    wave: { wave: 0.12, length: 0.9 },
    texture: 'wavy', length: 'long', drawn: 'long', sex: 'any',
  },
  // The hime cut: a blunt fringe at the brow, side locks cut straight at the chin, the rest straight to the shoulder blades.
  hime: {
    cap: { crown: 0.075, edge: 0.05 },
    hang: { fringe: 0.2, sides: -1.05, back: -3.8, blunt: true, stepped: true, sidesTo: 1.75, drape: 0.4 },
    length: 'long', drawn: 'hime', sex: 'female',
  },
  // The afro: tightly coiled hair grown out evenly into a round mass well clear of the head all round.
  // (As the reference's: about a head's depth of hair behind and above, a little less before the brow.)
  afro: {
    cap: { crown: 0.6, edge: 0.3, round: [1.5, 1.95, 1.85, 1.95, 0.42] },
    texture: 'coily', length: 'short', drawn: 'cleanShort', sex: 'any',
  },

  // ---- Tied, knotted, pinned ---------------------------------------------------------------------------------------------
  // The man bun: drawn back from the face, the sides kept, gathered into a bun on the back of the crown.
  bun: {
    cap: { crown: 0.045, edge: 0.025 },
    parts: [{ kind: 'knot', at: [0.62, Math.PI], size: [0.3, 0.28, 0.32], band: true }],
    length: 'tied', drawn: 'bun', sex: 'any',
  },
  // The Han topknot: all the hair drawn up smooth from every side to a knot on the crown, tied with a ribbon whose ends hang.
  topknot: {
    cap: { crown: 0.05, edge: 0.03 },
    parts: [
      { kind: 'knot', at: [0.18, Math.PI], size: [0.24, 0.3, 0.24], lift: 0.05, band: true },
      { kind: 'ribbon', at: [0.42, Math.PI], count: 2, length: 1.9, width: 0.09, colour: '#2a3a5c' },
    ],
    length: 'tied', drawn: 'topknot', sex: 'male',
  },
  // The Joseon man's sangtu (상투) let down: the hair grown whole and knotted on the crown, as the Han topknot (without its
  // ribbon: the sangtu was held by a pin and the horsehair headband, both lost here), the knot slipped back and strands
  // fallen from it at the temples to the jaw: a man who has not dressed his hair in days.
  sangtuLoose: {
    cap: { crown: 0.06, edge: 0.035 },
    parts: [
      { kind: 'knot', at: [0.32, Math.PI], size: [0.24, 0.26, 0.24], lift: 0.03, band: true },
      { kind: 'plait', at: [1.25, 1.35], length: 1.1, share: 0.05, braid: false, arc: 0, fall: 'side', mirror: true },
    ],
    length: 'tied', drawn: 'topknot', sex: 'male',
  },
  // The Joseon girl's braid (daenggi meori, 댕기머리): an unmarried girl's hair parted in the middle, drawn back smooth and
  // plaited into one braid down the back, its end tied with a ribbon (the daenggi: a girl's red, here faded and sooted,
  // `tie`); put up only at marriage.
  daenggi: {
    cap: { crown: 0.055, edge: 0.035, part: 0 },
    parts: [{ kind: 'plait', at: [1.5, Math.PI], length: 4.4, share: 0.6, braid: true, arc: 0.12, tie: '#5a2220' }],
    length: 'tied', drawn: 'ponytail', sex: 'female',
  },
  // A topknot over a fade: the sides shaved, the top grown and tied in a small knot on the crown.
  topKnotFade: {
    stubble: 0.4,
    cap: { crown: 0.06, edge: 0.03, top: 1.0 },
    parts: [{ kind: 'knot', at: [0.42, Math.PI], size: [0.22, 0.2, 0.22], band: true }],
    length: 'crop', drawn: 'topknot', sex: 'male',
  },
  // Drawn back tight to a tie at the back of the crown, the tail hanging to the shoulder blades and swinging.
  ponytail: {
    cap: { crown: 0.04, edge: 0.02 },
    parts: [{ kind: 'plait', at: [1.2, Math.PI], length: 2.6, share: 0.95, braid: false, arc: 0.28 }],
    length: 'tied', drawn: 'ponytail', sex: 'any',
  },
  // The Edo chonmage (sakayaki): the front and crown shaved bare, the rest grown and drawn up to a tie at the back of the
  // crown, its queue folded forward over the shaved pate.
  sakayaki: { cap: { crown: 0.045, edge: 0.03, shaved: { side: 1.0, back: 0.72 } }, parts: [{ kind: 'chonmage' }], length: 'tied', scalp: 'pate', drawn: 'sakayaki', sex: 'male' },
  // The Manchu queue (Qing, and the Jurchen before it): the forehead and the front of the crown shaved, the rest grown long,
  // drawn back and plaited into one braid hanging down the back.
  queue: {
    cap: { crown: 0.04, edge: 0.025, shaved: { side: 0.95, back: 0.5 } },
    parts: [{ kind: 'plait', at: [0.95, Math.PI], length: 5.2, share: 0.6, braid: true, arc: 0.1, tie: '#141212' }],
    length: 'tied', scalp: 'front', drawn: 'ponytail', sex: 'male',
  },
  // The Mongol braid of the reference sheet: the sides shaved, one thick braid laid along the top from the brow to the nape
  // and hanging free down the back. (Not the Mongols' attested way: see kegul.)
  mongolBraid: {
    stubble: 0.35,
    parts: [
      { kind: 'rows', rows: 1, across: 0, from: 0.9, to: 1.95, share: 0.45, braided: true },
      { kind: 'plait', at: [1.95, Math.PI], length: 3.2, share: 0.55, braid: true, arc: 0.05 },
    ],
    length: 'crop', drawn: 'fade', sex: 'male',
  },
  // The Mongols' own (kegül, as Carpini and Rubruck describe it, 1240s-50s): the crown shaved in a band from ear to ear, a
  // forelock left at the brow, the hair behind grown and plaited into two braids looped behind the ears.
  kegul: {
    cap: { crown: 0.035, edge: 0.025, shaved: { side: 1.3, back: 1.25 } },
    parts: [
      { kind: 'plait', at: [0.62, 0], length: 0.55, share: 0.08, braid: false, arc: 0, fall: 'side' },
      { kind: 'plait', at: [1.55, 2.0], length: 1.5, share: 0.35, braid: true, fall: 'side', loop: true, mirror: true },
    ],
    length: 'tied', scalp: 'band', drawn: 'long', sex: 'male',
  },
  // The Viking undercut of the reference sheet: the sides shaved to stubble, the top slicked back in braids that meet in one
  // plait hanging behind. (A screen invention, not a Norse one: see the assignment table, haircustoms.js.)
  vikingUndercut: {
    stubble: 0.35,
    cap: { crown: 0.05, edge: 0.03, top: 0.95 },
    parts: [
      { kind: 'rows', rows: 3, across: 0.3, from: 0.92, to: 1.7, share: 0.15, converge: 0.75, braided: true },
      { kind: 'plait', at: [1.7, Math.PI], length: 2.6, share: 0.55, braid: true, arc: 0.12 },
    ],
    length: 'crop', drawn: 'fade', sex: 'male',
  },
  // Native American braids (the Plains' two-braid style): parted in the middle, drawn down smooth over the ears into two
  // long plaits that hang before the shoulders, their ends wrapped.
  nativeBraids: {
    cap: { crown: 0.06, edge: 0.04, part: 0 },
    parts: [{ kind: 'plait', at: [1.75, 1.85], length: 4.2, share: 0.5, braid: true, fall: 'front', mirror: true, tie: '#7a4a24' }],
    length: 'tied', drawn: 'long', sex: 'any',
  },
  // Shieldmaiden braids: rows of small braids over the scalp continuing as plaits down the back, a braid before each
  // shoulder, beads in some.
  shieldmaiden: {
    cap: { crown: 0.04, edge: 0.03 },
    parts: [
      { kind: 'rows', rows: 9, across: 0.72, from: 0.95, to: 1.85, share: 0.08, hang: 2.6, beads: ['#c9a24a', '#6a8aa8'], braided: true },
      { kind: 'plait', at: [1.6, 1.6], length: 3.0, share: 0.1, braid: true, fall: 'front', mirror: true, beads: ['#c9a24a', '#a8462a'] },
    ],
    length: 'tied', drawn: 'long', sex: 'female',
  },
  // Maasai braids (a moran's, grown long, plaited fine and dressed with red ochre and fat): many thin braids from all over the
  // scalp hanging to the chest, beads at the brow.
  maasaiBraids: {
    cap: { crown: 0.035, edge: 0.025 },
    parts: [{ kind: 'ropes', count: 30, length: 2.9, plaited: true, beads: ['#c8b27a', '#a33a1a', '#2a6a5a'] }],
    colour: '#7a3418', length: 'tied', drawn: 'dreads', sex: 'any',
  },
  // Locs: ropes over the scalp, hanging free to the shoulders, heavy.
  dreads: { cap: { crown: 0.035, edge: 0.02 }, parts: [{ kind: 'ropes', count: 20, length: 1.9 }], length: 'medium', drawn: 'dreads', sex: 'any' },
  // Two bunches of ringlets tied high at the sides, a curled fringe.
  ringletPigtails: {
    cap: { crown: 0.05, edge: 0.03 },
    hang: { fringe: 0.3, sides: null, back: null },
    parts: [{ kind: 'pigtails', each: 3, length: 1.9 }],
    // (A fringe of small curls, wound from the root.)
    curl: { radius: 0.09, pitch: 0.3, from: 0.15 },
    texture: 'curly', length: 'tied', drawn: 'ringletPigtails', sex: 'female',
  },
  // Cavalier curls (the 1640s lovelock and its fellows): long ringlets all round the sides and back from a full crown,
  // parted in the middle.
  ringlets: {
    cap: { crown: 0.12, edge: 0.07, part: 0, round: [1.12, 1.18, 1.2, 1.2, 0.03] },
    hang: { fringe: null, sides: -1.9, back: -2.3, flare: 0.08 },
    // (Set on an iron: tight ringlets a finger and a half across, the hair combed flat from the parting over the crown and
    // winding from the temples down.)
    curl: { radius: 0.1, pitch: 0.27, from: 0.8 },
    texture: 'curly', length: 'long', drawn: 'ringlets', sex: 'any',
  },
  // The powdered wig (the 1760s-80s officer's and gentleman's): white, lifted at the front and over the crown, two rolled
  // curls stacked over each ear, the back gathered into a short queue in a black silk bow.
  powderedWig: {
    cap: { crown: 0.14, edge: 0.07, front: 0.1, round: [1.14, 1.2, 1.26, 1.04, 0.08], hairline: 0.1 },
    parts: [
      // (Each as thick as the two are apart, so they lie one on the other, and sunk a third into the wig's side.)
      { kind: 'roll', polar: 1.36, from: 1.2, to: 2.25, radius: 0.19, stack: 2, step: 0.36, mirror: true, blunt: true, lift: -0.16 },
      { kind: 'plait', at: [1.85, Math.PI], length: 1.2, share: 0.4, braid: false, arc: 0.05, bow: '#0e0e10' },
    ],
    // (Dressed back to its queue, combed smooth from the forehead over the crown: its locks long ones, lying flat as a tied
    // head's do, hairlocks.js HAIR_LOCKS.tied.)
    colour: '#e9e6df', length: 'long', drawn: 'cleanShort', sex: 'male',
  },
  // The Roman matron's updo (Flavian to Antonine): the front waved back off the brow, a braid laid round the side, the rest
  // plaited and coiled into a round bun on the back of the crown.
  matronUpdo: {
    cap: { crown: 0.07, edge: 0.05, front: 0.08, ripple: [0.03, 9] },
    parts: [
      { kind: 'knot', at: [0.72, Math.PI], size: [0.34, 0.55, 0.62], coil: true },
      { kind: 'rows', rows: 2, across: 0.8, from: 1.0, to: 1.75, share: 0.12, braided: true },
    ],
    texture: 'wavy', length: 'tied', drawn: 'ringletUpdo', sex: 'female',
  },
  // The Renaissance braided updo: braids laid along each side from the temple back to a coiled knot low at the nape.
  braidedUpdo: {
    cap: { crown: 0.06, edge: 0.04, part: 0 },
    parts: [
      { kind: 'rows', rows: 2, across: 0.8, from: 1.05, to: 1.9, share: 0.25, braided: true },
      // (The braids run into one thick plait brought forward over the shoulder.)
      { kind: 'plait', at: [1.75, 2.4], length: 3.4, share: 0.55, braid: true, fall: 'front' },
    ],
    length: 'tied', drawn: 'ringletUpdo', sex: 'female',
  },
  // The Victorian (mourning) updo: parted and drawn down smooth over the ears, gathered into a heavy plaited knot low at the
  // back, a single ringlet left at each temple.
  victorianUpdo: {
    // (Parted in front and drawn back smooth to the chignon, `flow`: no cut edge at the ear; a few soft curls left at the nape.)
    // (`overEars`: the hair drawn down smooth over the tops of the ears, as the reference's covers them.)
    cap: { crown: 0.07, edge: 0.06, part: 0, overEars: 0.38 },
    flow: 'tie',
    parts: [
      // (One heavy plait coiled on itself into a chignon standing out behind the head. It was a cluster of plaited loops,
      // seven knots, which read as balls.)
      { kind: 'knot', at: [1.62, Math.PI], size: [0.34, 0.5, 0.5], lift: 0.04, coil: true },
      { kind: 'ringlets', count: 4, length: 0.75, from: 2.45, root: 0.02 },
    ],
    length: 'tied', drawn: 'ringletUpdo', sex: 'female',
  },
  // The Gibson girl (1890s-1900s): the hair puffed up and out all round the face over a pad in a soft roll, the rest twisted
  // into a knot on the top of the head.
  gibson: {
    // (The swell round the face is the hair itself, rolled back over a pad: a roll standing off the head all round, widest
    // over the temples, its locks drawn up over it to the knot. It was a ring of separate puffs, which read as balls, then
    // one rounded volume, which read as a bowl.)
    // (Its crest low and its rise long, `at` 0.8 and `width` 0.75, the belly sagging over the brow: a round pouf in profile.
    // With the crest at 0.7 of the way from the crown, risen over half the way, its top ran straight out from the knot to a
    // point over the forehead, a visor.)
    cap: { crown: 0.1, edge: 0.07, roll: { out: 0.3, at: 0.8, atBack: 0.6, sweep: 1, width: 0.75, sag: 0.3, front: 1.0, side: 1.05, back: 0.95 } },
    parts: [{ kind: 'knot', at: [0.3, Math.PI], size: [0.3, 0.4, 0.44], lift: 0.1, coil: true }],
    length: 'tied', drawn: 'ringletUpdo', sex: 'female',
  },
  // An Edo woman's dressed hair (the shimada family of nihongami): the sides puffed out in wings, the front lifted, a looped
  // knot on top, the back swept up from the nape in a rounded tail, pins and a comb thrust through it with hanging strands.
  edoPinned: {
    // (The wings are the hair's own volume at the sides, the cap's `round`: they were a knot each side, which read as balls.)
    // (And then the cap's round volume, which read as a bowl: now the cap's roll, full at the sides (the bin), less before
    // the brow (the maegami), and standing clear at the nape (the tabo); the knot a folded mage tied with a red cord, a comb
    // before it and lacquered pins through it.)
    // (`overEars`: the wings come down over the tops of the ears, as the reference's do.)
    cap: { crown: 0.07, edge: 0.06, overEars: 0.22, roll: { out: 0.3, at: 0.74, atBack: 0.62, sweep: 0.7, width: 0.4, sag: 0.15, front: 0.6, side: 1.45, back: 1.25, pinch: 0.55 } },
    parts: [
      { kind: 'chonmage', from: -0.85, to: -0.02, lift: 0.26, radius: 0.17, tie: '#a8241e' },
      { kind: 'comb', at: [0.28, 0], width: 0.62, height: 0.2, colour: '#c9a24a' },
      { kind: 'pins', at: [0.5, Math.PI], count: 4, length: 0.85, thick: 0.028, colour: '#3a2216', tip: '#a8241e', dangles: { colour: '#c9a24a', length: 0.9 } },
    ],
    length: 'tied', drawn: 'bun', sex: 'female',
  },
};

/**
 * Old style keys, merged into the style each is the same cut as (saved designs, presets and unit definitions still name them).
 * midLong, the jaw-length bob with turned-under ends, is the pageboy; ringletUpdo, curls piled up with a ringlet at each
 * temple, is the Victorian updo. cavalierCurls is the name the builder shows for ringlets (i18n `builder.hair.ringlets`)
 * and the reference sheet's: asked for by that name the style had no shape and drew the painted scalp alone, a plain crop.
 */
export const HAIR_ALIASES = { midLong: 'pageboy', ringletUpdo: 'victorianUpdo', cavalierCurls: 'ringlets' };

/** Every style, in the order the builders list them. */
export const HAIR_STYLE_KEYS = Object.keys(HAIR_SHAPES);

/** A style's key once its alias is resolved (an unknown key stays as it is). */
export const hairStyleKey = (style) => HAIR_ALIASES[style] ?? style;

/** A style's shape (an alias resolved), or undefined. */
export const hairShapeOf = (style) => HAIR_SHAPES[hairStyleKey(style)];

/** The drawn (not photo) head's nearest style for a style (face.js buildHair knows the first cuts only). */
export const drawnHairStyle = (style) => hairShapeOf(style)?.drawn ?? style;

/** The styles a builder offers a man or a woman: the sex's own first, then the rest (every style can be chosen). */
export function hairStylesFor(sex) {
  const own = HAIR_STYLE_KEYS.filter((key) => [sex, 'any'].includes(HAIR_SHAPES[key].sex));
  return [...own, ...HAIR_STYLE_KEYS.filter((key) => !own.includes(key))];
}

/** A bundle's radius (m) holding `share` of the head's hair packed as `kind` (HAIR_MASS.bundle). */
export function hairBundleRadius(share, kind) {
  const { strands, strand, packing } = HAIR_MASS.bundle;
  return Math.sqrt((share * strands * (strand / 2) ** 2) / packing[kind]);
}

const hairSmoothstep = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Where a shaved crown's hair begins (polar angle), by azimuth from the face: `back` behind, `side` over the ears, past the hairline in front (none). */
function hairShavedFrom(shaved, azimuth) {
  const f = Math.abs(azimuth) / Math.PI;
  if (f >= 0.5) return shaved.side + (shaved.back - shaved.side) * hairSmoothstep(0.5, 1, f);
  return shaved.side + (2.6 - shaved.side) * (1 - hairSmoothstep(0.28, 0.5, f));
}

/** Where the hair leaves the scalp (polar angle from the crown), by azimuth from the face: the hairline, lifted over the ears. */
function hairLeavePolar(azimuth) {
  const f = Math.abs(azimuth) / Math.PI;
  return 0.95 + 1.2 * hairSmoothstep(0.05, 0.95, f) - 0.28 * Math.exp(-(((Math.abs(azimuth) - 1.6) / 0.35) ** 2));
}

/**
 * How far down the hair hangs at an azimuth (a height, of r), or null where it ends at the hairline. Front (the fringe)
 * within 0.6 rad of the face, the sides to 1.45 rad (behind the ear), the back beyond; blunt cuts step, others blend. A
 * region not cut to hang (null) counts as ending above any hairline where it blends with one that hangs.
 */
/** Whether an azimuth lies in an open face's curtain (HAIR_MASS.curtainFall): the hang there ends on the curtain's slant, in tips. */
function hairInCurtain(hang, azimuth) {
  if (hang.fringe !== null && hang.fringe !== undefined) return false;
  if (hang.curtain === undefined) return false;
  const a = Math.abs(azimuth);
  const sides = (hang.blunt ? hairBluntSides(hang, a) : hang.sides) ?? 0.8;
  return 0.7 - HAIR_MASS.curtainFall * (a - hang.curtain) > sides + (hang.slope ?? 0) * Math.max(0, Math.cos(a));
}

/** A blunt cut's length at the sides and back (`a`, rad from the face): the sides' to `sidesTo`, the back's beyond, a step where stepped. */
function hairBluntSides(hang, a) {
  const sidesTo = hang.sidesTo ?? 1.45;
  if (hang.stepped || hang.sides === null || hang.sides === undefined || hang.back === null || hang.back === undefined) return a < sidesTo ? hang.sides : hang.back;
  return hang.sides + (hang.back - hang.sides) * hairSmoothstep(sidesTo - HAIR_MASS.sidesTurn, sidesTo + HAIR_MASS.sidesTurn, a);
}

function hairHangEnd(hang, azimuth) {
  const a = Math.abs(azimuth);
  const slope = (hang.slope ?? 0) * Math.max(0, Math.cos(a));
  const above = 0.8;
  const open = hang.fringe === null || hang.fringe === undefined;
  // (An open face's curtain: from nothing at `curtain` to the sides' length at `curtainTo`.)
  const curtain = open && hang.curtain !== undefined ? above - 0.1 - HAIR_MASS.curtainFall * (a - hang.curtain) : -Infinity;
  if (open && a < (hang.curtain ?? 0.62)) return null;
  if (hang.blunt) {
    const sides = hairBluntSides(hang, a);
    if (sides === null || sides === undefined) return a < 0.62 ? hang.fringe : null;
    if (hairInCurtain(hang, azimuth)) return curtain;
    if (open) return sides + slope;
    if (hang.stepped) return a < 0.62 ? hang.fringe : sides + slope;
    const turn = hairSmoothstep(0.62 - HAIR_MASS.fringeTurn, 0.62 + HAIR_MASS.fringeTurn, a);
    return hang.fringe + (sides + slope - hang.fringe) * turn;
  }
  if (hairInCurtain(hang, azimuth)) return curtain;
  const front = hang.fringe === null ? 0 : 1 - hairSmoothstep(0.45, 0.75, a);
  const back = hairSmoothstep(1.35, 1.9, a);
  return (hang.fringe ?? above) * front + ((hang.sides ?? above) + slope) * (1 - front) * (1 - back) + (hang.back ?? above) * back;
}

const hairLengthsOf = (points) => {
  const lengths = [0];
  for (let i = 1; i < points.length; i += 1) lengths.push(lengths[i - 1] + points[i].distanceTo(points[i - 1]));
  return lengths;
};
const hairTangentsOf = (points) => points.map((_, i) => points[Math.min(points.length - 1, i + 1)].clone().sub(points[Math.max(0, i - 1)]).normalize());

/** A smooth noise over directions (three sines of the direction along seeded axes), about -1..1: a curled cap's bumps. */
function hairNoise(random, frequency) {
  const axes = [0, 1, 2].map(() => [new THREE.Vector3(random() - 0.5, random() - 0.5, random() - 0.5).normalize(), random() * 6.283]);
  return (direction) => axes.reduce((sum, [axis, phase]) => sum + Math.sin(direction.dot(axis) * frequency + phase), 0) / 2;
}

/**
 * The cap's thickness (of r) at a point of the scalp (`direction` from the centre, its polar and azimuth; `share` of the way
 * from where the hair begins to where it leaves): the crown's thinning to the edge, the front lifted, the parting's groove,
 * finger waves, a curl's bumps.
 */
function capThickness(cap, direction, azimuth, share, bumps) {
  let thickness = cap.edge + (cap.crown - cap.edge) * (1 - hairSmoothstep(0, 1, share));
  if (cap.front) thickness += cap.front * Math.max(0, Math.cos(azimuth)) ** 2 * hairSmoothstep(0.2, 0.75, share) * (1 - 0.6 * hairSmoothstep(0.85, 1, share));
  if (cap.part !== undefined && direction.x > -0.15) {
    // The parting: a line from the front hairline back to the crown at a side offset, the hair lying away from it on both sides.
    const off = Math.abs(direction.z - cap.part);
    thickness *= 1 - 0.75 * Math.exp(-((off / 0.05) ** 2)) * hairSmoothstep(-0.15, 0.25, direction.x);
  }
  if (cap.ripple) {
    const [height, waves] = cap.ripple;
    thickness += height * Math.sin(waves * (direction.y + 0.45 * direction.x)) * hairSmoothstep(0.1, 0.35, share);
  }
  if (bumps) thickness += bumps.height * bumps.noise(direction) * hairSmoothstep(0, 0.2, share);
  return Math.max(0.004, thickness);
}

/**
 * How far a cap's roll (`roll`: `out` its swell, of r; `at` where its crest lies, of the way from the crown to the
 * hairline; `width` its half width, of that way; `front`, `side`, `back`: its share before the face, over the ears and
 * at the nape) swells the cap at an azimuth and a share of the way down, to nothing at the hairline itself (the hair's
 * roots).
 */
function capRollSwell(roll, azimuth, share) {
  const a = Math.abs(azimuth);
  const [front, side, back] = [roll.front ?? 1, roll.side ?? 1, roll.back ?? 1];
  let weight = a < Math.PI / 2 ? front + (side - front) * hairSmoothstep(0, Math.PI / 2, a) : side + (back - side) * hairSmoothstep(Math.PI / 2, Math.PI, a);
  // (`pinch`: drawn in at the temples and behind the ears by this share, so that the front, the sides and the back are
  // three swells: a shimada's forelock, wings and back hair.)
  if (roll.pinch) weight *= 1 - roll.pinch * (Math.exp(-(((a - HAIR_MASS.rollPinch[0]) / HAIR_MASS.rollPinch[2]) ** 2)) + Math.exp(-(((a - HAIR_MASS.rollPinch[1]) / HAIR_MASS.rollPinch[2]) ** 2)));
  // Behind the ears the hair is swept up from the nape into the roll (`sweep`, the share of this): the crest lies higher
  // (`atBack`) and the cap runs out to it from the nape hairline on a slope, the swept hair seen all the way up; before
  // the face it turns under on a round, a pompadour standing over the brow.
  const behind = hairSmoothstep(1.2, 2.2, a);
  const at = roll.at + ((roll.atBack ?? roll.at) - roll.at) * behind;
  const sweep = behind * (roll.sweep ?? 0);
  let rise;
  if (share < at) rise = hairSmoothstep(at - roll.width, at, share);
  else {
    const under = (share - at) / (1 - at);
    rise = Math.sqrt(Math.max(0, 1 - under ** 2)) * (1 - sweep) + (1 - hairSmoothstep(0, 1, under)) * sweep;
  }
  return { swell: roll.out * weight * rise, sag: (roll.sag ?? 0.5) * (1 - sweep) };
}

/** How far out (from `centre`) the rounded volume `round` reaches along `direction` (a unit vector), or 0. */
function roundReach(round, direction, r) {
  if (!round) return 0;
  const [front, back, up, side, lift] = round;
  // The ellipsoid about the centre lifted by `lift`: solved along the direction from the cap's own centre (the lift taken
  // into the ray), so the volume sits higher over the crown than at the nape.
  const ax = (direction.x > 0 ? front : back) * r;
  const a = (direction.x / ax) ** 2 + (direction.y / (up * r)) ** 2 + (direction.z / (side * r)) ** 2;
  const b = (-2 * direction.y * lift * r) / (up * r) ** 2;
  const c = (lift * r) ** 2 / (up * r) ** 2 - 1;
  return (-b + Math.sqrt(Math.max(0, b * b - 4 * a * c))) / (2 * a);
}

/** A style's texture numbers (HAIR_MASS.textures), with its own waves where it gives them (`wave` on the shape). */
export function hairTextureOf(shape) {
  return { ...(HAIR_MASS.textures[shape.texture ?? 'straight'] ?? HAIR_MASS.textures.straight), ...(shape.wave ?? {}) };
}

/**
 * The style's columns: for each azimuth, points from the crown over the scalp to the hairline and (hanging) down to the cut,
 * in the head's local space, with the length along them (`along`, 0..1), their directions (`tangents`), the length over
 * the scalp (`scalpLength`: what lies below it hangs) and each scalp point's stand off the skin (`stand`, of r). `surface(direction)`:
 * the head's surface. `painted(direction)`: how much hair the scalp is painted with there (0..1, photohair.js: the head's own
 * hairline, its temples and its nape), where known: the mass begins behind that line (HAIR_MASS.hairlineIn), so the hairline
 * seen is the painted one's thinning hairs with the mass's ragged edge and the locks' roots over it, not the mass's own
 * curve across the brow. Null for a style with no cap.
 */
export function hairProfile({ style, surface, r, columns = HAIR_MASS.columns, random = Math.random, painted = null }) {
  const shape = hairShapeOf(style);
  if (!shape?.cap) return null;
  const { cap, hang } = shape;
  const texture = hairTextureOf(shape);
  // (Two octaves: the mass's lumps and the curls in them.)
  const coarse = texture.bump ? hairNoise(random, 12) : null;
  const fine = texture.bump ? hairNoise(random, 34) : null;
  const bumps = texture.bump ? { height: texture.bump, noise: (direction) => 0.7 * coarse(direction) + 0.45 * fine(direction) } : null;
  const centre = new THREE.Vector3(0, 0.05 * r, 0);
  const flow = hairFlowOf(shape);
  const out = [];
  // Each lock (HAIR_MASS.lockColumns columns) waves in its own phase, stands out or in by its own amount and is cut to its own
  // length (strands in a lock move and end together).
  const lockCount = Math.ceil(columns / HAIR_MASS.lockColumns);
  const phases = Array.from({ length: lockCount }, () => random() * Math.PI * 2);
  const lockOut = Array.from({ length: lockCount }, () => random() - 0.5);
  const lockCut = Array.from({ length: lockCount }, () => random());
  // How far each column's hairline is drawn back to the painted one (HAIR_MASS.hairlineIn): only where the hair is combed
  // away from its hairline, so that its roots are what is seen there (off the brow, up from the nape to a knot; hair that
  // falls over its hairline ends there in its own tips, over the paint), and eased round the head over `ease` columns
  // either way, so the line turns the temple in a curve and not in a step.
  const insets = new Array(columns).fill(0);
  if (painted && !cap.hairline && flow.kind !== 'out') {
    const { step, most, full, behind, away, ease } = HAIR_MASS.hairlineIn;
    const raw = insets.map((_, column) => {
      const azimuth = -Math.PI + ((column + 0.5) / columns) * Math.PI * 2;
      const leave = Math.min(hairLeavePolar(azimuth), cap.top ?? Infinity);
      const at = (polar) => new THREE.Vector3(Math.sin(polar) * Math.cos(azimuth), Math.cos(polar), Math.sin(polar) * Math.sin(azimuth));
      const downRim = new THREE.Vector3(Math.cos(leave) * Math.cos(azimuth), -Math.sin(leave), Math.cos(leave) * Math.sin(azimuth));
      if (hairHeading(flow, at(leave), at(leave)).dot(downRim) >= away) return 0;
      // (Nor where the column hangs: its hair falls on over the hairline, so the hang, not the roots, is what is seen there;
      // drawn back, a curtain beside an open face began behind the painted hairline and left a bare notch at the temple.)
      const cut = hang ? hairHangEnd(hang, azimuth) : null;
      if (cut !== null && cut !== undefined && cut < 0.3) return 0;
      let back = 0;
      while (back < most && painted(at(leave - back)) < full) back += step;
      return back > 0 && back < most ? back + behind : 0;
    });
    for (let column = 0; column < columns; column += 1) {
      let sum = 0;
      for (let k = -ease; k <= ease; k += 1) sum += raw[(column + k + columns) % columns];
      insets[column] = sum / (2 * ease + 1);
    }
  }
  for (let column = 0; column < columns; column += 1) {
    const azimuth = -Math.PI + ((column + 0.5) / columns) * Math.PI * 2;
    // (A wig's hairline sits forward of the head's own: `hairline` rad further down in front, fading to nothing behind.)
    const forward = (cap.hairline ?? 0) * Math.max(0, Math.cos(azimuth));
    let leave = Math.min(hairLeavePolar(azimuth) + forward, cap.top ?? Infinity);
    leave -= insets[column];
    // (Hair drawn down over the ears, `overEars`: the cap comes that much further down over each, standing off it.)
    const overEar = (cap.overEars ?? 0) * Math.exp(-(((Math.abs(azimuth) - HAIR_MASS.ear[0]) / HAIR_MASS.ear[1]) ** 2));
    if (overEar > 0.01) leave = Math.max(leave, hairLeavePolar(azimuth) + overEar);
    // (A shaved crown, `shaved`: the hair begins lower, and in front not at all: a bare column lies on the skin, sunk under it.)
    const start = cap.shaved ? hairShavedFrom(cap.shaved, azimuth) : 0.03;
    const bare = start >= leave - 0.04;
    const side = new THREE.Vector3(Math.cos(azimuth), 0, Math.sin(azimuth));
    const points = [];
    const stand = [];
    // Where it is cut to (null: not hanging here); a rounded volume over a column that hangs runs on into the hang, not back
    // in to the scalp.
    const cut = hang ? hairHangEnd(hang, azimuth) : null;
    const hangsHere = cut !== null && cut !== undefined && cut < 0.3;
    // (A roll's rows bunched towards the hairline, HAIR_MASS.rollWarp, where it turns under.)
    const warp = cap.roll ? HAIR_MASS.rollWarp : 1;
    for (let row = 0; row <= HAIR_MASS.scalpRows; row += 1) {
      const polar = bare ? leave : start + (leave - start) * (1 - (1 - row / HAIR_MASS.scalpRows) ** warp);
      const direction = new THREE.Vector3(Math.sin(polar) * Math.cos(azimuth), Math.cos(polar), Math.sin(polar) * Math.sin(azimuth));
      const skin = surface(direction);
      const radial = skin.clone().sub(centre);
      // Thick over the crown, thinning to the edge (a fade's cap down to nothing, so it meets the painted stubble).
      const share = (polar - start) / Math.max(1e-6, leave - start);
      let thickness = bare ? -0.02 : capThickness(cap, direction, azimuth, share, bumps);
      // (Over the ear the edge does not thin onto the skin: it lies over the ear's top, which stands out from it.)
      const overShare = overEar > 0.01 ? Math.min(1, overEar / Math.max(1e-6, cap.overEars)) : 0;
      if (!bare && !hangsHere) thickness *= 1 - (1 - HAIR_MASS.edgeThin) * hairSmoothstep(0.8, 1, share) * (1 - overShare);
      const earLift = overShare ? HAIR_MASS.ear[2] * overShare * hairSmoothstep(leave - overEar - 0.1, leave - 0.12, polar) : 0;
      thickness += earLift;
      let length = radial.length() + thickness * r;
      // A rounded volume: blown out to it, coming back in towards the scalp at the hairline.
      const reach = bare ? 0 : roundReach(cap.round, radial.clone().normalize(), r);
      // (A volume rises from the hairline as the hair grows out from it: it comes back in over the last two thirds of the way
      // to an edge that does not hang, and halfway in where the hang carries on below it.)
      if (reach > length) length += (reach - length) * (hangsHere ? 1 - 0.5 * hairSmoothstep(0.5, 1, share) : 1 - hairSmoothstep(0.35, 1, share));
      // A roll (the hair combed up and back over a pad, or dressed out in a wing): a swell of the cap round the head above
      // the hairline, its belly sagging out over the hairline so that it stands clear of the head with a turn under it.
      const { swell, sag } = bare || !cap.roll ? { swell: 0, sag: 0 } : capRollSwell(cap.roll, azimuth, share);
      length += swell * r;
      thickness = (length - radial.length()) / r;
      const point = centre.clone().add(radial.setLength(length));
      if (swell) point.addScaledVector(new THREE.Vector3(Math.cos(polar) * Math.cos(azimuth), -Math.sin(polar), Math.cos(polar) * Math.sin(azimuth)), swell * sag * r);
      points.push(point);
      // (Less what stands it off an ear: that is the ear under it, not a volume of hair that springs, HAIR_MASS.volumeFrom.)
      stand.push(Math.max(0, thickness - earLift));
    }
    const scalpLength = hairLengthsOf(points).at(-1);
    // Its lock, and where across it the column lies (its ridge: 1 at the lock's middle, towards 0 at the gaps either side).
    const lock = Math.floor(column / HAIR_MASS.lockColumns);
    const ridge = Math.sin(Math.PI * ((column % HAIR_MASS.lockColumns) + 0.5) / HAIR_MASS.lockColumns);
    let end = cut;
    const from = points[points.length - 1];
    // (A blunt cut is not ruled either: its locks end within `bluntShare` of what an uncut hang's do.)
    if (end !== null && end !== undefined) end = (end - (hang.blunt ? HAIR_MASS.bluntShare : 1) * (HAIR_MASS.ragged * lockCut[lock] + HAIR_MASS.lockPoint * (1 - ridge)) * Math.abs(end)) * r;
    if (end !== null && end !== undefined && end < from.y - 0.05 * r) {
      // The clump this column falls in: pushed out or in, more towards the tips.
      const clump = (lockOut[lock] * 2 * HAIR_MASS.clump + texture.lock * (ridge - 0.5)) * r * (hang.blunt ? 0.4 : 1);
      // How much of this column is at the side (the drape takes the side hair back behind the shoulder, not the back's).
      const sideness = Math.abs(Math.sin(azimuth));
      const across = new THREE.Vector3(-side.z, 0, side.x);
      const phase = phases[lock];
      let last = from.clone();
      let fallen = 0;
      // How far out each row beside the head must stand to clear the skin (the hair's volume, flaring a little as it falls);
      // then no nearer in than a bump below it less `drapeIn` of the height between: hair falls past the nape's swell to the
      // neck (the new heads' trapezius) on a slant from above it, not in over the hollow above and out round it (that lip
      // was lit as a band round a bob's back).
      const need = [];
      const rowY = (row) => from.y + (end - from.y) * (row / HAIR_MASS.hangRows);
      for (let row = 1; row <= HAIR_MASS.hangRows; row += 1) {
        const t = row / HAIR_MASS.hangRows;
        const y = rowY(row);
        if (y <= -1.05 * r) break;
        const polar = Math.acos(Math.max(-1, Math.min(1, y / (1.06 * r))));
        const skin = surface(new THREE.Vector3(Math.sin(polar) * Math.cos(azimuth), Math.cos(polar), Math.sin(polar) * Math.sin(azimuth)));
        // Over the ear (which the surface here leaves out) the hair stands off it by 0.12 r more, so as the hang swings the ear
        // stays under it.
        const ear = 0.12 * r * Math.exp(-(((Math.abs(azimuth) - 1.6) / 0.3) ** 2)) * Math.exp(-(((y / r + 0.1) / 0.25) ** 2));
        // (Its stand off the skin: the cap's at the hairline, at most a lock's depth over its edge: a rounded volume's hair
        // falls in from it towards the head as it hangs, a bob towards the jaw, rather than standing out like a helmet.)
        const lifted = Math.min(stand.at(-1) ?? cap.edge, cap.edge + HAIR_MASS.hangStand) * r * 0.8;
        // (A fringe stands `fringeOff` clear of the brow: the head's own surface there runs out past the shape the hair is fitted to.)
        const brow = HAIR_MASS.fringeOff * r * Math.max(0, Math.cos(azimuth)) ** 2;
        need[row] = { radial: new THREE.Vector3(skin.x, 0, skin.z), reach: Math.hypot(skin.x, skin.z) + lifted + brow + 0.06 * r * t + ear + (hang.flare ?? 0) * r * t };
      }
      for (let row = need.length - 2; row >= 1; row -= 1) need[row].reach = Math.max(need[row].reach, need[row + 1].reach - HAIR_MASS.drapeIn * (rowY(row) - rowY(row + 1)));
      for (let row = 1; row <= HAIR_MASS.hangRows; row += 1) {
        const t = row / HAIR_MASS.hangRows;
        const y = rowY(row);
        const point = new THREE.Vector3();
        if (y > -1.05 * r) {
          // Beside the head: just off the skin, drawn in towards it no faster than it falls (a fringe falls on from the cap's
          // edge, not from under it).
          const { radial } = need[row];
          const reach = Math.max(need[row].reach, Math.hypot(last.x, last.z) * (1 - (Math.abs(azimuth) < 0.62 ? 0.08 : HAIR_MASS.fallIn) * Math.min(1, t * 3)), Math.hypot(from.x, from.z) * HAIR_MASS.fallFloor);
          point.set(0, y, 0).add(radial.clone().setLength(reach));
        } else {
          // Below the head: straight down from where it left the head, the side hair falling back over the shoulder.
          const below = -1.05 * r - y;
          const flat = new THREE.Vector3(last.x, 0, last.z);
          point.set(0, y, 0).add(flat.setLength(flat.length() + 0.01 * r + (hang.flare ?? 0) * r * 0.3 / HAIR_MASS.hangRows));
          if (hang.drape) point.addScaledVector(new THREE.Vector3(-1, 0, 0), hang.drape * sideness * Math.min(below, 0.25 * r) * 0.9);
          if (hang.drape) point.addScaledVector(side, 0.04 * r * Math.min(1, below / r));
        }
        point.addScaledVector(side, clump * t);
        fallen += Math.abs(y - (row === 1 ? from.y : last.y));
        // Its texture's waves, growing from the root (a lock waves out and back, and a little across).
        if (texture.wave) {
          // (No higher than the hang's length can carry: none under half a wave long, all from two waves: a curly fringe's
          // few centimetres do not swing out a wave's full height, which stood it off the brow as a cap's peak.)
          const room = Math.max(0, Math.min(1, (Math.abs(end - from.y) / (texture.length * r) - 0.5) / 1.5));
          const wave = Math.sin((fallen / (texture.length * r)) * Math.PI * 2 + phase) * texture.wave * r * Math.min(1, t * 3) * room;
          point.addScaledVector(side, Math.max(-0.4 * texture.wave * r, wave)).addScaledVector(across, 0.5 * Math.cos((fallen / (texture.length * r)) * Math.PI * 2 + phase) * texture.wave * r * Math.min(1, t * 3) * room);
        }
        // A bob's tips turned under, towards the neck.
        if (hang.curl && t > 0.75) point.addScaledVector(side, -hang.curl * r * ((t - 0.75) / 0.25) ** 2);
        points.push(point);
        last = point;
      }
    }
    const lengths = hairLengthsOf(points);
    const total = lengths.at(-1) || 1;
    out.push({ azimuth, start, leave, bare, warp, points, stand, along: lengths.map((l) => l / total), total, scalpLength, tangents: hairTangentsOf(points), hangs: points.length > HAIR_MASS.scalpRows + 1, curtain: Boolean(hang) && hairInCurtain(hang, azimuth) });
  }
  return { shape, columns: out, centre };
}

// ---- Textures (shared, made once on canvases) ----------------------------------------------------------------------------------

const hairTextures = {};
function hairCanvas(name, draw) {
  if (hairTextures[name]) return hairTextures[name];
  const canvas = Object.assign(document.createElement('canvas'), { width: 256, height: 256 });
  const paint = canvas.getContext('2d');
  let seed = name.length * 977 + 13;
  const random = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  draw(paint, random);
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  hairTextures[name] = texture;
  return texture;
}

/**
 * A mass of hair: streaks over a solid base, the tips ragged (or cut straight). Straight hair's streaks run straight; wavy
 * hair's bend side to side; curly and coiled hair is drawn as a felt of small arcs over the base (its strands do not run
 * the length of the lock, so streaks would read as straight hair).
 */
function massSheet(blunt, texture = 'straight') {
  const sheet = massSheetCanvas(blunt, texture);
  // (Not repeated down its length: the clear under its tips would take the solid of its top row in, a thin line drawn
  // under every cut.)
  sheet.wrapT = THREE.ClampToEdgeWrapping;
  return sheet;
}
function massSheetCanvas(blunt, texture) {
  return hairCanvas(`mass-${blunt ? 'blunt' : 'ragged'}-${texture}`, (paint, random) => {
    const tip = 1 - HAIR_MASS.tipShare[blunt ? 'blunt' : 'ragged'];
    // Its tips: locks' points side by side (HAIR_MASS.tipLock), each ending at its own length and longest at its middle,
    // and each strand's own end within that.
    const ends = [];
    while (ends.length < 256) {
      const [narrow, broad] = blunt ? HAIR_MASS.tipLockBlunt : HAIR_MASS.tipLock;
      const wide = Math.min(256 - ends.length, Math.round(narrow + (broad - narrow) * random()));
      const reach = 0.25 + 0.75 * random();
      for (let k = 0; k < wide; k += 1) ends.push(reach * Math.sin((Math.PI * (k + 0.5)) / wide) ** 0.6);
    }
    for (let x = 0; x < 256; x += 1) {
      const end = 256 * (tip + (1 - tip) * 0.97 * ((1 - HAIR_MASS.tipFine) * ends[x] + HAIR_MASS.tipFine * random()));
      const tone = Math.round(170 + 60 * random());
      paint.fillStyle = `rgb(${tone},${tone},${tone})`;
      paint.fillRect(x, 0, 1, end);
    }
    if (texture === 'curly' || texture === 'coily') {
      const size = texture === 'coily' ? 3 : 7;
      for (let curl = 0; curl < (texture === 'coily' ? 2600 : 900); curl += 1) {
        const x = random() * 256;
        const y = random() * 256 * tip;
        const tone = Math.round(random() < 0.5 ? 100 + 40 * random() : 220 + 35 * random());
        paint.strokeStyle = `rgba(${tone},${tone},${tone},${0.35 + 0.4 * random()})`;
        paint.lineWidth = 0.6 + 0.6 * random();
        paint.beginPath();
        paint.arc(x, y, size * (0.5 + random()), random() * 6.28, random() * 6.28 + 2.5);
        paint.stroke();
      }
      return;
    }
    for (let strand = 0; strand < 140; strand += 1) {
      const x = random() * 256;
      const tone = Math.round(random() < 0.5 ? 120 + 40 * random() : 230 + 25 * random());
      paint.strokeStyle = `rgba(${tone},${tone},${tone},${0.35 + 0.4 * random()})`;
      paint.lineWidth = 0.6 + random();
      paint.beginPath();
      paint.moveTo(x, 0);
      const end = 256 * (blunt ? 0.94 : 0.8 + 0.2 * random());
      if (texture === 'wavy') {
        for (let y = 0; y <= end; y += 8) paint.lineTo(x + Math.sin((y / 256) * Math.PI * 6) * 5, y);
      } else {
        paint.lineTo(x + (random() - 0.5) * 6, end);
      }
      paint.stroke();
    }
  });
}

/** Strands for the parts (tubes, knots): streaks the full height, repeating both ways. */
function hairStrandSheet() {
  return hairCanvas('strands', (paint, random) => {
    for (let x = 0; x < 256; x += 1) {
      const tone = Math.round(150 + 80 * random());
      paint.fillStyle = `rgb(${tone},${tone},${tone})`;
      paint.fillRect(x, 0, 1, 256);
    }
    for (let strand = 0; strand < 160; strand += 1) {
      const x = random() * 256;
      const tone = Math.round(random() < 0.5 ? 90 + 40 * random() : 230 + 25 * random());
      paint.strokeStyle = `rgba(${tone},${tone},${tone},${0.3 + 0.4 * random()})`;
      paint.lineWidth = 0.6 + random();
      paint.beginPath();
      paint.moveTo(x, 0);
      paint.lineTo(x + (random() - 0.5) * 4, 256);
      paint.stroke();
    }
  });
}

// ---- The material: a lit hair surface with a sheen along its strands (Kajiya-Kay, two lobes) --------------------------------

// (`gloss`: the hair texture's share of the sheen, HAIR_MASS.textures.)
// (With `inner` the surface's own highlight is left out and the strands' sheen is all its shine: a smooth surface's
// highlight goes white at a glancing light whatever its colour, and the locks standing at the back of a dark crown came out
// pale grey against a light behind.)
// (`inner`: how much of its light a surface's inner side keeps, where that side is seen: under a fringe, inside a hang
// beside the face, the underside of a lifted lock. The hair over it shades it; lit as the outside is, a fringe's underside
// showed as a pale band over the brow. For the sheets wound outer side front: the mass and its locks.)
export function sheenMaterial(colour, map, { alphaTest = 0, vertexColors = false, inner = 1, gloss = 1 } = {}) {
  // (Matt hair is rough all through: the surface's own highlight goes with the strands' sheen.)
  const material = new THREE.MeshStandardMaterial({ color: colour, map, alphaTest, vertexColors, side: THREE.DoubleSide, roughness: 1 - 0.25 * gloss, metalness: 0 });
  const { width } = HAIR_MASS.sheen;
  const primary = HAIR_MASS.sheen.primary * gloss;
  const secondary = HAIR_MASS.sheen.secondary * gloss;
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 hairTangent;\nvarying vec3 vHairTangent;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvHairTangent = normalize( mat3( modelViewMatrix ) * hairTangent );');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vHairTangent;')
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
${inner < 1 ? `reflectedLight.directSpecular = vec3( 0.0 );
if ( ! gl_FrontFacing ) { reflectedLight.directDiffuse *= ${inner.toFixed(3)}; reflectedLight.indirectDiffuse *= ${inner.toFixed(3)}; }` : ''}
#if NUM_DIR_LIGHTS > 0
{
	vec3 strandT = normalize( vHairTangent );
	vec3 halfway = normalize( directionalLights[ 0 ].direction + geometry.viewDir );
	float c1 = dot( strandT, halfway );
	float c2 = dot( normalize( strandT + geometry.normal * 0.2 ), halfway );
	float lit = clamp( dot( geometry.normal, directionalLights[ 0 ].direction ) * 0.5 + 0.5, 0.0, 1.0 );
	reflectedLight.directSpecular += ${inner < 1 ? `( gl_FrontFacing ? 1.0 : ${inner.toFixed(3)} ) * ` : ''}directionalLights[ 0 ].color * lit * ( ${primary.toFixed(3)} * pow( sqrt( max( 0.0, 1.0 - c1 * c1 ) ), ${width[0].toFixed(1)} ) + ${secondary.toFixed(3)} * pow( sqrt( max( 0.0, 1.0 - c2 * c2 ) ), ${width[1].toFixed(1)} ) * diffuseColor.rgb );
}
#endif`);
  };
  material.customProgramCacheKey = () => `photohair-sheen-${inner}-${gloss}`;
  // (Hair: it takes water as cloth does, wetview.js.)
  material.userData.wetKind = 'hair';
  return material;
}

/** What is worn in the hair (pins, beads, ribbons, bows): its own colours per vertex, a little gloss. */
function ornamentMaterial() {
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.15, side: THREE.DoubleSide });
  material.userData.wetKind = 'hair';
  return material;
}

// ---- Geometry: one builder a mesh, every vertex with its strand direction and its swing binding --------------------------------

/**
 * A mesh being built: positions, uvs, strand tangents, indices, and for each vertex its swing (chain a, chain b, b's share,
 * how far down the chain: below 0, it does not move); an ornament sheet also a colour per vertex (`paint`: the colour now).
 */
function hairSheet({ coloured = false, lit = false } = {}) {
  // (`lit`: the sheet gives each vertex its normal, `normal` now, where the surface's own would light it wrongly: a lock's
  // card is lit as the mass under it.)
  const sheet = { positions: [], uvs: [], tangents: [], swing: [], side: [], indices: [], colours: coloured ? [] : null, paint: new THREE.Color(1, 1, 1), normals: lit ? [] : null, normal: new THREE.Vector3(0, 1, 0) };
  sheet.vertex = (point, u, v, tangent, bind = HAIR_STILL) => {
    sheet.positions.push(point.x, point.y, point.z);
    if (sheet.normals) sheet.normals.push(sheet.normal.x, sheet.normal.y, sheet.normal.z);
    sheet.uvs.push(u, v);
    sheet.tangents.push(tangent.x, tangent.y, tangent.z);
    // (Its binding's four, and which of its two chains it goes with where the hang is parted between them, hairswing.js: 1
    // the first, 2 the second, 0 the nearer.)
    sheet.swing.push(bind[0], bind[1], bind[2], bind[3]);
    sheet.side.push(bind[4] ?? 0);
    if (sheet.colours) sheet.colours.push(sheet.paint.r, sheet.paint.g, sheet.paint.b);
    return sheet.positions.length / 3 - 1;
  };
  sheet.geometry = () => {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(sheet.positions, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(sheet.uvs, 2));
    geometry.setAttribute('hairTangent', new THREE.Float32BufferAttribute(sheet.tangents, 3));
    if (sheet.colours) geometry.setAttribute('color', new THREE.Float32BufferAttribute(sheet.colours, 3));
    geometry.setIndex(sheet.indices);
    if (sheet.normals) geometry.setAttribute('normal', new THREE.Float32BufferAttribute(sheet.normals, 3));
    else geometry.computeVertexNormals();
    geometry.userData.swing = Float32Array.from(sheet.swing);
    geometry.userData.swingSide = Int8Array.from(sheet.side);
    if (sheet.lockEnds) geometry.userData.lockEnds = Uint32Array.from(sheet.lockEnds);
    return geometry;
  };
  return sheet;
}
const HAIR_STILL = [0, 0, 0, -1];

/**
 * A column's rows: its scalp points row for row (so the cap's rows meet across columns at the same height over the scalp:
 * no skewed quads where a column that hangs meets one that does not, which opened a strip at a parting), then its hang's
 * (a column that does not hang repeats its hairline point), each with its length below the hairline.
 */
function columnRows(column, rows) {
  const scalp = HAIR_MASS.scalpRows + 1;
  const points = column.points.slice(0, scalp);
  const tangents = column.tangents.slice(0, scalp);
  const below = points.map(() => 0);
  let down = 0;
  for (let k = scalp; k < rows; k += 1) {
    const i = Math.min(k, column.points.length - 1);
    down += column.points[i].distanceTo(column.points[Math.min(k - 1, column.points.length - 1)]);
    points.push(column.points[i]);
    tangents.push(column.tangents[i]);
    below.push(down);
  }
  return { points, tangents, below };
}

/** Points along a polyline resampled evenly to `count`. */
function hairResamplePath(path, count) {
  const lengths = hairLengthsOf(path);
  const total = lengths.at(-1);
  const out = [];
  for (let k = 0; k < count; k += 1) {
    const want = (k / (count - 1)) * total;
    let i = 1;
    while (i < path.length - 1 && lengths[i] < want) i += 1;
    const f = lengths[i] > lengths[i - 1] ? Math.min(1, (want - lengths[i - 1]) / (lengths[i] - lengths[i - 1])) : 0;
    out.push(path[i - 1].clone().lerp(path[i], f));
  }
  return out;
}

/**
 * The cap and hang: one surface over the columns (around, and down each to its cut). The hang's chains are the columns every
 * `chainEvery` (each from its hairline down, as long as it hangs); a vertex follows the two either side of its column. A cap
 * that stands well off the scalp (a volume) gets a ring of short shell chains too, its points following them by how far
 * out they stand.
 */
function hairCapAndHang(profile, chains, r) {
  const columns = profile.columns;
  const shape = profile.shape;
  const texture = shape.texture ?? 'straight';
  // A cap alone (nothing hangs) has the scalp's rows only: half the triangles of one that hangs.
  const rows = HAIR_MASS.scalpRows + (columns.some((column) => column.hangs) ? HAIR_MASS.hangRows : 0) + 1;
  const sheet = hairSheet();
  // The columns that have a chain (HAIR_MASS.chainEvery, chainFiner), round the head, and for each column the place in
  // that list of the chain's column at or before it.
  const every = HAIR_MASS.chainEvery;
  const chainColumns = [];
  const chainBefore = [];
  columns.forEach((column, c) => {
    const azimuth = Math.abs(-Math.PI + ((c + 0.5) / columns.length) * Math.PI * 2);
    if (c % every === 0 || (c % every === every / 2 && azimuth >= HAIR_MASS.chainFiner[0] && azimuth <= HAIR_MASS.chainFiner[1])) chainColumns.push(c);
    chainBefore.push(chainColumns.length - 1);
  });
  const sectors = chainColumns.length;
  // The ring of chains (null where the hair does not hang far enough to swing): loose hair, as thick as the cap's edge.
  const matter = { bound: 'loose', thickness: Math.max(shape.cap.edge, 0.03) * r, texture };
  const ring = [];
  // (All of a hang's chains have as many nodes, by its longest: neighbours are held together node by node.)
  const hangs = (column) => column.hangs && column.total - column.scalpLength >= HAIR_MASS.shortest * r;
  const longest = Math.max(0, ...columns.filter((column, c) => chainColumns.includes(c) && hangs(column)).map((column) => hairLengthsOf(column.points.slice(HAIR_MASS.scalpRows)).at(-1)));
  const nodes = Math.max(HAIR_MASS.ringNodes[0], Math.min(HAIR_MASS.ringNodes[1], Math.ceil(longest / (HAIR_MASS.link * r)) + 1));
  for (let sector = 0; sector < sectors; sector += 1) {
    const column = columns[chainColumns[sector]];
    const hanging = column.points.slice(HAIR_MASS.scalpRows);
    if (!hangs(column)) {
      ring.push(-1);
      continue;
    }
    ring.push(chains.length);
    chains.push({ rest: hairResamplePath(hanging, nodes), ring: true, sector, sectors, matter });
  }
  // The volume's shell chains: from the head's centre out through the cap at its fullest, round the head.
  const most = Math.max(...columns.flatMap((column) => column.stand));
  const shell = [];
  if (most > HAIR_MASS.volumeFrom) {
    const count = HAIR_MASS.shellChains;
    for (let k = 0; k < count; k += 1) {
      const column = columns[Math.floor(((k + 0.5) / count) * columns.length)];
      const tip = column.points[Math.floor(HAIR_MASS.scalpRows * 0.45)];
      const root = profile.centre.clone().lerp(tip, 0.55);
      shell.push(chains.length);
      chains.push({ rest: [root, root.clone().lerp(tip, 0.5), tip], shell: true, matter: { bound: 'loose', thickness: most * r, texture, volume: true } });
    }
  }
  const repeat = 6;
  const cutKind = shape.hang?.blunt ? 'blunt' : 'ragged';
  const tipShare = HAIR_MASS.tipShare[cutKind];
  const tipDeep = HAIR_MASS.tips[cutKind] * r;
  // Each place's swing binding (column, row), for what is laid on the mass (hairlocks.js).
  const binds = [];
  // Each column's first vertex: as the column before it is joined to, and as the column after it.
  const starts = [];
  columns.forEach((column, c) => {
    const { points, tangents, below } = columnRows(column, rows);
    // The two chains either side of this column and the far one's share (a missing one: the near one alone).
    const sector = chainBefore[c];
    let a = ring[sector];
    let b = ring[(sector + 1) % sectors];
    const from = chainColumns[sector];
    const to = sector + 1 < sectors ? chainColumns[sector + 1] : chainColumns[0] + columns.length;
    let share = (c - from) / (to - from);
    if (a < 0) [a, share] = [b, 1];
    if (b < 0) [b, share] = [a, 0];
    // At a step in the cut (a hime's cheek-length sides beside the long back) a column goes with the chain that is as long
    // as it is, alone: bound part to a chain much shorter than itself (under `stepShare` of its own hang), its lower
    // rows followed that chain's last link on past its end, and a side lock lifted by a shoulder threw the back's first
    // strand over the head.
    if (a >= 0 && b >= 0 && a !== b) {
      const hung = (other) => other.total - other.scalpLength;
      const [shortA, shortB] = [hung(columns[from]) < HAIR_MASS.stepShare * hung(column), hung(columns[to % columns.length]) < HAIR_MASS.stepShare * hung(column)];
      if (shortA && !shortB) [a, share] = [b, 1];
      else if (shortB && !shortA) [b, share] = [a, 0];
    }
    // Its shell chains (by azimuth round the head) and how far along each a point standing fully out lies.
    let shellBind = null;
    if (shell.length) {
      const place = (c / columns.length) * shell.length - 0.5;
      const first = Math.floor(place);
      const sa = shell[(first + shell.length) % shell.length];
      const sb = shell[(first + 1) % shell.length];
      const length = chains[sa].rest[0].distanceTo(chains[sa].rest[2]);
      shellBind = (stand) => [sa, sb, place - first, Math.max(1e-4, (stand / most) * length)];
    }
    binds.push([]);
    // (Midway between two chains: drawn twice, the first joined to the column before it and going with the first chain
    // where the hang is parted, the second to the column after it and going with the second.)
    const twice = a >= 0 && b >= 0 && a !== b && share === 0.5;
    starts.push([sheet.positions.length / 3, 0]);
    for (let copy = 0; copy < (twice ? 2 : 1); copy += 1) {
     starts[c][1] = sheet.positions.length / 3;
     points.forEach((point, k) => {
      let bind = HAIR_STILL;
      if (a >= 0 && below[k] > 0) bind = [a, b, share, below[k], twice ? copy + 1 : 0];
      else if (shellBind && k <= HAIR_MASS.scalpRows && column.stand[k] > 0.02) bind = shellBind(column.stand[k]);
      if (copy === 0) binds[c].push(bind);
      // (Coiled hair's strands do not run down the lock: its sheen is not a band along it but at its rim, the strands standing
      // out from the head.)
      const tangent = texture === 'coily' ? point.clone().sub(profile.centre).normalize() : tangents[k];
      // (A column that ends at its hairline ends in the texture's ragged tips, HAIR_MASS.capEdgeV; one that hangs runs the
      // texture's whole length to its cut.)
      // (Its tips over the last HAIR_MASS.tips of the column, however long it is.)
      const toEnd = (1 - column.along[Math.min(k, column.along.length - 1)]) * column.total;
      const v = column.hangs ? Math.min(1 - k / (rows - 1), (tipShare * toEnd) / tipDeep) : 1 - (1 - HAIR_MASS.capEdgeV) * Math.min(1, k / HAIR_MASS.scalpRows);
      sheet.vertex(point, (c / columns.length) * repeat, v, tangent, bind);
     });
    }
  });
  for (let c = 0; c < columns.length; c += 1) {
    const next = (c + 1) % columns.length;
    for (let k = 0; k < rows - 1; k += 1) {
      // (Below the hairline only between two columns that hang: beside one that does not, the strip is a fan from its
      // hairline point, the whole texture's length drawn across a finger's width, its tips as blocks beside the face.)
      if (k >= HAIR_MASS.scalpRows && !(columns[c].hangs && columns[next].hangs)) continue;
      const a = starts[c][1] + k;
      const b = starts[next][0] + k;
      // (Wound so that the mass's front is its outer side: its inner side is shaded, sheenMaterial.)
      sheet.indices.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  // The binding of a place between two rows of a column: the rows' own chains, as far down as the place lies between them
  // (still where both rows are).
  sheet.bindAt = (c, row) => {
    const column = binds[c];
    const k = Math.max(0, Math.min(column.length - 2, Math.floor(row)));
    const f = Math.max(0, Math.min(1, row - k));
    const [upper, lower] = [column[k], column[k + 1]];
    const moving = lower[3] > 0 ? lower : upper;
    if (moving[3] <= 0) return HAIR_STILL;
    const down = Math.max(0, upper[3]) * (1 - f) + Math.max(0, lower[3]) * f;
    return down > 0 ? [moving[0], moving[1], moving[2], down] : HAIR_STILL;
  };
  return sheet;
}

/**
 * A tube along `path` (local points), its radius `radius(t)` (t 0..1 along), `sides` round; flattened to `flat` of its
 * width across `up` (a braid lying on the scalp); `lobes(t, angle)`: a multiplier on the radius round it (a plait's
 * crossings). `bind(t, k)`: each ring's swing binding. Frames carried along (no twist). `wound`: its strands run round it,
 * that many times the texture round (a curl rolled on a tong), not along it.
 */
function addHairTube(sheet, path, { radius, sides = 6, bind = () => HAIR_STILL, up = null, flat = 1, v = 1, lobes = null, wound = 0 }) {
  const tangents = hairTangentsOf(path);
  const lengths = hairLengthsOf(path);
  const total = lengths.at(-1) || 1;
  let normal = up ? up.clone() : new THREE.Vector3(0, 0, 1);
  if (Math.abs(normal.dot(tangents[0])) > 0.95) normal = new THREE.Vector3(1, 0, 0);
  const base = sheet.positions.length / 3;
  path.forEach((point, k) => {
    const t = lengths[k] / total;
    const along = tangents[k];
    normal.addScaledVector(along, -normal.dot(along)).normalize();
    const across = new THREE.Vector3().crossVectors(along, normal);
    const size = radius(t);
    const binding = bind(t, k);
    for (let side = 0; side <= sides; side += 1) {
      const angle = (side / sides) * Math.PI * 2;
      const shaped = size * (lobes ? lobes(t, angle) : 1);
      const p = point.clone().addScaledVector(across, Math.cos(angle) * shaped).addScaledVector(normal, Math.sin(angle) * shaped * flat);
      if (wound) sheet.vertex(p, t * v, (side / sides) * wound, across.clone().multiplyScalar(-Math.sin(angle)).addScaledVector(normal, Math.cos(angle)), binding);
      else sheet.vertex(p, side / sides, t * v, along, binding);
    }
  });
  const ring = sides + 1;
  for (let k = 0; k < path.length - 1; k += 1) {
    for (let side = 0; side < sides; side += 1) {
      const a = base + k * ring + side;
      sheet.indices.push(a, a + ring, a + 1, a + 1, a + ring, a + ring + 1);
    }
  }
}

/**
 * A plait's crossings round its tube, `length` long at radius `size` (both m): every HAIR_MASS.braid.pitch of its width a
 * strand crosses over, swelling it on alternate sides (the three strands' bumps).
 */
function braidLobes(length, size) {
  const { pitch, lobe, zig } = HAIR_MASS.braid;
  const crossings = length / (pitch * 2 * size);
  return (t, angle) => {
    const phase = t * crossings * Math.PI * 2;
    const side = Math.floor(t * crossings * 2) % 2 ? 0 : Math.PI;
    return 1 + lobe * Math.abs(Math.sin(phase)) * Math.max(0, Math.cos(angle - side)) - zig * 0.5 * Math.cos(angle - side) * Math.cos(phase);
  };
}

/**
 * A three-strand plait along `path` (local points): three strand tubes wound over and under one another round it (each on a
 * figure-of-eight about the axis: across by the sine of its phase, out by the sine of twice it), `radius(t)` the plait's;
 * a crossing every HAIR_MASS.braid.pitch of its width; flattened to `flat` across `up` (a braid lying on the scalp).
 * `bind(t, k)`: the swing of the path's k-th point.
 */
function addBraid(sheet, path, { radius, bind = () => HAIR_STILL, up = null, flat = 1, v = 1 }) {
  const lengths = hairLengthsOf(path);
  const total = lengths.at(-1) || 1;
  const width = 2 * radius(0);
  // Six points a crossing (three crossings to a strand's full figure).
  const period = 3 * HAIR_MASS.braid.pitch * width;
  const count = Math.max(path.length, Math.round((total / period) * 18) + 1);
  const dense = hairResamplePath(path, count);
  const denseLengths = hairLengthsOf(dense);
  // The path's point nearest each dense point (for its binding).
  const nearest = denseLengths.map((length) => {
    let k = 0;
    while (k < lengths.length - 1 && lengths[k + 1] <= length) k += 1;
    return k;
  });
  const tangents = hairTangentsOf(dense);
  let normal = up ? up.clone() : new THREE.Vector3(0, 0, 1);
  if (Math.abs(normal.dot(tangents[0])) > 0.95) normal = new THREE.Vector3(1, 0, 0);
  const frames = dense.map((point, k) => {
    normal.addScaledVector(tangents[k], -normal.dot(tangents[k])).normalize();
    return { across: new THREE.Vector3().crossVectors(tangents[k], normal), normal: normal.clone() };
  });
  for (let strand = 0; strand < 3; strand += 1) {
    const strandPath = dense.map((point, k) => {
      const t = denseLengths[k] / total;
      const phase = (denseLengths[k] / period) * Math.PI * 2 + (strand * Math.PI * 2) / 3;
      const size = radius(t);
      return point.clone().addScaledVector(frames[k].across, Math.sin(phase) * size * 0.55).addScaledVector(frames[k].normal, Math.sin(2 * phase) * size * 0.3 * flat);
    });
    addHairTube(sheet, strandPath, {
      radius: (t) => radius(t) * 0.52,
      sides: 6,
      up: frames[0].normal,
      flat: Math.max(0.6, flat),
      bind: (t, k) => bind(denseLengths[k] / total, nearest[k], denseLengths[k]),
      v: v / 3,
    });
  }
}

/** An ellipsoid (a knot, a bun, a curl, a bead): `radii` along its own axes, `facing` its x; strands round it. `bind`: its swing. */
function addHairKnot(sheet, centre, radii, { segments = 12, rings = 8, facing = null, bind = HAIR_STILL } = {}) {
  const base = sheet.positions.length / 3;
  const rotate = new THREE.Quaternion();
  if (facing) rotate.setFromUnitVectors(new THREE.Vector3(1, 0, 0), facing.clone().normalize());
  for (let ring = 0; ring <= rings; ring += 1) {
    const polar = (ring / rings) * Math.PI;
    for (let segment = 0; segment <= segments; segment += 1) {
      const azimuth = (segment / segments) * Math.PI * 2;
      const local = new THREE.Vector3(Math.sin(polar) * Math.cos(azimuth) * radii[0], Math.cos(polar) * radii[1], Math.sin(polar) * Math.sin(azimuth) * radii[2]);
      const tangent = new THREE.Vector3(-Math.sin(azimuth), 0, Math.cos(azimuth)).applyQuaternion(rotate);
      sheet.vertex(centre.clone().add(local.applyQuaternion(rotate)), segment / segments * 2, ring / rings, tangent, bind);
    }
  }
  const row = segments + 1;
  for (let ring = 0; ring < rings; ring += 1) {
    for (let segment = 0; segment < segments; segment += 1) {
      const a = base + ring * row + segment;
      sheet.indices.push(a, a + row, a + 1, a + 1, a + row, a + row + 1);
    }
  }
}

/**
 * A chain for a hanging part (local rest points, root first) and the binding of a point `down` along it; `matter` what the
 * hair on it is (hairswing.js gives it its swing). One hung beside the face (its root forward of `besideFace`) swings no
 * further forward than `ahead` past its rest.
 */
function hairPartChain(chains, path, matter, r) {
  const index = chains.length;
  const long = hairLengthsOf(path).at(-1) > HAIR_MASS.longFrom;
  const rest = hairResamplePath(path, long ? HAIR_MASS.longNodes : HAIR_MASS.nodes);
  chains.push({ rest, ...(rest[0].x > HAIR_MASS.besideFace * r ? { ahead: HAIR_MASS.ahead * r } : {}), matter });
  return (down) => [index, index, 0, down];
}

/**
 * A ringlet: a lock wound flat round an axis hung from `root` (local), `length` long; its own chain. The lock is a band (as
 * hair set round a finger lies), its width along the axis and nearly a turn's pitch, so that the turns lie one on the next
 * and the ringlet has a body, its section bowed out; the spiral opens a little as it falls and draws in to a point at its
 * end (HAIR_MASS.ringlet). `size`: its width beside the usual (1).
 */
function addHairRinglet(sheet, chains, root, { length, r, random, outward = null, size = 1 }) {
  const config = HAIR_MASS.ringlet;
  const axis = [];
  const steps = 6;
  const drift = outward ? outward.clone().setY(0).normalize() : new THREE.Vector3();
  // Hangs straight down, drifting a little out from the head as it falls (the curls stand off one another).
  const axisAt = (t) => root.clone().add(new THREE.Vector3(0, -length * t, 0)).addScaledVector(drift, 0.15 * r * Math.sin(t * Math.PI * 0.5));
  for (let k = 0; k <= steps; k += 1) axis.push(axisAt(k / steps));
  // A ringlet is loose hair set in a curl: a thin lock, springing as a coil does.
  const bind = hairPartChain(chains, axis, { bound: 'loose', thickness: 0.12 * r, texture: 'curly' }, r);
  const pitch = config.pitch * r * size;
  const turns = length / pitch;
  const count = Math.max(8, Math.round(turns * config.perTurn));
  const phase = random() * Math.PI * 2;
  const hand = random() < 0.5 ? 1 : -1;
  const base = sheet.positions.length / 3;
  const down = new THREE.Vector3(0, -1, 0);
  for (let k = 0; k <= count; k += 1) {
    const t = k / count;
    const angle = phase + hand * t * turns * Math.PI * 2;
    // (It begins at the root as a lock not yet wound, and ends in a point.)
    const grown = Math.min(1, t * 5);
    const ending = 1 - hairSmoothstep(0.82, 1, t);
    const wide = (config.radius[0] + (config.radius[1] - config.radius[0]) * t) * r * size * grown * (0.35 + 0.65 * ending);
    const out = new THREE.Vector3(Math.cos(angle), 0, Math.sin(angle));
    const centre = axisAt(t).addScaledVector(out, wide);
    const along = new THREE.Vector3(-Math.sin(angle) * hand, 0, Math.cos(angle) * hand).multiplyScalar(wide * Math.PI * 2).addScaledVector(down, pitch).normalize();
    const half = 0.5 * pitch * config.band * (0.25 + 0.75 * grown) * ending;
    const binding = bind(t * length);
    for (const edge of [-1, 0, 1]) {
      // (Bowed: its middle stands out of the spiral by `bow` of its width, its edges tucked in.)
      const point = centre.clone().addScaledVector(down, edge * half).addScaledVector(out, (edge === 0 ? 1 : -0.5) * config.bow * 2 * half);
      sheet.vertex(point, 0.5 + edge * 0.5, t * (length / r), along, binding);
    }
  }
  for (let k = 0; k < count; k += 1) {
    const a = base + k * 3;
    sheet.indices.push(a, a + 3, a + 1, a + 1, a + 3, a + 4, a + 1, a + 4, a + 2, a + 2, a + 4, a + 5);
  }
}

/** A point on the head's surface by polar angle and azimuth, lifted `lift` (of r) off it, and the outward direction there. */
function hairScalpAt(surface, centre, polar, azimuth, lift, r) {
  const direction = new THREE.Vector3(Math.sin(polar) * Math.cos(azimuth), Math.cos(polar), Math.sin(polar) * Math.sin(azimuth));
  const skin = surface(direction);
  const out = skin.clone().sub(centre);
  const normal = out.clone().normalize();
  return { point: centre.clone().add(out.setLength(out.length() + lift * r)), normal };
}

/** Out from the head at an azimuth, leaning back the more it is towards the face (a piece beside the face hangs back off it). */
function hairOutAndBack(azimuth) {
  return new THREE.Vector3(Math.cos(azimuth) - 0.7 * Math.max(0, Math.cos(azimuth)), 0, Math.sin(azimuth)).normalize();
}

/**
 * The path a hanging piece takes from `start` (local), leaving the head along `out` and bending down under its weight to
 * `length`: down the back (`fall` 'back', leaning out behind as the back does), straight down beside the head ('side'), or
 * forward over the shoulder and down the chest ('front', `sideOf` the side it hangs). `arc`: how far it first stands out
 * (of r: a ponytail's tie stands it off the skull). `loop`: tied back up to its root (a braid looped behind the ear).
 */
function hangingPath(start, out, { length, r, fall = 'back', arc = 0.1, sideOf = 1, loop = false }) {
  const steps = Math.max(10, Math.round(length / (0.12 * r)));
  const path = [start.clone()];
  const point = start.clone();
  const direction = out.clone().normalize();
  const segment = length / steps;
  const drop = fall === 'front' ? new THREE.Vector3(0.3, -1, 0.04 * sideOf) : fall === 'side' ? new THREE.Vector3(-0.05, -1, 0.04 * sideOf) : new THREE.Vector3(-0.07, -1, 0);
  drop.normalize();
  // Bends from its first heading to its fall over the first (arc + 0.4 r) of its length.
  const bendOver = (arc + 0.4) * r;
  for (let k = 1; k <= steps; k += 1) {
    const along = k * segment;
    const bend = Math.min(1, along / bendOver);
    const heading = direction.clone().lerp(drop, bend).normalize();
    if (loop && along > length * 0.55) heading.lerp(new THREE.Vector3(0, 1, 0), Math.min(1, (along - length * 0.55) / (length * 0.25))).normalize();
    point.addScaledVector(heading, segment);
    path.push(point.clone());
  }
  return path;
}

/**
 * A plait or tail from `tie` (a scalp point and its normal): the tie's band, the tube (a plait's crossings, or a tail's
 * gathered brush), its own chain, a band near a plait's end and the brush beyond it, beads, a bow at the tie.
 */
function addPlait(parts, worn, chains, tie, part, { r, random, sideOf = 1 }) {
  const braided = part.braid !== false;
  // As thick as the hair that goes into it (HAIR_MASS.bundle), or as the part says.
  const radius = part.radius ? part.radius * r : hairBundleRadius(part.share ?? 0.5, braided ? 'plait' : 'tail');
  const knotAt = tie.point.clone().addScaledVector(tie.normal, 0.04 * r);
  addHairKnot(parts, knotAt, [0.06 * r, radius * 1.2, radius * 1.2], { segments: 10, rings: 5, facing: tie.normal });
  const start = tie.point.clone().addScaledVector(tie.normal, 0.08 * r);
  // It leaves the tie along the scalp's normal but already falling (a braid behind the ear hangs close to the neck, not out
  // from it): a back fall keeps half its outward lean, a side or front fall a quarter, both turned down.
  const out = tie.normal.clone().multiplyScalar(part.fall === 'front' || part.fall === 'side' ? 0.25 : 0.5).add(new THREE.Vector3(0, -0.6, 0)).normalize();
  if (part.arc) out.lerp(tie.normal, Math.min(1, part.arc * 2.5)).normalize();
  const length = part.length * r;
  const path = hangingPath(start, out, { length, r, fall: part.fall ?? 'back', arc: part.arc ?? 0.1, sideOf, loop: part.loop });
  const lengths = hairLengthsOf(path);
  const bind = hairPartChain(chains, path, { bound: braided ? 'plait' : 'gathered', thickness: 2 * radius, texture: 'straight' }, r);
  const lobes = null;
  // A plait keeps most of its width to a band near its end (`end` of the way), a short brush beyond; a tail gathers at the
  // tie, is full a third of the way down and tapers to a brush (0.15 of its width).
  const end = 0.9;
  const shapeOf = braided ? (t) => radius * (t < end ? 1 - 0.3 * t : (1 - 0.3 * end) * (1.15 - 0.9 * (t - end) / (1 - end))) : (t) => radius * (0.8 + 0.5 * Math.sin(Math.min(1, t * 3) * Math.PI * 0.5) - 1.15 * t ** 1.5);
  // A plait is drawn as its three strands; a tail as one gathered tube.
  const dense = braided ? hairResamplePath(path, Math.max(path.length, Math.round(length / (HAIR_MASS.braid.pitch * radius)))) : path;
  const denseDown = hairLengthsOf(dense);
  if (braided) addBraid(parts, path, { radius: shapeOf, flat: 0.9, bind: (t, k, down) => bind(down), v: part.length });
  else addHairTube(parts, dense, { radius: shapeOf, sides: 8, flat: 0.75, bind: (t, k) => bind(denseDown[k]), v: part.length, lobes });
  const at = (t) => {
    const k = Math.min(dense.length - 1, Math.round(t * (dense.length - 1)));
    return { point: dense[k], down: denseDown[k], heading: dense[Math.min(dense.length - 1, k + 1)].clone().sub(dense[Math.max(0, k - 1)]).normalize() };
  };
  // The tie's band at the plait's end, in the style's colour for it (leather, cord) or the hair's.
  if (braided) {
    const band = at(end);
    if (part.tie) worn.paint.set(part.tie);
    addHairKnot(part.tie ? worn : parts, band.point, [radius * 0.45, radius * 0.95, radius * 0.95], { segments: 8, rings: 4, facing: band.heading, bind: bind(band.down) });
  }
  if (part.beads) {
    // Beads strung along its last third, a few centimetres apart.
    for (let k = 0; k < 3; k += 1) {
      const bead = at(0.55 + 0.12 * k);
      worn.paint.set(part.beads[k % part.beads.length]);
      addHairKnot(worn, bead.point, [radius * 1.25, radius * 1.4, radius * 1.25], { segments: 8, rings: 5, facing: bead.heading, bind: bind(bead.down) });
    }
  }
  if (part.bow) {
    // A black silk bow tied over the queue's root (the wig's bag-and-bow): two flat loops either side and a knot between.
    worn.paint.set(part.bow);
    const bow = at(0.08);
    const across = new THREE.Vector3(0, 0, 1);
    addHairKnot(worn, bow.point.clone().addScaledVector(tie.normal, 0.03 * r), [0.05 * r, 0.06 * r, 0.06 * r], { segments: 8, rings: 5, facing: tie.normal });
    // (Each loop a flat wing widening from the knot to its rounded end, a bow's outline: two flat ovals read as discs.)
    for (const side of [-1, 1]) {
      const wing = [];
      for (let k = 0; k <= 6; k += 1) wing.push(bow.point.clone().addScaledVector(across, side * 0.4 * r * (k / 6)).addScaledVector(tie.normal, 0.05 * r).add(new THREE.Vector3(0, 0.07 * r * (k / 6), 0)));
      addHairTube(worn, wing, { radius: (t) => r * (0.035 + 0.15 * Math.sqrt(t)) * (1 - 0.75 * hairSmoothstep(0.8, 1, t)), sides: 8, flat: 0.22, up: tie.normal });
    }
    addRibbon(worn, chains, bow.point.clone().addScaledVector(tie.normal, 0.03 * r), tie.normal, { length: 0.9 * r, width: 0.11 * r, r, spread: 0.25 });
  }
}

/** A ribbon's end hanging from `root`: a thin flat strip on its own chain (silk: light, it catches the wind). */
function addRibbon(worn, chains, root, out, { length, width, r, spread = 0 }) {
  const heading = out.clone().setY(0).normalize().multiplyScalar(0.4).add(new THREE.Vector3(0, -1, 0)).normalize();
  heading.z += spread;
  heading.normalize();
  const path = [];
  for (let k = 0; k <= 8; k += 1) path.push(root.clone().addScaledVector(heading, (length * k) / 8));
  const lengths = hairLengthsOf(path);
  const bind = hairPartChain(chains, path, { bound: 'ribbon', thickness: width, texture: 'straight' }, r);
  addHairTube(worn, path, { radius: () => width / 2, sides: 4, flat: 0.08, up: out, bind: (t, k) => bind(lengths[k]), v: 1 });
}

/** The style's parts into `parts` (hair) and `worn` (ornaments), their chains into `chains`. */
function buildHairParts(shape, parts, worn, chains, { surface, centre, r, random }) {
  const at = (polar, azimuth, lift = 0) => hairScalpAt(surface, centre, polar, azimuth, lift, r);
  for (const part of shape.parts ?? []) {
    // A mirrored part is drawn on both sides (its azimuth's sign flipped for the other).
    const sides = part.mirror ? [1, -1] : [1];
    for (const sideOf of sides) {
      const mirror = (azimuth) => azimuth * sideOf;
      if (part.kind === 'spikes') {
        // Stiff tufts over the top and front (polar under 1.15 rad, not over the ears or nape), standing out and leaning
        // up and back; four-sided cones (4 triangles each), 0.08 r at the root.
        for (let k = 0; k < part.count; k += 1) {
          const polar = 0.08 + 1.05 * Math.sqrt(random());
          const azimuth = (random() - 0.5) * 2 * Math.PI * (polar < 0.5 ? 1 : 0.75);
          const { point, normal } = at(polar, azimuth, (shape.cap?.crown ?? 0) * 0.4);
          const direction = normal.clone().add(new THREE.Vector3(-0.25, 0.45, 0)).normalize();
          const length = part.length * r * (0.7 + 0.5 * random());
          const tip = point.clone().addScaledVector(direction, length);
          const across = new THREE.Vector3().crossVectors(direction, new THREE.Vector3(0, 0, 1)).normalize();
          const other = new THREE.Vector3().crossVectors(direction, across).normalize();
          const base = parts.positions.length / 3;
          for (let side = 0; side < 4; side += 1) {
            const angle = (side / 4) * Math.PI * 2 + random();
            parts.vertex(point.clone().addScaledVector(across, Math.cos(angle) * 0.085 * r).addScaledVector(other, Math.sin(angle) * 0.085 * r), side / 4, 0, direction);
          }
          const tipIndex = parts.vertex(tip, 0.5, 1, direction);
          for (let side = 0; side < 4; side += 1) parts.indices.push(base + side, base + ((side + 1) % 4), tipIndex);
        }
      } else if (part.kind === 'rows' || part.kind === 'cornrows') {
        // Braids from the hairline over the crown towards the nape, side by side across the head, each in its own plane
        // (sideways `across`, of the head's half-width: above the ears at 0.7), a tube flattened against the scalp, its
        // crossings bulging and pinching along it; from `from` rad forward of the crown (less at the sides, the hairline being
        // further back there) to `to` behind; `converge`: drawn together towards their ends (into one plait); `hang`: each
        // continuing as a plait hanging down the back.
        const rows = part.rows;
        const spread = part.across ?? 0.7;
        const radius = part.radius ? part.radius * r : hairBundleRadius(part.share ?? 0.1, 'row');
        for (let row = 0; row < rows; row += 1) {
          const across0 = rows === 1 ? 0 : ((row + 0.5) / rows - 0.5) * 2 * spread;
          const path = [];
          const front = (part.from ?? 0.95) - 0.35 * across0 * across0;
          const back = part.to ?? 2.05;
          for (let k = 0; k <= 20; k += 1) {
            const t = k / 20;
            const across = across0 * (1 - (part.converge ?? 0) * t);
            const flat = Math.sqrt(1 - across * across);
            const sweep = front - (front + back) * t;
            const direction = new THREE.Vector3(Math.sin(sweep) * flat, Math.cos(sweep) * flat, across);
            // On the scalp, or over the cap where there is one (a braid laid on the hair, not under it).
            const out = surface(direction).sub(centre);
            path.push(centre.clone().add(out.setLength(out.length() * 1.015 + (shape.cap?.edge ?? 0) * 1.1 * r + radius * 0.3)));
          }
          const length = hairLengthsOf(path).at(-1);
          // A braid laid on the scalp: woven (its three strands showing, `braided`) or a cornrow's tight underhand plait,
          // swelling and pinching as its strands cross.
          if (part.braided) addBraid(parts, path, { radius: () => radius, flat: 0.55, up: path[10].clone().sub(centre).normalize(), v: length / r });
          else addHairTube(parts, path, {
            radius: (t) => radius * (0.75 + 0.25 * Math.abs(Math.sin((t * length) / (HAIR_MASS.braid.pitch * 2 * radius) * Math.PI))),
            sides: 6,
            flat: 0.55,
            up: path[10].clone().sub(centre).normalize(),
            v: length / r,
          });
          if (part.hang) {
            const end = path.at(-1);
            const normal = end.clone().sub(centre).normalize();
            addPlait(parts, worn, chains, { point: end.clone().addScaledVector(normal, -0.06 * r), normal }, { kind: 'plait', length: part.hang * (0.85 + 0.3 * random()), radius: (radius * 0.95) / r, braid: true, arc: 0.02, beads: row % 2 ? part.beads : null }, { r, random });
          }
        }
      } else if (part.kind === 'chonmage') {
        // The chonmage: tied at the back of the crown where the grown hair ends, the queue laid forward over the shaved pate, over
        // the top to just short of the front, thick and oiled, its end cut square.
        // (Its own run where the part says: `from` and `to`, rad over the top from behind the crown (negative) to before it;
        // `lift` off the scalp and `radius` (of r); `tie`: a cord round its middle in that colour (a shimada's folded mage).)
        const [from, to] = [part.from ?? -0.58, part.to ?? 0.34];
        const lift = part.lift ?? 0.12;
        const thick = part.radius ?? 0.14;
        const tie = at(Math.abs(from) + 0.02, Math.PI, 0.03);
        addHairKnot(parts, tie.point.clone().addScaledVector(tie.normal, 0.05 * r), [0.06 * r, 0.11 * r, 0.11 * r], { segments: 10, rings: 5, facing: tie.normal });
        const path = [];
        for (let k = 0; k <= 10; k += 1) {
          const s = from + ((to - from) * k) / 10;
          path.push(at(Math.abs(s), s < 0 ? Math.PI : 0, lift + 0.04 * Math.sin((k / 10) * Math.PI)).point);
        }
        if (part.tie) {
          worn.paint.set(part.tie);
          addHairKnot(worn, path[5], [0.05 * r, (thick + 0.035) * r * 0.78, (thick + 0.035) * r], { segments: 10, rings: 5, facing: path[6].clone().sub(path[4]) });
        }
        addHairTube(parts, path, {
          radius: (t) => r * (thick + 0.03 * Math.sin(t * Math.PI) - 0.02 * t),
          sides: 10,
          flat: 0.72,
          up: new THREE.Vector3(0, 1, 0),
          v: 1,
        });
      } else if (part.kind === 'knot') {
        // A knot of hair (a bun, a topknot, an updo's puff, a wing): an ellipsoid sat on the scalp at `at` (polar, azimuth),
        // `size` its radii (of r: out from the head, up, across), its centre lifted `lift` more off the scalp; `band`: the
        // twisted hair round its base; `coil`: a plait wound round on itself (a braided bun) in place of a smooth knot.
        const { point, normal } = at(part.at[0], mirror(part.at[1]), 0);
        const [sx, sy, sz] = part.size.map((value) => value * r);
        const centreOf = point.clone().addScaledVector(normal, sx * 0.75 + (part.lift ?? 0) * r);
        if (part.coil) {
          addHairCoil(parts, centreOf.clone().addScaledVector(normal, -sx * 0.35), normal, { radius: Math.max(sy, sz), height: sx, r });
        } else {
          addHairKnot(parts, centreOf, [sx, sy, sz], { facing: normal });
        }
        if (part.band) addHairKnot(parts, point.clone().addScaledVector(normal, 0.02 * r + (part.lift ?? 0) * r * 0.5), [0.05 * r + (part.lift ?? 0) * r * 0.5, sy * 0.85, sz * 0.85], { segments: 10, rings: 4, facing: normal });
      } else if (part.kind === 'bun' || part.kind === 'topknot') {
        // (The first knots' kinds, kept for shapes that name them.)
        const top = part.kind === 'topknot';
        const { point, normal } = at(top ? 0.12 : 0.75, Math.PI, 0);
        const size = top ? 0.19 : 0.31;
        addHairKnot(parts, point.clone().addScaledVector(normal, size * r * 0.75), [size * r, size * r * 1.1, size * r], { facing: normal });
      } else if (part.kind === 'plait' || part.kind === 'tail') {
        // A plait (or a tail: `braid` false) from a tie at `at`, hanging behind, beside or before the shoulder.
        const tie = at(part.at?.[0] ?? 1.2, mirror(part.at?.[1] ?? Math.PI), 0.02);
        addPlait(parts, worn, chains, tie, { ...part, braid: part.kind === 'tail' ? false : part.braid }, { r, random, sideOf });
      } else if (part.kind === 'ribbon') {
        // A ribbon's ends hanging from a tie (a topknot's band): `count` of them, side by side.
        // Laid over the hair down the back of the head (each end a little to its side) to where the head turns under, then hanging.
        worn.paint.set(part.colour);
        const lift = (shape.cap?.crown ?? 0.03) + 0.03;
        for (let k = 0; k < part.count; k += 1) {
          const offset = (k - (part.count - 1) / 2) * 0.12;
          const path = [];
          for (let polar = part.at[0]; polar <= 1.75; polar += 0.18) path.push(at(polar, mirror(part.at[1]) + offset, lift).point);
          const length = part.length * r * (1 - 0.12 * k);
          const laid = hairLengthsOf(path).at(-1);
          const last = path.at(-1);
          for (let s = 1; s <= 5 && laid < length; s += 1) path.push(last.clone().add(new THREE.Vector3(-0.05 * r * s / 5, (-(length - laid) * s) / 5, 0)));
          const lengths = hairLengthsOf(path);
          const bind = hairPartChain(chains, path, { bound: 'ribbon', thickness: part.width * r, texture: 'straight' }, r);
          addHairTube(worn, path, { radius: () => (part.width * r) / 2, sides: 4, flat: 0.08, up: path[0].clone().sub(centre).normalize(), bind: (t, i) => bind(lengths[i]), v: 1 });
        }
      } else if (part.kind === 'roll') {
        // A rolled curl lying round the head (a wig's side curls, a pompadour's roll): a tube along the scalp at `polar`, from
        // azimuth `from` to `to`, `radius` thick (of r), lifted off the cap; `stack` of them, `step` rad apart down the head.
        const radius = part.radius * r;
        for (let k = 0; k < (part.stack ?? 1); k += 1) {
          const polar = part.polar + k * (part.step ?? 0);
          const path = [];
          for (let s = 0; s <= 16; s += 1) {
            const azimuth = mirror(part.from + ((part.to - part.from) * s) / 16);
            path.push(at(polar, azimuth, (shape.cap?.edge ?? 0.03) + part.radius * 0.8 + (part.lift ?? 0)).point);
          }
          // (A curl rolled on a tong ends flat and full, `blunt`; a pad's roll tapers into the hair either end.)
          const ends = part.blunt ? (t) => Math.min(1, Math.sqrt(Math.max(0.02, Math.sin(Math.PI * t))) * 2.2) : (t) => Math.sqrt(Math.max(0.05, Math.sin(Math.PI * Math.min(1, Math.max(0, t * 1.06 - 0.03)))));
          addHairTube(parts, path, { radius: (t) => radius * ends(t), sides: 12, v: 3, wound: part.blunt ? 2 : 0 });
          // (A rolled curl's ends are closed: the hair wound in to its middle.)
          if (part.blunt) for (const [end, next] of [[path[0], path[1]], [path.at(-1), path.at(-2)]]) addHairKnot(parts, end, [radius * 0.3, radius * 0.5, radius * 0.5], { segments: 10, rings: 5, facing: end.clone().sub(next) });
        }
      } else if (part.kind === 'pins') {
        // Pins thrust through a knot (kanzashi): `count` sticks fanned out from `at`, `length` long, tipped; `dangles`: strands
        // of beads hanging from the outermost.
        const { point, normal } = at(part.at[0], mirror(part.at[1]), 0.25);
        for (let k = 0; k < part.count; k += 1) {
          const fan = ((k + 0.5) / part.count - 0.5) * 2.2;
          const heading = new THREE.Vector3(Math.sin(fan) * 0.3, 0.35 + 0.25 * Math.cos(fan), Math.cos(fan) * (k % 2 ? 1 : -1)).add(normal.clone().multiplyScalar(0.3)).normalize();
          const from = point.clone().addScaledVector(heading, -0.15 * r);
          const to = point.clone().addScaledVector(heading, part.length * r);
          worn.paint.set(part.colour);
          // (`thick`: the stick's radius, of r: a hairpin's 1 mm, a kanzashi's lacquered stick 3 mm and its head to match.)
          const thick = (part.thick ?? 0.012) * r;
          addHairTube(worn, [from, to], { radius: () => thick, sides: 4 });
          worn.paint.set(part.tip);
          addHairKnot(worn, to, [thick * 3, thick * 3, thick * 3], { segments: 6, rings: 4 });
          if (part.dangles && (k === 0 || k === part.count - 1)) {
            worn.paint.set(part.dangles.colour);
            for (let d = 0; d < 3; d += 1) {
              const top = to.clone().add(new THREE.Vector3(0, 0, (d - 1) * 0.04 * r));
              const bottom = top.clone().add(new THREE.Vector3(0, -part.dangles.length * r, 0));
              addHairTube(worn, [top, bottom], { radius: () => 0.008 * r, sides: 3 });
              addHairKnot(worn, bottom, [0.03 * r, 0.04 * r, 0.03 * r], { segments: 6, rings: 4 });
            }
          }
        }
      } else if (part.kind === 'comb') {
        // A comb set in the hair (a kushi before the knot): a thin half-round plate standing out of the hair at `at`, `width`
        // across and `height` high (of r), facing the way the head faces, in its own colour.
        const { point, normal } = at(part.at[0], mirror(part.at[1]), (shape.cap?.crown ?? 0.03) * 0.5);
        worn.paint.set(part.colour);
        addHairKnot(worn, point, [0.02 * r, part.height * r, (part.width * r) / 2], { segments: 12, rings: 6, facing: new THREE.Vector3(1, 0, 0).addScaledVector(normal, -normal.x).normalize() });
      } else if (part.kind === 'ropes') {
        // Locs (or fine braids, `plaited`): each rooted over the crown, lying along the scalp down to the hairline behind or
        // beside the head, then hanging free (to the shoulders behind, the jaw beside the face). The front ones start behind the
        // cheek (HAIR_MASS.sideFrom from the face) and hang back and out from it, so a swing never sweeps them across the face.
        for (let k = 0; k < part.count; k += 1) {
          const azimuth = (k % 2 ? 1 : -1) * (HAIR_MASS.sideFrom + (Math.PI - HAIR_MASS.sideFrom) * (Math.floor(k / 2) / (part.count / 2 - 1)) + (random() - 0.5) * 0.12);
          const rootPolar = 0.2 + 0.6 * random();
          const leave = hairLeavePolar(azimuth) - 0.05;
          const path = [];
          for (let s = 0; s <= 4; s += 1) path.push(at(rootPolar + ((leave - rootPolar) * s) / 4, azimuth, 0.06).point);
          const hairline = path.at(-1).clone();
          const behind = Math.abs(azimuth) / Math.PI;
          const length = part.length * r * (0.7 + 0.3 * behind) * (0.9 + 0.2 * random());
          const out = hairOutAndBack(azimuth);
          const hang = [];
          for (let s = 1; s <= 6; s += 1) hang.push(hairline.clone().add(new THREE.Vector3(0, (-length * s) / 6, 0)).addScaledVector(out, 0.08 * r * Math.sin((s / 6) * Math.PI * 0.5)));
          const thick = (part.radius ? part.radius * r : hairBundleRadius(1 / part.count, part.plaited ? 'plait' : 'loc')) * (0.85 + 0.3 * random());
          const bind = hairPartChain(chains, [hairline, ...hang], { bound: part.plaited ? 'plait' : 'loc', thickness: 2 * thick, texture: 'straight' }, r);
          const whole = [...path, ...hang];
          const scalp = hairLengthsOf(path).at(-1);
          const lengths = hairLengthsOf(whole);
          const dense = part.plaited ? hairResamplePath(whole, Math.round(lengths.at(-1) / (HAIR_MASS.braid.pitch * thick))) : whole;
          const denseLengths = hairLengthsOf(dense);
          addHairTube(parts, dense, {
            radius: (t) => thick * (1 - 0.3 * t),
            sides: 5,
            bind: (t, i) => (denseLengths[i] > scalp ? bind(denseLengths[i] - scalp) : HAIR_STILL),
            v: denseLengths.at(-1) / r,
            lobes: part.plaited ? braidLobes(denseLengths.at(-1), thick) : null,
          });
          if (part.beads && k % 3 === 0) {
            const i = Math.min(dense.length - 1, Math.round(dense.length * 0.62));
            worn.paint.set(part.beads[(k / 3) % part.beads.length]);
            addHairKnot(worn, dense[i], [thick * 1.5, thick * 1.7, thick * 1.5], { segments: 6, rings: 4, bind: denseLengths[i] > scalp ? bind(denseLengths[i] - scalp) : HAIR_STILL });
          }
        }
      } else if (part.kind === 'ringlets') {
        // Long ringlets hung round the sides and back from just under the cap's edge (not across the face).
        for (let k = 0; k < part.count; k += 1) {
          // Alternately either side, from behind the cheek round to the middle of the back.
          // (From `from` rad off the face, framing it, to the middle of the back; rooted `root` rad above the hairline, the curls
          // falling from high on the head.)
          const from = part.from ?? HAIR_MASS.sideFrom;
          const wrapped = (k % 2 ? 1 : -1) * (from + (Math.PI - from) * (Math.floor(k / 2) / Math.max(1, Math.ceil(part.count / 2) - 1)));
          const { point } = at(hairLeavePolar(wrapped) - (part.root ?? 0.12), wrapped, (shape.cap?.edge ?? 0) + (shape.cap?.crown ?? 0) * 0.5 + 0.04);
          const behind = Math.abs(wrapped) / Math.PI;
          addHairRinglet(parts, chains, point, { length: part.length * r * (0.55 + 0.45 * behind) * (0.9 + 0.2 * random()), r, random, outward: hairOutAndBack(wrapped) });
        }
      } else if (part.kind === 'pigtails') {
        // Two bunches tied high at the sides behind the ears, a knot at each tie and ringlets hanging from it.
        for (const side of [-1, 1]) {
          const tie = at(0.95, side * 2.1, 0.02);
          const knotAt = tie.point.clone().addScaledVector(tie.normal, 0.1 * r);
          addHairKnot(parts, knotAt, [0.14 * r, 0.12 * r, 0.12 * r], { segments: 10, rings: 6, facing: tie.normal });
          for (let k = 0; k < part.each; k += 1) {
            const spread = new THREE.Vector3((random() - 0.5) * 0.18 * r, -0.06 * r, (random() - 0.5) * 0.18 * r);
            addHairRinglet(parts, chains, knotAt.clone().add(spread).addScaledVector(tie.normal, 0.06 * r), { length: part.length * r * (0.8 + 0.3 * random()), r, random, outward: tie.normal });
          }
        }
      } else if (part.kind === 'updo') {
        // Curls piled on the crown and the back of it: small knots in a heap, the biggest at the middle.
        for (let k = 0; k < part.curls; k += 1) {
          const angle = (k / part.curls) * Math.PI * 2;
          const ring = k === 0 ? 0 : 0.32;
          const { point, normal } = at(0.45 + ring * Math.cos(angle), Math.PI + ring * 1.6 * Math.sin(angle), 0.02);
          const size = (k === 0 ? 0.2 : 0.14 + 0.04 * random()) * r;
          addHairKnot(parts, point.addScaledVector(normal, size * 0.8), [size, size * 0.85, size], { segments: 9, rings: 6, facing: normal });
        }
      } else if (part.kind === 'temples') {
        // A loose ringlet before each ear.
        for (const side of [-1, 1]) {
          const { point } = at(1.55, side * HAIR_MASS.sideFrom, 0.05);
          addHairRinglet(parts, chains, point, { length: part.length * r, r, random, outward: hairOutAndBack(side * HAIR_MASS.sideFrom) });
        }
      }
    }
  }
}

/**
 * A plait wound round on itself (a braided bun): a spiral lying on the plane facing `normal`, from its middle out to `radius`
 * (m), building up `height` off the head towards the middle (a coil is domed).
 */
function addHairCoil(sheet, centre, normal, { radius, height, r }) {
  const u = new THREE.Vector3().crossVectors(normal, Math.abs(normal.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0)).normalize();
  const w = new THREE.Vector3().crossVectors(normal, u).normalize();
  const turns = 2.4;
  const thick = Math.max(0.05 * r, radius / (turns * 2.3));
  const path = [];
  for (let k = 0; k <= 72; k += 1) {
    const t = k / 72;
    const angle = t * turns * Math.PI * 2;
    const reach = thick * 0.8 + (radius - thick) * t;
    path.push(centre.clone().addScaledVector(u, Math.cos(angle) * reach).addScaledVector(w, Math.sin(angle) * reach).addScaledVector(normal, height * (1 - t * t) * 0.8));
  }
  const length = hairLengthsOf(path).at(-1);
  addHairTube(sheet, path, { radius: () => thick, sides: 7, v: length / r, lobes: braidLobes(length, thick) });
}

/**
 * How much hair the head's scalp is painted with in a direction from `centre` (0..1): `painted(u, v)` read at the head's
 * own vertices (`head.positions`, `head.uvs`: its mesh, the radius applied) and kept by direction, a cell each 4 degrees
 * (the mean of the vertices in it; an empty cell takes its nearest filled neighbour's, and counts as painted where there
 * is none within two cells).
 */
function hairPaintOver(head, centre, painted) {
  const [around, down] = [90, 45];
  const sum = new Float32Array(around * down);
  const count = new Uint16Array(around * down);
  const cell = (x, y, z) => {
    const length = Math.hypot(x, y, z) || 1;
    const a = Math.min(around - 1, Math.floor(((Math.atan2(z, x) + Math.PI) / (Math.PI * 2)) * around));
    const b = Math.min(down - 1, Math.floor((Math.acos(Math.max(-1, Math.min(1, y / length))) / Math.PI) * down));
    return [a, b];
  };
  for (let i = 0; i < head.positions.length / 3; i += 1) {
    const [a, b] = cell(head.positions[i * 3] - centre.x, head.positions[i * 3 + 1] - centre.y, head.positions[i * 3 + 2] - centre.z);
    sum[b * around + a] += painted(head.uvs[i * 2], head.uvs[i * 2 + 1]);
    count[b * around + a] += 1;
  }
  return (direction) => {
    const [a, b] = cell(direction.x, direction.y, direction.z);
    for (let reach = 0; reach <= 2; reach += 1) {
      let total = 0;
      let found = 0;
      for (let db = -reach; db <= reach; db += 1) {
        for (let da = -reach; da <= reach; da += 1) {
          if (Math.max(Math.abs(da), Math.abs(db)) !== reach) continue;
          const at = Math.max(0, Math.min(down - 1, b + db)) * around + ((a + da + around) % around);
          total += sum[at];
          found += count[at];
        }
      }
      if (found) return total / found;
    }
    return 1;
  };
}

/**
 * Build a style's hair into `group` (meshes tagged userData.photoHair). `head` gives the surface (photohead.js `point`); `r` the
 * head's radius. Returns the triangles drawn, the meshes, and the chains their hanging parts swing on (hairswing.js). The
 * hair's colour is the fighter's, or the style's own (a powdered wig's white). `painted(u, v)`: how much hair the head's
 * scalp is painted with at a place of its atlas (photohair.js scalpCover with the head's own scalp), where it is painted.
 */
const hairMassUnknown = new Set();
export function buildHairMass({ group, head, r, style, colour, random, painted = null }) {
  const surface = (direction) => new THREE.Vector3(...head.point(direction.x, direction.y, direction.z)).multiplyScalar(r);
  const shape = hairShapeOf(style);
  const result = { triangles: 0, meshes: [], chains: [] };
  if (!shape) {
    // (A key with no shape draws the painted scalp alone, which reads as a crop: said once, so a wrong key is found.)
    if (style && !hairMassUnknown.has(style)) console.warn(`hairmass: no hair shape for style "${style}"`);
    hairMassUnknown.add(style);
    return result;
  }
  const tone = shape.colour ? new THREE.Color(shape.colour) : colour;
  const centre = new THREE.Vector3(0, 0.05 * r, 0);
  const add = (sheet, material) => {
    if (!sheet.indices.length) return;
    const mesh = new THREE.Mesh(sheet.geometry(), material);
    // (Its own, not shared with another head's: drawn in under a helmet in place (headtuck.js), so the rim under the helmet
    // and the swing go on sharing its vertices.)
    mesh.geometry.userData.headTuckOwn = true;
    mesh.userData.photoHair = true;
    mesh.castShadow = true;
    group.add(mesh);
    result.meshes.push(mesh);
    result.triangles += sheet.indices.length / 3;
  };
  const paintedAt = painted && head.positions && head.uvs ? hairPaintOver(head, centre, painted) : null;
  const profile = hairProfile({ style, surface, r, random, painted: paintedAt });
  if (profile) {
    // The mass, and the locks over it (hairlocks.js): the mass drawn darker under them, as the hair between the locks is.
    const mass = hairCapAndHang(profile, result.chains, r);
    const locks = hairSheet({ coloured: true, lit: true });
    const laid = buildHairLocks(locks, { profile, shape, r, random, bindAt: mass.bindAt, textures: HAIR_MASS.textures, scalpRows: HAIR_MASS.scalpRows });
    const gloss = (HAIR_MASS.textures[shape.texture] ?? HAIR_MASS.textures.straight).gloss;
    // (Pale hair is less dark between its locks, HAIR_LOCKS.underPale: by the square of how light it is.)
    // (Coiled hair is a felt: no depth between its tufts, HAIR_LOCKS.underFelt.)
    const light = (0.3 * tone.r + 0.59 * tone.g + 0.11 * tone.b) ** 2;
    const shade = shape.texture === 'coily' ? HAIR_LOCKS.underFelt : HAIR_LOCKS.under;
    const under = shade + (HAIR_LOCKS.underPale - shade) * light;
    add(mass, sheenMaterial(laid ? tone.clone().multiplyScalar(under) : tone, massSheet(Boolean(shape.hang?.blunt), shape.texture), { alphaTest: 0.5, inner: HAIR_MASS.inner, gloss }));
    // (A coiled felt's tufts lie every way, half of them seen from behind: their inner side is lit as their outer, HAIR_MASS.innerFelt.)
    add(locks, sheenMaterial(tone, lockTexture(shape.texture), { alphaTest: HAIR_LOCKS.alphaTest, vertexColors: true, inner: shape.texture === 'coily' ? HAIR_MASS.innerFelt : HAIR_MASS.inner, gloss }));
    // (The locks thin out and go with distance, hairlocks.js lockDetail.)
    if (laid) {
      lockDetail(result.meshes.at(-1), laid);
      // (Told from the mass by the tools that measure hair in the body, tools/clipcheck/hairclip.js.)
      result.meshes.at(-1).userData.hairLocks = true;
    }
  }
  const parts = hairSheet();
  const worn = hairSheet({ coloured: true });
  buildHairParts(shape, parts, worn, result.chains, { surface, centre, r, random });
  add(parts, sheenMaterial(tone, hairStrandSheet()));
  add(worn, ornamentMaterial());
  return result;
}

/**
 * What of a hair mesh shows under a helmet: its triangles wholly below the rim and behind the ears (long hair, a tail, ropes
 * out of the back), or below the chin anywhere (a braid before the shoulder), sharing the mesh's vertices (so it swings with
 * them); null when none. Built once, when first wanted.
 */
export function buildHairRim(mesh, r, foot = null) {
  if (mesh.userData.rim !== undefined && mesh.userData.rimFoot === foot) return mesh.userData.rim;
  if (mesh.userData.rim) mesh.userData.rim.parent?.remove(mesh.userData.rim);
  const geometry = mesh.geometry;
  const position = geometry.attributes.position;
  const index = geometry.index.array;
  const kept = [];
  const { below, behind, chin } = HAIR_MASS.rim;
  // (Below the helmet's own foot behind, `foot` (the head's local height), where it reaches lower than the rim: a flaring
  // neck guard, the kabuto's shikoro, hides what hangs inside it.)
  const top = Math.min(below * r, foot ?? Infinity);
  const shows = (vertex) => (position.getY(vertex) < top && position.getX(vertex) < behind * r) || position.getY(vertex) < Math.min(chin * r, top);
  for (let i = 0; i < index.length; i += 3) if (shows(index[i]) && shows(index[i + 1]) && shows(index[i + 2])) kept.push(index[i], index[i + 1], index[i + 2]);
  let rim = null;
  if (kept.length) {
    const shared = new THREE.BufferGeometry();
    for (const name of Object.keys(geometry.attributes)) shared.setAttribute(name, geometry.attributes[name]);
    shared.setIndex(kept);
    // (Drawn in under the helmet in place, headtuck.js: a copy would no longer share the swinging vertices, and the rim would
    // hang still where it was cut, through the collar and the back.)
    shared.userData.headTuckOwn = true;
    rim = new THREE.Mesh(shared, mesh.material);
    rim.userData.photoHairRim = true;
    rim.userData.hairLocks = mesh.userData.hairLocks;
    rim.castShadow = true;
  }
  mesh.userData.rim = rim;
  mesh.userData.rimFoot = foot;
  return rim;
}

/**
 * The head for the swinging hair to stay out of (local space), from photohead.js's surface: an ellipsoid, its reach along
 * each axis shrunk to 0.95 behind and up and down (inside the skin everywhere, so hair resting on the head is never pushed
 * off where it was cut), but 1.05 to the sides (the ears stand out of it: hair swinging in does not uncover them), 1.12 in front (the surface is without the face: the nose and cheeks stand out of it);
 * and the face, a box from the cheeks forward (x beyond 0.5 r, 0.85 r either side: out to the ears, from the chin to the brow) that hair cut
 * behind it is kept out of. `radii`: front, back, up-down, side.
 */
export function headEllipsoid(head, r) {
  const reach = (x, y, z) => new THREE.Vector3(...head.point(x, y, z)).multiplyScalar(r);
  const [front, back, up, side] = [reach(1, 0, 0).x, reach(-1, 0, 0).x, reach(0, 1, 0).y, reach(0, 0, 1).z];
  // Down to the chin at most (the surface below runs on into the neck, which has its own capsule).
  const down = Math.max(reach(0, -1, 0).y, -1.05 * r);
  const centre = new THREE.Vector3((front + back) / 2, (up + down) / 2, 0);
  return {
    centre,
    // (The head's own mesh, where it has one: hairswing.js reads the surface from it, and the ellipsoid only without it.)
    positions: head.positions ?? null,
    radii: [(front - centre.x) * 1.12, (centre.x - back) * 0.95, ((up - down) / 2) * 0.95, side * 1.05],
    face: { x: 0.5 * r, side: 0.85 * r, top: 0.7 * r, bottom: -1.15 * r },
  };
}
