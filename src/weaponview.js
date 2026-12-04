// What weapons look like, and what they leave behind: blades, batons and
// spears in the hand; the parma on the arm; loose weapons and severed parts
// on the floor; the stump left behind; blood thrown, sprayed and pooled.
// All of it is drawn from the simulation's state; none of it changes it.

/* global THREE */
import { P } from './body.js';
import { floorUnder, SEVER_PARTS, point, quatRotate, shieldDisc } from './physics.js';
import { reloadProps } from './physics/ranged.js';
import { gripDrawing } from './physics/polegrip.js';
import { unpackedComponent } from './meshpack.js';
import { BONE } from './rig.js';
import { disposeObject, doubleSided, outlineFor, surface, unskinnedCopy } from './toon.js';
import { ARROW, DART, SHIELDS, WEAPONS } from './weapons.js';
import { arrowSightScale } from './arrowsight.js';
import { outfitOf } from './outfits.js';
import { featherDevice, steelMaterial } from './wardrobe.js';
import { buildArenaShield, buildArenaWeapon } from './arenaview.js';
import { crowdBatch, CROWD_VIEW, looseKitBatched, looseKitCasts } from './crowdview.js';
import { BLOOD_VIEW, bloodClear, bloodCreate, bloodDrop, bloodInfo, bloodSite, bloodSpray, bloodTier, bloodUpdate } from './bloodview.js';
import { BATTLE_FX, BLACK_POWDER, battleFxAddGlint, battleFxArc, battleFxClear, battleFxElectricFlash, battleFxGlint, battleFxPrimary, battleFxShot, battleFxSpark, battleFxUpdate } from './battlefx.js';
import { roundWoundFace, splitBody } from './woundview.js';
import { gashHalf, MARK_KIND, markAdd } from './markview.js';
import { machineFxBusy, machineFxClear, machineFxCreate, machineFxHear, machineFxStep } from './machinefx.js';
import { flutterCloth } from './clothwind.js';
import { ARMOUR_LOOSE } from './armourwearview.js';

export const GORE = {
  // Blood: drops thrown from a wound or a stump, and the stains they leave.
  dropRadius: 0.009,
  maxDrops: 900,
  maxStains: 420,
  stumpSeconds: 1.8, // a severed stump pumps blood this long, in beats
  stumpBeatsPerSecond: 2.2,
  pieceSeconds: 1.1,
  // A head off (or a man cut in two): what the cut throws at once, then the jets from the stump as the heart beats on. The
  // carotids carry ~120 mmHg: a cut one throws its blood at up to √(2P/ρ) ≈ 5 m/s, a jet a metre and more high, in beats that
  // weaken as the pressure goes (the heart's last beats, `jetSeconds`, about as long as the vessels take to empty him,
  // physics BLADES.trunkCut.bleedSeconds, and a little more for what runs out after); the head's own blood out of its cut
  // face (`headSeconds`). `jet`: per stump, drops a second at the beat's peak (on the high tier; fewer on the lower, and
  // shared out when several jet at once); `jetMost`: no more jets than this at once (the oldest gives way).
  jetSeconds: 4.5, jetSpeed: 5, jetDrops: 300, jetMl: 0.9, jetMost: 6, headSeconds: 2.6,
  burst: { neck: { count: 110, ml: 160 }, trunk: { count: 60, ml: 90 } },
  colour: 0x8a0d12,
  stainColour: 0x5a0a0d,
  // A machine's severed stump (gear.machine): dark metal round the bright end of an actuator.
  machineStump: 0x2b2d31,
  machineCore: 0x9aa3ad,
  // Sparks: steel on steel tears off glowing flecks of hot metal; at most this many in the air.
  maxSparks: 400,
};

// The steel of a blade (sword, spear, axe and polearm heads): polished along
// its flats and edge, so it takes a sharper reflection than the rest of the
// fittings (guards, pommels, sockets at ~0.4).
const POLISHED_BLADE = { color: 0xe2e6ec, roughness: 0.22 };

const BRONZE = 0xb98a3e;
const toVector = (array) => new THREE.Vector3(array[0], array[1], array[2]);

// ---- Weapon meshes --------------------------------------------------------------

/**
 * A blade along +y from `from` to its point: a flattened diamond in section,
 * `width` across the flat and `thickness` through it, narrowing to the
 * point over its last `tip` metres; `curve` bows it backwards (a katana's sori).
 */
function bladeGeometry(from, length, width, thickness, tip, curve = 0) {
  const rings = 12;
  const positions = [];
  const indices = [];
  for (let ring = 0; ring <= rings; ring += 1) {
    const u = ring / rings;
    const y = from + u * length;
    const toPoint = Math.max(0, (y - (from + length - tip)) / tip);
    const taper = ring === rings ? 0 : 1 - toPoint * toPoint * 0.9 - toPoint * 0.1;
    // The curve (sori) bows the blade back towards its spine (−z), the edge
    // on the outside of the curve: a number for the blade alone, or a
    // function of y for a curve that runs on through the handle.
    const z = typeof curve === 'function' ? curve(y) : -curve * Math.sin(u * Math.PI) - curve * 0.6 * u * u;
    // Edge (+z), back (−z), and the two flats (±x).
    positions.push(0, y, (width / 2) * taper + z, (thickness / 2) * taper, y, z, 0, y, (-width / 2) * taper * 0.85 + z, (-thickness / 2) * taper, y, z);
  }
  for (let ring = 0; ring < rings; ring += 1) {
    for (let side = 0; side < 4; side += 1) {
      const a = ring * 4 + side;
      const b = ring * 4 + ((side + 1) % 4);
      const c = a + 4;
      const d = b + 4;
      indices.push(a, c, b, b, c, d);
    }
  }
  indices.push(0, 1, 2, 0, 2, 3);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function bladeMesh(geometry, material) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.userData.blade = true;
  return mesh;
}

// The langxian's look: a node ring every `nodeEvery` m of the culm; its
// branches in a whorl of `twigs` every `tierEvery` m from the brush's start
// to its head, raking forward by `rake` rad from square, each as long as the
// brush is wide (WEAPONS.langxian.radius), turned `turn` rad tier on tier.
const LANGXIAN = { nodeEvery: 0.32, tierEvery: 0.24, twigs: 5, rake: 0.75, turn: 0.6 };

/** The wolf-brush's branches as one geometry: tiers of thin twigs raking forward along the brush. */
function langxianBrush(spec) {
  const headFrom = spec.length - (1 - spec.pointFrom) * (spec.length - spec.strikeFrom);
  const positions = [];
  const normals = [];
  const matrix = new THREE.Matrix4();
  let tier = 0;
  for (let at = spec.strikeFrom; at < headFrom - 0.05; at += LANGXIAN.tierEvery, tier += 1) {
    // Shorter twigs towards the head, as the branches of a culm are.
    const length = spec.radius * (1.15 - 0.45 * ((at - spec.strikeFrom) / (headFrom - spec.strikeFrom)));
    for (let twig = 0; twig < LANGXIAN.twigs; twig += 1) {
      const around = (twig / LANGXIAN.twigs) * Math.PI * 2 + tier * LANGXIAN.turn;
      const piece = new THREE.CylinderGeometry(0.003, 0.006, length, 4).toNonIndexed();
      // Stand it out from the culm: its foot at the culm, raked up towards the head, turned round the culm.
      piece.translate(0, length / 2, 0);
      piece.applyMatrix4(matrix.makeRotationZ(-(Math.PI / 2 - LANGXIAN.rake)));
      piece.applyMatrix4(matrix.makeRotationY(around));
      piece.applyMatrix4(matrix.makeTranslation(0, at, 0));
      positions.push(...piece.attributes.position.array);
      normals.push(...piece.attributes.normal.array);
      piece.dispose();
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  return geometry;
}

function cylinder(radiusTop, radiusBottom, from, to, material, sides = 10) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radiusTop, radiusBottom, to - from, sides), material);
  mesh.position.y = (from + to) / 2;
  return mesh;
}

/**
 * A weapon as held: its grip at the origin (the main hand), +y towards the
 * point, the edge towards +z. Steel shares the scene's reflection map.
 */
/** A box of `size`, centred at `at`, tipped `tilt` rad about x (the guns' frames, grips and magazines). */
function box(size, at, material, tilt = 0) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material);
  mesh.position.set(...at);
  mesh.rotation.x = tilt;
  return mesh;
}

/**
 * A standard (WEAPONS[kind].flag): the staff, its finial, and its cloth (or
 * horse-tails) in the side's `colour`, trailing behind the staff (−z). The
 * looks follow the period: a knight's square banner, the Ming triangular
 * command flag with its flame-tongue border, the swallow-tailed Ottoman
 * sancak under a brass crescent, the steppe tug's horse-tails under a trident,
 * the tall Japanese nobori on its crossbar.
 */
function buildStandard(spec, colour, envMap) {
  const group = new THREE.Group();
  const wood = surface(0x6a4a2a, { roughness: 0.75 });
  const steel = steelMaterial(envMap, { vertexColors: false, color: 0xd9dde4 });
  const brass = steelMaterial(envMap, { vertexColors: false, color: BRONZE, roughness: 0.35 });
  const top = spec.length;
  group.add(cylinder(0.016, 0.018, -spec.handle, top, wood, 8));
  const cloth = (width, height, paint, shape = null) => {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = Math.round((128 * height) / width);
    const g = canvas.getContext('2d');
    g.fillStyle = colour;
    g.fillRect(0, 0, canvas.width, canvas.height);
    paint?.(g, canvas.width, canvas.height);
    const material = new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(canvas), side: THREE.DoubleSide, roughness: 0.9 });
    // (Segments along the cloth, for it to flutter in the place's wind: clothwind.js.)
    flutterCloth(material, width);
    let geometry = new THREE.PlaneGeometry(width, height, 12, 2);
    if (shape) {
      // A cut outline: drawn as a shape with UVs over its bounding box.
      geometry = new THREE.ShapeGeometry(shape);
      const uv = geometry.attributes.uv;
      const position = geometry.attributes.position;
      for (let index = 0; index < uv.count; index += 1) uv.setXY(index, position.getX(index) / width + 0.5, position.getY(index) / height + 0.5);
    }
    const mesh = new THREE.Mesh(geometry, material);
    // In the staff's plane, out behind it: x of the cloth along −z.
    mesh.rotation.y = Math.PI / 2;
    return mesh;
  };
  const spearPoint = () => {
    const blade = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.16, 6), steel);
    blade.position.y = top + 0.08;
    return blade;
  };
  switch (spec.flag) {
    case 'knights': {
      // Square, nailed along the staff below the point: the field and a pale cross.
      const flag = cloth(0.6, 0.6, (g, w, h) => {
        g.fillStyle = '#f2eee4';
        g.fillRect(w * 0.42, 0, w * 0.16, h);
        g.fillRect(0, h * 0.42, w, h * 0.16);
      });
      flag.position.set(0, top - 0.35, -0.31);
      group.add(flag, spearPoint());
      break;
    }
    case 'romans': {
      // The vexillum: a crossbar under the point, the cloth hung square from
      // it (in the staff's plane, both sides of it), a gold fringe along the
      // foot, the legion in gold letters; gilt finials at the bar's ends.
      const gold = steelMaterial(envMap, { vertexColors: false, color: 0xc9a24a, roughness: 0.3 });
      const bar = cylinder(0.009, 0.009, -0.3, 0.3, wood, 6);
      bar.rotation.x = Math.PI / 2;
      bar.position.y = top - 0.06;
      const flag = cloth(0.56, 0.5, (g, w, h) => {
        g.fillStyle = '#d6a743';
        g.fillRect(0, h * 0.9, w, h * 0.1);
        for (let tassel = 0; tassel < 9; tassel += 1) g.fillRect((tassel + 0.3) * (w / 9), h * 0.86, w / 30, h * 0.14);
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.font = `bold ${Math.round(h * 0.2)}px serif`;
        g.fillText('LEG', w / 2, h * 0.36);
        g.fillText('XVIII', w / 2, h * 0.62);
      });
      // Hung below the bar, centred on the staff (the cloth's x runs along the bar).
      flag.position.set(0, top - 0.32, 0);
      group.add(bar, flag, spearPoint());
      for (const side of [1, -1]) {
        const finial = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 6), gold);
        finial.position.set(0, top - 0.06, side * 0.3);
        group.add(finial);
      }
      break;
    }
    case 'chinese': {
      // A right triangle off the staff, a border of yellow flame tongues, a red tassel under the point.
      const shape = new THREE.Shape();
      shape.moveTo(-0.35, 0.25);
      shape.lineTo(0.35, -0.25 + 0.5 * 0.15);
      shape.lineTo(-0.35, -0.25);
      shape.closePath();
      const flag = cloth(0.7, 0.5, (g, w, h) => {
        g.fillStyle = '#e8c23a';
        for (let tongue = 0; tongue < 7; tongue += 1) {
          g.beginPath();
          const x = (tongue / 7) * w;
          g.moveTo(x, h);
          g.lineTo(x + w / 14, h * 0.86);
          g.lineTo(x + w / 7, h);
          g.fill();
        }
        g.beginPath();
        g.arc(w * 0.28, h * 0.55, h * 0.16, 0, Math.PI * 2);
        g.fill();
      }, shape);
      flag.position.set(0, top - 0.3, -0.36);
      const tassel = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.12, 6), surface(0xb3161b, { roughness: 0.9 }));
      tassel.position.y = top - 0.02;
      tassel.rotation.x = Math.PI;
      group.add(flag, tassel, spearPoint());
      break;
    }
    case 'ottomans': {
      // Swallow-tailed, a white crescent on the field; a brass crescent on the staff's head.
      const shape = new THREE.Shape();
      shape.moveTo(-0.38, 0.25);
      shape.lineTo(0.38, 0.25);
      shape.lineTo(0.18, 0);
      shape.lineTo(0.38, -0.25);
      shape.lineTo(-0.38, -0.25);
      shape.closePath();
      const flag = cloth(0.76, 0.5, (g, w, h) => {
        g.fillStyle = '#f2eee4';
        g.beginPath();
        g.arc(w * 0.32, h * 0.5, h * 0.24, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = colour;
        g.beginPath();
        g.arc(w * 0.37, h * 0.5, h * 0.2, 0, Math.PI * 2);
        g.fill();
      }, shape);
      flag.position.set(0, top - 0.32, -0.39);
      const crescent = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.012, 6, 14, Math.PI * 1.4), brass);
      crescent.position.y = top + 0.07;
      crescent.rotation.z = Math.PI * 0.8;
      const knob = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 6), brass);
      knob.position.y = top;
      group.add(flag, crescent, knob);
      break;
    }
    case 'steppe': {
      // The tug: no cloth, horse-tails hung in a ring under a brass disc and a trident.
      const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.015, 12), brass);
      disc.position.y = top - 0.04;
      group.add(disc);
      const hair = surface(0x1d1a17, { roughness: 1 });
      const pale = surface(0xe8e2d4, { roughness: 1 });
      for (let tail = 0; tail < 7; tail += 1) {
        const angle = (tail / 7) * Math.PI * 2;
        const plume = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.6, 5), tail % 2 ? pale : hair);
        plume.position.set(Math.cos(angle) * 0.05, top - 0.36, Math.sin(angle) * 0.05);
        group.add(plume);
      }
      for (const side of [-1, 0, 1]) {
        const prong = new THREE.Mesh(new THREE.ConeGeometry(0.012, side ? 0.12 : 0.18, 5), steel);
        prong.position.set(0, top + (side ? 0.06 : 0.09), side * 0.04);
        group.add(prong);
      }
      break;
    }
    case 'mexica': {
      // The pamitl: a disc of feather-work in the side's colour, a gold rim, plumes above.
      group.add(featherDevice(colour, top));
      break;
    }
    default: {
      // The nobori: tall and narrow, hung from the staff and a crossbar at the top; a white crest.
      const flag = cloth(0.36, 1.25, (g, w, h) => {
        g.fillStyle = '#f2eee4';
        g.beginPath();
        g.arc(w * 0.5, h * 0.14, w * 0.3, 0, Math.PI * 2);
        g.fill();
      });
      flag.position.set(0, top - 0.68, -0.19);
      const bar = cylinder(0.009, 0.009, 0, 0.38, wood, 6);
      bar.rotation.x = -Math.PI / 2;
      bar.position.set(0, top - 0.04, -0.19);
      group.add(flag, bar);
    }
  }
  return group;
}

/** A polearm's langets: steel straps riveted down two faces of the haft from `from` to `to` (m), standing on its surface (`radius`). */
function langets(from, to, radius, material, rivetMaterial) {
  const parts = [];
  for (const side of [1, -1]) {
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.004, to - from, 0.03), material);
    strap.position.set(side * (radius + 0.002), (from + to) / 2, 0);
    parts.push(strap);
    for (let at = from + 0.04; at < to - 0.03; at += 0.075) {
      const rivet = new THREE.Mesh(new THREE.SphereGeometry(0.005, 6, 4), rivetMaterial);
      rivet.position.set(side * (radius + 0.005), at, 0);
      parts.push(rivet);
    }
  }
  return parts;
}

/** Points along a quadratic curve from `a` through control `c` to `b` ([out, up] each), `steps` of them past `a`. */
function curveBetween(a, c, b, steps) {
  return Array.from({ length: steps }, (_, i) => {
    const t = (i + 1) / steps;
    return [0, 1].map((k) => (1 - t) ** 2 * a[k] + 2 * (1 - t) * t * c[k] + t ** 2 * b[k]);
  });
}

/**
 * A flat steel piece standing out from the haft (an axe blade, a fluke, a hook): `outline` [out, up] points (m; out along +z,
 * the edge side, negative behind; up along the haft from `at`), `thick` m through.
 */
function flatPiece(outline, thick, at, material) {
  const shape = new THREE.Shape(outline.map(([out, up]) => new THREE.Vector2(out, up)));
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: thick, bevelEnabled: false });
  geometry.translate(0, 0, -thick / 2);
  geometry.rotateY(-Math.PI / 2);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.y = at;
  return mesh;
}

export function buildWeaponMesh(kind, envMap, colour = '#b3161b') {
  const spec = WEAPONS[kind];
  if (spec.flag) return buildStandard(spec, colour, envMap);
  if (kind === 'sica' || kind === 'trident') return buildArenaWeapon(kind, spec, envMap, steelMaterial);
  const group = new THREE.Group();
  const steel = steelMaterial(envMap, { vertexColors: false, color: 0xd9dde4 });
  const polished = steelMaterial(envMap, { vertexColors: false, ...POLISHED_BLADE });
  const dark = surface(0x1b1b1f, { roughness: 0.6 });
  const leather = surface(0x3a2416, { roughness: 0.8 });
  const wood = surface(0x7a5530, { roughness: 0.7 });
  const brass = steelMaterial(envMap, { vertexColors: false, color: BRONZE, roughness: 0.35 });
  switch (kind) {
    case 'bow':
    case 'longbow':
    case 'yumi':
    case 'manchuBow':
    case 'chineseBow':
    case 'compositeBow': {
      // A recurved stave bowed towards the mark (+z), bound at the grip; the
      // string runs tip to tip behind it, drawn to the hand as the shot comes.
      // The composite bow is short, its stiff ears (siyahs) bent sharply forward.
      // The Manchu bow is long, its working limbs short and its ears very long
      // and straight, standing forward of the string (on string bridges) at the ends.
      const bend = 0.16;
      const stave = new THREE.CatmullRomCurve3(kind === 'manchuBow' ? [
        new THREE.Vector3(0, -spec.handle, 0.06), new THREE.Vector3(0, -spec.handle * 0.62, -0.1), new THREE.Vector3(0, -spec.handle * 0.3, -0.08),
        new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, spec.length * 0.3, -0.08), new THREE.Vector3(0, spec.length * 0.62, -0.1), new THREE.Vector3(0, spec.length, 0.06),
      ] : kind === 'compositeBow' ? [
        new THREE.Vector3(0, -spec.handle, 0.02), new THREE.Vector3(0, -spec.handle * 0.8, -0.12), new THREE.Vector3(0, -spec.handle * 0.45, -0.07),
        new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, spec.length * 0.45, -0.07), new THREE.Vector3(0, spec.length * 0.8, -0.12), new THREE.Vector3(0, spec.length, 0.02),
      ] : [
        new THREE.Vector3(0, -spec.handle, -bend * 0.9), new THREE.Vector3(0, -spec.handle * 0.55, -bend * 0.15),
        new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, spec.length * 0.55, -bend * 0.15), new THREE.Vector3(0, spec.length, -bend * 0.9),
      ]);
      group.add(new THREE.Mesh(new THREE.TubeGeometry(stave, 32, 0.012, 6, false), surface(kind === 'yumi' ? 0x141210 : 0x2a1c14, { roughness: 0.55 })));
      // The yumi's rattan bindings: pale bands all along the black-lacquered stave.
      if (kind === 'yumi') {
        const rattan = surface(0xd8b860, { roughness: 0.7 });
        for (let band = 1; band < 24; band += 1) {
          const at = band / 24;
          const ring = new THREE.Mesh(new THREE.TorusGeometry(0.0135, 0.004, 4, 8), rattan);
          ring.position.copy(stave.getPoint(at));
          ring.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), stave.getTangent(at));
          group.add(ring);
        }
      }
      group.add(cylinder(0.018, 0.018, -0.06, 0.06, surface(0x6a1e1a, { roughness: 0.8 }), 8));
      const string = new THREE.Line(new THREE.BufferGeometry().setFromPoints([stave.getPoint(0), new THREE.Vector3(0, 0, -bend * 0.9), stave.getPoint(1)]), new THREE.LineBasicMaterial({ color: 0xe8e2d2 }));
      string.userData.noOutline = true;
      string.frustumCulled = false;
      // The arrow on the string while it is drawn.
      const nocked = new THREE.Group();
      nocked.add(arrowMesh());
      nocked.visible = false;
      group.add(string, nocked);
      group.userData.bow = { string, nocked, tips: [stave.getPoint(0), stave.getPoint(1)], rest: new THREE.Vector3(0, 0, -bend * 0.9) };
      break;
    }
    case 'pistol': {
      // A modern striker-fired service pistol: polymer frame, steel slide,
      // the grip raked back under the hand, the barrel above it (+z is up).
      const polymer = surface(0x1d1f23, { roughness: 0.75 });
      const slideSteel = steelMaterial(envMap, { vertexColors: false, color: 0x34363c, roughness: 0.4 });
      group.add(
        box([0.026, 0.195, 0.032], [0, 0.0675, 0.05], slideSteel), // slide
        box([0.024, 0.15, 0.02], [0, 0.055, 0.024], polymer), // frame and rail
        box([0.028, 0.05, 0.115], [0, -0.012, -0.035], polymer, -0.3), // grip
        box([0.008, 0.045, 0.005], [0, 0.04, -0.012], polymer), // trigger guard
        box([0.008, 0.005, 0.02], [0, 0.06, 0], polymer),
        box([0.004, 0.006, 0.014], [0, 0.03, -0.004], dark), // trigger
        box([0.006, 0.008, 0.006], [0, 0.157, 0.069], dark), // front sight
        box([0.02, 0.008, 0.007], [0, -0.022, 0.069], dark), // rear sight
      );
      const muzzle = cylinder(0.006, 0.006, 0.16, 0.166, surface(0x050506, { roughness: 1 }), 8);
      muzzle.position.z = 0.05;
      group.add(muzzle);
      break;
    }
    case 'wheellockPistol': {
      // The wheellock pistol (+z up, y toward the muzzle): a long round iron barrel on a walnut stock that drops to a ball
      // pommel behind the hand, the lock plate with its wheel by the hand.
      const iron = steelMaterial(envMap, { vertexColors: false, color: 0x3a3c40, roughness: 0.45 });
      const barrel = cylinder(0.009, 0.011, 0.02, spec.length, iron, 8);
      barrel.position.z = 0.03;
      const stock = new THREE.Mesh(new THREE.BoxGeometry(0.026, spec.length * 0.55, 0.03), wood);
      stock.position.set(0, spec.length * 0.2, 0.018);
      const grip = new THREE.Mesh(new THREE.BoxGeometry(0.024, spec.handle + 0.04, 0.032), wood);
      grip.position.set(0, -spec.handle / 2 + 0.02, -0.004);
      grip.rotation.x = 0.35;
      const pommel = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 8), wood);
      pommel.position.set(0, -spec.handle - 0.01, -0.025);
      const plate = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.07, 0.03), iron);
      plate.position.set(0.016, 0.03, 0.022);
      const wheel = cylinder(0.014, 0.014, -0.003, 0.003, brass, 12);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(0.021, 0.03, 0.022);
      group.add(barrel, stock, grip, pommel, plate, wheel);
      break;
    }
    case 'adams': {
      // The Adams revolver of 1851 (+z is up, y toward the muzzle): an
      // octagonal barrel forged with a solid frame and its top strap; the
      // five-chambered cylinder in the frame's window, the chamber mouths in
      // front, a cap on each nipple behind; the spurless double-action
      // hammer; the trigger guard and trigger; the grip raked back, a steel
      // butt cap. A lady's cased presentation piece: blued steel with gilt
      // lines down the barrel and gilt bands, the frame engraved with gilt
      // scrollwork, a gilt guard, ivory grip scales.
      const blued = steelMaterial(envMap, { vertexColors: false, color: 0x262a34, roughness: 0.32 });
      const frameSteel = steelMaterial(envMap, { vertexColors: false, color: 0x4a4038, roughness: 0.38 });
      const gilt = steelMaterial(envMap, { vertexColors: false, color: 0xd4af37, roughness: 0.28 });
      const walnut = surface(0xebe2cc, { roughness: 0.4 });
      const chequer = surface(0xf4eedf, { roughness: 0.3 });
      const hole = surface(0x050506, { roughness: 1 });
      const copper = surface(0xb87333, { roughness: 0.35 });
      const bore = 0.05;
      const axis = bore - 0.013;
      const barrel = cylinder(0.0085, 0.0095, 0.066, spec.length, blued, 8);
      barrel.position.z = bore;
      barrel.rotation.y = Math.PI / 8;
      const muzzle = cylinder(0.0055, 0.0055, spec.length - 0.004, spec.length + 0.001, hole, 10);
      muzzle.position.z = bore;
      const lug = box([0.012, 0.05, 0.012], [0, 0.09, bore - 0.012], blued);
      // The frame round the cylinder: top strap, bottom, and the standing breech behind.
      const strap = box([0.016, 0.07, 0.008], [0, 0.03, bore + 0.009], frameSteel);
      const bottom = box([0.02, 0.06, 0.01], [0, 0.032, axis - 0.024], frameSteel);
      const breech = box([0.024, 0.014, 0.05], [0, -0.006, axis - 0.002], frameSteel);
      const cylinderMesh = cylinder(0.0185, 0.0185, 0.008, 0.056, blued, 15);
      cylinderMesh.position.z = axis;
      group.add(barrel, muzzle, lug, strap, bottom, breech, cylinderMesh);
      for (let chamber = 0; chamber < 5; chamber += 1) {
        const angle = (chamber / 5) * Math.PI * 2 + Math.PI / 2;
        const across = Math.cos(angle) * 0.012;
        const up = Math.sin(angle) * 0.012;
        const mouth = cylinder(0.0042, 0.0042, 0.055, 0.0565, hole, 8);
        mouth.position.set(across, 0, axis + up);
        const capOn = cylinder(0.003, 0.003, 0.002, 0.008, copper, 6);
        capOn.position.set(across * 0.85, 0, axis + up * 0.85);
        group.add(mouth, capOn);
      }
      // The spurless hammer rising behind the breech; the foresight at the muzzle.
      const hammer = box([0.008, 0.012, 0.024], [0, -0.016, bore + 0.004], blued, -0.35);
      const foresight = box([0.0025, 0.007, 0.006], [0, spec.length - 0.01, bore + 0.0095], blued);
      // The trigger guard and trigger.
      const guard = new THREE.Mesh(new THREE.TorusGeometry(0.016, 0.0026, 6, 14, Math.PI * 1.15), frameSteel);
      guard.rotation.set(0, Math.PI / 2, Math.PI * 1.0);
      guard.position.set(0, 0.012, axis - 0.034);
      const trigger = box([0.004, 0.005, 0.02], [0, 0.006, axis - 0.03], blued, 0.35);
      // The grip, down and back, chequered, a steel cap.
      const grip = box([0.026, 0.032, 0.095], [0, -0.03, axis - 0.06], walnut, -0.5);
      const chequering = box([0.0275, 0.022, 0.05], [0, -0.034, axis - 0.066], chequer, -0.5);
      const buttCap = box([0.027, 0.034, 0.008], [0, -0.054, axis - 0.104], blued, -0.5);
      group.add(hammer, foresight, guard, trigger, grip, chequering, buttCap);
      // The decoration: gilt lines down the barrel's top flats, gilt bands at
      // the muzzle, the barrel's root and both ends of the cylinder, gilt
      // scrolls engraved on each side of the frame, the guard gilt.
      guard.material = gilt;
      for (const side of [1, -1]) {
        const line = box([0.0012, spec.length - 0.07, 0.0012], [side * 0.0042, (spec.length + 0.066) / 2, bore + 0.0086], gilt);
        group.add(line);
        for (let scroll = 0; scroll < 3; scroll += 1) {
          const curl = new THREE.Mesh(new THREE.TorusGeometry(0.0055 - scroll * 0.0009, 0.0008, 4, 12, Math.PI * 1.4), gilt);
          curl.rotation.set(0, side * Math.PI / 2, scroll * 1.9);
          curl.position.set(side * 0.0112, 0.012 + scroll * 0.014, axis - 0.012 + (scroll % 2) * 0.008);
          group.add(curl);
        }
      }
      for (const [y, radius] of [[spec.length - 0.004, 0.0099], [0.068, 0.0101]]) {
        const band = cylinder(radius, radius, y - 0.004, y, gilt, 8);
        band.position.z = bore;
        band.rotation.y = Math.PI / 8;
        group.add(band);
      }
      for (const y of [0.0095, 0.0545]) {
        const band = cylinder(0.019, 0.019, y - 0.0015, y + 0.0015, gilt, 15);
        band.position.z = axis;
        group.add(band);
      }
      break;
    }
    case 'rifle': {
      // An AR-15 carbine: upper and lower receiver, a free-float handguard,
      // the barrel and flash hider, a curved 30-round magazine, the pistol
      // grip, the buffer tube and collapsible stock, a red-dot optic (+z up).
      const polymer = surface(0x1d1f23, { roughness: 0.7 });
      const anodised = steelMaterial(envMap, { vertexColors: false, color: 0x26282c, roughness: 0.55 });
      const barrel = cylinder(0.008, 0.008, 0.44, spec.length, anodised, 8);
      barrel.position.z = 0.04;
      const buffer = cylinder(0.014, 0.014, -spec.handle + 0.06, -0.02, anodised, 10);
      buffer.position.z = 0.03;
      const optic = cylinder(0.018, 0.018, 0.05, 0.14, anodised, 12);
      optic.position.z = 0.095;
      // The magazine is its own piece: changed in a reload, out of the well and in the hand (drawHeld, reloadProps).
      const magazine = box([0.02, 0.05, 0.14], [0, 0.12, -0.04], polymer, 0.2);
      group.userData.magazine = magazine;
      group.add(
        box([0.03, 0.27, 0.05], [0, 0.07, 0.035], anodised), // receivers
        box([0.038, 0.26, 0.042], [0, 0.32, 0.04], polymer), // handguard
        magazine,
        box([0.024, 0.035, 0.085], [0, -0.01, -0.03], polymer, -0.35), // pistol grip
        box([0.032, 0.14, 0.06], [0, -spec.handle + 0.07, 0.02], polymer), // stock
        box([0.008, 0.03, 0.02], [0, 0.09, 0.07], anodised), // optic mount
        barrel, buffer, optic,
      );
      break;
    }
    case 'flamethrower': {
      // The M2's wand (+z up): a steel tube from the rear grip and valve to the nozzle, the front grip, the igniter cylinder under
      // the muzzle; the hose from its back end (to the tanks: flameview.js).
      const olive = surface(0x3d4434, { roughness: 0.6 });
      const steel = steelMaterial(envMap, { vertexColors: false, color: 0x2e3034, roughness: 0.5 });
      const tube = cylinder(0.016, 0.016, -spec.handle, spec.length - 0.06, steel, 10);
      const nozzle = cylinder(0.024, 0.02, spec.length - 0.08, spec.length, steel, 10);
      const igniter = cylinder(0.022, 0.022, spec.length - 0.3, spec.length - 0.12, olive, 10);
      igniter.position.z = -0.035;
      const hose = cylinder(0.014, 0.014, -spec.handle - 0.25, -spec.handle, surface(0x18191b, { roughness: 0.9 }), 8);
      group.add(
        tube, nozzle, igniter, hose,
        box([0.04, 0.12, 0.05], [0, 0.02, -0.01], olive), // valve body
        box([0.026, 0.035, 0.09], [0, -0.03, -0.05], olive, -0.3), // rear grip
        box([0.026, 0.035, 0.09], [0, 0.32, -0.05], olive, 0.2), // front grip
      );
      break;
    }
    case 'armRifle':
    case 'armShotgun': {
      // A combat bot's forearm weapon, from the wrist on (the forearm's own
      // plate is the body's): a dark housing banded in the accent colour,
      // the barrel out of it. The rifle's heavy blade runs under its barrel
      // past the muzzle (edge +z); the shotgun's thick barrel ends in a
      // flanged muzzle, the mace's head.
      const casing = surface(0x43464c, { roughness: 0.55 });
      const accent = surface(0xd97757, { roughness: 0.5 });
      const gunmetal = steelMaterial(envMap, { vertexColors: false, color: 0x2a2b2f, roughness: 0.45 });
      if (kind === 'armRifle') {
        const barrel = cylinder(0.011, 0.011, 0.04, spec.muzzle[0], gunmetal, 10);
        barrel.position.z = -0.022;
        const brake = cylinder(0.017, 0.017, spec.muzzle[0] - 0.04, spec.muzzle[0], gunmetal, 10);
        brake.position.z = -0.022;
        const blade = bladeMesh(bladeGeometry(0.05, spec.length - 0.05, 0.062, 0.012, 0.16), polished);
        blade.position.z = 0.016;
        group.add(box([0.07, 0.12, 0.08], [0, 0.03, 0], casing), box([0.072, 0.022, 0.082], [0, 0.07, 0], accent), barrel, brake, blade);
      } else {
        const barrel = cylinder(0.024, 0.024, 0.04, spec.length - 0.1, gunmetal, 12);
        const head = cylinder(0.042, 0.038, spec.length - 0.12, spec.length, gunmetal, 12);
        group.add(box([0.1, 0.15, 0.1], [0, 0.04, 0], casing), box([0.102, 0.025, 0.102], [0, 0.09, 0], accent), barrel, head);
        for (let flange = 0; flange < 6; flange += 1) {
          const angle = (flange / 6) * Math.PI * 2;
          const fin = box([0.012, 0.1, 0.03], [Math.cos(angle) * 0.048, spec.length - 0.06, Math.sin(angle) * 0.048], casing);
          fin.rotation.y = -angle;
          group.add(fin);
        }
      }
      break;
    }
    case 'shotgun': {
      // A pump shotgun: the receiver, a long barrel over the magazine tube,
      // the sliding pump (fore-end) under it, a synthetic stock (+z up).
      const polymer = surface(0x1d1f23, { roughness: 0.7 });
      const blued = steelMaterial(envMap, { vertexColors: false, color: 0x2c2e33, roughness: 0.45 });
      const barrel = cylinder(0.011, 0.011, 0.08, spec.length, blued, 10);
      barrel.position.z = 0.04;
      const tube = cylinder(0.01, 0.01, 0.12, spec.length - 0.1, blued, 10);
      tube.position.z = 0.012;
      group.add(
        box([0.034, 0.2, 0.06], [0, 0.03, 0.025], blued), // receiver
        box([0.044, 0.17, 0.046], [0, 0.36, 0.012], polymer), // pump
        box([0.026, 0.04, 0.085], [0, -0.02, -0.03], polymer, -0.35), // grip
        box([0.036, spec.handle - 0.02, 0.07], [0, -spec.handle / 2 - 0.02, 0.0], polymer, 0.1), // stock
        barrel, tube,
      );
      break;
    }
    case 'matchlock':
    case 'spearGun': {
      // (The spear-gun is the matchlock with a spear point fixed beside its muzzle: drawn below.)
      const muzzle = spec.muzzle?.[0] ?? spec.length;
      // A teppō / arquebus: a long octagonal iron barrel on a slender wooden
      // stock, brass bands, the serpentine and pan by the trigger hand with
      // the match smouldering in it, the ramrod under the barrel (+z is up).
      const barrelIron = steelMaterial(envMap, { vertexColors: false, color: 0x3a3c40, roughness: 0.45 });
      const barrel = cylinder(0.011, 0.014, 0, muzzle, barrelIron, 8);
      barrel.position.z = 0.03;
      const stock = new THREE.Mesh(new THREE.BoxGeometry(0.032, spec.handle + 0.12, 0.05), wood);
      stock.position.set(0, -spec.handle / 2 + 0.04, -0.005);
      stock.rotation.x = 0.08;
      const forestock = new THREE.Mesh(new THREE.BoxGeometry(0.03, muzzle - 0.12, 0.026), wood);
      forestock.position.set(0, (muzzle - 0.12) / 2 + 0.04, 0.012);
      const ramrod = cylinder(0.004, 0.004, 0.08, muzzle - 0.04, dark, 6);
      ramrod.position.z = -0.006;
      const lock = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.07, 0.02), brass);
      lock.position.set(0, 0.03, 0.022);
      const serpentine = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.006, 0.04), brass);
      serpentine.position.set(0.02, 0.0, 0.045);
      serpentine.rotation.x = -0.5;
      const ember = new THREE.Mesh(new THREE.SphereGeometry(0.006, 6, 4), new THREE.MeshBasicMaterial({ color: 0xff6a1a }));
      ember.position.set(0.02, 0.012, 0.064);
      group.add(barrel, stock, forestock, ramrod, lock, serpentine, ember);
      for (const at of [0.35, 0.7, 0.96]) {
        const band = cylinder(0.016, 0.016, at - 0.008, at + 0.008, brass, 8);
        band.position.z = 0.03;
        group.add(band);
      }
      if (kind === 'spearGun') {
        // The point: an iron socket clamped under the muzzle, the leaf-shaped head on past it below the barrel's line.
        const socket = cylinder(0.013, 0.013, muzzle - 0.1, muzzle + 0.02, steel, 10);
        const blade = bladeMesh(bladeGeometry(muzzle + 0.02, spec.length - muzzle - 0.02, 0.03, 0.012, 0.35), polished);
        group.add(socket, blade);
      }
      break;
    }
    case 'pilum': {
      // The pilum in the hand, held to throw: its butt behind the hand, its iron ahead.
      pilumParts(group, -spec.handle, spec.length);
      break;
    }
    case 'flintlock': {
      // The flintlock musket (+z up): a round browned barrel on a full walnut stock to near the muzzle, brass butt plate,
      // trigger guard and pipes, the lock by the trigger hand (the cock with its flint over the frizzen and pan), the steel
      // ramrod under the barrel, the socket bayonet fixed below the muzzle, its triangular blade on past it.
      const barrelIron = steelMaterial(envMap, { vertexColors: false, color: 0x4a4c50, roughness: 0.4 });
      const muzzle = spec.muzzle[0];
      const barrel = cylinder(0.01, 0.012, 0, muzzle, barrelIron, 10);
      barrel.position.z = 0.03;
      const walnut = surface(0x5a3a22, { roughness: 0.55 });
      const butt = new THREE.Mesh(new THREE.BoxGeometry(0.036, spec.handle + 0.08, 0.075), walnut);
      butt.position.set(0, -spec.handle / 2 + 0.02, -0.015);
      butt.rotation.x = 0.1;
      const forestock = new THREE.Mesh(new THREE.BoxGeometry(0.032, muzzle - 0.18, 0.026), walnut);
      forestock.position.set(0, (muzzle - 0.18) / 2 + 0.04, 0.014);
      const plate = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.012, 0.08), brass);
      plate.position.set(0, -spec.handle - 0.02, -0.02);
      const ramrod = cylinder(0.003, 0.003, 0.08, muzzle - 0.02, steel, 6);
      ramrod.position.z = -0.004;
      const lockPlate = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.12, 0.026), barrelIron);
      lockPlate.position.set(0.019, 0.03, 0.022);
      const cock = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.012, 0.035), barrelIron);
      cock.position.set(0.022, 0.0, 0.045);
      cock.rotation.x = 0.6;
      const frizzen = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.006, 0.024), barrelIron);
      frizzen.position.set(0.022, 0.05, 0.048);
      const guard = new THREE.Mesh(new THREE.TorusGeometry(0.018, 0.003, 4, 10, Math.PI), brass);
      guard.position.set(0, -0.02, -0.03);
      guard.rotation.y = Math.PI / 2;
      group.add(barrel, butt, forestock, plate, ramrod, lockPlate, cock, frizzen, guard);
      for (const at of [0.4, 0.75]) {
        const pipe = cylinder(0.006, 0.006, at - 0.012, at + 0.012, brass, 6);
        pipe.position.z = -0.004;
        group.add(pipe);
      }
      // The bayonet: its socket round the muzzle, an elbow down, the blade on past it below the barrel.
      const socket = cylinder(0.014, 0.014, muzzle - 0.08, muzzle, steel, 10);
      socket.position.z = 0.03;
      const blade = bladeMesh(bladeGeometry(muzzle + 0.02, spec.length - muzzle - 0.02, 0.022, 0.01, 0.2), polished);
      blade.position.z = 0.0;
      group.add(socket, blade);
      break;
    }
    case 'crossbow':
    case 'nu': {
      // A crossbow (+z is up, y along the tiller): the tiller from the butt
      // to the nose, the prod across the nose, the string drawn back to the
      // nut, the trigger under it. The European one has a steel prod and a
      // stirrup at the nose to span it by; the Chinese nu a long lacquered
      // composite prod, a bronze lock box with its sighting post, no stirrup.
      const chinese = kind === 'nu';
      const nose = spec.length;
      const tiller = new THREE.Mesh(new THREE.BoxGeometry(0.034, nose + spec.handle, 0.044), wood);
      tiller.position.set(0, (nose - spec.handle) / 2, 0);
      group.add(tiller);
      const span = chinese ? 0.44 : 0.33;
      const prodMaterial = chinese ? surface(0x1c1612, { roughness: 0.45 }) : steelMaterial(envMap, { vertexColors: false, color: 0x8a8e96, roughness: 0.35 });
      // Drawn: the prod's arms bent back toward the nut.
      const tips = [-1, 1].map((side) => new THREE.Vector3(side * span, nose - (chinese ? 0.13 : 0.11), 0.03));
      const prod = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([tips[0], new THREE.Vector3(-span * 0.5, nose - 0.04, 0.03), new THREE.Vector3(0, nose - 0.02, 0.03), new THREE.Vector3(span * 0.5, nose - 0.04, 0.03), tips[1]]), 20, chinese ? 0.01 : 0.008, 6, false), prodMaterial);
      group.add(prod);
      const nut = new THREE.Vector3(0, chinese ? 0.03 : 0.06, 0.03);
      const cord = surface(0xe8e0c8, { roughness: 0.9 });
      for (const tip of tips) {
        const length = tip.distanceTo(nut);
        const string = new THREE.Mesh(new THREE.CylinderGeometry(0.0025, 0.0025, length, 4), cord);
        string.position.copy(tip).add(nut).multiplyScalar(0.5);
        string.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), nut.clone().sub(tip).normalize());
        group.add(string);
      }
      if (chinese) {
        // The bronze lock box under the nut, its sighting post (wangshan), the trigger hanging below.
        const lock = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.11, 0.05), brass);
        lock.position.set(0, 0.02, 0.01);
        const sight = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.012, 0.05), brass);
        sight.position.set(0, -0.02, 0.055);
        const trigger = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.014, 0.07), brass);
        trigger.position.set(0, -0.02, -0.045);
        // Bindings round the prod's middle and arms.
        for (const x of [-span * 0.55, 0, span * 0.55]) {
          const binding = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.02, 8), surface(0x8a1a14, { roughness: 0.8 }));
          binding.rotation.z = Math.PI / 2;
          binding.position.set(x, nose - (x === 0 ? 0.02 : 0.045), 0.03);
          group.add(binding);
        }
        group.add(lock, sight, trigger);
      } else {
        // The steel nut, the long trigger lever under the tiller, the stirrup at the nose.
        const nutMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.03, 10), steel);
        nutMesh.rotation.z = Math.PI / 2;
        nutMesh.position.copy(nut);
        const lever = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.2, 0.01), steel);
        lever.position.set(0, -0.06, -0.035);
        lever.rotation.x = 0.12;
        const stirrup = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.007, 6, 16), steel);
        stirrup.position.set(0, nose + 0.05, 0);
        const binding = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.03, 0.06), surface(0x3a2416, { roughness: 0.8 }));
        binding.position.set(0, nose - 0.02, 0.02);
        group.add(nutMesh, lever, stirrup, binding);
      }
      break;
    }
    case 'rapier': {
      // A long, slender blade; a swept hilt of curving bars round the hand, a cup, a long cross.
      group.add(bladeMesh(bladeGeometry(0.03, spec.length - 0.03, 0.018, 0.006, 0.25), polished));
      const cross = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.012, 0.26), steel);
      cross.position.y = 0.02;
      const cup = new THREE.Mesh(new THREE.SphereGeometry(0.045, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), steel);
      cup.position.y = 0.03;
      cup.rotation.x = Math.PI;
      group.add(cross, cup);
      for (const side of [1, -1]) {
        const bar = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.004, 6, 14, Math.PI), steel);
        bar.position.set(0, -0.03, side * 0.02);
        bar.rotation.y = Math.PI / 2;
        group.add(bar);
      }
      const grip = cylinder(0.013, 0.014, -spec.handle + 0.02, 0.012, surface(0x2a1d14, { roughness: 0.8 }));
      const pommel = new THREE.Mesh(new THREE.SphereGeometry(0.022, 12, 10), steel);
      pommel.position.y = -spec.handle;
      group.add(grip, pommel);
      break;
    }
    case 'espada': {
      // A Spanish cut-and-thrust sword: a narrow straight blade, a cross with
      // long quillons and a side ring, a wire-bound grip, a round pommel.
      group.add(bladeMesh(bladeGeometry(0.03, spec.length - 0.03, 0.03, 0.006, 0.12), polished));
      const cross = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.016, 0.22), steel);
      cross.position.y = 0.022;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.004, 6, 14), steel);
      ring.position.set(0.03, 0.05, 0);
      ring.rotation.y = Math.PI / 2;
      const grip = cylinder(0.014, 0.015, -spec.handle + 0.02, 0.012, surface(0x2a1d14, { roughness: 0.8 }));
      const pommel = new THREE.Mesh(new THREE.SphereGeometry(0.024, 12, 10), steel);
      pommel.position.y = -spec.handle;
      group.add(cross, ring, grip, pommel);
      break;
    }
    case 'macuahuitl': {
      // A flat oak paddle, its two edges set with black obsidian teeth.
      const oak = surface(0x5a3a22, { roughness: 0.7 });
      const paddle = new THREE.Mesh(new THREE.BoxGeometry(0.016, spec.length - spec.strikeFrom + 0.1, 0.075), oak);
      paddle.position.y = (spec.length + spec.strikeFrom - 0.1) / 2;
      group.add(paddle, cylinder(0.016, 0.018, -spec.handle, spec.strikeFrom, oak, 8));
      const glass = new THREE.MeshStandardMaterial({ color: 0x0b0b10, roughness: 0.08, metalness: 0.3 });
      for (let tooth = 0; tooth < 7; tooth += 1) {
        const y = spec.strikeFrom + ((spec.length - spec.strikeFrom - 0.04) * tooth) / 6;
        for (const side of [1, -1]) {
          const blade = new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.06, 0.025), glass);
          blade.position.set(0, y, side * 0.045);
          group.add(blade);
        }
      }
      break;
    }
    case 'tepoztopilli': {
      // A long shaft and a broad wooden head, edged with obsidian.
      const headStart = spec.length - 0.36;
      group.add(cylinder(0.015, 0.017, -spec.handle, headStart + 0.02, wood, 8));
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.36, 0.08), surface(0x6a4428, { roughness: 0.7 }));
      head.position.y = headStart + 0.18;
      const point = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.08, 4), surface(0x6a4428));
      point.position.y = spec.length + 0.02;
      group.add(head, point);
      const glass = new THREE.MeshStandardMaterial({ color: 0x0b0b10, roughness: 0.08, metalness: 0.3 });
      for (let tooth = 0; tooth < 5; tooth += 1) {
        for (const side of [1, -1]) {
          const blade = new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.05, 0.02), glass);
          blade.position.set(0, headStart + 0.04 + tooth * 0.07, side * 0.048);
          group.add(blade);
        }
      }
      break;
    }
    case 'staff': {
      // A plain wooden staff, a little thicker at the middle; iron ferrules at both ends.
      group.add(cylinder(0.014, 0.017, -spec.handle, 0, wood, 10), cylinder(0.017, 0.014, 0, spec.length, wood, 10));
      group.add(cylinder(0.016, 0.016, spec.length - 0.05, spec.length, dark, 10), cylinder(0.016, 0.016, -spec.handle, -spec.handle + 0.05, dark, 10));
      break;
    }
    case 'kanabo': {
      // An oak club swelling to an eight-sided head, rows of iron studs from above the grip to the end (`strikeFrom`), a grip and a pommel ring.
      const oak = surface(0x3a2416, { roughness: 0.75 });
      const body = new THREE.Mesh(new THREE.CylinderGeometry(spec.radius * 1.15, spec.radius * 0.45, spec.length + spec.handle, 8), oak);
      body.position.y = (spec.length - spec.handle) / 2;
      group.add(body);
      const studs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.011, 6, 4), steelMaterial(envMap, { vertexColors: false, color: 0x5a5c62, roughness: 0.5 }), 8 * 7);
      const place = new THREE.Object3D();
      let at = 0;
      for (let row = 0; row < 7; row += 1) {
        const y = spec.strikeFrom + ((spec.length - spec.strikeFrom - 0.04) * row) / 6;
        const radius = spec.radius * 0.45 + (spec.radius * 0.7 * (y + spec.handle)) / (spec.length + spec.handle);
        for (let around = 0; around < 8; around += 1) {
          const angle = ((around + (row % 2) * 0.5) / 8) * Math.PI * 2;
          place.position.set(Math.cos(angle) * radius, y, Math.sin(angle) * radius);
          place.updateMatrix();
          studs.setMatrixAt(at, place.matrix);
          at += 1;
        }
      }
      const pommel = new THREE.Mesh(new THREE.TorusGeometry(0.02, 0.006, 6, 12), steelMaterial(envMap, { vertexColors: false, color: 0x5a5c62 }));
      pommel.position.y = -spec.handle;
      group.add(studs, pommel);
      break;
    }
    case 'threeEyed': {
      // Three short iron barrels bound in a triangle on the end of a wooden
      // shaft, iron bands round them, a touch-hole on each.
      const iron = steelMaterial(envMap, { vertexColors: false, color: 0x3a3c40, roughness: 0.55 });
      group.add(cylinder(0.018, 0.02, -spec.handle, spec.strikeFrom + 0.02, wood, 10));
      for (let barrel = 0; barrel < 3; barrel += 1) {
        const angle = (barrel / 3) * Math.PI * 2;
        const tube = cylinder(0.019, 0.022, spec.strikeFrom, spec.length, iron, 10);
        tube.position.x = Math.cos(angle) * 0.022;
        tube.position.z = Math.sin(angle) * 0.022;
        const hole = new THREE.Mesh(new THREE.SphereGeometry(0.005, 6, 4), dark);
        hole.position.set(Math.cos(angle) * 0.04, spec.strikeFrom + 0.06, Math.sin(angle) * 0.04);
        group.add(tube, hole);
      }
      for (const y of [spec.strikeFrom + 0.03, spec.length - 0.02]) group.add(cylinder(0.05, 0.05, y - 0.015, y + 0.015, iron, 12));
      break;
    }
    case 'torch': {
      // A pitch-pine torch (weapons.js torch): a pale pine stave, and at its end the head, splints of resin-dark heartwood bound
      // round it with two turns of cord, charred black where it burns (its flames are flameview.js's).
      const pine = surface(0x8a6a42, { roughness: 0.85 });
      const charred = surface(0x1a130d, { roughness: 1 });
      const cord = surface(0x4a3c28, { roughness: 0.9 });
      const from = spec.length - spec.torch.head;
      group.add(cylinder(0.015, 0.014, -spec.handle, from + 0.02, pine, 8));
      for (let splint = 0; splint < 7; splint += 1) {
        const angle = (splint / 7) * Math.PI * 2;
        const piece = cylinder(0.011, 0.008, from - 0.01, spec.length - 0.005 * (splint % 3), splint % 2 ? charred : surface(0x2e1f12, { roughness: 0.95 }), 5);
        piece.position.x = Math.cos(angle) * (spec.radius - 0.012);
        piece.position.z = Math.sin(angle) * (spec.radius - 0.012);
        group.add(piece);
      }
      for (const y of [from + 0.02, from + 0.07]) group.add(cylinder(spec.radius + 0.002, spec.radius + 0.002, y, y + 0.012, cord, 10));
      break;
    }
    case 'baton': {
      group.add(cylinder(0.017, 0.016, -spec.handle, spec.length, dark, 12));
      const knob = new THREE.Mesh(new THREE.SphereGeometry(0.021, 10, 8), dark);
      knob.position.y = -spec.handle;
      group.add(knob, cylinder(0.019, 0.019, -spec.handle + 0.01, 0.06, surface(0x2c2c32, { roughness: 0.9 }), 12));
      break;
    }
    case 'longsword': {
      group.add(bladeMesh(bladeGeometry(0.05, spec.length - 0.05, 0.045, 0.008, 0.22), polished));
      const guard = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.022, 0.24), steel);
      guard.position.y = 0.04;
      const pommel = new THREE.Mesh(new THREE.SphereGeometry(0.026, 12, 10), steel);
      pommel.position.y = -spec.handle;
      group.add(guard, pommel, cylinder(0.015, 0.016, -spec.handle + 0.02, 0.03, leather));
      break;
    }
    case 'zweihander': {
      // The Landsknecht's two-hand sword (weapons.js zweihander; the Cleveland, Joanneum and Royal Armouries swords): past the
      // ricasso a long straight blade of flattened diamond section tapering to a narrow point; the ricasso unsharpened, bound
      // in leather for the off hand, ending in the two parrying hooks that stand out ~7 cm to each side; the great straight
      // cross with its tips turned a little towards the point and a side ring looping out over each flat; a long grip swelling
      // at its middle, bound in leather, and a pear-shaped pommel.
      const guard = spec.crossGuard;
      const hooksAt = guard.hooks.at;
      group.add(bladeMesh(bladeGeometry(hooksAt, spec.length - hooksAt, 0.05, 0.009, 0.34), polished));
      group.add(bladeMesh(bladeGeometry(guard.cross.at, hooksAt - guard.cross.at + 0.01, 0.036, 0.011, 0.001), polished));
      group.add(cylinder(0.0165, 0.0165, guard.cross.at + 0.03, hooksAt - 0.03, leather, 10));
      for (const side of [1, -1]) {
        const hook = new THREE.Mesh(new THREE.BoxGeometry(0.009, 0.012, guard.hooks.half), steel);
        hook.position.set(0, hooksAt - 0.006, side * (0.018 + guard.hooks.half / 2));
        hook.rotation.x = side * -0.45;
        const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.006, guard.cross.half, 8), steel);
        arm.rotation.x = Math.PI / 2;
        arm.position.set(0, guard.cross.at, side * (guard.cross.half / 2 + 0.01));
        const tip = new THREE.Mesh(new THREE.SphereGeometry(0.011, 8, 6), steel);
        tip.position.set(0, guard.cross.at + 0.02, side * (guard.cross.half + 0.01));
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.0055, 6, 16), steel);
        // (In the plane of the blade's axis and its flats: it loops out over the flat, square to the cross.)
        ring.position.set(side * 0.045, guard.cross.at + 0.01, 0);
        group.add(hook, arm, tip, ring);
      }
      const block = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.03, 0.05), steel);
      block.position.y = guard.cross.at;
      group.add(block);
      group.add(cylinder(0.016, 0.019, -spec.handle * 0.5, 0.0, leather, 10), cylinder(0.019, 0.016, -spec.handle + 0.05, -spec.handle * 0.5, leather, 10));
      const pommel = new THREE.Mesh(new THREE.SphereGeometry(0.03, 12, 10), steel);
      pommel.scale.set(1, 1.35, 1);
      pommel.position.y = -spec.handle + 0.02;
      group.add(pommel);
      break;
    }
    case 'wakizashi':
    case 'odachi':
    case 'katana': {
      // One curve from the pommel to the point, the hilt carrying it on; zero at the grip.
      const sori = 0.045;
      const span = spec.handle + spec.length;
      const along = (y) => Math.sin((Math.PI * (y + spec.handle)) / span);
      const bend = (y) => -sori * (along(y) - along(0));
      const slope = (y) => (bend(y + 0.001) - bend(y - 0.001)) / 0.002;
      // A fitting set square to the curve at y.
      const onCurve = (mesh, y) => {
        mesh.position.set(0, y, bend(y));
        mesh.rotation.x = Math.atan(slope(y));
        return mesh;
      };
      group.add(bladeMesh(bladeGeometry(0.04, spec.length - 0.04, 0.032, 0.007, 0.08, bend), polished));
      const handlePath = new THREE.CatmullRomCurve3(Array.from({ length: 7 }, (_, index) => {
        const y = -spec.handle + ((spec.handle + 0.026) * index) / 6;
        return new THREE.Vector3(0, y, bend(y));
      }));
      const tsuka = new THREE.Mesh(new THREE.TubeGeometry(handlePath, 12, 0.0165, 8, false), surface(0x14161f, { roughness: 0.8 }));
      const tsuba = onCurve(new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.008, 18), surface(0x2a2420, { roughness: 0.5 })), 0.03);
      const habaki = onCurve(new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.026, 8), brass), 0.047);
      const kashira = onCurve(new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.016, 8), brass), -spec.handle - 0.004);
      group.add(tsuka, tsuba, habaki, kashira);
      break;
    }
    case 'dagger':
    case 'knife': {
      group.add(bladeMesh(bladeGeometry(0.02, spec.length - 0.02, 0.026, 0.005, 0.07), polished));
      const guard = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.01, 0.05), dark);
      guard.position.y = 0.016;
      group.add(guard, cylinder(0.014, 0.015, -spec.handle, 0.012, dark));
      break;
    }
    case 'warhammer': {
      // The war hammer of the 16th c. (the Met's, c. 1550-1600): a squared ash haft, steel langets riveted down its front a long
      // way from the head; at the head a knop, a leaf-shaped top spike, on the face side a short block ending in a crowned face
      // of three prongs (to bite and not glance), and behind it a curved fluke drooping to its point.
      const head = spec.length - 0.16;
      group.add(cylinder(0.018, 0.02, -spec.handle, head + 0.02, wood, 4));
      const langetFrom = head - (spec.build?.langets ?? 0.35) * 2.4;
      group.add(...langets(langetFrom, head, 0.02, steel, steel));
      const knop = new THREE.Mesh(new THREE.TorusGeometry(0.02, 0.007, 6, 12), steel);
      knop.rotation.x = Math.PI / 2;
      knop.position.y = head + 0.04;
      group.add(knop);
      group.add(bladeMesh(bladeGeometry(head + 0.05, spec.length + 0.1 - head, 0.05, 0.012, 0.55), polished));
      const block = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.05, 0.14), steel);
      block.position.set(0, head, 0.04);
      group.add(block);
      for (const [dy, dx] of [[0.014, 0.012], [0.014, -0.012], [-0.014, 0]]) {
        const prong = new THREE.Mesh(new THREE.ConeGeometry(0.008, 0.035, 5), steel);
        prong.rotation.x = Math.PI / 2;
        prong.position.set(dx, head + dy, 0.125);
        group.add(prong);
      }
      group.add(flatPiece([[-0.015, 0.024], ...curveBetween([-0.05, 0.026], [-0.15, 0.03], [-0.21, -0.06], 6), ...curveBetween([-0.21, -0.06], [-0.13, -0.02], [-0.05, -0.024], 6), [-0.015, -0.024]], 0.012, head, polished));
      const butt = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.06, 8), steel);
      butt.rotation.x = Math.PI;
      butt.position.y = -spec.handle - 0.03;
      group.add(butt);
      break;
    }
    case 'halberd':
    case 'halberdEtched': {
      // The halberd. Plain (the foot's, c. 1500): an axe blade whose concave edge runs between an upswept horn and a down-
      // pointing one, a short fluke cut in a bat's wing behind it, a long square top spike. Etched (a lord's guard's, the
      // Met's of the 1580s): crescent blade and crescent hook, both pierced and etched, blued and gilt, a knop under a longer spike.
      const etched = Boolean(spec.etched);
      const blade = etched ? steelMaterial(envMap, { vertexColors: false, color: 0x7a6a52, roughness: 0.42 }) : steel;
      const gilt = steelMaterial(envMap, { vertexColors: false, color: 0xc9a24a, roughness: 0.35 });
      const head = spec.length - (etched ? 0.5 : 0.4);
      group.add(cylinder(0.017, 0.019, -spec.handle, head + 0.06, etched ? surface(0x2a1a12, { roughness: 0.5 }) : wood, 8));
      group.add(...langets(head - 0.3, head + 0.07, 0.019, blade, etched ? gilt : blade));
      if (etched) {
        for (const at of [head - 0.2, head - 0.12, head - 0.04]) {
          const boss = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.004, 10), gilt);
          boss.rotation.z = Math.PI / 2;
          boss.position.set(0.024, at, 0);
          group.add(boss);
        }
        const knop = new THREE.Mesh(new THREE.SphereGeometry(0.02, 10, 8), blade);
        knop.position.y = head + 0.085;
        group.add(cylinder(0.012, 0.016, head + 0.03, head + 0.07, blade, 8));
        group.add(knop);
        // Crescent blade (its two horns curving up and down) and crescent hook, pierced by the gaps between their arms.
        group.add(flatPiece([[0.015, 0.06], [0.07, 0.07], ...curveBetween([0.1, 0.08], [0.17, 0.12], [0.2, 0.2], 5), ...curveBetween([0.2, 0.2], [0.12, 0.02], [0.2, -0.2], 10), ...curveBetween([0.2, -0.2], [0.15, -0.12], [0.08, -0.07], 5), [0.015, -0.05]], 0.006, head, blade));
        group.add(flatPiece([[-0.015, 0.05], ...curveBetween([-0.05, 0.05], [-0.12, 0.07], [-0.19, 0.13], 5), ...curveBetween([-0.19, 0.13], [-0.1, 0.0], [-0.17, -0.12], 8), ...curveBetween([-0.17, -0.12], [-0.08, -0.05], [-0.015, -0.035], 5)], 0.006, head, blade));
        group.add(bladeMesh(bladeGeometry(head + 0.12, spec.length + 0.12 - head - 0.12, 0.02, 0.012, 0.15), polished));
      } else {
        group.add(flatPiece([[0.015, 0.07], [0.1, 0.085], [0.19, 0.12], ...curveBetween([0.19, 0.12], [0.12, 0], [0.17, -0.12], 8), [0.1, -0.06], [0.05, -0.045], [0.015, -0.04]], 0.007, head, blade));
        group.add(flatPiece([[-0.015, 0.06], [-0.11, 0.075], [-0.085, 0.04], [-0.1, 0.02], [-0.06, 0.0], [-0.015, -0.02]], 0.007, head, blade));
        group.add(bladeMesh(bladeGeometry(head + 0.06, spec.length + 0.1 - head - 0.06, 0.022, 0.012, 0.15), polished));
      }
      const butt = new THREE.Mesh(new THREE.ConeGeometry(0.019, 0.05, 8), blade);
      butt.rotation.x = Math.PI;
      butt.position.y = -spec.handle - 0.025;
      group.add(butt);
      break;
    }
    case 'naginata': {
      // A long shaft and a long curving blade on its end.
      const bladeStart = spec.strikeFrom - 0.06;
      const bladeLength = spec.length - bladeStart;
      group.add(cylinder(0.016, 0.018, -spec.handle, bladeStart + 0.02, surface(0x3a1e14, { roughness: 0.6 }), 10));
      const bend = (y) => -0.06 * ((y - bladeStart) / bladeLength) ** 2;
      group.add(bladeMesh(bladeGeometry(bladeStart, bladeLength, 0.045, 0.008, 0.14, bend), polished));
      const collar = cylinder(0.022, 0.022, bladeStart - 0.06, bladeStart + 0.01, brass, 10);
      const tsuba = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.008, 16), surface(0x2a2420, { roughness: 0.5 }));
      tsuba.position.y = bladeStart - 0.07;
      const ishizuki = cylinder(0.019, 0.016, -spec.handle - 0.05, -spec.handle + 0.01, brass, 10);
      group.add(collar, tsuba, ishizuki);
      break;
    }
    case 'longSpear':
    case 'qiang':
    case 'qiLongSpear': {
      // (The Chinese spears with the red horsehair tassel at the socket's foot, 红缨.)
      const headStart = spec.length - 0.28;
      group.add(cylinder(0.015, 0.017, -spec.handle, headStart + 0.02, wood, 8));
      group.add(bladeMesh(bladeGeometry(headStart, 0.28, 0.055, 0.012, 0.18), polished));
      const socket = cylinder(0.013, 0.018, headStart - 0.07, headStart + 0.01, steel, 8);
      group.add(socket);
      if (kind !== 'longSpear') {
        const tassel = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.13, 10, 1, true), surface(0xb3161b, { roughness: 0.95 }));
        tassel.material.side = THREE.DoubleSide;
        tassel.position.y = headStart - 0.12;
        group.add(tassel);
      }
      break;
    }
    case 'nagaeYari': {
      // The ashigaru's issue pole: a long lacquered shaft, a bound collar and a small straight head (no cross blade).
      const lacquer = surface(0x2a1612, { roughness: 0.45 });
      const headStart = spec.strikeFrom;
      group.add(cylinder(0.014, 0.018, -spec.handle, headStart - 0.05, lacquer, 8));
      group.add(cylinder(0.019, 0.019, headStart - 0.09, headStart - 0.03, surface(0x8a6a2a, { roughness: 0.6 }), 8));
      group.add(cylinder(0.012, 0.017, headStart - 0.05, headStart + 0.02, steel, 8));
      group.add(bladeMesh(bladeGeometry(headStart, spec.length - headStart, 0.03, 0.011, 0.12), polished));
      group.add(cylinder(0.018, 0.016, -spec.handle - 0.04, -spec.handle + 0.02, steel, 8));
      break;
    }
    case 'pike': {
      // The pike: a long ash shaft, a small leaf head on langets (the iron strips nailed down the shaft so a
      // sword could not lop the head off), a butt cap.
      const headStart = spec.length - 0.22;
      group.add(cylinder(0.014, 0.018, -spec.handle, headStart + 0.02, wood, 8));
      group.add(bladeMesh(bladeGeometry(headStart, 0.22, 0.04, 0.01, 0.14), polished));
      group.add(cylinder(0.016, 0.016, headStart - 0.6, headStart + 0.01, dark, 6));
      group.add(cylinder(0.019, 0.017, -spec.handle - 0.04, -spec.handle + 0.02, steel, 8));
      break;
    }
    case 'langxian': {
      // The wolf-brush: a whole bamboo, thick at the butt and tapering, its
      // nodes ringed; along the upper part the side branches left on in
      // tiers, each tier a whorl of stiff twigs raking forward to the brush's
      // width (spec.radius); the small iron spearhead at the top. The twigs are
      // one mesh (LANGXIAN), drawn as the brush the physics feels.
      const bamboo = surface(0x9a9446, { roughness: 0.6 });
      const node = surface(0x6e6a30, { roughness: 0.7 });
      const headLength = (1 - spec.pointFrom) * (spec.length - spec.strikeFrom);
      const culmTo = spec.length - headLength;
      group.add(cylinder(0.011, 0.024, -spec.handle, culmTo + 0.02, bamboo, 8));
      for (let at = -spec.handle + LANGXIAN.nodeEvery; at < culmTo; at += LANGXIAN.nodeEvery) {
        const radius = 0.024 + (0.011 - 0.024) * ((at + spec.handle) / (culmTo + spec.handle)) + 0.003;
        group.add(cylinder(radius, radius, at - 0.012, at + 0.012, node, 8));
      }
      group.add(new THREE.Mesh(langxianBrush(spec), surface(0x7d7a3a, { roughness: 0.8 })));
      group.add(cylinder(0.01, 0.014, culmTo - 0.06, culmTo + 0.03, steel, 8));
      group.add(bladeMesh(bladeGeometry(culmTo, headLength, 0.04, 0.01, 0.12), polished));
      break;
    }
    case 'yari': {
      // A jūmonji yari: a long straight head, and below the point a cross
      // blade, its two arms swept slightly forward; a lacquered shaft with
      // a bound collar under the socket.
      const lacquer = surface(0x2a1612, { roughness: 0.45 });
      const headStart = spec.length - 0.3;
      group.add(cylinder(0.015, 0.017, -spec.handle, headStart - 0.05, lacquer, 8));
      group.add(cylinder(0.019, 0.019, headStart - 0.09, headStart - 0.03, surface(0x8a6a2a, { roughness: 0.6 }), 8));
      group.add(cylinder(0.012, 0.017, headStart - 0.05, headStart + 0.02, steel, 8));
      group.add(bladeMesh(bladeGeometry(headStart, 0.3, 0.035, 0.012, 0.14), polished));
      for (const side of [1, -1]) {
        const arm = bladeMesh(bladeGeometry(0, 0.13, 0.026, 0.008, 0.07), polished);
        arm.position.y = headStart + 0.05;
        arm.rotation.z = -side * (Math.PI / 2 - 0.25);
        group.add(arm);
      }
      break;
    }
    case 'dangpa': {
      // The dangpa: a dark wooden shaft, an iron socket and a crossbar at the head; the long middle prong a narrow blade, and on
      // each side a prong curving out and up from the crossbar's end to stand a little short of the middle one.
      const iron = steelMaterial(envMap, { vertexColors: false, color: 0x5a5b5e, roughness: 0.55 });
      const crown = spec.strikeFrom;
      group.add(cylinder(0.016, 0.019, -spec.handle, crown, surface(0x3a2a1c, { roughness: 0.6 }), 8));
      group.add(cylinder(0.014, 0.02, crown - 0.12, crown + 0.02, iron, 8));
      const bar = cylinder(0.009, 0.009, -0.11, 0.11, iron, 6);
      bar.rotation.z = Math.PI / 2;
      bar.position.y = crown + 0.02;
      group.add(bar);
      group.add(bladeMesh(bladeGeometry(crown, spec.length - crown, 0.026, 0.01, 0.1), polished));
      for (const side of [1, -1]) {
        const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(side * 0.11, crown + 0.02, 0), new THREE.Vector3(side * 0.14, crown + 0.1, 0), new THREE.Vector3(side * 0.1, crown + 0.26, 0));
        group.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 8, 0.007, 5, false), iron));
        const tip = new THREE.Mesh(new THREE.ConeGeometry(0.008, 0.05, 5), iron);
        tip.position.set(side * 0.096, crown + 0.28, 0);
        tip.rotation.z = side * 0.25;
        group.add(tip);
      }
      break;
    }
    case 'pitchfork': {
      // A hay fork: a rough wooden shaft, an iron bow across its end, and
      // two long tines rising from it.
      const iron = steelMaterial(envMap, { vertexColors: false, color: 0x4a4b4e, roughness: 0.7 });
      const crown = spec.length - 0.34;
      group.add(cylinder(0.016, 0.018, -spec.handle, crown + 0.02, wood, 8));
      group.add(cylinder(0.02, 0.016, crown - 0.08, crown + 0.01, iron, 8));
      const bow = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.007, 6, 12, Math.PI), iron);
      bow.position.y = crown + 0.06;
      bow.rotation.z = Math.PI;
      group.add(bow);
      for (const side of [1, -1]) {
        const tine = new THREE.Mesh(new THREE.ConeGeometry(0.007, 0.3, 6), iron);
        tine.position.set(side * 0.06, crown + 0.21, 0);
        group.add(tine);
      }
      break;
    }
    case 'manchuLance':
    case 'hanMao': {
      // The banners' heavy spear: a pale shaft of white-wax wood, thicker than a foot spear's, an iron butt cap; a long
      // socket and a long narrow head (`spec.head` of iron in all, from `strikeFrom` to the tip), ridged and four-sided to
      // its point; a ring of red horsehair (the tassel, 红缨) hung at the socket's foot, a gilt collar above it.
      const pale = surface(0xb89a64, { roughness: 0.7 });
      const headStart = spec.length - spec.head;
      const socketLength = spec.head * 0.36;
      group.add(cylinder(0.017, 0.021, -spec.handle, headStart + 0.02, pale, 10));
      group.add(cylinder(0.022, 0.019, -spec.handle - 0.05, -spec.handle + 0.03, steel, 10));
      group.add(cylinder(0.012, 0.019, headStart, headStart + socketLength, steel, 8));
      const gilt = steelMaterial(envMap, { vertexColors: false, color: 0xc9a24a, roughness: 0.3 });
      group.add(cylinder(0.021, 0.021, headStart - 0.005, headStart + 0.02, gilt, 10));
      group.add(bladeMesh(bladeGeometry(headStart + socketLength - 0.01, spec.head - socketLength + 0.01, 0.034, 0.014, 0.12), polished));
      // The tassel: a full skirt of red hair from the collar, falling back down the shaft.
      const tassel = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.17, 12, 1, true), surface(0xb3161b, { roughness: 0.95 }));
      tassel.material.side = THREE.DoubleSide;
      tassel.position.y = headStart - 0.07;
      group.add(tassel);
      break;
    }
    case 'lance': {
      // The war lance: an ash shaft turned to swell behind the grip and
      // beyond the vamplate and taper to a socketed four-sided steel point;
      // the grip a narrow waist wrapped in leather; over it the vamplate, a
      // steel cone (`spec.vamplate` m across its mouth) fluted in a swirl,
      // its mouth to the hand; a steel cap on the butt.
      const headLength = (1 - spec.pointFrom) * (spec.length - spec.strikeFrom) + 0.04;
      const shaftTo = spec.length - headLength + 0.02;
      const turned = [[-spec.handle, 0.02], [-spec.handle * 0.6, 0.03], [-0.12, 0.025], [-0.06, 0.02], [0.08, 0.02], [0.3, 0.036], [0.9, 0.03], [shaftTo, 0.016]];
      group.add(new THREE.Mesh(new THREE.LatheGeometry(turned.map(([y, radius]) => new THREE.Vector2(radius, y)), 10), wood));
      group.add(cylinder(0.023, 0.023, -0.08, 0.05, leather, 10));
      const socket = cylinder(0.013, 0.019, shaftTo - 0.1, shaftTo + 0.02, steel, 8);
      const point = new THREE.Mesh(new THREE.ConeGeometry(0.022, headLength, 4), steel);
      point.position.y = shaftTo + headLength / 2;
      point.userData.blade = true;
      const butt = cylinder(0.022, 0.02, -spec.handle - 0.03, -spec.handle + 0.04, steel, 10);
      group.add(socket, point, butt);
      // The vamplate: a cone from its mouth behind the grip's front to its nose on the shaft, its flutes swirling round it.
      const mouth = spec.vamplate;
      const profile = [[0.026, 0.18], [mouth * 0.32, 0.11], [mouth * 0.7, 0.01], [mouth, -0.04], [mouth * 1.02, -0.06]].map(([radius, y]) => new THREE.Vector2(radius, y));
      const plate = new THREE.LatheGeometry(profile, 36);
      const position = plate.attributes.position;
      for (let index = 0; index < position.count; index += 1) {
        const [x, y, z] = [position.getX(index), position.getY(index), position.getZ(index)];
        const angle = Math.atan2(z, x);
        const flute = 1 + 0.07 * Math.sin(12 * angle + 26 * y) * Math.min(1, (0.18 - y) * 8);
        position.setXYZ(index, x * flute, y, z * flute);
      }
      plate.computeVertexNormals();
      const vamplateSteel = steel.clone();
      vamplateSteel.side = THREE.DoubleSide;
      group.add(new THREE.Mesh(plate, vamplateSteel));
      break;
    }
    case 'spear': {
      group.add(cylinder(0.014, 0.015, -spec.handle, spec.length - 0.24, wood, 8));
      group.add(bladeMesh(bladeGeometry(spec.length - 0.26, 0.26, 0.05, 0.012, 0.16), polished));
      const ferrule = cylinder(0.012, 0.016, spec.length - 0.3, spec.length - 0.24, brass, 8);
      const butt = new THREE.Mesh(new THREE.ConeGeometry(0.014, 0.06, 8), brass);
      butt.rotation.x = Math.PI;
      butt.position.y = -spec.handle - 0.03;
      group.add(ferrule, butt);
      break;
    }
    // (The Qi family's long sabre, changdao, is drawn as the dao is, at its own length and with its long two-hand grip.)
    // (The Han ring-pommel dao, huandao, is drawn as the dao is: its straight blade, a small iron guard, the big iron ring for
    // a pommel and no tassel.)
    case 'huandao':
    case 'changdao':
    case 'dao': {
      // A willow-leaf sabre: a gentle curve to the point, a round guard, a
      // cord-wrapped grip and a red tassel from the pommel ring. Held, as a
      // sabre is, with its edge (and the curve's outside) away from the
      // wrist's top: the blade turned half round the grip from the katana's.
      const han = kind === 'huandao';
      const sabre = bladeMesh(bladeGeometry(0.04, spec.length - 0.04, han ? 0.032 : 0.036, 0.007, 0.14, (y) => -spec.curve * ((y - 0.04) / (spec.length - 0.04)) ** 2), polished);
      sabre.rotation.y = Math.PI;
      group.add(sabre);
      const fittings = han ? steelMaterial(envMap, { vertexColors: false, color: 0x55585e, roughness: 0.5 }) : brass;
      const guard = new THREE.Mesh(han ? new THREE.BoxGeometry(0.06, 0.012, 0.026) : new THREE.CylinderGeometry(0.045, 0.045, 0.01, 18), fittings);
      guard.position.y = 0.028;
      const grip = cylinder(0.016, 0.017, -spec.handle + 0.02, 0.022, surface(0x3a1a14, { roughness: 0.8 }));
      const ring = new THREE.Mesh(new THREE.TorusGeometry(han ? 0.026 : 0.018, han ? 0.006 : 0.005, 6, 12), fittings);
      ring.position.y = -spec.handle - (han ? 0.018 : 0);
      group.add(guard, grip, ring);
      if (!han) {
        const tassel = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.09, 8), surface(0xb3161b, { roughness: 0.9 }));
        tassel.position.y = -spec.handle - 0.06;
        group.add(tassel);
      }
      break;
    }
    case 'langya':
    case 'flangedMace': {
      // An iron-bound wooden haft, a leather grip; the head: the wolf-tooth
      // mace's iron-clad cylinder bristling with teeth, or the flanged mace's
      // six iron blades round a core.
      const iron = steelMaterial(envMap, { vertexColors: false, color: 0x55585e, roughness: 0.5 });
      group.add(cylinder(0.015, 0.016, -spec.handle, spec.strikeFrom, kind === 'langya' ? wood : iron, 10));
      group.add(cylinder(0.018, 0.018, -spec.handle, 0.0, leather, 10));
      if (kind === 'langya') {
        // (Drawn at its own `drawnRadius`, a little under the radius it strikes with: weapons.js.)
        const head = spec.drawnRadius ?? spec.radius;
        group.add(cylinder(head, head, spec.strikeFrom, spec.length, iron, 10));
        const teeth = new THREE.InstancedMesh(new THREE.ConeGeometry(0.008, 0.03, 5), iron, 6 * 5);
        const place = new THREE.Object3D();
        let at = 0;
        for (let row = 0; row < 5; row += 1) {
          const y = spec.strikeFrom + 0.03 + ((spec.length - spec.strikeFrom - 0.06) * row) / 4;
          for (let around = 0; around < 6; around += 1) {
            const angle = ((around + (row % 2) * 0.5) / 6) * Math.PI * 2;
            place.position.set(Math.cos(angle) * (head + 0.012), y, Math.sin(angle) * (head + 0.012));
            place.rotation.set(0, -angle, -Math.PI / 2);
            place.updateMatrix();
            teeth.setMatrixAt(at, place.matrix);
            at += 1;
          }
        }
        const tip = new THREE.Mesh(new THREE.ConeGeometry(0.014, 0.05, 6), iron);
        tip.position.y = spec.length + 0.025;
        group.add(teeth, tip);
      } else {
        group.add(cylinder(0.016, 0.016, spec.strikeFrom, spec.length, iron, 10));
        for (let flange = 0; flange < 6; flange += 1) {
          const blade = new THREE.Mesh(new THREE.BoxGeometry(spec.radius, spec.length - spec.strikeFrom, 0.006), iron);
          const angle = (flange / 6) * Math.PI * 2;
          blade.position.set(Math.cos(angle) * spec.radius * 0.5, (spec.strikeFrom + spec.length) / 2, Math.sin(angle) * spec.radius * 0.5);
          blade.rotation.y = -angle;
          group.add(blade);
        }
      }
      break;
    }
    case 'champi': {
      // The Inca star mace: a wooden haft lashed at the grip, and at its end a
      // six-pointed star of cast bronze round the haft's tip.
      const bronze = steelMaterial(envMap, { vertexColors: false, color: 0xb0813a, roughness: 0.45 });
      group.add(cylinder(0.014, 0.016, -spec.handle, spec.length, wood, 8));
      group.add(cylinder(0.017, 0.017, -spec.handle, 0.0, leather, 8));
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.045, 12), bronze);
      hub.position.y = spec.length - 0.03;
      group.add(hub);
      for (let point = 0; point < 6; point += 1) {
        const angle = (point / 6) * Math.PI * 2;
        const spike = new THREE.Mesh(new THREE.ConeGeometry(0.016, spec.radius, 5), bronze);
        spike.position.set(Math.cos(angle) * (0.026 + spec.radius / 2), spec.length - 0.03, Math.sin(angle) * (0.026 + spec.radius / 2));
        spike.rotation.set(0, -angle, -Math.PI / 2);
        group.add(spike);
      }
      break;
    }
    case 'maul': {
      // The English archer's mallet: an ash haft, a leather-bound grip, and across its end a block of dull cast lead.
      const lead = steelMaterial(envMap, { vertexColors: false, color: 0x6a6d72, roughness: 0.7 });
      group.add(cylinder(0.014, 0.016, -spec.handle, spec.length - spec.radius, wood, 8));
      group.add(cylinder(0.017, 0.017, -spec.handle, 0.0, leather, 8));
      const head = new THREE.Mesh(new THREE.CylinderGeometry(spec.radius * 0.8, spec.radius * 0.8, 0.13, 10), lead);
      head.position.y = spec.length - spec.radius * 0.8;
      head.rotation.z = Math.PI / 2;
      group.add(head);
      break;
    }
    case 'kilij': {
      // The kılıç: a long blade bowed deep back off the line of the grip (`spec.curve` at the point, as the physics has
      // it: weapons.js sliceGain), bowing on to the point as the physics has it; its last third widened into the yelman, the back
      // there ground to a second edge (a step on the spine, the widened piece over the blade); a brass cross with
      // langets down the blade, a pistol grip of horn, its pommel bent down over the hand.
      const length = spec.length - 0.04;
      const bow = (y) => -spec.curve * ((y - 0.04) / length) ** 2;
      const blade = bladeMesh(bladeGeometry(0.04, length, 0.033, 0.007, 0.16, bow), polished);
      blade.rotation.y = Math.PI;
      group.add(blade);
      const yelmanFrom = 0.04 + length * 0.66;
      // (The yelman's back stands off the blade's spine, its own false edge to the point.)
      const yelman = bladeMesh(bladeGeometry(yelmanFrom, spec.length - yelmanFrom, 0.05, 0.006, 0.18, (y) => bow(y) - 0.009 * Math.sin(Math.PI * Math.min(1, (y - yelmanFrom) / (spec.length - yelmanFrom)) ** 0.7)), polished);
      yelman.rotation.y = Math.PI;
      group.add(yelman);
      const guard = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.014, 0.02), brass);
      guard.position.y = 0.032;
      const langet = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.05, 0.022), brass);
      langet.position.y = 0.06;
      for (const side of [1, -1]) {
        const end = new THREE.Mesh(new THREE.SphereGeometry(0.011, 8, 6), brass);
        end.position.set(side * 0.066, 0.032, 0);
        group.add(end);
      }
      const horn = surface(0x241812, { roughness: 0.45 });
      const grip = cylinder(0.015, 0.017, -spec.handle + 0.03, 0.026, horn);
      // The pommel: the grip's end turned down over the little finger.
      const pommel = new THREE.Mesh(new THREE.SphereGeometry(0.019, 10, 8), horn);
      pommel.scale.set(1, 0.8, 1.25);
      pommel.position.set(0, -spec.handle + 0.025, -0.012);
      group.add(guard, langet, grip, pommel);
      break;
    }
    case 'saber':
    case 'yatagan': {
      // The sabre: a long, gently curved blade, a cross guard, a pistol grip.
      // The yatagan: shorter, curving forward towards the edge, no guard,
      // its grip ending in two "ears". Each bowed as far as the physics has it (`spec.curve`: weapons.js sliceGain).
      const forward = kind === 'yatagan';
      const curve = (y) => -spec.curve * ((y - 0.04) / (spec.length - 0.04)) ** (forward ? 1.4 : 2);
      const blade = bladeMesh(bladeGeometry(0.04, spec.length - 0.04, forward ? 0.034 : 0.032, 0.007, 0.14, curve), polished);
      blade.rotation.y = Math.PI;
      group.add(blade);
      const grip = cylinder(0.015, 0.017, -spec.handle + 0.02, 0.03, surface(forward ? 0xe8e0cc : 0x2a1c14, { roughness: 0.6 }));
      group.add(grip);
      if (forward) {
        for (const side of [1, -1]) {
          const ear = new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 6), surface(0xe8e0cc, { roughness: 0.6 }));
          ear.scale.set(1, 0.6, 0.5);
          ear.position.set(side * 0.018, -spec.handle + 0.01, 0);
          group.add(ear);
        }
      } else {
        const guard = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.012, 0.018), brass);
        guard.position.y = 0.032;
        group.add(guard);
      }
      break;
    }
    case 'guandao': {
      // A long red-lacquered shaft, a brass dragon-mouth collar, the broad
      // crescent blade with a spine notch, a red tassel, an iron butt spike.
      const bladeStart = spec.strikeFrom - 0.05;
      const bladeLength = spec.length - bladeStart;
      group.add(cylinder(0.018, 0.02, -spec.handle, bladeStart + 0.02, surface(0x5a1612, { roughness: 0.55 }), 10));
      const bend = (y) => -0.09 * ((y - bladeStart) / bladeLength) ** 1.6;
      group.add(bladeMesh(bladeGeometry(bladeStart, bladeLength, 0.085, 0.01, 0.2, bend), polished));
      const notch = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.05, 6), steel);
      notch.position.set(0, bladeStart + bladeLength * 0.45, -0.05);
      notch.rotation.x = -Math.PI / 2;
      const collar = cylinder(0.03, 0.024, bladeStart - 0.09, bladeStart + 0.01, brass, 10);
      const tassel = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.16, 10), surface(0xb3161b, { roughness: 0.9 }));
      tassel.position.y = bladeStart - 0.15;
      tassel.rotation.x = Math.PI;
      const spike = cylinder(0.002, 0.018, -spec.handle - 0.12, -spec.handle + 0.01, steel, 8);
      group.add(notch, collar, tassel, spike);
      break;
    }
    case 'zhanmadao': {
      // A long dark haft bound in iron at the head, an iron collar, the long single-edged blade with a gentle curve to its
      // back, a short iron butt.
      const bladeStart = spec.strikeFrom - 0.04;
      const bladeLength = spec.length - bladeStart;
      group.add(cylinder(0.017, 0.019, -spec.handle, bladeStart + 0.02, surface(0x2a1d14, { roughness: 0.6 }), 10));
      for (const y of [bladeStart - 0.3, bladeStart - 0.16]) group.add(cylinder(0.02, 0.02, y - 0.01, y + 0.01, steel, 10));
      const bend = (y) => -0.05 * ((y - bladeStart) / bladeLength) ** 1.8;
      group.add(bladeMesh(bladeGeometry(bladeStart, bladeLength, 0.05, 0.008, 0.12, bend), polished));
      const collar = cylinder(0.026, 0.022, bladeStart - 0.06, bladeStart + 0.01, steel, 10);
      const guard = cylinder(0.045, 0.045, bladeStart - 0.075, bladeStart - 0.06, steel, 12);
      const butt = cylinder(0.012, 0.019, -spec.handle - 0.06, -spec.handle + 0.01, steel, 8);
      group.add(collar, guard, butt);
      break;
    }
    case 'qinglong': {
      // The Green Dragon Crescent Blade: a dark green shaft bound in gold, a
      // gilt dragon's head at the blade whose jaws hold it, a broad crescent
      // blade with a spine notch and a curl at its back, a red tassel.
      const bladeStart = spec.strikeFrom - 0.05;
      const bladeLength = spec.length - bladeStart;
      const green = surface(0x1f4a2c, { roughness: 0.5 });
      const gilt = steelMaterial(envMap, { vertexColors: false, color: 0xc9a24a, roughness: 0.3 });
      group.add(cylinder(0.018, 0.02, -spec.handle, bladeStart + 0.02, green, 10));
      for (const y of [-spec.handle + 0.04, bladeStart * 0.3, bladeStart * 0.62, bladeStart - 0.16]) group.add(cylinder(0.021, 0.021, y - 0.012, y + 0.012, gilt, 10));
      const bend = (y) => -0.1 * ((y - bladeStart) / bladeLength) ** 1.5;
      group.add(bladeMesh(bladeGeometry(bladeStart, bladeLength, 0.1, 0.011, 0.22, bend), polished));
      const notch = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.06, 6), steel);
      notch.position.set(0, bladeStart + bladeLength * 0.42, -0.06);
      notch.rotation.x = -Math.PI / 2;
      // The curl on the blade's back, near its foot.
      const curl = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.007, 6, 14, Math.PI * 1.4), steel);
      curl.rotation.y = Math.PI / 2;
      curl.position.set(0, bladeStart + 0.1, -0.05);
      // The dragon's head: a snout along the blade's foot, open jaws, eyes, a horn back.
      const skull = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 10), gilt);
      skull.scale.set(0.034, 0.06, 0.04);
      skull.position.y = bladeStart - 0.02;
      const jaw = new THREE.Mesh(new THREE.ConeGeometry(0.026, 0.07, 8), gilt);
      jaw.position.set(0, bladeStart + 0.03, 0.025);
      jaw.rotation.x = 0.5;
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.008, 0.07, 6), gilt);
      horn.position.set(0, bladeStart - 0.05, -0.035);
      horn.rotation.x = -2.4;
      for (const side of [1, -1]) {
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.006, 6, 4), surface(0xb3161b));
        eye.position.set(side * 0.03, bladeStart - 0.005, 0.02);
        group.add(eye);
      }
      const tassel = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.2, 10), surface(0xb3161b, { roughness: 0.9 }));
      tassel.position.y = bladeStart - 0.2;
      tassel.rotation.x = Math.PI;
      const spike = cylinder(0.002, 0.018, -spec.handle - 0.12, -spec.handle + 0.01, gilt, 8);
      group.add(notch, curl, skull, jaw, horn, tassel, spike);
      break;
    }
    case 'jian': {
      // The straight double-edged jian: a ridged blade tapering to its
      // point, a small bronze guard, a cord-wound grip, a bronze pommel, a
      // silk tassel from it.
      group.add(bladeMesh(bladeGeometry(0.03, spec.length - 0.03, 0.036, 0.007, 0.12), polished));
      const ridge = new THREE.Mesh(new THREE.BoxGeometry(0.004, spec.length * 0.85, 0.004), steel);
      ridge.position.set(0.004, 0.03 + spec.length * 0.42, 0);
      ridge.userData.blade = true;
      const guard = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.024, 0.075), brass);
      guard.position.y = 0.012;
      const pommel = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.016, 0.03, 10), brass);
      pommel.position.y = -spec.handle - 0.008;
      const tassel = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.12, 8), surface(0xb3161b, { roughness: 0.9 }));
      tassel.position.y = -spec.handle - 0.09;
      tassel.rotation.x = Math.PI;
      group.add(ridge, guard, pommel, tassel, cylinder(0.014, 0.015, -spec.handle, 0.0, surface(0x1c1a20, { roughness: 0.9 })));
      break;
    }
    case 'bat': {
      // A wooden bat: knob, taped handle thickening to the barrel, a rounded end.
      const ash = surface(0xc9a26a, { roughness: 0.55 });
      const taper = new THREE.Mesh(new THREE.CylinderGeometry(spec.radius, 0.0125, spec.length + spec.handle - 0.02, 14), ash);
      taper.position.y = (spec.length - spec.handle) / 2 - 0.01;
      const end = new THREE.Mesh(new THREE.SphereGeometry(spec.radius, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), ash);
      end.position.y = spec.length - 0.02;
      const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.024, 0.016, 14), ash);
      knob.position.y = -spec.handle;
      group.add(taper, end, knob, cylinder(0.0145, 0.0155, -spec.handle + 0.01, -spec.handle + 0.2, surface(0x1a1a1c, { roughness: 0.9 }), 12));
      break;
    }
    case 'whip': {
      // The handle: a stiff stock bound in plaited leather, a knob at the butt, the thong's root at its end (the thong is drawn from the rope).
      const plait = surface(0x3a2416, { roughness: 0.8 });
      group.add(cylinder(0.014, 0.016, -spec.handle, spec.length, plait, 8));
      for (let band = 0; band < 5; band += 1) {
        const y = -spec.handle + 0.02 + band * ((spec.length + spec.handle - 0.04) / 4);
        group.add(cylinder(0.0175, 0.0175, y - 0.006, y + 0.006, surface(0x2a180e, { roughness: 0.9 }), 8));
      }
      const knob = new THREE.Mesh(new THREE.SphereGeometry(0.02, 10, 8), plait);
      knob.position.y = -spec.handle - 0.01;
      group.add(knob);
      break;
    }
    case 'heavySword': {
      // The cuirassier's sword (an XIII): a long straight blade with two fullers, a brass basket of four branches over the
      // hand, a leather grip bound in brass wire, a brass pommel cap.
      group.add(bladeMesh(bladeGeometry(0.03, spec.length - 0.03, 0.036, 0.008, 0.12), polished));
      for (const side of [1, -1]) {
        const fuller = new THREE.Mesh(new THREE.BoxGeometry(0.003, spec.length * 0.7, 0.006), dark);
        fuller.position.set(side * 0.0045, 0.04 + spec.length * 0.36, 0.006);
        fuller.userData.blade = true;
        group.add(fuller);
      }
      const cup = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.012, 0.11), brass);
      cup.position.y = 0.02;
      for (const [offset, tilt] of [[0.035, 0.2], [0.05, 0.4]]) {
        const branch = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.004, 4, 12, Math.PI), brass);
        branch.rotation.set(0, Math.PI / 2, -Math.PI / 2 + tilt);
        branch.position.set(0, -spec.handle / 2 + 0.01, offset - 0.015);
        branch.scale.set(1, (spec.handle + 0.02) / 0.15, 1);
        group.add(branch);
      }
      const pommel = new THREE.Mesh(new THREE.SphereGeometry(0.019, 10, 8), brass);
      pommel.position.y = -spec.handle - 0.008;
      group.add(cup, pommel, cylinder(0.014, 0.015, -spec.handle, 0.012, leather));
      break;
    }
    case 'stoneSpear': {
      // The hunter's spear: a straight shaft of spruce, the split end bound with sinew over a leaf-shaped flint point.
      group.add(cylinder(0.015, 0.017, -spec.handle, spec.length - 0.12, surface(0x9a7a50, { roughness: 0.8 }), 8));
      group.add(bladeMesh(bladeGeometry(spec.length - 0.13, 0.13, 0.035, 0.008, 0.08), surface(0x6e6a64, { roughness: 0.5 })));
      group.add(cylinder(0.019, 0.019, spec.length - 0.2, spec.length - 0.12, surface(0x6a5a44, { roughness: 0.9 }), 8));
      break;
    }
    case 'atlatl': {
      // The spear-thrower (a board of antler or wood with a hook at its far end) held behind the hand, the dart's butt in the
      // hook and the dart along it, forward over the hand to its point.
      const board = cylinder(0.012, 0.016, -0.5, 0.04, surface(0xb8a68a, { roughness: 0.6 }), 6);
      const hook = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.03, 0.03), surface(0xb8a68a, { roughness: 0.6 }));
      hook.position.set(0, -0.5, 0.02);
      const dart = dartParts(new THREE.Group(), -0.5, DART.length - 0.5);
      dart.position.z = 0.025;
      group.add(board, hook, dart);
      break;
    }
    case 'armingSword': {
      // A stiff, tapering blade with a fuller, a straight cross, a leather
      // grip, a wheel pommel.
      group.add(bladeMesh(bladeGeometry(0.03, spec.length - 0.03, 0.048, 0.008, 0.2), polished));
      const fuller = new THREE.Mesh(new THREE.BoxGeometry(0.003, spec.length * 0.55, 0.01), dark);
      fuller.position.set(0.0045, 0.03 + spec.length * 0.3, 0);
      fuller.userData.blade = true;
      const cross = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.018, 0.22), steel);
      cross.position.y = 0.02;
      const pommel = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.016, 16), steel);
      pommel.rotation.x = Math.PI / 2;
      pommel.position.y = -spec.handle - 0.012;
      group.add(fuller, cross, pommel, cylinder(0.014, 0.015, -spec.handle, 0.012, leather));
      break;
    }
    case 'spatha': {
      // The spatha of the late Roman army and the Germanic and Hunnic
      // horsemen: a long straight two-edged blade of near even width to a
      // rounded point, a broad shallow fuller; no cross to speak of, only a
      // short bar guard of bone or iron (the Roman guard plate); a ribbed grip
      // and the mushroom pommel the period's swords end in.
      group.add(bladeMesh(bladeGeometry(0.03, spec.length - 0.03, 0.05, 0.008, 0.09), polished));
      const fuller = new THREE.Mesh(new THREE.BoxGeometry(0.003, spec.length * 0.78, 0.017), dark);
      fuller.position.set(0.0045, 0.04 + spec.length * 0.39, 0);
      fuller.userData.blade = true;
      const guard = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.02, 0.085), steel);
      guard.position.y = 0.018;
      const pommel = new THREE.Mesh(new THREE.SphereGeometry(0.026, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), brass);
      pommel.rotation.x = Math.PI;
      pommel.scale.y = 0.75;
      pommel.position.y = -spec.handle - 0.004;
      group.add(fuller, guard, pommel, cylinder(0.015, 0.016, -spec.handle, 0.01, wood));
      for (let rib = 1; rib < 4; rib += 1) group.add(cylinder(0.0175, 0.0175, -spec.handle + rib * spec.handle / 4 - 0.004, -spec.handle + rib * spec.handle / 4 + 0.004, leather, 10));
      break;
    }
    case 'kontos': {
      // The cataphract's kontos: a long plain shaft, thickest at the hands and
      // tapering to the head, a long socketed leaf point; no vamplate, no rest
      // (it was held in both hands across the horse's neck); an iron shoe on
      // the butt to stand it in the ground.
      const headLength = (1 - spec.pointFrom) * (spec.length - spec.strikeFrom) + 0.08;
      const shaftTo = spec.length - headLength + 0.03;
      const turned = [[-spec.handle, 0.02], [-spec.handle * 0.5, 0.025], [0, 0.026], [spec.length * 0.45, 0.022], [shaftTo, 0.016]];
      group.add(new THREE.Mesh(new THREE.LatheGeometry(turned.map(([y, radius]) => new THREE.Vector2(radius, y)), 10), wood));
      group.add(cylinder(0.028, 0.028, -0.05, 0.05, leather, 10), cylinder(0.028, 0.028, -0.6, -0.5, leather, 10));
      group.add(cylinder(0.012, 0.019, shaftTo - 0.12, shaftTo + 0.02, steel, 8));
      group.add(bladeMesh(bladeGeometry(shaftTo, headLength, 0.04, 0.012, 0.35), polished));
      const butt = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.08, 8), steel);
      butt.rotation.x = Math.PI;
      butt.position.y = -spec.handle - 0.04;
      group.add(butt);
      break;
    }
    case 'sayf': {
      // A broad straight blade, two-edged, a wide fuller to near the point; a
      // short cross with its langets running up the blade's flats; a grip
      // bound in leather with a gilt ferrule and a cap pommel.
      group.add(bladeMesh(bladeGeometry(0.03, spec.length - 0.03, 0.052, 0.008, 0.12), polished));
      const fuller = new THREE.Mesh(new THREE.BoxGeometry(0.003, spec.length * 0.7, 0.016), dark);
      fuller.position.set(0.0045, 0.04 + spec.length * 0.35, 0);
      fuller.userData.blade = true;
      const cross = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.016, 0.15), steel);
      cross.position.y = 0.02;
      group.add(fuller, cross);
      for (const side of [1, -1]) {
        const langet = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.05, 0.02), steel);
        langet.position.set(side * 0.006, 0.05, 0);
        group.add(langet);
      }
      const ferrule = cylinder(0.016, 0.016, 0.0, 0.012, brass);
      const pommel = new THREE.Mesh(new THREE.SphereGeometry(0.022, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.6), brass);
      pommel.rotation.x = Math.PI;
      pommel.position.y = -spec.handle + 0.004;
      group.add(ferrule, pommel, cylinder(0.014, 0.015, -spec.handle, 0.0, leather));
      break;
    }
    case 'clava': {
      // Hercules's club: a length of wood swelling to its head, the stubs of
      // branches cut off along it, its butt bound with a cord.
      const oak = surface(0x5a3a1e, { roughness: 0.85 });
      const body = new THREE.Mesh(new THREE.CylinderGeometry(spec.radius, spec.radius * 0.42, spec.length + spec.handle, 9, 4), oak);
      body.position.y = (spec.length - spec.handle) / 2;
      const head = new THREE.Mesh(new THREE.SphereGeometry(spec.radius * 1.05, 10, 8), oak);
      head.position.y = spec.length - 0.01;
      group.add(body, head);
      for (let knot = 0; knot < 9; knot += 1) {
        const y = spec.strikeFrom * 0.4 + ((spec.length - spec.strikeFrom * 0.4) * knot) / 9;
        const across = spec.radius * 0.42 + ((spec.radius * 0.58) * (y + spec.handle)) / (spec.length + spec.handle);
        const angle = knot * 2.4;
        const stub = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.013, 0.028, 6), oak);
        stub.position.set(Math.cos(angle) * across, y, Math.sin(angle) * across);
        stub.lookAt(new THREE.Vector3(Math.cos(angle) * 2, y, Math.sin(angle) * 2));
        stub.rotateX(Math.PI / 2);
        group.add(stub);
      }
      for (let turn = 0; turn < 4; turn += 1) group.add(cylinder(spec.radius * 0.48, spec.radius * 0.48, -spec.handle + 0.02 + turn * 0.025, -spec.handle + 0.034 + turn * 0.025, leather, 9));
      break;
    }
    case 'shortSword':
    case 'gladius': {
      group.add(bladeMesh(bladeGeometry(0.04, spec.length - 0.04, 0.055, 0.009, 0.12), polished));
      const guard = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.025, 0.08), wood);
      guard.position.y = 0.025;
      const pommel = new THREE.Mesh(new THREE.SphereGeometry(0.03, 12, 10), wood);
      pommel.scale.y = 0.7;
      pommel.position.y = -spec.handle;
      group.add(guard, pommel, cylinder(0.016, 0.017, -spec.handle + 0.02, 0.012, surface(0xd8c9a8, { roughness: 0.6 })));
      break;
    }
    default:
      break;
  }
  group.traverse((object) => {
    if (object.isMesh) object.castShadow = true;
  });
  // Ink on the fittings, not the blade: a thin outlined blade reads as a black line.
  const outlined = [];
  group.traverse((object) => {
    if (object.isMesh && !object.userData.blade) outlined.push(object);
  });
  for (const mesh of outlined) mesh.add(outlineFor(mesh, 0.0025));
  return group;
}

/**
 * The painted shields of late antiquity, as drawn (SHIELDS.oval, SHIELDS.germanic):
 * - oval: the late Roman board drawn at its full size (`width` × `height` m,
 *   wider than the rectangle a blow meets: SHIELDS.oval), dished round an
 *   upright axis `curve` m behind it; the device painted on it is a ring
 *   round the boss with `rays` rays out from it, in a lighter `ray` colour on
 *   the unit's field (the wearer's paint), a pale `border` inside a rawhide
 *   rim; a domed iron boss of `boss` m.
 * - germanic: `planks` boards across, the field quartered in the wearer's
 *   paint and a pale second colour (`ray`) turned `turn` rad, a rawhide rim,
 *   a tall domed iron boss of `boss` m on its flange.
 * `paint` (a field colour) when the wearer gives none.
 */
// The looks painted in the wearer's colour.
const PAINTED_SHIELDS = new Set(['oval', 'germanic']);
const LATE_SHIELDS = {
  oval: { width: 0.8, height: 1.05, rays: 8, ray: '#e2d6b4', border: '#e2d6b4', paint: '#9a2a1e', boss: 0.075, rim: 0.012 },
  germanic: { planks: 6, ray: '#d8cfb8', paint: '#2f4468', turn: Math.PI / 4, boss: 0.08, rim: 0.016 },
};

/** A canvas painted by `paint(g, w, h)`, as a texture. */
function paintedFace(width, height, paint) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  paint(canvas.getContext('2d'), width, height);
  return new THREE.CanvasTexture(canvas);
}

/**
 * The Ming rattan shield (藤牌, tengpai: the user's photographs of surviving ones, 2026-11-15): rattan coiled round and round
 * from the middle and sewn, made up as a shallow cone, the coils bound across by six spokes of cane stitched over them; the
 * face painted with a tiger's mask (the eyes, the 王 on its brow, the red nose, the bared teeth: the Jixiao xinshu's shield
 * men painted theirs to frighten horses and men), a small iron boss at the point. Faces +z, the point out.
 */
const TENGPAI = { rise: 0.11, coils: 34, spokes: 6, boss: 0.045 };
function tengpaiShield(spec, envMap) {
  const look = TENGPAI;
  const R = spec.radius;
  const texture = paintedFace(512, 512, (g, w, h) => {
    const c = w / 2;
    // The rattan: the coils, each a band light on its crown and dark in the seam between it and the next.
    g.fillStyle = '#7a5a36';
    g.fillRect(0, 0, w, h);
    for (let k = look.coils; k > 0; k -= 1) {
      const r = (k / look.coils) * c;
      const band = g.createRadialGradient(c, c, Math.max(0, r - c / look.coils), c, c, r);
      band.addColorStop(0, '#9a7646');
      band.addColorStop(0.55, '#b08a56');
      band.addColorStop(1, '#4a3420');
      g.fillStyle = band;
      g.beginPath();
      g.arc(c, c, r, 0, Math.PI * 2);
      g.fill();
    }
    // The tiger's mask, in faded earth colours: the 王 on the brow, the two eyes, the red nose, a mouth of teeth.
    g.globalAlpha = 0.78;
    g.strokeStyle = '#2a1a12';
    g.lineWidth = w * 0.018;
    g.beginPath();
    for (const y of [0.13, 0.19, 0.25]) { g.moveTo(w * 0.43, h * y); g.lineTo(w * 0.57, h * y); }
    g.moveTo(c, h * 0.13); g.lineTo(c, h * 0.25);
    g.stroke();
    for (const x of [0.33, 0.67]) {
      g.fillStyle = '#e8dcc0';
      g.beginPath(); g.arc(w * x, h * 0.36, w * 0.075, 0, Math.PI * 2); g.fill();
      g.lineWidth = w * 0.012; g.stroke();
      g.fillStyle = '#1e140e';
      g.beginPath(); g.arc(w * x, h * 0.36, w * 0.032, 0, Math.PI * 2); g.fill();
    }
    g.fillStyle = '#a8352a';
    g.beginPath(); g.ellipse(c, h * 0.53, w * 0.13, h * 0.08, 0, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.ellipse(c, h * 0.69, w * 0.24, h * 0.1, 0, 0, Math.PI * 2); g.fill();
    // Its whiskers, red, out to either side.
    g.strokeStyle = '#a8352a';
    g.lineWidth = w * 0.03;
    for (const side of [-1, 1]) { g.beginPath(); g.moveTo(c + side * w * 0.2, h * 0.5); g.lineTo(c + side * w * 0.42, h * 0.44); g.stroke(); }
    // The teeth: two rows of pale blocks round the mouth.
    g.fillStyle = '#e8dcc0';
    for (let k = 0; k < 7; k += 1) {
      const x = c + (k - 3) * w * 0.062;
      g.fillRect(x - w * 0.022, h * 0.625, w * 0.044, h * 0.045);
      if (k > 0 && k < 6) g.fillRect(x - w * 0.022, h * 0.72, w * 0.044, h * 0.04);
    }
    g.globalAlpha = 1;
    // The spokes of cane across the coils, cross-stitched.
    g.strokeStyle = '#5a3e22';
    g.lineWidth = w * 0.012;
    for (let k = 0; k < look.spokes; k += 1) {
      const a = Math.PI / 2 + (k / look.spokes) * Math.PI * 2;
      g.beginPath(); g.moveTo(c + Math.cos(a) * w * 0.06, c + Math.sin(a) * w * 0.06); g.lineTo(c + Math.cos(a) * c * 0.98, c + Math.sin(a) * c * 0.98); g.stroke();
      for (let r = 0.12; r < 0.98; r += 0.07) {
        const [x, y] = [c + Math.cos(a) * c * r, c + Math.sin(a) * c * r];
        const [ax, ay] = [-Math.sin(a) * w * 0.012, Math.cos(a) * w * 0.012];
        g.beginPath(); g.moveTo(x - ax, y - ay); g.lineTo(x + ax, y + ay); g.stroke();
      }
    }
  });
  // The cone: a disc of rings (planar UVs, the paint laid flat over it) lifted toward the middle.
  const geometry = new THREE.RingGeometry(0.0001, R, 48, 10);
  const position = geometry.attributes.position;
  for (let i = 0; i < position.count; i += 1) position.setZ(i, look.rise * (1 - Math.hypot(position.getX(i), position.getY(i)) / R));
  geometry.computeVertexNormals();
  const face = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ map: texture, roughness: 0.85, side: THREE.DoubleSide }));
  const rim = new THREE.Mesh(new THREE.TorusGeometry(R, 0.014, 6, 48), surface(0x5a3e22, { roughness: 0.8 }));
  const boss = new THREE.Mesh(new THREE.SphereGeometry(look.boss, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), steelMaterial(envMap, { vertexColors: false, color: 0x4a4c50, roughness: 0.5 }));
  boss.rotation.x = Math.PI / 2;
  boss.scale.y = 0.5;
  boss.position.z = look.rise - 0.004;
  const group = new THREE.Group();
  group.add(face, rim, boss);
  for (const mesh of [face, rim]) {
    mesh.castShadow = true;
    mesh.add(outlineFor(mesh, 0.003));
  }
  return group;
}

// A wicker shield's back: lined (velvet or leather on a kalkan, rawhide on the steppe's), a hair behind the face so it is what
// shows from behind (the face drawn on both sides would show its pattern through), and the grip's two straps across it.
function shieldLining(geometry, colour, R) {
  const lining = new THREE.Mesh(geometry, surface(colour, { roughness: 0.9 }));
  lining.position.z = -0.005;
  const strapMaterial = surface(0x3a2616, { roughness: 0.8 });
  const group = new THREE.Group();
  group.add(lining);
  for (const y of [-0.06, 0.06]) {
    const strap = new THREE.Mesh(new THREE.BoxGeometry(R * 0.9, 0.028, 0.008), strapMaterial);
    strap.position.set(0, y, -0.012);
    group.add(strap);
  }
  return group;
}

// The Ottoman kalkan (16th-17th c., as the surviving ones in the Topkapı, Vienna and Dresden armouries): fig-wood or cane rods
// coiled in a flat spiral and bound with silk and cotton thread, the colours of the thread laid in bands to make the pattern
// (a cream ground; a field of crimson-purple with cream palmettes and rūmī leaves; a narrow ring of crimson round the boss),
// convex, ~0.6 m across, a domed steel boss engraved with a wavy sunburst, and iron rivets holding the grip's straps round it.
// `rise`: the dome's height at the middle (m); `coils`: thread bands across the radius; `boss` the boss's share of the radius;
// the band edges as shares of the radius, out from the boss.
const KALKAN = { rise: 0.07, coils: 70, boss: 0.36, bands: { innerRing: 0.4, innerGround: 0.47, field: 0.86 }, palmettes: 11, rivets: 8 };
function kalkanShield(spec, envMap) {
  const look = KALKAN;
  const R = spec.radius;
  const texture = paintedFace(512, 512, (g, w, h) => {
    const c = w / 2;
    const ring = (r0, r1, colour) => { g.fillStyle = colour; g.beginPath(); g.arc(c, c, r1 * c, 0, Math.PI * 2); g.arc(c, c, r0 * c, 0, Math.PI * 2, true); g.fill(); };
    const { innerRing, innerGround, field } = look.bands;
    ring(0, 1, '#bba56c');
    ring(field, 1, '#c4ae74');
    ring(innerGround, field, '#7c2a4a');
    ring(innerRing, innerGround, '#c8b37a');
    ring(look.boss, innerRing, '#83304e');
    // The palmettes in the crimson field, in cream thread outlined dark: each a pointed leaf with its tip out, a smaller leaf
    // of crimson inside it and a cream heart inside that; a little cream lozenge between each pair, nearer the boss.
    const mid = ((innerGround + field) / 2) * c;
    const size = ((field - innerGround) / 2) * c;
    const leaf = (scale) => {
      g.beginPath();
      g.moveTo(0, -size * 0.98 * scale);
      g.bezierCurveTo(size * 0.25 * scale, -size * 0.55 * scale, size * 0.95 * scale, -size * 0.2 * scale, size * 0.62 * scale, size * 0.5 * scale);
      g.quadraticCurveTo(size * 0.3 * scale, size * 0.85 * scale, 0, size * 0.62 * scale);
      g.quadraticCurveTo(-size * 0.3 * scale, size * 0.85 * scale, -size * 0.62 * scale, size * 0.5 * scale);
      g.bezierCurveTo(-size * 0.95 * scale, -size * 0.2 * scale, -size * 0.25 * scale, -size * 0.55 * scale, 0, -size * 0.98 * scale);
    };
    g.lineWidth = w * 0.004;
    g.strokeStyle = '#2e1c14';
    for (let k = 0; k < look.palmettes; k += 1) {
      const a = (k / look.palmettes) * Math.PI * 2;
      g.save();
      g.translate(c + Math.cos(a) * mid, c + Math.sin(a) * mid);
      g.rotate(a + Math.PI / 2);
      leaf(1); g.fillStyle = '#d9c995'; g.fill(); g.stroke();
      leaf(0.62); g.fillStyle = '#7a2848'; g.fill(); g.stroke();
      leaf(0.3); g.fillStyle = '#d9c995'; g.fill();
      g.restore();
      const b = a + Math.PI / look.palmettes;
      const at = (innerGround * c + size * 0.55);
      g.save();
      g.translate(c + Math.cos(b) * at, c + Math.sin(b) * at);
      g.rotate(b + Math.PI / 2);
      g.beginPath();
      g.moveTo(0, -size * 0.32); g.lineTo(size * 0.17, 0); g.lineTo(0, size * 0.28); g.lineTo(-size * 0.17, 0); g.closePath();
      g.fillStyle = '#cbb983'; g.fill(); g.stroke();
      g.restore();
    }
    // A band of writing in the outer ground, as the kalkans carry (a line of verse or a blessing): dark strokes on cream.
    g.strokeStyle = 'rgba(40, 28, 20, 0.55)';
    g.lineWidth = w * 0.003;
    const script = ((field + 1) / 2) * c;
    for (let k = 0; k < 60; k += 1) {
      const a = (k / 60) * Math.PI * 2;
      const [x, y] = [c + Math.cos(a) * script, c + Math.sin(a) * script];
      g.beginPath(); g.moveTo(x - Math.sin(a) * w * 0.012, y + Math.cos(a) * w * 0.012);
      g.quadraticCurveTo(x + Math.cos(a) * w * 0.012, y + Math.sin(a) * w * 0.012, x + Math.sin(a) * w * 0.01, y - Math.cos(a) * w * 0.01);
      g.stroke();
    }
    // The coils: every thread band a fine ridge, lighter on its crown, over everything (the pattern is in the thread).
    for (let k = 1; k <= look.coils; k += 1) {
      const r = (k / look.coils) * c;
      g.strokeStyle = k % 2 ? 'rgba(255, 245, 215, 0.13)' : 'rgba(30, 18, 10, 0.2)';
      g.lineWidth = c / look.coils * 0.55;
      g.beginPath(); g.arc(c, c, r, 0, Math.PI * 2); g.stroke();
    }
  });
  const geometry = new THREE.RingGeometry(0.0001, R, 56, 12);
  const position = geometry.attributes.position;
  // Convex: a shallow dome, steeper toward the rim.
  for (let i = 0; i < position.count; i += 1) position.setZ(i, look.rise * (1 - (Math.hypot(position.getX(i), position.getY(i)) / R) ** 2));
  geometry.computeVertexNormals();
  const face = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ map: texture, roughness: 0.72, side: THREE.DoubleSide }));
  const rim = new THREE.Mesh(new THREE.TorusGeometry(R, 0.011, 6, 56), surface(0xa48e5c, { roughness: 0.7 }));
  const steel = steelMaterial(envMap, { vertexColors: false, color: 0x6e6a60, roughness: 0.55 });
  // The boss engraved with a wavy sunburst: rays from the crown that wander, cut into the steel (a texture over the dome).
  const engraving = paintedFace(256, 256, (g, w, h) => {
    g.fillStyle = '#9a968a';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(30, 28, 24, 0.75)';
    g.lineWidth = 1.6;
    for (let k = 0; k < 28; k += 1) {
      g.beginPath();
      for (let y = 0; y <= h; y += 6) {
        const x = ((k + 0.5) / 28) * w + Math.sin(y * 0.12 + k) * 3.5;
        if (y === 0) g.moveTo(x, y); else g.lineTo(x, y);
      }
      g.stroke();
    }
  });
  const bossMaterial = steelMaterial(envMap, { vertexColors: false, color: 0xffffff, roughness: 0.5, map: engraving });
  const boss = new THREE.Mesh(new THREE.SphereGeometry(look.boss * R, 28, 10, 0, Math.PI * 2, 0, Math.PI / 2), bossMaterial);
  boss.rotation.x = Math.PI / 2;
  boss.scale.y = 0.42;
  boss.position.z = look.rise * (1 - look.boss ** 2) - 0.003;
  const group = new THREE.Group();
  group.add(face, rim, boss, shieldLining(geometry, 0x5a1e2c, R));
  // The rivets round the boss, on the cream ring.
  const rivetGeometry = new THREE.SphereGeometry(0.009, 8, 6, 0, Math.PI * 2, 0, Math.PI / 2);
  const ringAt = ((look.boss + look.bands.innerRing) / 2 + 0.035) * R;
  // (And a second ring out in the field, where the straps of the grip are riveted through.)
  const fieldAt = (look.bands.field - 0.07) * R;
  for (const [count, at, turn] of [[look.rivets, ringAt, 0.5], [look.palmettes, fieldAt, 0.5]]) {
    for (let k = 0; k < count; k += 1) {
      const a = ((k + turn) / count) * Math.PI * 2;
      const rivet = new THREE.Mesh(rivetGeometry, steel);
      rivet.rotation.x = Math.PI / 2;
      rivet.position.set(Math.cos(a) * at, Math.sin(a) * at, look.rise * (1 - (at / R) ** 2));
      group.add(rivet);
    }
  }
  for (const mesh of [face, rim, boss]) {
    mesh.castShadow = true;
    mesh.add(outlineFor(mesh, 0.003));
  }
  return group;
}

// The steppe shield (the Mongols', the Cumans', the Kipchaks' of the 13th-15th c.: Carpini and Rubruck saw them carry shields of
// wicker or of osiers, and the surviving later kalkans of the steppe are the same work, plainer): willow or cane coiled in a spiral
// and bound with leather thong and plain wool, undyed and smoked dark, a leather-faced rim and a small iron boss. A look only:
// met as the wicker kalkan it is.
const STEPPE_SHIELD = { rise: 0.06, coils: 44, boss: 0.22, binds: 16 };
function steppeShield(spec, envMap) {
  const look = STEPPE_SHIELD;
  const R = spec.radius;
  const texture = paintedFace(512, 512, (g, w, h) => {
    const c = w / 2;
    g.fillStyle = '#8a6a42';
    g.fillRect(0, 0, w, h);
    for (let k = look.coils; k > 0; k -= 1) {
      const r = (k / look.coils) * c;
      const band = g.createRadialGradient(c, c, Math.max(0, r - c / look.coils), c, c, r);
      band.addColorStop(0, '#7a5c38');
      band.addColorStop(0.55, k % 5 === 0 ? '#5a3c22' : '#9c7a4c');
      band.addColorStop(1, '#3e2a18');
      g.fillStyle = band;
      g.beginPath(); g.arc(c, c, r, 0, Math.PI * 2); g.fill();
    }
    // The thong binding the coils, in radial stitches crossing them.
    g.strokeStyle = '#3a2614';
    g.lineWidth = w * 0.008;
    for (let k = 0; k < look.binds; k += 1) {
      const a = (k / look.binds) * Math.PI * 2;
      for (let r = look.boss + 0.04; r < 0.98; r += 0.055) {
        const [x, y] = [c + Math.cos(a) * c * r, c + Math.sin(a) * c * r];
        g.beginPath(); g.moveTo(x - Math.cos(a) * w * 0.01, y - Math.sin(a) * w * 0.01); g.lineTo(x + Math.cos(a) * w * 0.01, y + Math.sin(a) * w * 0.01); g.stroke();
      }
    }
  });
  const geometry = new THREE.RingGeometry(0.0001, R, 48, 10);
  const position = geometry.attributes.position;
  for (let i = 0; i < position.count; i += 1) position.setZ(i, look.rise * (1 - (Math.hypot(position.getX(i), position.getY(i)) / R) ** 2));
  geometry.computeVertexNormals();
  const face = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ map: texture, roughness: 0.9, side: THREE.DoubleSide }));
  const rim = new THREE.Mesh(new THREE.TorusGeometry(R, 0.015, 6, 48), surface(0x3a2616, { roughness: 0.85 }));
  const boss = new THREE.Mesh(new THREE.SphereGeometry(look.boss * R, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), steelMaterial(envMap, { vertexColors: false, color: 0x55524c, roughness: 0.55 }));
  boss.rotation.x = Math.PI / 2;
  boss.scale.y = 0.5;
  boss.position.z = look.rise - 0.003;
  const group = new THREE.Group();
  group.add(face, rim, boss, shieldLining(geometry, 0x6a5238, R));
  for (const mesh of [face, rim]) {
    mesh.castShadow = true;
    mesh.add(outlineFor(mesh, 0.003));
  }
  return group;
}

/** The late Roman oval shield: the dished board cut to its oval from the painted face, rimmed, its boss. Faces +z. */
function ovalShield(spec, envMap, paint) {
  const look = LATE_SHIELDS.oval;
  const group = new THREE.Group();
  const R = spec.curve;
  const half = look.width / 2 / R;
  const texture = paintedFace(256, Math.round((256 * look.height) / look.width), (g, w, h) => {
    const oval = (inset) => {
      g.beginPath();
      g.ellipse(w / 2, h / 2, w / 2 - inset, h / 2 - inset * (h / w), 0, 0, Math.PI * 2);
    };
    g.clearRect(0, 0, w, h);
    oval(0);
    g.fillStyle = paint ?? look.paint;
    g.fill();
    // The rawhide edge, and a pale border painted inside it.
    g.lineWidth = w * 0.04;
    g.strokeStyle = '#8a6a44';
    g.stroke();
    oval(w * 0.07);
    g.lineWidth = w * 0.02;
    g.strokeStyle = look.border;
    g.stroke();
    // The device: a ring round the boss and rays out from it.
    g.strokeStyle = look.ray;
    g.lineWidth = w * 0.025;
    g.beginPath();
    g.arc(w / 2, h / 2, w * 0.17, 0, Math.PI * 2);
    g.stroke();
    g.fillStyle = look.ray;
    for (let ray = 0; ray < look.rays; ray += 1) {
      g.save();
      g.translate(w / 2, h / 2);
      g.rotate((ray / look.rays) * Math.PI * 2);
      g.beginPath();
      g.moveTo(-w * 0.025, -w * 0.19);
      g.lineTo(w * 0.025, -w * 0.19);
      g.lineTo(0, -w * 0.36);
      g.closePath();
      g.fill();
      g.restore();
    }
  });
  const face = new THREE.Mesh(new THREE.CylinderGeometry(R, R, look.height, 28, 1, true, -half, half * 2), new THREE.MeshStandardMaterial({ map: texture, roughness: 0.7, side: THREE.DoubleSide, alphaTest: 0.5 }));
  // Cylinder angle 0 is +z: the face's middle; the axis behind it.
  face.position.z = -R;
  const iron = steelMaterial(envMap, { vertexColors: false, color: 0x6a6e76, roughness: 0.4 });
  const boss = new THREE.Mesh(new THREE.SphereGeometry(look.boss, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), iron);
  boss.rotation.x = Math.PI / 2;
  boss.position.z = 0.004;
  // The rim: a rawhide edge bound round the oval, lying on the dished face.
  const rimPoints = [];
  for (let step = 0; step <= 48; step += 1) {
    const angle = (step / 48) * Math.PI * 2;
    const across = (look.width / 2) * Math.cos(angle);
    const turned = across / R;
    rimPoints.push(new THREE.Vector3(Math.sin(turned) * R, (look.height / 2) * Math.sin(angle), Math.cos(turned) * R - R));
  }
  const rim = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rimPoints, true), 64, look.rim, 5, true), surface(0x8a6a44, { roughness: 0.75 }));
  group.add(face, boss, rim);
  for (const mesh of [face, boss]) {
    mesh.castShadow = true;
    mesh.add(outlineFor(mesh, 0.003));
  }
  return group;
}

/** The Germanic round shield: flat boards painted in quarters of two colours, a rawhide rim, a tall iron boss. Faces +z. */
function germanicShield(spec, envMap, paint) {
  const look = LATE_SHIELDS.germanic;
  const group = new THREE.Group();
  const texture = paintedFace(256, 256, (g, w, h) => {
    g.fillStyle = paint ?? look.paint;
    g.fillRect(0, 0, w, h);
    g.fillStyle = look.ray;
    for (let quarter = 0; quarter < 4; quarter += 2) {
      g.beginPath();
      g.moveTo(w / 2, h / 2);
      g.arc(w / 2, h / 2, w / 2, look.turn + (quarter * Math.PI) / 2, look.turn + ((quarter + 1) * Math.PI) / 2);
      g.closePath();
      g.fill();
    }
    // The joints between the boards, showing through the paint.
    g.strokeStyle = 'rgba(30, 20, 12, 0.45)';
    g.lineWidth = 2;
    for (let plank = 1; plank < look.planks; plank += 1) {
      g.beginPath();
      g.moveTo((plank / look.planks) * w, 0);
      g.lineTo((plank / look.planks) * w, h);
      g.stroke();
    }
  });
  const face = new THREE.Mesh(new THREE.CylinderGeometry(spec.radius, spec.radius, 0.012, 36), [surface(0x8a6a44, { roughness: 0.75 }), new THREE.MeshStandardMaterial({ map: texture, roughness: 0.75 }), surface(0x5a4028, { roughness: 0.8 })]);
  face.rotation.x = Math.PI / 2;
  const rim = new THREE.Mesh(new THREE.TorusGeometry(spec.radius, look.rim, 6, 40), surface(0x8a6a44, { roughness: 0.7 }));
  const iron = steelMaterial(envMap, { vertexColors: false, color: 0x5d6066, roughness: 0.42 });
  const flange = new THREE.Mesh(new THREE.CylinderGeometry(look.boss * 1.25, look.boss * 1.3, 0.008, 20), iron);
  flange.rotation.x = Math.PI / 2;
  flange.position.z = 0.008;
  const boss = new THREE.Mesh(new THREE.SphereGeometry(look.boss, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), iron);
  boss.rotation.x = Math.PI / 2;
  boss.scale.y = 1.3;
  boss.position.z = 0.01;
  group.add(face, rim, flange, boss);
  for (const mesh of [face, rim, boss]) {
    mesh.castShadow = true;
    mesh.add(outlineFor(mesh, 0.003));
  }
  return group;
}

/**
 * A shield, facing +z: the parma (a small, round, convex bronze shield, boss
 * at the centre) unless its look is another's. `paint`: the wearer's colour
 * for a shield painted in his unit's (the late Roman oval, the Germanic round).
 */
export function buildShieldMesh(spec, envMap, paint = null) {
  // A shield is a board or a thin shell: drawn from both sides (toon.js doubleSided), as all armour is.
  return doubleSided(shieldMesh(spec, envMap, paint));
}

function shieldMesh(spec, envMap, paint) {
  if (spec.look === 'oval') return ovalShield(spec, envMap, paint);
  if (spec.look === 'germanic') return germanicShield(spec, envMap, paint);
  if (spec.look === 'tengpai') return tengpaiShield(spec, envMap);
  if (spec.look === 'kalkan') return kalkanShield(spec, envMap);
  if (spec.look === 'steppe') return steppeShield(spec, envMap);
  // The arena's shaped shields and the scissor's crescent, in detail.
  if (spec.shape || spec.look === 'scissores') return buildArenaShield(spec, envMap, steelMaterial);
  const group = new THREE.Group();
  if (spec.look === 'steel' || spec.look === 'feather') {
    // The rodela: a round steel shield, domed, rimmed and bossed. The
    // chimalli: a disc of hide and feathers in bands, a fringe of feathers below.
    const steelFace = spec.look === 'steel';
    const faceMaterial = steelFace ? steelMaterial(envMap, { vertexColors: false, color: 0x9aa0a8, roughness: 0.35, side: THREE.DoubleSide }) : surface(0xece4d0, { roughness: 0.8 });
    const face = new THREE.Mesh(new THREE.CylinderGeometry(spec.radius, spec.radius * 0.97, 0.025, 32), faceMaterial);
    face.rotation.x = Math.PI / 2;
    group.add(face);
    if (steelFace) {
      const rim = new THREE.Mesh(new THREE.TorusGeometry(spec.radius, 0.012, 8, 36), faceMaterial);
      const boss = new THREE.Mesh(new THREE.SphereGeometry(0.055, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), faceMaterial);
      boss.rotation.x = Math.PI / 2;
      boss.position.z = 0.012;
      group.add(rim, boss);
    } else {
      // Bands of colour: red, turquoise, gold, from the rim in.
      [[0.86, 0xb3161b], [0.62, 0x2a8a8a], [0.36, 0xd6a743]].forEach(([share, colour]) => {
        const band = new THREE.Mesh(new THREE.RingGeometry(spec.radius * share * 0.72, spec.radius * share, 28), surface(colour, { roughness: 0.8 }));
        band.position.z = 0.014;
        group.add(band);
      });
      for (let feather = 0; feather < 7; feather += 1) {
        const quill = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.16, 5), surface(feather % 2 ? 0x1f8a5a : 0xb3161b));
        quill.position.set((feather - 3) * 0.06, -spec.radius - 0.06, 0);
        quill.rotation.z = Math.PI;
        group.add(quill);
      }
    }
    for (const mesh of group.children) {
      mesh.castShadow = true;
      if (mesh === face) mesh.add(outlineFor(mesh, 0.003));
    }
    return group;
  }
  if (spec.look === 'turs') {
    // A shallow dome of boards faced with dark leather, a rawhide rim, a ring
    // of iron studs, a gilt band painted round, and a high iron boss.
    const leatherFace = surface(0x3a2416, { roughness: 0.75 });
    leatherFace.side = THREE.DoubleSide;
    const dome = 0.3;
    const sphereRadius = spec.radius / Math.sin(dome);
    const face = new THREE.Mesh(new THREE.SphereGeometry(sphereRadius, 32, 8, 0, Math.PI * 2, 0, dome), leatherFace);
    face.rotation.x = Math.PI / 2;
    face.position.z = -sphereRadius * Math.cos(dome);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(spec.radius, 0.014, 8, 40), surface(0x8a6a44, { roughness: 0.7 }));
    const iron = steelMaterial(envMap, { vertexColors: false, color: 0x6a6e76, roughness: 0.4 });
    const gilt = steelMaterial(envMap, { vertexColors: false, color: BRONZE, roughness: 0.35 });
    // Heights of the dome above the rim's plane at a radius, so what lies on it sits on it.
    const onDome = (radius) => Math.sqrt(sphereRadius ** 2 - radius ** 2) - sphereRadius * Math.cos(dome);
    const band = new THREE.Mesh(new THREE.TorusGeometry(spec.radius * 0.6, 0.008, 6, 40), gilt);
    band.position.z = onDome(spec.radius * 0.6);
    const boss = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.07, 16), iron);
    boss.rotation.x = Math.PI / 2;
    boss.position.z = onDome(0) + 0.03;
    const bossFoot = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.085, 0.012, 20), iron);
    bossFoot.rotation.x = Math.PI / 2;
    bossFoot.position.z = onDome(0);
    group.add(face, rim, band, boss, bossFoot);
    for (let stud = 0; stud < 12; stud += 1) {
      const angle = (stud / 12) * Math.PI * 2;
      const at = spec.radius * 0.84;
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.011, 6, 4), iron);
      head.position.set(Math.cos(angle) * at, Math.sin(angle) * at, onDome(at));
      group.add(head);
    }
    for (const mesh of [face, rim, boss]) {
      mesh.castShadow = true;
      mesh.add(outlineFor(mesh, 0.003));
    }
    return group;
  }
  const bronze = steelMaterial(envMap, { vertexColors: false, color: BRONZE, roughness: 0.32, side: THREE.DoubleSide });
  const dome = 0.35; // rad of a sphere: a shallow bowl
  const sphereRadius = spec.radius / Math.sin(dome);
  const face = new THREE.Mesh(new THREE.SphereGeometry(sphereRadius, 28, 8, 0, Math.PI * 2, 0, dome), bronze);
  face.rotation.x = Math.PI / 2;
  face.position.z = -sphereRadius * Math.cos(dome);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(spec.radius, 0.012, 8, 36), bronze);
  const boss = new THREE.Mesh(new THREE.SphereGeometry(0.05, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), bronze);
  boss.rotation.x = Math.PI / 2;
  boss.position.z = 0.0;
  group.add(face, rim, boss);
  for (const mesh of [face, rim, boss]) {
    mesh.castShadow = true;
    mesh.add(outlineFor(mesh, 0.003));
  }
  return group;
}

// ---- In the hand ------------------------------------------------------------------

/**
 * A crowd fighter's weapon or shield: drawn with every other copy of it in
 * one instanced batch (see crowdview.js), without ink. What moves on it (a
 * bow's string and nocked arrow) stays his own, in the group returned.
 */
function crowdArms(view, key, build) {
  const batch = crowdBatch(view, key, build);
  let group = new THREE.Group();
  if (batch.live) {
    group = build();
    const drawn = [];
    group.traverseVisible((object) => {
      if (object.isMesh) drawn.push(object);
    });
    for (const mesh of drawn) mesh.parent.remove(mesh);
  }
  group.userData.batch = batch;
  return group;
}

/** Keep a fighter's weapon and shield drawn where the simulation holds them. */
// A polearm's blade (`edgeLeads`) is not turned by the wrist the way a
// sword's is: the edge faces down at rest, the curve sweeping up from it,
// and in a cut it leads, facing the way the blade sweeps. The sweep is the
// blade's own turn (the simulation's spin), not the tip's travel, which
// carries every step and sway of the body; the edge eases from down to
// leading as the sweep quickens, and turns at a rate per second, so it
// neither twitches between the two nor flips edge for spine.
const EDGE = {
  // The tip's sweep about the hand (m/s): below `leadsFrom` the edge hangs down; past `leadsFully` it leads.
  leadsFrom: 2,
  leadsFully: 6,
  // The edge turns to where it should face with this time constant (s): quick enough to lead a cut from its start.
  turnSeconds: 0.03,
};

function leadingEdge(arms, weapon, along, now) {
  const across = (vector) => vector.sub(along.clone().multiplyScalar(vector.dot(along)));
  const down = across(new THREE.Vector3(0, -1, 0));
  if (down.lengthSq() < 1e-8) down.copy(new THREE.Vector3(0, 1, 0).cross(along));
  down.normalize();
  const sweep = across(toVector(weapon.spin).cross(along).multiplyScalar(weapon.spec.length));
  const share = Math.max(0, Math.min(1, (sweep.length() - EDGE.leadsFrom) / (EDGE.leadsFully - EDGE.leadsFrom)));
  const lead = share * share * (3 - 2 * share);
  const wanted = down.clone().multiplyScalar(1 - lead);
  if (lead > 0) wanted.addScaledVector(sweep.normalize(), lead);
  if (wanted.lengthSq() < 1e-8) wanted.copy(down);
  wanted.normalize();
  const elapsed = arms.edgeAt === undefined ? Infinity : Math.max(0, now - arms.edgeAt);
  arms.edgeAt = now;
  const edge = arms.edge ? across(arms.edge.clone().lerp(wanted, 1 - Math.exp(-elapsed / EDGE.turnSeconds))) : wanted;
  if (edge.lengthSq() < 1e-8) edge.copy(wanted);
  arms.edge = edge.normalize();
  return arms.edge.clone();
}

/** `time`: the simulated time being drawn (s). */
export function updateArms(view, fighterView, time = 0) {
  const fighter = fighterView.fighter;
  const weapon = fighter.weapon;
  const arms = fighterView.arms ?? (fighterView.arms = { weapon: null, kind: null, shield: null });
  const showing = fighterView.layers.skin.visible;
  drawHeld(view, fighterView, arms, weapon, time);
  // A second blade in the off hand (two blades): drawn the same way, in its own hand.
  if (fighter.offWeapon?.held || arms.second?.weapon) drawHeld(view, fighterView, arms.second ??= { weapon: null, kind: null }, fighter.offWeapon, time);
  // A belt pistol drawn (physics/beltpistol.js): the pistol's own drawing in the hand that holds it, pointed as it is held.
  const pistolling = fighter.pistolling;
  const pistol = pistolling && !pistolling.dropped && pistolling.dir ? { held: true, kind: pistolling.kind, spec: PISTOL_HELD, main: pistolling.hand, dir: pistolling.dir } : null;
  if (pistol || arms.pistol?.weapon) drawHeld(view, fighterView, arms.pistol ??= { weapon: null, kind: null }, pistol, time);
  drawMounted(view, fighterView, arms, weapon, showing);
}
// (Drawn sights up, as a gun is; nothing of a reload to show.)
const PISTOL_HELD = { edgeUp: true };

/**
 * A weapon held in the hand (`slot`: its drawing, kept between frames: the
 * fighter's arms for his weapon, `arms.second` for the off hand's), drawn
 * where the simulation holds it; gone from the hand, its drawing goes.
 */
function drawHeld(view, fighterView, arms, weapon, time) {
  const fighter = fighterView.fighter;
  const showing = fighterView.layers.skin.visible;
  if (weapon?.held) {
    const key = weapon.colour ? `${weapon.kind}:${weapon.colour}` : weapon.kind;
    if (arms.kind !== key) {
      if (arms.weapon) {
        fighterView.group.remove(arms.weapon);
        // A crowd member's weapon is the batch's, shared: only his own is freed.
        if (!fighterView.baked) disposeObject(arms.weapon);
      }
      clearReloadProps(fighterView, arms);
      arms.weapon = fighterView.baked ? crowdArms(view, key, () => buildWeaponMesh(weapon.kind, view.steelEnv, weapon.colour)) : buildWeaponMesh(weapon.kind, view.steelEnv, weapon.colour);
      arms.kind = key;
      fighterView.group.add(arms.weapon);
    }
    // Along the blade, the edge turned the way the forearm's front faces.
    const hand = point(fighter.x, P[`${weapon.main}Hand`]);
    const along = toVector(weapon.dir).normalize();
    let edge;
    if (weapon.spec.bow && weapon.facing) {
      // The bow's back to the mark.
      edge = toVector(weapon.facing).sub(along.clone().multiplyScalar(toVector(weapon.facing).dot(along)));
      if (edge.lengthSq() < 1e-6) edge = new THREE.Vector3(1, 0, 0);
      edge.normalize();
    } else if (weapon.spec.edgeUp) {
      // Sights up: the top of the gun to the sky, whichever way it points.
      edge = new THREE.Vector3(0, 1, 0).sub(along.clone().multiplyScalar(along.y));
      if (edge.lengthSq() < 1e-6) edge = new THREE.Vector3(1, 0, 0);
      edge.normalize();
    } else if (weapon.spec.edgeLeads) edge = leadingEdge(arms, weapon, along, time);
    else {
      const forearm = fighterView.frames[BONE[`${weapon.main}Forearm`]];
      const front = toVector(forearm.x);
      edge = front.clone().sub(along.clone().multiplyScalar(front.dot(along)));
      if (edge.lengthSq() < 1e-6) edge = new THREE.Vector3(0, 1, 0).cross(along);
      edge.normalize();
    }
    const flat = along.clone().cross(edge);
    arms.weapon.matrixAutoUpdate = false;
    // (A staff held where the hands now have it, either end leading: drawn as listed, moved along and turned to that grip.)
    const grip = gripDrawing(weapon);
    if (grip) {
      const endA = grip.flipped ? along.clone().negate() : along;
      arms.weapon.matrix.makeBasis(endA.clone().cross(edge), endA, edge).setPosition(hand[0] + endA.x * grip.shift, hand[1] + endA.y * grip.shift, hand[2] + endA.z * grip.shift);
    } else arms.weapon.matrix.makeBasis(flat, along, edge).setPosition(hand[0], hand[1], hand[2]);
    arms.weapon.matrixWorldNeedsUpdate = true;
    // (A man drawn in a far batch on the lower tiers, CROWD_VIEW.armsShadow 'withMan': his bow is the batch's copy, and his own
    // string and nocked arrow, six draw calls of a line a pixel wide at that distance, are not drawn.)
    arms.weapon.visible = showing && !(fighterView.draw?.batched && CROWD_VIEW.armsShadow === 'withMan');
    if (arms.weapon.userData.bow && arms.weapon.visible) drawString(arms.weapon, fighter);
    if (showing) arms.weapon.userData.batch?.add(arms.weapon.matrix, fighterView.draw?.shadow !== false);
    if (showing) bladeGlint(view, weapon.kind, hand, along, flat, edge);
    // A crowd member's gun is the batch's, its magazine shared: only a fighter drawn alone shows his reload's pieces.
    if (weapon.spec.shot && !fighterView.baked) drawReloadProps(fighterView, arms, weapon, flat, along, edge, showing, time);
  } else if (arms.weapon) {
    clearReloadProps(fighterView, arms);
    fighterView.group.remove(arms.weapon);
    arms.weapon = null;
    arms.kind = null;
  }
}

// ---- A reload's pieces in the hand ---------------------------------------------------

// The pump shotgun's shell, as the support hand carries it to the port: a
// red plastic hull on a brass head, along the gun (+y) as it goes in. One
// geometry and material for every shell, built once.
const SHELL = { radius: 0.0105, length: 0.065, brass: 0.012, hull: 0x9b1b1e, head: 0xc9a14a };
let shellParts = null;
// The empty magazine falls as a dropped thing does, tumbling end over end
// (`spin`, rad/s) to the floor below his feet (`floorBelowFeet`, m), and
// lies there this long after it fell (`lies`, s) before it is gone.
const DROPPED_MAGAZINE = { spin: 7, floorBelowFeet: 0.04, lies: 6 };
const reloadScratch = { at: new THREE.Vector3(), turn: new THREE.Matrix4() };

function shellMesh() {
  shellParts ??= {
    hull: new THREE.CylinderGeometry(SHELL.radius, SHELL.radius, SHELL.length - SHELL.brass, 8),
    head: new THREE.CylinderGeometry(SHELL.radius * 1.08, SHELL.radius * 1.08, SHELL.brass, 8),
    hullMaterial: surface(SHELL.hull, { roughness: 0.5 }),
    headMaterial: surface(SHELL.head, { roughness: 0.35 }),
  };
  const group = new THREE.Group();
  const hull = new THREE.Mesh(shellParts.hull, shellParts.hullMaterial);
  hull.position.y = SHELL.brass / 2;
  const head = new THREE.Mesh(shellParts.head, shellParts.headMaterial);
  head.position.y = -(SHELL.length - SHELL.brass) / 2;
  group.add(hull, head);
  return group;
}

/** A piece of the reload drawn in the gun's own frame (`flat`, `along`, `edge`) at `at` (world). */
function placeProp(prop, flat, along, edge, at) {
  prop.matrixAutoUpdate = false;
  prop.matrix.makeBasis(flat, along, edge).setPosition(at[0], at[1], at[2]);
  prop.matrixWorldNeedsUpdate = true;
}

/**
 * A magazine change or a tube fed (physics/ranged.js reloadProps), drawn:
 * the gun's own magazine leaves the well as the empty drops (it falls
 * tumbling to the floor and lies there a while), a fresh one is in the
 * support hand from the pouch to the well, and is the gun's again once it
 * is seated; a shotgun's shell is in the hand from the belt to the port.
 * Each piece is built once per gun drawn and kept (hidden between reloads).
 */
function drawReloadProps(fighterView, arms, weapon, flat, along, edge, showing, time) {
  const fighter = fighterView.fighter;
  const props = reloadProps(fighter, weapon);
  const magazine = arms.weapon.userData.magazine;
  if (magazine) magazine.visible = !props || props.onGun;
  // In the support hand: a clone of the gun's own magazine (its geometry and material shared), or a shell.
  if (props?.inHand && !arms.inHand) {
    arms.inHand = new THREE.Group();
    const piece = props.kind === 'magazine' && magazine ? magazine.clone() : shellMesh();
    piece.visible = true;
    // Held by its body: the magazine's top a little above the palm, the shell by its middle.
    if (props.kind === 'magazine') piece.position.set(0, 0, 0.03);
    arms.inHand.add(piece);
    fighterView.group.add(arms.inHand);
  }
  if (arms.inHand) {
    arms.inHand.visible = Boolean(showing && props?.inHand);
    if (arms.inHand.visible) placeProp(arms.inHand, flat, along, edge, point(fighter.x, P[`${weapon.off}Hand`]));
  }
  // The empty: where it was in the well when it fell, then down.
  // (A second reload's empty, the first still on the floor: the first is taken for the second.)
  if (props?.dropAge != null && magazine && (arms.droppedAt === undefined || time - props.dropAge > arms.droppedAt + 0.05)) {
    if (!arms.dropped) {
      const piece = magazine.clone();
      piece.position.set(0, 0, 0);
      piece.visible = true;
      arms.dropped = new THREE.Group().add(piece);
    }
    if (!arms.dropped.parent) fighterView.group.add(arms.dropped);
    const from = reloadScratch.at.copy(magazine.position).applyMatrix4(arms.weapon.matrix);
    arms.droppedFrom = [from.x, from.y, from.z];
    arms.droppedFrame = [flat.clone(), along.clone(), edge.clone()];
    arms.droppedAt = time - props.dropAge;
    const feet = Math.min(point(fighter.x, P.lFoot)[1], point(fighter.x, P.rFoot)[1]);
    arms.droppedFloor = feet - DROPPED_MAGAZINE.floorBelowFeet;
  }
  if (arms.droppedAt !== undefined) {
    const age = time - arms.droppedAt;
    // A new reload's empty, or long enough on the floor: this one is gone.
    if (age > DROPPED_MAGAZINE.lies || age < 0) {
      arms.dropped.visible = false;
      arms.droppedAt = undefined;
    } else {
      const [from, [dropFlat, dropAlong, dropEdge]] = [arms.droppedFrom, arms.droppedFrame];
      const fallTime = Math.sqrt(Math.max(0, 2 * (from[1] - arms.droppedFloor) / 9.81));
      const falling = Math.min(age, fallTime);
      const y = Math.max(arms.droppedFloor, from[1] - 0.5 * 9.81 * falling * falling);
      placeProp(arms.dropped, dropFlat, dropAlong, dropEdge, [from[0], y, from[2]]);
      // Tumbling end over end as it falls (about the gun's flat axis); landed, it lies as it came down.
      arms.dropped.matrix.multiply(reloadScratch.turn.makeRotationX(DROPPED_MAGAZINE.spin * falling));
      arms.dropped.visible = showing;
    }
  }
}

/** The gun's gone from the hand, or another is in it: its reload's pieces go too (their geometry is the gun's, freed with it). */
function clearReloadProps(fighterView, arms) {
  for (const key of ['inHand', 'dropped']) {
    if (arms[key]) fighterView.group.remove(arms[key]);
    arms[key] = null;
  }
  arms.droppedAt = undefined;
}

// Where each kind's blade runs in its own frame (from the grip, +y): the
// span of its blade meshes, found once by building one; null for no blade.
const bladeSpans = new Map();

function bladeSpan(kind) {
  if (bladeSpans.has(kind)) return bladeSpans.get(kind);
  let span = null;
  if (!WEAPONS[kind]?.flag) {
    const built = buildWeaponMesh(kind, null);
    built.updateMatrixWorld(true);
    const box = new THREE.Box3();
    built.traverse((object) => {
      if (!object.userData.blade) return;
      object.geometry.computeBoundingBox();
      box.union(object.geometry.boundingBox.clone().applyMatrix4(object.matrixWorld));
    });
    if (!box.isEmpty()) span = { from: box.min.y, to: box.max.y, x: (box.min.x + box.max.x) / 2, z: (box.min.z + box.max.z) / 2 };
    disposeObject(built);
  }
  bladeSpans.set(kind, span);
  return span;
}

const glintEye = [0, 0, 0];
const glintLight = [0, 0, 0];

/**
 * The sun (or the brightest lamp) caught in a blade's flat and thrown
 * straight into the camera: a small star of glare where it falls on the
 * blade, as it does off polished steel turned just so. One per blade at
 * most, and only near the mirror line.
 */
function bladeGlint(view, kind, hand, along, flat, edge) {
  const primary = battleFxPrimary(view);
  if (!primary) return;
  const span = bladeSpan(kind);
  if (!span) return;
  const offset = (y) => [0, 1, 2].map((axis) => hand[axis] + flat.getComponent(axis) * span.x + along.getComponent(axis) * y + edge.getComponent(axis) * span.z);
  const base = offset(span.from);
  const tip = offset(span.to);
  const camera = view.camera.position;
  glintEye[0] = camera.x;
  glintEye[1] = camera.y;
  glintEye[2] = camera.z;
  const lamp = !primary.isDirectionalLight;
  if (lamp) primary.position.toArray(glintLight);
  else {
    glintLight[0] = primary.position.x - primary.target.position.x;
    glintLight[1] = primary.position.y - primary.target.position.y;
    glintLight[2] = primary.position.z - primary.target.position.z;
  }
  const glint = battleFxGlint(base, tip, flat.toArray(), edge.toArray(), glintLight, glintEye, undefined, lamp);
  if (!glint) return;
  // Glare is a size in the eye, not on the blade: it is drawn bigger the further off it is.
  const distance = Math.hypot(glint.at[0] - glintEye[0], glint.at[1] - glintEye[1], glint.at[2] - glintEye[2]);
  const toward = 0.03 / Math.max(distance, 0.1);
  const at = glint.at.map((value, axis) => value + (glintEye[axis] - value) * toward);
  const brightness = Math.min(2, primary.intensity) * 1.4;
  const colour = [primary.color.r * brightness, primary.color.g * brightness, primary.color.b * brightness];
  battleFxAddGlint(view, at, glint.strength, colour, Math.min(0.6, distance * BATTLE_FX.glintSize * (0.6 + glint.strength)));
}

/** Forearm weapons (the kit's `mounted`) not in use, drawn on their arms; and the shield on its arm. */
function drawMounted(view, fighterView, arms, weapon, showing) {
  const fighter = fighterView.fighter;
  // Forearm weapons (the kit's `mounted`) not in use: drawn on their arms, along the forearm.
  const mounted = fighter.body.gear.mounted;
  if (mounted && !fighterView.baked) {
    arms.idle ??= {};
    for (const side of ['l', 'r']) {
      if (!mounted[side]) continue;
      let mesh = arms.idle[side];
      if (!mesh) {
        mesh = arms.idle[side] = buildWeaponMesh(mounted[side], view.steelEnv);
        mesh.matrixAutoUpdate = false;
        fighterView.group.add(mesh);
      }
      mesh.visible = showing && !(weapon?.held && weapon.kind === mounted[side]);
      if (!mesh.visible) continue;
      const hand = toVector(point(fighter.x, P[`${side}Hand`]));
      const along = hand.clone().sub(toVector(point(fighter.x, P[`${side}Elbow`]))).normalize();
      const front = toVector(fighterView.frames[BONE[`${side}Forearm`]].x);
      const edge = front.sub(along.clone().multiplyScalar(front.dot(along)));
      if (edge.lengthSq() < 1e-6) edge.copy(new THREE.Vector3(0, 1, 0).cross(along));
      edge.normalize();
      mesh.matrix.makeBasis(along.clone().cross(edge), along, edge).setPosition(hand);
      mesh.matrixWorldNeedsUpdate = true;
    }
  }
  // The shield gone from his arm (dropped, wrenched off) or another taken up: the old drawing goes.
  if (arms.shield && arms.shieldKind !== fighter.shield?.kind) {
    fighterView.group.remove(arms.shield);
    if (!fighterView.baked) disposeObject(arms.shield);
    arms.shield = null;
  }
  if (fighter.shield) {
    if (!arms.shield) {
      arms.shieldKind = fighter.shield.kind;
      // A shield painted in his unit's colour (the late Roman oval, the Germanic round) takes it from his kit's cloth.
      const paint = PAINTED_SHIELDS.has(fighter.shield.spec.look) ? outfitOf(fighter.body.inputs).look.armor?.cloth ?? null : null;
      const build = () => buildShieldMesh(fighter.shield.spec, view.steelEnv, paint);
      arms.shield = fighterView.baked ? crowdArms(view, `shield:${fighter.shield.kind}${paint ? `:${paint}` : ''}`, build) : build();
      fighterView.group.add(arms.shield);
    }
    const disc = shieldDisc(fighter);
    const facing = toVector(disc.normal);
    const up = new THREE.Vector3(0, 1, 0);
    const across = up.clone().cross(facing).normalize();
    const upright = facing.clone().cross(across).normalize();
    arms.shield.matrixAutoUpdate = false;
    arms.shield.matrix.makeBasis(across, upright, facing).setPosition(disc.centre[0], disc.centre[1], disc.centre[2]);
    arms.shield.matrixWorldNeedsUpdate = true;
    arms.shield.visible = showing && fighter.state !== 'out' ? true : showing;
    if (showing) arms.shield.userData.batch?.add(arms.shield.matrix, fighterView.draw?.shadow !== false);
  }
}

// ---- Blood on the blade ------------------------------------------------------------

const bladePoint = new THREE.Vector3();

/**
 * Blood left on the blade that drew it (a landed blow's event, its edge or point through the armour): on the steel from
 * where it met him towards the point, more with each wound, there for the rest of the fight. A man drawn in full only:
 * a crowd's weapons are one mesh for all of a kind.
 */
export function bloodyBlade(fighterView, event) {
  const weapon = fighterView.arms?.weapon;
  const amount = Math.min(1, ((event.cut ?? 0) + (event.pierce ?? 0)) / 90);
  if (!weapon || fighterView.baked || amount < 0.04 || !event.point) return;
  weapon.traverse((object) => {
    if (!object.userData.blade || !object.isMesh || Array.isArray(object.material)) return;
    let blood = object.userData.bladeBlood;
    if (!blood) {
      blood = object.userData.bladeBlood = { value: new THREE.Vector4(0, 0, 0.1, 0) };
      const material = bladeBloodMaterial(object.material, blood);
      object.material = material;
    }
    object.worldToLocal(bladePoint.set(event.point[0], event.point[1], event.point[2]));
    // (Blood on blood: it lies where most of it was put, and reaches further.)
    blood.value.x = blood.value.y > 0 ? blood.value.x + (bladePoint.y - blood.value.x) * 0.5 : bladePoint.y;
    blood.value.y = Math.min(1, blood.value.y + 0.35 + amount);
    blood.value.z = Math.min(0.6, blood.value.z + 0.08 + 0.25 * amount);
  });
}

/** A blade's material made able to show blood (`blood`: the uniform, { value: Vector4 }): a copy of `steel` with the run of it drawn on. */
function bladeBloodMaterial(steel, blood) {
  const material = steel.clone();
  const previous = material.onBeforeCompile;
  const baseKey = material.customProgramCacheKey?.() ?? '';
  material.onBeforeCompile = (shader, renderer) => {
    previous?.call(material, shader, renderer);
    shader.uniforms.uBladeBlood = blood;
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vBladeAt;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvBladeAt = position;');
    // (x: where along the blade it met him; y: how much; z: how far it reaches along the steel.)
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vBladeAt;\nuniform vec4 uBladeBlood;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
	float bladeRun = sin( vBladeAt.y * 190.0 + sin( vBladeAt.x * 900.0 + vBladeAt.z * 700.0 ) * 2.0 ) * 0.5 + 0.5;
	float bladeWet = uBladeBlood.y * ( 1.0 - smoothstep( uBladeBlood.z * ( 0.45 + 0.4 * bladeRun ), uBladeBlood.z * ( 0.8 + 0.5 * bladeRun ), abs( vBladeAt.y - uBladeBlood.x ) ) ) * ( 0.55 + 0.45 * bladeRun );
	diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.3, 0.012, 0.02 ), bladeWet * 0.9 );
	#ifdef STANDARD
		metalnessFactor *= 1.0 - 0.9 * bladeWet;
		roughnessFactor = mix( roughnessFactor, 0.3, bladeWet );
	#endif`);
  };
  material.customProgramCacheKey = () => `${baseKey}|bladeblood`;
  return material;
}

/**
 * A copy of a blade's material as blood on it will make it, for its program to be built before the first wound and not on that
 * frame (render.js warmSevered): with no blood on it (y 0) it draws as the steel does.
 */
export function bladeBloodCopy(steel) {
  return bladeBloodMaterial(steel, { value: new THREE.Vector4(0, 0, 0.1, 0) });
}

// ---- Cut off --------------------------------------------------------------------

/**
 * A part cut off: lift its skin (and steel) out of the body as it was
 * drawn, with what it wore, into a loose piece that the simulation's debris
 * moves; collapse those bones on the body; cap the stump; start the blood.
 */
export function severView(view, fighterView, event, debris) {
  const part = SEVER_PARTS[event.joint];
  if (part.trunk) return severTrunkView(view, fighterView, event);
  const name = (piece) => (event.joint === 'neck' ? piece : `${event.side}${piece}`);
  const boneIndices = new Set(part.bones.map((bone) => BONE[name(bone)]));
  const origin = new THREE.Vector3(...debris.origin);
  const piece = new THREE.Group();
  for (const mesh of [fighterView.skinMesh, fighterView.steelMesh, ...(fighterView.detailMeshes ?? [])].filter(Boolean)) {
    // A crowd fighter's ink has its own index: it loses the part too.
    const ink = mesh.userData.ink?.geometry;
    if (ink && ink !== mesh.geometry) {
      const skinIndex = ink.attributes.skinIndex;
      const kept = [];
      const index = ink.index.array;
      for (let corner = 0; corner < index.length; corner += 3) {
        if (![0, 1, 2].every((offset) => boneIndices.has(skinIndex.getX(index[corner + offset])))) kept.push(index[corner], index[corner + 1], index[corner + 2]);
      }
      ink.setIndex(kept);
    }
    const lifted = liftTriangles(mesh, boneIndices, origin);
    if (lifted) piece.add(lifted, outlineFor(lifted));
  }
  // What rode on it: a hand or its glove, a boot, the head with all it wore.
  // A machine's shells (robotview.js) on the bones that came away go with them.
  const carried = fighterView.attachments.filter((attachment) => boneIndices.has(attachment.bone) && attachment.bone !== BONE.chest && attachment.bone !== BONE.pelvis);
  if (part.attach === 'hand' || part.attach === 'foot') {
    const at = P[name(part.attach === 'hand' ? 'Hand' : 'Foot')];
    for (const attachment of fighterView.attachments) if (attachment.at === at && attachment.bone !== BONE.chest && attachment.bone !== BONE.pelvis && !carried.includes(attachment)) carried.push(attachment);
  }
  for (const attachment of carried) {
    fighterView.attachments.splice(fighterView.attachments.indexOf(attachment), 1);
    attachment.object.parent?.remove(attachment.object);
    attachment.object.matrix.premultiply(new THREE.Matrix4().makeTranslation(-origin.x, -origin.y, -origin.z));
    piece.add(attachment.object);
  }
  if (part.attach === 'head') {
    const head = fighterView.head.group;
    head.parent?.remove(head);
    head.matrix.premultiply(new THREE.Matrix4().makeTranslation(-origin.x, -origin.y, -origin.z));
    head.matrixAutoUpdate = false;
    piece.add(head);
    fighterView.headDetached = true;
  }
  // The cut face of the piece.
  // (A machine's has no flesh: the old dark ball. A man's: the section of the limb or the neck, woundview.js.)
  const machinePart = Boolean(fighterView.fighter.body.gear.machine);
  const cutWay = new THREE.Vector3(debris.cut[0], debris.cut[1], debris.cut[2]);
  const face = machinePart ? new THREE.Mesh(new THREE.SphereGeometry(debris.radius * 0.9, 12, 8), surface(GORE.machineStump, { roughness: 0.5, metalness: 0.7 }))
    : roundWoundFace([0, 0, 0], [0, 1, 0], debris.radius * (event.joint === 'neck' ? 0.55 : 0.95));
  face.position.copy(cutWay);
  if (!machinePart && cutWay.lengthSq() > 1e-8) face.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), cutWay.clone().normalize());
  piece.add(face);
  piece.userData.debris = debris.id;
  view.scene.add(piece);
  (view.pieces ??= new Map()).set(debris.id, piece);
  fighterView.severedBones ??= new Set();
  for (const bone of boneIndices) fighterView.severedBones.add(bone);
  for (const bone of boneIndices) fighterView.skeleton[bone].visible = false;
  // The stump: raw flesh where the part was.
  const ends = stumpEnds(event);
  const radius = debris.radius * (event.joint === 'neck' ? 0.55 : 1.12);
  // A machine (gear.machine) has no flesh and no blood: the stump is dark metal round a bright actuator, and it throws sparks, not blood.
  const machine = Boolean(fighterView.fighter.body.gear.machine);
  const stump = machine ? new THREE.Mesh(new THREE.SphereGeometry(radius, 12, 8), surface(GORE.machineStump, { roughness: 0.5, metalness: 0.7 })) : roundWoundFace([0, 0, 0], [0, 1, 0], radius * 0.92);
  if (machine) stump.add(new THREE.Mesh(new THREE.SphereGeometry(radius * 0.35, 8, 6), surface(GORE.machineCore)));
  stump.userData.faces = !machine;
  fighterView.group.add(stump);
  (fighterView.stumps ??= []).push({ mesh: stump, ...ends });
  // (A machine's stump sputters sparks and arcs instead, for a while: machineFxHear, from the same event.)
  if (machine) return;
  // Blood: from the stump in beats, and from the piece's cut face.
  const blood = bloodOf(view);
  // From the stump as the vessel cut there gives it (maiming.js: in beats while the artery is open, bloodview.js), from the
  // piece's cut face for a moment, and what the cut itself threw.
  bloodSite(blood, fighterView.fighter.id, ends.base, ends.from);
  // The stump's blood on what is left of the limb (markview.js): all round its end.
  const stays = BONE[`${event.side}${STUMP_BONE[event.joint]}`] ?? (event.joint === 'hip' ? BONE.pelvis : BONE.chest);
  if (fighterView.frames?.[stays]) markAdd(fighterView.fighter, stays, fighterView.frames[stays], event.point, null, null, { kind: MARK_KIND.wound, width: 0, reach: Math.min(0.07, debris.radius * 0.7 + 0.015), strength: 0 }, event.time);
  const head = event.joint === 'neck';
  blood.emitters.push({ kind: 'piece', debris, start: view.clock ?? 0, seconds: head ? GORE.headSeconds : GORE.pieceSeconds, strength: head ? 1.6 : 1 });
  spawnBlood(view, event.point, [0, 1, 0], 40, 3.2);
  // The head off: a burst of it thrown along the blade's way as it goes through, then the neck jets in beats.
  if (head) {
    cutBurst(view, event, GORE.burst.neck, fighterView.fighter.body.segments.head.skinRadius);
    startJet(blood, { kind: 'jet', fighter: fighterView.fighter, start: view.clock ?? 0, seconds: GORE.jetSeconds, strength: 1 });
  }
}

/** What a cut clean through throws at once: a sheet of drops along the blade's way (`event.travel`), from across the cut. */
function cutBurst(view, event, burst, half) {
  const travel = event.travel ?? [0, -1, 0];
  const across = new THREE.Vector3(...(event.normal ?? [0, 1, 0])).cross(new THREE.Vector3(...travel));
  if (across.lengthSq() < 1e-6) across.set(1, 0, 0);
  across.normalize();
  const speed = BLOOD_VIEW.cutSpeed;
  const budget = bloodOf(view).budget;
  const share = budget ? budget.drips / BLOOD_VIEW.budgets.high.drips : 1;
  bloodSpray(bloodOf(view), event.point, travel.map((value) => value * speed), [0, 0.6, 0], across.toArray(), half, Math.max(12, Math.round(burst.count * share)), burst.ml);
}

/** A stump that jets (GORE.jet...): one more emitter, the oldest giving way past `jetMost`. */
function startJet(blood, emitter) {
  const jets = blood.emitters.filter((each) => each.kind === 'jet');
  if (jets.length >= GORE.jetMost) blood.emitters.splice(blood.emitters.indexOf(jets[0]), 1);
  blood.emitters.push(emitter);
}

/**
 * A jet's frame: where its stump is and the way it points (the neck's stump: up the neck, past where the head was; the
 * upper part of a man cut in two: out of its cut end), or null when there is none to jet from.
 */
function jetFrom(emitter) {
  const fighter = emitter.fighter;
  if (emitter.half !== undefined) {
    const half = fighter.halves?.[emitter.half];
    if (!half) return null;
    const end = half.rebuild.stub * 3;
    const from = half.rebuild.anchor * 3;
    return { x: half.x, v: half.v, at: end, from, share: 1 };
  }
  return { x: fighter.x, v: fighter.v, at: P.head * 3, from: P.neck * 3, share: 0.55 };
}

/** One frame of a stump's jet: in the heart's beats, each weaker than the last, drops thrown out along the stump at up to GORE.jetSpeed. */
function jetFrame(view, blood, emitter, age, dt, jets) {
  const frame = jetFrom(emitter);
  if (!frame) return;
  const { x, v, at, from, share } = frame;
  const base = [x[from] + (x[at] - x[from]) * share, x[from + 1] + (x[at + 1] - x[from + 1]) * share, x[from + 2] + (x[at + 2] - x[from + 2]) * share];
  const camera = view.camera?.position;
  const far = blood.budget?.far ?? Infinity;
  if (camera && (base[0] - camera.x) ** 2 + (base[2] - camera.z) ** 2 > far * far) return;
  let [dx, dy, dz] = [x[at] - x[from], x[at + 1] - x[from + 1], x[at + 2] - x[from + 2]];
  const length = Math.hypot(dx, dy, dz) || 1;
  [dx, dy, dz] = [dx / length, dy / length, dz / length];
  // (The pressure falls as he empties; each beat a sharp rise and a long fall.)
  const left = Math.max(0, 1 - age / emitter.seconds) ** 1.3;
  const pulse = Math.max(0, Math.sin(age * BLOOD_VIEW.beat * Math.PI * 2)) ** 3;
  const tier = blood.budget ? blood.budget.drips / BLOOD_VIEW.budgets.high.drips : 1;
  const rate = GORE.jetDrops * emitter.strength * left * (0.15 + pulse) * tier / Math.sqrt(Math.max(1, jets));
  emitter.owed = (emitter.owed ?? 0) + rate * dt;
  const speed = GORE.jetSpeed * emitter.strength * left * (0.3 + 0.7 * pulse);
  while (emitter.owed >= 1) {
    emitter.owed -= 1;
    const push = speed * (0.75 + 0.35 * Math.random());
    const spread = 0.1 + 0.35 * (1 - pulse);
    const [ox, oy, oz] = [(Math.random() - 0.5) * spread, (Math.random() - 0.5) * spread, (Math.random() - 0.5) * spread];
    if (!bloodDrop(blood, base[0], base[1], base[2], v[from] + (dx + ox) * push, v[from + 1] + (dy + oy) * push, v[from + 2] + (dz + oz) * push, GORE.jetMl * (0.4 + 1.2 * Math.random()))) return;
  }
}

/**
 * The trunk cut through (physics.js severTrunk): his skin and all he wears parted along the cut, each part on its own limp
 * body from here on, the two faces closed with the trunk's section (woundview.js splitBody).
 */
function severTrunkView(view, fighterView, event) {
  const fighter = fighterView.fighter;
  if (!fighter.trunkCut || fighterView.trunkSplit || !fighterView.bones || !fighterView.built?.bindFrames) return;
  const split = splitBody(fighterView.layers.skin, fighterView.bones, fighterView.built.bindFrames, fighter.trunkCut, { skinMesh: fighterView.skinMesh });
  if (!split) return;
  fighterView.trunkSplit = split;
  // (The flesh's own give and sway were counted on the whole skin.)
  fighterView.shells = [];
  fighterView.slosh = null;
  if (fighter.body.gear.machine) return;
  // Both parts' clothes and skin soak with it round the cut (markview.js): a mark all round each end.
  for (const [bone, frames] of [[BONE.pelvis, split.lowerFrames ?? fighterView.frames], [BONE.chest, fighterView.frames]]) {
    if (frames?.[bone]) markAdd(fighter, bone, frames[bone], event.point, null, null, { kind: MARK_KIND.wound, width: 0, reach: fighter.body.segments.trunk.skinRadius * 0.75, strength: 0 }, fighter.trunkCut.time);
  }
  // What the blade threw as it went through: a sheet of drops along its way, from the width of the cut.
  const across = new THREE.Vector3(...event.normal).cross(new THREE.Vector3(...event.travel));
  if (across.lengthSq() < 1e-6) across.set(1, 0, 0);
  across.normalize();
  const speed = BLOOD_VIEW.cutSpeed;
  bloodSpray(bloodOf(view), event.point, event.travel.map((value) => value * speed), [0, 0.4, 0], across.toArray(), fighter.body.segments.trunk.skinRadius, 170, 220);
  // And a burst with it, then the jets of the aorta out of the upper part's cut end, the heart still beating in it: as a head
  // off does, a little less high (the pressure spread over the whole cut, not two carotids).
  cutBurst(view, event, GORE.burst.trunk, fighter.body.segments.trunk.skinRadius);
  startJet(bloodOf(view), { kind: 'jet', fighter, half: 1, start: view.clock ?? 0, seconds: GORE.jetSeconds, strength: 0.7 });
}

// The bone a stump is the end of, by the joint the part came off at (the shoulder's and the hip's are the trunk's).
const STUMP_BONE = { elbow: 'UpperArm', wrist: 'Forearm', knee: 'Thigh', ankle: 'Shin' };

/** A severed part's stump (an event's `joint` and `side`): the particle it ends at (`base`), the one before (`from`), how far out along (`along`). */
function stumpEnds(event) {
  if (event.joint === 'neck') return { base: P.head, from: P.neck, along: 0.55 };
  const proximal = { shoulder: 'Shoulder', elbow: 'Shoulder', wrist: 'Elbow', hip: 'Hip', knee: 'Hip', ankle: 'Knee' }[event.joint];
  return { base: P[`${event.side}${SEVER_PARTS[event.joint].base}`], from: P[`${event.side}${proximal}`], along: 1 };
}

/** The triangles of a skinned mesh owned by these bones, posed as last drawn, in a piece's frame. */
function liftTriangles(mesh, boneIndices, origin) {
  const geometry = mesh.geometry;
  const skinIndex = geometry.attributes.skinIndex;
  const colors = geometry.attributes.color;
  const index = geometry.index.array;
  const owned = (vertex) => boneIndices.has(skinIndex.getX(vertex));
  const positions = [];
  const colorList = [];
  const posed = new THREE.Vector3();
  const keep = [];
  for (let triangle = 0; triangle < index.length; triangle += 3) {
    if (owned(index[triangle]) && owned(index[triangle + 1]) && owned(index[triangle + 2])) keep.push(triangle);
  }
  if (!keep.length) return null;
  const kept = new Set();
  for (const triangle of keep) for (let corner = 0; corner < 3; corner += 1) kept.add(index[triangle + corner]);
  // Take them off the body: the body's index buffer loses these triangles.
  const remaining = [];
  for (let triangle = 0; triangle < index.length; triangle += 3) {
    if (!(owned(index[triangle]) && owned(index[triangle + 1]) && owned(index[triangle + 2]))) remaining.push(index[triangle], index[triangle + 1], index[triangle + 2]);
  }
  for (const triangle of keep) {
    for (let corner = 0; corner < 3; corner += 1) {
      const vertex = index[triangle + corner];
      skinnedAt(mesh, vertex, posed);
      posed.applyMatrix4(mesh.matrixWorld).sub(origin);
      positions.push(posed.x, posed.y, posed.z);
      // (A crowd body's colours are packed in bytes: read as the card reads them.)
      if (colors) colorList.push(unpackedComponent(colors, vertex, 0), unpackedComponent(colors, vertex, 1), unpackedComponent(colors, vertex, 2));
    }
  }
  geometry.setIndex(remaining);
  const lifted = new THREE.BufferGeometry();
  lifted.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  if (colors) lifted.setAttribute('color', new THREE.Float32BufferAttribute(colorList, 3));
  lifted.computeVertexNormals();
  const result = new THREE.Mesh(lifted, unskinnedCopy(mesh.material));
  result.castShadow = true;
  return result;
}

const skinnedBase = new THREE.Vector3();
const skinnedPart = new THREE.Vector3();
const skinnedBone = new THREE.Matrix4();

/**
 * A skinned vertex where it is drawn now, in the mesh's space: three r128's SkinnedMesh.boneTransform, with its weights and
 * bones read as the card reads them (a crowd body's are packed in bytes: render.js packCrowdBody, meshpack.js).
 */
function skinnedAt(mesh, vertex, target) {
  const { geometry, skeleton } = mesh;
  const { skinIndex, skinWeight } = geometry.attributes;
  skinnedBase.fromBufferAttribute(geometry.attributes.position, vertex).applyMatrix4(mesh.bindMatrix);
  target.set(0, 0, 0);
  for (let k = 0; k < 4; k += 1) {
    const weight = unpackedComponent(skinWeight, vertex, k);
    if (weight === 0) continue;
    const bone = unpackedComponent(skinIndex, vertex, k);
    skinnedBone.multiplyMatrices(skeleton.bones[bone].matrixWorld, skeleton.boneInverses[bone]);
    target.addScaledVector(skinnedPart.copy(skinnedBase).applyMatrix4(skinnedBone), weight);
  }
  return target.applyMatrix4(mesh.bindMatrixInverse);
}

const stumpWay = new THREE.Vector3();
const stumpUp = new THREE.Vector3(0, 1, 0);

/** After the body is posed: stumps sit at the joint they were cut at. */
export function updateStumps(fighterView) {
  const fighter = fighterView.fighter;
  for (const stump of fighterView.stumps ?? []) {
    const at = stumpPoint(fighter, stump);
    stump.mesh.position.set(at[0], at[1], at[2]);
    // (A cut face looks out along the limb it ended.)
    if (stump.mesh.userData.faces) {
      const from = point(fighter.x, stump.from);
      stumpWay.set(at[0] - from[0], at[1] - from[1], at[2] - from[2]);
      if (stumpWay.lengthSq() > 1e-8) stump.mesh.quaternion.setFromUnitVectors(stumpUp, stumpWay.normalize());
    }
    stump.mesh.visible = fighterView.layers.skin.visible;
  }
}

/** Where a stump's raw end shows: at the joint, a little out past it. */
function stumpPoint(fighter, { base, from, along }) {
  const a = point(fighter.x, from);
  const b = point(fighter.x, base);
  const reach = along >= 1 ? 1.08 : along;
  return [a[0] + (b[0] - a[0]) * reach, a[1] + (b[1] - a[1]) * reach, a[2] + (b[2] - a[2]) * reach];
}

// ---- Loose on the floor ----------------------------------------------------------

/** Dropped weapons and severed parts, where the simulation's debris lies. */
// Scratch for drawing resting debris into its batch.
const restMatrix = new THREE.Matrix4();
const restGrip = new THREE.Matrix4();
const restAt = new THREE.Vector3();
const restTurn = new THREE.Quaternion();
const restScale = new THREE.Vector3(1, 1, 1);

export function updateDebris(view, world) {
  view.pieces ??= new Map();
  // (Loose kit batched only in a view that draws frames: the story's fallen are drawn once each, into a scene of their own
  // with no camera, and merged: main.js.)
  const batching = looseKitBatched() && Boolean(view.camera);
  for (const debris of world.debris ?? []) {
    let mesh = view.pieces.get(debris.id);
    // Picked up: it is in someone's hand now, drawn there.
    if (debris.taken) {
      if (mesh) {
        view.scene.remove(mesh);
        disposeObject(mesh);
        view.pieces.delete(debris.id);
      }
      continue;
    }
    // A dropped shield: its own mesh, turned as it lies (its frame: across, up, facing out); on the tiers that batch loose
    // kit (CROWD_VIEW.looseKit), a copy in its kind's batch, casting in flight near the camera and not once it lies flat.
    if (debris.kind === 'shield') {
      if (batching) {
        dropLoosePiece(view, debris.id, mesh);
        // (The batch of that shield carried on the arm, unpainted, as the one dropped is drawn: drawShield's key.)
        const batch = crowdBatch(view, `shield:${debris.shield}`, () => buildShieldMesh(SHIELDS[debris.shield], view.steelEnv));
        restMatrix.compose(restAt.set(debris.x[0], debris.x[1], debris.x[2]), restTurn.set(debris.q[0], debris.q[1], debris.q[2], debris.q[3]), restScale);
        batch.add(restMatrix, !debris.resting && looseKitCasts(view.camera, debris.x[0], debris.x[1], debris.x[2]));
        continue;
      }
      if (!mesh) {
        mesh = buildShieldMesh(SHIELDS[debris.shield], view.steelEnv);
        view.scene.add(mesh);
        view.pieces.set(debris.id, mesh);
      }
      mesh.position.set(debris.x[0], debris.x[1], debris.x[2]);
      mesh.quaternion.set(debris.q[0], debris.q[1], debris.q[2], debris.q[3]);
      continue;
    }
    // A broken weapon's pieces and a split shield's halves (physics.js breakWeapon, breakShield): a stick of wood, a shard
    // of steel, half a board.
    if (debris.kind === 'splinter') {
      if (!mesh) {
        const length = debris.half * 2;
        const geometry = debris.board ? new THREE.BoxGeometry(debris.width, length, 0.015) : new THREE.CylinderGeometry(debris.radius, debris.radius * 0.7, length, 6);
        mesh = new THREE.Mesh(geometry, debris.wood ? surface(0x7a5530, { roughness: 0.75 }) : steelMaterial(view.steelEnv, { vertexColors: false, color: 0xd9dde4 }));
        view.scene.add(mesh);
        view.pieces.set(debris.id, mesh);
      }
      mesh.position.set(debris.x[0], debris.x[1], debris.x[2]);
      mesh.quaternion.set(debris.q[0], debris.q[1], debris.q[2], debris.q[3]);
      continue;
    }
    // A piece of armour cut loose (physics/armourwear.js): the piece itself, as it hung when it fell (armourwearview.js
    // ARMOUR_LOOSE), else a board of laced rows its size.
    if (debris.kind === 'armour') {
      if (!mesh) {
        mesh = ARMOUR_LOOSE.get(debris.id) ?? null;
        if (mesh) {
          ARMOUR_LOOSE.delete(debris.id);
          // (Its meshes kept where they were: under the debris's pose as it is now, undone.)
          const inner = mesh.children[0];
          inner.matrix.compose(restAt.set(debris.x[0], debris.x[1], debris.x[2]), restTurn.set(debris.q[0], debris.q[1], debris.q[2], debris.q[3]), restScale).invert();
          inner.matrix.decompose(inner.position, inner.quaternion, inner.scale);
        } else {
          mesh = new THREE.Mesh(new THREE.BoxGeometry(debris.width, debris.half * 2, 0.012), surface(['kebiki', 'lamellar'].includes(debris.construction) ? 0x5a2420 : 0x55555a, { roughness: 0.6 }));
        }
        view.scene.add(mesh);
        view.pieces.set(debris.id, mesh);
      }
      mesh.position.set(debris.x[0], debris.x[1], debris.x[2]);
      mesh.quaternion.set(debris.q[0], debris.q[1], debris.q[2], debris.q[3]);
      continue;
    }
    if (debris.kind !== 'weapon') continue;
    const spec = WEAPONS[debris.weapon];
    // At rest on the floor, it is drawn with every other of its kind in one
    // instanced batch: a battle's dropped weapons cost a few draw calls, not
    // one per piece per weapon.
    // On the tiers that batch loose kit (CROWD_VIEW.looseKit) a bow at rest too, and every weapon still in flight: a bow's
    // stave, string and grip lying still were ten draw calls a bow for as long as the battle lasted, and one tumbling through
    // the air, ink and shadows and all, fifty; a matchlock in the air ten and ten more in each shadow map.
    if (batching || (debris.resting && !spec.bow)) {
      dropLoosePiece(view, debris.id, mesh);
      // (Into the batch of that weapon in the hand, drawHeld's key: one model, its origin the grip, so the copies lying and
      // flying loose and those still held are drawn in the same calls, where each kind was a batch held and a batch loose.)
      const batch = crowdBatch(view, debris.colour ? `${debris.weapon}:${debris.colour}` : debris.weapon, () => buildWeaponMesh(debris.weapon, view.steelEnv, debris.colour));
      restMatrix.compose(restAt.set(debris.x[0], debris.x[1], debris.x[2]), restTurn.set(debris.q[0], debris.q[1], debris.q[2], debris.q[3]), restScale);
      // (Lying flat, its shadow is under it: cast only where every copy casts, CROWD_VIEW.armsShadow; in flight, near the camera.)
      const casts = batching && !debris.resting && looseKitCasts(view.camera, debris.x[0], debris.x[1], debris.x[2]);
      batch.add(restMatrix.multiply(restGrip.makeTranslation(0, -(spec.length - spec.handle) / 2, 0)), casts);
      continue;
    }
    if (!mesh) {
      mesh = new THREE.Group();
      const weapon = buildWeaponMesh(debris.weapon, view.steelEnv, debris.colour);
      // The debris point is the weapon's middle; the mesh's origin is its grip.
      weapon.position.y = -(spec.length - spec.handle) / 2;
      mesh.add(weapon);
      view.scene.add(mesh);
      view.pieces.set(debris.id, mesh);
    }
    mesh.position.set(debris.x[0], debris.x[1], debris.x[2]);
    mesh.quaternion.set(debris.q[0], debris.q[1], debris.q[2], debris.q[3]);
  }
}

/** A loose piece's own model let go (it is drawn as a copy in its kind's batch from now on). */
function dropLoosePiece(view, id, mesh) {
  if (!mesh) return;
  view.scene.remove(mesh);
  disposeObject(mesh);
  view.pieces.delete(id);
}

/**
 * A new bout: clear what lay on the floor. `keepBlood`: the blood already on the ground and in the water stays (the walk
 * over a battle's field after it); what is still in the air, and the stumps' pumping, end.
 */
export function clearGore(view, { keepBlood = false } = {}) {
  battleFxClear(view);
  if (view.machineFx) machineFxClear(view.machineFx);
  view.shots = [];
  if (view.tracers) view.tracers.mesh.count = 0;
  for (const mesh of view.pieces?.values() ?? []) {
    view.scene.remove(mesh);
    disposeObject(mesh);
  }
  view.pieces = new Map();
  if (view.blood) {
    view.blood.emitters = [];
    view.blood.spare.push(...view.blood.sparks);
    view.blood.sparks = [];
    bloodClear(view.blood, view, { keepGround: keepBlood });
  }
}

// ---- Blood and sparks ---------------------------------------------------------------

function bloodOf(view) {
  if (view.blood) return view.blood;
  // The drops, stains and pools are bloodview.js's; the sparks are drawn with the other glowing things (battlefx.js), only
  // their flight is kept here.
  view.blood = Object.assign(bloodCreate(view.scene), { sparks: [], spare: [], emitters: [] });
  return view.blood;
}

/** The blood's budgets by quality tier (bloodview.js BLOOD_VIEW.budgets), and what there is of it now. */
export function goreTier(view, tier) {
  bloodTier(bloodOf(view), tier);
}
export function goreInfo(view) {
  return bloodInfo(bloodOf(view));
}

/** Throw `count` drops from a point, roughly along `direction` (`ml` each). */
export function spawnBlood(view, at, direction, count, speed = 2.2, ml = 0.8) {
  const blood = bloodOf(view);
  const length = Math.hypot(direction[0], direction[1], direction[2]) || 1;
  for (let index = 0; index < count; index += 1) {
    let [x, y, z] = [direction[0] / length + (Math.random() - 0.5) * 0.9, direction[1] / length + (Math.random() - 0.3) * 0.9, direction[2] / length + (Math.random() - 0.5) * 0.9];
    const pace = (speed * (0.4 + Math.random() * 0.8)) / (Math.hypot(x, y, z) || 1);
    [x, y, z] = [x * pace, y * pace, z * pace];
    if (!bloodDrop(blood, at[0], at[1], at[2], x, y, z, ml * (0.5 + Math.random()))) return;
  }
}

// ---- Shots ------------------------------------------------------------------

// A shot's streak: how long it shows (s), its radius (m: a ricochet's is drawn three quarters of it), and the most drawn at once
// (a volley of a few hundred guns' streaks, each a fraction of a second: the oldest past this are not drawn).
const SHOT = { tracerSeconds: 0.08, tracerRadius: 0.004, tracersMost: 256 };

/** A shot: the flash at the muzzle, a streak to where it went, smoke, and what it hit. */
export function spawnShot(view, event) {
  const shots = view.shots ?? (view.shots = []);
  const from = toVector(event.from);
  const to = toVector(event.to);
  const length = from.distanceTo(to);
  const ahead = to.clone().sub(from).normalize();
  shots.push(tracerShot(from.clone().lerp(to, 0.5), ahead, length, 1));
  // One flash and one cloud per firing: a shotgun's nine pellets are nine events at one moment.
  const firing = `${event.attacker}:${event.time}`;
  if (view.lastFiring !== firing) {
    view.lastFiring = firing;
    const spec = WEAPONS[event.weapon] ?? {};
    const powder = BLACK_POWDER.has(event.weapon);
    // The priming pan (or touch-hole) at the lock, back along the barrel from the muzzle and a little up.
    const back = spec.muzzle ? spec.muzzle[0] * (spec.longGun ? 0.85 : 0.7) : 0.15;
    const pan = powder ? [from.x - ahead.x * back, from.y - ahead.y * back + 0.03, from.z - ahead.z * back] : null;
    battleFxShot(view, { from: event.from, dir: ahead.toArray(), powder, long: Boolean(spec.longGun), pan });
  }
  if (event.plate === 'knight') {
    // Off plate: a spray of sparks and the round whining away off the steel.
    spawnSparks(view, event.point, 22);
    const incoming = ahead;
    const normal = toVector(event.normal).normalize();
    const away = incoming.clone().sub(normal.clone().multiplyScalar(2 * incoming.dot(normal))).add(new THREE.Vector3(Math.random() - 0.5, Math.random() * 0.6, Math.random() - 0.5).multiplyScalar(0.6)).normalize();
    shots.push(tracerShot(to.clone().addScaledVector(away, 0.6), away, 1.2, 0.75));
  } else if (event.plate) spawnSparks(view, event.point, 8);
  else if (event.harm > 0.02) spawnBlood(view, event.point, event.normal, Math.min(24, 6 + Math.round(event.harm * 20)), 2.2);
  else if (event.target) spawnSparks(view, event.point, 8, { flash: false });
}

/**
 * A streak's place (its middle, along `ahead`, `length` m, `thickness` times the tracer's own): a matrix kept for its life,
 * drawn as one copy of the view's tracers (tracersOf).
 */
function tracerShot(middle, ahead, length, thickness) {
  const matrix = new THREE.Matrix4().compose(middle, new THREE.Quaternion().setFromUnitVectors(TRACER_UP, ahead), new THREE.Vector3(thickness, length, thickness));
  return { matrix, age: 0 };
}
const TRACER_UP = new THREE.Vector3(0, 1, 0);

/**
 * The view's streaks of shot, all of them one instanced mesh (a volley of thirty guns was thirty meshes, each with its own
 * cylinder and material made in the frame it fired and let go a few frames later: thirty draw calls at the clash). Each copy
 * fades by its own share (`aFade`, an attribute the material's shader multiplies its opacity by), as each streak's own
 * material faded before. Made the first time a shot is drawn; again if the scene it was in has gone.
 */
function tracersOf(view) {
  if (view.tracers?.mesh.parent === view.scene) return view.tracers;
  const most = SHOT.tracersMost;
  const geometry = new THREE.CylinderGeometry(SHOT.tracerRadius, SHOT.tracerRadius, 1, 4, 1, true);
  const fade = new THREE.InstancedBufferAttribute(new Float32Array(most), 1);
  fade.setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('aFade', fade);
  const material = new THREE.MeshBasicMaterial({ color: 0xffe9a8, transparent: true, opacity: 0.85, depthWrite: false });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = `attribute float aFade;\nvarying float vFade;\n${shader.vertexShader.replace('void main() {', 'void main() {\n\tvFade = aFade;')}`;
    shader.fragmentShader = `varying float vFade;\n${shader.fragmentShader.replace(/}\s*$/, '\tgl_FragColor.a *= vFade;\n}')}`;
  };
  material.customProgramCacheKey = () => 'shot-tracer-fade';
  const mesh = new THREE.InstancedMesh(geometry, material, most);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  mesh.count = 0;
  mesh.userData.shared = true;
  view.scene.add(mesh);
  view.tracers = { mesh, fade };
  return view.tracers;
}

/** Fade the streaks out; move the smoke on and fill the effect batches (every frame, from the first). */
export function updateShots(view, dt) {
  battleFxUpdate(view, dt, view.blood?.sparks);
  if (!view.shots?.length && !view.tracers?.mesh.count) return;
  const shots = (view.shots ??= []);
  let kept = 0;
  for (const shot of shots) {
    shot.age += dt;
    if (shot.age < SHOT.tracerSeconds) shots[kept++] = shot;
  }
  shots.length = kept;
  const { mesh, fade } = tracersOf(view);
  const count = Math.min(kept, SHOT.tracersMost);
  for (let index = 0; index < count; index += 1) {
    const shot = shots[kept - count + index];
    mesh.setMatrixAt(index, shot.matrix);
    fade.array[index] = Math.max(0, 1 - shot.age / SHOT.tracerSeconds);
  }
  mesh.count = count;
  mesh.instanceMatrix.needsUpdate = true;
  fade.needsUpdate = true;
}

// ---- Arrows -----------------------------------------------------------------

/** An arrow along +y from its nock (0) to its head: shaft, fletching, point. */
/**
 * A pilum from its butt (`from`, m along y) to its point (`to`): the ash shaft (three fifths), the squared wooden block where
 * the iron is riveted on, the long thin iron shank, the small pyramidal head.
 */
function pilumParts(group, from, to) {
  const length = to - from;
  const shaftTo = from + length * 0.6;
  const ash = surface(0xb08a5a, { roughness: 0.7 });
  const iron = surface(0x4a4c50, { roughness: 0.45 });
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.013, shaftTo - from, 6), ash);
  shaft.position.y = (from + shaftTo) / 2;
  const block = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.08, 0.03), ash);
  block.position.y = shaftTo;
  const shank = new THREE.Mesh(new THREE.CylinderGeometry(0.0035, 0.005, to - 0.03 - shaftTo, 5), iron);
  shank.position.y = (shaftTo + to - 0.03) / 2;
  const head = new THREE.Mesh(new THREE.ConeGeometry(0.008, 0.035, 4), iron);
  head.position.y = to - 0.0175;
  group.add(shaft, block, shank, head);
  return group;
}

/**
 * The spear-thrower's dart along `from`..`to` (m, +y the point): a thin shaft of wood, a bevelled foreshaft bound in sinew,
 * a leaf-shaped flint point, two split feathers at the butt.
 */
function dartParts(group, from, to) {
  const length = to - from;
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.0065, 0.0075, length - 0.1, 6), surface(0xa8865a, { roughness: 0.75 }));
  shaft.position.y = from + (length - 0.1) / 2;
  const binding = new THREE.Mesh(new THREE.CylinderGeometry(0.0085, 0.0085, 0.05, 6), surface(0x6a5a44, { roughness: 0.9 }));
  binding.position.y = to - 0.12;
  const point = bladeMesh(bladeGeometry(to - 0.1, 0.1, 0.028, 0.006, 0.06), surface(0x6e6a64, { roughness: 0.5 }));
  const feathers = surface(0x5a4a3a, { roughness: 0.95 });
  for (const turn of [0, Math.PI / 2]) {
    const vane = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.14, 0.002), feathers);
    vane.position.y = from + 0.1;
    vane.rotation.y = turn;
    group.add(vane);
  }
  group.add(shaft, binding, point);
  return group;
}

function arrowMesh(length = ARROW.length, bolt = false, thrown = false) {
  // A pilum thrown: the whole javelin in flight.
  if (thrown) return pilumParts(new THREE.Group(), 0, length);
  // A crossbow's bolt: short and thick, a square iron head, two stiff vanes of leather or wood.
  // (Its shapes and paints made once for each length and kind and shared by every arrow so: a volley of a hundred is not a
  // hundred sets of each, made in the frame it is loosed and let go in the frame it is gone. `shared`: toon.js disposeObject
  // leaves them.)
  const parts = arrowParts(length, bolt);
  const group = new THREE.Group();
  const shaft = new THREE.Mesh(parts.shaft, parts.wood);
  shaft.position.y = length / 2;
  const head = new THREE.Mesh(parts.head, parts.iron);
  head.position.y = length + 0.02;
  shaft.userData.shared = head.userData.shared = true;
  group.add(shaft, head);
  const vanes = bolt ? [0, Math.PI] : [0, (Math.PI * 2) / 3, (Math.PI * 4) / 3];
  for (const turn of vanes) {
    const vane = new THREE.Mesh(parts.vane, parts.fletch);
    vane.userData.shared = true;
    vane.position.set(Math.cos(turn) * 0.011, bolt ? 0.045 : 0.07, Math.sin(turn) * 0.011);
    vane.rotation.y = -turn;
    group.add(vane);
  }
  return group;
}

const ARROW_PARTS = new Map();

/** An arrow's (or a bolt's) shapes and paints, made the first time each length and kind is loosed. */
function arrowParts(length, bolt) {
  const key = `${bolt ? 'bolt' : 'arrow'}:${length}`;
  let parts = ARROW_PARTS.get(key);
  if (!parts) {
    parts = {
      shaft: new THREE.CylinderGeometry(bolt ? 0.006 : 0.004, bolt ? 0.006 : 0.004, length, 5),
      head: new THREE.ConeGeometry(bolt ? 0.011 : 0.009, bolt ? 0.04 : 0.05, bolt ? 4 : 6),
      vane: new THREE.PlaneGeometry(bolt ? 0.018 : 0.022, bolt ? 0.06 : 0.09),
      wood: surface(0xc8a878, { roughness: 0.7 }),
      iron: surface(0x3a3c40, { roughness: 0.4 }),
      fletch: new THREE.MeshBasicMaterial({ color: bolt ? 0x6a4a2a : 0xf0ece4, side: THREE.DoubleSide }),
    };
    ARROW_PARTS.set(key, parts);
  }
  return parts;
}

/** The bowstring through the drawing hand (in the bow's own frame), and the arrow on it. */
function drawString(bowMesh, fighter) {
  const { string, nocked, tips, rest } = bowMesh.userData.bow;
  const draw = fighter.weapon?.draw ?? 0;
  let nock = rest.clone();
  if (draw > 0.05) {
    const hand = point(fighter.x, P[`${fighter.weapon.off}Hand`]);
    const local = new THREE.Vector3(hand[0], hand[1], hand[2]).applyMatrix4(new THREE.Matrix4().copy(bowMesh.matrix).invert());
    nock = rest.clone().lerp(local, Math.min(1, draw * 1.1));
  }
  const positions = string.geometry.attributes.position;
  positions.setXYZ(0, tips[0].x, tips[0].y, tips[0].z);
  positions.setXYZ(1, nock.x, nock.y, nock.z);
  positions.setXYZ(2, tips[1].x, tips[1].y, tips[1].z);
  positions.needsUpdate = true;
  nocked.visible = draw > 0.05;
  if (nocked.visible) {
    // From the nock past the grip, towards the mark.
    nocked.position.copy(nock);
    nocked.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 0).sub(nock).add(new THREE.Vector3(0, 0, 0.05)).normalize());
  }
}

/**
 * Arrows in flight and spent arrows on the ground, drawn where the world has them (before the frame's batches are ended:
 * main.js). Every arrow of a kind and length is a copy in one batch (crowdview.js CrowdBatch: five draw calls for them all,
 * where each as its own model of five pieces was five calls an arrow, two hundred for the forty in the air and the ground at
 * a battle's first clash and more with every volley, each with five geometries and materials of its own). Only where it
 * is and how it lies are kept for each (`view.arrows`). A spent arrow does not move: once placed its copy is put in the batch
 * where it was, and placed again (its sight scale for the camera's distance) only every `restingEvery` frames, each on its own
 * beat (viewbudget.js VIEW_BUDGET restingArrowsEvery). Nothing is made per arrow per frame, and the view's height is read from
 * the renderer once a frame, not from the page's layout once an arrow.
 */
export function updateArrows(view, world, restingEvery = 1) {
  const drawn = view.arrows ?? (view.arrows = new Map());
  const live = (view.arrowsLive ??= new Set());
  live.clear();
  arrowFrame += 1;
  const sight = arrowSightView;
  sight.fovDeg = view.camera.fov;
  sight.heightPx = view.renderer?.getSize?.(arrowViewSize).y || 720;
  for (const arrow of world.arrows ?? []) {
    if (arrow.done) continue;
    live.add(arrow);
    let placed = drawn.get(arrow);
    if (!placed) {
      const kind = arrow.dart ? 'dart' : arrow.thrown ? 'thrown' : arrow.bolt ? 'bolt' : 'arrow';
      const length = arrow.length ?? (arrow.dart ? DART.length : ARROW.length);
      placed = { position: new THREE.Vector3(), quaternion: new THREE.Quaternion(), scale: new THREE.Vector3(1, 1, 1), along: new THREE.Vector3(), alongSet: false, matrix: new THREE.Matrix4(), rested: false, beat: arrowBeats++, key: `arrow:${kind}:${length}`, build: () => (arrow.dart ? dartParts(new THREE.Group(), 0, length) : arrowMesh(length, arrow.bolt, arrow.thrown)) };
      drawn.set(arrow, placed);
    }
    if (!(arrow.landed && placed.rested && (arrowFrame + placed.beat) % restingEvery !== 0)) {
      placed.rested = arrow.landed;
      // Landed before it was first drawn (frames skipped): it lies as it flew, or points down.
      if (!arrow.landed || !placed.alongSet) {
        const flying = arrowFlying.set(arrow.v[0], arrow.v[1], arrow.v[2]);
        placed.along.copy(flying.lengthSq() > 1e-9 ? flying.normalize() : ARROW_DOWN);
        placed.alongSet = true;
      }
      const along = placed.along;
      // From far off an arrow is drawn a little larger than it is, so that a volley can be followed (arrowsight.js): thicker (the shaft and the fletching across), a little
      // longer (its nock drawn back, the head where it is).
      const seen = arrowSightScale(view.camera.position.distanceTo(placed.position.set(arrow.x[0], arrow.x[1], arrow.x[2])), sight);
      placed.scale.set(seen.across, seen.along, seen.across);
      // The nock trails the point by the arrow's length; stuck in the ground, the head is in it.
      placed.position.addScaledVector(along, -(arrow.length ?? ARROW.length) * seen.along * (arrow.landed ? 0.75 : 1));
      placed.quaternion.setFromUnitVectors(ARROW_UP, along);
      placed.matrix.compose(placed.position, placed.quaternion, placed.scale);
    }
    // (The batch asked for each frame, not kept: a place drawn again makes its batches again.)
    crowdBatch(view, placed.key, placed.build).add(placed.matrix);
  }
  for (const arrow of drawn.keys()) if (!live.has(arrow)) drawn.delete(arrow);
}
let arrowFrame = 0;
let arrowBeats = 0;
const arrowFlying = new THREE.Vector3();
const arrowViewSize = new THREE.Vector2();
const arrowSightView = { fovDeg: 40, heightPx: 720 };
const ARROW_UP = new THREE.Vector3(0, 1, 0);
const ARROW_DOWN = new THREE.Vector3(0, -1, 0);

/**
 * Sparks off steel meeting steel or turned by plate: flecks of metal torn
 * off hot enough to burn white, thrown out fast, cooling through orange to
 * red as they fall; each drawn as a short streak along its flight. `flash`:
 * a brief burst of light at the point of contact.
 */
// `along`: thrown mostly that way (a stump's cut cables spray out of the
// cut, not all round); `electric`: torn off a short (machinefx.js), drawn
// blue-white before it cools (battlefx.js). Spent sparks are kept and
// reused (`spare`), so a stump's sputter allocates nothing once it starts.
// `speed` [m/s least, most], `life` [s least, most] and `width` [m least, most] of each spark; `cone`: how tightly they go
// `along` (its weight against a random direction: 0.6 a loose spray toward it, 3 a jet); `tint`: how far from white-yellow
// toward orange they burn (0 to 1); `gravity`: the share of g that pulls them down (heavier flecks fall in arcs).
export function spawnSparks(view, at, count = 26, { flash = true, along = null, electric = false, speed = [2, 7], life = [0.25, 0.85], width = [0.005, 0.009], cone = 0.6, tint = 0, gravity = 1 } = {}) {
  const blood = bloodOf(view);
  for (let index = 0; index < count && blood.sparks.length < GORE.maxSparks; index += 1) {
    const spark = blood.spare.pop() ?? { position: new THREE.Vector3(), velocity: new THREE.Vector3() };
    const velocity = spark.velocity.set(Math.random() - 0.5, Math.random() * 0.9 - 0.1, Math.random() - 0.5).normalize();
    if (along) velocity.multiplyScalar(1 / Math.max(0.05, cone)).add(sparkAlong.set(along[0], along[1], along[2]).normalize()).normalize();
    velocity.multiplyScalar(speed[0] + Math.random() ** 2 * (speed[1] - speed[0]));
    // Most die in the air in a few tenths of a second; some last to the floor.
    const lifeOf = life[0] + Math.random() ** 2 * (life[1] - life[0]);
    spark.position.set(at[0], at[1], at[2]);
    spark.life = lifeOf;
    spark.lifeAtStart = lifeOf;
    spark.width = width[0] + Math.random() * (width[1] - width[0]);
    spark.bounced = false;
    spark.electric = electric;
    spark.tint = tint;
    spark.gravity = gravity;
    blood.sparks.push(spark);
  }
  if (flash) battleFxSpark(view, at, 0.08 + Math.min(count, 30) * 0.004);
}
const sparkAlong = new THREE.Vector3();

// ---- A machine shorting out ---------------------------------------------------------

// Where a dying machine's arcs jump: across its joints, from the particle
// at the joint (the first) a little way along the part beyond it (`out`,
// the share of the way to the second), wandering `jump` m off it.
const MACHINE_ARCS = {
  joints: [['lShoulder', 'lElbow'], ['rShoulder', 'rElbow'], ['lElbow', 'lHand'], ['rElbow', 'rHand'], ['lHip', 'lKnee'], ['rHip', 'rKnee'], ['lKnee', 'lFoot'], ['rKnee', 'rFoot'], ['neck', 'head'], ['neck', 'lShoulder'], ['neck', 'rShoulder']],
  out: 0.3, jump: 0.06,
  // The first flash, at the chest: this share of the way from the pelvis to the neck.
  chest: 0.7,
  // A stump's arc: out of the cut along the part (m) and off it (m).
  stumpOut: 0.07, stumpJump: 0.05,
};
const machineScratch = { from: [0, 0, 0], to: [0, 0, 0], along: [0, 0, 0] };

/** A machine's electrics hear the fight (main.js, every event): a machine down or cut shorts out (machinefx.js). */
export function machineEvent(view, event, world) {
  view.machineFx ??= machineFxCreate();
  return machineFxHear(view.machineFx, event, world, view.clock ?? 0);
}

/**
 * Where an emitter is on a robot dog (what `fighter` rides): a cut leg's stump at its hip, sparking out and down; its
 * death's first flash in its chest, then arcs at its legs' joints (hip to knee, knee to foot) one after another.
 */
function robotDogPlace(emitter, horse) {
  const { from, to, along } = machineScratch;
  const chest = horse.capsules.find((capsule) => capsule.key === 'chest');
  const middle = chest ? [0, 1, 2].map((axis) => (chest.a[axis] + chest.b[axis]) / 2) : [horse.at[0], horse.withers * 0.8, horse.at[1]];
  if (emitter.kind === 'stump') {
    const root = horse.legs[emitter.leg]?.root ?? middle;
    for (let axis = 0; axis < 3; axis += 1) {
      from[axis] = root[axis];
      along[axis] = root[axis] - middle[axis] - (axis === 1 ? horse.withers : 0);
    }
    const length = Math.hypot(along[0], along[1], along[2]) || 1;
    for (let axis = 0; axis < 3; axis += 1) to[axis] = root[axis] + (along[axis] / length) * MACHINE_ARCS.stumpOut + (Math.random() - 0.5) * 2 * MACHINE_ARCS.stumpJump;
    return;
  }
  const legs = Object.values(horse.legs).filter((leg) => !leg.severed);
  if (emitter.first || !legs.length) {
    for (let axis = 0; axis < 3; axis += 1) {
      from[axis] = middle[axis];
      to[axis] = middle[axis];
      along[axis] = axis === 1 ? 1 : 0;
    }
    return;
  }
  const leg = legs[Math.floor(Math.random() * legs.length)];
  const [joint, beyond] = Math.random() < 0.5 ? [leg.root, leg.knee] : [leg.knee, leg.hoof];
  for (let axis = 0; axis < 3; axis += 1) {
    from[axis] = joint[axis];
    to[axis] = joint[axis] + (beyond[axis] - joint[axis]) * MACHINE_ARCS.out + (Math.random() - 0.5) * 2 * MACHINE_ARCS.jump;
    along[axis] = beyond[axis] - joint[axis];
  }
}

/** Where an emitter is on its machine now: `from` (the root), `to` (where an arc reaches), `along` (the way sparks go). */
function machinePlace(emitter, fighter) {
  const { from, to, along } = machineScratch;
  // (A robot dog: on its own body, a cut leg's stump or its death; what it carries is not drawn as a man.)
  if (fighter.mount?.spec?.robot && (emitter.leg || emitter.kind === 'death')) return robotDogPlace(emitter, fighter.mount);
  if (emitter.kind === 'stump') {
    const ends = stumpEnds(emitter);
    const at = stumpPoint(fighter, ends);
    const back = point(fighter.x, ends.from);
    for (let axis = 0; axis < 3; axis += 1) {
      from[axis] = at[axis];
      along[axis] = at[axis] - back[axis];
    }
    const length = Math.hypot(along[0], along[1], along[2]) || 1;
    for (let axis = 0; axis < 3; axis += 1) to[axis] = at[axis] + (along[axis] / length) * MACHINE_ARCS.stumpOut + (Math.random() - 0.5) * 2 * MACHINE_ARCS.stumpJump;
    return;
  }
  if (emitter.first) {
    // The first flash: in the chest.
    const pelvis = point(fighter.x, P.pelvis);
    const neck = point(fighter.x, P.neck);
    for (let axis = 0; axis < 3; axis += 1) {
      from[axis] = pelvis[axis] + (neck[axis] - pelvis[axis]) * MACHINE_ARCS.chest;
      to[axis] = from[axis];
      along[axis] = axis === 1 ? 1 : 0;
    }
    return;
  }
  const [a, b] = MACHINE_ARCS.joints[Math.floor(Math.random() * MACHINE_ARCS.joints.length)];
  const joint = point(fighter.x, P[a]);
  const beyond = point(fighter.x, P[b]);
  for (let axis = 0; axis < 3; axis += 1) {
    from[axis] = joint[axis];
    to[axis] = joint[axis] + (beyond[axis] - joint[axis]) * MACHINE_ARCS.out + (Math.random() - 0.5) * 2 * MACHINE_ARCS.jump;
    along[axis] = beyond[axis] - joint[axis];
  }
}

// What the emitters ask of the view (machinefx.js machineFxStep), the machine found in this frame's world.
const machineEmit = {
  view: null,
  world: null,
  fighter(emitter) {
    const fighter = this.world?.fighters[emitter.fighter];
    if (fighter) machinePlace(emitter, fighter);
    return fighter;
  },
  flash(emitter, size) {
    if (this.fighter(emitter)) battleFxElectricFlash(this.view, machineScratch.from, size, BATTLE_FX.lightPeak * 1.2);
  },
  sparks(emitter, count) {
    if (this.fighter(emitter)) spawnSparks(this.view, machineScratch.from, count, { flash: false, along: emitter.kind === 'stump' ? machineScratch.along : null, electric: true });
  },
  arc(emitter, strength) {
    if (this.fighter(emitter)) battleFxArc(this.view, machineScratch.from, machineScratch.to, strength);
  },
};

/** A cut or a stab: blood from the wound, out against the blade. */
export function woundBlood(view, event) {
  const amount = (event.cut ?? 0) + (event.pierce ?? 0);
  if (amount < 1) return;
  const blood = bloodOf(view);
  // Where his blood leaves him from now on, if this opened a wound that bleeds (and no part of him is off: that bleeds more).
  const stump = event.defender < blood.inward.length && blood.inward[event.defender] >= 0;
  if (event.bleeds && event.defender !== undefined && !event.severed && !stump) bloodSite(blood, event.defender, WOUND_SITE[event.target?.slice(1)] ? P[`${event.target[0]}${WOUND_SITE[event.target.slice(1)]}`] : event.target === 'head' ? P.head : -1);
  // An edge's cut throws blood off along the blade's way, from the length of the wound (bloodview.js bloodSpray); a point's
  // or a missile's only out of the hole.
  if (event.travel && event.edge && (event.cut ?? 0) > 1) {
    const deep = event.bleeds ? 1 : 0.3;
    bloodSpray(blood, event.point, event.travel, event.normal, event.edge, gashHalf(event.cut), Math.round(Math.min(90, 5 + event.cut / 2.2) * deep), Math.min(60, 0.25 * event.cut) * deep);
    return;
  }
  spawnBlood(view, event.point, event.normal, Math.min(30, 4 + Math.round(amount / 4)), 1.4 + Math.min(2.5, amount / 40));
}

// The far end of the part a wound is in: where its blood runs to and leaves him.
const WOUND_SITE = { UpperArm: 'Elbow', Forearm: 'Hand', Thigh: 'Knee', Shank: 'Foot' };


const placer = new THREE.Object3D();

/** Drops fly and fall and stain the floor; stumps pump; sparks die out. */
export function updateBlood(view, world, dt) {
  view.clock = (view.clock ?? 0) + dt;
  // A machine shorting out (machinefx.js): its sparks join the rest below (the first of them may make the store).
  if (view.machineFx && machineFxBusy(view.machineFx)) {
    machineEmit.view = view;
    machineEmit.world = world;
    machineFxStep(view.machineFx, view.clock, machineEmit);
  }
  // (Made with the scene's first frame: a bleeding body's blood is laid down from here, bloodview.js.)
  const blood = bloodOf(view);
  const now = view.clock;
  const jets = blood.emitters.reduce((sum, emitter) => sum + (emitter.kind === 'jet' ? 1 : 0), 0);
  blood.emitters = blood.emitters.filter((emitter) => {
    const age = now - emitter.start;
    if (age > emitter.seconds) return false;
    if (emitter.kind === 'jet') {
      if (dt > 0) jetFrame(view, blood, emitter, age, dt, jets);
      return true;
    }
    // In beats: strong at first, weaker each.
    const beat = Math.max(0, Math.sin(age * GORE.stumpBeatsPerSecond * Math.PI * 2)) * (1 - age / emitter.seconds);
    const count = Math.round(beat * 60 * dt * 1.5 * (emitter.strength ?? 1));
    if (count < 1) return true;
    const debris = emitter.debris;
    const cut = quatRotate(debris.q, debris.cut);
    spawnBlood(view, [debris.x[0] + cut[0], debris.x[1] + cut[1], debris.x[2] + cut[2]], cut, count, 1.2);
    return true;
  });
  const floor = 0.003;
  bloodUpdate(blood, view, world, dt);
  blood.sparks = blood.sparks.filter((spark) => {
    spark.life -= dt;
    // Light flecks: the air slows them a little as gravity takes them.
    spark.velocity.multiplyScalar(Math.exp(-0.8 * dt));
    spark.velocity.y -= 9.81 * (spark.gravity ?? 1) * dt;
    spark.position.addScaledVector(spark.velocity, dt);
    if (spark.position.y < floor && spark.velocity.y < 0) {
      // On the floor: one skip, low and slower; the second time it lies there and goes out.
      if (spark.bounced) return false;
      spark.bounced = true;
      spark.position.y = floor;
      spark.velocity.set(spark.velocity.x * 0.55, -spark.velocity.y * 0.3, spark.velocity.z * 0.55);
    }
    if (spark.life > 0) return true;
    blood.spare.push(spark);
    return false;
  });
  // Pieces follow their debris.
  for (const [id, piece] of view.pieces ?? []) {
    const debris = world.debris?.[id];
    if (!debris || debris.kind !== 'piece') continue;
    piece.position.set(debris.x[0], debris.x[1], debris.x[2]);
    piece.quaternion.set(debris.q[0], debris.q[1], debris.q[2], debris.q[3]);
  }
}

// ---- Whips ------------------------------------------------------------------------

const WHIP_LEATHER = 0x3a2416;
const WHIP_RADIUS = { root: 0.009, tip: 0.0025 };
const whipScratch = { matrix: new THREE.Matrix4(), position: new THREE.Vector3(), direction: new THREE.Vector3(), quaternion: new THREE.Quaternion(), scale: new THREE.Vector3(), up: new THREE.Vector3(0, 1, 0) };

/**
 * Every whip's thong, drawn where its rope is (physics/whip.js): a tapering
 * chain of plaited leather from the handle's end to the fall.
 */
export function updateWhips(view, world) {
  const drawn = view.whips ?? (view.whips = new Map());
  const live = new Set();
  for (const fighter of world.fighters) {
    const rope = fighter.weapon?.held ? fighter.weapon.rope : null;
    if (!rope) continue;
    live.add(fighter.id);
    let mesh = drawn.get(fighter.id);
    if (!mesh || mesh.count !== rope.count - 1) {
      if (mesh) view.scene.remove(mesh);
      mesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 6, 1, true), surface(WHIP_LEATHER, { roughness: 0.8 }), rope.count - 1);
      mesh.frustumCulled = false;
      view.scene.add(mesh);
      drawn.set(fighter.id, mesh);
    }
    const { x } = rope;
    for (let link = 0; link < rope.count - 1; link += 1) {
      const a = link * 3;
      const b = a + 3;
      const s = whipScratch;
      s.position.set((x[a] + x[b]) / 2, (x[a + 1] + x[b + 1]) / 2, (x[a + 2] + x[b + 2]) / 2);
      s.direction.set(x[b] - x[a], x[b + 1] - x[a + 1], x[b + 2] - x[a + 2]);
      const length = s.direction.length();
      if (length > 1e-6) s.quaternion.setFromUnitVectors(s.up, s.direction.divideScalar(length));
      const radius = WHIP_RADIUS.root + (WHIP_RADIUS.tip - WHIP_RADIUS.root) * (link / (rope.count - 2));
      // A little longer than the link, so the joints do not open.
      s.scale.set(radius, length * 1.08, radius);
      mesh.setMatrixAt(link, s.matrix.compose(s.position, s.quaternion, s.scale));
    }
    mesh.instanceMatrix.needsUpdate = true;
  }
  for (const [id, mesh] of drawn) {
    if (live.has(id)) continue;
    view.scene.remove(mesh);
    mesh.geometry.dispose();
    drawn.delete(id);
  }
}
