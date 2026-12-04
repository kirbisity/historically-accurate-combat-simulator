// Kira Yoshinaka's mansion at Honjo, Edo, before dawn on 30 January 1703 (scenarios.js ronin47; render.js
// buildEdoMansion): a hatamoto's walled compound, the kind every great house in Edo kept. Its outer wall is the
// back of its own long row-houses (nagaya), where the retainers lived: white plaster above, a skirt of black tiles
// set in white-ridged mortar (namako-kabe) below, small barred windows, a tiled gable roof; the gates are cut
// through the row-houses (nagaya-mon), one at the front and one at the back, as the rōnin came in by both. Inside
// lies the yard before the main hall (its raised floor, the veranda round it, the paper screens lit from within),
// stone lanterns and pines in the corners, and the charcoal shed where Kira was found. Snow on every roof and on
// the ground; the city's other mansions' roofs round it.
//
// Built at the game's scale round the battle's floor (36 by 20 m): the front gate in the west row-house beyond the
// floor's west edge, where Ōishi's men start; the back gate in the east, where Chikara's do; the hall along the north
// edge, the south row-house along the south. The fighting floor stays flat at y = 0: nothing here is inside it.

/* global THREE */

/** Where things stand (m from the middle of the yard; +x east, +z south). */
export const EDO_MANSION_PLAN = {
  // The row-houses: their inner face, depth, wall height, ridge.
  nagaya: { west: -20.6, east: 20.6, south: 11.6, north: -24.5, depth: 4.2, wall: 3.0, ridge: 4.9 },
  // The two gates in the west and east row-houses (half-width, height of the opening).
  gate: { half: 2.0, height: 2.8 },
  // The main hall: x from, to; the veranda's edge on the yard, its depth; the screens' line; the floor's height.
  hall: { from: -17, to: 13, edge: -11.8, veranda: 1.4, back: -22, floor: 0.55, eave: 3.2, ridge: 7.2 },
  // Stone lanterns (lit), pines, the charcoal shed.
  lanterns: [[-19.3, -6.5], [19.3, 6.5], [-7, -11.2], [6, -11.2], [-19.3, 7]],
  pines: [[-19.4, -11.4, 1.1], [19, -11, 0.9], [-18.8, 10.9, 0.8], [18.6, 10.6, 1.0], [15.8, -16.5, 1.2]],
  shed: { x: 17.2, z: -20.5 },
  // The other mansions' roofs round it (m out).
  city: [32, 110],
};

/** The lamps' strength: in the older look, and in the open air, where the moon's frame is held two stops and more down (render.js buildEdoMansion sets it). */
export const EDO_LAMP = { classic: 2.2, open: 6 };

/** A seeded generator (mulberry32). */
function edoRandom(seed) {
  let state = (seed * 2654435761) >>> 0 || 1;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A canvas texture painted by `paint(g, w, h, random)`. */
function edoTexture(width, height, seed, paint) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  paint(canvas.getContext('2d'), width, height, edoRandom(seed));
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 4;
  if ('colorSpace' in texture) texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/** The same picture tiled `u` by `v` times (the image is shared). */
function edoTiled(texture, u, v = 1) {
  const copy = texture.clone();
  copy.repeat.set(u, v);
  copy.needsUpdate = true;
  return copy;
}

const EDO_PAINT = {
  // One bay of the row-house's outer wall, 3.6 m by 3 m: plaster above, namako tiles below, a barred window, the posts.
  wall(g, w, h, random) {
    g.fillStyle = '#e8e4da';
    g.fillRect(0, 0, w, h);
    for (let index = 0; index < 300; index += 1) {
      g.fillStyle = `rgba(${random() < 0.5 ? '120,112,96' : '255,255,250'},${random() * 0.08})`;
      g.fillRect(random() * w, random() * h, 2 + random() * 10, 4 + random() * 30);
    }
    const skirt = h * 0.38;
    g.fillStyle = '#2a2c30';
    g.fillRect(0, h - skirt, w, skirt);
    // The tiles set square to the corner, the mortar's white ridges between them on the diagonal.
    g.save();
    g.beginPath();
    g.rect(0, h - skirt, w, skirt);
    g.clip();
    g.strokeStyle = '#d8d6ce';
    g.lineWidth = 5;
    const cell = skirt / 3;
    for (let x = -skirt; x < w + skirt; x += cell) {
      g.beginPath();
      g.moveTo(x, h - skirt);
      g.lineTo(x + skirt, h);
      g.stroke();
      g.beginPath();
      g.moveTo(x + skirt, h - skirt);
      g.lineTo(x, h);
      g.stroke();
    }
    g.restore();
    g.fillStyle = '#3a2e24';
    g.fillRect(0, h - skirt - 6, w, 6);
    // The posts at the bay's ends, and a barred window.
    g.fillStyle = '#4a3a2c';
    g.fillRect(0, 0, 10, h - skirt);
    g.fillRect(w - 10, 0, 10, h - skirt);
    const wx = w * 0.38;
    const wy = h * 0.18;
    g.fillStyle = '#16120e';
    g.fillRect(wx, wy, w * 0.24, h * 0.16);
    g.fillStyle = '#5a4634';
    for (let bar = 0; bar <= 6; bar += 1) g.fillRect(wx + (bar * w * 0.24) / 6 - 2, wy, 5, h * 0.16);
  },
  // Plain plaster over a tiled skirt (the hall's back, the shed).
  plaster(g, w, h, random) {
    g.fillStyle = '#e4e0d6';
    g.fillRect(0, 0, w, h);
    for (let index = 0; index < 200; index += 1) {
      g.fillStyle = `rgba(110,100,86,${random() * 0.07})`;
      g.fillRect(random() * w, random() * h, 4 + random() * 12, 6 + random() * 24);
    }
    g.fillStyle = '#4a3a2c';
    g.fillRect(0, 0, 8, h);
  },
  // Kawara: round tiles in rows down the slope, dark grey, each row's seam across.
  tile(g, w, h, random) {
    g.fillStyle = '#3c3f44';
    g.fillRect(0, 0, w, h);
    const rows = 8;
    for (let row = 0; row < rows; row += 1) {
      const x = (row * w) / rows;
      const grad = g.createLinearGradient(x, 0, x + w / rows, 0);
      grad.addColorStop(0, '#24262a');
      grad.addColorStop(0.5, '#5a5e64');
      grad.addColorStop(1, '#24262a');
      g.fillStyle = grad;
      g.fillRect(x + w / rows / 4, 0, w / rows / 2, h);
    }
    for (let y = 0; y < h; y += h / 8) {
      g.fillStyle = 'rgba(10,10,12,0.6)';
      g.fillRect(0, y, w, 3);
    }
    for (let index = 0; index < 160; index += 1) {
      g.fillStyle = `rgba(${random() < 0.5 ? '0,0,0' : '140,140,150'},${random() * 0.12})`;
      g.fillRect(random() * w, random() * h, 3, 3 + random() * 8);
    }
  },
  // New snow, trodden in places: blue-white, a few darker hollows and prints.
  snow(g, w, h, random) {
    g.fillStyle = '#eef1f6';
    g.fillRect(0, 0, w, h);
    for (let index = 0; index < 90; index += 1) {
      g.fillStyle = `rgba(150,165,190,${random() * 0.12})`;
      g.beginPath();
      g.ellipse(random() * w, random() * h, 10 + random() * 60, 6 + random() * 30, random() * 3, 0, Math.PI * 2);
      g.fill();
    }
    for (let index = 0; index < 500; index += 1) {
      g.fillStyle = `rgba(120,135,160,${0.08 + random() * 0.14})`;
      g.beginPath();
      g.ellipse(random() * w, random() * h, 2 + random() * 3, 4 + random() * 4, random() * 3, 0, Math.PI * 2);
      g.fill();
    }
  },
  // Shōji: white paper in a grid of thin bars.
  shoji(g, w, h) {
    g.fillStyle = '#f6eed8';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#6a5236';
    for (let x = 0; x <= w; x += w / 4) g.fillRect(x - 2, 0, 4, h);
    for (let y = 0; y <= h; y += h / 6) g.fillRect(0, y - 2, w, 4);
    g.fillRect(0, h - 26, w, 26);
  },
  wood(g, w, h, random) {
    g.fillStyle = '#5a4230';
    g.fillRect(0, 0, w, h);
    for (let index = 0; index < 120; index += 1) {
      g.fillStyle = `rgba(${random() < 0.5 ? '30,20,12' : '120,90,60'},${random() * 0.25})`;
      g.fillRect(0, random() * h, w, 1 + random() * 2);
    }
  },
};

/**
 * A roof over a rectangle `w` (along x) by `d` (along z), centred, its eaves at 0 and its ridge `rise` up, the ridge
 * along x short of each end by `hip` (0: a gable roof, its ends open triangles). UVs by plan position, so the tile
 * rows run down the slope.
 */
function edoRoofGeometry(w, d, rise, hip) {
  const x = w / 2;
  const z = d / 2;
  const r = Math.max(0, x - hip);
  const corners = [[-x, 0, -z], [x, 0, -z], [x, 0, z], [-x, 0, z], [-r, rise, 0], [r, rise, 0]];
  const faces = [[0, 4, 5], [0, 5, 1], [3, 2, 5], [3, 5, 4]];
  if (hip > 0) faces.push([0, 3, 4], [1, 5, 2]);
  const positions = [];
  const uvs = [];
  for (const face of faces) {
    for (const index of face) {
      const [px, py, pz] = corners[index];
      positions.push(px, py, pz);
      uvs.push(px / 2, (Math.abs(pz) + py * 0.3) / 2);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.computeVertexNormals();
  return geometry;
}

/** A roof and the snow on it: tiles to the eaves, the snow a little inside and above them. */
function edoSnowRoof(materials, { w, d, rise, hip, x, y, z, turn = 0 }) {
  const group = new THREE.Group();
  const geometry = edoRoofGeometry(w, d, rise, hip);
  const tiles = new THREE.Mesh(geometry, materials.tile);
  tiles.castShadow = true;
  tiles.receiveShadow = true;
  const snow = new THREE.Mesh(edoRoofGeometry(w * 0.97, d * 0.9, rise, Math.max(0, hip - 0.1)), materials.snowRoof);
  snow.position.y = 0.1;
  snow.receiveShadow = true;
  group.add(tiles, snow);
  // (Under the eaves: a dark soffit so the roof reads as a thick slab from below.)
  const soffit = new THREE.Mesh(new THREE.PlaneGeometry(w, d), materials.soffit);
  soffit.rotation.x = Math.PI / 2;
  soffit.position.y = -0.02;
  group.add(soffit);
  group.position.set(x, y, z);
  group.rotation.y = turn;
  return group;
}

function edoBox(material, { x, y0 = 0, y1, z, w, d }) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, y1 - y0, d), material);
  mesh.position.set(x, (y0 + y1) / 2, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * A row-house wing from `a` to `b` along its length, its inner face on the yard at `face` (x for a west or east wing,
 * z for the south and north), deep away from the yard; a gate gap of `gap` half-width at the middle (0: none).
 */
function edoNagayaWing(materials, { along, a, b, face, outward, gap = 0 }) {
  const { depth, wall, ridge } = EDO_MANSION_PLAN.nagaya;
  const group = new THREE.Group();
  // (A gate's gap is at the yard's middle line, 0.)
  const spans = gap ? [[a, -gap], [gap, b]] : [[a, b]];
  for (const [from, to] of spans) {
    const length = to - from;
    const centre = (from + to) / 2;
    const across = face + (outward * depth) / 2;
    const body = new THREE.Mesh(new THREE.BoxGeometry(along === 'x' ? length : depth, wall, along === 'x' ? depth : length), [
      materials.wallBay(along === 'z' ? length : depth),
      materials.wallBay(along === 'z' ? length : depth),
      materials.dark,
      materials.dark,
      materials.wallBay(along === 'x' ? length : depth),
      materials.wallBay(along === 'x' ? length : depth),
    ]);
    if (along === 'x') body.position.set(centre, wall / 2, across);
    else body.position.set(across, wall / 2, centre);
    body.castShadow = true;
    body.receiveShadow = true;
    group.add(body);
    const roof = { w: length + 0.6, d: depth + 1.4, rise: ridge - wall, hip: 0, y: wall };
    group.add(edoSnowRoof(materials, along === 'x' ? { ...roof, x: centre, z: across } : { ...roof, x: across, z: centre, turn: Math.PI / 2 }));
  }
  return group;
}

/**
 * A gate through a west or east row-house (`side` -1 or +1): two great posts and a beam, a roof of its own above the
 * wing's, and its two leaves broken open (the rōnin's mallets) and swung in.
 */
function edoGate(materials, side) {
  const { nagaya, gate: { half, height } } = EDO_MANSION_PLAN;
  const group = new THREE.Group();
  const face = side < 0 ? nagaya.west : nagaya.east;
  const mid = face + (side * nagaya.depth) / 2;
  for (const z of [-half - 0.2, half + 0.2]) group.add(edoBox(materials.timber, { x: mid, y1: height + 0.4, z, w: 0.45, d: 0.4 }));
  group.add(edoBox(materials.timber, { x: mid, y0: height, y1: height + 0.45, z: 0, w: 0.5, d: 2 * half + 1 }));
  // The passage's walls inside the wing (the gate is as deep as the row-house).
  for (const z of [-half - 0.3, half + 0.3]) group.add(edoBox(materials.plaster, { x: mid, y1: nagaya.wall, z, w: nagaya.depth, d: 0.2 }));
  group.add(edoBox(materials.dark, { x: mid, y0: height + 0.45, y1: nagaya.wall + 0.45, z: 0, w: nagaya.depth, d: 2 * half + 0.6 }));
  // The leaves: one hanging askew, one swung back flat to the wall, iron-banded.
  for (const [z, swing] of [[-half, -1.25], [half, 1.0]]) {
    const leaf = new THREE.Group();
    const board = edoBox(materials.timber, { x: 0, y1: height - 0.1, z: -Math.sign(z) * half * 0.5, w: 0.14, d: half });
    leaf.add(board);
    for (const y of [0.6, height - 0.7]) leaf.add(edoBox(materials.iron, { x: 0, y0: y, y1: y + 0.08, z: -Math.sign(z) * half * 0.5, w: 0.16, d: half }));
    leaf.position.set(face + side * 0.1, z < 0 ? 0.04 : 0, z);
    leaf.rotation.y = swing * side;
    if (z < 0) leaf.rotation.x = 0.05;
    group.add(leaf);
  }
  group.add(edoSnowRoof(materials, { w: 2 * half + 2.6, d: nagaya.depth + 2.4, rise: 1.9, hip: 0, x: mid, y: nagaya.wall + 0.4, z: 0, turn: Math.PI / 2 }));
  // A paper lantern hung under the gate's beam on the yard side (the rōnin brought theirs).
  group.add(edoPaperLantern(materials, face - side * 0.6, height - 0.5, 0));
  return group;
}

/** A hanging paper lantern (chōchin): a lit paper drum with black rims. */
function edoPaperLantern(materials, x, y, z) {
  const group = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.5, 12), materials.paperLit);
  body.scale.set(1, 1, 1);
  group.add(body);
  for (const dy of [-0.27, 0.27]) {
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.05, 12), materials.dark);
    rim.position.y = dy;
    group.add(rim);
  }
  group.position.set(x, y, z);
  return group;
}

/** The main hall: a raised floor on posts, the veranda on the yard, the lit screens, plaster at the back, a hip roof. */
function edoMainHall(materials) {
  const { hall } = EDO_MANSION_PLAN;
  const group = new THREE.Group();
  const length = hall.to - hall.from;
  const middle = (hall.to + hall.from) / 2;
  const deep = hall.edge - hall.back;
  const screens = hall.edge - hall.veranda;
  // The floor on its posts, the veranda's boards, a stone step up to it at the middle.
  group.add(edoBox(materials.dark, { x: middle, y1: hall.floor - 0.12, z: (hall.edge + hall.back) / 2 - 0.2, w: length - 0.4, d: deep - 0.4 }));
  group.add(edoBox(materials.boards, { x: middle, y0: hall.floor - 0.12, y1: hall.floor, z: (hall.edge + hall.back) / 2, w: length, d: deep }));
  for (let x = hall.from + 0.1; x <= hall.to; x += 2.5) {
    group.add(edoBox(materials.timber, { x, y1: hall.eave, z: hall.edge + 0.12, w: 0.2, d: 0.2 }));
    group.add(edoBox(materials.timber, { x, y1: hall.eave, z: screens - 0.1, w: 0.22, d: 0.22 }));
  }
  group.add(edoBox(materials.stone, { x: middle - 2, y1: 0.28, z: hall.edge + 0.5, w: 1.6, d: 0.7 }));
  // The screens, lit from inside (a lamp left burning: the paper's glow), a few slid open on the dark room.
  const bays = Math.floor(length / 1.8);
  for (let bay = 0; bay < bays; bay += 1) {
    const x = hall.from + 0.9 + bay * 1.8;
    const open = bay % 5 === 2;
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(1.76, hall.eave - hall.floor - 0.6), open ? materials.dark : materials.shoji);
    panel.position.set(x, hall.floor + (hall.eave - hall.floor - 0.6) / 2, screens);
    group.add(panel);
  }
  group.add(edoBox(materials.timber, { x: middle, y0: hall.eave - 0.6, y1: hall.eave, z: screens, w: length, d: 0.16 }));
  // The back and the ends: plaster.
  group.add(edoBox(materials.plaster, { x: middle, y0: hall.floor, y1: hall.eave, z: hall.back + 0.1, w: length, d: 0.2 }));
  for (const x of [hall.from + 0.1, hall.to - 0.1]) group.add(edoBox(materials.plaster, { x, y0: hall.floor, y1: hall.eave, z: (screens + hall.back) / 2, w: 0.2, d: screens - hall.back }));
  group.add(edoSnowRoof(materials, { w: length + 2, d: deep + 2.2, rise: hall.ridge - hall.eave, hip: 5, x: middle, y: hall.eave, z: (hall.edge + hall.back) / 2 }));
  return group;
}

/** A stone lantern (kasuga-dōrō): base, shaft, the lit fire-box, a hipped cap, its jewel; snow on the cap. */
function edoStoneLantern(materials, x, z) {
  const group = new THREE.Group();
  const add = (geometry, material, y) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.y = y;
    mesh.castShadow = true;
    group.add(mesh);
    return mesh;
  };
  add(new THREE.CylinderGeometry(0.42, 0.48, 0.22, 6), materials.stone, 0.11);
  add(new THREE.CylinderGeometry(0.14, 0.16, 1.0, 8), materials.stone, 0.72);
  add(new THREE.CylinderGeometry(0.36, 0.3, 0.16, 6), materials.stone, 1.3);
  add(new THREE.CylinderGeometry(0.24, 0.24, 0.36, 6), materials.fire, 1.56);
  add(new THREE.ConeGeometry(0.55, 0.36, 6), materials.stone, 1.92);
  add(new THREE.ConeGeometry(0.42, 0.18, 6), materials.snowRoof, 2.02);
  add(new THREE.SphereGeometry(0.1, 8, 6), materials.stone, 2.16);
  group.position.set(x, 0, z);
  return group;
}

/** A garden pine: a leaning trunk and flat tiers of needles, snow lying on each tier. */
function edoPine(materials, random, x, z, size) {
  const group = new THREE.Group();
  const lean = (random() - 0.5) * 0.5;
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.12 * size, 0.22 * size, 3.6 * size, 7), materials.bark);
  trunk.position.y = 1.8 * size;
  trunk.rotation.z = lean;
  trunk.castShadow = true;
  group.add(trunk);
  for (let tier = 0; tier < 4; tier += 1) {
    const y = (1.6 + tier * 0.75) * size;
    const reach = (1.6 - tier * 0.28) * size;
    const off = Math.sin(lean) * -y + (random() - 0.5) * 0.6;
    const needles = new THREE.Mesh(new THREE.SphereGeometry(reach, 9, 5), materials.needles);
    needles.scale.set(1, 0.28, 0.8 + random() * 0.3);
    needles.position.set(off, y, (random() - 0.5) * 0.4);
    needles.castShadow = true;
    group.add(needles);
    const snow = new THREE.Mesh(new THREE.SphereGeometry(reach * 0.88, 9, 4, 0, Math.PI * 2, 0, Math.PI / 2), materials.snowRoof);
    snow.scale.set(1, 0.2, 0.8);
    snow.position.set(off, y + 0.06 * size, needles.position.z);
    group.add(snow);
  }
  group.position.set(x, 0, z);
  group.rotation.y = random() * Math.PI * 2;
  return group;
}

/** The charcoal shed by the kitchens, where Kira was found hiding: a board hut with a lean-to roof. */
function edoCharcoalShed(materials) {
  const { shed } = EDO_MANSION_PLAN;
  const group = new THREE.Group();
  group.add(edoBox(materials.boards, { x: shed.x, y1: 2.1, z: shed.z, w: 3, d: 2.4 }));
  group.add(edoBox(materials.dark, { x: shed.x - 0.3, y1: 1.7, z: shed.z + 1.21, w: 0.9, d: 0.02 }));
  group.add(edoSnowRoof(materials, { w: 3.6, d: 3, rise: 0.6, hip: 0, x: shed.x, y: 2.1, z: shed.z }));
  return group;
}

/** The other mansions' and the townsmen's roofs round the compound: low dark blocks under snow. */
function edoCityRoofs(materials, random) {
  const [from, to] = EDO_MANSION_PLAN.city;
  const count = 90;
  const walls = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), materials.cityWall, count);
  const roofs = new THREE.InstancedMesh(edoRoofGeometry(1, 1, 0.5, 0.2), materials.snowRoof, count);
  const place = new THREE.Object3D();
  for (let index = 0; index < count; index += 1) {
    const angle = random() * Math.PI * 2;
    const out = from + random() * (to - from);
    const w = 8 + random() * 16;
    const d = 6 + random() * 8;
    const h = 3 + random() * 3.5;
    const x = Math.cos(angle) * out;
    const z = Math.sin(angle) * out;
    const turn = Math.round(random() * 2) * (Math.PI / 2) + (random() - 0.5) * 0.1;
    place.position.set(x, h / 2, z);
    place.rotation.set(0, turn, 0);
    place.scale.set(w, h, d);
    place.updateMatrix();
    walls.setMatrixAt(index, place.matrix);
    place.position.set(x, h, z);
    place.scale.set(w + 1.2, (2 + random() * 1.5) * 2, d + 1.2);
    place.updateMatrix();
    roofs.setMatrixAt(index, place.matrix);
  }
  const group = new THREE.Group();
  group.add(walls, roofs);
  return group;
}

/**
 * Light snow falling through the yard, for the older look (the open air draws its own: render.js hides this there).
 * A box of flakes over the floor, each drifting down and coming round again at the top.
 */
function edoSnowfall() {
  const count = 1800;
  const span = [64, 14, 44];
  const random = edoRandom(1703);
  const positions = new Float32Array(count * 3);
  for (let index = 0; index < count; index += 1) {
    positions[index * 3] = (random() - 0.5) * span[0];
    positions[index * 3 + 1] = random() * span[1];
    positions[index * 3 + 2] = (random() - 0.5) * span[2];
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const flakes = new THREE.Points(geometry, new THREE.PointsMaterial({ color: 0xf4f6ff, size: 0.07, transparent: true, opacity: 0.85, depthWrite: false }));
  flakes.frustumCulled = false;
  let last = null;
  flakes.userData.tick = (time) => {
    const step = last === null ? 0 : Math.min(0.1, time - last);
    last = time;
    for (let index = 0; index < count; index += 1) {
      let y = positions[index * 3 + 1] - step * (0.9 + (index % 7) * 0.08);
      if (y < 0) y += span[1];
      positions[index * 3 + 1] = y;
      positions[index * 3] += Math.sin(time * 0.7 + index) * step * 0.25;
    }
    geometry.attributes.position.needsUpdate = true;
  };
  return flakes;
}

/** Kira's mansion: the snowy yard, the row-houses and their two gates, the hall, lanterns, pines, the city round it. */
export function edoMansion(place) {
  const random = edoRandom(1703);
  const lit = (map, color = 0xffffff, roughness = 0.9) => new THREE.MeshStandardMaterial({ color, map, roughness });
  const wallTexture = edoTexture(512, 384, 1, EDO_PAINT.wall);
  const plasterTexture = edoTexture(256, 256, 2, EDO_PAINT.plaster);
  const tileTexture = edoTexture(256, 256, 3, EDO_PAINT.tile);
  const snowTexture = edoTexture(512, 512, 4, EDO_PAINT.snow);
  const woodTexture = edoTexture(128, 128, 6, EDO_PAINT.wood);
  const bays = new Map();
  const materials = {
    wallBay(length) {
      const count = Math.max(1, Math.round(length / 3.6));
      if (!bays.has(count)) bays.set(count, lit(edoTiled(wallTexture, count, 1)));
      return bays.get(count);
    },
    plaster: lit(edoTiled(plasterTexture, 3, 1)),
    tile: lit(tileTexture, 0xffffff, 0.75),
    snowRoof: new THREE.MeshStandardMaterial({ color: 0xeef2f8, roughness: 0.95 }),
    soffit: new THREE.MeshStandardMaterial({ color: 0x2a2018, roughness: 1, side: THREE.DoubleSide }),
    timber: lit(woodTexture, 0x9a8070),
    boards: lit(edoTiled(woodTexture, 4, 4), 0xb09880),
    iron: new THREE.MeshStandardMaterial({ color: 0x2a2a2c, roughness: 0.6, metalness: 0.6 }),
    stone: new THREE.MeshStandardMaterial({ color: 0x8a8a84, roughness: 0.95 }),
    bark: new THREE.MeshStandardMaterial({ color: 0x4a3a2e, roughness: 1 }),
    needles: new THREE.MeshStandardMaterial({ color: 0x24402a, roughness: 1 }),
    cityWall: new THREE.MeshStandardMaterial({ color: 0x5a5048, roughness: 1 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x0c0a08, roughness: 1 }),
    // What glows: the screens and the lanterns' paper, warm (their light on what is near is the place's few lamps).
    shoji: new THREE.MeshStandardMaterial({ map: edoTexture(256, 256, 5, EDO_PAINT.shoji), color: 0xffffff, emissive: 0xffb860, emissiveIntensity: 0.55, roughness: 1, side: THREE.DoubleSide }),
    paperLit: new THREE.MeshStandardMaterial({ color: 0xfff0d0, emissive: 0xffa040, emissiveIntensity: 1.6, roughness: 1 }),
    fire: new THREE.MeshStandardMaterial({ color: 0x5a4a30, emissive: 0xffa848, emissiveIntensity: 1.4, roughness: 1 }),
  };
  // The yard and the streets under snow.
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(90, 70), lit(edoTiled(snowTexture, 9, 7), 0xffffff, 0.95));
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  ground.userData.scenery = 'ground';
  place.add(ground);
  const beyond = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), new THREE.MeshStandardMaterial({ color: 0xdfe4ec, roughness: 1 }));
  beyond.rotation.x = -Math.PI / 2;
  beyond.position.y = -0.03;
  place.add(beyond);
  const { nagaya, gate: { half } } = EDO_MANSION_PLAN;
  // The row-houses: west and east with their gates, south along the floor, north behind the hall.
  const outer = nagaya.depth;
  place.add(edoNagayaWing(materials, { along: 'z', a: nagaya.north, b: nagaya.south + outer, face: nagaya.west, outward: -1, gap: half + 0.3 }));
  place.add(edoNagayaWing(materials, { along: 'z', a: nagaya.north, b: nagaya.south + outer, face: nagaya.east, outward: 1, gap: half + 0.3 }));
  place.add(edoNagayaWing(materials, { along: 'x', a: nagaya.west - outer, b: nagaya.east + outer, face: nagaya.south, outward: 1 }));
  place.add(edoNagayaWing(materials, { along: 'x', a: nagaya.west - outer, b: nagaya.east + outer, face: nagaya.north, outward: -1 }));
  place.add(edoGate(materials, -1), edoGate(materials, 1));
  place.add(edoMainHall(materials));
  place.add(edoCharcoalShed(materials));
  for (const [x, z] of EDO_MANSION_PLAN.lanterns) place.add(edoStoneLantern(materials, x, z));
  for (const [x, z, size] of EDO_MANSION_PLAN.pines) place.add(edoPine(materials, random, x, z, size));
  // The few lamps that light what is near them: the two gates' lanterns, the two before the hall.
  const lamps = [[nagaya.west + 0.8, 2.5, 0], [nagaya.east - 0.8, 2.5, 0], [-7, 1.6, -11.2], [6, 1.6, -11.2]];
  for (const [x, y, z] of lamps) {
    const lamp = new THREE.PointLight(0xffa850, EDO_LAMP.classic, 13, 2);
    lamp.position.set(x, y, z);
    lamp.userData.edoLamp = true;
    place.add(lamp);
  }
  place.add(edoCityRoofs(materials, random));
  const flakes = edoSnowfall();
  flakes.userData.classicSnow = true;
  place.add(flakes);
  return place;
}
