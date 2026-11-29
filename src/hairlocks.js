// The locks over a head of hair (hairmass.js): what makes its cap and hang
// read as hair and not as a shell. One mechanism for every style, from what
// the style table already says of the hair (its texture, its length, how
// full it is, how it is combed):
//
//   the mass (hairmass.js's cap and hang) stays as the hair underneath, drawn
//   darker: the depth between the locks;
//
//   over it lie locks: a few hundred narrow curved cards, each a lock of
//   strands with its own tips (an alpha-tested strand texture, a lock a tile),
//   rooted on the mass and running the way the hair is combed (down from the
//   crown where a fringe is cut; away from a parting; back from the brow;
//   in to a tie), as long as the hair's length class, lifted off the mass
//   towards its tip by how full the style is, and shaped by the texture:
//   straight locks lie flat, wavy ones bend side to side, curls turn about
//   their own length, and coiled hair, which is not combed any way, lies in
//   short tufts every way at once, their ends standing well off the mass;
//
//   a lock that reaches a free edge (the hairline of a crop, a fringe's cut,
//   a hang's hem) runs on a little past it, so the edge is the locks' tips
//   and not the mass's line; a lock combed back from the brow is rooted on
//   the hairline, its strands beginning unevenly, over the painted scalp's
//   soft hairline (photohair.js).
//
// Every card vertex is bound to the mass's own chains where it lies
// (hairmass.js gives the binding of a place on the mass), so the locks swing
// with the hang and the volume (hairswing.js) at no cost of their own but
// their vertices. Lit by the mass's surface under them, not card by card (a
// head of hair shades as one volume), darker at the roots.
//
// (Picked over offset shells with a strand alpha, whose outline is still the
// shell's own curve; over cards along the free edges alone, which left the
// crown a shell; and over displacing the mass at a lock's scale, which the
// hang already has and which cannot make a tip.)

/* global THREE */

export const HAIR_LOCKS = {
  // A lock's length (of the head's radius r) by the style's length class (hairmass.js HAIR_SHAPES `length`): a crop's locks are
  // the 2-3 cm of hair itself, laid over one another like thatch; short hair's 4-5 cm; longer hair is seen in locks a hand or
  // two long before the eye loses them in the mass. Coiled hair's tufts are a few centimetres whatever its length (`tuft`).
  length: { crop: 0.3, short: 0.42, medium: 0.95, long: 1.7, tied: 1.1 },
  tuft: 0.24,
  // Each lock's own length varies by this share either way (hair is never cut to one length by the lock).
  vary: 0.3,
  // Where the hair hangs to a cut, this share of the locks run all the way to it (the outer hair, whose tips are the hem);
  // the rest end on the way down (the layers a cut leaves, more of them in a shorter, shaggier cut).
  through: { crop: 0, short: 0, medium: 0.45, long: 0.7, tied: 0 },
  // A lock's width (of r) by texture: straight and wavy hair gathers in locks a finger or two wide; curls in ones that each
  // turn about themselves (wider and fewer, at 0.3, they read as flakes, not curls); coiled hair in small tufts.
  width: { straight: 0.2, wavy: 0.2, curly: 0.22, coily: 0.26 },
  // How many locks deep the mass is covered (each place lies under about this many: enough that the mass shows only as the
  // dark between them).
  layers: { straight: 3, wavy: 3, curly: 3, coily: 3 },
  // At most this many locks a head (a long full style would take more than it needs; the triangles are for the close
  // fighters only, but each moving vertex is also a vertex of the swing).
  // (A tuft is one flat segment, a quarter of a lock's triangles: `mostTufts` of them.)
  most: 480,
  mostTufts: 1500,
  // Curls (a texture with a `curl`, hairmass.js HAIR_MASS.textures, or a style's own): each lock is a band wound round its
  // own path, a ringlet lying on the mass, so far fewer and fatter than flat locks: at most `mostCurls` a head, laid
  // `curlLayers` deep (one over another: the outer ones hide the roots of the next), `curlTurn` points to a turn, the band
  // `curlBand` of the pitch wide (the turns all but touch) and bowed by `curlBow` of its width, drawn to a point over its
  // last `curlEnd` of the way; each lock's radius and pitch its own by `curlVary` either way.
  mostCurls: 120,
  curlLayers: 1.8,
  curlTurn: 8,
  curlBand: 0.9,
  curlBow: 0.16,
  curlEnd: 0.14,
  curlVary: 0.2,
  // (A curl's points at most: a ringlet to the chest is a dozen turns.)
  curlPoints: 104,
  curlUnder: 1.6,
  // (The combed hair under curls waves this share of its texture's wave: at all of it, it lay as zigzags over the crown. A
  // style's curl may say its own, `calm`: hair curled from the root is not combed flat over the crown.)
  curlCalm: 0.35,
  cover: 0.6,
  // Off the mass at its root, and further at its tip by texture (of r, for a style as full as `fullAt`; a fuller style's
  // locks lift more, a flat one's less: `fullest` and `flattest` of that): straight hair lies close, curls stand off.
  root: 0.012,
  tip: { straight: 0.035, wavy: 0.055, curly: 0.08, coily: 0.09 },
  // Short hair stands: a lock's tip is further off the mass by this share of the lock's own length, by length class (a
  // crop's 3 cm of hair stands at an angle off the scalp; long hair lies under its own weight; at 0.18 for short hair a
  // combed side parting stood in spikes).
  stand: { crop: 0.16, short: 0.09, medium: 0.05, long: 0.02, tied: 0 },
  // (Hair combed to a parting, back or in to a tie is laid down by the comb: `combed` of that stand.)
  combed: 0.3,
  // Hair drawn in to a tie lies under its tension: its locks' tips lift this share of what loose hair's do, and lean
  // across by this share (at the full lift and lean a wig dressed back to its queue was a shock of spikes fanned from
  // its hairline).
  tied: 0.35,
  fullAt: 0.1,
  fullest: 1.3,
  flattest: 0.55,
  // A lock's section is bowed (its middle this share of its width above its edges), so it is not a flat card seen edge on.
  bow: 0.14,
  // A lock not ending at a blunt cut narrows by this share of its width over its last third: its strands draw together to
  // the tip (a card as wide at its end as near its root read as a flat cut-off card a metre or two away).
  tipTaper: 0.45,
  // Above a hang a lock is lit as the hang over this last share of the scalp (lit by the scalp's own round to the hairline and
  // by the hang's upright face below it, the light turned 40 degrees at the join: a lighter band round a bob's back).
  fallBlend: 0.4,
  // A lock's points: one each `step` over the scalp and each `hangStep` down the hang (of r: the mass's own rows there are
  // 2.5 cm), at least `least` segments and at most `most` (a lock to the shoulder blades).
  step: 0.14,
  hangStep: 0.26,
  // (A wave or a curl needs this many points to its wavelength to turn in a curve.)
  perWave: 6,
  // A lock sways across by this share of its texture's wave height (the rest of the wave is the mass's own, under it).
  sway: 0.75,
  wavePhase: 0.18,
  segments: [2, 22],
  // A wavy lock bends side to side and a curl turns about its own length (a share of a full turn each wave: a curl is a
  // ribbon wound round, a wave a ribbon swaying); the wavelength and height are the texture's own (hairmass.js HAIR_MASS.textures).
  turn: { straight: 0, wavy: 0.06, curly: 0.1, coily: 0 },
  // No lock hangs quite true: each leans across by up to this share of its width over its length, one way or the other, so
  // the edge of a hang beside the face and the line of a fringe are locks lying over one another, not a ruled line.
  lean: 0.6,
  // Where the hair is parted no lock is rooted within this (of r) of the parting, and none crosses it: the parting shows as
  // a line of scalp's shade between the two sides.
  partClear: 0.022,
  // Along a parting a lock is rooted each side of it every half width, within `partRoots` (of r) of it: the parting is
  // the line the two rows of roots leave between them (a clear strip 0.07 either side with locks by chance beside it was
  // a smooth bare patch, not a line).
  partRoots: [0.03, 0.07],
  // A lock runs on past a free edge by up to this (of r), each by its own share of it: a centimetre or so of tips over the
  // hairline, the cut or the hem, no two ending level.
  over: 0.14,
  // How far a lock's tips past a cap's edge that does not hang turn in towards the scalp (of its run; their way's part off the
  // scalp is taken out first).
  overDroop: 0.35,
  // At a blunt cut the locks that run to it end at the cut: past it by `over` of that only (a millimetre or two), and
  // drawn with the first `tile` of the lock's texture alone, above where its first strands end (0.33), so each ends cut
  // square and full (a lock thinned to a wisp above a straight cut left the cut to the mass alone, and gaps in it).
  // `uneven`: how much of that little they differ by; `hem`: two rows of locks to the cut, not one (HAIR_LOCKS.hem), so
  // that they overlap all along it; `lean`: a lock cut square leans across by this share of the usual (leaning, its
  // square end stood as a tooth beside its neighbour's).
  blunt: { over: 0.25, tile: 0.3, through: 0.85, uneven: 0.25, hem: [0.5, 0.9], lean: 0.3 },
  // Each cut edge's own locks (buildHairLocks): rooted about these shares of a lock's length above the cut (each from 0.4
  // to 1.6 of it, so their roots make no line), one of each to a lock's half width along it. (Two of each, at 0.45 and
  // 0.9, lay as a lighter band round a bob over its cut.)
  hem: [0.7],
  // The roots are in the shade of the hair over them: a lock rooted on the scalp is this dark at its root, light from
  // `lightFrom` (of r) along it; and each lock a little lighter or darker than its neighbours by `tone`.
  rootShade: 0.72,
  lightFrom: 0.22,
  tone: 0.07,
  // The mass under the locks is drawn this dark (it is seen only between them, in their shade; at 0.5 a crop and an afro
  // read as light patches on a dark ground, not as one head of hair).
  under: 0.72,
  // (White or fair hair lets light through and scatters it between its locks: the depth between them is hardly darker,
  // `underPale` for pure white. At 0.72 a powdered wig was white streaks on grey.)
  underPale: 0.93,
  // (Coiled hair is a felt, tuft against tuft: the mass between them is not darker than they are; at 0.72, and at 0.9 and 1,
  // an afro's tufts were flakes on a dark ground face-on, the mass under them lit darker than the tufts lifted off it.
  // Set by eye so the ground between them reads as their own shade, an even felt.)
  underFelt: 1.5,
  // With distance the locks thin out (lockDetail): all of them to `full` m (a duel's two men and the men about the one
  // played), `least` of them by `none` m and none beyond, where a head is a few dozen pixels and the mass alone reads the same.
  detail: { full: 6, none: 16, least: 0.35 },
  // The locks' texture: tiles across (a lock each), its size (px), strands a lock.
  tiles: 4,
  size: 512,
  // The locks' material's alpha test (hairmass.js), which their mipmaps keep their cover under (lockMips).
  alphaTest: 0.5,
  strands: 46,
};

const lockSmooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

const lockTextures = {};
/**
 * The locks' texture for a hair texture: HAIR_LOCKS.tiles locks side by side, each a bundle of strands from the top (the
 * root, some strands beginning a little below it) to tips that end unevenly and draw together; white on clear, the tones
 * the strands' own light and dark (multiplied by the hair's colour). A wavy lock sways, a curl is a ringlet seen from the
 * side (its strands lit where they come round the front, dark behind), a coil's tile is a tuft: a ragged puff of small
 * coils. Clear texels take the strands' mean tone (a canvas leaves them black, which filtering bleeds into the edges).
 */
export function lockTexture(texture = 'straight') {
  if (lockTextures[texture]) return lockTextures[texture];
  const { size, tiles, strands } = HAIR_LOCKS;
  const canvas = Object.assign(document.createElement('canvas'), { width: size, height: size });
  const paint = canvas.getContext('2d');
  let seed = 31 + texture.length * 7919;
  const random = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const wide = size / tiles;
  paint.lineCap = 'round';
  for (let tile = 0; tile < tiles; tile += 1) {
    const middle = (tile + 0.5) * wide;
    paint.save();
    paint.beginPath();
    paint.rect(tile * wide + 1, 0, wide - 2, size);
    paint.clip();
    if (texture === 'coily') {
      // A tuft: a felt of small coils (2-4 mm across on a tuft 3 cm wide) with gaps through it (the tuft under it shows between
      // them), its outline the coils' own. (Drawn in a square and stretched down the tile, which is four times as tall as
      // wide where a tuft is about square.)
      paint.translate(tile * wide, 0);
      paint.scale(1, size / wide);
      const gaps = Array.from({ length: 5 }, () => [random() * wide, random() * wide, wide * (0.04 + 0.05 * random())]);
      for (let coil = 0; coil < 230; coil += 1) {
        const x = wide * (0.5 + (random() + random() - 1) * 0.42);
        const y = wide * (0.04 + 0.92 * random());
        // (Thinner towards the tuft's end.)
        if (random() < 0.7 * lockSmooth(0.5, 1, y / wide) || gaps.some(([gx, gy, reach]) => Math.hypot(x - gx, y - gy) < reach)) continue;
        const tone = Math.round(150 + 105 * random());
        paint.strokeStyle = `rgba(${tone},${tone},${tone},1)`;
        paint.lineWidth = wide * (0.022 + 0.014 * random());
        paint.beginPath();
        paint.arc(x, y, wide * (0.035 + 0.035 * random()), random() * 6.283, random() * 6.283 + 4.6);
        paint.stroke();
      }
      paint.restore();
      continue;
    }
    const phase = random() * 6.283;
    // (A curl's tile is the band a curl is wound of, hairlocks.js layCurl: its strands straight and side by side, full
    // nearly to its end, darker towards its edges so that the band reads as round.)
    const curly = texture === 'curly';
    const waves = texture === 'wavy' ? 1.6 + 0.5 * random() : 0;
    const sway = texture === 'wavy' ? 0.1 : 0;
    const spread = curly ? 0.46 : 0.4;
    for (let strand = 0; strand < strands; strand += 1) {
      // Where across the lock it lies (-1..1, more of them near the middle); where it begins (the root is feathered: strands
      // begin over the first sixth) and ends: all over the lower half, the middle ones the longest, so the lock thins strand
      // by strand to a wisp and not to a cut edge.
      const off = (random() + random() + random()) / 1.5 - 1;
      const begin = random() * random() * 0.16;
      const end = Math.min(0.995, (curly ? 0.86 + 0.14 * random() : 0.42 + 0.58 * random() ** 0.6) * (1 - 0.22 * Math.abs(off)));
      const tone = 165 + 90 * random();
      const bend = (random() - 0.5) * 0.06;
      const thick = 1.7 + 1.7 * random();
      let lastX = 0;
      let lastY = 0;
      const steps = 40;
      for (let k = 0; k <= steps; k += 1) {
        const t = begin + ((end - begin) * k) / steps;
        const turn = t * waves * 6.283 + phase + off * 0.6;
        // (A wave carries the strands all one way; a curl's go round.)
        const x = middle + wide * (off * spread * (1 - 0.3 * t) + bend * t + sway * Math.sin(turn) * Math.min(1, t * 5));
        const y = t * size;
        if (k > 0) {
          const shade = curly ? 1 - 0.3 * Math.abs(off) : 1;
          const value = Math.round(tone * shade);
          paint.strokeStyle = `rgba(${value},${value},${value},1)`;
          // (A strand thins to its tip.)
          paint.lineWidth = thick * (1 - 0.6 * lockSmooth(0.7, 1, k / steps));
          paint.beginPath();
          paint.moveTo(lastX, lastY);
          paint.lineTo(x, y);
          paint.stroke();
        }
        lastX = x;
        lastY = y;
      }
    }
    paint.restore();
  }
  const pixels = paint.getImageData(0, 0, size, size).data;
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y += 1) {
    const from = (size - 1 - y) * size * 4;
    for (let x = 0; x < size * 4; x += 4) {
      const alpha = pixels[from + x + 3];
      const tone = alpha ? pixels[from + x] : 190;
      data.set([tone, tone, tone, alpha], y * size * 4 + x);
    }
  }
  const map = new THREE.DataTexture(data, size, size, THREE.RGBAFormat, THREE.UnsignedByteType);
  map.magFilter = THREE.LinearFilter;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  // (Its own smaller sizes, each keeping the strands' cover: lockMips.)
  map.mipmaps = lockMips(data, size);
  map.generateMipmaps = false;
  map.needsUpdate = true;
  lockTextures[texture] = map;
  return map;
}

/**
 * A lock texture's mipmaps, each keeping as much of its area over the alpha test as the full size does (HAIR_LOCKS.alphaTest).
 * Plain mipmaps average a strand with the clear beside it, so a few metres off every strand thinner than a texel falls
 * under the test and is gone: a lock's tapering tip, all thin strands, vanished, and what was left was the solid of its
 * root half cut off square, a flat jagged card. Scaled so its cover holds, each size keeps its strands as fewer, wider
 * ones, and a lock still ends in strands (the coverage-preserving mipmaps of alpha-tested foliage).
 */
function lockMips(data, size) {
  const test = HAIR_LOCKS.alphaTest * 255;
  const coverOf = (pixels, scale) => {
    let over = 0;
    for (let k = 3; k < pixels.length; k += 4) if (pixels[k] * scale >= test) over += 1;
    return over / (pixels.length / 4);
  };
  const levels = [{ data, width: size, height: size }];
  const cover = coverOf(data, 1);
  let from = data;
  for (let wide = size / 2; wide >= 1; wide /= 2) {
    const level = new Uint8Array(wide * wide * 4);
    const raw = new Float32Array(wide * wide);
    const twice = wide * 2;
    for (let y = 0; y < wide; y += 1) {
      for (let x = 0; x < wide; x += 1) {
        const at = [(2 * y * twice + 2 * x) * 4, (2 * y * twice + 2 * x + 1) * 4, ((2 * y + 1) * twice + 2 * x) * 4, ((2 * y + 1) * twice + 2 * x + 1) * 4];
        // (The colour weighed by alpha, so the clear texels' stand-in tone does not wash the strands.)
        let alpha = 0;
        let tone = 0;
        for (const k of at) {
          alpha += from[k + 3];
          tone += from[k] * from[k + 3];
        }
        const value = alpha ? tone / alpha : from[at[0]];
        level.set([value, value, value, 0], (y * wide + x) * 4);
        raw[y * wide + x] = alpha / 4;
      }
    }
    // The scale that keeps the cover, by halving its range.
    let low = 1;
    let high = 8;
    const trial = (scale) => {
      for (let k = 0; k < raw.length; k += 1) level[k * 4 + 3] = Math.min(255, Math.round(raw[k] * scale));
      return coverOf(level, 1);
    };
    for (let step = 0; step < 10; step += 1) {
      const middle = (low + high) / 2;
      if (trial(middle) < cover) low = middle;
      else high = middle;
    }
    trial(high);
    levels.push({ data: level, width: wide, height: wide });
    // (Each next size is made from this one before its scaling, so the scales do not compound.)
    from = new Uint8Array(level.length);
    for (let k = 0; k < raw.length; k += 1) from.set([level[k * 4], level[k * 4], level[k * 4], Math.round(raw[k])], k * 4);
  }
  return levels;
}

/**
 * The locks' mesh thinned with distance: all of them within HAIR_LOCKS.detail.full metres of the eye, fewer beyond (a share
 * of them, falling to `least` at `none`), none past `none`; by its draw range, set as it is about to be drawn (the locks are
 * laid in an order any first part of which is spread over the whole head). `laid`: its locks.
 */
export function lockDetail(mesh, laid) {
  const { full, none, least } = HAIR_LOCKS.detail;
  const total = mesh.geometry.index.count;
  // (Each lock's last index, in the order laid.)
  const ends = mesh.geometry.userData.lockEnds;
  const eye = new THREE.Vector3();
  const here = new THREE.Vector3();
  mesh.onBeforeRender = (renderer, scene, camera) => {
    const distance = eye.setFromMatrixPosition(camera.matrixWorld).distanceTo(here.setFromMatrixPosition(mesh.matrixWorld));
    const share = distance <= full ? 1 : distance >= none ? 0 : 1 - (1 - least) * ((distance - full) / (none - full));
    const count = share >= 1 ? total : share <= 0 ? 0 : ends[Math.max(0, Math.round(share * laid) - 1)];
    if (mesh.geometry.drawRange.count !== count) mesh.geometry.setDrawRange(0, count);
  };
}

/**
 * The way a style's hair is combed over the scalp (its flow), from its shape: 'down' from the crown (a fringe is cut:
 * the hair falls forward and all round), 'part' (away from a parting to either side and down), 'tie' (drawn in to a knot
 * or a tail's tie, `towards` its direction from the head's centre), 'back' (off the brow, back and down), or 'out'
 * (coiled hair, which is not combed any way: each tuft lies its own way). A shape may say (`flow`).
 */
export function hairFlowOf(shape) {
  const tie = (shape.parts ?? []).find((part) => !part.mirror && Array.isArray(part.at) && ['knot', 'plait', 'tail'].includes(part.kind))
    ?? ((shape.parts ?? []).some((part) => part.kind === 'chonmage') ? { at: [0.6, Math.PI] } : null);
  // (`towards`: the tie's direction from the head's centre, [x, y, z].)
  const toTie = tie ? { kind: 'tie', towards: [Math.sin(tie.at[0]) * Math.cos(tie.at[1]), Math.cos(tie.at[0]), Math.sin(tie.at[0]) * Math.sin(tie.at[1])] } : null;
  // (A shape that says 'tie' and has one: drawn in to it though it is parted in front too.)
  if (shape.flow === 'tie' && toTie) return toTie;
  if (shape.flow) return { kind: shape.flow };
  if (shape.texture === 'coily') return { kind: 'out' };
  if (shape.hang && shape.hang.fringe !== null && shape.hang.fringe !== undefined) return { kind: 'down' };
  if (shape.cap?.part !== undefined) return { kind: 'part', part: shape.cap.part };
  return toTie ?? { kind: 'back' };
}

/**
 * The way the hair runs at a place of the scalp (a unit vector along the scalp): `flow` (hairFlowOf), `direction` the place's
 * from the head's centre, `normal` the scalp's there; `own`: a tuft's own way, carried along the scalp.
 */
export function hairHeading(flow, direction, normal, own = null) {
  const way = new THREE.Vector3();
  if (own) way.copy(own);
  else if (flow.kind === 'tie') way.fromArray(flow.towards).sub(direction);
  else if (flow.kind === 'part') {
    // Away from the parting and down, the more back the further behind the crown (the parting ends there and the hair falls).
    const front = lockSmooth(-0.35, 0.1, direction.x);
    way.set(-0.35, -0.55 - 0.6 * (1 - front), front * 1.2 * Math.sign(direction.z - flow.part || 1));
  } else if (flow.kind === 'back') way.set(-1, -0.45, 0);
  else way.set(0, -1, 0);
  way.addScaledVector(normal, -way.dot(normal));
  // (Where the way has no length along the scalp, at the crown of a fall or under a tie: down the scalp from the crown.)
  if (way.lengthSq() < 1e-4) way.set(direction.x, -0.2, direction.z).addScaledVector(normal, -way.dot(normal));
  return way.normalize();
}

/**
 * The mass as a surface the locks are laid on: `profile` (hairmass.js hairProfile: columns of points from the crown to the
 * hairline and down the hang). `at(direction)`: the place on the cap in a direction from the head's centre (its point, its
 * column and row as fractions, `past`: how far past the hairline the direction is, rad); `hung(column, row)`: a point of a
 * column's hang.
 */
function lockSurface(profile, scalpRows) {
  const { columns, centre } = profile;
  const count = columns.length;
  const wrap = (c) => ((c % count) + count) % count;
  const onColumn = (column, polar) => {
    const share = Math.max(0, Math.min(1, (polar - column.start) / Math.max(1e-6, column.leave - column.start)));
    // (A roll's rows are bunched towards the hairline, hairmass.js HAIR_MASS.rollWarp: the row a share of the way lies at.)
    const row = (1 - (1 - share) ** (1 / (column.warp ?? 1))) * scalpRows;
    const k = Math.min(scalpRows - 1, Math.floor(row));
    return { point: column.points[k].clone().lerp(column.points[k + 1], row - k), row };
  };
  return {
    count,
    centre,
    wrap,
    at(direction) {
      const azimuth = Math.atan2(direction.z, direction.x);
      const polar = Math.acos(Math.max(-1, Math.min(1, direction.y)));
      const place = ((azimuth + Math.PI) / (Math.PI * 2)) * count - 0.5;
      const first = Math.floor(place);
      const f = place - first;
      const a = columns[wrap(first)];
      const b = columns[wrap(first + 1)];
      const near = f < 0.5 ? a : b;
      const pa = onColumn(a, polar);
      const pb = onColumn(b, polar);
      const leave = a.leave + (b.leave - a.leave) * f;
      const start = a.start + (b.start - a.start) * f;
      return {
        point: pa.point.lerp(pb.point, f), column: wrap(Math.round(place)), row: pa.row + (pb.row - pa.row) * f,
        past: polar - leave, before: start - polar, bare: near.bare, hangs: near.hangs,
      };
    },
    hung(c, row) {
      const column = columns[c];
      const last = column.points.length - 1;
      const k = Math.min(last - 1, Math.floor(row));
      return column.points[k].clone().lerp(column.points[k + 1], Math.min(1, row - k));
    },
  };
}

/**
 * The locks of a style over its mass, into `sheet` (hairmass.js hairSheet, with normals and colours): see the head of this
 * file. `profile`: the mass's columns; `bindAt(column, row)`: the swing binding of a place on the mass; `textures`:
 * hairmass.js HAIR_MASS.textures; `scalpRows`: the rows of a column over the scalp. Returns the locks laid.
 */
export function buildHairLocks(sheet, { profile, shape, r, random, bindAt, textures, scalpRows }) {
  const config = HAIR_LOCKS;
  const texture = shape.texture ?? 'straight';
  // (With the style's own waves, hairmass.js hairTextureOf.)
  const wave = { ...(textures[texture] ?? textures.straight), ...(shape.wave ?? {}) };
  const flow = hairFlowOf(shape);
  const surface = lockSurface(profile, scalpRows);
  const { columns, centre } = profile;
  const cap = shape.cap;
  const full = Math.max(config.flattest, Math.min(config.fullest, ((cap.crown + cap.edge) / 2 + (cap.front ?? 0) * 0.3) / config.fullAt * 1.6));
  const tufts = flow.kind === 'out';
  // (Curls: the style's own set, or its texture's.)
  const curl = tufts ? null : shape.curl ?? wave.curl ?? null;
  // (A curl covers its spiral's width of the mass.)
  const width = curl ? 2.3 * curl.radius * r : config.width[texture] * r;
  // (A blunt cut's locks end at the cut, HAIR_LOCKS.blunt.)
  const blunt = Boolean(shape.hang?.blunt);
  const lengthClass = shape.length ?? 'short';
  const length = (tufts ? config.tuft : config.length[lengthClass]) * r;
  // The mass's area (each column's strip, over the scalp and down its hang), and so how many locks cover it `layers` deep.
  const strips = columns.map((column, c) => {
    const next = columns[surface.wrap(c + 1)];
    if (column.bare) return 0;
    let area = 0;
    for (let k = 0; k < column.points.length - 1; k += 1) {
      const across = column.points[k].distanceTo(next.points[Math.min(k, next.points.length - 1)]) + column.points[k + 1].distanceTo(next.points[Math.min(k + 1, next.points.length - 1)]);
      area += 0.5 * across * column.points[k].distanceTo(column.points[k + 1]);
    }
    return area;
  });
  const area = strips.reduce((sum, strip) => sum + strip, 0);
  if (area <= 0) return 0;
  // (A lock covers about `cover` of its card: its tips thin to nothing. Where locks run through to a cut they are as long as
  // the hang, on average.)
  const hanging = columns.filter((column) => column.hangs && !column.bare);
  // (A blunt cut is one length: nearly all its hair reaches the cut.)
  const through = tufts || !hanging.length ? 0 : blunt ? Math.max(config.blunt.through, config.through[lengthClass]) : config.through[lengthClass];
  const fall = hanging.length ? hanging.reduce((sum, column) => sum + column.total, 0) / hanging.length : 0;
  const mean = length * (1 - through) + Math.max(length, 0.7 * fall) * through;
  const count = curl
    ? Math.min(config.mostCurls, Math.round((config.curlLayers * area) / (width * mean)))
    : Math.min(tufts ? config.mostTufts : config.most, Math.round((config.layers[texture] * area) / (width * mean * config.cover)));
  // (`row`: where over the scalp a place of a column that hangs lies, scalp rows from the crown; null elsewhere.)
  const normalAt = (point, hanging, row = null) => {
    // (Down the hang the mass faces out sideways from the head's axis, a little up.)
    const fall = new THREE.Vector3(point.x, 0.15 * Math.hypot(point.x, point.z), point.z).normalize();
    if (hanging) return fall;
    const radial = point.clone().sub(centre).normalize();
    if (row === null) return radial;
    // Over the last of the scalp above a hang the hair is already falling: lit as the hang it runs on into, so the light
    // does not turn at the hairline (HAIR_LOCKS.fallBlend).
    return radial.lerp(fall, lockSmooth(scalpRows * (1 - config.fallBlend), scalpRows, row)).normalize();
  };
  const heading = (direction, normal, own) => hairHeading(flow, direction, normal, own);
  // A lock's path from a place on the mass: points with their normals and the place each is bound at.
  // (`onScalp`: it ends at the hairline, not on down the hang.)
  const trace = (seed, want, own = null, onScalp = false) => {
    const stepOf = (hanging) => (own ? want : Math.min(want / config.segments[0], (hanging ? config.hangStep : config.step) * r, wave.wave && (!curl || onScalp) ? (wave.length * r) / config.perWave : Infinity));
    const path = [];
    let mode = seed.row !== undefined ? 'hang' : 'scalp';
    const direction = seed.direction?.clone();
    let c = seed.column ?? 0;
    let row = seed.row ?? 0;
    let over = 0;
    let gone = 0;
    const pastShare = 0.25 + 0.75 * random();
    let past = config.over * r * pastShare;
    const drift = new THREE.Vector3();
    while (path.length <= config.segments[1]) {
      const step = Math.min(stepOf(mode === 'hang'), want - gone);
      if (mode === 'scalp') {
        const place = surface.at(direction);
        if (place.bare || place.before > 0.02) break;
        if (place.past > 0) {
          // Past the hairline: on down the hang, or (a cap's edge) on a little along the way it was going.
          if (place.hangs && !onScalp) {
            mode = 'hang';
            c = place.column;
            row = scalpRows + 0.01;
          } else mode = 'over';
        }
        if (mode === 'scalp') {
          const normal = normalAt(place.point, false, place.hangs ? place.row : null);
          path.push({ point: place.point, normal, column: place.column, row: place.row });
          const way = heading(direction, normal, own);
          const side = fromPart(direction);
          direction.addScaledVector(way, step / Math.max(1e-6, place.point.distanceTo(centre))).normalize();
          // (At the parting it ends: it does not lie over to the other side.)
          if (side !== null && (fromPart(direction) ?? side) * side < 0) break;
          gone += step;
          // (The lock's last point: its length is run.)
          if (step <= 1e-5) break;
          continue;
        }
      }
      if (mode === 'hang') {
        const column = columns[c];
        const end = column.points.length - 1;
        if (row > end) mode = 'over';
        else {
          const point = surface.hung(c, row);
          path.push({ point, normal: normalAt(point, true), column: c, row });
          const k0 = Math.min(end - 1, Math.floor(row));
          // (The hang's last row is a point of the path: a step overrunning it went on 'over' from up to a step short of it,
          // and a cut's locks, which run on past it only a little, ended a centimetre or two above the mass's own cut.)
          row = row >= end ? end + 1 : Math.min(end, row + step / Math.max(1e-6, column.points[k0].distanceTo(column.points[k0 + 1])));
          gone += step;
          // (The lock's last point: its length is run.)
          if (step <= 1e-5) break;
          continue;
        }
      }
      // Over the edge: straight on from the last two points, as far as `over` (a blunt cut's: a little only, but a
      // curtain's slanted edge is tips, not a cut).
      if (path.length < 2) break;
      if (blunt && !columns[path[path.length - 1].column].curtain) past = config.over * r * config.blunt.over * (1 - config.blunt.uneven * pastShare);
      const a = path[path.length - 2];
      const b = path[path.length - 1];
      drift.subVectors(b.point, a.point).normalize();
      // (Past a cap's edge that does not hang the tips lie down onto the scalp below it, HAIR_LOCKS.overDroop: run straight on
      // from a lifted front's last slope they stood out over the brow in a tuft.)
      if (!columns[b.column].hangs) drift.addScaledVector(b.normal, -Math.max(0, drift.dot(b.normal)) - config.overDroop).normalize();
      const reach = Math.min(step, past - over);
      if (reach <= 1e-5) break;
      over += reach;
      gone += reach;
      path.push({ point: b.point.clone().addScaledVector(drift, reach), normal: b.normal, column: b.column, row: b.row });
    }
    return path;
  };
  const tiles = config.tiles;
  // (Where each lock's triangles end in the index: lockDetail draws a first part of them.)
  const ends = [];
  sheet.lockEnds = ends;
  const tangent = new THREE.Vector3();
  const across = new THREE.Vector3();
  // A lock's card along a path. `rooted`: its root is on the scalp, in the shade of the hair over it.
  // (`calm`: its waves this share of the texture's: the combed hair under curls.)
  const lay = (path, { wide, lift, shade, rooted = true, cut = false, calm = 1 }) => {
    // (A tuft's coils do not run along it: its sheen is the mass's, strands standing out of the head, hairmass.js.)
    if (path.length < 2) return false;
    const tile = Math.floor(random() * tiles);
    const flip = random() < 0.5 ? 1 : -1;
    // (Waves run together: neighbouring locks wave nearly in step, the phase turning slowly round the head, each lock
    // `wavePhase` of a turn off it. Each in its own phase, deep waves crossed one another as a crimp.)
    const round = Math.atan2(path[0].point.z, path[0].point.x);
    const phase = 2.2 * Math.sin(2 * round) + 1.3 * Math.sin(5 * round + 1) + (random() - 0.5) * Math.PI * 2 * config.wavePhase;
    // (Hair drawn to a tie is combed side by side: it leans across by `tied` of that.)
    const lean = tufts ? 0 : (random() * 2 - 1) * config.lean * wide * (flow.kind === 'tie' ? config.tied : 1) * (cut ? config.blunt.lean : 1);
    const base = sheet.positions.length / 3;
    let lockChain = -1;
    const lengths = [0];
    for (let k = 1; k < path.length; k += 1) lengths.push(lengths[k - 1] + path[k].point.distanceTo(path[k - 1].point));
    const total = lengths.at(-1);
    if (total < 0.06 * r) return false;
    path.forEach((node, k) => {
      const t = lengths[k] / total;
      tangent.subVectors(path[Math.min(path.length - 1, k + 1)].point, path[Math.max(0, k - 1)].point).normalize();
      across.crossVectors(tangent, node.normal).normalize();
      // The texture's own shape along the lock: a wave sways it across and turns it a little, a curl turns it round.
      // (Hair set in finger waves, a cap's `ripple`: every lock sways with the set's own ridges where it lies, so the waves
      // run unbroken round the head; else each lock in its own phase.)
      const set = cap.ripple ? cap.ripple[1] * ((node.point.y - centre.y) + 0.45 * node.point.x) / Math.max(1e-6, node.point.distanceTo(centre)) : null;
      const turns = set !== null ? set : wave.wave ? (lengths[k] / (wave.length * r)) * Math.PI * 2 + phase : 0;
      const grown = Math.min(1, t * 4);
      const swayed = set !== null ? Math.cos(turns) * cap.ripple[0] * r * 2.2 * grown : wave.wave ? Math.sin(turns) * wave.wave * r * config.sway * grown * calm : 0;
      const roll = config.turn[texture] * Math.PI * 2 * Math.sin(turns) * grown;
      const side = across.clone().multiplyScalar(Math.cos(roll)).addScaledVector(node.normal, Math.sin(roll));
      const out = node.normal.clone().multiplyScalar(Math.cos(roll)).addScaledVector(across, -Math.sin(roll));
      const off = config.root * r + lift * t * t + (wave.wave ? Math.max(0, Math.cos(turns)) * wave.wave * r * 0.35 * grown : 0);
      const middle = node.point.clone().addScaledVector(node.normal, off).addScaledVector(across, swayed + lean * t);
      // (Drawn in over its last part to a point, HAIR_LOCKS.tipTaper, but where it ends at a blunt cut: square and full.)
      const half = wide * 0.5 * (1 - 0.2 * t - (cut || tufts ? 0 : config.tipTaper * lockSmooth(0.65, 1, t)));
      // (A lock is one chain's: where the hang parts between two chains it goes whole with the one its first hanging
      // point lies nearer, hairswing.js; bound point by point, it was torn along its length.)
      const bound = bindAt(node.column, node.row);
      if (lockChain < 0 && bound[3] > 0) lockChain = bound[2] <= 0.5 ? bound[0] : bound[1];
      const bind = bound[3] > 0 ? [bound[0], bound[1], bound[2], bound[3], bound[0] === lockChain ? 1 : bound[1] === lockChain ? 2 : 0] : bound;
      const tone = shade * (rooted ? config.rootShade + (1 - config.rootShade) * lockSmooth(0, config.lightFrom * r, lengths[k]) : 1);
      sheet.paint.setScalar(tone);
      for (const edge of [-1, 0, 1]) {
        // (Lit as the mass under it, turned a little at its edges: a lock is round. A tuft is the mass's felt itself.)
        sheet.normal.copy(node.normal).addScaledVector(side, tufts ? 0 : edge * 0.55).normalize();
        const point = middle.clone().addScaledVector(side, edge * half).addScaledVector(out, edge === 0 && !tufts ? config.bow * wide : 0);
        sheet.vertex(point, (tile + 0.5 + edge * 0.48 * flip) / tiles, 1 - t * (cut ? config.blunt.tile : 1), tufts ? node.normal : tangent, bind);
      }
    });
    ends.push(sheet.indices.length + (path.length - 1) * 12);
    for (let k = 0; k < path.length - 1; k += 1) {
      const a = base + k * 3;
      // (Wound so that a card's front is its outer side: the material shades the inner, hairmass.js sheenMaterial.)
      sheet.indices.push(a, a + 1, a + 3, a + 1, a + 4, a + 3, a + 1, a + 2, a + 4, a + 2, a + 5, a + 4);
    }
    return true;
  };
  // A curl along a path: the lock as a band wound round the path's line, standing off the mass by its own radius (it
  // touches the mass on its inner side). It leaves its root as a flat lock and winds up over `curl.from` (of r) of its
  // length (hair parted and combed lies flat over the crown and curls where it is free), opens to `curl.radius` (of r), a
  // turn each `curl.pitch` (of r), and draws in to a point at its end. Its outer side is its front (the inner side is
  // shaded, hairmass.js sheenMaterial: the far half of each turn is seen from inside and is dark, which gives the curl its
  // depth).
  const layCurl = (path, { shade, rooted = true }) => {
    if (path.length < 2) return false;
    const lengths = [0];
    for (let k = 1; k < path.length; k += 1) lengths.push(lengths[k - 1] + path[k].point.distanceTo(path[k - 1].point));
    const total = lengths.at(-1);
    if (total < 0.06 * r) return false;
    const vary = () => 1 - config.curlVary + 2 * config.curlVary * random();
    const pitch = curl.pitch * r * vary();
    const radius = curl.radius * r * vary();
    const from = Math.max(1e-4, (curl.from ?? 0.4) * r * (0.5 + random()));
    const hand = random() < 0.5 ? 1 : -1;
    const tile = Math.floor(random() * tiles);
    const lean = (random() * 2 - 1) * config.lean * radius;
    const tangents = path.map((node, k) => path[Math.min(path.length - 1, k + 1)].point.clone().sub(path[Math.max(0, k - 1)].point).normalize());
    const count = Math.max(4, Math.min(config.curlPoints, Math.ceil((total / pitch) * config.curlTurn)));
    const base = sheet.positions.length / 3;
    const point = new THREE.Vector3();
    const normal = new THREE.Vector3();
    const along = new THREE.Vector3();
    const out = new THREE.Vector3();
    const round = new THREE.Vector3();
    const wide = new THREE.Vector3();
    const run = new THREE.Vector3();
    let lockChain = -1;
    let wound = 0;
    let k = 0;
    for (let i = 0; i <= count; i += 1) {
      const s = (total * i) / count;
      const t = i / count;
      while (k < path.length - 2 && lengths[k + 1] < s) k += 1;
      const f = Math.min(1, (s - lengths[k]) / Math.max(1e-6, lengths[k + 1] - lengths[k]));
      point.copy(path[k].point).lerp(path[k + 1].point, f);
      normal.copy(path[k].normal).lerp(path[k + 1].normal, f).normalize();
      along.copy(tangents[k]).lerp(tangents[k + 1], f).normalize();
      across.crossVectors(along, normal).normalize();
      const grown = lockSmooth(0, from, s);
      const ending = 1 - lockSmooth(1 - config.curlEnd, 1, t);
      if (i > 0) wound += (grown * (total / count) * Math.PI * 2) / pitch;
      const angle = hand * wound;
      const reach = radius * grown * (0.35 + 0.65 * ending);
      out.copy(normal).multiplyScalar(Math.cos(angle)).addScaledVector(across, Math.sin(angle));
      round.copy(normal).multiplyScalar(-Math.sin(angle)).addScaledVector(across, Math.cos(angle)).multiplyScalar(hand);
      // (The band's own run along the spiral, and its width across that on the spiral's surface.)
      run.copy(round).multiplyScalar(Math.PI * 2 * reach).addScaledVector(along, pitch).normalize();
      wide.copy(along).multiplyScalar(Math.PI * 2 * reach).addScaledVector(round, -pitch).normalize().multiplyScalar(-hand);
      const middle = point.clone().addScaledVector(normal, config.root * r + reach).addScaledVector(out, reach).addScaledVector(across, lean * t);
      const half = 0.5 * pitch * config.curlBand * (0.55 + 0.45 * grown) * (0.15 + 0.85 * ending);
      const node = f < 0.5 ? path[k] : path[k + 1];
      const bound = bindAt(node.column, path[k].column === path[k + 1].column ? path[k].row + (path[k + 1].row - path[k].row) * f : node.row);
      if (lockChain < 0 && bound[3] > 0) lockChain = bound[2] <= 0.5 ? bound[0] : bound[1];
      const bind = bound[3] > 0 ? [bound[0], bound[1], bound[2], bound[3], bound[0] === lockChain ? 1 : bound[1] === lockChain ? 2 : 0] : bound;
      sheet.paint.setScalar(shade * (rooted ? config.rootShade + (1 - config.rootShade) * lockSmooth(0, config.lightFrom * r, s) : 1));
      for (const edge of [-1, 0, 1]) {
        // (Lit round its own turn, and still mostly as the mass under it: a head of curls shades as one volume.)
        sheet.normal.copy(normal).addScaledVector(out, 0.8).addScaledVector(wide, edge * 0.4).normalize();
        const vertex = middle.clone().addScaledVector(wide, edge * half).addScaledVector(out, edge === 0 ? config.curlBow * 2 * half : 0);
        sheet.vertex(vertex, (tile + 0.5 + edge * 0.48) / tiles, 1 - t, run, bind);
      }
    }
    ends.push(sheet.indices.length + count * 12);
    for (let i = 0; i < count; i += 1) {
      const a = base + i * 3;
      sheet.indices.push(a, a + 1, a + 3, a + 1, a + 4, a + 3, a + 1, a + 2, a + 4, a + 2, a + 5, a + 4);
    }
    return true;
  };
  // A place on the mass by area: a column by its strip's share, a row along it (the scalp's rows, then the hang's).
  const cumulative = [];
  strips.reduce((sum, strip, c) => (cumulative[c] = sum + strip), 0);
  const pickColumn = () => {
    const at = random() * area;
    let low = 0;
    let high = columns.length - 1;
    while (low < high) {
      const mid = (low + high) >> 1;
      if (cumulative[mid] < at) low = mid + 1;
      else high = mid;
    }
    return low;
  };
  const seedOn = (c, row) => {
    const column = columns[c];
    if (row > scalpRows && column.hangs) return { column: c, row };
    const share = Math.min(1, row / scalpRows);
    const polar = column.start + (column.leave - column.start) * share;
    const azimuth = column.azimuth + ((random() - 0.5) * Math.PI * 2) / columns.length;
    return { direction: new THREE.Vector3(Math.sin(polar) * Math.cos(azimuth), Math.cos(polar), Math.sin(polar) * Math.sin(azimuth)) };
  };
  let laid = 0;
  const lift = config.tip[texture] * r * full * (flow.kind === 'tie' ? config.tied : 1) + (tufts ? 0 : config.stand[lengthClass] * length * (flow.kind === 'down' ? 1 : config.combed));
  // (How far a place of the scalp lies to one side of the parting, of r; null where there is none, or behind its end.)
  const fromPart = (direction) => (flow.kind === 'part' && direction.x > -0.1 ? direction.z - flow.part : null);
  const lockOf = (seed) => {
    if (seed.direction && Math.abs(fromPart(seed.direction) ?? 1) < config.partClear) return;
    let want = length * (1 - config.vary + 2 * config.vary * random());
    let own = null;
    if (tufts) {
      // A tuft lies its own way along the mass.
      const round = random() * Math.PI * 2;
      own = new THREE.Vector3(Math.cos(round), 0.7 * Math.sin(round * 2), Math.sin(round));
    } else if (seed.through || random() < through) want = Infinity;
    if (curl && !seed.flat) {
      if (layCurl(trace(seed, want), { shade: 1 + config.tone * (random() * 2 - 1), rooted: seed.row === undefined })) laid += 1;
      return;
    }
    const path = trace(seed, want, own, Boolean(seed.flat));
    if (lay(path, { wide: (seed.flat ? config.width[texture] * r : width) * (0.75 + 0.5 * random()), lift: lift * (0.5 + random()), shade: 1 + config.tone * (random() * 2 - 1), rooted: seed.row === undefined, calm: seed.flat ? curl?.calm ?? config.curlCalm : 1, cut: blunt && want === Infinity && path.length > 0 && !columns[path[path.length - 1].column].curtain })) laid += 1;
  };
  // Along the hairline (every column that does not hang: a lock rooted on it, or ending over it), so no stretch of the edge
  // is left as the mass's own line; and the rest by area. Laid in a shuffled order, so that any first part of them is
  // spread over the whole head (lockDetail).
  const seeds = [];
  // (A curl is as wide as its spiral: one to its width along an edge.)
  const edgeEvery = Math.max(1, Math.round((width * (curl ? 1 : 0.5)) / ((2 * Math.PI * r) / columns.length)));
  for (let c = 0; c < columns.length && !tufts; c += edgeEvery) {
    const column = columns[c];
    if (column.bare || column.hangs) continue;
    for (const back of [0.02, 0.5]) seeds.push(seedOn(c, scalpRows * (1 - back * random() * Math.min(1, length / Math.max(1e-6, column.scalpLength)))));
  }
  // Along every cut the same (a fringe's, a bob's, a hem's): locks that run through to it from `hem` of a lock's length
  // above, so the cut is a row of tips lying over one another whatever the locks by area left there.
  for (let c = 0; c < columns.length && !tufts; c += edgeEvery) {
    const column = columns[c];
    if (column.bare || !column.hangs) continue;
    const rows = column.points.length - 1;
    for (const reach of blunt && !column.curtain ? config.blunt.hem : config.hem) {
      const above = reach * length * (0.4 + 1.2 * random());
      const hung = column.total - column.scalpLength;
      const seed = above < hung ? seedOn(c, scalpRows + (1 - above / hung) * (rows - scalpRows)) : seedOn(c, scalpRows * Math.max(0, 1 - (above - hung) / Math.max(1e-6, column.scalpLength)));
      seeds.push({ ...seed, through: true });
    }
  }
  for (let k = seeds.length; k < count; k += 1) {
    const c = pickColumn();
    const column = columns[c];
    const rows = column.points.length - 1;
    // (By length along the column: the scalp's rows are even, the hang's are even, each by its own length.)
    const along = random() * column.total;
    // (A curl is rooted on the scalp, as the hair is: begun part of the way down a hang, curls lay every way over one another.)
    const row = along < column.scalpLength || !column.hangs || curl ? Math.sqrt(random()) * scalpRows : scalpRows + ((along - column.scalpLength) / Math.max(1e-6, column.total - column.scalpLength)) * (rows - scalpRows) * 0.92;
    seeds.push(seedOn(c, row));
  }
  if (flow.kind === 'part') {
    const along = (width * 0.5) / r;
    for (let turn = -0.1; turn < 1.6; turn += along) {
      for (const side of [-1, 1]) {
        const z = flow.part + side * (config.partRoots[0] + (config.partRoots[1] - config.partRoots[0]) * random());
        const flat = Math.sqrt(Math.max(0, 1 - z * z));
        const direction = new THREE.Vector3(Math.sin(turn + along * random()) * flat, Math.cos(turn) * flat, z).normalize();
        const place = surface.at(direction);
        if (place.bare || place.past > -0.05 || place.before > 0) continue;
        seeds.push({ direction, flat: Boolean(curl) });
      }
    }
  }
  // Under curls the scalp's own hair is combed locks, as any head's: flat locks over the scalp alone, `curlUnder` deep
  // (with curls only, wound where they hang free, the crown between them was the bare mass, a shell).
  if (curl) {
    const flat = Math.min(config.most, Math.round((config.curlUnder * columns.reduce((sum, column) => sum + (column.bare ? 0 : column.scalpLength), 0) * ((2 * Math.PI * r) / columns.length) * 0.7) / (config.width[texture] * r * Math.min(length, 1.2 * r) * config.cover)));
    for (let k = 0; k < flat; k += 1) seeds.push({ ...seedOn(pickColumn(), Math.sqrt(random()) * scalpRows * 0.95), flat: true });
  }
  for (let k = seeds.length - 1; k > 0; k -= 1) {
    const other = Math.floor(random() * (k + 1));
    [seeds[k], seeds[other]] = [seeds[other], seeds[k]];
  }
  for (const seed of seeds) lockOf(seed);
  return laid;
}
