// The detail maps' textures and materials (detailmaps.js says what they are and who carries them): each baked tile's WebP images
// (detailmaps-data.js, from tools/blender) decoded once into repeating textures shared by everything that wears the tile, and the
// materials that wear them: an armour's metal (render.js skinParts, oyoroi.js), the castle's stone, timber and paving
// (levelmode/kittex.js), the places' grounds (ground/painted.js, as its layers), and every outfit's cloth and organics (the
// cloth atlas, clothmaps-data.js: a fighter's garments, render.js skinParts; his hat and shoes, wardrobe.js). A texture is made at once with a tiny
// picture of the tile's mean (so nothing is ever drawn with an empty map, and no program is compiled twice) and takes the real
// picture when it is decoded, a few milliseconds later. Only the tiles something wears are decoded and sent to the GPU.

/* global THREE */
import { DETAIL_MAP_DATA } from './detailmaps-data.js';
import { CLOTH_BAND, DETAIL_ARMOUR, DETAIL_MAPS, clothFamilyOf, clothFoldCells, tileSize } from './detailmaps.js';
import { CLOTH_MAP_DATA } from './clothmaps-data.js';
import { DRAWN_TILES } from './drawntiles.js';
import { BONE } from './rig.js';

const detailTextureCache = new Map();
/** What the GPU holds of the tiles in use (bytes, RGBA8 with mipmaps), by tile. */
export const DETAIL_MAP_MEMORY = {};

/** A 4 x 4 picture of one colour (0..255 RGBA), the stand-in until the tile is decoded. */
function standIn(rgba) {
  const canvas = document.createElement('canvas');
  canvas.width = 4;
  canvas.height = 4;
  const g = canvas.getContext('2d');
  g.fillStyle = `rgba(${rgba[0]},${rgba[1]},${rgba[2]},${rgba[3] / 255})`;
  g.fillRect(0, 0, 4, 4);
  return canvas;
}

/**
 * A baked tile's textures ({ map, normalMap, ormMap (armour only), mean, size, metres, kind }), made once and shared; null when the
 * maps are off or there is no such tile (or no browser: the tests).
 */
export function bakedTileTextures(name) {
  if (DETAIL_MAPS.on && !DETAIL_MAP_DATA[name] && DRAWN_TILES[name]) return drawnTileTextures(name);
  if (!DETAIL_MAPS.on || !DETAIL_MAP_DATA[name] || typeof THREE === 'undefined' || typeof Image === 'undefined' || typeof document === 'undefined') return null;
  let entry = detailTextureCache.get(name);
  if (entry) return entry;
  const data = DETAIL_MAP_DATA[name];
  const mean = data.mean.map((value) => Math.round(value * 255));
  const ground = data.kind === 'ground';
  entry = { kind: data.kind, mean: data.mean, size: data.size, metres: data.metres ?? null };
  const make = (key, rgba, scale = 1) => {
    const texture = new THREE.Texture(standIn(rgba));
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.anisotropy = 8;
    texture.needsUpdate = true;
    const image = new Image();
    image.onload = () => {
      texture.image = detailSized(image);
      texture.needsUpdate = true;
    };
    image.src = `data:image/webp;base64,${data[key]}`;
    DETAIL_MAP_MEMORY[name] = (DETAIL_MAP_MEMORY[name] ?? 0) + Math.round(data.size[0] * data.size[1] * scale * scale * 4 * 4 / 3);
    return texture;
  };
  entry.map = make('albedo', [...mean, ground ? 230 : 0]);
  entry.normalMap = make('normal', [128, 128, 255, ground ? 128 : 0]);
  if (data.orm) entry.ormMap = make('orm', [255, 120, 255, 255], 0.5);
  detailTextureCache.set(name, entry);
  return entry;
}

/**
 * A tile drawn in code (drawntiles.js): its textures as a baked tile's ({ map, normalMap, ormMap, size }), drawn the first time
 * something wears it and shared after; null with no browser (the tests).
 */
function drawnTileTextures(name) {
  if (typeof THREE === 'undefined' || typeof document === 'undefined') return null;
  let entry = detailTextureCache.get(name);
  if (entry) return entry;
  const drawn = DRAWN_TILES[name]();
  const make = (bytes) => {
    const texture = new THREE.DataTexture(new Uint8Array(bytes.buffer), drawn.width, drawn.height, THREE.RGBAFormat);
    Object.assign(texture, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, magFilter: THREE.LinearFilter, minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true, anisotropy: 8, needsUpdate: true });
    return texture;
  };
  entry = { kind: 'drawn', size: [drawn.width, drawn.height], metres: null, map: make(drawn.albedo), normalMap: make(drawn.normal), ormMap: make(drawn.orm) };
  DETAIL_MAP_MEMORY[name] = Math.round(drawn.width * drawn.height * 4 * 3 * 4 / 3);
  detailTextureCache.set(name, entry);
  return entry;
}

/** Start decoding the armour's tiles now (the page's start), so they are ready before the first man who wears them. */
export function preloadDetailMaps(names = ['mail', 'lamellae', 'kozane', 'plate']) {
  for (const name of names) bakedTileTextures(name);
}

/**
 * An armour's metal wearing a tile's maps: `material` (a MeshStandardMaterial: the fighter's own steel, render.js; a laced panel,
 * oyoroi.js) takes the base colour (times its colour and vertex colours), the normal map, and roughness, metalness and occlusion
 * from the ORM map (roughness absolute, metalness times `metalness`: lacquer over iron is less of a mirror; `matte`, leather or
 * horn, none). `cords` ([suspension, binding] THREE.Colors): a laced tile's two masks (its albedo's and its normal map's alpha)
 * are drawn in those colours, not the plates'. `repeat` ([u, v]): the tile read that many times over the geometry's own 0..1
 * coordinates (a piece built with plain UVs), in the shader, so the shared textures keep one transform.
 */
// A laced tile's plates each a little lighter or darker than the next, and their lacing likewise (ARMOUR_PLATE_TONES: the
// share either way): each kozane or lamella was lacquered, laced and worn on its own, and one tile's plates, alike to the
// pixel, repeated round a dō in a motif that read as a printed pattern.
export const ARMOUR_PLATE_TONES = { plate: 0.12, lace: 0.16 };

// A machine's panels as they look after service (the tile itself is clean, tools/blender/hardtiles.py), drawn over the tile in
// its own units (a panel tile is 0.16 m): grime settles where the surface turns (the normal map's seams, screw heads and vents:
// `edge`) and in a broad noise over the panels, a warm brown of road dust and old oil (darker by up to 0.6, tinted 0.85, 0.74,
// 0.58); dark oil runs down from above in streaks ten times longer than wide (darker by up to 0.75); the grime dulls the paint
// (less metal, rougher), the oil's wet runs are glossier. Only the panels tile (detailmaps.js MACHINE_TILES) wears it.
const PANEL_WEAR = {
  head: `uniform sampler2D uPanelN;
float pH(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float pN(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(pH(i),pH(i+vec2(1,0)),f.x),mix(pH(i+vec2(0,1)),pH(i+vec2(1)),f.x),f.y);}
float pF(vec2 p){return .5*pN(p)+.25*pN(p*2.03+7.1)+.125*pN(p*4.01+3.3)+.0625*pN(p*8.07+1.7);}`,
  body: `float pE=smoothstep(.12,.45,length(texture2D(uPanelN,vUv).xy*2.-1.));
float pG=smoothstep(.25,.7,pF(vUv*1.5)*.75+.5*pE),pU=smoothstep(.55,.7,pF(vec2(vUv.x*10.,vUv.y*.8)))*smoothstep(.3,.6,pF(vUv*2.+9.));
diffuseColor.rgb*=(1.-.6*pG)*(1.-.75*pU)*mix(vec3(1),vec3(.85,.74,.58),pG);float pwRough=mix(1.15,.55,pU),pwMetal=-.3*pG;`,
};

export function armourDetailMaterial(material, name, { cords = null, matte = false, metalness = 1, repeat = null, plates = null } = {}) {
  const entry = bakedTileTextures(name);
  if (!entry) return material;
  Object.assign(material, {
    map: entry.map, normalMap: entry.normalMap, roughnessMap: entry.ormMap, metalnessMap: matte ? null : entry.ormMap,
    aoMap: repeat ? null : entry.ormMap, roughness: matte ? 1 : DETAIL_MAPS.polish, metalness: matte ? 0 : metalness,
  });
  if (!cords && !repeat) return material;
  const uniforms = {
    uDetailCordA: { value: (cords?.[0] ?? new THREE.Color(1, 1, 1)).clone() },
    uDetailCordB: { value: (cords?.[1] ?? cords?.[0] ?? new THREE.Color(1, 1, 1)).clone() },
    uDetailRepeat: { value: new THREE.Vector2(...(repeat ?? [1, 1])) },
  };
  const tones = plates && cords ? `
  vec2 detailPlate = floor(vUv * vec2(${plates[0].toFixed(1)}, ${plates[1].toFixed(1)}));
  float detailTone = fract(sin(dot(detailPlate, vec2(12.9898, 78.233))) * 43758.5453) * 2.0 - 1.0;
  float detailLaceTone = fract(sin(dot(detailPlate, vec2(39.3468, 11.135))) * 24634.6345) * 2.0 - 1.0;` : '';
  const worn = name === 'panels';
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    if (worn) {
      shader.uniforms.uPanelN = { value: entry.normalMap };
      shader.fragmentShader = `${PANEL_WEAR.head}\n${shader.fragmentShader}`
        .replace('#include <color_fragment>', `#include <color_fragment>\n#ifdef USE_UV\n${PANEL_WEAR.body}\n#else\nfloat pwRough=1.,pwMetal=0.;\n#endif`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n  roughnessFactor = clamp(roughnessFactor * pwRough, 0.04, 1.0);')
        .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n  metalnessFactor = clamp(metalnessFactor + pwMetal, 0.0, 1.0);');
    }
    if (repeat) shader.vertexShader = `uniform vec2 uDetailRepeat;\n${shader.vertexShader}`.replace('#include <uv_vertex>', '#include <uv_vertex>\n#ifdef USE_UV\n  vUv *= uDetailRepeat;\n#endif');
    if (cords) {
      shader.fragmentShader = `uniform vec3 uDetailCordA;\nuniform vec3 uDetailCordB;\n${shader.fragmentShader}`.replace(
        '#include <color_fragment>',
        `#include <color_fragment>
#if defined( USE_MAP ) && defined( USE_NORMALMAP )
  float detailCordB = texture2D(normalMap, vUv).a;${tones}
  ${plates ? `diffuseColor.rgb *= 1.0 + detailTone * ${ARMOUR_PLATE_TONES.plate.toFixed(3)};` : ''}
  vec3 detailLaceA = uDetailCordA${plates ? ` * (1.0 + detailLaceTone * ${ARMOUR_PLATE_TONES.lace.toFixed(3)})` : ''};
  vec3 detailLaceB = uDetailCordB${plates ? ` * (1.0 + detailLaceTone * ${ARMOUR_PLATE_TONES.lace.toFixed(3)})` : ''};
  diffuseColor.rgb = mix(diffuseColor.rgb, detailLaceA * texelColor.rgb, texelColor.a);
  diffuseColor.rgb = mix(diffuseColor.rgb, detailLaceB * texelColor.rgb, detailCordB);
  diffuseColor.a = opacity;
#endif`,
      );
    }
  };
  material.customProgramCacheKey = () => `detail-${cords ? 'cords' : ''}-${repeat ? 'repeat' : ''}-${plates ? plates.join('x') : ''}${worn ? '-worn' : ''}`;
  return material;
}

/**
 * A geometry's metres per unit of its own texture coordinates, round (u) and up (v): each triangle's stretch, weighted by its
 * area (so a sphere's, a lathe's, a shape's or a box's coordinates all come out in metres alike). At most `most` triangles read.
 */
export function uvMetres(geometry, most = 4000) {
  const position = geometry.attributes.position;
  const uv = geometry.attributes.uv;
  const index = geometry.index;
  const count = index ? index.count / 3 : position.count / 3;
  const step = Math.max(1, Math.floor(count / most));
  const corner = (triangle, k) => (index ? index.getX(triangle * 3 + k) : triangle * 3 + k);
  let u = 0;
  let v = 0;
  let total = 0;
  for (let triangle = 0; triangle < count; triangle += step) {
    const [a, b, c] = [0, 1, 2].map((k) => corner(triangle, k));
    const at = (vertex) => [position.getX(vertex), position.getY(vertex), position.getZ(vertex)];
    const [pa, pb, pc] = [at(a), at(b), at(c)];
    const e1 = [0, 1, 2].map((axis) => pb[axis] - pa[axis]);
    const e2 = [0, 1, 2].map((axis) => pc[axis] - pa[axis]);
    const d1 = [uv.getX(b) - uv.getX(a), uv.getY(b) - uv.getY(a)];
    const d2 = [uv.getX(c) - uv.getX(a), uv.getY(c) - uv.getY(a)];
    const det = d1[0] * d2[1] - d2[0] * d1[1];
    if (Math.abs(det) < 1e-12) continue;
    const tu = e1.map((value, axis) => (value * d2[1] - e2[axis] * d1[1]) / det);
    const tv = e1.map((value, axis) => (e2[axis] * d1[0] - value * d2[0]) / det);
    const cross = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
    const area = Math.hypot(...cross) / 2;
    u += Math.hypot(...tu) * area;
    v += Math.hypot(...tv) * area;
    total += area;
  }
  return total > 0 ? [u / total, v / total] : [0, 0];
}

/**
 * A built piece (a helmet, a machine's shells) wearing an armour tile at its real size: every mesh under `root` of metal
 * (metalness 0.3 or more), or with `moulded` every opaque one, or only those of the materials in `only`, has its material
 * copied once per size with the tile's maps repeated over its own texture coordinates (uvMetres) to the tile's metres
 * (detailmaps.js tileSize). Meshes that already wear a normal map, see-through ones and unlit ones are left as they are. The
 * textures are the shared ones; only the materials (a repeat each) are new. `part`: only the meshes marked `userData.helmPart`
 * so (a helmet's aventail). `rows`: a laced tile's rows of plates over each mesh's height (a tier of the aventail: one row),
 * not its real height. `cords`: a laced tile's masks drawn in those colours (armourDetailMaterial).
 */
export function wearTile(root, name, { moulded = false, only = null, part = null, rows = null, cords = null } = {}) {
  if (!bakedTileTextures(name)) return;
  const [round, up] = tileSize(name);
  const made = new Map();
  root.traverse((object) => {
    const material = object.material;
    if (!object.isMesh || object.userData.outline || Array.isArray(material) || !material || !object.geometry?.attributes?.uv) return;
    if (part && object.userData.helmPart !== part) return;
    if (material.normalMap || material.userData?.clothProp || material.transparent || material.isMeshBasicMaterial || material.isShaderMaterial || material.side === THREE.BackSide) return;
    if (only ? !only.has(material) : !moulded && !((material.metalness ?? 0) >= 0.3)) return;
    const [mu, mv] = uvMetres(object.geometry);
    if (!(mu > 0 && mv > 0)) return;
    const scale = Math.cbrt(Math.abs(object.scale.x * object.scale.y * object.scale.z)) || 1;
    const upward = rows ? rows / (DETAIL_ARMOUR[name]?.rows ?? 1) : Math.max(0.25, (mv * scale) / up);
    const repeat = [Math.max(1, Math.round((mu * scale) / round)), upward];
    const key = `${material.uuid}|${repeat[0]}|${repeat[1].toFixed(2)}`;
    if (!made.has(key)) made.set(key, armourDetailMaterial(material.clone(), name, { repeat, cords, metalness: material.metalness ?? 1 }));
    object.material = made.get(key);
  });
}

/**
 * The castle's surfaces wearing a ground tile (kittex.js): its colour (its mean kept for the kit's blend; its alpha is the
 * roughness, read by kittex's patch), its normal map, tiling over the tile's own metres (the kit's UVs are in metres). Returns
 * whether it took them (false: the maps are off, or there is no such tile).
 */
export function stoneDetailMaps(material, name) {
  const entry = bakedTileTextures(name);
  if (!entry) return false;
  entry.map.kitMean = entry.mean;
  entry.map.repeat.set(1 / entry.metres, 1 / entry.metres);
  Object.assign(material, { map: entry.map, normalMap: entry.normalMap, roughnessMap: null });
  material.userData.roughInAlpha = true;
  return true;
}

/**
 * A ground tile as a layer of the painted ground (ground/painted.js: { colour: RGB and roughness, normal: RGB and height, mean,
 * bytes, metres }), or null.
 */
export function groundDetailLayer(name) {
  const entry = bakedTileTextures(name);
  if (!entry) return null;
  return { colour: entry.map, normal: entry.normalMap, mean: entry.mean, bytes: DETAIL_MAP_MEMORY[name] ?? 0, metres: entry.metres, baked: name };
}

// ---- Cloth ------------------------------------------------------------------------------------------------------------------

let clothAtlas = null;

/**
 * The cloth atlas (clothmaps-data.js: every textile and organic tile in one RGBA picture, detailmaps.js CLOTH_FAMILIES), one
 * texture for every fighter: a stand-in of flat cloth until it is decoded. Null when the maps are off (or no browser).
 */
/**
 * A decoded picture as the card is given it: itself, or on a device that asks (DETAIL_MAPS.sideShare under 1: a phone) drawn
 * down to that share of its side, never under 256 (the tiles' own detail is gone below that, and the saving with it).
 */
function detailSized(image) {
  const share = DETAIL_MAPS.sideShare;
  if (!(share < 1) || typeof document === 'undefined') return image;
  const width = Math.max(256, Math.round(image.width * share));
  const height = Math.max(256, Math.round(image.height * share));
  if (width >= image.width && height >= image.height) return image;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  canvas.getContext('2d').drawImage(image, 0, 0, width, height);
  return canvas;
}

export function clothAtlasTexture() {
  // (No atlas in this build, `CLOTH_MAP_DATA` empty: a lite bundle, tools/bundle.js --lite. The cloth is drawn as with the maps off.)
  if (!DETAIL_MAPS.on || !CLOTH_MAP_DATA.atlas || typeof THREE === 'undefined' || typeof Image === 'undefined' || typeof document === 'undefined') return null;
  if (clothAtlas) return clothAtlas;
  const [width, height] = CLOTH_MAP_DATA.size;
  clothAtlas = new THREE.Texture(standIn([128, 128, 224, 217]));
  // The shader wraps each cell itself (its padding takes the mipmaps' spread); the atlas is not repeated.
  clothAtlas.wrapS = THREE.ClampToEdgeWrapping;
  clothAtlas.wrapT = THREE.ClampToEdgeWrapping;
  clothAtlas.anisotropy = 8;
  clothAtlas.needsUpdate = true;
  const image = new Image();
  image.onload = () => {
    clothAtlas.image = detailSized(image);
    clothAtlas.needsUpdate = true;
  };
  image.src = `data:image/webp;base64,${CLOTH_MAP_DATA.atlas}`;
  DETAIL_MAP_MEMORY.cloth = Math.round((width * height * 4 * 4) / 3);
  return clothAtlas;
}

// How far the detail is drawn: past this mipmap level of a cell (its tile then a few dozen pixels across the screen) the relief
// fades to the cell's mean, so the coarse levels, where the cells' paddings run out, are never read for relief.
// (From the level at which a cell's padding is one pixel: log2 of the padding.)
const CLOTH_FADE = [Math.log2(CLOTH_MAP_DATA.pad ?? 1), Math.log2(CLOTH_MAP_DATA.pad ?? 1) + 1.5];

// How much darker a fold's valley is than its crest (the light shut out of it, as the cloth's own shade).
const CLOTH_FOLD_SHADE = 0.16;

/**
 * The cloth's folds in GLSL (detailmaps.js CLOTH_FOLDS): `clothFoldAt(p, fold, joint)` at a point of the body in its bind pose
 * (m), its cell's fold ([depth, size, joint depth, crease]) and how far the point is between two bones (0..1): the gradient of
 * the height (xyz, m per m) and the height over its depth (w, -1..1, the valleys under 0). Each set of folds fades out where a
 * pixel is a good share of a fold across (no shimmer far off). `clothFoldNormal` bends the normal by the height's change across
 * the pixel (Mikkelsen's bump mapping, unnormalised so the height is in metres). `octaves`: 2 with a finer set of ripples.
 */
function clothFoldGlsl(octaves) {
  const fine = octaves >= 2
    ? `  // A finer set within them, shallower.
  float fine = 1.0 - smoothstep(fold.y * 0.05, fold.y * 0.2, pixel);
  sum += clothFoldSet(p, vec3(1.0, 0.55, 1.0) / (fold.y * 0.42), vec3(31.0, 7.0, 3.0), fold.w) * fold.x * 0.4 * fine;
  depth += fold.x * 0.4 * fine;
`
    : '';
  return `
float clothHash(vec3 p) {
  p = fract(p * 0.3183099 + 0.1);
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}
vec4 clothNoise(vec3 x) {
  vec3 i = floor(x);
  vec3 w = fract(x);
  vec3 u = w * w * w * (w * (w * 6.0 - 15.0) + 10.0);
  vec3 du = 30.0 * w * w * (w * (w - 2.0) + 1.0);
  float a = clothHash(i);
  float b = clothHash(i + vec3(1.0, 0.0, 0.0));
  float c = clothHash(i + vec3(0.0, 1.0, 0.0));
  float d = clothHash(i + vec3(1.0, 1.0, 0.0));
  float e = clothHash(i + vec3(0.0, 0.0, 1.0));
  float f = clothHash(i + vec3(1.0, 0.0, 1.0));
  float g = clothHash(i + vec3(0.0, 1.0, 1.0));
  float h = clothHash(i + vec3(1.0, 1.0, 1.0));
  float k1 = b - a;
  float k2 = c - a;
  float k3 = e - a;
  float k4 = a - b - c + d;
  float k5 = a - c - e + g;
  float k6 = a - b - e + f;
  float k7 = -a + b + c - d + e - f - g + h;
  float value = a + k1 * u.x + k2 * u.y + k3 * u.z + k4 * u.x * u.y + k5 * u.y * u.z + k6 * u.z * u.x + k7 * u.x * u.y * u.z;
  vec3 slope = du * vec3(k1 + k4 * u.y + k6 * u.z + k7 * u.y * u.z, k2 + k5 * u.z + k4 * u.x + k7 * u.z * u.x, k3 + k6 * u.x + k5 * u.y + k7 * u.x * u.y);
  return vec4(2.0 * slope, 2.0 * value - 1.0);
}
vec4 clothFoldSet(vec3 p, vec3 stretch, vec3 offset, float crease) {
  vec4 n = clothNoise(p * stretch + offset);
  float side = n.w < 0.0 ? -1.0 : 1.0;
  vec4 ridge = vec4(2.0 * side * n.xyz, 2.0 * abs(n.w) - 1.0);
  vec4 fold = mix(n, ridge, crease);
  return vec4(fold.xyz * stretch, fold.w);
}
vec4 clothFoldAt(vec3 p, vec4 fold, float joint) {
  if (fold.x <= 0.0 && fold.z <= 0.0) return vec4(0.0);
  float pixel = max(length(dFdx(p)), length(dFdy(p)));
  vec4 sum = vec4(0.0);
  float depth = 0.0;
  // The drape: ripples longer up and down than round (they fall).
  float near = 1.0 - smoothstep(fold.y * 0.12, fold.y * 0.45, pixel);
  sum += clothFoldSet(p, vec3(1.0, 0.3, 1.0) / fold.y, vec3(0.0, 0.0, 17.0), fold.w) * fold.x * near;
  depth += fold.x * near;
${fine}  // The creases where it bunches at a joint: ringing the limb (thin up and down), sharp.
  float bunch = fold.z * joint * (1.0 - smoothstep(fold.y * 0.08, fold.y * 0.3, pixel));
  sum += clothFoldSet(p, vec3(0.6, 1.9, 0.6) / fold.y, vec3(5.0, 11.0, 23.0), max(fold.w, 0.6)) * bunch;
  depth += bunch;
  return vec4(sum.xyz, depth > 0.0 ? sum.w / depth : 0.0);
}
vec3 clothFoldNormal(vec3 at, vec3 normal, vec2 change, float faceDirection) {
  vec3 sigmaX = dFdx(at) * 100.0;
  vec3 sigmaY = dFdy(at) * 100.0;
  vec3 r1 = cross(sigmaY, normal);
  vec3 r2 = cross(normal, sigmaX);
  float det = dot(sigmaX, r1) * faceDirection;
  vec3 bent = abs(det) * normal - sign(det) * 100.0 * (change.x * r1 + change.y * r2);
  float length2 = dot(bent, bent);
  return length2 > 0.0 ? bent * inversesqrt(length2) : normal;
}
`;
}

/**
 * A fighter's cloth wearing the atlas: `material` (the look's own skin material, MeshStandard, Toon or Phong, vertex-coloured)
 * takes each face's tile by the cell its texture coordinates name (detailmaps.js clothUvAt): the relief as its normals, the
 * fibre's shade (over the cell's mean, so the outfit's colour is kept on average) times its colour, and the roughness. A tile
 * is read with the gradients of the unwrapped coordinates, so the wrap at a tile's edge is seamless; far off the relief fades
 * to the cell's mean. Returns the material (unchanged where the maps are off or the material cannot take a normal map).
 */
export function clothDetailMaterial(material) {
  const atlas = clothAtlasTexture();
  if (!atlas || !(material.isMeshStandardMaterial || material.isMeshToonMaterial || material.isMeshPhongMaterial)) return material;
  const { grid, cell, pad, means } = CLOTH_MAP_DATA;
  const cells = grid * grid;
  const meanValues = Array.from({ length: cells }, (_, index) => new THREE.Vector2(...(means[index] ?? [0.9, 0.6])));
  const octaves = Math.max(0, Math.min(2, Math.round(DETAIL_MAPS.folds ?? 2)));
  const foldCells = clothFoldCells(cells);
  // (Flat arrays: a vec4 and a float a cell.)
  const foldValues = Float32Array.from(foldCells.flatMap(([depth, size, joint, crease]) => [depth, size, joint, crease]));
  const sheenValues = Float32Array.from(foldCells.map((fold) => fold[4]));
  material.normalMap = atlas;
  if (material.isMeshStandardMaterial) material.roughness = 1;
  const inner = (cell - 2 * pad) / cell;
  const f = (value) => value.toFixed(6);
  const uniforms = { uClothMeans: { value: meanValues }, uClothFolds: { value: foldValues }, uClothSheen: { value: sheenValues } };
  const folds = octaves > 0;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    const foldVertex = folds
      ? `
  vClothFold = uClothFolds[clothIndex];
  vClothSheenAmount = uClothSheen[clothIndex];
  vClothRest = position;
#ifdef USE_SKINNING
  float clothBone = max(max(skinWeight.x, skinWeight.y), max(skinWeight.z, skinWeight.w));
  // (Not a skirt or a coat's tail between the two thighs: that hangs, and folds as the drape does.)
  vec4 clothBones = vec4(skinIndex);
  float clothThighs = min(dot(skinWeight, vec4(equal(clothBones, vec4(${f(BONE.lThigh)})))), dot(skinWeight, vec4(equal(clothBones, vec4(${f(BONE.rThigh)})))));
  // (Nor much across the chest, where the spine's two upper bones share the cloth over a hand's breadth that barely bends.)
  float clothChest = min(dot(skinWeight, vec4(equal(clothBones, vec4(${f(BONE.spine)})))), dot(skinWeight, vec4(equal(clothBones, vec4(${f(BONE.chest)})))));
  vClothJoint = smoothstep(0.28, 0.5, 1.0 - clothBone) * (1.0 - smoothstep(0.08, 0.25, clothThighs)) * (1.0 - 0.75 * smoothstep(0.08, 0.25, clothChest));
#else
  vClothJoint = 0.0;
#endif`
      : '';
    const foldVaryings = folds ? 'varying vec4 vClothFold;\nvarying float vClothSheenAmount;\nvarying vec3 vClothRest;\nvarying float vClothJoint;\n' : '';
    shader.vertexShader = `uniform vec2 uClothMeans[${cells}];\n${folds ? `uniform vec4 uClothFolds[${cells}];\nuniform float uClothSheen[${cells}];\n` : ''}varying vec2 vClothMean;\n${foldVaryings}${shader.vertexShader}`.replace(
      '#include <uv_vertex>',
      `#include <uv_vertex>
  vec2 clothBandV = floor(uv / ${f(CLOTH_BAND)});
  int clothIndex = int(clamp(-clothBandV.x - 1.0 + ${f(grid)} * clothBandV.y, 0.0, ${f(cells - 1)}));
  vClothMean = uClothMeans[clothIndex];${foldVertex}`,
    );
    shader.fragmentShader = `varying vec2 vClothMean;\n${foldVaryings}${folds ? clothFoldGlsl(octaves) : ''}${shader.fragmentShader}`
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
  vec2 clothBand = floor(vUv / ${f(CLOTH_BAND)});
  vec2 clothAt = (vec2(-clothBand.x - 1.0, clothBand.y) + ${f(pad / cell)} + fract(vUv) * ${f(inner)}) / ${f(grid)};
  vec2 clothDx = dFdx(vUv) * ${f(inner / grid)};
  vec2 clothDy = dFdy(vUv) * ${f(inner / grid)};
#if __VERSION__ >= 300
  vec4 clothTexel = textureGrad(normalMap, clothAt, clothDx, clothDy);
#else
  vec4 clothTexel = texture2D(normalMap, clothAt);
#endif
  float clothLevel = log2(max(max(length(dFdx(vUv)), length(dFdy(vUv))) * ${f(cell - 2 * pad)}, 1e-6));
  float clothNear = 1.0 - smoothstep(${f(CLOTH_FADE[0])}, ${f(CLOTH_FADE[1])}, clothLevel);
  diffuseColor.rgb *= mix(1.0, clothTexel.b / max(vClothMean.x, 0.05), clothNear);${
    folds
      ? `
  vec4 clothFold = clothFoldAt(vClothRest, vClothFold, vClothJoint);
  float clothFoldSheen = clothFold.w;
  diffuseColor.rgb *= 1.0 - ${f(CLOTH_FOLD_SHADE)} * clamp(-clothFold.w, 0.0, 1.0);`
      : ''
  }`,
      )
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor = mix(vClothMean.y, clothTexel.a, clothNear)${folds ? ' * clamp(1.0 - vClothSheenAmount * clothFoldSheen, 0.05, 1.0)' : ''};`)
      .replace(
        '#include <normal_fragment_maps>',
        `vec3 clothN = vec3((clothTexel.xy * 2.0 - 1.0) * normalScale * clothNear, 0.0);
  clothN.z = sqrt(max(0.0, 1.0 - dot(clothN.xy, clothN.xy)));
  normal = perturbNormal2Arb(-vViewPosition, normal, clothN, faceDirection);${
    folds
      ? `
  normal = clothFoldNormal(-vViewPosition, normal, vec2(dot(clothFold.xyz, dFdx(vClothRest)), dot(clothFold.xyz, dFdy(vClothRest))), faceDirection);`
      : ''
  }`,
      );
  };
  material.customProgramCacheKey = () => `cloth-atlas-${octaves}`;
  material.needsUpdate = true;
  return material;
}

/**
 * A rigid piece worn (a hat, a shoe: wardrobe.js) wearing a material's tile of the cloth atlas without texture coordinates of
 * its own: projected three ways over the piece in its own metres (its mesh's scale taken in, so a stretched sphere of a shoe
 * reads in true size), the three blended by the surface's facing; the relief as normals, the shade and the roughness as on a
 * body's cloth (clothDetailMaterial). `material`: a CLOTH_MATERIALS key; none, or the maps off: the material as it was.
 * `polish`: the tile's roughness times this (a polished or patent leather keeps its grain's relief and shines). A
 * material is fitted once (it may be shared by several meshes of the piece).
 */
export function clothPropMaterial(target, material, { polish = 1 } = {}) {
  const spec = clothFamilyOf(material);
  const atlas = spec ? clothAtlasTexture() : null;
  // (A piece already wearing a tile, a metal one or this, is left as it is.)
  if (!atlas || !target || target.userData?.clothProp || target.normalMap || target.onBeforeCompile?.toString().includes('uDetail') || !(target.isMeshStandardMaterial || target.isMeshToonMaterial || target.isMeshPhongMaterial || target.isMeshLambertMaterial)) return target;
  const { grid, cell, pad, means } = CLOTH_MAP_DATA;
  const inner = (cell - 2 * pad) / cell;
  const f = (value) => value.toFixed(6);
  const uniforms = {
    uClothAtlas: { value: atlas },
    uClothCell: { value: new THREE.Vector2(spec.cell % grid, Math.floor(spec.cell / grid)) },
    uClothMean: { value: new THREE.Vector2(...(means[spec.cell] ?? [0.9, 0.6])) },
    uClothTile: { value: spec.metres * spec.scale },
    uClothPolish: { value: polish },
  };
  target.userData.clothProp = material;
  if (target.isMeshStandardMaterial) target.roughness = 1;
  const normals = !target.isMeshLambertMaterial;
  target.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = `uniform float uClothTile;\nvarying vec3 vClothP;\nvarying vec3 vClothN;\nvarying vec3 vClothAx0;\nvarying vec3 vClothAx1;\nvarying vec3 vClothAx2;\n${shader.vertexShader}`.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
  vec3 clothScale = vec3(length(modelMatrix[0].xyz), length(modelMatrix[1].xyz), length(modelMatrix[2].xyz));
  vClothP = position * clothScale / uClothTile;
  vClothN = normalize(normal / clothScale);
  vClothAx0 = normalize(mat3(modelViewMatrix) * vec3(1.0, 0.0, 0.0));
  vClothAx1 = normalize(mat3(modelViewMatrix) * vec3(0.0, 1.0, 0.0));
  vClothAx2 = normalize(mat3(modelViewMatrix) * vec3(0.0, 0.0, 1.0));`,
    );
    shader.fragmentShader = `uniform sampler2D uClothAtlas;
uniform float uClothPolish;
uniform vec2 uClothCell;
uniform vec2 uClothMean;
varying vec3 vClothP;
varying vec3 vClothN;
varying vec3 vClothAx0;
varying vec3 vClothAx1;
varying vec3 vClothAx2;
vec4 clothRead(vec2 p) {
  vec2 at = (uClothCell + ${f(pad / cell)} + fract(p) * ${f(inner)}) / ${f(grid)};
#if __VERSION__ >= 300
  return textureGrad(uClothAtlas, at, dFdx(p) * ${f(inner / grid)}, dFdy(p) * ${f(inner / grid)});
#else
  return texture2D(uClothAtlas, at);
#endif
}
${shader.fragmentShader}`
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
  vec3 clothW = pow(abs(normalize(vClothN)), vec3(4.0));
  clothW /= max(clothW.x + clothW.y + clothW.z, 1e-4);
  vec4 clothX = clothRead(vClothP.zy);
  vec4 clothY = clothRead(vClothP.xz);
  vec4 clothZ = clothRead(vClothP.xy);
  float clothLevel = log2(max(max(length(dFdx(vClothP)), length(dFdy(vClothP))) * ${f(cell - 2 * pad)}, 1e-6));
  float clothNear = 1.0 - smoothstep(${f(CLOTH_FADE[0])}, ${f(CLOTH_FADE[1])}, clothLevel);
  vec4 clothTexel = clothX * clothW.x + clothY * clothW.y + clothZ * clothW.z;
  diffuseColor.rgb *= mix(1.0, clothTexel.b / max(uClothMean.x, 0.05), clothNear);`,
      )
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(uClothMean.y, clothTexel.a, clothNear) * uClothPolish;')
      .replace(
        '#include <normal_fragment_maps>',
        normals
          ? `#include <normal_fragment_maps>
  {
    vec2 nx = (clothX.xy * 2.0 - 1.0) * clothNear;
    vec2 ny = (clothY.xy * 2.0 - 1.0) * clothNear;
    vec2 nz = (clothZ.xy * 2.0 - 1.0) * clothNear;
    vec3 bent = (vClothAx2 * nx.x + vClothAx1 * nx.y) * clothW.x + (vClothAx0 * ny.x + vClothAx2 * ny.y) * clothW.y + (vClothAx0 * nz.x + vClothAx1 * nz.y) * clothW.z;
    normal = normalize(normal + bent);
  }`
          : '#include <normal_fragment_maps>',
      );
  };
  target.customProgramCacheKey = () => `cloth-prop-${normals}`;
  target.needsUpdate = true;
  return target;
}

/**
 * Gilt work over a piece's metal (outfits.js ARMOUR_DECOR, the wearer's `decor`), drawn by the shader over whatever the
 * material already is (its tile, its sheet, its colour): `gold` the gilding's colour, `kind` the pattern ('etched' bands
 * of gilt etching, 'embossed' gilt relief over the whole, 'brass' only the borders), and where it is measured (`space`):
 *   'tile'  an armour tile's own coordinates (render.js: the plate's field, its fluting, its edge strips), `tile` (m) the
 *           tile's side: the bands run along the piece (up the breastplate, down the limbs) every ARMOUR_DECOR_SHADER.pitch;
 *           a strip (`edge`: the harness's turned borders) gilt whole under any decoration;
 *   'local' the mesh's own position in metres (a helmet's parts, a sabaton, a gauntlet): bands from front to back over the
 *           crown, every pitch across.
 * The etched bands are gilt with the scrolls etched dark through them (the Greenwich harnesses: Royal Armouries II.78,
 * the Met's 32.130.6); the embossed field gilt, its ground left steel in the hollows (the Negroli parade armours).
 * `material` is changed and returned; its own onBeforeCompile (a sheet's cut-out, a tile's masks) runs first.
 */
// `pitch` (m) from band to band, `band` the share of it gilt, `scroll` the etching's frequencies (along, across), `ground`
// how much of the embossed field is left steel (the scroll's level under which it shows; its relief drawn a little larger
// than the etching, the hammer's work, and shaded by it), `hollow` how dark that ground lies in the relief's hollows.
export const ARMOUR_DECOR_SHADER = { pitch: 0.2, band: 0.34, scroll: [110, 85], ground: 0.45, hollow: 0.55 };
const DECOR_KINDS = { etched: 1, embossed: 2, brass: 3, arabesque: 4 };

export function armourDecorMaterial(material, { kind, gold }, { space = 'tile', tile = 0.2, edge = false } = {}) {
  const mode = DECOR_KINDS[kind];
  if (!mode || (mode === 3 && !edge)) return material;
  const spec = ARMOUR_DECOR_SHADER;
  const uniforms = {
    uDecorGold: { value: new THREE.Color(gold) },
    uDecorTile: { value: tile / spec.pitch },
  };
  const before = material.onBeforeCompile;
  const keyBefore = material.customProgramCacheKey?.bind(material);
  const local = space === 'local' || mode === 4;
  material.onBeforeCompile = (shader, renderer) => {
    if (before) before.call(material, shader, renderer);
    Object.assign(shader.uniforms, uniforms);
    if (local) {
      shader.vertexShader = `varying vec3 vDecorPos;\n${shader.vertexShader}`.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vDecorPos = position * length(modelMatrix[0].xyz);');
    }
    // `at`: where in the pattern (pitches across, metres along for the scrolls); `across`: the share of the pitch.
    const where = local
      ? `vec2 at = vec2(vDecorPos.z / ${spec.pitch.toFixed(3)} * 2.2 + 0.5, (vDecorPos.x + vDecorPos.y) * 0.7);`
      : `vec2 at = vec2(vUv.x * uDecorTile, vUv.y * uDecorTile * ${spec.pitch.toFixed(3)});`;
    // The arabesque (a helmet's, `local` only): gilt lines of scrolling vine over the whole, a few centimetres across.
    const arabesque = `vec2 ag = vec2(vDecorPos.z, vDecorPos.y + 0.6 * vDecorPos.x) * 26.0;
  ag.x += 0.5 * floor(ag.y);
  vec2 ac = fract(ag) - 0.5;
  float aturn = mod(floor(ag.x) + floor(ag.y), 2.0) * 2.0 - 1.0;
  float ar = length(ac);
  float aspin = sin(aturn * atan(ac.y, ac.x) + ar * 28.0);
  float astem = abs(sin((ag.x + 0.25 * sin(ag.y * 6.283)) * 3.1416));
  float decor = max((1.0 - smoothstep(0.18, 0.42, abs(aspin))) * (1.0 - smoothstep(0.38, 0.46, ar)) * smoothstep(0.02, 0.06, ar), (1.0 - smoothstep(0.03, 0.08, astem)) * 0.8) * 0.9;`;
    const pattern = edge
      ? 'float decor = 1.0;'
      : mode === 4 ? arabesque : `${where}
  float across = abs(fract(at.x) - 0.5);
  ${mode === 2 ? 'at *= vec2(0.8, 0.8);' : ''}
  float scroll = sin(at.y * ${spec.scroll[0].toFixed(1)} + sin(fract(at.x) * 18.0) * 2.2) * sin(fract(at.x) * 31.0 + at.y * ${spec.scroll[1].toFixed(1)});
  float decor = ${mode === 1
    ? `step(across, ${(spec.band / 2).toFixed(3)}) * (1.0 - step(abs(scroll), 0.2) * step(across, ${(spec.band / 2 - 0.02).toFixed(3)}))`
    : `smoothstep(-${(spec.ground + 0.15).toFixed(2)}, -${spec.ground.toFixed(2)}, scroll)`};`;
    shader.fragmentShader = `uniform vec3 uDecorGold;\nuniform float uDecorTile;\n${local ? 'varying vec3 vDecorPos;\n' : ''}${shader.fragmentShader}`.replace(
      '#include <color_fragment>',
      `#include <color_fragment>
  {
  ${pattern}
#ifdef USE_MAP
  vec3 decorGilt = uDecorGold * mix(vec3(1.0), texelColor.rgb, 0.6) * 1.12;
#else
  vec3 decorGilt = uDecorGold;
#endif
  ${mode === 2 && !edge ? 'decorGilt *= 0.78 + 0.32 * scroll;' : ''}
  diffuseColor.rgb = mix(diffuseColor.rgb * ${mode === 2 && !edge ? spec.hollow.toFixed(2) : '1.0'}, decorGilt, decor);
  }`,
    );
  };
  material.customProgramCacheKey = () => `${keyBefore ? keyBefore() : ''}-decor-${kind}-${space}-${edge ? 'edge' : 'field'}`;
  return material;
}
