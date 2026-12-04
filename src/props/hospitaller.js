// The Order of St John's walls (the Knights Hospitaller): Rhodes in 1522 (the Bastion of Aragon, the Post of England) and
// Senglea and Birgu on Malta's Grand Harbour in 1565. A curtain of pale honey limestone in Gothic-era ashlar on a battered
// foot (a talus) with a round cordon moulding at its head, a parapet cut with wide embrasures for guns, a pentagonal bastion
// thrust out from it, a square Gothic tower, the dry rock-cut ditch before them and its counterscarp, all broken down at the
// breach the fight is for (the level's works stand the breach's stubs in the curtain's line: scenarios.js `breachWorks`).
// The Order's banner (gules, a cross argent: red with a plain white cross) flies from the bastion and the tower.
// The country is the dry Mediterranean's: cypress, olive and low garrigue scrub (no palms, no prickly pear, an American plant
// not yet there in 1565).
//
// Everything is built at load, nothing downloaded; the masonry shares one painted texture (sized in metres) and the
// plants are instanced, a draw for each kind.

/* global THREE */

// The curtain's line and sizes (m). Its outer face stands where the breach's stubs' faces stand (`line`; the stubs as thick as the
// wall, scenarios.js breachWorks), and runs out past the fight's floor to `reach` either way; `rise` m high to the wall walk (Rhodes' land walls were
// some 10-12 m, Senglea's lower: by eye), `thick` through, on a `talus` m battered foot. The bastion's middle at `bastion` z, its
// salient `salient` m out from the curtain. The ditch: the counterscarp's face `ditch` m out from the curtain's foot.
export const HOSPITALLER_PLAN = { line: -3.5, reach: 72, rise: 8.5, thick: 3.6, talus: [1.3, 3], open: 11, bastion: 34, salient: 20, ditch: 15, tower: -30 };

const HOSP_METRES = 3.2;
const hospSurfaces = new Map();

/** A seeded generator (mulberry32). */
function hospRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * The limestone's material (`instanced`: for the instanced pieces, merlons and rubble: a material of its own, as the open air
 * dresses a material's shader once for the kind of mesh it first draws). The face painted once: courses of ashlar, each block
 * its own shade of honey, fine mortar, sun-bleached tops.
 */
function hospStoneMaterial(instanced = false) {
  const key = instanced ? 'stone-instanced' : 'stone';
  if (hospSurfaces.has(key)) return hospSurfaces.get(key);
  if (instanced) {
    const material = hospStoneMaterial().clone();
    hospSurfaces.set(key, material);
    return material;
  }
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const g = canvas.getContext('2d');
  const random = hospRandom(1522);
  g.fillStyle = 'rgb(168,150,112)';
  g.fillRect(0, 0, size, size);
  const px = size / HOSP_METRES;
  const courses = 8;
  const high = size / courses;
  for (let row = 0; row < courses; row += 1) {
    let x = -random() * 1.1 * px;
    while (x < size) {
      const long = (0.6 + random() * 0.6) * px;
      const shade = 0.86 + random() * 0.2;
      const warm = random() * 14;
      g.fillStyle = `rgb(${Math.round((214 + warm) * shade)},${Math.round((192 + warm * 0.6) * shade)},${Math.round(146 * shade)})`;
      g.fillRect(x + 1.5, row * high + 1.5, long - 3, high - 3);
      for (let fleck = 0; fleck < 10; fleck += 1) {
        g.fillStyle = random() < 0.5 ? `rgba(120,100,70,${0.08 + random() * 0.12})` : `rgba(255,246,220,${0.08 + random() * 0.14})`;
        g.fillRect(x + random() * long, row * high + random() * high, 1 + random() * 5, 1 + random() * 3);
      }
      x += long;
    }
  }
  // Weathering: a few faint grey runs from the joints (a dry place: few and pale).
  for (let streak = 0; streak < 24; streak += 1) {
    const x = random() * size;
    const top = random() * size * 0.7;
    const run = g.createLinearGradient(0, top, 0, top + size * (0.15 + random() * 0.3));
    run.addColorStop(0, `rgba(110,100,84,${0.1 + random() * 0.12})`);
    run.addColorStop(1, 'rgba(110,100,84,0)');
    g.fillStyle = run;
    g.fillRect(x, top, 1 + random() * 3, size);
  }
  const map = new THREE.CanvasTexture(canvas);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(1 / HOSP_METRES, 1 / HOSP_METRES);
  if ('colorSpace' in map) map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  const material = new THREE.MeshStandardMaterial({ map, roughness: 0.88, color: 0xffffff });
  hospSurfaces.set('stone', material);
  return material;
}

/** A box `w` × `h` × `d` m whose UVs run in metres on every face (so the stone's courses keep their size). */
function hospBox(w, h, d) {
  const geometry = new THREE.BoxGeometry(w, h, d);
  const uv = geometry.attributes.uv;
  // Faces in BoxGeometry's order: ±x (d × h), ±y (w × d), ±z (w × h); four corners each.
  const sizes = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let face = 0; face < 6; face += 1) {
    for (let corner = 0; corner < 4; corner += 1) {
      const index = face * 4 + corner;
      uv.setXY(index, uv.getX(index) * sizes[face][0], uv.getY(index) * sizes[face][1]);
    }
  }
  return geometry;
}

/** A piece of curtain from z0 to z1 (its outer face at x0, running back `thick`), `high` m, on its battered foot, with its cordon. */
function hospCurtain(x0, z0, z1, high, { thick = HOSPITALLER_PLAN.thick, talus = HOSPITALLER_PLAN.talus, cordon = true } = {}) {
  const [out, up] = talus;
  const length = Math.abs(z1 - z0);
  // The profile across the wall (x back from the face, y up), extruded along z.
  const shape = new THREE.Shape();
  shape.moveTo(out, 0);
  shape.lineTo(0, Math.min(up, high));
  shape.lineTo(0, high);
  shape.lineTo(-thick, high);
  shape.lineTo(-thick, 0);
  shape.lineTo(out, 0);
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: length, bevelEnabled: false });
  geometry.translate(x0, 0, Math.min(z0, z1));
  const material = hospStoneMaterial();
  const parts = [new THREE.Mesh(geometry, material)];
  if (cordon && high > up + 1.2) {
    // The round moulding along the face where the battered foot meets the upright wall, as on the Order's walls.
    const roll = new THREE.CylinderGeometry(0.16, 0.16, length, 8);
    roll.rotateX(Math.PI / 2);
    roll.translate(x0 + 0.08, up + 0.15, (z0 + z1) / 2);
    parts.push(new THREE.Mesh(roll, material));
  }
  for (const part of parts) {
    part.castShadow = true;
    part.receiveShadow = true;
  }
  return parts;
}

/** Merlon spots for a parapet along a line from `a` to `b` ([x, z]) on a top `top` m up: wide merlons, embrasures between. */
function hospMerlonSpots(a, b, top, { every = 3.1 } = {}) {
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const count = Math.max(1, Math.floor(length / every));
  const turn = Math.atan2(b[0] - a[0], b[1] - a[1]);
  return Array.from({ length: count }, (_, k) => {
    const t = ((k + 0.5) / count) * length;
    return [a[0] + ((b[0] - a[0]) * t) / length, top, a[1] + ((b[1] - a[1]) * t) / length, turn];
  });
}

/** The parapets' merlons: one instanced draw (each 2.2 m along, 1.5 m high, 1.3 m thick: a gun parapet's, 1520s-60s). */
function hospMerlons(spots) {
  const geometry = hospBox(1.3, 1.5, 2.2);
  geometry.translate(0, 0.75, 0);
  const mesh = new THREE.InstancedMesh(geometry, hospStoneMaterial(true), spots.length);
  const at = new THREE.Object3D();
  spots.forEach(([x, y, z, turn], index) => {
    at.position.set(x, y, z);
    at.rotation.set(0, turn + Math.PI / 2, 0);
    at.updateMatrix();
    mesh.setMatrixAt(index, at.matrix);
  });
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/** The Order's banner: gules, a cross argent (red, a plain white cross). */
function hospBannerMaterial() {
  if (hospSurfaces.has('banner')) return hospSurfaces.get('banner');
  const canvas = document.createElement('canvas');
  canvas.width = 192;
  canvas.height = 128;
  const g = canvas.getContext('2d');
  g.fillStyle = '#b3141c';
  g.fillRect(0, 0, 192, 128);
  g.fillStyle = '#f4f0e6';
  g.fillRect(0, 50, 192, 28);
  g.fillRect(82, 0, 28, 128);
  const map = new THREE.CanvasTexture(canvas);
  if ('colorSpace' in map) map.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.MeshStandardMaterial({ map, side: THREE.DoubleSide, roughness: 0.85 });
  hospSurfaces.set('banner', material);
  return material;
}

/** A banner on its staff at [x, y, z] (the staff's foot); returns { group, tick }. */
function hospBanner(x, y, z, turn) {
  const group = new THREE.Group();
  const staffHigh = 7;
  const staff = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.1, staffHigh, 8), new THREE.MeshStandardMaterial({ color: 0x5a4632, roughness: 0.8 }));
  staff.position.set(0, staffHigh / 2, 0);
  const geometry = new THREE.PlaneGeometry(3, 2, 16, 8);
  geometry.translate(1.5, 0, 0);
  const rest = Float32Array.from(geometry.attributes.position.array);
  const flag = new THREE.Mesh(geometry, hospBannerMaterial());
  flag.position.set(0.05, staffHigh - 1.05, 0);
  group.add(staff, flag);
  group.position.set(x, y, z);
  group.rotation.y = turn;
  const tick = (time) => {
    const position = geometry.attributes.position;
    for (let index = 0; index < position.count; index += 1) {
      const px = rest[index * 3];
      const py = rest[index * 3 + 1];
      const free = px / 3;
      const wave = Math.sin(px * 2.1 - time * 4.4 + py * 0.35) * 0.2 + Math.sin(px * 4.3 - time * 7.1) * 0.05;
      position.setZ(index, wave * free ** 0.8);
      position.setY(index, py - 0.14 * free * free);
      position.setX(index, px - Math.abs(wave) * 0.12 * free);
    }
    position.needsUpdate = true;
    geometry.computeVertexNormals();
  };
  tick(0);
  return { group, tick };
}

/**
 * The walls about the breach: the curtain either side of it at `line` (the floor's stubs carry it across the fight: the
 * level's works), stepped down where it was battered to the stubs' height, the bastion, the Gothic tower, the ditch's
 * counterscarp, rubble from the breach down into the ditch, and the banners. Returns { group, tick }.
 */
export function hospitallerWalls() {
  const plan = HOSPITALLER_PLAN;
  const group = new THREE.Group();
  const face = plan.line;
  const material = hospStoneMaterial();
  const merlons = [];
  for (const sign of [1, -1]) {
    // From the stub's end out: broken down to the stub's height, a ragged step, then the whole wall to the sea and the bastion.
    const steps = [[plan.open - 0.6, plan.open + 1.6, 4.6], [plan.open + 1.6, plan.open + 3.4, 6.4], [plan.open + 3.4, plan.reach, plan.rise]];
    for (const [from, to, high] of steps) {
      group.add(...hospCurtain(face, sign * from, sign * to, high, { cordon: high === plan.rise, talus: high === plan.rise ? plan.talus : [0.6, 1.5] }));
    }
    const top = plan.rise;
    const outer = face - 0.65;
    // The parapet over the face, its merlons with embrasures between (none over the bastion's gorge).
    const runs = sign > 0 ? [[plan.open + 3.6, plan.bastion - 9], [plan.bastion + 9, plan.reach]] : [[plan.open + 3.6, plan.reach]];
    for (const [from, to] of runs) merlons.push(...hospMerlonSpots([outer, sign * from], [outer, sign * to], top));
  }
  // The bastion at +z: a pentagon thrust out over the ditch, its flanks square to the curtain, its faces meeting at the salient.
  const b = plan.bastion;
  const footprint = [[face - 1, b - 10], [face + 9, b - 10], [face + plan.salient, b], [face + 9, b + 10], [face - 1, b + 10]];
  const bastionShape = new THREE.Shape();
  footprint.forEach(([x, z], index) => (index ? bastionShape.lineTo(x, -z) : bastionShape.moveTo(x, -z)));
  bastionShape.closePath();
  const bastionHigh = plan.rise + 0.6;
  const bastionGeometry = new THREE.ExtrudeGeometry(bastionShape, { depth: bastionHigh, bevelEnabled: false });
  bastionGeometry.rotateX(-Math.PI / 2);
  const bastion = new THREE.Mesh(bastionGeometry, material);
  bastion.castShadow = bastion.receiveShadow = true;
  group.add(bastion);
  // Its battered foot: the same pentagon a little larger, low.
  const footShape = new THREE.Shape();
  const grow = 1.1;
  footprint.forEach(([x, z], index) => {
    const gx = x + (x > face ? grow : 0);
    const gz = z + Math.sign(z - b) * (Math.abs(z - b) > 1 ? grow : 0);
    return index ? footShape.lineTo(gx, -gz) : footShape.moveTo(gx, -gz);
  });
  footShape.closePath();
  const footGeometry = new THREE.ExtrudeGeometry(footShape, { depth: 2.6, bevelEnabled: false });
  footGeometry.rotateX(-Math.PI / 2);
  const foot = new THREE.Mesh(footGeometry, material);
  foot.receiveShadow = true;
  group.add(foot);
  for (let k = 1; k < footprint.length; k += 1) {
    const [ax, az] = footprint[k - 1];
    const [bx, bz] = footprint[k];
    // (Set in from the edge along its own inward normal, so they sit on the slanted faces as on the flanks.)
    const length = Math.hypot(bx - ax, bz - az);
    let [nx, nz] = [-(bz - az) / length, (bx - ax) / length];
    if (nx * (face + 6 - (ax + bx) / 2) + nz * (b - (az + bz) / 2) < 0) [nx, nz] = [-nx, -nz];
    merlons.push(...hospMerlonSpots([ax + nx * 0.75, az + nz * 0.75], [bx + nx * 0.75, bz + nz * 0.75], bastionHigh, { every: 3.3 }));
  }
  // The Gothic tower on the curtain at −z: square, taller, standing out from the face, its own crenellation.
  const towerSize = 8;
  const towerHigh = 15;
  const tower = new THREE.Mesh(hospBox(towerSize, towerHigh, towerSize), material);
  tower.position.set(face - plan.thick / 2 + 1.5, towerHigh / 2, plan.tower);
  tower.castShadow = tower.receiveShadow = true;
  const towerFoot = new THREE.Mesh(hospBox(towerSize + 1.4, 3, towerSize + 1.4), material);
  towerFoot.position.set(tower.position.x, 1.5, plan.tower);
  // Corbelled machicolation: the crown stood out a little round the top.
  const crown = new THREE.Mesh(hospBox(towerSize + 0.8, 1.2, towerSize + 0.8), material);
  crown.position.set(tower.position.x, towerHigh + 0.2, plan.tower);
  crown.castShadow = true;
  group.add(tower, towerFoot, crown);
  const half = (towerSize + 0.8) / 2 - 0.4;
  const [tx, tz] = [tower.position.x, plan.tower];
  for (const [a, c] of [[[tx - half, tz - half], [tx + half, tz - half]], [[tx + half, tz - half], [tx + half, tz + half]], [[tx + half, tz + half], [tx - half, tz + half]], [[tx - half, tz + half], [tx - half, tz - half]]]) {
    merlons.push(...hospMerlonSpots(a, c, towerHigh + 0.8, { every: 2.6 }));
  }
  group.add(hospMerlons(merlons));
  // Slit windows on the tower's faces: dark recesses.
  const slit = new THREE.MeshStandardMaterial({ color: 0x2a2420, roughness: 1 });
  for (const y of [6, 10.5]) {
    for (const z of [-1.8, 1.8]) {
      const window = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.4, 0.35), slit);
      window.position.set(tx + towerSize / 2 + 0.03, y, tz + z);
      group.add(window);
    }
  }
  // The ditch's counterscarp: a low revetted bank beyond the ditch, and the glacis sloping off it, either side of the
  // fight (where the Ottomans filled it and broke it down to cross, it is gone).
  const reachOut = plan.open + 2.5;
  for (const [from, to] of [[reachOut, b - 13], [b + 13, plan.reach], [-plan.reach, -reachOut]]) {
    const x = face + plan.ditch;
    const shape = new THREE.Shape();
    shape.moveTo(0, 0);
    shape.lineTo(0, 1.6);
    shape.lineTo(1.4, 1.6);
    shape.lineTo(9, 0);
    shape.lineTo(0, 0);
    const bank = new THREE.ExtrudeGeometry(shape, { depth: to - from, steps: Math.ceil((to - from) / 1.5), bevelEnabled: false });
    bank.translate(x, 0, from);
    // Its ends slope down to the ground over a few metres (broken down and trodden where it stops), not cut off square.
    const position = bank.attributes.position;
    for (let index = 0; index < position.count; index += 1) {
      const z = position.getZ(index);
      position.setY(index, position.getY(index) * Math.min(1, (Math.min(z - from, to - z) + 0.15) / 5));
    }
    bank.computeVertexNormals();
    const mesh = new THREE.Mesh(bank, material);
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  // Rubble: blocks thrown down from the breach and the battered curtain, heaped at the stubs' ends and down into the ditch.
  const random = hospRandom(1565);
  const block = new THREE.DodecahedronGeometry(0.5, 0);
  block.scale(1.2, 0.7, 1);
  const rubble = [];
  for (let index = 0; index < 220; index += 1) {
    const sign = random() < 0.5 ? -1 : 1;
    const z = sign * (plan.open - 0.8 + random() * 6);
    const x = face + random() * 5.5 - 1.5 * random();
    rubble.push([x, z, 0.4 + random() * 1.2, random() * 6, random()]);
  }
  // Small stones over the breach's floor (low: they are only drawn, a man steps over them).
  for (let index = 0; index < 70; index += 1) rubble.push([plan.line - 4 + random() * 12, (random() * 2 - 1) * (plan.open - 1), 0.12 + random() * 0.22, random() * 6, 0]);
  const rubbleMesh = new THREE.InstancedMesh(block, hospStoneMaterial(true), rubble.length);
  const at = new THREE.Object3D();
  rubble.forEach(([x, z, scale, turn, heap], index) => {
    at.position.set(x, scale * 0.3 + heap * 1.6 * Math.max(0, 1 - Math.abs(x - face) / 6), z);
    at.rotation.set(random() * 0.6, turn, random() * 0.6);
    at.scale.setScalar(scale);
    at.updateMatrix();
    rubbleMesh.setMatrixAt(index, at.matrix);
  });
  rubbleMesh.castShadow = true;
  rubbleMesh.receiveShadow = true;
  group.add(rubbleMesh);
  // The banners: on the bastion and the tower, off the morning breeze.
  const banners = [hospBanner(face + 6, bastionHigh, b, -0.5), hospBanner(tx, towerHigh + 0.8, tz, -0.5)];
  for (const banner of banners) group.add(banner.group);
  return { group, tick: (time) => banners.forEach((banner) => banner.tick(time)) };
}

/**
 * The dry country's plants at `spots` ([x, z, scale, turn]) by kind: `cypress` (the tall dark flame of the Mediterranean
 * cypress), `olive` (a gnarled trunk under a grey-green crown), `scrub` (the garrigue's low cushions: lentisk, thyme, broom).
 * An instanced draw per mesh.
 */
export function hospitallerPlants({ cypress = [], olive = [], scrub = [] }) {
  const lit = (color, options = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.95, ...options });
  const place = (geometry, material, spots, shadow = true) => {
    const mesh = new THREE.InstancedMesh(geometry, material, Math.max(1, spots.length));
    mesh.count = spots.length;
    const at = new THREE.Object3D();
    spots.forEach(([x, z, scale, turn], index) => {
      at.position.set(x, 0, z);
      at.rotation.set(0, turn, 0);
      at.scale.setScalar(scale);
      at.updateMatrix();
      mesh.setMatrixAt(index, at.matrix);
    });
    mesh.castShadow = shadow;
    mesh.receiveShadow = true;
    mesh.userData.scenery = 'trees';
    return mesh;
  };
  const cypressCrown = new THREE.CylinderGeometry(0.05, 0.85, 9, 9, 4);
  // (A spindle: widest a third up, drawn in to a point.)
  const position = cypressCrown.attributes.position;
  for (let index = 0; index < position.count; index += 1) {
    const y = position.getY(index) + 4.5;
    const t = y / 9;
    const width = Math.sin(Math.min(1, t * 1.6 + 0.12) * Math.PI * 0.62) * (1 - t * 0.85) * 1.25;
    position.setX(index, position.getX(index) * width);
    position.setZ(index, position.getZ(index) * width);
  }
  cypressCrown.translate(0, 5.3, 0);
  cypressCrown.computeVertexNormals();
  const cypressTrunk = new THREE.CylinderGeometry(0.12, 0.18, 1.2, 6);
  cypressTrunk.translate(0, 0.6, 0);
  const oliveTrunk = new THREE.CylinderGeometry(0.2, 0.34, 1.7, 7);
  oliveTrunk.translate(0, 0.85, 0);
  const oliveCrown = new THREE.IcosahedronGeometry(1.7, 1);
  oliveCrown.scale(1.15, 0.7, 1);
  oliveCrown.translate(0, 2.4, 0);
  const bush = new THREE.IcosahedronGeometry(0.45, 1);
  bush.scale(1.3, 0.6, 1.1);
  bush.translate(0, 0.2, 0);
  return [
    place(cypressCrown, lit(0x2c4228, { flatShading: true }), cypress),
    place(cypressTrunk, lit(0x4a3a2c), cypress, false),
    place(oliveTrunk, lit(0x5a4c3c), olive),
    place(oliveCrown, lit(0x7d8a68, { flatShading: true }), olive),
    place(bush, lit(0x5e6a3e, { flatShading: true }), scrub, false),
  ];
}
