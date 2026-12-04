// Scenery: what lies beyond the fighting ground in the open-air places, and
// the ground near the fight. In the realistic look ('default'): a photograph
// of the distant land and sky over generated foothills, trees standing on
// them (scenery/*), and painted ground with the living layer on it
// (ground/*). In the classic cartoon look: the places as render.js builds
// them ('current'). A part names the kinds of render.js scenery it replaces
// (tagged userData.scenery = 'ground' | 'hills' | 'mountains' | 'trees' |
// 'plants') and builds its own group into the place, once, cached there; a
// composite is a list of parts. The looks bench can force one:
// `__looks.scenery('current')`, `__looks.ground('current')`.

/* global THREE */
import { SKYBALL_VARIANTS } from './scenery/skyball.js';
import { GENERATED_VARIANTS } from './scenery/generated.js';
import { TREE_VARIANTS } from './scenery/trees.js';
import { activeLook } from './looks.js';
import { PAINTED_GROUND } from './ground/painted.js';
import { LIVING_GROUND } from './ground/living.js';
import { PLACE_ARENAS } from './render.js';
import { envApply, envBuild, envBuildSteps, envLeave, envOwnDrawn, envWanted } from './env/index.js';
import { runSteps } from './loftbody.js';

/**
 * What each open-air place has beyond its ground, for a variant to draw in
 * its own way. Distances are metres from the centre of the fighting ground;
 * angles are radians round from +x towards +z (−π/2 is the far side, −z).
 * `keepOut` is the half-size of the ground nothing may stand on.
 */
export const PLACE_SCENERY = {
  // An English village green: rolling pasture and hedgerow trees.
  meadow: {
    keepOut: [13, 11], groundColour: 0x5f7f3a,
    hills: { from: 30, to: 70, height: [3, 9], colour: 0x6d8a45, character: 'rolling' },
    mountains: [],
    trees: { kind: 'broadleaf', count: 40, from: 15, to: 45, colour: 0x3f6a2a, bark: 0x5a4128 },
  },
  // Open country for horsemen: long low hills, woods along them.
  field: {
    keepOut: [32, 22], groundColour: 0x6a8a40,
    hills: { from: 45, to: 90, height: [3, 12], colour: 0x6d8a45, character: 'rolling' },
    mountains: [],
    trees: { kind: 'broadleaf', count: 60, from: 38, to: 70, colour: 0x3f6a2a, bark: 0x5a4128 },
  },
  // The Valley of Mexico: dry plain, the two great volcanoes to the south-east, bare ridges round.
  plain: {
    keepOut: [14, 10], groundColour: 0x7a7442,
    hills: { from: 40, to: 80, height: [4, 10], colour: 0x5f6448, character: 'dry' },
    mountains: [
      { angle: -1.92, distance: 58, height: 22, radius: 20, snow: 0.35, name: 'Popocatépetl', shape: 'cone' },
      { angle: -1.36, distance: 60, height: 18, radius: 22, snow: 0.3, name: 'Iztaccíhuatl', shape: 'ridge' },
    ],
    trees: { kind: 'none', count: 0, from: 0, to: 0, colour: 0x6a8a6a, bark: 0x4a3626 },
  },
  // The northern edge of the Gobi (Mobei, 119 BC): gravel steppe, low bare swells, dark ridges far off; no trees.
  mobei: {
    keepOut: [32, 22], groundColour: 0x857a5e,
    hills: { from: 50, to: 95, height: [3, 9], colour: 0x6e664e, character: 'dry' },
    mountains: [{ ring: true, from: 90, to: 120, height: [8, 14], colour: 0x5a5a5e, forested: false }],
    trees: { kind: 'none', count: 0, from: 0, to: 0, colour: 0x6a8a6a, bark: 0x4a3626 },
  },
  // The Catalaunian Plains (451): rolling summer grass, the long ridge beyond the far side (−z), woods far off.
  catalaunian: {
    keepOut: [32, 22], groundColour: 0x7c8a44,
    hills: { from: 48, to: 95, height: [3, 10], colour: 0x6f8444, character: 'rolling' },
    mountains: [],
    trees: { kind: 'broadleaf', count: 8, from: 70, to: 100, colour: 0x3f6a2a, bark: 0x5a4128 },
  },
  // Carrhae (53 BC): flat sand and gravel with camelthorn, a few bare hills far off in the haze; no trees.
  carrhae: {
    keepOut: [32, 22], groundColour: 0xc2ac84,
    hills: { from: 60, to: 110, height: [2, 6], colour: 0xa8906a, character: 'dry' },
    mountains: [],
    trees: { kind: 'none', count: 0, from: 0, to: 0, colour: 0x6a8a6a, bark: 0x4a3626 },
  },
  // Agincourt (1415): flat ploughland between two woods (the works' edges), low bare downs far off.
  agincourt: {
    keepOut: [52, 13.5], groundColour: 0x4a3c2c,
    hills: { from: 70, to: 120, height: [3, 8], colour: 0x5a5e48, character: 'rolling' },
    mountains: [],
    trees: { kind: 'broadleaf', count: 40, from: 60, to: 100, colour: 0x3a4a2c, bark: 0x4a3626 },
  },
  // Cerignola (1503): vineyards and olives at the foot of the town's hill.
  cerignola: {
    keepOut: [34, 13], groundColour: 0x7a6a44,
    hills: { from: 50, to: 95, height: [3, 9], colour: 0x8a8a5a, character: 'dry' },
    mountains: [],
    trees: { kind: 'broadleaf', count: 26, from: 22, to: 40, colour: 0x7a8a6a, bark: 0x5a4a38 },
  },
  // The Last Gate's field: wet earth between close woods.
  lastgate: {
    keepOut: [20, 12.5], groundColour: 0x463a2e,
    hills: { from: 48, to: 90, height: [3, 9], colour: 0x4e544a, character: 'rolling' },
    mountains: [],
    trees: { kind: 'broadleaf', count: 40, from: 24, to: 60, colour: 0x34502a, bark: 0x4a3626 },
  },
  // Sarhu (April 1619): the wooded hills by the Hun River, the Jiefan ridge beyond the far side, pine and larch on them.
  sarhu: {
    keepOut: [32, 22], groundColour: 0x8a7e52,
    hills: { from: 48, to: 95, height: [4, 12], colour: 0x6a6e48, character: 'rolling' },
    mountains: [],
    trees: { kind: 'pine', count: 40, from: 60, to: 100, colour: 0x2a4430, bark: 0x4a3626 },
  },
  // The Last Gate: low bare ridges and leafless woods about the field before the gate, lost in the dawn mist.
  lastgate: {
    keepOut: [20, 13], groundColour: 0x4a3e30,
    hills: { from: 34, to: 70, height: [1.5, 4], colour: 0x4e5648, character: 'rolling' },
    mountains: [],
    trees: { kind: 'broadleaf', count: 46, from: 16, to: 44, colour: 0x3a4430, bark: 0x3a3026 },
  },
  // The hills north of Canton (1841): low red-earth hills, banyan, camphor and bamboo, paddies (props/pearlriver.js).
  pearlRiver: {
    keepOut: [24, 13], groundColour: 0x5e7a36,
    hills: { from: 60, to: 110, height: [4, 12], colour: 0x4e6a30, character: 'rolling' },
    mountains: [],
    trees: { kind: 'broadleaf', count: 24, from: 30, to: 60, colour: 0x2e4e22, bark: 0x6a645a },
  },
  // Sekigahara: a valley ringed by forested mountains, pines about the field.
  sengoku: {
    keepOut: [13, 9], groundColour: 0x7d8a4a,
    // Each side's camp curtain stands this far (m) beyond the floor's end (render.js buildSengoku); trees keep off them.
    camps: 3.5,
    hills: { from: 30, to: 60, height: [3, 8], colour: 0x5f7040, character: 'forested' },
    mountains: [{ ring: true, from: 42, to: 70, height: [9, 18], colour: 0x6a7a88, forested: true }],
    trees: { kind: 'pine', count: 30, from: 19, to: 34, colour: 0x2a4430, bark: 0x4a3626 },
  },
};

/**
 * A place's scenery for the floor the fight has (`view.floor`, set by render.js
 * setPlace). On its own floor, the place's spec as it stands. On a wider one (a
 * battle map's, with room for a cavalry charge) the same land pushed back: the
 * ground nothing may stand on is the floor and `margin` m round it, and everything
 * beyond it (hills, mountains, trees) is `k` times as far, as high and as many, so
 * the backdrop looks as it did from the old edge and nothing stands in the fight.
 */
/** How many times as wide a floor is as the place's flat ground (1 on the place's own floor). */
export function floorScale(place, floor) {
  const spec = PLACE_SCENERY[place];
  if (!spec || !floor) return 1;
  return Math.max(1, (floor.halfX + 2) / spec.keepOut[0], (floor.halfZ + 2) / spec.keepOut[1]);
}

export function sceneryFor(place, floor) {
  const spec = PLACE_SCENERY[place];
  if (!spec || !floor) return spec;
  const margin = 2;
  const keepOut = [Math.max(spec.keepOut[0], floor.halfX + margin), Math.max(spec.keepOut[1], floor.halfZ + margin)];
  const k = floorScale(place, floor);
  if (k === 1) return spec;
  const pushed = (range) => ({ ...range, from: range.from * k, to: range.to * k });
  return {
    ...spec,
    keepOut,
    scale: k,
    avoid: spec.camps ? [-1, 1].map((side) => [side * (floor.halfX + spec.camps), 0, 9]) : undefined,
    hills: { ...pushed(spec.hills), height: spec.hills.height.map((height) => height * k) },
    mountains: spec.mountains.map((mountain) => (mountain.ring
      ? { ...pushed(mountain), height: mountain.height.map((height) => height * k) }
      : { ...mountain, distance: mountain.distance * k, height: mountain.height * k, radius: mountain.radius * k })),
    // (As many trees again for the wider ring they stand in, but no more than three times: they are instanced cards beyond 30 m.)
    trees: { ...pushed(spec.trees), count: Math.round(spec.trees.count * Math.min(3, k * k)) },
  };
}

const CURRENT = { id: 'current', label: 'Current (as built)', replaces: [] };
// The default: the photograph over generated foothills in the realistic looks; the classic cartoon look keeps its painted hills.
const DEFAULT_SCENERY = { id: 'default', label: 'Default for the look' };
// A place with an open-air description (env/config.js PLACE_ENV) is drawn from it in the realistic look: its own sky,
// land, grass and trees in place of the photograph and the foothills.
const sceneryForLook = (view, place) => (activeLook().id === 'toon' ? 'current' : envWanted(view, place) ? 'open-air' : 'photo-foothills');
// (Its two halves are function declarations, so this can name them whichever of the two modules is evaluated first.
// `litter` and `groundmarks` are the tufts, stones and painted tracks render.js tags for it: its own grass and worn earth stand in.)
const OPEN_AIR = { id: 'open-air', label: 'Open air (sky, land, grass, trees, weather: env/)', replaces: ['hills', 'mountains', 'trees', 'plants', 'litter', 'groundmarks', 'rainfall'], build: envBuild, buildSteps: envBuildSteps, apply: envApply };

const SCENERY_COMPOSITES = [
  // The pick: the photograph for the far mountains and sky, gentle generated hills in front of it, trees on them.
  { id: 'photo-foothills', label: 'Photo skyball + foothills + trees', parts: ['skyball-photo', 'foothills', 'trees-on-land'] },
];

/** Every variant: current, then each method's own, then the composites. */
export const SCENERY_VARIANTS = [DEFAULT_SCENERY, CURRENT, ...SKYBALL_VARIANTS, ...GENERATED_VARIANTS, ...TREE_VARIANTS, OPEN_AIR, ...SCENERY_COMPOSITES];

let sceneryInForce = 'default';

export const sceneryById = (id) => SCENERY_VARIANTS.find((variant) => variant.id === id);
export const activeScenery = () => sceneryInForce;

/** Choose a variant (it takes effect at the next applyScenery). Unknown ids fall back to current with a warning. */
export function setScenery(id) {
  if (!sceneryById(id)) {
    console.warn(`no scenery ${id}; the variants are ${SCENERY_VARIANTS.map((variant) => variant.id).join(', ')}`);
    id = 'default';
  }
  sceneryInForce = id;
  return id;
}

/** A variant's leaf parts: itself, or its parts' parts. */
function partsOf(variant) {
  if (!variant.parts) return [variant];
  return variant.parts.flatMap((id) => partsOf(sceneryById(id)));
}

/**
 * Show the variant in force in `place`: hide the current scenery it
 * replaces, build its groups once per place (cached on the place group),
 * hide any other variant's groups, then let each part adjust to the light.
 */
export function applyScenery(view, place) {
  runSteps(applyScenerySteps(view, place));
}

/** applyScenery in steps (a part with `buildSteps` built a step at a time: main.js loadInto), the same work in the same order. */
export function* applyScenerySteps(view, place) {
  const group = view.places?.[place];
  const spec = sceneryFor(place, view.floor);
  // The open air hands back what it took over (light probe, wind) before anything else is shown; it takes it again below if it is chosen.
  envLeave(view);
  if (!group) return;
  const chosen = sceneryInForce === 'default' ? sceneryForLook(view, place) : sceneryInForce;
  // A place that draws itself (env/config.js `own`) joins the open air whole: nothing of it is replaced, its ground
  // stays, and with the open air off it is shown exactly as it is built.
  const own = chosen === OPEN_AIR.id && envOwnDrawn(place);
  const parts = own ? [OPEN_AIR] : spec ? partsOf(sceneryById(chosen)) : [CURRENT];
  const replaced = new Set(own ? [] : parts.flatMap((part) => part.replaces ?? []));
  const wanted = new Set(parts.map((part) => part.id));
  group.traverse((object) => {
    if (object.userData.scenery) object.visible = !replaced.has(object.userData.scenery);
  });
  for (const child of group.children) {
    if (child.userData.sceneryVariant) child.visible = wanted.has(child.userData.sceneryVariant);
  }
  for (const part of parts) {
    if (!part.build) continue;
    let built = group.children.find((child) => child.userData.sceneryVariant === part.id);
    if (!built) {
      const made = { place, view, spec, rng: sceneryRandom(place, part.id) };
      built = part.buildSteps ? yield* part.buildSteps(made) : part.build(made);
      if (!built) continue;
      built.userData.sceneryVariant = part.id;
      group.add(built);
    }
    built.visible = true;
    part.apply?.({ place, view, spec, group: built });
  }
  applyGround(view, place, group, wanted.has(OPEN_AIR.id) && !own);
}

// ---- ground styles ---------------------------------------------------------
//
// A second axis, beside the scenery: how the ground near the fight is drawn.
// Every open-air place's own ground mesh is tagged userData.scenery = 'ground'
// in render.js. A style builds its group once per place (cached on the place
// group as userData.groundStyle) and, if hidesGround, hides the place's own
// ground meshes. 'default' is painted + living in the realistic looks and
// the place's own ground in the classic cartoon look. The fighting floor (PLACE_ARENAS) must stay flat at y = 0:
// the physics stands on it. Switched by __looks.ground(id).

/** What each place's ground is made of, for a style to draw in its own way. */
export const PLACE_GROUND = {
  meadow: { kind: 'grass', about: 'a village green in summer: grass, a worn track, wild flowers at the edges' },
  field: { kind: 'grass', about: 'open pasture churned by hooves down the middle' },
  plain: { kind: 'dry', about: 'the high plain of Mexico: dry bunch grass, volcanic grit and stones' },
  sengoku: { kind: 'trampled', about: 'autumn grass trampled to earth by armies, mud patches' },
  pearlRiver: { kind: 'grass', about: 'the hills north of Canton in late May: wet green grass worn through to red laterite earth' },
  mobei: { kind: 'dry', about: 'the edge of the Gobi: short sparse steppe grass on grey-brown gravel and grit' },
  catalaunian: { kind: 'grass', about: 'the plain of Champagne in summer: grass gone green-gold, hoof-churned where the horse rode' },
  sarhu: { kind: 'grass', about: 'the hills by the Hun River in April: last year\'s grass dead and brown, the ground thawing to mud where the armies met' },
  carrhae: { kind: 'dry', about: 'the plain below Harran in June: pale sand and gravel, camelthorn in low grey-green tufts' },
  colosseum: { kind: 'arena-sand', about: 'raked arena sand (harena), footprints, a few dark stains' },
  town: { kind: 'cobbles', about: 'a market square of worn cobbles, mud and straw in the joints' },
  coastFort: { kind: 'beach', about: 'a tropical beach before a brick fort: dry sand, wet sand at the tide line, shells' },
  hospitallerFort: { kind: 'dry', about: 'the dry ditch before a breach in limestone walls: pale stony earth, rubble, dry grass and scrub' },
  coastVillage: { kind: 'beach', about: 'a beach before a fishing village: sand, wet sand, nets, seaweed' },
  subway: { kind: 'subway', about: 'a New York subway platform: grimy concrete, gum, puddles under the leaks in the ceiling' },
  jiangnan: { kind: 'slabs', about: 'a water town square of granite slabs, grass and moss in the joints and at the edges, damp with the morning mist' },
  agincourt: { kind: 'trampled', about: 'fresh ploughland soaked by a night of rain: dark furrowed mud, stubble in what the plough missed' },
  lastgate: { kind: 'gate-mud', about: 'trodden wet earth before a castle gate, worn cobbles by the gate, rain standing in the hollows' },
  port: { kind: 'wet-concrete', about: 'a container quay at night in the rain: wet concrete, puddles reflecting the lamps, painted lines' },
};

const CURRENT_GROUND = { id: 'current', label: 'Current ground', hidesGround: false };
// The default: painted ground with the living layer on it in the realistic looks; the classic cartoon look keeps its flat painted ground.
const DEFAULT_GROUND = { id: 'default', label: 'Default for the look' };
// (Under the open air the ground is its land: the place's own ground mesh is hidden and nothing is laid in its place.)
const groundForLook = (openAir) => (activeLook().id === 'toon' ? 'current' : openAir ? OPEN_AIR_GROUND.id : 'painted-living');
const OPEN_AIR_GROUND = { id: 'ground-open-air', label: 'Open air (the land itself)', hidesGround: true };
const GROUND_COMPOSITES = [
  { id: 'painted-living', label: 'Painted ground + living ground', parts: ['ground-painted', 'ground-living'] },
];
export const GROUND_STYLES = [DEFAULT_GROUND, CURRENT_GROUND, ...PAINTED_GROUND, ...LIVING_GROUND, OPEN_AIR_GROUND, ...GROUND_COMPOSITES];
let groundInForce = 'default';
export const groundById = (id) => GROUND_STYLES.find((style) => style.id === id);
export const activeGround = () => groundInForce;

/** Choose a ground style (it takes effect at the next applyScenery). */
export function setGround(id) {
  if (!groundById(id)) {
    console.warn(`no ground style ${id}; the styles are ${GROUND_STYLES.map((style) => style.id).join(', ')}`);
    id = 'default';
  }
  groundInForce = id;
  return id;
}

function applyGround(view, place, group, openAir = false) {
  const info = PLACE_GROUND[place];
  const chosen = info ? groundById(groundInForce === 'default' ? groundForLook(openAir) : groundInForce) : CURRENT_GROUND;
  // A composite style is a list of styles laid one on another (a surface, then life on it).
  const styles = chosen.parts ? chosen.parts.map(groundById) : [chosen];
  const wanted = new Set(styles.map((style) => style.id));
  for (const child of group.children) if (child.userData.groundStyle) child.visible = wanted.has(child.userData.groundStyle);
  const grounds = [];
  group.traverse((object) => {
    if (object.userData.scenery === 'ground') grounds.push(object);
  });
  if (styles.some((style) => style.hidesGround)) for (const ground of grounds) ground.visible = false;
  for (const style of styles) {
    if (!style.build) continue;
    const context = { place, view, kind: info.kind, about: info.about, arena: view.floor ?? PLACE_ARENAS[place], scale: floorScale(place, view.floor), keepOut: PLACE_SCENERY[place] ? sceneryFor(place, view.floor).keepOut : null, grounds };
    let built = group.children.find((child) => child.userData.groundStyle === style.id);
    if (!built) {
      built = style.build({ ...context, rng: sceneryRandom(place, `ground:${style.id}`) });
      if (!built) continue;
      built.userData.groundStyle = style.id;
      group.add(built);
    }
    built.visible = true;
    style.apply?.({ ...context, group: built });
  }
}

/** A seeded generator per place and variant, so a variant draws the same land every time. */
export function sceneryRandom(place, id) {
  let seed = 2166136261;
  for (const char of `${place}:${id}`) seed = Math.imul(seed ^ char.charCodeAt(0), 16777619);
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
