// The fieldworks drawn (physics/fieldworks.js is what they are): the archers' stakes, a palisade of
// posts and rails, the edge of a wood, a ditch and its bank, mud and a stream's bed. Built from the
// arena's `works` (the same data the physics compiled), once per arena, into a group of its own over
// whatever place the battle is fought in; a stake the battle broke is laid over (updateWorksView).
// The ground stays at y = 0 where nothing is dug: a man sunk in the mud or wading the stream stands on
// the firm ground below it, and the mud's surface hides his legs as it should. A ditch is drawn as the
// ground of its own strip (its profile across, the bank above the field); the place it is fought in
// leaves that strip open (render.js buildCerignola).

/* global THREE */
import { reliefAt, softAt, worksOf } from './physics/fieldworks.js';
import { KWT_LOOKS, kwtCreate } from './levelmode/kitwater.js';
import { kwtMirror } from './levelmode/kitmirror.js';
import { BATTLE_WATER, worksWaters } from './levelmode/water.js';
import { storyLadders } from './story/ground/wallview.js';
import { storyProps, storyPropsTick } from './story/ground/props.js';
import { disposeMaterialTextures } from './toon.js';
import { PLACE_ENV } from './env/config.js';
import { mudMaps, mudSurface } from './mudview.js';

export const WORKS_VIEW = {
  // A daubed screen's mud (a palisade with `cover`): grey-brown dried clay.
  daub: 0x7d6a52,
  // A stake's shaft and its buried length (m), as fieldworks.js FIELDWORKS.stake's radius.
  stake: { radius: 0.04, buried: 0.4, bark: 0x6a5238, cut: 0xc8b48a },
  // A palisade: a post every `post` m (`radius`, `sunk` below ground), two rails lashed across them (`rails`, heights as shares of the wall's).
  palisade: { post: 1.15, radius: 0.07, rails: [0.45, 0.85], rail: 0.045, wood: 0x6e5a40, lashing: 0xb8a070 },
  // A wood's edge: trees in `rows` behind the line (outward, `depth` m between rows), one every `every` m along it, `scatter` m
  // off their places; trunk and crown sizes; undergrowth bushes along the line itself.
  wood: { rows: 3, depth: 2.2, every: 2.4, scatter: 0.9, trunk: [0.16, 0.26], height: [6, 10], crown: [2.2, 3.4], bark: 0x3e3226, leaves: [0x5a5a2a, 0x6a5a26, 0x4a5228, 0x7a5a24], bush: 0x4a4a26 },
  // Mud: wet plough-clay, puddles standing in the furrows; a stream's water over its silt.
  mud: { colour: [104, 82, 56], wet: [78, 60, 40], puddle: [128, 118, 100] },
  water: { colour: 0x5a6a62, opacity: 0.72, bank: 0x4a3c2c },
  // The film of water standing on mud (a soft place's `water`, m): its surface lies this far over the painted mud's, drawn as the castle's standing water is
  // (levelmode/kitwater.js, its 'mud' look): it rings round every foot and hoof that moves in it and trails a wake, and the splashes are brown.
  // Its rings are made only within `range` m of the camera (seventy men's would be a blur of them, and from a long way off a ring is a pixel); drops are clay-coloured.
  film: { mud: 0.008, range: 30, drops: 0x7a6a4e },
  // The quality the battle's water is drawn at (levelmode/quality.js's keys): no reflection of the scene, the rings at most the pool holds, every drop.
  waterQuality: { waterReflect: 0, ripples: BATTLE_WATER.ripples, waterDrops: 1 },
  // A ditch strip's ground: cells across and along it (m).
  ditch: { across: 0.2, along: 0.6, earth: 0x6a5238, cut: 0x4a3a28, grass: 0x6a7040 },
  // A ditch dug in haste whose line wanders (a ditch with `points`: Qi Jiguang's trench): the ground over the box round it
  // in cells of `cell` m, fresh spoil (`spoil`, lighter: turned-up subsoil drying) on the bank, the cut faces `cut`, the
  // trodden ground of its apron `trodden`; every cell's colour off by up to `mottle` of itself (clods, damp, stones),
  // and the surface `rough` m up or down (spade-cut earth is never smooth). `slabs`: the paving prised up to dig it,
  // stacked in heaps behind the bank, one every `every` m along it ([width, depth, thickness] of a slab, m).
  // A stone curtain wall (`kind` 'stone': The Last Gate's): `thick` m through, merlons `merlon` [wide, high] every `every` m along its top;
  // the courses painted on it (`course` m high, blocks `block` m long), its stone `colour` and mortar, and damp darkening its foot.
  // Weathered and wet: a grey-brown stone darkened by the rain, `streaks` of it run down the face, `moss` in the joints low down; its sheen (`rough`).
  // The same wall in a dry country's pale limestone (the Order's walls at Rhodes and Malta: render.js buildHospitallerFort), by place (`stoneLooks`).
  limestone: { thick: 0.7, merlon: [0.6, 0.65], every: 1.15, course: 0.4, block: [0.6, 1.2], colour: [214, 192, 146], mortar: [168, 150, 112], damp: 0.08, metres: 3.2, streaks: 20, moss: 0.02, rough: 0.88 },
  stoneLooks: { hospitallerFort: 'limestone' },
  stone: { thick: 0.7, merlon: [0.6, 0.65], every: 1.15, course: 0.42, block: [0.7, 1.2], colour: [84, 82, 76], mortar: [44, 43, 40], damp: 0.45, metres: 3.2, streaks: 70, moss: 0.5, rough: 0.78 },
  // A gatehouse over a gateway (works `gatehouse`): a tower either side `tower` m square, the arch's beam over the way, the
  // doors of oak standing open inside it (`door`: thickness, share of the gateway's height).
  gatehouse: { tower: 2.8, back: 2.4, arch: 1.1, door: [0.12, 0.95], oak: 0x4a3626, iron: 0x2a2a2c },
  rough: { cell: 0.15, spoil: 0x7a6044, cut: 0x47372a, trodden: 0x5e4a36, mottle: 0.18, rough: 0.025, slabs: { every: 3.4, size: [0.6, 0.4, 0.08], colour: 0x8c8c86 } },
};

/** A seeded generator (mulberry32), so a battle's woods and mud are drawn the same each time. */
function worksRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const worksLit = (color, options = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.92, ...options });

/** Put the works of `arena` in the view (null: none), building them the first time. */
export function showWorks(view, arena, place = null) {
  const spec = arena?.works ?? null;
  if (view.worksSpec === spec && view.worksPlace === place) return;
  if (view.works) {
    view.scene.remove(view.works.group);
    view.works.group.traverse((object) => {
      object.geometry?.dispose?.();
      object.userData.kwMirrorTarget?.dispose();
      for (const material of [].concat(object.material ?? [])) {
        disposeMaterialTextures(material);
        material.dispose?.();
      }
    });
  }
  view.works = null;
  view.worksSpec = spec;
  view.worksPlace = place;
  if (!spec) return;
  const works = worksOf(arena);
  const group = new THREE.Group();
  group.name = 'fieldworks';
  const random = worksRandom(works.stakes.length * 7919 + works.walls.length * 104729 + Math.round(arena.halfX * 31));
  // (A soft place drawn by the ground under it, `bare`: a puddle on the painted ground; only its water is drawn.)
  for (const area of works.soft) if (!area.bare) group.add(worksSoftGround(area, random));
  // Blood falling into its standing water clouds it (blooddye.js); the cloud spreads at most across the water.
  group.userData.bloodDyeWater = [worksBloodWater(works)];
  const water = worksStandingWater(view, works, group);
  // (A place that draws its own walls and banks, townkit/works.js, says so: `placeDraws`. The ladders and the rest are still drawn here.)
  if (!spec.placeDraws) for (const ditch of works.ditches) group.add(ditch.bends ? worksRoughDitch(works, ditch, random) : worksDitchStrip(works, ditch, place));
  // (In an open-air place the wood edges are the place's own trees, planted by env/index.js: env/trees.js envPlantWoodEdges.)
  const envDrawsWoods = Boolean(PLACE_ENV[place] && !PLACE_ENV[place].own);
  const stakes = worksStakeMeshes(works.stakes);
  group.add(stakes.group);
  if (!spec.placeDraws) for (const wall of works.walls) group.add(wall.kind === 'wood' ? (envDrawsWoods ? new THREE.Group() : worksWoodEdge(wall, random, arena)) : wall.kind === 'stone' ? worksStoneWall(wall, WORKS_VIEW.stoneLooks[place] ?? 'stone') : worksPalisade(wall));
  if (spec.gatehouse) group.add(worksGatehouse(spec.gatehouse));
  if (spec.breach) group.add(worksBreach(spec.breach, WORKS_VIEW.stoneLooks[place] ?? 'stone'));
  // Siege ladders at the gaps of a wall to storm (story mode: story/ground/walls.js).
  if (spec.ladders?.length) group.add(storyLadders(works, spec.ladders));
  // A story scene's set pieces (story/ground/props.js: a flagpole, lanterns, a house front …).
  const props = spec.props?.length ? storyProps(spec.props) : null;
  if (props) group.add(props);
  view.scene.add(group);
  view.works = { group, stakes, broken: 0, water, waterAt: -Infinity, props };
}

/** Each frame: the water rung by the men and horses wading in it, and the stakes the battle has broken lie over. */
export function updateWorksView(view, world) {
  if (view.works?.props) storyPropsTick(view.works.props, performance.now() / 1000);
  const water = view.works?.water;
  if (water && world) {
    // (A battle begun again, its clock back at nought: the rings of the one before are forgotten.)
    if (world.time < view.works.waterAt) {
      water.pool.list.length = 0;
      water.drops.length = 0;
    }
    water.update(world, world.time, Math.max(0, world.time - view.works.waterAt), new Map(), WORKS_VIEW.waterQuality);
    view.works.waterAt = world.time;
  }
  const broken = world?.worksState?.broken;
  if (!view.works || !broken || broken.size === view.works.broken) return;
  view.works.broken = broken.size;
  const { mesh, stakes } = view.works.stakes;
  const matrix = new THREE.Matrix4();
  stakes.forEach((stake, index) => {
    worksStakeMatrix(stake, broken.has(stake.id), matrix);
    mesh.setMatrixAt(index, matrix);
  });
  mesh.instanceMatrix.needsUpdate = true;
}

// ---- Standing water ----

/**
 * The water standing on the works' soft places that have `water` over them (Agincourt's field after the night's rain): one sheet over each, a few cm over the
 * painted mud (its furrows seen through it), in kitwater.js's hands: the surface that rings and trails wakes where men and horses wade, the sky in it (the steel's
 * environment: a battlefield's one reflection, taken once), the splashes. Returns its controller (`update` each frame: updateWorksView), or null when nothing is wet.
 * The physics is the soft ground's own (fieldworks.js: the water is over the feet as the mud is, and as the cesspool's is over a man's in the castle).
 */
function worksStandingWater(view, works, group) {
  const spec = WORKS_VIEW.film;
  const decor = worksWaters(works, spec.mud);
  if (!decor.length) return null;
  const camera = new THREE.Vector3();
  const water = kwtCreate({ sections: [{ id: 'field', decor }] }, {
    ripples: BATTLE_WATER.ripples, config: BATTLE_WATER, horses: true, range: spec.range, drops: spec.drops,
    near: () => view.camera?.getWorldPosition(camera).toArray() ?? null,
  });
  const holder = new THREE.Group();
  holder.name = 'standing-water';
  water.addSection('field', water.waters, holder);
  holder.traverse((object) => {
    if (!object.material) return;
    // (A look with a mirror: kitmirror.js draws what stands over it into it.)
    if (object.material.userData.kwMirror) kwtMirror(object, KWT_LOOKS.mud.mirror);
    // The grey sky lies in it (the one reflection of the battlefield, taken in render.js for the steel and the wet ground); no cube map of the scene is taken here.
    object.material.envMap = view.steelEnv ?? null;
    object.material.needsUpdate = true;
  });
  group.add(holder, water.group);
  return water;
}

// ---- Stakes ----

const WORKS_UP = new THREE.Vector3(0, 1, 0);

/** A stake's place: from below its foot (buried) to its point; broken, lying flat along the ground toward its point. */
function worksStakeMatrix(stake, broken, matrix) {
  const spec = WORKS_VIEW.stake;
  const foot = new THREE.Vector3(stake.foot[0], 0, stake.foot[1]);
  const tip = broken ? new THREE.Vector3(stake.tip[0] + (stake.tip[0] - stake.foot[0]) * 0.4, spec.radius, stake.tip[2]) : new THREE.Vector3(...stake.tip);
  const axis = tip.clone().sub(foot);
  const length = axis.length();
  axis.normalize();
  const start = broken ? foot.clone().setY(spec.radius) : foot.clone().addScaledVector(axis, -spec.buried / Math.max(0.3, axis.y));
  const total = start.distanceTo(tip);
  const quaternion = new THREE.Quaternion().setFromUnitVectors(WORKS_UP, axis);
  matrix.compose(start.clone().addScaledVector(axis, total / 2), quaternion, new THREE.Vector3(1, total, 1));
  void length;
  return matrix;
}

function worksStakeMeshes(stakes) {
  const spec = WORKS_VIEW.stake;
  const group = new THREE.Group();
  if (!stakes.length) return { group, mesh: null, stakes };
  // A unit shaft, one long, its last tenth sharpened to the point (the pale cut wood).
  const shaft = new THREE.CylinderGeometry(spec.radius * 0.9, spec.radius, 0.9, 6);
  shaft.translate(0, -0.05, 0);
  const point = new THREE.ConeGeometry(spec.radius * 0.9, 0.1, 6);
  point.translate(0, 0.45, 0);
  const colours = [];
  const merged = worksMerge([[shaft, spec.bark], [point, spec.cut]], colours);
  const mesh = new THREE.InstancedMesh(merged, worksLit(0xffffff, { vertexColors: true }), stakes.length);
  const matrix = new THREE.Matrix4();
  stakes.forEach((stake, index) => mesh.setMatrixAt(index, worksStakeMatrix(stake, false, matrix)));
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);
  return { group, mesh, stakes };
}

/** Geometries joined into one, each painted its colour per vertex. */
function worksMerge(parts) {
  const positions = [];
  const normals = [];
  const colours = [];
  const indices = [];
  let offset = 0;
  const colour = new THREE.Color();
  for (const [geometry, hex] of parts) {
    const flat = geometry.index ? geometry.toNonIndexed() : geometry;
    const position = flat.attributes.position;
    flat.computeVertexNormals();
    colour.set(hex);
    for (let i = 0; i < position.count; i += 1) {
      positions.push(position.getX(i), position.getY(i), position.getZ(i));
      normals.push(flat.attributes.normal.getX(i), flat.attributes.normal.getY(i), flat.attributes.normal.getZ(i));
      colours.push(colour.r, colour.g, colour.b);
      indices.push(offset + i);
    }
    offset += position.count;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
  geometry.setIndex(indices);
  return geometry;
}

// ---- Walls: a palisade, a wood's edge ----

/** A palisade stretch: posts and two lashed rails. */
function worksPalisade(wall) {
  const spec = WORKS_VIEW.palisade;
  const group = new THREE.Group();
  const count = Math.max(2, Math.round(wall.length / spec.post) + 1);
  const post = new THREE.CylinderGeometry(spec.radius * 0.85, spec.radius, wall.height + 0.12, 7);
  const posts = new THREE.InstancedMesh(post, worksLit(spec.wood), count);
  const matrix = new THREE.Matrix4();
  const quaternion = new THREE.Quaternion();
  for (let k = 0; k < count; k += 1) {
    const t = (k / (count - 1)) * wall.length;
    // Posts cut to a point and leaning a little, as they were driven.
    quaternion.setFromEuler(new THREE.Euler(((k * 37) % 7 - 3) * 0.012, 0, ((k * 53) % 5 - 2) * 0.015));
    matrix.compose(new THREE.Vector3(wall.a[0] + wall.u[0] * t, (wall.height + 0.12) / 2 - 0.06, wall.a[1] + wall.u[1] * t), quaternion, new THREE.Vector3(1, 1, 1));
    posts.setMatrixAt(k, matrix);
  }
  posts.castShadow = true;
  posts.receiveShadow = true;
  group.add(posts);
  const angle = Math.atan2(wall.u[0], wall.u[1]);
  for (const share of spec.rails) {
    const rail = new THREE.Mesh(new THREE.CylinderGeometry(spec.rail, spec.rail, wall.length + 0.3, 6), worksLit(spec.wood));
    rail.rotation.x = Math.PI / 2;
    const holder = new THREE.Group();
    holder.add(rail);
    holder.rotation.y = angle;
    holder.position.set(wall.a[0] + wall.u[0] * wall.length / 2, wall.height * share, wall.a[1] + wall.u[1] * wall.length / 2);
    rail.castShadow = true;
    group.add(holder);
  }
  // A screen plastered over it (`cover`: the Hun River camp's sorghum stalks daubed with mud, physics/cover.js): a mud face
  // over the posts, as thick as the screen is.
  if (wall.cover) {
    const face = new THREE.Mesh(new THREE.BoxGeometry(wall.cover.thick, wall.height, wall.length), worksLit(WORKS_VIEW.daub));
    face.rotation.y = angle;
    face.position.set(wall.a[0] + wall.u[0] * wall.length / 2, wall.height / 2, wall.a[1] + wall.u[1] * wall.length / 2);
    face.castShadow = true;
    face.receiveShadow = true;
    group.add(face);
  }
  return group;
}

/** Where the works' standing water is, for the blood: (x, z) → { wet, reach } in a soft place with water over it, else null. */
function worksBloodWater(works) {
  const wet = works.soft.filter((area) => area.water > 0);
  return (x, z) => {
    if (!wet.length) return null;
    const soft = softAt({ soft: wet }, x, z);
    if (!soft) return null;
    return { wet: soft.share, reach: Math.min(3, 0.5 * Math.min(soft.area.x[1] - soft.area.x[0], soft.area.z[1] - soft.area.z[0])) };
  };
}

// ---- Stone: a curtain wall and a gatehouse (The Last Gate) ----

const stoneCanvases = new Map();

/** The stone's face (`look`: WORKS_VIEW.stone, .limestone), painted once: courses of blocks, each its own shade, the mortar between, damp at the foot. */
function stoneFace(look = 'stone') {
  if (stoneCanvases.has(look)) return stoneCanvases.get(look);
  const spec = WORKS_VIEW[look];
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const g = canvas.getContext('2d');
  const random = worksRandom(4271);
  const rgb = ([r, gg, b], shade = 1) => `rgb(${Math.round(r * shade)},${Math.round(gg * shade)},${Math.round(b * shade)})`;
  g.fillStyle = rgb(spec.mortar);
  g.fillRect(0, 0, size, size);
  // The canvas is `metres` m square: courses of `course` m.
  const px = size / spec.metres;
  const courses = Math.round(spec.metres / spec.course);
  const high = size / courses;
  for (let row = 0; row < courses; row += 1) {
    let x = -random() * spec.block[1] * px;
    while (x < size) {
      const long = (spec.block[0] + random() * (spec.block[1] - spec.block[0])) * px;
      g.fillStyle = rgb(spec.colour, 0.78 + random() * 0.32);
      g.fillRect(x + 2, row * high + 2, long - 4, high - 4);
      // Weathering: a few darker flecks on each block.
      for (let fleck = 0; fleck < 6; fleck += 1) {
        g.fillStyle = `rgba(40,38,34,${0.08 + random() * 0.12})`;
        g.fillRect(x + random() * long, row * high + random() * high, 2 + random() * 6, 1 + random() * 3);
      }
      x += long;
    }
  }
  // Rain run down the face from the joints: dark streaks.
  for (let streak = 0; streak < spec.streaks; streak += 1) {
    const x = random() * size;
    const top = random() * size * 0.6;
    const run = g.createLinearGradient(0, top, 0, top + size * (0.2 + random() * 0.5));
    run.addColorStop(0, `rgba(24,24,22,${0.18 + random() * 0.2})`);
    run.addColorStop(1, 'rgba(24,24,22,0)');
    g.fillStyle = run;
    g.fillRect(x, top, 1.5 + random() * 3, size);
  }
  // Moss in the joints of the lower courses.
  for (let tuft = 0; tuft < 260; tuft += 1) {
    const y = size * (1 - spec.moss * Math.pow(random(), 1.6));
    g.fillStyle = `rgba(${48 + random() * 20},${62 + random() * 22},${30 + random() * 14},${0.25 + random() * 0.35})`;
    g.fillRect(random() * size, y, 2 + random() * 7, 1 + random() * 3);
  }
  // Damp rising from the foot of the wall (the bottom of the canvas is the wall's foot).
  const damp = g.createLinearGradient(0, size, 0, size * (1 - spec.damp));
  damp.addColorStop(0, 'rgba(36,40,30,0.55)');
  damp.addColorStop(1, 'rgba(36,40,30,0)');
  g.fillStyle = damp;
  g.fillRect(0, 0, size, size);
  stoneCanvases.set(look, canvas);
  return canvas;
}

const stoneBumps = new Map();

/** The face's relief as a normal map: the painted shade as height (the mortar sunk, each block's face uneven), by its slope. */
function stoneNormal(look = 'stone') {
  if (stoneBumps.has(look)) return stoneBumps.get(look);
  const face = stoneFace(look);
  const size = face.width;
  const pixels = face.getContext('2d').getImageData(0, 0, size, size).data;
  const height = (x, y) => {
    const at = (((y + size) % size) * size + ((x + size) % size)) * 4;
    return (pixels[at] + pixels[at + 1] + pixels[at + 2]) / 765;
  };
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const g = canvas.getContext('2d');
  const out = g.createImageData(size, size);
  const strength = 3;
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const dx = (height(x + 1, y) - height(x - 1, y)) * strength;
      const dy = (height(x, y + 1) - height(x, y - 1)) * strength;
      const length = Math.hypot(dx, dy, 1);
      const at = (y * size + x) * 4;
      out.data[at] = Math.round((0.5 - dx / length / 2) * 255);
      out.data[at + 1] = Math.round((0.5 + dy / length / 2) * 255);
      out.data[at + 2] = Math.round((0.5 + 0.5 / length) * 255);
      out.data[at + 3] = 255;
    }
  }
  g.putImageData(out, 0, 0);
  stoneBumps.set(look, canvas);
  return canvas;
}

/** The stone's material for a face `wide` × `high` m (the painted courses kept to their size in metres). */
function stoneLit(wide, high, look = 'stone') {
  const metres = WORKS_VIEW[look].metres;
  const map = new THREE.CanvasTexture(stoneFace(look));
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(Math.max(0.25, wide / metres), Math.max(0.25, high / metres));
  if ('colorSpace' in map) map.colorSpace = THREE.SRGBColorSpace;
  const normalMap = new THREE.CanvasTexture(stoneNormal(look));
  normalMap.wrapS = normalMap.wrapT = THREE.RepeatWrapping;
  normalMap.repeat.copy(map.repeat);
  return worksLit(0xffffff, { map, normalMap, normalScale: new THREE.Vector2(1.2, 1.2), roughness: WORKS_VIEW[look].rough });
}

let oakCanvas = null;

/** Old oak boards for the gate's doors: vertical planks, the grain, dark seams, rain-greyed. */
function worksOak(wide, high) {
  if (!oakCanvas) {
    const size = 256;
    oakCanvas = document.createElement('canvas');
    oakCanvas.width = oakCanvas.height = size;
    const g = oakCanvas.getContext('2d');
    const random = worksRandom(9133);
    const planks = 6;
    for (let plank = 0; plank < planks; plank += 1) {
      const x = (plank / planks) * size;
      const shade = 0.8 + random() * 0.3;
      g.fillStyle = `rgb(${Math.round(74 * shade)},${Math.round(56 * shade)},${Math.round(40 * shade)})`;
      g.fillRect(x, 0, size / planks, size);
      for (let line = 0; line < 30; line += 1) {
        g.fillStyle = `rgba(30,22,16,${0.08 + random() * 0.18})`;
        g.fillRect(x + random() * (size / planks), 0, 1, size);
      }
      g.fillStyle = 'rgba(16,12,10,0.8)';
      g.fillRect(x, 0, 2, size);
    }
    const grey = g.createLinearGradient(0, 0, 0, size);
    grey.addColorStop(0, 'rgba(120,124,124,0.18)');
    grey.addColorStop(1, 'rgba(30,30,26,0.25)');
    g.fillStyle = grey;
    g.fillRect(0, 0, size, size);
  }
  const map = new THREE.CanvasTexture(oakCanvas);
  if ('colorSpace' in map) map.colorSpace = THREE.SRGBColorSpace;
  void wide;
  void high;
  return worksLit(0xffffff, { map, roughness: 0.8 });
}

/** A block of stone from (x0, z0) to (x1, z1) on the floor, `high` m tall, standing on `base` m. */
function stoneBlock(x0, z0, x1, z1, high, base = 0) {
  const wide = Math.abs(x1 - x0);
  const deep = Math.abs(z1 - z0);
  const block = new THREE.Mesh(new THREE.BoxGeometry(wide, high, deep), stoneLit(Math.max(wide, deep), high));
  block.position.set((x0 + x1) / 2, base + high / 2, (z0 + z1) / 2);
  block.castShadow = true;
  block.receiveShadow = true;
  return block;
}

/** Merlons along a line from `a` to `b` ([x, z]) on a top at `top` m: the crenellation, one instanced mesh. */
function stoneMerlons(a, b, top, thick, look = 'stone') {
  const spec = WORKS_VIEW[look];
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const count = Math.max(1, Math.floor(length / spec.every));
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(spec.merlon[0], spec.merlon[1], thick), stoneLit(spec.merlon[0], spec.merlon[1], look), count);
  const matrix = new THREE.Matrix4();
  const turn = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.atan2(b[0] - a[0], b[1] - a[1]) + Math.PI / 2, 0));
  for (let k = 0; k < count; k += 1) {
    const t = ((k + 0.5) / count) * length;
    matrix.compose(new THREE.Vector3(a[0] + ((b[0] - a[0]) * t) / length, top + spec.merlon[1] / 2, a[1] + ((b[1] - a[1]) * t) / length), turn, new THREE.Vector3(1, 1, 1));
    mesh.setMatrixAt(k, matrix);
  }
  mesh.castShadow = true;
  return mesh;
}

/** The stone's material for geometry whose UVs run in metres (an extruded profile's): the courses kept to their size. */
function stoneLitMetres(look = 'stone') {
  const material = stoneLit(WORKS_VIEW[look].metres, WORKS_VIEW[look].metres, look);
  material.map.repeat.set(1 / WORKS_VIEW[look].metres, 1 / WORKS_VIEW[look].metres);
  material.normalMap.repeat.copy(material.map.repeat);
  return material;
}

/**
 * A breach's broken ends (the works' `breach`: scenarios.js breachWorks): the curtain either side of the gap as thick as it
 * is (`thick` m back from its face at `x`) on its battered foot, out to `out` either way; its end stepped down where the guns
 * and the mines brought it down, the blocks thrown down from it heaped against the end and spilt into the gap and out over
 * the ditch, low enough to step over (drawn only: the physics has the stub's outline).
 */
function worksBreach(breach, look = 'stone') {
  const { x, gap, height, thick, out } = breach;
  const group = new THREE.Group();
  const material = stoneLitMetres(look);
  const random = worksRandom(Math.round(gap * 1000 + height * 37));
  const piece = (z0, z1, high, talus) => {
    const shape = new THREE.Shape();
    shape.moveTo(x + talus[0], 0);
    shape.lineTo(x, Math.min(talus[1], high));
    shape.lineTo(x, high);
    shape.lineTo(x - thick, high);
    shape.lineTo(x - thick, 0);
    shape.lineTo(x + talus[0], 0);
    const geometry = new THREE.ExtrudeGeometry(shape, { depth: Math.abs(z1 - z0), bevelEnabled: false });
    geometry.translate(0, 0, Math.min(z0, z1));
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  };
  const blocks = [];
  const end = gap / 2;
  for (const sign of [1, -1]) {
    const along = (from, to) => [sign * from, sign * to];
    // The standing stub, then the end broken down in two ragged steps to the gap.
    group.add(piece(...along(end + 1.9, out), height, [0.45, 1.3]));
    group.add(piece(...along(end + 0.9, end + 1.9), height * 0.66, [0.45, 1.3]));
    group.add(piece(...along(end, end + 0.9), height * 0.34, [0.45, 1.2]));
    // Loose blocks along the broken tops (the courses torn up), and a few hanging over the step's edge.
    for (let k = 0; k < 9; k += 1) {
      const z = end + 0.2 + random() * 2.6;
      const top = z > end + 1.9 ? height : z > end + 0.9 ? height * 0.66 : height * 0.34;
      blocks.push([x - random() * thick, top + 0.1, sign * z, 0.45 + random() * 0.5]);
    }
    // The heap against the end: high at the foot of the stub, sloping down into the gap and out over the ditch.
    for (let k = 0; k < 70; k += 1) {
      const into = random() ** 1.6 * 1.6;
      const across = x - thick + random() * (thick + 2.6);
      const slope = Math.max(0, 1 - into / 1.7) * Math.max(0.15, 1 - Math.max(0, across - x) / 2.8);
      blocks.push([across, slope * height * 0.2 * random(), sign * (end - into + 0.3), 0.3 + random() * 0.6 * slope + 0.1]);
    }
  }
  const block = new THREE.DodecahedronGeometry(0.5, 0);
  block.scale(1.25, 0.7, 1);
  const rubble = new THREE.InstancedMesh(block, material, blocks.length);
  const at = new THREE.Object3D();
  blocks.forEach(([bx, by, bz, size], index) => {
    at.position.set(bx, by + size * 0.25, bz);
    at.rotation.set(random() * 0.7, random() * 6.3, random() * 0.7);
    at.scale.setScalar(size);
    at.updateMatrix();
    rubble.setMatrixAt(index, at.matrix);
  });
  rubble.castShadow = true;
  rubble.receiveShadow = true;
  group.add(rubble);
  return group;
}

/** A stone curtain wall along a wall's line: `thick` m through, its height, crenellated along the top. */
function worksStoneWall(wall, look = 'stone') {
  const spec = WORKS_VIEW[look];
  const group = new THREE.Group();
  const half = spec.thick / 2;
  // Across the line (its normal), half the thickness either side.
  const n = [-wall.u[1] * half, wall.u[0] * half];
  const body = new THREE.Mesh(new THREE.BoxGeometry(wall.length, wall.height, spec.thick), stoneLit(wall.length, wall.height, look));
  body.position.set(wall.a[0] + (wall.u[0] * wall.length) / 2, wall.height / 2, wall.a[1] + (wall.u[1] * wall.length) / 2);
  body.rotation.y = -Math.atan2(wall.u[1], wall.u[0]);
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);
  // Merlons on the outer and the inner edge of the walk along the top.
  const edge = (sign) => stoneMerlons([wall.a[0] + n[0] * sign * 0.7, wall.a[1] + n[1] * sign * 0.7], [wall.b[0] + n[0] * sign * 0.7, wall.b[1] + n[1] * sign * 0.7], wall.height, spec.thick * 0.3, look);
  group.add(edge(1), edge(-1));
  return group;
}

/**
 * A gatehouse over a gateway in a wall along z at `x` (works `gatehouse`: open |z| < halfWidth): a tower either side
 * (out from the wall's line by a little, back into the courtyard by more), the arch's beam over the way, the doors standing
 * open against the towers. Drawn only: the physics has the wall and its gap.
 */
function worksGatehouse(gate) {
  const spec = WORKS_VIEW.gatehouse;
  const group = new THREE.Group();
  const front = gate.x + WORKS_VIEW.stone.thick / 2;
  for (const sign of [1, -1]) {
    const inner = sign * gate.halfWidth;
    const outer = sign * (gate.halfWidth + spec.tower);
    group.add(stoneBlock(front, inner, front - spec.back - spec.tower * 0.5, outer, gate.height));
    const merlonX = front - 0.15;
    group.add(stoneMerlons([merlonX, inner], [merlonX, outer], gate.height, 0.3));
    // The door leaf, swung back against the tower's inner face; its iron straps.
    const [thick, share] = spec.door;
    const high = (gate.wall + 0.2) * share;
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(gate.halfWidth * 0.95, high, thick), worksOak(gate.halfWidth * 0.95, high));
    leaf.position.set(gate.x - WORKS_VIEW.stone.thick / 2 - (gate.halfWidth * 0.95) / 2, high / 2, inner - sign * (thick / 2 + 0.02));
    leaf.castShadow = true;
    group.add(leaf);
    for (const at of [0.2, 0.5, 0.8]) {
      const strap = new THREE.Mesh(new THREE.BoxGeometry(gate.halfWidth * 0.95, 0.08, thick + 0.02), worksLit(spec.iron, { metalness: 0.5, roughness: 0.6 }));
      strap.position.set(leaf.position.x, high * at, leaf.position.z);
      group.add(strap);
    }
  }
  // The beam of the arch over the way, at the wall's height, and the wall walk above it carried across.
  group.add(stoneBlock(front, -gate.halfWidth, gate.x - WORKS_VIEW.stone.thick / 2, gate.halfWidth, spec.arch, gate.wall + 0.2));
  group.add(stoneMerlons([front - 0.15, -gate.halfWidth], [front - 0.15, gate.halfWidth], gate.wall + 0.2 + spec.arch, 0.3));
  return group;
}

/** A wood's edge: undergrowth along the line, trees in rows behind it, away from the field (`arena` middle). */
function worksWoodEdge(wall, random, arena) {
  const spec = WORKS_VIEW.wood;
  const group = new THREE.Group();
  // Outward: the side of the line away from the middle of the field.
  const mid = [(wall.a[0] + wall.b[0]) / 2, (wall.a[1] + wall.b[1]) / 2];
  let out = [-wall.u[1], wall.u[0]];
  if (out[0] * -mid[0] + out[1] * -mid[1] > 0) out = [-out[0], -out[1]];
  const trees = [];
  for (let row = 0; row < spec.rows; row += 1) {
    for (let t = random() * spec.every; t < wall.length; t += spec.every * (0.8 + random() * 0.4)) {
      const back = 0.6 + row * spec.depth + random() * spec.scatter;
      trees.push([wall.a[0] + wall.u[0] * t + out[0] * back + (random() - 0.5) * spec.scatter, wall.a[1] + wall.u[1] * t + out[1] * back]);
    }
  }
  const trunk = new THREE.CylinderGeometry(0.7, 1, 1, 6);
  trunk.translate(0, 0.5, 0);
  const crown = new THREE.IcosahedronGeometry(1, 1);
  const trunks = new THREE.InstancedMesh(trunk, worksLit(spec.bark), trees.length);
  const crowns = new THREE.InstancedMesh(crown, worksLit(0xffffff, { flatShading: true }), trees.length * 2);
  const matrix = new THREE.Matrix4();
  const colour = new THREE.Color();
  trees.forEach(([x, z], index) => {
    const height = spec.height[0] + random() * (spec.height[1] - spec.height[0]);
    const thick = spec.trunk[0] + random() * (spec.trunk[1] - spec.trunk[0]);
    matrix.compose(new THREE.Vector3(x, 0, z), new THREE.Quaternion(), new THREE.Vector3(thick, height * 0.75, thick));
    trunks.setMatrixAt(index, matrix);
    for (let k = 0; k < 2; k += 1) {
      const size = spec.crown[0] + random() * (spec.crown[1] - spec.crown[0]);
      matrix.compose(new THREE.Vector3(x + (random() - 0.5), height * (0.7 + k * 0.18), z + (random() - 0.5)), new THREE.Quaternion().setFromEuler(new THREE.Euler(random(), random(), random())), new THREE.Vector3(size, size * 0.85, size));
      crowns.setMatrixAt(index * 2 + k, matrix);
      // Autumn: the leaves turning, olive to brown.
      crowns.setColorAt(index * 2 + k, colour.set(spec.leaves[Math.floor(random() * spec.leaves.length)]));
    }
  });
  trunks.castShadow = crowns.castShadow = true;
  crowns.receiveShadow = true;
  group.add(trunks, crowns);
  // Undergrowth: bushes along the line itself (brambles and hazel: what stops a horse).
  const bush = new THREE.IcosahedronGeometry(1, 0);
  const count = Math.ceil(wall.length / 0.9);
  const bushes = new THREE.InstancedMesh(bush, worksLit(spec.bush, { flatShading: true }), count);
  for (let k = 0; k < count; k += 1) {
    const t = k * 0.9 + random() * 0.4;
    const back = 0.3 + random() * 0.9;
    const size = 0.6 + random() * 0.7;
    matrix.compose(new THREE.Vector3(wall.a[0] + wall.u[0] * t + out[0] * back, size * 0.45, wall.a[1] + wall.u[1] * t + out[1] * back), new THREE.Quaternion(), new THREE.Vector3(size, size * 0.8, size));
    bushes.setMatrixAt(k, matrix);
  }
  bushes.castShadow = true;
  group.add(bushes);
  void arena;
  return group;
}

// ---- The ground: soft places and ditches ----

/** A soft place: mud (painted wet clay, the furrows and puddles) or a stream (water over a muddy bed between low banks). */
function worksSoftGround(area, random) {
  const width = area.x[1] - area.x[0];
  const depth = area.z[1] - area.z[0];
  const group = new THREE.Group();
  const centre = [(area.x[0] + area.x[1]) / 2, (area.z[0] + area.z[1]) / 2];
  if (area.surface === 'water') {
    const spec = WORKS_VIEW.water;
    const bed = new THREE.Mesh(new THREE.PlaneGeometry(width + 1.2, depth), worksLit(spec.bank, { roughness: 0.6 }));
    bed.rotation.x = -Math.PI / 2;
    bed.position.set(centre[0], 0.006, centre[1]);
    bed.receiveShadow = true;
    const water = new THREE.Mesh(new THREE.PlaneGeometry(width - 0.4, depth), worksLit(spec.colour, { roughness: 0.15, metalness: 0.1, transparent: true, opacity: spec.opacity }));
    water.material.userData.reflects = 0.6;
    water.rotation.x = -Math.PI / 2;
    water.position.set(centre[0], 0.02, centre[1]);
    water.receiveShadow = true;
    group.add(bed, water);
    return group;
  }
  // Mud: the ground itself, shaped and mapped (mudview.js), the standing water lying in its hollows.
  if (area.surface === 'mud') {
    group.add(mudSurface(area, WORKS_VIEW.film.mud, mudMaps()));
    return group;
  }
  const spec = WORKS_VIEW.mud;
  const pixels = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = pixels;
  const g = canvas.getContext('2d');
  g.fillStyle = `rgb(${spec.colour.join(',')})`;
  g.fillRect(0, 0, pixels, pixels);
  // Furrows across the field (the plough ran along it), churned, and the wet in them.
  for (let row = 0; row < 90; row += 1) {
    const y = (row / 90) * pixels;
    g.fillStyle = `rgba(${spec.wet.join(',')},${0.35 + random() * 0.3})`;
    g.fillRect(0, y, pixels, 3 + random() * 3);
  }
  for (let k = 0; k < 9000; k += 1) {
    const shade = random();
    g.fillStyle = `rgba(${40 + shade * 60},${32 + shade * 44},${22 + shade * 30},${0.2 + random() * 0.3})`;
    g.fillRect(random() * pixels, random() * pixels, 2 + random() * 6, 1 + random() * 3);
  }
  for (let k = 0; k < 30; k += 1) {
    g.fillStyle = `rgba(${spec.puddle.join(',')},${0.15 + random() * 0.2})`;
    g.beginPath();
    g.ellipse(random() * pixels, random() * pixels, 6 + random() * 30, 3 + random() * 9, 0, 0, Math.PI * 2);
    g.fill();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(width / 12, depth / 12);
  const mud = new THREE.Mesh(new THREE.PlaneGeometry(width, depth), worksLit(0xffffff, { map: texture, roughness: 0.75 }));
  mud.material.userData.reflects = 0.08;
  mud.rotation.x = -Math.PI / 2;
  mud.position.set(centre[0], 0.008, centre[1]);
  mud.receiveShadow = true;
  group.add(mud);
  return group;
}

/** A ditch's strip of ground: its profile across, along its whole length, the cut faces darker, the bank's top grassed. */
function worksDitchStrip(works, ditch, place = null) {
  // (Dug through land the open air draws, env/config.js PLACE_ENV: the spoil thrown up is that land's own soil, bare
  // on the bank's top as on its faces, a ditch dug for the battle having had no time to grass over; the cut faces
  // are the soil where it is damp and out of the light.)
  const land = PLACE_ENV[place] && !PLACE_ENV[place].own ? PLACE_ENV[place].ground : null;
  const soil = land ? new THREE.Color(land.soil) : null;
  const spec = land ? { ...WORKS_VIEW.ditch, grass: soil.clone().multiplyScalar(0.9).getHex(), earth: land.soil, cut: soil.clone().multiplyScalar(0.6).getHex() } : WORKS_VIEW.ditch;
  const from = ditch.profile[0][0];
  const to = ditch.profile[ditch.profile.length - 1][0];
  const across = Math.max(2, Math.ceil((to - from) / spec.across));
  const along = Math.max(2, Math.ceil(ditch.length / spec.along));
  const positions = [];
  const colours = [];
  const colour = new THREE.Color();
  for (let j = 0; j <= along; j += 1) {
    for (let i = 0; i <= across; i += 1) {
      const offset = from + ((to - from) * i) / across;
      const t = (ditch.length * j) / along;
      const x = ditch.from[0] + ditch.u[0] * t + ditch.left[0] * offset;
      const z = ditch.from[1] + ditch.u[1] * t + ditch.left[1] * offset;
      const y = reliefAt(works, x, z);
      positions.push(x, y + 0.004, z);
      colour.set(y > 0.45 ? spec.grass : y < -0.3 ? spec.cut : spec.earth);
      colours.push(colour.r, colour.g, colour.b);
    }
  }
  const indices = [];
  for (let j = 0; j < along; j += 1) {
    for (let i = 0; i < across; i += 1) {
      const a = j * (across + 1) + i;
      const b = a + 1;
      const c = a + across + 1;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, worksLit(0xffffff, { vertexColors: true, side: THREE.DoubleSide }));
  mesh.receiveShadow = true;
  mesh.castShadow = true;
  return mesh;
}

/**
 * A ditch dug in haste, its line wandering (a ditch with `points`): the ground over the whole box round it (the strip
 * the place leaves unpaved, render.js ditchStrips), from the line's first point to its last, its height the relief's;
 * the colours of fresh-dug earth mottled cell by cell and the surface roughened; the slabs lifted to dig it stacked
 * behind the bank.
 */
function worksRoughDitch(works, ditch, random) {
  const spec = WORKS_VIEW.rough;
  const [x0, x1] = ditch.box.x;
  const zs = ditch.pieces.map((piece) => piece.a[1]).concat(ditch.pieces.at(-1).a[1] + ditch.pieces.at(-1).u[1] * ditch.pieces.at(-1).length);
  const [z0, z1] = [Math.min(...zs), Math.max(...zs)];
  const across = Math.max(2, Math.ceil((x1 - x0) / spec.cell));
  const along = Math.max(2, Math.ceil((z1 - z0) / spec.cell));
  const positions = [];
  const colours = [];
  const colour = new THREE.Color();
  const tint = new THREE.Color();
  const deepest = Math.min(...ditch.profile.map(([, height]) => height));
  for (let j = 0; j <= along; j += 1) {
    for (let i = 0; i <= across; i += 1) {
      const x = x0 + ((x1 - x0) * i) / across;
      const z = z0 + ((z1 - z0) * j) / along;
      const y = reliefAt(works, x, z);
      // Rough where it was dug or thrown up, the trodden apron flat; the box's edges left at the paving's level.
      const edge = i === 0 || i === across || j === 0 || j === along;
      const lumpy = !edge && Math.abs(y) > 0.02 ? (random() * 2 - 1) * spec.rough : 0;
      positions.push(x, y + lumpy + 0.004, z);
      // The cut darker the deeper (damp subsoil), the bank's spoil lighter, the apron trodden.
      if (y < -0.02) colour.set(spec.cut).lerp(tint.set(spec.trodden), Math.max(0, 1 - y / deepest) * 0.6);
      else if (y > 0.02) colour.set(spec.spoil);
      else colour.set(spec.trodden);
      colour.multiplyScalar(1 + (random() * 2 - 1) * spec.mottle);
      colours.push(colour.r, colour.g, colour.b);
    }
  }
  const indices = [];
  for (let j = 0; j < along; j += 1) {
    for (let i = 0; i < across; i += 1) {
      const a = j * (across + 1) + i;
      const b = a + 1;
      const c = a + across + 1;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const group = new THREE.Group();
  const ground = new THREE.Mesh(geometry, worksLit(0xffffff, { vertexColors: true, side: THREE.DoubleSide, roughness: 0.97 }));
  ground.receiveShadow = true;
  ground.castShadow = true;
  group.add(ground);
  // The lifted slabs, in small leaning stacks on the trodden ground behind the bank (toward the profile's far end).
  const slab = spec.slabs;
  const back = ditch.profile[ditch.profile.length - 1][0];
  const box = new THREE.BoxGeometry(slab.size[0], slab.size[2], slab.size[1]);
  const stone = worksLit(slab.colour, { roughness: 0.85 });
  for (let t = slab.every / 2; t < ditch.length; t += slab.every * (0.7 + random() * 0.6)) {
    const piece = ditch.pieces.find((p) => t >= p.start && t <= p.start + p.length) ?? ditch.pieces.at(-1);
    const s = t - piece.start;
    const off = back * Math.max(...ditch.wide) + ditch.apron * (0.3 + random() * 0.5);
    const base = [piece.a[0] + piece.u[0] * s + piece.left[0] * off, piece.a[1] + piece.u[1] * s + piece.left[1] * off];
    const count = 1 + Math.floor(random() * 4);
    for (let k = 0; k < count; k += 1) {
      const mesh = new THREE.Mesh(box, stone);
      mesh.position.set(base[0] + (random() - 0.5) * 0.12, slab.size[2] * (k + 0.5), base[1] + (random() - 0.5) * 0.12);
      mesh.rotation.set((random() - 0.5) * 0.08, Math.atan2(piece.u[0], piece.u[1]) + (random() - 0.5) * 0.5, (random() - 0.5) * 0.08);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      group.add(mesh);
    }
  }
  return group;
}
