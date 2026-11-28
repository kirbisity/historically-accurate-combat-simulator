# python3 unwrap.py <work folder> <out folder> [<faceId> ...] : the side of each picked person's head, from the profile
# photograph, laid on the photo atlas through the person's fitted head, for tools/photofaces/ft_build.py
# `--sides=<out folder>` (<out>/<faceId>.png, 1024 by 512, the atlas's own layout, alpha where the profile shows the head).
#
# The work folder holds bases.py's fields.npz (every face's corrected FaceBuilder head, and where each point of the atlas
# lies on FaceBuilder's heads) and facebuilder.py's fits (each photograph's own camera). A texel's colour is the profile
# photograph's at the pixel where the texel's place on the person's own fitted head falls in the profile's camera; the
# side the profile shows is laid on the other side too. Only the side: the face's front is ft_build.py's own, laid
# through the face detector's landmarks, which puts the eyes' corners, the nostrils and the lips exactly on the atlas's
# places (the heads' landmarks were moved to the same detector's, bases.py), where this projection, through a
# correspondence of surfaces, smears a lid over the eye's white. Everything the profile shows there is laid, hair,
# scarf and collar too: ft_build.py keeps what is skin (the cheek's side, the ear, under the jaw) and fills the rest.
# A face with no profile gets no file (ft_build.py gives it its set's).
#
# (The photograph's light is not taken out here by the head's shape. That was tried: the skin's lightness fitted as a
# smooth function of the surface's direction and divided out. Over a face the fit reads a beard's shadow and a nose's
# shine as light from below and from the front, and what it divides out is the face's own colour.)
import sys, os, json, glob, numpy as np
from scipy.ndimage import map_coordinates, gaussian_filter
from PIL import Image

UNWRAP = dict(
    size=(512, 1024),             # rows, columns of the atlas picture (ft_build.py's)
    # A view counts from where the skin faces its camera by `facing[0]` (the cosine: 80 degrees off) to full at
    # `facing[1]`; a texel hidden behind a nearer one (the cheek behind the nose, in profile) by more than `hidden`
    # (FaceBuilder's units: 4 mm) does not count.
    facing=(0.17, 0.6), hidden=0.04,
    # What the profile is laid over: from `side[0]` round (where the front photograph's own edge begins to fade) to
    # `side[1]` (behind the ear), and between `sideRows` (the temple to under the jaw; below it the profiles show collars and scarves).
    side=(0.08, 0.38), sideRows=(0.2, 0.88), fade=0.03,
)

def pixels(fit, view, points):
    """Where points of FaceBuilder's space fall in a view's photograph (x right, y down), and how far from the camera."""
    camera = np.concatenate([points, np.ones((len(points), 1))], 1) @ fit[f'{view}_model'].T; clip = camera @ fit[f'{view}_projection'].T
    xy = clip[:, :2] / clip[:, 3:4]
    return np.stack([xy[:, 0], fit[f'{view}_size'][1] - xy[:, 1]], 1), -camera[:, 2]

def normals_of(points, triangles):
    normal = np.zeros_like(points); cross = np.cross(points[triangles[:, 1]] - points[triangles[:, 0]], points[triangles[:, 2]] - points[triangles[:, 0]])
    for corner in range(3): np.add.at(normal, triangles[:, corner], cross)
    normal /= np.maximum(np.linalg.norm(normal, axis=1, keepdims=True), 1e-12)
    return normal if (normal * (points - points.mean(0))).sum(1).mean() > 0 else -normal

def smooth(low, high, x):
    t = np.clip((x - low) / (high - low), 0, 1); return t * t * (3 - 2 * t)

def view_of(fit, view, photo, place, normal, region):
    """A view's colour and weight for every texel: (colour [rows, columns, 3], weight [rows, columns])."""
    shape = place.shape[:2]; at, depth = pixels(fit, view, place.reshape(-1, 3)); height, width = photo.shape[:2]
    facing = (normal.reshape(-1, 3) @ fit[f'{view}_model'][:3, :3].T)[:, 2]
    inside = (at[:, 0] > 1) & (at[:, 0] < width - 2) & (at[:, 1] > 1) & (at[:, 1] < height - 2)
    # hidden: a texel further than the nearest one that falls on the same pixel
    cell = (np.clip(at[:, 1], 0, height - 1).astype(int) // 2) * width + np.clip(at[:, 0], 0, width - 1).astype(int) // 2
    nearest = np.full(height * width, np.inf); np.minimum.at(nearest, cell[inside & (facing > 0)], depth[inside & (facing > 0)])
    seen = depth <= nearest[cell] + UNWRAP['hidden']
    colour = np.stack([map_coordinates(photo[..., c], [at[:, 1], at[:, 0]], order=1, mode='nearest') for c in range(3)], -1)
    weight = smooth(*UNWRAP['facing'], facing) * inside * seen
    return colour.reshape(shape + (3,)), weight.reshape(shape) * region

def main(work, out, wanted):
    os.makedirs(out, exist_ok=True)
    data = np.load(f'{work}/fields.npz'); picks = json.load(open(f'{work}/measures.json'))['picks']; triangles = data['triangles']
    H, W = UNWRAP['size']; rows = (np.arange(H) + 0.5) / H; dus = (np.arange(W) + 0.5) / W - 0.5
    # the atlas picture's texels among the field's points
    i = (rows - data['rows'][0]) / (data['rows'][1] - data['rows'][0]); j = (dus - data['dus'][0]) / (data['dus'][1] - data['dus'][0])
    I, J = np.meshgrid(np.clip(i, 0, len(data['rows']) - 1), j, indexing='ij')
    fine = lambda coarse: np.stack([map_coordinates(coarse[..., axis], [I, J], order=1, mode='grid-wrap') for axis in range(coarse.shape[-1])], -1)
    down = smooth(UNWRAP['sideRows'][0] - UNWRAP['fade'], UNWRAP['sideRows'][0], rows) * (1 - smooth(UNWRAP['sideRows'][1], UNWRAP['sideRows'][1] + UNWRAP['fade'], rows))
    region = down[:, None] * (smooth(UNWRAP['side'][0] - UNWRAP['fade'], UNWRAP['side'][0], np.abs(dus)) * (1 - smooth(UNWRAP['side'][1], UNWRAP['side'][1] + UNWRAP['fade'], np.abs(dus))))[None]
    load = lambda path: {key: value.astype(float) for key, value in np.load(path).items() if key != 'faces'}
    for name in sorted(picks):
        for sex, code in (('male', 'm'), ('female', 'w')):
            face = f'{name}-{picks[name][code]}'
            if wanted and face not in wanted: continue
            fit = load(f'{work}/fb-picks/fb-{name}-{code}.npz')
            if 'profile_model' not in fit: continue
            points = data[f'points:{face}'].astype(float); ids, weights = data[f'ids:{sex}'], data[f'weights:{sex}']
            place = fine((points[ids] * weights[..., None]).sum(2)); normal = fine((normals_of(points, triangles)[ids] * weights[..., None]).sum(2)); normal /= np.maximum(np.linalg.norm(normal, axis=-1, keepdims=True), 1e-9)
            photo = np.asarray(Image.open(f'{work}/refs/master/{name}-{code}-profile.jpg').convert('RGB')).astype(float) / 255
            colour, seen = view_of(fit, 'profile', photo, place, normal, region)
            # the side the profile shows, laid on the other side too
            mirrored = seen[:, ::-1] > seen; colour = np.where(mirrored[..., None], colour[:, ::-1], colour); seen = np.maximum(seen, seen[:, ::-1])
            picture = np.concatenate([np.clip(colour, 0, 1), seen[..., None]], -1)
            Image.fromarray(np.round(picture * 255).astype(np.uint8), 'RGBA').save(f'{out}/{face}.png', optimize=True)
            print(face, f'covered {float((seen > 0.5).mean()) * 100:.0f} % of the atlas', flush=True)

if __name__ == '__main__': main(sys.argv[1], sys.argv[2], sys.argv[3:])
