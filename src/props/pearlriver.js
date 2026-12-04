// The low red hills north of Canton in late May (1841: Canton's heights, Sanyuanli's paddies). Subtropical South China:
// rounded hills of red laterite under grass and scrub, banyan and camphor about the villages, bamboo in clumps, the rice
// in its flooded paddies between earth bunds (the early crop transplanted in April, a hand's breadth to a forearm high
// by the end of May), a village's edge of grey-brick Lingnan houses with their wok-ear gables (镬耳墙), and for Canton the
// forts on the hills north of the city wall (the Four Forts, 四方炮台) under Qing banners. Sizes by eye: a Lingnan house
// some 10 by 12 m and 6 to 7 m to its ridge, a paddy 5 to 8 m a side, a bund a third of a metre high (approximate).
//
// render.js builds it (`pearlRiver`) with its helpers passed in, as levelmode/storm.js is built: the place is drawn in
// the open air where the look draws it (env/config.js PLACE_ENV.pearlRiver: its land, grass and trees stand in for what
// is tagged here), and in the classic look as it is built here. The level's floor says which day it is (`arena`):
// `forts` the hill forts in the distance (Canton), `paddies` the wide paddies round more of the field and the temple's
// banner (Sanyuanli), `storm` rain falling in the classic look (the open air's own rain comes with the level's weather:
// scenarios.js SANYUANLI_WEATHER `env`). The same place built for one battle shows the other's day when it is
// shown for it (`userData.holdFor`). Nothing stands on the floor or within a metre and a half of it.

/* global THREE */

const lit = (color, options = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.92, ...options });

/** A paddy field's grid: [x, z, width, depth] of each paddy in the band from `near` to `far` m beyond the floor on a side. */
function paddyGrid(random, arena, side, near, far) {
  const cells = [];
  const along = side === 'z' ? arena.halfX + far : arena.halfZ + far;
  for (let out = near; out < far; ) {
    const depth = 4.5 + random() * 3;
    for (let at = -along; at < along; ) {
      const width = 5 + random() * 3.5;
      for (const sign of [-1, 1]) {
        const [x, z] = side === 'z' ? [at + width / 2, sign * (arena.halfZ + out + depth / 2)] : [sign * (arena.halfX + out + depth / 2), at + width / 2];
        // (Not on the corners, where the other side's band has them already.)
        const [w, d] = side === 'z' ? [width, depth] : [depth, width];
        if (side === 'x' && Math.abs(z) > arena.halfZ + near) continue;
        if (Math.abs(x) - w / 2 < arena.halfX + 1.5 && Math.abs(z) - d / 2 < arena.halfZ + 1.5) continue;
        cells.push([x, z, w, d]);
      }
      at += width;
    }
    out += depth;
  }
  return cells;
}

/** Flooded paddies with their bunds and the young rice in rows: four draws whatever the number. */
function paddies(cells, random, { water, rice, bund }) {
  const group = new THREE.Group();
  const sheet = new THREE.PlaneGeometry(1, 1);
  sheet.rotateX(-Math.PI / 2);
  // (Its foot carried on down, as a terrace's face, where the paddy is set level above the land's roll: env/index.js envSettle.)
  const ridge = new THREE.BoxGeometry(1, 1.4, 0.4);
  ridge.translate(0, -0.46, 0);
  const tuft = new THREE.ConeGeometry(0.07, 0.34, 4);
  tuft.translate(0, 0.2, 0);
  const at = new THREE.Object3D();
  // Each piece set level with its paddy's ground on the open air's land (`landSample`: its paddy, env/index.js envSettle).
  const instanced = (geometry, material, count, place, paddyOf) => {
    const mesh = new THREE.InstancedMesh(geometry, material, count);
    mesh.userData.landSample = Array.from({ length: count }, (_, index) => {
      const [x, z, w, d] = cells[paddyOf(index)];
      return [x, z, w / 2, d / 2];
    });
    for (let index = 0; index < count; index += 1) {
      place(index);
      at.updateMatrix();
      mesh.setMatrixAt(index, at.matrix);
    }
    mesh.receiveShadow = true;
    mesh.userData.onLand = true;
    return mesh;
  };
  group.add(instanced(sheet, water, cells.length, (index) => {
    const [x, z, w, d] = cells[index];
    at.position.set(x, 0.07, z);
    at.rotation.set(0, 0, 0);
    at.scale.set(w - 0.3, 1, d - 0.3);
  }, (index) => index));
  const ridges = cells.flatMap(([x, z, w, d]) => [[x, z - d / 2, w, 0], [x - w / 2, z, d, Math.PI / 2]]);
  group.add(instanced(ridge, bund, ridges.length, (index) => {
    const [x, z, length, turn] = ridges[index];
    at.position.set(x, 0, z);
    at.rotation.set(0, turn, 0);
    at.scale.set(length + 0.4, 1, 1);
  }, (index) => index >> 1));
  // The rice in rows a quarter of a metre apart, a clump every 0.4 m (thinned: one in nine drawn, each a little bigger).
  const clumps = [];
  cells.forEach(([x, z, w, d], cell) => {
    for (let u = -w / 2 + 0.4; u < w / 2 - 0.3; u += 0.6) for (let v = -d / 2 + 0.4; v < d / 2 - 0.3; v += 0.6) clumps.push([x + u + (random() - 0.5) * 0.1, z + v + (random() - 0.5) * 0.1, 0.8 + random() * 0.5, cell]);
  });
  group.add(instanced(tuft, rice, clumps.length, (index) => {
    const [x, z, scale] = clumps[index];
    at.position.set(x, 0, z);
    at.rotation.set(0, random() * 6, 0);
    at.scale.set(scale * 1.6, scale, scale * 1.6);
  }, (index) => clumps[index][3]));
  return group;
}

/** The face of a Lingnan house's grey brick: courses, a dark door and small high windows. */
function brickTexture(paintedTexture) {
  return paintedTexture(256, 256, (g, w, h) => {
    g.fillStyle = '#7e8082';
    g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 8) {
      for (let x = (y / 8) % 2 ? -12 : 0; x < w; x += 24) {
        const shade = 100 + Math.random() * 40;
        g.fillStyle = `rgb(${shade},${shade + 2},${shade + 6})`;
        g.fillRect(x + 1, y + 1, 22, 6);
      }
    }
    // Rain streaks and green damp at the foot.
    for (let index = 0; index < 50; index += 1) {
      g.fillStyle = `rgba(50,56,50,${0.05 + Math.random() * 0.12})`;
      g.fillRect(Math.random() * w, 0, 2 + Math.random() * 4, 40 + Math.random() * 120);
    }
    g.fillStyle = 'rgba(70,90,60,0.35)';
    g.fillRect(0, h * 0.88, w, h * 0.12);
    g.fillStyle = '#2a2622';
    g.fillRect(w * 0.42, h * 0.5, w * 0.16, h * 0.42);
    g.fillStyle = '#d8d4c8';
    g.fillRect(w * 0.38, h * 0.47, w * 0.24, h * 0.03);
    for (const x of [0.16, 0.76]) g.fillRect(w * x, h * 0.3, w * 0.08, h * 0.08);
  });
}

/** A wok-ear gable (镬耳): the end wall rising past the roof in a round-shouldered arch, its coping in dark tile. */
function wokEarShape(width, eave, ridge) {
  const shape = new THREE.Shape();
  const half = width / 2;
  shape.moveTo(-half, 0);
  shape.lineTo(half, 0);
  shape.lineTo(half, eave);
  // Up the ear's outer shoulder, round its crown and down to the ridge's height in the middle.
  shape.bezierCurveTo(half + 0.5, eave + (ridge - eave) * 0.9, half * 0.55, ridge + 1.6, 0.0, ridge + 0.9);
  shape.bezierCurveTo(-half * 0.55, ridge + 1.6, -half - 0.5, eave + (ridge - eave) * 0.9, -half, eave);
  shape.lineTo(-half, 0);
  return shape;
}

/** A Lingnan house: grey brick walls, a dark tile roof, wok-ear gables at either end. `at` [x, z], `turn` rad. */
function lingnanHouse({ walls, roof, coping }, { at, turn, length = 12, width = 9, eave = 4.6, ridge = 6.6 }) {
  const house = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(width, eave, length), walls);
  body.position.y = eave / 2;
  house.add(body);
  // The roof's two slopes between the gables.
  const slope = Math.hypot(width / 2, ridge - eave);
  const pitch = Math.atan2(ridge - eave, width / 2);
  for (const side of [-1, 1]) {
    const plane = new THREE.Mesh(new THREE.BoxGeometry(slope + 0.3, 0.16, length - 0.2), roof);
    plane.position.set((side * width) / 4, (eave + ridge) / 2 + 0.06, 0);
    plane.rotation.z = -side * pitch;
    house.add(plane);
  }
  const outline = wokEarShape(width, eave, ridge);
  const gable = new THREE.ExtrudeGeometry(outline, { depth: 0.36, bevelEnabled: false, curveSegments: 10 });
  // (The extrusion's faces take the shape's own metres for their texture: one brick face across the gable.)
  gable.scale(1, 1, 1);
  const uv = gable.attributes.uv;
  for (let index = 0; index < uv.count; index += 1) uv.setXY(index, uv.getX(index) / width + 0.5, uv.getY(index) / (ridge + 1.6));
  // The coping: the ear's curved top in dark tile, a band laid just over the wall's edge.
  const top = outline.getPoints(10).filter((point) => point.y > eave - 0.01);
  for (const end of [-1, 1]) {
    const wall = new THREE.Mesh(gable, walls);
    wall.position.set(0, 0, end * (length / 2) - 0.18);
    house.add(wall);
    for (let index = 1; index < top.length; index += 1) {
      const [a, b] = [top[index - 1], top[index]];
      const piece = new THREE.Mesh(new THREE.BoxGeometry(Math.hypot(b.x - a.x, b.y - a.y) + 0.05, 0.22, 0.5), coping);
      piece.position.set((a.x + b.x) / 2, (a.y + b.y) / 2, end * (length / 2));
      piece.rotation.z = Math.atan2(b.y - a.y, b.x - a.x);
      house.add(piece);
    }
  }
  for (const part of house.children) {
    part.castShadow = true;
    part.receiveShadow = true;
  }
  house.position.set(at[0], 0, at[1]);
  house.rotation.y = turn;
  house.userData.onLand = true;
  return house;
}

/** A banner on its pole: `art` its painted cloth, `size` [w, h] m, the pole `height` m. */
function banner(art, size, height) {
  const group = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, height, 5), lit(0x4a3a2a));
  pole.position.y = height / 2;
  const cloth = new THREE.Mesh(new THREE.PlaneGeometry(...size), new THREE.MeshStandardMaterial({ map: art, side: THREE.DoubleSide, roughness: 0.9, transparent: true, alphaTest: 0.4 }));
  cloth.position.set(size[0] / 2 + 0.05, height - size[1] / 2 - 0.1, 0);
  group.add(pole, cloth);
  return group;
}

/** A Qing banner: a triangle of the banner's colour with a flame border (Green Standard and Banner camp flags alike). */
function qingBannerArt(paintedTexture, colour, border) {
  return paintedTexture(128, 128, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.fillStyle = border;
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(w, h * 0.5);
    g.lineTo(0, h);
    g.fill();
    g.fillStyle = colour;
    g.beginPath();
    g.moveTo(10, 14);
    g.lineTo(w - 26, h * 0.5);
    g.lineTo(10, h - 14);
    g.fill();
  });
}

/** Sanyuanli's temple banner, the three-star flag (三星旗) the villages rallied under: three stars on a dark cloth. */
function threeStarArt(paintedTexture) {
  return paintedTexture(128, 128, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.fillStyle = '#1e1c22';
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(w, h * 0.5);
    g.lineTo(0, h);
    g.fill();
    g.fillStyle = '#e8e0c8';
    for (const [x, y] of [[0.22, 0.3], [0.22, 0.7], [0.5, 0.5]]) {
      g.beginPath();
      g.arc(w * x, h * y, w * 0.07, 0, Math.PI * 2);
      g.fill();
    }
  });
}

/** One of the Four Forts: a walled hilltop on a mound of red earth, its gate tower, banners on the wall. */
function hillFort({ paintedTexture, banners }, { at, radius, rise }) {
  const fort = new THREE.Group();
  const spread = radius * 3;
  const mound = new THREE.Mesh(new THREE.SphereGeometry(spread, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2), lit(0x46622c, { flatShading: true }));
  mound.scale.y = rise / spread;
  // The top worn to the red earth, inside and round the wall.
  const worn = new THREE.Mesh(new THREE.SphereGeometry(spread * 1.004, 24, 4, 0, Math.PI * 2, 0, Math.asin((radius * 1.35) / spread)), lit(0x9a5034, { flatShading: true }));
  worn.scale.y = mound.scale.y * 1.004;
  fort.add(mound, worn);
  // Scrub and the odd pine on its flanks (rhodomyrtus and Masson pine on the Canton hills: by eye), in one draw.
  const bush = new THREE.IcosahedronGeometry(1, 0);
  const bushes = new THREE.InstancedMesh(bush, lit(0x2e4a22, { flatShading: true }), 90);
  const spot = new THREE.Object3D();
  for (let index = 0; index < 90; index += 1) {
    const angle = index * 2.39996;
    const out = radius * 1.4 + ((index * 0.618) % 1) * (spread - radius * 1.6);
    spot.position.set(Math.cos(angle) * out, rise * Math.sqrt(Math.max(0, 1 - (out / spread) ** 2)), Math.sin(angle) * out);
    const size = 0.8 + ((index * 0.37) % 1) * 1.4;
    spot.scale.set(size * 1.3, size, size * 1.3);
    spot.updateMatrix();
    bushes.setMatrixAt(index, spot.matrix);
  }
  fort.add(bushes);
  // The wall round the top: a ring of grey brick with crenels.
  const wallMaterial = lit(0x8a8682);
  const sides = 12;
  const wallHeight = 3.2;
  // (The wall's foot where the mound's face is at the wall's ring, and a little into it.)
  const top = rise * Math.sqrt(1 - (radius / spread) ** 2) - 0.6;
  for (let index = 0; index < sides; index += 1) {
    const angle = (index / sides) * Math.PI * 2;
    const span = 2 * radius * Math.sin(Math.PI / sides) + 0.3;
    const wall = new THREE.Mesh(new THREE.BoxGeometry(span, wallHeight, 0.9), wallMaterial);
    wall.position.set(Math.cos(angle + Math.PI / sides) * radius, top + wallHeight / 2, Math.sin(angle + Math.PI / sides) * radius);
    wall.rotation.y = -(angle + Math.PI / sides) + Math.PI / 2;
    fort.add(wall);
    for (let merlon = -2; merlon <= 2; merlon += 1) {
      const block = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.6, 0.9), wallMaterial);
      block.position.copy(wall.position).add(new THREE.Vector3(Math.cos(wall.rotation.y) * merlon * span * 0.2, wallHeight / 2 + 0.3, -Math.sin(wall.rotation.y) * merlon * span * 0.2));
      block.rotation.y = wall.rotation.y;
      fort.add(block);
    }
  }
  // The gate tower facing the field, a two-eaved hall over the gate.
  const tower = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(7, 4.6, 5), wallMaterial);
  base.position.y = 2.3;
  const hall = new THREE.Mesh(new THREE.BoxGeometry(5.6, 2.6, 3.8), lit(0x7a2a22));
  hall.position.y = 5.9;
  const roofGeometry = new THREE.ConeGeometry(4.8, 2, 4);
  roofGeometry.rotateY(Math.PI / 4);
  roofGeometry.scale(1.25, 1, 0.9);
  const roof = new THREE.Mesh(roofGeometry, lit(0x2e3034));
  roof.position.y = 8.1;
  tower.add(base, hall, roof);
  tower.position.set(0, top, radius);
  fort.add(tower);
  // Banners along the wall, the colours of the Green Standard's camps and the Banners'.
  for (let index = 0; index < 7; index += 1) {
    const angle = Math.PI / 2 + (index - 3) * 0.38;
    const flag = banner(banners[index % banners.length], [1.8, 1.8], 5.5);
    flag.position.set(Math.cos(angle) * radius, top + wallHeight, Math.sin(angle) * radius);
    flag.rotation.y = 0.4;
    fort.add(flag);
  }
  for (const part of fort.children) part.castShadow = true;
  fort.position.set(at[0], -0.3, at[1]);
  fort.userData.onLand = true;
  void paintedTexture;
  return fort;
}

/** Classic-look trees: a banyan (broad low crown, aerial roots), a camphor (a rounder, brighter crown), a bamboo clump. */
function classicTree(kind, random, materials) {
  const tree = new THREE.Group();
  if (kind === 'bamboo') {
    for (let culm = 0; culm < 9; culm += 1) {
      const height = 6 + random() * 4;
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.06, height, 4), materials.culm);
      const lean = (random() - 0.5) * 0.4;
      stem.rotation.z = lean;
      stem.position.set((random() - 0.5) * 1.2 - Math.sin(lean) * height * 0.5, height / 2, (random() - 0.5) * 1.2);
      tree.add(stem);
    }
    const plume = new THREE.Mesh(new THREE.IcosahedronGeometry(2.2, 1), materials.bambooLeaf);
    plume.scale.set(1, 1.7, 1);
    plume.position.y = 6.5;
    plume.castShadow = true;
    tree.add(plume);
    return tree;
  }
  const banyan = kind === 'banyan';
  const height = banyan ? 4 : 5;
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(banyan ? 0.55 : 0.35, banyan ? 0.9 : 0.5, height, 7), materials.bark);
  trunk.position.y = height / 2;
  tree.add(trunk);
  const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(banyan ? 6 : 4.2, 1), banyan ? materials.banyanLeaf : materials.camphorLeaf);
  crown.scale.set(1, banyan ? 0.5 : 0.75, 1);
  crown.position.y = height + (banyan ? 2.2 : 2.6);
  crown.castShadow = true;
  tree.add(crown);
  if (banyan) {
    // Aerial roots hanging from the limbs to the ground.
    for (let root = 0; root < 8; root += 1) {
      const angle = random() * Math.PI * 2;
      const reach = 2 + random() * 3;
      const strand = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.09, height + 1, 4), materials.bark);
      strand.position.set(Math.cos(angle) * reach, (height + 1) / 2, Math.sin(angle) * reach);
      tree.add(strand);
    }
  }
  return tree;
}

/**
 * The place. `helpers`: render.js's { daySky, paintedTexture, scatterRandom, fieldLitter, buildRain }; `arena` the floor
 * the level fights on (its `forts`, `paddies`, `storm`: see above).
 */
export function buildPearlRiver(helpers, arena) {
  const { daySky, paintedTexture, scatterRandom, fieldLitter, buildRain } = helpers;
  const place = new THREE.Group();
  const random = scatterRandom(141);
  place.add(daySky());
  // The classic look's ground: grass over red earth, worn to the laterite where men walk.
  const field = paintedTexture(1024, 1024, (g, w, h) => {
    g.fillStyle = '#5e7a36';
    g.fillRect(0, 0, w, h);
    for (let index = 0; index < 70; index += 1) {
      g.fillStyle = `rgba(150,74,44,${0.12 + Math.random() * 0.22})`;
      g.beginPath();
      g.ellipse(Math.random() * w, Math.random() * h, 20 + Math.random() * 80, 10 + Math.random() * 40, Math.random() * 3, 0, Math.PI * 2);
      g.fill();
    }
    for (let index = 0; index < 20000; index += 1) {
      const shade = Math.random();
      g.fillStyle = `rgba(${60 + shade * 60},${100 + shade * 60},${34 + shade * 26},${0.2 + Math.random() * 0.3})`;
      g.fillRect(Math.random() * w, Math.random() * h, 1, 2 + Math.random() * 5);
    }
  }, [6, 6]);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(240 + 2 * arena.halfX, 240 + 2 * arena.halfZ), lit(0xffffff, { map: field }));
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  ground.userData.scenery = 'ground';
  place.add(ground);
  // Low rounded hills of red earth under grass and scrub all round (the open air draws its own land).
  for (let index = 0; index < 14; index += 1) {
    const angle = (index / 14) * Math.PI * 2 + random() * 0.2;
    const radius = 16 + random() * 14;
    const hill = new THREE.Mesh(new THREE.SphereGeometry(radius, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), lit(random() < 0.3 ? 0x8a5a36 : 0x4e6a30, { flatShading: true }));
    hill.scale.y = 0.25 + random() * 0.2;
    hill.position.set(Math.cos(angle) * (arena.halfX + 70), -0.5, Math.sin(angle) * (arena.halfZ + 70));
    hill.userData.scenery = 'hills';
    place.add(hill);
  }
  // Trees in the classic look: banyans and camphors about the village and the bunds, bamboo in clumps.
  const materials = {
    bark: lit(0x6a645a),
    culm: lit(0x7a8a3e),
    banyanLeaf: lit(0x2e4e22, { flatShading: true }),
    camphorLeaf: lit(0x4a7a2c, { flatShading: true }),
    bambooLeaf: lit(0x5a8a34, { flatShading: true }),
  };
  for (let index = 0; index < 30; index += 1) {
    const angle = random() * Math.PI * 2;
    const reach = 1 + random() * 0.8;
    const x = Math.cos(angle) * (arena.halfX + 14) * reach;
    const z = Math.sin(angle) * (arena.halfZ + 14) * reach;
    const kind = ['banyan', 'camphor', 'bamboo', 'bamboo'][index % 4];
    const tree = classicTree(kind, random, materials);
    tree.position.set(x, 0, z);
    tree.rotation.y = random() * 6;
    tree.scale.setScalar(0.8 + random() * 0.4);
    tree.userData.scenery = 'trees';
    place.add(tree);
  }
  // Grass in tufts and a few stones of laterite beyond the floor.
  for (const mesh of fieldLitter(143, arena, { grass: 0x4e7a2e, stone: 0x8a4a30, tufts: 700, stones: 60, half: [arena.halfX + 30, arena.halfZ + 26] })) {
    mesh.userData.scenery = 'litter';
    place.add(mesh);
  }
  const paddyLook = {
    water: new THREE.MeshStandardMaterial({ color: 0x3e4a3a, roughness: 0.25, metalness: 0 }),
    rice: lit(0x5a8a2e),
    bund: lit(0x7a4a30),
  };
  paddyLook.water.userData.reflects = 0.2;
  // The paddies of every day: a band along the near side (+z) beyond the floor.
  place.add(paddies(paddyGrid(random, { ...arena, halfX: arena.halfX }, 'z', 2, 26).filter(([, z]) => z > 0), random, paddyLook));
  // Sanyuanli's: the field's far side and its ends too.
  const wide = new THREE.Group();
  wide.add(paddies([...paddyGrid(random, arena, 'z', 2, 22).filter(([, z]) => z < 0), ...paddyGrid(random, arena, 'x', 2, 20)], random, paddyLook));
  place.add(wide);
  // The village's edge beyond the floor's right end: a row of Lingnan houses facing the field, a banyan before them.
  const houseLook = { walls: lit(0xffffff, { map: brickTexture(paintedTexture) }), roof: lit(0x34363a), coping: lit(0x2e3034) };
  const village = new THREE.Group();
  const front = arena.halfX + 26;
  for (let index = 0; index < 6; index += 1) {
    const z = -30 + index * 14 + (random() - 0.5) * 1.5;
    village.add(lingnanHouse(houseLook, { at: [front + (index % 2) * 2 + (index > 3 ? 14 : 0), z], turn: (random() - 0.5) * 0.06, length: 11 + random() * 2, width: 8.5 + random() }));
  }
  for (let index = 0; index < 4; index += 1) village.add(lingnanHouse(houseLook, { at: [front + 17 + (random() - 0.5) * 3, -23 + index * 14], turn: 0, length: 11, width: 9 }));
  place.add(village);
  // The temple banner before the village (Sanyuanli's three-star flag), on a tall pole.
  // (Big enough to read from the field: a temple's flag, carried at the head of the villages' men.)
  const temple = banner(threeStarArt(paintedTexture), [4.2, 4.2], 12);
  temple.position.set(front - 6, 0, 4);
  temple.userData.onLand = true;
  place.add(temple);
  // The village's banyan and its pond at its end, beyond the paddies, as every Lingnan village has them (the fengshui pond, 风水塘).
  const banyan = classicTree('banyan', random, materials);
  banyan.position.set(front - 9, 0, -47);
  banyan.scale.setScalar(1.35);
  banyan.userData.onLand = true;
  banyan.userData.scenery = 'trees';
  place.add(banyan);
  const pond = new THREE.Mesh(new THREE.CircleGeometry(1, 28), paddyLook.water);
  pond.rotation.x = -Math.PI / 2;
  pond.scale.set(7, 4.5, 1);
  pond.position.set(front, 0.06, -48);
  pond.userData.onLand = true;
  const pondBank = new THREE.Mesh(new THREE.RingGeometry(0.97, 1.08, 28), paddyLook.bund);
  pondBank.rotation.x = -Math.PI / 2;
  pondBank.scale.set(7, 4.5, 1);
  pondBank.position.set(front, 0.08, -48);
  pondBank.userData.onLand = true;
  place.add(pond, pondBank);
  // The hill forts north of the city (Canton): two of the four on their hills beyond the far side.
  const flags = [qingBannerArt(paintedTexture, '#d8b020', '#a01e1e'), qingBannerArt(paintedTexture, '#2a7a3a', '#e0d8c0'), qingBannerArt(paintedTexture, '#b01c1c', '#e8c830'), qingBannerArt(paintedTexture, '#e8e2d0', '#2a4a9a')];
  const forts = new THREE.Group();
  forts.add(hillFort({ paintedTexture, banners: flags }, { at: [-34, -(arena.halfZ + 92)], radius: 13, rise: 16 }));
  forts.add(hillFort({ paintedTexture, banners: flags }, { at: [58, -(arena.halfZ + 118)], radius: 11, rise: 21 }));
  place.add(forts);
  // Rain in the classic look (the open air has its own: tagged so it stands aside there, scenery.js OPEN_AIR).
  const storm = new THREE.Group();
  const rain = buildRain({ halfX: arena.halfX + 8, halfZ: arena.halfZ + 8, height: 16, count: 3200, speed: 11, slant: [1.4, 0, 0.5] });
  rain.userData.scenery = 'rainfall';
  storm.add(rain);
  place.add(storm);
  place.userData.tick = (time) => {
    if (storm.visible) rain.userData.tick(time);
  };
  const dress = (floor) => {
    forts.visible = !!floor?.forts;
    wide.visible = !!floor?.paddies;
    temple.visible = !!floor?.paddies;
    storm.visible = !!floor?.storm;
  };
  dress(arena);
  // eslint-disable-next-line require-yield
  place.userData.holdFor = function* holdFor(floor) {
    dress(floor);
  };
  return place;
}
