"""Lay each reference face on the game's head atlas: its albedo (light flattened, hair, cloth and beard taken out, the
rest of the head filled from its own skin), a normal map of its fine relief, a thumbnail for crowds, and the manifest.

Usage: python3 -I ft_build.py <reference-images dir> <landmarks.json (ft_landmarks.py)> <out dir> --fronts=DIR [faceId ...] [--sides=DIR] [--shade=FILE]
Writes <out>/<faceId>-albedo.jpg, <faceId>-normal.jpg, <out>/previews/<faceId>.jpg (lit, for contact sheets: not shipped),
<out>/rough.png and <out>/manifest.json. With face ids, only those (and no manifest): for trying a change on a few.

Atlas (W x H, as src/photoface.js PHOTO_ATLAS): column = u (0 and 1 the back of the head, 0.5 the face), row = 1 - v; the
eyes, nose's wings, lip line and chin at fixed places (the head model's: tools/blender/head/grid.py), the same for every
face, so one set of texture coordinates on the head fits them all. The albedo is stored relative to the face's own skin
(its cheeks NEUTRAL grey): the game multiplies it by the fighter's skin colour (manifest `skin`, the body's too), so face
and neck match by construction.

The front is the grid's photo, or for the master sheets' picks their close-up (about twice as sharp). A face is laid on
the atlas as a camera in front of its head would project it: the photo is drawn onto the head's own front view by its
landmarks (MediaPipe's; the same detector's on a drawing of the bare head: tools/blender/head/fronts.py, `--fronts`),
and a texel takes the colour at the place its point on the head is seen. The face's sides, ears and the skin under the
jaw are a profile photograph's, laid on the atlas through the person's fitted head (tools/blender/head/unwrap.py,
`--sides`); what no photograph shows is the face's own skin carried on, with its grain.
"""
import base64
import json
import os
import sys

# (A face a process, below: the linear algebra under numpy and scipy must not start its own threads in each, or the
# processes, each with a thread a core, wait on one another and a build of minutes takes an hour.)
for _threads in ('OMP_NUM_THREADS', 'OPENBLAS_NUM_THREADS', 'VECLIB_MAXIMUM_THREADS', 'MKL_NUM_THREADS'):
    os.environ.setdefault(_threads, '1')
from concurrent.futures import ProcessPoolExecutor

import numpy as np
from PIL import Image, ImageDraw
from scipy.interpolate import RBFInterpolator
from scipy.ndimage import gaussian_filter, grey_closing, map_coordinates

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ft_sources import SETS, picks  # noqa: E402
from ft_wings import wing_ratio, widened  # noqa: E402


def place_distance(a, b):
    """Great-circle distance between two places ([lat, lon], degrees), in radians."""
    (lat1, lon1), (lat2, lon2) = np.radians(a), np.radians(b)
    return float(np.arccos(np.clip(np.sin(lat1) * np.sin(lat2) + np.cos(lat1) * np.cos(lat2) * np.cos(lon1 - lon2), -1, 1)))

# The atlas' size: 1024 x 512, twice the average faces' 512 x 256. A grid face (about 120 px between the eyes) gives about
# one source pixel a texel across the face's middle at this size, a close-up about two; a close fighter's face, some 250 px
# wide on screen, spans about 256 texels of it, so it is not magnified past the photo. The head model's relief maps are this
# size already. 2048 would hold the close-ups' detail but quadruples the bytes and the graphics memory of every face for
# 58 of 232.
W, H = 1024, 512
U_EYE, U_EAR = 0.0668, 0.258
R_EYE, R_MOUTH, R_CHIN = 0.44, 0.70, 0.88
R_BROW, R_NOSE = 0.383, 0.598
U_CORNER = 0.055
# The photo drawn onto the head's front view: the smoothest move of the picture (a thin plate's) that takes the head's
# landmarks near the photo's, `WARP_SMOOTH` how loosely (the detector's landmarks jitter by a pixel or two, and on a
# bare head a little more; held exactly, the picture creases between two that disagree). A texel is painted from the
# front where its skin faces the front at all (`FACING`: the cosine, from none of it to all).
# Not the eye's own landmarks but its corners (EYE_RINGS: the lids' edges and the two rings of landmarks round them, the
# lids' creases and the socket's rim): the head model's eye is a closed lid's surface with the eye painted on it
# (photoface.js draws a blink over it), and on a drawing of it the detector finds a closed eye's rings, three quarters
# the height of an open one's (lid creases 0.4 to 0.5 of the eye's length apart on the heads, 0.55 to 0.75 in the
# photos): a photo's eye drawn to them is a slit. The corners set where the eye is and how long; its height is the
# photo's own.
WARP_SMOOTH = 1e-3
EYE_CORNERS = (33, 133, 263, 362)
EYE_RINGS = [33, 7, 163, 144, 145, 153, 154, 155, 133, 173, 157, 158, 159, 160, 161, 246, 130, 25, 110, 24, 23, 22, 26, 112, 243, 190, 56, 28, 27, 29, 30, 247,
             226, 31, 228, 229, 230, 231, 232, 233, 244, 189, 221, 222, 223, 224, 225, 113,
             263, 249, 390, 373, 374, 380, 381, 382, 362, 398, 384, 385, 386, 387, 388, 466, 359, 255, 339, 254, 253, 252, 256, 341, 463, 414, 286, 258, 257, 259, 260, 467,
             446, 261, 448, 449, 450, 451, 452, 453, 464, 413, 441, 442, 443, 444, 445, 342]
FACING = (0.0, 0.15)
NEUTRAL = 0.45  # the cheeks' grey (low, so whites of the eyes can be brighter than a dark skin: up to 1/NEUTRAL of it)
# Light flattened: the face's broad luminance (a blur of `DELIGHT_SIGMA` texels) divided out, `DELIGHT` of it, no shadow
# lifted or highlight lowered past DELIGHT_RANGE. The head model shades its own sockets, nose and lips; a photo's shading
# left in is shaded twice (a bruise round the eyes). The average faces' values, the blur scaled to this atlas.
DELIGHT = 0.85
DELIGHT_SIGMA = 20
DELIGHT_RANGE = (0.7, 1.7)
# What counts as skin: within SKIN_CHROMA (log units of red and blue over green) of the cheeks' colour and between
# SKIN_LEVEL of their brightness (after the broad light is flattened). Hair, beards, hoods and scarves fall outside and are
# filled from the skin round them; the eyes, brows, lips and nostrils are always kept. The game draws beards and moustaches
# (A man's lower face is BEARDED's business, below.)
SKIN_CHROMA = 0.16
SKIN_LEVEL = (0.55, 1.7)
UPPER_FLOOR = 0.78  # over the forehead and temples: a lock of hair there, after the light is flattened, is still this dark
# The narrower second flattening of the cheeks' sides: its blur (texels), its share, and how dark (of the cheeks) a skin-
# coloured texel may be and still be lifted.
SIDE_DELIGHT = (8, 0.7, 0.3)
# The strip between the brow and the eye, where the photographed shade under the brow lies: narrower than the broad light's
# blur, so that leaves it in, and the head model's own brow shades the same place again (a brown band over the eyes, as the
# average faces had before they took it out). Divided out the same way (DELIGHT, DELIGHT_RANGE) over a blur of `sigma`
# texels, from `gap` (share of the atlas's height) under the brows' row to `lid` eye half-heights over the eyes' middle,
# over `across` (share of its width, a Gaussian's) about each eye; the eyes' openings kept as they are.
UNDER_BROW = {'gap': 0.02, 'lid': 1.2, 'sigma': 4.0, 'across': 0.04}
# One-sided light divided out over this blur (texels), each texel moved by no more than ASYM_RANGE.
# Under the eyes a photo's bags are a light fold over a dark one, finer than the broad light's blur and coarser than the
# skin's grain: on the head model, lit again, they read ten years older. Over `reach` about a point `drop` (of the atlas's
# height) under each eye, the skin's lightness between the two blurs `band` (texels) is taken out, `share` of it.
UNDER_EYE = {'reach': (0.04, 0.022), 'drop': 0.035, 'band': (1.5, 8.0), 'share': 0.8}
# The upper lip's lightness brought `share` of the way to the two lips' mean, by no more than `most`.
LIP_EVEN = {'share': 0.8, 'most': 1.5}
ASYM_SIGMA = 5
ASYM_RANGE = (0.75, 1.33)
# A lock of hair's shadow on the forehead is darker than a one-sided light: where the forehead (over the brows, so it is
# not a brow) is darker than its mirror image by more than FOREHEAD_TOL of it, it is the mirror image's skin.
FOREHEAD_TOL = 0.88
# The head model ends at the jaw (src/headlattice.js HEAD_LATTICE.lid, the chin's row): the body's neck, in the fighter's
# flat skin colour, meets it there. So the map is that skin colour by that row, eased to it over NECK_FADE of the atlas's
# height above it (a centimetre): a photo's shade under the jaw, a beard or the profile's side carried to the last row
# stood against the neck as a hard edge along the jaw.
NECK_FADE = 0.04
# The sockets' and the nose's sides' shade lifted: over a blur of `sigma` texels, by no more than `range`, `share` of it;
# `socket` the sockets' reach about each eye (Gaussian, shares of the atlas's width and height), `nose` the bridge's half
# width (share of the width), from the eyes' row to the nostrils'.
SHADE_LIFT = {'sigma': 5, 'range': (0.8, 1.6), 'share': 0.85, 'socket': (0.055, 0.045), 'nose': 0.045}
# A face's tone (build): the discs' size, and how much darker than the cheeks the forehead's may be.
TONE_DISC = 0.07
TONE_FOREHEAD = 0.25
# The rest of the head, away from the face: its filled colour eased to the skin's own by this blur's reach (texels), all
# the way at the back, the scalp and under the jaw, so the neck (the body, in the same skin) meets it without a seam.
EASE_SIGMA = 40
# The older sets are soft (their faces blurred), the newer sharp: each face's fine detail brought towards SHARP_TARGET
# (the contrast of its finest band over the cheeks, the median of the sharp sets), by an unsharp mask of at most SHARP_MOST.
SHARP_TARGET = 0.018
SHARP_MOST = 1.0
# The first reading of skin, on the photo before its light is flattened: what is darker than this share of the cheeks is not
# let into the broad light's estimate (hair, a beard; the deep shadow at a face's sides too, which is shading and not the
# skin's colour, and is then filled as hair is).
RAW_FLOOR = 0.55
# How much of the skin's own colour variation (over its brightness) is kept: the photos' colour casts (a green street
# behind, a graded film look) lie in it as much as the skin's ruddiness does; the eyes and lips keep all of theirs.
TINT_KEEP = 0.6
# A man's beard or moustache is kept in his map, as the average faces kept theirs (their beards' shadow was in the composites;
# the build took nothing out), so the face stays his: taken out, the lower faces of the bearded men came out blank, their
# mouths and jaws gone with the beard. The game's beard cards draw over it when a fighter wears one, and the shader paints
# no stubble of its own over a face with a beard in it (manifest `beard`, photoface.js). Only his lower face is not read
# texel by texel as skin or not (a beard is not skin, but it is his). BEARDED: the men with a beard, a moustache or a heavy
# stubble, read by eye off the sources (ft_lowers.py draws the sheet to read them from: no rule from the photos' brightness
# or colour told them apart from a shadowed lip or chin across the soft and the sharp sets); for a new set, BEARD_DARK
# catches the darkest (the photo under the nose or on the chin darker than this share of the cheeks) until its men are read.
BEARDED = {
    'irish-m1', 'irish-m3', 'russian-m3', 'dutch-m1', 'spanish-m1', 'spanish-m2', 'spanish-m3', 'spanish-m4',
    'afghan-m1', 'afghan-m2', 'afghan-m3', 'afghan-m4', 'iranian-m1', 'iranian-m2', 'iranian-m3', 'iranian-m4',
    'japanese-m2', 'japanese-m3', 'mongolian-m3', 'blackSouthAfrican-m2',
    'ethiopian-m1', 'ethiopian-m2', 'ethiopian-m3', 'ethiopian-m4', 'africanAmerican-m1', 'africanAmerican-m2', 'africanAmerican-m3', 'africanAmerican-m4',
    'mexican-m1', 'mexican-m2', 'mexican-m3', 'mexican-m4', 'puertoRican-m1', 'puertoRican-m2', 'puertoRican-m3', 'puertoRican-m4',
    'graecoRoman-m1', 'graecoRoman-m2', 'graecoRoman-m3', 'graecoRoman-m4', 'jurchen-m1', 'jurchen-m2', 'jurchen-m3', 'jurchen-m4',
}
BEARD_DARK = 0.42
# The face's edge: the outline (the landmarks' oval) feathered over this many texels, inside it, so the photo fades into
# the filled skin and does not stop at a line; and no further round the head than FRONT_REACH (radians of azimuth, the
# feather's start and end): past it the photo's side of the face is foreshortened, shadowed, and often hair.
EDGE_FEATHER = 12
FRONT_REACH = (0.95, 0.7)
# Thin dark lines over skin (strands of hair over a forehead, a pair of glasses' frames): darker than THIN_DARK of a grey
# closing of THIN_SIZE texels (which fills any dark line narrower than it), taken out and filled. Over the forehead and
# temples of every face (where no feature is so thin and dark); over the eyes' band too for the faces in GLASSES (their
# frames: the eyes' openings kept).
THIN_DARK = 0.86
THIN_SIZE = 9
GLASSES = {'filipino-m2', 'korean-m2'}
# The normal map: only what the head model and its base's relief map cannot hold, which is the skin's fine relief: pores,
# fine wrinkles, a lid's crease, the lips' lines, stubble. Heights from the photo's fine luminance alone (darker is
# deeper), two bands of it (their blurs in texels: under 2 mm of skin; the nose's, the brow's and the cheek's shape and
# every broader shade are below them and are left out), no deeper or higher than RELIEF_DEEP millimetres (a lip line
# or a lid's edge is a dark line a millimetre wide, and by its darkness alone would be a trench three millimetres
# deep). TEXEL_MM: a texel of the albedo on the face (a head 58 cm round over the atlas's width).
RELIEF_FINE = (1.2, 3.0)  # the bands' blurs
RELIEF_GAIN = (5.0, 2.5)  # each band's gain (heights in units of two texels)
RELIEF_DEEP = 0.25
TEXEL_MM = 0.57
# The normal map's size: half the albedo's. The relief the photos hold (creases, the lips' lines, the brows' mass) is broader
# than two texels of the albedo even on the close-ups, and the pores are the shader's own tiled map (pores.png); at the
# albedo's size a face's normal map was 120 KB of PNG, at this 33 KB, for no difference seen on a close fighter.
# (768 x 384 since the faces' lids are in it: three quarters of the albedo's size, where it was a half. A lid's crease and
# a forehead's lines are two or three texels of the albedo deep, and at half size were one texel, and gone. The same
# share of the width as of the height: with all the height and half the width every crease came out a level ripple.)
NORMAL_SIZE = (768, 384)
# The eyes' openings are set back by RELIEF_SET millimetres, their own luminance left out of the height (an iris is dark,
# not deep): the step at their edge is the lids' edge. Hair is not relief either: over the brows the map is flat (their
# hairs' darkness would be a ridge or a trench across the brow).
RELIEF_SET = 0.2
# The face's sides (a profile photograph on the atlas, `--sides`): its colour is brought to the front's by the two's skin
# where they overlap (the photographs were graded apart), and it takes over from the front as the front's own edge fades.
# The ear (about `ear`: its middle and its spread, shares of the atlas's width and height: the head model's) is left
# out of the side: no photograph's ear is painted. Round it, from `hair` round the
# head (shares of the width: where the sideburn begins), is where hair falls: skin there is read as strictly as over
# the forehead (UPPER_FLOOR), and a beard is kept as the man's own only this side of it. `feather`: the blur (texels:
# a centimetre and a half, so the join is some four centimetres wide) of the front's edge where the side takes over. `flat`:
# the blur (texels: three or four millimetres) over which the side's own light is taken out; `tint`: the share kept of the
# side's own colouring about its middle colour.
SIDES = {'ear': (0.272, 0.575, 0.035, 0.11), 'hair': (0.17, 0.21), 'feather': 24, 'flat': 6, 'tint': 0.3, 'floor': 0.6}
# Where no photograph shows the head (the scalp, the back, under the jaw; a side with no profile), the skin carried on is
# given the face's own grain: the fine luminance of its cheeks (a patch of `patch` texels under each eye, less a blur of
# `sigma`), laid edge to mirrored edge so it has no seam, at `gain`.
GRAIN = {'patch': 44, 'sigma': 2.0, 'gain': 1.0}
# The light the photographs share (`--shade`): they are all lit softly from the front, so after each face's own light
# is flattened every skin is still darker down the nose's sides, in the sockets and under the lip by about the same
# amount, and the head model, lit in the game, shades the same places again (a second, painted nose beside the lit
# one). The middle face's skin lightness (the median over the faces of each texel's, over a blur of `sigma` texels
# of skin alone, a texel that `least` of the faces show as skin) is divided out, `share` of it.
COMMON = {'sigma': 4.0, 'share': 0.9, 'least': 0.2, 'size': (512, 256)}

YY, XX = np.mgrid[0:H, 0:W].astype(float)
CX, E = W / 2, U_EYE * W
ER, MR, CR = R_EYE * H, R_MOUTH * H, R_CHIN * H

# MediaPipe face-mesh indices.
FACE_OVAL = [10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379, 378, 400, 377, 152, 148, 176, 149, 150, 136, 172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109]
LIPS = [61, 146, 91, 181, 84, 17, 314, 405, 321, 375, 291, 409, 270, 269, 267, 0, 37, 39, 40, 185]
EYES = ([33, 7, 163, 144, 145, 153, 154, 155, 133, 173, 157, 158, 159, 160, 161, 246], [263, 249, 390, 373, 374, 380, 381, 382, 362, 398, 384, 385, 386, 387, 388, 466])
BROWS = ([70, 63, 105, 66, 107, 55, 65, 52, 53, 46], [300, 293, 334, 296, 336, 285, 295, 282, 283, 276])
NOSTRILS = [98, 97, 2, 326, 327, 294, 278, 344, 440, 275, 4, 45, 220, 115, 48, 64]
BROW_MID = ([105, 66, 52, 65], [334, 296, 282, 295])
IRIS = (468, 473)
# (the lips' inner edge: what is inside it is the mouth's inside)
MOUTH = [78, 95, 88, 178, 87, 14, 317, 402, 318, 324, 308, 415, 310, 311, 312, 13, 82, 81, 80, 191]


def smoothstep(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def lum(img):
    return img[..., 0] * 0.3 + img[..., 1] * 0.59 + img[..., 2] * 0.11


def blur(img, sigma):
    """A Gaussian blur, wrapping round the head (u) and clamped top and bottom."""
    if img.ndim == 3:
        return np.stack([blur(img[..., c], sigma) for c in range(img.shape[2])], axis=2)
    return gaussian_filter(img, sigma, mode=('nearest', 'wrap'))


def gauss(x, y, sx, sy):
    return np.exp(-(((XX - x) / sx) ** 2 + ((YY - y) / sy) ** 2) / 2)


def tent(x, left, peak, right):
    return np.clip(np.minimum((x - left) / (peak - left), (right - x) / (right - peak)), 0, 1)


def levelled(points):
    """The landmarks turned about the eyes' middle so the eyes are level: (points, centre, angle)."""
    a, b = points[IRIS[0], :2], points[IRIS[1], :2]
    angle = np.arctan2(b[1] - a[1], b[0] - a[0])
    centre = (a + b) / 2
    c, s = np.cos(-angle), np.sin(-angle)
    rel = points[:, :2] - centre
    return np.stack([centre[0] + rel[:, 0] * c - rel[:, 1] * s, centre[1] + rel[:, 0] * s + rel[:, 1] * c], axis=1), centre, angle


def marks_of(p):
    """The projection's marks from levelled landmarks: eyes, brow row, nostril row, lip line, the wings' and corners' reach."""
    eyes = (tuple(p[IRIS[0]]), tuple(p[IRIS[1]]))
    cx = (p[IRIS[0], 0] + p[IRIS[1], 0]) / 2
    return {
        'eyes': eyes,
        'brow': float(np.mean([p[i, 1] for side in BROW_MID for i in side])),
        'nose': float((p[98, 1] + p[327, 1]) / 2),
        'wing': float((p[294, 0] - p[64, 0]) / 2),
        'mouth': float((p[13, 1] + p[14, 1]) / 2),
        'corner': float((p[291, 0] - p[61, 0]) / 2),
        'cx': float(cx),
    }


def project(front, points):
    """Where each atlas texel is in the photo, seen from the front: (xx, yy), how squarely each texel faces the front and
    the azimuth of each column. `front`: the head's front view (fronts.py: `xy`, `facing`, `marks`); `points`: the
    photo's landmarks."""
    middle, span = points[:468].mean(axis=0), float(np.hypot(*(points[IRIS[1]] - points[IRIS[0]])))
    held = np.setdiff1d(np.arange(468), [i for i in EYE_RINGS if i not in EYE_CORNERS])
    warp = RBFInterpolator(front['marks'][held].astype(float), (points[held] - middle) / span, kernel='thin_plate_spline', smoothing=WARP_SMOOTH)
    h, w = front['xy'].shape[:2]
    at = warp(front['xy'].reshape(-1, 2).astype(float)).reshape(h, w, 2) * span + middle
    full = lambda image: np.asarray(Image.fromarray(image.astype(np.float32), mode='F').resize((W, H), Image.BILINEAR))
    az = ((np.arange(W) + 0.5) / W - 0.5) * 2 * np.pi
    return full(at[..., 0]), full(at[..., 1]), full(front['facing']), az


def polygon_mask(shape, polys):
    canvas = Image.new('L', (shape[1], shape[0]), 0)
    draw = ImageDraw.Draw(canvas)
    for poly in polys:
        draw.polygon([tuple(map(float, q)) for q in poly], fill=255)
    return np.asarray(canvas, dtype=np.float32) / 255


def sample(img, xx, yy):
    if img.ndim == 3:
        return np.stack([map_coordinates(img[..., c], [yy, xx], order=1, mode='nearest') for c in range(img.shape[2])], axis=2)
    return map_coordinates(img, [yy, xx], order=1, mode='constant', cval=0.0)


def chroma(img):
    eps = 1e-3
    return np.stack([np.log(img[..., 0] + eps) - np.log(img[..., 1] + eps), np.log(img[..., 2] + eps) - np.log(img[..., 1] + eps)], axis=-1)


def fill_from(img, keep, sigmas=(3, 6, 12, 24, 48, 96)):
    """Each texel outside `keep` (0..1) filled from the kept ones nearest it: the finest blur of the kept that reaches it."""
    out = np.zeros_like(img)
    done = np.zeros(keep.shape)
    for sigma in sigmas:
        weight = blur(keep, sigma)
        est = blur(img * keep[..., None], sigma) / np.maximum(weight, 1e-6)[..., None]
        take = np.clip(weight / 0.08, 0, 1) * (1 - done)
        out += est * take[..., None]
        done += take
    rest = 1 - done
    if rest.max() > 0:
        mean = (img * keep[..., None]).sum((0, 1)) / max(keep.sum(), 1e-6)
        out += mean * rest[..., None]
    return img * keep[..., None] + out * (1 - keep[..., None])


def under_brow(img, ref, eye_open):
    """The shade between brow and eye divided out over a narrow blur (UNDER_BROW), the brow's hair and the eyes kept."""
    spec = UNDER_BROW
    top, bottom = (R_BROW + spec['gap']) * H, ER - spec['lid'] * 0.013 * H
    vertical = smoothstep(top - 1.0, top + 2.0, YY) * smoothstep(bottom + 1.0, bottom - 2.0, YY)
    across = np.maximum.reduce([np.exp(-(((XX - (CX + side * E)) / (spec['across'] * W)) ** 2)) for side in (-1, 1)])
    m = vertical * across * (1 - np.clip(blur(eye_open, 1.0) * 2, 0, 1))
    lo = blur(lum(img), spec['sigma'])
    gain = np.clip((ref / np.maximum(lo, 1e-3)) ** DELIGHT, *DELIGHT_RANGE)
    return img * (1 + (gain - 1) * m)[..., None]


def cheeks_of(entry):
    """The cheeks' colour in a photo as it is: the median of a disc on each cheek (landmarks 205, 425) a sixth of the eyes' spacing across."""
    p = np.array(entry['points'])
    img = np.asarray(Image.open(entry['source']).convert('RGB'), dtype=np.float32) / 255
    r = max(2, int(np.hypot(*(p[473, :2] - p[468, :2])) / 6))
    values = []
    for i in (205, 425):
        x, y = p[i, :2].astype(int)
        values.append(img[y - r:y + r + 1, x - r:x + r + 1].reshape(-1, 3))
    return np.median(np.concatenate(values), axis=0)


def source_for(fid, marks_all, closeups):
    """The photo and landmarks a face is made from: its master close-up if it has one, else its grid cell."""
    key = f'{fid}@close' if f'{fid}@close' in marks_all and fid in closeups else fid
    return marks_all[key], key != fid


def build(fid, entry, closeup, out):
    pts = np.array(entry['points'])
    img = np.asarray(Image.open(entry['source']).convert('RGB'), dtype=np.float32) / 255
    flat_pts, centre, angle = levelled(pts)
    mark = marks_of(flat_pts)
    # (The nose's wings where the photo has them, not where the detector's lean to an average nose puts them: ft_wings.py.)
    sx, sy, facing, az = project(np.load(entry['front']), widened(pts[:, :2], wing_ratio(lum(img), pts)))
    # Keep to the face's own cell (the grids' neighbours, the sheets' gutters).
    x0, y0, x1, y1 = entry['box']
    inside = ((sx > x0 + 1) & (sx < x1 - 2) & (sy > y0 + 1) & (sy < y1 - 2)).astype(np.float32)
    face = sample(img, sx, sy)
    # Regions from the landmarks, drawn in the photo, carried to the atlas.
    P = pts[:, :2]
    oval = sample(polygon_mask(img.shape, [P[FACE_OVAL]]), sx, sy)
    protect = sample(polygon_mask(img.shape, [P[EYES[0]], P[EYES[1]], P[BROWS[0]], P[BROWS[1]], P[LIPS]]), sx, sy)
    nostrils = sample(polygon_mask(img.shape, [P[NOSTRILS]]), sx, sy)
    # The face's front only (the photo's foreshortened sides are not used), and nothing past its cell.
    front = smoothstep(*FRONT_REACH, np.abs(az))[None, :] * smoothstep(*FACING, facing) * inside
    oval = smoothstep(0.7, 1.0, blur(oval, EDGE_FEATHER)) * front
    # The face's sides: a profile photograph already on the atlas (SIDES), where there is one: brought to the front's colour
    # by the two's skin where they overlap, and laid where the front's own edge has faded. `cover`: all a photograph shows.
    cover = oval
    sides = entry.get('sides')
    if sides and os.path.exists(sides):
        given = np.asarray(Image.open(sides).convert('RGBA').resize((W, H), Image.LANCZOS), dtype=np.float32) / 255
        side_rgb, side_on = given[..., :3], smoothstep(0.5, 1.0, given[..., 3])
        # Not the ear (SIDES.ear): a photograph's ear, laid through a fitted head whose ear is a millimetre or five from the
        # model's, paints its rim and its hollows beside the model's ear, on the cheek. The model's ear takes the face's
        # skin, and its shape is the base's relief map's.
        u0, r0, du, dr = SIDES['ear']
        side_on = side_on * (1 - np.clip(2 * np.maximum.reduce([gauss(CX + side * u0 * W, r0 * H, du * W, dr * H) for side in (-1, 1)]), 0, 1))
        # What of the side is skin is read now, off the profile as it is (by its own lit skin's colour and SIDES.floor of
        # its brightness): once its light is flattened and its colouring drawn in, below, hair is as light and as
        # skin-coloured as skin and would be laid as skin (a woman's hair came out as pale waves down her temple).
        shown = side_on > 0.5
        if shown.any():
            lit = side_rgb[shown][lum(side_rgb)[shown] >= np.median(lum(side_rgb)[shown])]; own = np.median(lit, axis=0)
            apart = np.linalg.norm(chroma(np.clip(side_rgb, 1e-3, 1)) - chroma(own[None, None])[0, 0], axis=-1)
            is_skin = smoothstep(SKIN_CHROMA * 1.3, SKIN_CHROMA * 0.8, apart) * smoothstep(SIDES['floor'] - 0.08, SIDES['floor'] + 0.05, lum(side_rgb) / max(float(lum(own[None])[0]), 1e-3))
            side_on = side_on * np.minimum(is_skin, blur(is_skin, 2.0) * 1.2)
        # Only the side's skin, not its light (SIDES.flat): a profile is lit from its own front, and its shade behind the
        # cheekbone, under the sideburn and in the ear's hollows was painted on a head that shades those places itself,
        # a hand's breadth of folds and a dark patch from the cheek to the ear. Its lightness over a blur is divided out
        # (over what the profile shows alone), so the skin's colour, its stubble and its grain are what is laid.
        soft = blur(lum(side_rgb) * side_on, SIDES['flat']) / np.maximum(blur(side_on, SIDES['flat']), 1e-3)
        level = float(np.median(lum(side_rgb)[side_on > 0.5])) if (side_on > 0.5).any() else 1.0
        side_rgb = side_rgb * (level / np.maximum(soft, 0.25 * level))[..., None]
        # (And little of its own colouring, SIDES.tint: a profile's flushed cheek, laid at the head's side, is a pink patch on the jaw.)
        if (side_on > 0.5).any():
            light = np.maximum(lum(side_rgb), 1e-3)[..., None]; hue = side_rgb / light; middle_hue = np.median(hue[side_on > 0.5], axis=0)
            side_rgb = light * (middle_hue + (hue - middle_hue) * SIDES['tint'])
        both = (oval > 0.5) & (side_on > 0.5) & (np.abs(XX - CX) > 1.2 * E)
        if both.sum() > 200:
            bright = lambda image: image[both][lum(image)[both] >= np.median(lum(image)[both])]
            side_rgb = side_rgb * (np.median(bright(face), axis=0) / np.maximum(np.median(bright(side_rgb), axis=0), 1e-3))
        # (Over a broad feather, SIDES.feather: the two photographs differ in light, and a narrow join shows as an edge down the cheek.)
        take = side_on * (1 - smoothstep(0.35, 0.95, blur(oval, SIDES['feather'])))
        face = face * (1 - take[..., None]) + side_rgb * take[..., None]
        cover = np.maximum(oval, side_on)
    protect = np.clip(blur(protect, 1.5) * 1.6, 0, 1)
    # (The nostrils, dark as hair, kept: the nose's lower part, about the nostrils' row.)
    protect = np.maximum(protect, np.clip(blur(nostrils, 1.0) * 1.3, 0, 1) * smoothstep(R_NOSE * H - 0.04 * H, R_NOSE * H - 0.015 * H, YY))
    # The skin: the cheeks under the eyes and the nose's bridge (no fringe, beard or scarf reaches them), and the forehead's
    # middle where it is the cheeks' colour (not a fringe).
    patches = np.maximum.reduce([gauss(CX + s * E, ER + 0.42 * (MR - ER), 0.022 * W, 0.03 * H) for s in (-1, 1)] + [gauss(CX, ER + 0.05 * H, 0.012 * W, 0.04 * H)]) > 0.5
    patches &= inside > 0.5
    skin = np.median(face[patches], axis=0)
    forehead = (gauss(CX, R_BROW * H - 0.06 * H, 0.04 * W, 0.025 * H) > 0.5) & (inside > 0.5)
    forehead &= np.linalg.norm(chroma(np.clip(face, 1e-3, 1)) - chroma(skin[None, None])[0, 0], axis=-1) < SKIN_CHROMA * 0.6
    forehead &= np.abs(lum(face) / float(lum(skin[None, None])[0, 0]) - 1) < 0.25
    if forehead.sum() > 20:
        skin = np.median(np.concatenate([face[patches], face[forehead]]), axis=0)
    ref = float(lum(skin[None, None])[0, 0])
    c0 = chroma(skin[None, None])[0, 0]

    def skin_of(image, floor):
        """How like the cheeks' skin each texel is (0..1): its colour within SKIN_CHROMA, its brightness over `floor` of theirs."""
        dc = np.linalg.norm(chroma(np.clip(image, 1e-3, 1)) - c0, axis=-1)
        level = lum(image) / ref
        return smoothstep(SKIN_CHROMA * 1.3, SKIN_CHROMA * 0.8, dc) * smoothstep(floor - 0.08, floor + 0.05, level) * smoothstep(SKIN_LEVEL[1] + 0.2, SKIN_LEVEL[1], level)
    # The person's own tone, which is what the head and the body are in the end: the photo's skin on the two cheeks and the
    # forehead's middle (landmarks 205, 425 and 151, a disc of TONE_DISC of the eyes' span each; the forehead unless it is
    # darker than the cheeks by TONE_FOREHEAD: a fringe). Not the patches above, which take in the nose's bridge
    # and the cheeks' lit tops and are only what the light is flattened to: a head in their colour was lighter than its
    # photograph, a woman's by a clear step.
    reach = max(2, int(np.hypot(*(pts[263, :2] - pts[33, :2])) * TONE_DISC))
    discs = [np.median(img[int(y) - reach:int(y) + reach + 1, int(x) - reach:int(x) + reach + 1].reshape(-1, 3), axis=0) for x, y in pts[[205, 425, 151], :2]]
    cheeks = np.mean(discs[:2], axis=0)
    own_tone = np.mean(discs, axis=0) if float(lum(discs[2][None])[0]) / max(float(lum(cheeks[None])[0]), 1e-3) > 1 - TONE_FOREHEAD else cheeks
    # The light flattened over the skin alone (a first, loose reading of it on the photo as it is: RAW_FLOOR), so hair or a
    # beard is not lifted by its own darkness into reading as skin.
    raw_skin = skin_of(face, RAW_FLOOR) * cover
    broad = blur(lum(face) * raw_skin, DELIGHT_SIGMA) / np.maximum(blur(raw_skin, DELIGHT_SIGMA), 1e-3)
    gain = np.clip((ref / np.maximum(broad, 1e-3)) ** DELIGHT, *DELIGHT_RANGE)
    flat = face * gain[..., None]
    # The cheeks' sides again, over a narrower blur (SIDE_DELIGHT): the shade under a cheekbone and down the face's sides is
    # narrower than the broad light's blur, and the head model's own cheeks shade it there again.
    side = smoothstep(1.0 * E, 1.8 * E, np.abs(XX - CX)) * (1 - protect) * cover
    lf = lum(flat)
    # (Over what is skin by colour, however dark: the shade itself is what is lifted.)
    shaded = skin_of(face, SIDE_DELIGHT[2]) * cover
    narrow = blur(lf * shaded, SIDE_DELIGHT[0]) / np.maximum(blur(shaded, SIDE_DELIGHT[0]), 1e-3)
    lift = np.clip((ref / np.maximum(narrow, 1e-3)) ** SIDE_DELIGHT[1], *DELIGHT_RANGE)
    flat = flat * (1 + (lift - 1) * side)[..., None]
    # Light from one side: what of the face's shading the face's mirror image has not (the atlas is symmetric about its middle
    # column), over a blur of ASYM_SIGMA texels, divided out: a side light's dark wedge down one side of the nose, one cheek
    # darker than the other. The face's own features are (near enough) symmetric and stay; its fine asymmetries (a mole, a
    # crease) are finer than the blur and stay too.
    lo = blur(lum(flat) * cover + ref * (1 - cover), ASYM_SIGMA)
    flat = flat * np.clip(np.sqrt(lo[:, ::-1] / np.maximum(lo, 1e-3)), *ASYM_RANGE)[..., None]
    # The bags under the eyes (UNDER_EYE).
    eye_open = sample(polygon_mask(img.shape, [P[EYES[0]], P[EYES[1]]]), sx, sy)
    spec = UNDER_EYE
    below = np.maximum.reduce([gauss(CX + side_ * E, ER + spec['drop'] * H, spec['reach'][0] * W, spec['reach'][1] * H) for side_ in (-1, 1)]) * oval * (1 - np.clip(blur(eye_open, 1.0) * 2, 0, 1))
    light = np.maximum(lum(flat), 1e-3)
    flat = flat * ((blur(light, spec['band'][1]) / np.maximum(blur(light, spec['band'][0]), 1e-3)) ** (spec['share'] * below))[..., None]
    # Nothing of the mouth's inside: where a photo's lips are parted, the dark between them and the teeth's edge are painted
    # over with the lips' own colour from either side (the head model's mouth is shut, and its lips meet on that line).
    inside_mouth = np.clip(blur(sample(polygon_mask(img.shape, [P[MOUTH]]), sx, sy), 1.0) * 2.0, 0, 1)
    if inside_mouth.max() > 0.2:
        flat = fill_from(flat, 1 - inside_mouth, sigmas=(2, 4, 8))
    # The upper lip's shade (LIP_EVEN): under a light from above it faces down and is photographed dark, a band over the mouth
    # that the head model, lit again, darkens once more. Its lightness is brought towards the two lips' together.
    lips_now = sample(polygon_mask(img.shape, [P[LIPS]]), sx, sy) * (1 - inside_mouth)
    upper_lip, lower_lip = lips_now * (YY < MR), lips_now * (YY >= MR)
    if upper_lip.sum() > 30 and lower_lip.sum() > 30:
        light = lum(flat); upper_level = float((light * upper_lip).sum() / upper_lip.sum()); both = float((light * lips_now).sum() / lips_now.sum())
        flat = flat * (1 + (min(LIP_EVEN['most'], (both / max(upper_level, 1e-3)) ** LIP_EVEN['share']) - 1) * np.clip(blur(upper_lip, 1.0), 0, 1))[..., None]
    # A lock of hair's shadow on the forehead (FOREHEAD_TOL): the mirror image's skin.
    over_brows = smoothstep(R_BROW * H - 0.02 * H, R_BROW * H - 0.045 * H, YY) * oval * oval[:, ::-1]
    soft = blur(lum(flat), 2.0)
    shadowed = smoothstep(FOREHEAD_TOL, FOREHEAD_TOL - 0.08, soft / np.maximum(soft[:, ::-1], 1e-3)) * over_brows
    shadowed = np.clip(blur(shadowed, 3.0) * 1.5, 0, 1)[..., None]
    flat = flat * (1 - shadowed) + flat[:, ::-1] * shadowed
    # The strip between the brow and the eye, where the photographed shade under the brow lies (UNDER_BROW).
    flat = under_brow(flat, ref, eye_open)
    # The eye sockets' and the nose's sides' shading (the head model's sockets and nose shade themselves: a painted shadow
    # beside the lit nose is a second nose), lifted over a narrow blur (SHADE_LIFT), the eyes' openings, brows and nostrils
    # kept as they are.
    brows_m = sample(polygon_mask(img.shape, [P[BROWS[0]], P[BROWS[1]]]), sx, sy)
    sockets = np.maximum.reduce([np.exp(-(((XX - (CX + side * E)) / (SHADE_LIFT['socket'][0] * W)) ** 2 + ((YY - ER) / (SHADE_LIFT['socket'][1] * H)) ** 2)) for side in (-1, 1)])
    bridge = smoothstep(SHADE_LIFT['nose'] * W, 0.6 * SHADE_LIFT['nose'] * W, np.abs(XX - CX)) * smoothstep(ER - 0.01 * H, ER + 0.02 * H, YY) * smoothstep(R_NOSE * H - 0.005 * H, R_NOSE * H - 0.03 * H, YY)
    keep_out = np.clip(blur(np.maximum.reduce([eye_open, brows_m, nostrils]), 1.5) * 2.5, 0, 1)
    region = np.clip(np.maximum(sockets, bridge), 0, 1) * (1 - keep_out) * oval
    near_lum = blur(lum(flat) * (1 - keep_out) + ref * keep_out, SHADE_LIFT['sigma'])
    lift = np.clip((ref / np.maximum(near_lum, 1e-3)) ** DELIGHT, *SHADE_LIFT['range'])
    flat = flat * (1 + (lift - 1) * region * SHADE_LIFT['share'])[..., None]
    # The light the photographs share (COMMON): this face's skin lightness, for the middle face's to be found from (the first
    # pass), and the middle face's divided out (the second).
    # (Over the front alone: at the sides the middle face's darkness is its hair's.)
    plain_skin = skin_of(flat, RAW_FLOOR) * oval * (1 - keep_out)
    small = lambda image: np.asarray(Image.fromarray(image.astype(np.float32), mode='F').resize(COMMON['size'], Image.BOX))
    tone = (small(blur(np.log(np.maximum(lum(flat), 1e-3) / ref) * plain_skin, COMMON['sigma'])), small(blur(plain_skin, COMMON['sigma'])))
    if entry.get('shade') is not None:
        shade = np.asarray(Image.fromarray(entry['shade'].astype(np.float32), mode='F').resize((W, H), Image.BILINEAR))
        flat = flat * np.exp(-COMMON['share'] * shade * (1 - keep_out) * oval)[..., None]
    lower = smoothstep(R_NOSE * H - 0.01 * H, R_NOSE * H + 0.02 * H, YY) if entry['sex'] == 'male' else np.zeros((H, W))
    # (Over the forehead and temples, where hair falls, held to a narrower band: UPPER_FLOOR.)
    upper = np.clip(smoothstep(R_BROW * H - 0.015 * H, R_BROW * H - 0.04 * H, YY) + smoothstep(1.35 * E, 1.7 * E, np.abs(XX - CX)) * (YY < R_EYE * H + 0.02 * H), 0, 1)
    # (And round the ear, where the sides' hair is: SIDES.)
    past_face = smoothstep(SIDES['hair'][0] * W, SIDES['hair'][1] * W, np.abs(XX - CX))
    upper = np.clip(upper + past_face, 0, 1)
    skinlike = skin_of(flat, SKIN_LEVEL[0] + (UPPER_FLOOR - SKIN_LEVEL[0]) * upper)
    # (Thin dark lines: strands of hair, glasses' frames.)
    thin_zone = smoothstep(R_BROW * H - 0.02 * H, R_BROW * H - 0.045 * H, YY) + smoothstep(0.6 * U_EAR * W, 0.8 * U_EAR * W, np.abs(XX - CX)) * (YY < R_NOSE * H)
    if entry.get('id') in GLASSES:
        thin_zone = thin_zone + (YY < R_NOSE * H) * (1 - np.clip(blur(sample(polygon_mask(img.shape, [P[EYES[0]], P[EYES[1]]]), sx, sy), 1.0) * 2, 0, 1))
    lf = lum(flat)
    thin = (lf < grey_closing(lf, size=(THIN_SIZE, THIN_SIZE)) * THIN_DARK).astype(np.float32) * np.clip(thin_zone, 0, 1)
    skinlike = skinlike * (1 - np.clip(blur(thin, 1.2) * 2.5, 0, 1))
    skinlike = np.minimum(skinlike, blur(skinlike, 1.5) * 1.2)
    # (The lips a little inside their outline: a moustache sits on the upper lip's edge.)
    lips_raw = sample(polygon_mask(img.shape, [P[LIPS]]), sx, sy)
    lips = smoothstep(0.75, 0.95, blur(lips_raw, 1.5))
    keep_protect = np.maximum(protect * (1 - lower), lips * lower)
    # A beard or moustache: the photo's own brightness under the nose (over the lip) and on the chin (under it), against the
    # cheeks', the darker of the two.
    near_mid = np.abs(XX - CX) < 0.9 * U_CORNER * W
    upper_band = near_mid & (YY > R_NOSE * H + 0.025 * H) & (YY < R_MOUTH * H - 0.02 * H) & (lips_raw < 0.1)
    chin_band = near_mid & (YY > R_MOUTH * H + 0.05 * H) & (YY < R_CHIN * H - 0.02 * H)
    bands = [band & (inside > 0) for band in (upper_band, chin_band)]
    shade = [float(np.median(lum(face)[band])) / ref if band.any() else 1.0 for band in bands]
    beardiness = 1 - min(shade)
    bearded = entry['sex'] == 'male' and (entry.get('id') in BEARDED or min(shade) < BEARD_DARK)
    if bearded:
        # (His lower face kept as the photo has it, beard and all: not read texel by texel as skin or not.)
        # (This side of the ear, and nothing lighter than skin: a collar under the jaw is not his beard.)
        dim = smoothstep(SKIN_LEVEL[1] + 0.2, SKIN_LEVEL[1], lum(flat) / ref)
        skinlike = np.maximum(skinlike, smoothstep(0.2, 0.8, blur(lower * (YY < R_CHIN * H + 0.01 * H) * (1 - past_face), 4)) * dim)
    else:
        # (A clean-shaven man's lips kept whole, as a woman's.)
        keep_protect = np.maximum(keep_protect, protect * lower)
    keep = cover * np.clip(np.maximum(skinlike, keep_protect), 0, 1)
    keep = np.minimum(keep, blur(keep, 2.0) * 1.15)
    keep = np.minimum(keep, blur(keep, 4.0) * 1.3)
    # The skin itself (the manifest's, which the body wears, and what the rest of the head is eased to) is the person's
    # tone, and the face's skin as it now is, its light flattened, is brought to it by its middle, so head and neck
    # are one colour. (A beard is not skin: his lower face is left out.)
    sure = (keep > 0.8) & (protect < 0.1) & (oval > 0.8) & ((lower < 0.5) | (not bearded))
    if sure.sum() > 500:
        flat = flat * (own_tone / np.maximum(np.median(flat[sure], axis=0), 1e-3))
    skin = own_tone
    # (The rest of the head is that skin, the manifest's and the body's: the neck meets it.)
    # Past the face: its colours carried out from its sure skin by ever wider blurs (a smooth continuation, not its rim's),
    # the photo faded into them over the feathered edge.
    # (Never from the lips, eyes or brows: they are not the skin to carry on.)
    filled = fill_from(flat, smoothstep(0.85, 1.0, keep) * (1 - np.clip(blur(np.maximum(lips, protect), 3) * 2, 0, 1)), sigmas=(6, 12, 24, 48, 96))
    albedo = flat * keep[..., None] + filled * (1 - keep[..., None])
    # Further from the face, eased to the skin itself (the back, the scalp, under the jaw), exactly skin at the neck.
    reach = blur(keep, EASE_SIGMA)
    near = np.clip(reach / 0.3, 0, 1)
    neck = smoothstep(CR - NECK_FADE * H, CR - 0.002 * H, YY)
    toward = near * (1 - neck)
    albedo = albedo * toward[..., None] + skin * (1 - toward[..., None])
    # The skin carried on has the face's own grain (GRAIN), fading out down the neck (the body's skin has its own).
    fine = lum(flat) / ref - blur(lum(flat) / ref, GRAIN['sigma'])
    size = GRAIN['patch']
    tiles = []
    for side_ in (-1, 1):
        x, y = int(CX + side_ * E - size / 2), int(ER + 0.42 * (MR - ER) - size / 4)
        patch = fine[y:y + size, x:x + size]
        tile = np.block([[patch, patch[:, ::-1]], [patch[::-1], patch[::-1, ::-1]]])
        tiles.append(np.tile(tile, (H // (2 * size) + 1, W // (2 * size) + 1))[:H, :W])
    # (The two cheeks' tiles a third of a tile apart, so neither's repeat shows.)
    grain = (tiles[0] + np.roll(tiles[1], (2 * size // 3, 2 * size // 3), axis=(0, 1))) / np.sqrt(2)
    albedo = albedo * (1 + GRAIN['gain'] * grain * (1 - keep) * (1 - neck))[..., None]
    # Sharpness evened out between the soft older sets and the sharp newer ones.
    l = lum(albedo)
    face_area = (keep > 0.8) & (protect < 0.1)
    detail = float(np.std((l - gaussian_filter(l, 1.0))[face_area]) / max(ref, 1e-3))
    amount = float(np.clip(SHARP_TARGET / max(detail, 1e-4) - 1, 0, SHARP_MOST))
    if amount > 0:
        albedo = albedo + (albedo - blur(albedo, 1.2)) * amount * keep[..., None]
    rel = albedo / skin
    # Kept to a skin's range: no blue sheen or background bled in, no blown highlights (but the eyes' whites).
    eyes = sample(polygon_mask(img.shape, [P[EYES[0]], P[EYES[1]]]), sx, sy)
    level = np.clip(lum(rel), 0.25, 1.15 + 0.9 * eyes)
    tint = np.clip(rel / np.maximum(lum(rel), 1e-3)[..., None], [0.85, 0.85, 0.6], [1.3, 1.08, 1.05])
    own = np.clip(np.maximum(protect, eyes), 0, 1)[..., None]
    tint = tint * own + (1 + (tint - 1) * TINT_KEEP) * (1 - own)
    rel = tint * level[..., None] * NEUTRAL
    # The normal map: the skin's fine relief from the photo's fine luminance (RELIEF_*), flat over the brows, capped, the eyes'
    # openings smooth and set back.
    lr = lum(rel) / NEUTRAL
    unit = 2 * TEXEL_MM
    brows_flat = 1 - np.clip(blur(sample(polygon_mask(img.shape, [P[BROWS[0]], P[BROWS[1]]]), sx, sy), 1.5) * 1.5, 0, 1)
    # (Over the front photograph alone: at the join with the profile's side and over the ear the two photographs' edges, a
    # beard's stubble and the ear's own shade came out as ridges and folds from the cheekbone to the jaw.)
    height = sum((lr - blur(lr, sigma)) * gain for sigma, gain in zip(RELIEF_FINE, RELIEF_GAIN)) * np.minimum(keep, oval) * brows_flat
    height = np.tanh(height * unit / RELIEF_DEEP) * RELIEF_DEEP / unit
    opening = np.clip(blur(eyes, 1.0) * 1.5, 0, 1)
    height = height * (1 - opening) - RELIEF_SET / unit * opening
    height = np.asarray(Image.fromarray(height.astype(np.float32), mode='F').resize(NORMAL_SIZE, Image.BOX))
    gy, gx = np.gradient(height)
    # (Slopes over two texels of the albedo, as the gains above were set, whatever the map's own size.)
    gx, gy = gx * 2 * NORMAL_SIZE[0] / W, gy * 2 * NORMAL_SIZE[1] / H
    nrm = np.stack([-gx, gy, np.ones_like(height)], axis=2)
    nrm /= np.linalg.norm(nrm, axis=2, keepdims=True)
    Image.fromarray((np.clip(rel, 0, 1) * 255 + 0.5).astype(np.uint8)).save(f'{out}/{fid}-albedo.jpg', quality=JPEG_QUALITY, optimize=True, progressive=True)
    # (Its blue is not the normal's third part, which the shader does not read on the head model: it is where the eye is open,
    # dark there, for the shader to light the eye as an eye: photoface.js PHOTO_FACES.eye.)
    packed = nrm * 0.5 + 0.5
    packed[..., 2] = 1 - np.asarray(Image.fromarray(opening.astype(np.float32), mode='F').resize(NORMAL_SIZE, Image.BOX))
    Image.fromarray((packed * 255 + 0.5).astype(np.uint8)).save(f'{out}/{fid}-normal.jpg', quality=NORMAL_QUALITY, subsampling=0, optimize=True)
    thumb = Image.fromarray((np.clip(rel, 0, 1) * 255 + 0.5).astype(np.uint8)).resize((32, 16), Image.BOX)
    # The hair's colour: the darker half of a band over the forehead (part background: capped, as the average faces' was).
    ey = (mark['eyes'][0][1] + mark['eyes'][1][1]) / 2
    span = mark['mouth'] - ey
    half = (mark['eyes'][1][0] - mark['eyes'][0][0]) / 2
    hy0, hy1 = int(max(y0, P[10, 1] - 0.9 * span)), int(max(y0 + 2, P[10, 1] - 0.15 * span))
    band = img[hy0:hy1, int(max(x0, P[10, 0] - 1.2 * half)):int(min(x1, P[10, 0] + 1.2 * half))].reshape(-1, 3)
    hair = np.median(band[lum(band) <= np.median(lum(band))], axis=0) * 0.85 if len(band) > 10 else np.array([0.1, 0.08, 0.07])
    warm = hair[0] - hair[2] > 0.06
    cap = 0.6 * ref if warm else 0.12
    hair = hair * min(1.0, cap / max(1e-3, float(lum(hair[None, None])[0, 0])))
    # A close-up's colour is its grid photo's (the master sheets were graded apart from the grids): the skin scaled, channel by
    # channel, by the two photos' cheeks.
    if entry.get('grid'):
        skin = skin * cheeks_of(entry['grid']) / np.maximum(cheeks_of(entry), 1e-3)
    # (The skin is the photo's own, whatever its hue: it was once held to a range of hues and saturations to undo a photo's
    # grading, which moved a pale, little-saturated skin off its photograph's by a visible step.)
    hexed = lambda c: '#%02x%02x%02x' % tuple(int(round(min(1, max(0, v)) * 255)) for v in c)
    ipd = mark['eyes'][1][0] - mark['eyes'][0][0]
    return {'sex': entry['sex'], 'set': entry['set'], 'slot': entry.get('slot'), 'closeup': closeup, 'skin': hexed(skin), 'hair': hexed(hair),
            'tone': tone, 'measured': {'noseWidth': float(2 * mark['wing'] / ipd)}, 'sharpen': round(amount, 2), 'detail': round(detail, 4), 'beardiness': round(beardiness, 2), 'beard': bool(bearded),
            'thumb': base64.b64encode(np.asarray(thumb).tobytes()).decode()}


JPEG_QUALITY = 85  # (of the albedo: 90 doubled the bytes for no difference seen on a close fighter)
# The normal map is a JPEG too, every channel at full size (its two slopes are its red and green: halved as a picture's
# colour is, they blur into each other): a fifth of the PNG's bytes, and its error (a unit or two of 255) is under the
# photo's own grain.
NORMAL_QUALITY = 90


def gauss_full(x, y, sx, sy):
    return np.exp(-(((XX - x) / sx) ** 2 + ((YY - y) / sy) ** 2) / 2)


def roughness():
    """Shared by every face: satin skin, an oily T-zone and lips, wet eyes (a glint)."""
    cx, e, er, mr, cr = CX, E, ER, MR, CR
    rough = np.full((H, W), 0.62)
    tzone = np.maximum.reduce([gauss_full(cx, er - 1.3 * e, 1.1 * e, 0.6 * e), gauss_full(cx, er + 0.5 * (mr - er), 0.35 * e, 0.9 * e), gauss_full(cx, cr - 0.4 * e, 0.45 * e, 0.3 * e)])
    rough -= 0.2 * tzone
    rough = np.minimum(rough, 0.62 - 0.25 * gauss_full(cx, mr + 0.02 * e, 0.42 * e, 0.16 * e))
    for s in (-1, 1):
        rough = np.minimum(rough, 0.62 - 0.5 * gauss_full(cx + s * e, er, 0.24 * e, 0.09 * e))
        rough = np.maximum(rough, 0.9 * gauss_full(cx + s * e, er - 0.048 * H, 0.5 * e, 0.035 * H))
    return rough


def preview(fid, face, out):
    """A lit preview of a face, its skin applied, for the contact sheets (not shipped)."""
    rel = np.asarray(Image.open(f'{out}/{fid}-albedo.jpg'), dtype=np.float32) / 255
    nrm = np.asarray(Image.open(f'{out}/{fid}-normal.jpg'), dtype=np.float32) / 255 * 2 - 1
    nrm[..., 2] = np.sqrt(np.clip(1 - nrm[..., 0] ** 2 - nrm[..., 1] ** 2, 0, 1))
    skin = np.array([int(face['skin'][i:i + 2], 16) / 255 for i in (1, 3, 5)])
    light = np.array([0.4, 0.45, 0.8])
    shade = np.clip(nrm @ (light / np.linalg.norm(light)), 0, 1) * 0.6 + 0.4
    shade = np.asarray(Image.fromarray(shade.astype(np.float32), mode='F').resize((W, H), Image.BILINEAR))
    os.makedirs(f'{out}/previews', exist_ok=True)
    Image.fromarray((np.clip(rel / NEUTRAL * skin * shade[..., None], 0, 1) * 255).astype(np.uint8)).save(f'{out}/previews/{fid}.jpg', quality=85)


def build_job(job):
    return build(*job)


def main():
    args = [arg for arg in sys.argv[1:] if not arg.startswith('--')]
    root, landmarks, out = args[:3]
    only = set(args[3:])
    # `--fronts=DIR`: each face's own head seen from the front (DIR/<faceId>.npz: tools/blender/head/fronts.py).
    fronts_dir = next(arg.split('=', 1)[1] for arg in sys.argv[1:] if arg.startswith('--fronts='))
    # `--sides=DIR`: the faces' sides from their profile photographs, already on the atlas (DIR/<faceId>.png, RGBA, alpha
    # where the profile shows the head: tools/blender/head/unwrap.py). A face with none of its own takes its set's and
    # sex's (the picked face's: the same people's skin, ears and hairline, brought to its own colour), and a set and sex
    # with none the nearest set's on the map that has one.
    sides_dir = next((arg.split('=', 1)[1] for arg in sys.argv[1:] if arg.startswith('--sides=')), None)
    # `--shade=FILE`: the light the photographs share (COMMON), a .npy the first full build writes and every build after
    # divides out; without the file a full build is run twice, the first time to find it.
    shade_file = next((arg.split('=', 1)[1] for arg in sys.argv[1:] if arg.startswith('--shade=')), None)
    os.makedirs(out, exist_ok=True)
    marks_all = json.load(open(landmarks))
    chosen = picks(root)
    closeups = {f'{sid}-{p[sex]}' for sid, p in chosen.items() for sex in ('male', 'female')}
    ids = [k for k in marks_all if '@' not in k and (not only or k in only)]
    def sides_for(fid):
        if not sides_dir:
            return None
        sid, sex = marks_all[fid]['set'], marks_all[fid]['sex']
        has = lambda other: other in chosen and os.path.exists(f"{sides_dir}/{other}-{chosen[other][sex]}.png")
        if os.path.exists(f'{sides_dir}/{fid}.png'):
            return f'{sides_dir}/{fid}.png'
        near = sid if has(sid) else min((other for other in SETS if has(other)), key=lambda other: place_distance(SETS[sid][4], SETS[other][4]), default=None)
        return f"{sides_dir}/{near}-{chosen[near][sex]}.png" if near else None

    def run(shade):
        jobs = []
        for fid in ids:
            entry, closeup = source_for(fid, marks_all, closeups)
            jobs.append((fid, {**entry, 'id': fid, 'slot': marks_all[fid]['slot'], 'grid': marks_all[fid] if closeup else None, 'front': f"{fronts_dir}/{fid}.npz", 'sides': sides_for(fid), 'shade': shade}, closeup, out))
        # (A face a process: the faces are independent, and each takes some seconds.)
        with ProcessPoolExecutor(max_workers=max(1, (os.cpu_count() or 2) - 1)) as pool:
            return jobs, list(pool.map(build_job, jobs))

    shade = np.load(shade_file) if shade_file and os.path.exists(shade_file) else None
    jobs, made = run(shade)
    if shade is None and shade_file and not only:
        # The middle face's skin lightness: each texel's median over the faces that show skin there.
        tones = np.stack([np.where(face['tone'][1] > 0.5, face['tone'][0] / np.maximum(face['tone'][1], 1e-3), np.nan) for face in made])
        shown = np.mean(~np.isnan(tones), axis=0)
        with np.errstate(all='ignore'):
            shade = np.where(shown >= COMMON['least'], np.nanmedian(tones, axis=0), 0.0).astype(np.float32)
        # (About its own middle: the faces' skins are not made lighter or darker by it, only evened.)
        shade = shade - np.median(shade[shown >= 0.9])
        shade = np.where(shown >= COMMON['least'], shade, 0.0).astype(np.float32)
        np.save(shade_file, shade)
        print('the shared light: from', round(float(np.exp(shade.min())), 2), 'to', round(float(np.exp(shade.max())), 2), 'of the skin', flush=True)
        jobs, made = run(shade)
    for face in made:
        face.pop('tone')
    faces = {}
    for (fid, _entry, closeup, _out), face in zip(jobs, made):
        faces[fid] = face
        print(fid, face['skin'], 'detail', face['detail'], 'sharpen', face['sharpen'], 'beard', face['beardiness'], 'BEARDED' if face['beard'] else '', 'close' if closeup else '', flush=True)
    for fid, face in faces.items():
        preview(fid, face, out)
    if only:
        return
    # The nose's measured width as a departure from its sex's median (photohead.js: a share of the head's nose).
    for sex in ('male', 'female'):
        keys = [k for k in faces if faces[k]['sex'] == sex]
        values = np.array([faces[k]['measured']['noseWidth'] for k in keys])
        mid, spread = np.median(values), np.std(values) + 1e-6
        for k, v in zip(keys, values):
            faces[k]['measured'] = {'noseWidth': round(float(np.clip((v - mid) / spread, -1.5, 1.5)), 3)}
    Image.fromarray((np.clip(roughness(), 0, 1) * 255 + 0.5).astype(np.uint8)).convert('RGB').save(f'{out}/rough.png')
    with open(f'{out}/manifest.json', 'w') as f:
        json.dump({'size': [W, H], 'neutral': NEUTRAL, 'thumb': [32, 16], 'faces': faces}, f)
    print(len(faces), 'faces')


if __name__ == '__main__':
    main()
