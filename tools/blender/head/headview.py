# Shared: a head laid out on the photo atlas (grid.py's fine picture: [rows, columns, 3] points, head radii, x forward, y up,
# z to the head's left) drawn as a photograph would show it, for the face detector the bases are fitted with (bases.py) and
# for the sheets they are checked on. A camera of 95 mm on a 36 mm frame (the at-blender-head skill's lens: shorter ones
# widen the nose and narrow the ears' distance, and proportions read off the picture would not be the photos').
import numpy as np
from scipy.ndimage import maximum_filter, map_coordinates

VIEW = dict(
    lens=95.0, sensor=36.0,       # mm
    frame=3.6,                    # the picture's height at the head's centre, head radii: the head and a little air
    size=768,                     # pixels a side
    light=(0.45, 0.55, 0.35),     # the key light's direction (towards it: forward, up, to the head's left), soft
    ambient=0.55,                 # the share of the light that falls from everywhere: a flat-lit face, as the atlases are
)

def camera(view='front', size=None):
    """The camera for a view: its place, the axes of its picture (right, up) and the way it looks, with the pixels a head radius at the head's centre."""
    size = size or VIEW['size']
    distance = VIEW['frame'] / 2 / (VIEW['sensor'] / 2 / VIEW['lens'])
    if view == 'front': look = np.array([-1.0, 0, 0]); right = np.array([0, 0, -1.0])
    elif view == 'side': look = np.array([0, 0, -1.0]); right = np.array([1.0, 0, 0])   # the head's left profile, the nose to the picture's right
    else: raise ValueError(view)
    up = np.array([0, 1.0, 0]); centre = np.array([0.0, -0.25, 0]) if view == 'front' else np.array([0.0, -0.25, 0])
    return dict(eye=centre - look * distance, look=look, right=right, up=up, distance=distance, focal=size / VIEW['frame'] * distance, size=size)

def project(points, cam):
    """Picture places [.., 2] (x right, y down, pixels) and depths of points."""
    rel = points - cam['eye']; depth = rel @ cam['look']
    x = (rel @ cam['right']) / depth * cam['focal'] + cam['size'] / 2; y = -(rel @ cam['up']) / depth * cam['focal'] + cam['size'] / 2
    return np.stack([x, y], -1), depth

def unproject(xy, depth, cam):
    """The points at picture places `xy` and depths `depth`."""
    xy = np.asarray(xy, float); a = (xy[..., 0] - cam['size'] / 2) / cam['focal'] * depth; b = -(xy[..., 1] - cam['size'] / 2) / cam['focal'] * depth
    return cam['eye'] + depth[..., None] * cam['look'] + a[..., None] * cam['right'] + b[..., None] * cam['up']

def refine(points, times=1):
    """A picture of points with a point between each two (so every pixel of the drawing is met by one)."""
    for _ in range(times):
        H, W = points.shape[:2]
        rows = np.empty((2 * H - 1, W) + points.shape[2:], points.dtype); rows[0::2] = points; rows[1::2] = (points[:-1] + points[1:]) / 2
        out = np.empty((2 * H - 1, 2 * W - 1) + points.shape[2:], points.dtype); out[:, 0::2] = rows; out[:, 1::2] = (rows[:, :-1] + rows[:, 1:]) / 2
        points = out
    return points

def normals_of(surface):
    """Each point's normal from its neighbours in the picture, turned outwards."""
    Pu = np.roll(surface, -1, axis=1) - np.roll(surface, 1, axis=1); Pv = np.gradient(surface, axis=0)
    N = np.cross(Pu, Pv); N *= np.sign((N * surface).sum(-1, keepdims=True) + 1e-12)
    return N / np.maximum(np.linalg.norm(N, axis=-1, keepdims=True), 1e-12)

def draw(surface, normals, albedo, skin=(0.78, 0.6, 0.5), view='front', size=None, background=(0.55, 0.57, 0.6), keep=None, unlit=False, light=None, ambient=None):
    """The head drawn: (picture [size, size, 3] 0..255, index [size, size] of the atlas point seen at each pixel or -1, camera).
    `albedo`: the atlas's colours over the surface ([rows, columns, 3], 0..1, relative to the skin), or None for bare skin.
    `keep`: the points drawn ([rows, columns] of yes and no), all of them if not given. `unlit`: the colours as they are
    (a photograph laid on the head carries its own light). `light`, `ambient`: another light than VIEW's (a grazing one
    shows a crease that a full one hides)."""
    cam = camera(view, size); size = cam['size']; H, W = surface.shape[:2]
    xy, depth = project(surface.reshape(-1, 3), cam)
    given = light is not None; ambient = VIEW['ambient'] if ambient is None else ambient
    light = np.array(VIEW['light'] if light is None else light, float); light = light / np.linalg.norm(light)
    if view == 'side' and not given: light = np.array([light[2], light[1], light[0]])
    n = normals.reshape(-1, 3); facing = -(n @ cam['look'])
    lit = ambient + (1 - ambient) * np.clip(n @ light, 0, 1) / max(light @ -cam['look'], 0.3)
    if unlit: lit = np.ones(len(n))
    colour = np.asarray(skin)[None] * (albedo.reshape(-1, 3) if albedo is not None else 1.0) * lit[:, None]
    px = np.round(xy[:, 0]).astype(int); py = np.round(xy[:, 1]).astype(int)
    ok = (px >= 0) & (px < size) & (py >= 0) & (py < size) & (facing > -0.05)
    if keep is not None: ok &= keep.reshape(-1)
    flat = py[ok] * size + px[ok]; order = np.argsort(-depth[ok]); which = np.where(ok)[0][order]
    index = -np.ones(size * size, int); index[flat[order]] = which          # the nearest written last
    index = index.reshape(size, size)
    # a pixel no point fell on, among pixels that some did: its neighbours' nearest
    grown = maximum_filter(index, size=3); index = np.where(index < 0, grown, index)
    image = np.where((index >= 0)[..., None], colour[np.maximum(index, 0)], np.asarray(background)[None, None])
    return np.clip(image * 255, 0, 255).astype(np.uint8), index, cam

def atlas_colours(path, shape):
    """An atlas picture (the game's albedo: u across, the crown at the top) read at the fine picture's places, 0..1."""
    from PIL import Image
    image = np.asarray(Image.open(path).convert('RGB').resize((shape[1], shape[0]), Image.BICUBIC)).astype(float) / 255
    return image
