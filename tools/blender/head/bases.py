# <python with mediapipe> bases.py <work folder> <repo> : the base heads, from FaceBuilder's fits of the reference faces.
#
# The work folder holds grid-<sex>.npz (grid.py: the two sculpted heads laid out on the photo atlas), measures.json
# (measure.py: every reference face's landmarks, every profile's outline) and FaceBuilder's head of every reference face
# (facebuilder.py: fb-faces/ the 232 faces from their fronts, fb-fronts/ the 58 picked people from their close-ups,
# fb-picks/ the same people from close-up and profile). FaceBuilder's heads all have the same points in the same order,
# in one space: a head's difference from the mean head is a smooth move of every point, and that move, not the head, is
# what is taken.
#
#   1. Each fit is corrected by what the photographs measure (EXPRESS, CORRECT). FaceBuilder solves a statistical model
#      to a few pins, and the model draws every face towards its mean: over the 290 fronts a feature's departure from the
#      mean is 0.53 to 0.77 of the photograph's (nose width, jaw width, face width and height, lips, mouth). So a fit's
#      departure from the mean fit is first made larger by that measured amount, then its landmarks are moved, in each
#      photograph's own camera, to where the face detector finds them on the photograph, and (for a person with a
#      profile) its profile is moved onto the photograph's outline.
#   2. A face's head is its corrected fit; a face with no profile takes the depth its set's picked person's profile added.
#   3. A base's head for a sex is the mean of its anchor sets' faces of both sexes, plus the sex's own departure, the same
#      for every base (the sex is its own axis, so a base reads as the same ancestry on a man and on a woman).
#   4. The template of a sex is that sex's sculpt: a man's brow ridge, jaw's angle, chin and nose's bulk are sculpted
#      anatomy that no fit of a statistical model to a few pins has, and with one mixed template the men's bases could not
#      be told from the women's. The two sculpts are each of one ancestry too (the man's reads European, the woman's East
#      Asian), and that must not be every man's and every woman's: so each sculpt is itself drawn as a photograph and
#      fitted and corrected as the reference people are (sculpts.py, facebuilder.py), which says which of FaceBuilder's
#      heads the sculpt is, and a head is the sculpt moved by the difference between the person's head and the sculpt's
#      own. A man of the man's sculpt's own shape is the sculpt; any other man is the sculpt with his nose, lips, jaw and
#      profile moved to his own, the sculpted detail kept. The move is carried as a field over the atlas (FIELD): read
#      where each point of the sculpt lies on its own FaceBuilder head, trusted over the face, held at nothing over the
#      back of the skull, the crown and the cut neck, and between them the smoothest field there is. The sculpt's points
#      are moved by the field and never laid on another surface, so its own eyelids, nostrils and lips survive, nothing
#      folds, and the atlas's eyes, nose and mouth stay on the head's.
#   5. What it writes: bases.json (each base's lattice and hair ground, for tools/headbases.mjs), relief-<sex>-<base>.png
#      (assets/faces/), fits.json (each set's shares of the bases and each face's own move, for tools/facefits.mjs),
#      heads-<sex>.npz (for blend.py), fields.npz (every face's field, for the textures), and the sheets: person-*.jpg,
#      bases-<sex>.jpg, bases-grazing.jpg, and measures.txt (what was measured of the fits against the photographs).
import sys, os, json, glob, numpy as np
from itertools import combinations
from scipy.interpolate import RBFInterpolator, LinearNDInterpolator, NearestNDInterpolator
from scipy.ndimage import gaussian_filter, gaussian_filter1d, map_coordinates, median_filter
from scipy.sparse import coo_matrix
from scipy.sparse.linalg import splu
from scipy.spatial import cKDTree
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import grid as gridtool
from headview import VIEW, camera, draw, project, normals_of, atlas_colours
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'photofaces'))
from ft_wings import wing_ratio, widened

# The bases and the reference sets each is anchored on (the sets' ids: refs.py). Why these five: of the 29 sets' mean
# shapes, three groups stand clear of each other (sub-Saharan African; East Asian; European with West Asian, which the
# landmarks do not tell apart: an Afghan or Iranian set lies among the European ones), and what those three leave
# unexplained is mostly two more: the Southeast Asian sets and the Andean one, neither a mix of the three (a base each
# takes the unexplained share of all the sets' variance from 38 % to 26 %; a West Asian base, 37 %). The reference notes
# (beautyanalysis.com) give the same three masks and put the rest "to some degree" under them. Sets not listed are mixes.
BASES = dict(
    westEurasian=['british', 'dutch', 'finnish', 'french', 'german', 'irish', 'russian', 'swedish', 'swiss', 'whiteAmerican', 'spanish', 'afghan', 'iranian'],
    eastAsian=['chinese', 'japanese', 'korean', 'mongolian', 'jurchen'],
    african=['westAfrican', 'blackSouthAfrican'],
    southeastAsian=['thai', 'filipino'],
    amerindian=['preColonialAndean'],
)
SEXES = dict(male='m', female='w')
TEMPLATE = dict(
    rowsDrawn=0.9,        # a head is drawn down to this row, just under the jaw line where the game closes it
    # How much of its own sex's sculpt a sex's template is (0: the two sculpts' mean; 1: its own sculpt), the rest the
    # mean. At 0 the men's bases could not be told from the women's with no hair or paint: the fits move a face's
    # measures, and the brow ridge, the jaw's angle and the nose's bulk that make a man's head are sculpted detail they do
    # not have. At 1 a woman's head is moved 2 cm from her sculpt (a round, flat head of its own style), far enough to
    # fold the nose's and the lips' walls and to band the cheeks; the man's sculpt's narrow nose, widened to a broad-nosed
    # man's, turns its nostrils' walls over (five of the 232 faces at 1, two at 0.8, none at 0.6); and whatever of each
    # sculpt the fits cannot see (the cheeks' depth, the skull) is every man's and every woman's.
    own=dict(male=0.6, female=0.6),
)
EXPRESS = dict(
    # How much larger a fit's departure from the mean fit is made: FaceBuilder's fits keep about two thirds of what the
    # photographs show (measured, measures.txt: the slope of the fit's feature on the photograph's, the median over nose
    # width and length, lip heights, mouth width, brow height, face width and height and the two jaw widths is 0.67).
    # What the photographs measure directly is then set by them (CORRECT); what they do not (how far forward the cheeks
    # and the brow stand, the jaw's angle) keeps this.
    gain=1.5,
)
CORRECT = dict(
    smoothing=3e-3,       # the corrections pass this near their landmarks, not through them (a landmark is read to a millimetre)
    back=-0.1, holds=160, # a fit's points behind this (its own depth: the ears' back) are not moved by a photograph's landmarks
    # The profile: read from just over the brow (`over` of the brow-to-chin height above it) to the chin; a row whose
    # outline is further than `reach` (head radii) from the fit's is not the face (hair, a beard, a collar); a profile
    # with fewer than `least` of its rows usable is not used. The outline moves the fit's middle line forward and back
    # only (up and down is the front's), and nothing further than `side` from the middle line.
    over=0.12, reach=0.07, least=0.6, along=2.0, side=0.36, trim=0.9,
    standing=0.0,
    # The front's correction is made this many times, each on what the one before left. One: a second was tried
    # (tools/headbench/stages.py) and moved a fit's mouth corners 0.004 of the mouth's width nearer the photograph's and
    # its eye's height not at all: under what the detector's own reading of a face is worth.
    passes=1,
)
FIELD = dict(
    coarse=4,             # the field is worked out at every fourth point of the fine picture (2 mm on the face) and read between
    # Trusted: this far round from the face's middle (to before the ears) and between these rows (the hairline to the
    # jaw line). Held at nothing: from this far round (the back of the skull), over `crown` and under `neck`, so the
    # head still meets the body and the hair and helmets drawn round the template's skull. Between: the smoothest field
    # (least bending), a band of centimetres.
    # (`neck` was 0.95: a jaw wider or narrower than the template's then came back to the template's neck within seven
    # hundredths of the atlas's height, a centimetre at the side, and stood as a shelf under the chin and a line from the
    # ear's lobe forward under the cheek on every head. Held at the last row alone, the field has the whole neck to fade over.)
    round=0.22, rows=(0.2, 0.88), back=0.42, crown=0.05, neck=0.995,
    # Where the template's point finds no point of the mean head facing as it does within `reach` (head radii), or its
    # move differs from the middle one of its neighbourhood (`window` points) by more than `stray`, it takes its neighbours'.
    reach=0.15, facing=0.3, window=5, stray=0.02,
    # Where the template's ears are on the atlas: from this far round to this far, between these rows (the ears' place is
    # tied on the two heads by the point of each that stands furthest out: Atlas).
    ears=(0.18, 0.36, 0.38, 0.78),
    soft=2.5,             # the field (never the head) is smoothed over this many of its points (5 mm): at 1.5 two broad-nosed men of the 232 faces had a nostril's wall turned over
)
# The landmarks' last step (Atlas.closed): `share` of what each still lacks after the field is added (not all: the
# detector's own jitter is a part of it), by a warp of this `smoothing`, with every `still`-th point outside the face
# held, and the addition itself smoothed over `soft` of the field's points (2 mm: a third of the field's own).
# `passes`: how many times the step is made, each on what the one before left. `place`: None, a landmark is moved as
# its place on the person's FaceBuilder head is from the template's own FaceBuilder head; a number, the broad part (a
# warp of that smoothing) of where the template's own FaceBuilder head has its landmarks against where the template
# has them is added, so across and up and down a landmark goes to its place on the person's head. `deep`: with `place`,
# landmarks under this row are placed forward and back as well.
# What was measured (stages.py, the head's landmarks seen through the photograph's own camera against the photograph's;
# a mouth's corners under its lip line, of its width; r14-stages-*.txt in the evidence folder):
#   - nothing is lost on the lattice or in the 24 components (0.004 of the mouth's width between them);
#   - a close-up's camera stands 60 cm off, and its perspective draws a mouth's corners, 2 cm behind the lips' middle and
#     6 cm under the lens's axis, 0.015 to 0.02 of the mouth's width higher than a level view from afar: a head measured
#     level against its photograph "loses" that much lift and has lost nothing;
#   - as a move, one pass (what is built): the men's corners 0.025 too high, the women's 0.015 too low, on average;
#     three passes 0.03 and 0.01;
#   - to its place: the men's right to 0.005, the women's 0.03 too low (their template's mouth is flatter from side to
#     side than their FaceBuilder heads', and perspective lifts its corners less); placed forward and back too, 25 to 59
#     triangles turn over round every mouth.
# So no choice here takes both sexes' corners nearer than a millimetre and a half of a 50 mm mouth, which is what the
# detector's reading of a bare drawing is good for, and the first is kept. The eyes are not this step's: the template's
# lids are shut (the game paints the eye on them), and the photograph's eye is laid by its corners
# (tools/photofaces/ft_build.py EYE_RINGS).
CLOSE = dict(share=0.8, smoothing=1e-3, still=37, soft=1.0, passes=1, place=None, deep=None)
SOCKET = dict(
    # How deep the eyes are set, which no landmark says and FaceBuilder's fits carry a third of: read from the socket's
    # light on the front (measure.py socket_light: under the soft light from above that the photographs share, the skin
    # between brow and lid is a twentieth of the cheek's light on the deepest-set men and two thirds of it on the flattest
    # faces; it orders the sets as their peoples are described, European and West Asian men darkest, East Asian women
    # lightest). The two sculpts are the two ends: the man's lids lie 9.1 mm behind his brow, the woman's 1.7 mm, her
    # lids, the eyes' inner corners and the cheeks under them 7 to 8 mm further forward than his against the same brow
    # and nose root. So `depth` (head radii) is what lies between a face as dark as `deep` and one as light as `flat`
    # (the 232 faces' 5th and 95th hundredths, by the light's logarithm: a shadow is a ratio), and a face's lids and
    # upper cheeks are moved forward or back by its place between them: nothing at the brow's row, all of it from the
    # lid's row down to the cheeks' tops (`cheek`: fading out between these rows), nothing on the nose's ridge (inside
    # `inner`), all from the eyes' inner corners to their outer ones (`outer`). A plain smooth shape, not the sculpts'
    # difference point for point (which has each sculpt's own pace down the atlas in it, a line straight across the face).
    # `share` of it: the fits have the rest already (their own brow-to-lid depth goes with the light, at -0.57).
    depth=0.074, brow=0.385, lid=0.42, cheek=(0.52, 0.6), inner=(0.012, 0.036), outer=(0.13, 0.17), deep=0.06, flat=0.67, share=0.7,
)
SHARES = dict(
    # A set's shares of the bases: the mix of the bases' moves nearest its faces' mean move, over the face. How the
    # anchor sets of one base differ among themselves is not ancestry (one set's men are broad-jawed, another's
    # long-faced): the ways they differ most, `left` of all their differing, are left out of the comparison. A share under `least` is noise and is
    # dropped. A sex's shares are the set's (both sexes' faces together) with `own` of that sex's own fit.
    least=0.1, left=0.85, own=0.25,
)
OUT = dict(mesh=4, probe=2)       # the meshes for Blender: every `mesh`-th point; the faces' moves for the sliders: every `probe`-th lattice point of the face
SKIN = (0.80, 0.62, 0.52)

def similarity(a, b, mirror=False):
    """The scale, turn and shift that take points `a` nearest to `b` (least squares): b ~ k * a @ r + t. `mirror`: the
    turn may be a mirror's (between two frames of opposite hands)."""
    ca, cb = a.mean(0), b.mean(0); A, B = a - ca, b - cb
    u, s, vt = np.linalg.svd(A.T @ B); r = u @ vt
    if np.linalg.det(r) < 0 and not mirror: u[:, -1] *= -1; s[-1] *= -1; r = u @ vt
    k = s.sum() / (A ** 2).sum()
    return k, r, cb - k * ca @ r


class Head:
    """A head on the atlas: its fine surface, the smoothed ground the lattice is read from, and the fine surface's normals."""
    def __init__(self, fine, ground, normal, plain):
        self.fine, self.ground, self.normal, self.plain = fine, ground, normal, plain
        H, W = fine.shape[:2]
        self.rows = (np.arange(H) + 0.5) / H; self.dus = (np.arange(W) + 0.5) / W - 0.5
    def copy(self): return Head(self.fine.copy(), self.ground.copy(), self.normal.copy(), self.plain)
    def at(self, du, row, surface=None):
        """The surface at atlas places."""
        surface = self.fine if surface is None else surface; H, W = surface.shape[:2]
        i = np.clip(np.asarray(row, float) * H - 0.5, 0, H - 1); j = (np.asarray(du, float) + 0.5) * W - 0.5
        return np.stack([map_coordinates(surface[..., axis], [i, j], order=1, mode='grid-wrap') for axis in range(3)], -1)
    def midline(self, rows):
        """The profile: the middle line's points [n, 2] (x forward, y up) at atlas rows."""
        return self.at(np.zeros(len(rows)), rows)[:, :2]


def template(grids, sex):
    """A sex's template on the atlas: TEMPLATE.own of that sex's sculpt, the rest the two sculpts' mean (they are laid out
    on the same atlas, point for point, so they mix)."""
    other = 'female' if sex == 'male' else 'male'; share = (1 + TEMPLATE['own'][sex]) / 2
    mix = lambda name: grids[sex][name].astype(float) * share + grids[other][name].astype(float) * (1 - share)
    normal = mix('fineNormal'); normal /= np.maximum(np.linalg.norm(normal, axis=-1, keepdims=True), 1e-12)
    plain = grids[sex]['plain'] if share == 1 else np.maximum(grids['male']['plain'], grids['female']['plain'])
    return Head(mix('fine'), mix('ground'), normal, plain.astype(float))

def side_camera(fit, topology):
    """A profile camera for a fit that FaceBuilder posed from the front alone (a sculpt's drawing whose profile it found no
    face in): the front's, the head turned a quarter about its upright so that it looks to the picture's left."""
    for quarter in (np.pi / 2, -np.pi / 2):
        turn = np.eye(4); turn[0, 0] = turn[2, 2] = np.cos(quarter); turn[0, 2] = np.sin(quarter); turn[2, 0] = -np.sin(quarter)
        made = dict(fit, profile_model=fit['front_model'] @ turn, profile_projection=fit['front_projection'], profile_size=fit['front_size'])
        marks = pixels(made, 'profile', topology.landmarks(fit['points']))
        if marks[4, 0] < marks[[234, 454], 0].mean(): return made
    return made

def drawn(head):
    """The points of a head that are drawn: down to TEMPLATE.rowsDrawn, without the cut under the jaw."""
    return (head.rows < TEMPLATE['rowsDrawn'])[:, None] & ~((head.plain > 0.5) & (head.rows > 0.8)[:, None])

def landmarks_on(head, albedo):
    """The face detector's landmarks on a drawing of the head, as the head's points under them ([468, 3], both sides alike)."""
    import mediapipe as mp
    mesh = mp.solutions.face_mesh.FaceMesh(static_image_mode=True, max_num_faces=1, refine_landmarks=True, min_detection_confidence=0.2)
    image, index, cam = draw(head.fine, normals_of(head.ground), albedo, skin=SKIN, keep=drawn(head))
    found = mesh.process(image)
    if not found.multi_face_landmarks: raise RuntimeError('no face found on the drawing of the template')
    size = cam['size']; raw = np.array([[p.x * size, p.y * size] for p in found.multi_face_landmarks[0].landmark[:468]])
    seen = np.argwhere(index >= 0); _, nearest = cKDTree(seen[:, ::-1]).query(raw)
    points = head.fine.reshape(-1, 3)[index[seen[nearest, 0], seen[nearest, 1]]]
    # both sides alike: a landmark and its twin across the middle (each the other's nearest when mirrored) meet half way; one
    # with no such twin stays where the detector put it (averaged with its own mirror image it would land on the middle line)
    twin = np.array([np.argmin(((points - p * [1, 1, -1]) ** 2).sum(1)) for p in points]); paired = twin[twin] == np.arange(len(points))
    return np.where(paired[:, None], (points + points[twin] * [1, 1, -1]) / 2, points)

def warp_of(centres, moves, smoothing):
    """The smoothest move of space that passes near each centre's move: a function of points [n, 3] (a cubic kernel: the
    linear one comes to a point at every centre)."""
    centres, index = np.unique(np.round(centres, 5), axis=0, return_index=True)
    return RBFInterpolator(centres, np.asarray(moves)[index], kernel='cubic', smoothing=smoothing, degree=1)

# ---- FaceBuilder's fits ---------------------------------------------------------------------------------------------------

# (the face detector's landmarks round the face's outline)
OUTLINE = [10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379, 378, 400, 377, 152, 148, 176, 149, 150, 136, 172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109]
EYES = [33, 7, 163, 144, 145, 153, 154, 155, 133, 173, 157, 158, 159, 160, 161, 246, 263, 249, 390, 373, 374, 380, 381, 382, 362, 398, 384, 385, 386, 387, 388, 466]

def load_fits(folder):
    """FaceBuilder's fits in a folder (facebuilder.py): { name: { points, <view>_model, <view>_projection, <view>_size } }."""
    fits = {}
    for path in sorted(glob.glob(f'{folder}/fb-*.npz')):
        data = np.load(path); fits[os.path.basename(path)[3:-4]] = {key: data[key].astype(float) for key in data.files if key != 'faces'}
    return fits

class Topology:
    """What FaceBuilder's heads share: their triangles, and (worked out once, on the mean of the fits) where each of the
    face detector's landmarks lies on them."""
    def __init__(self, path):
        faces = np.load(path)['faces']; self.triangles = np.concatenate([faces[:, :3], faces[faces[:, 3] != faces[:, 2]][:, [0, 2, 3]]])
    def normals(self, points):
        normal = np.zeros_like(points); cross = np.cross(points[self.triangles[:, 1]] - points[self.triangles[:, 0]], points[self.triangles[:, 2]] - points[self.triangles[:, 0]])
        for corner in range(3): np.add.at(normal, self.triangles[:, corner], cross)
        normal /= np.maximum(np.linalg.norm(normal, axis=1, keepdims=True), 1e-12)
        return normal if (normal * (points - points.mean(0))).sum(1).mean() > 0 else -normal
    def place_landmarks(self, fits, landmarks, mean):
        """Each landmark's place on the heads: for every front, the mean head's point under the photograph's landmark
        (read between the fit's points that face the camera), averaged, as shares of the mean head's three nearest points."""
        places = []
        for name, fit in fits.items():
            seen = (self.normals(fit['points']) @ fit['front_model'][:3, :3].T)[:, 2] > 0.15; at = pixels(fit, 'front', fit['points'][seen])
            between = LinearNDInterpolator(at, mean[seen]); nearest = NearestNDInterpolator(at, mean[seen])
            found = between(landmarks[name]); missing = np.isnan(found).any(1); found[missing] = nearest(landmarks[name][missing]); places.append(found)
        distance, self.ids = cKDTree(mean).query(np.mean(places, 0), k=3)
        self.weights = 1 / np.maximum(distance, 1e-6); self.weights /= self.weights.sum(1, keepdims=True)
        return float(np.median(np.linalg.norm(np.std(places, 0), axis=1)))
    def landmarks(self, points):
        """The landmarks' points on a head ([468, 3])."""
        return (points[self.ids] * self.weights[..., None]).sum(1)

def pixels(fit, view, points):
    """Where points of FaceBuilder's space fall in a view's photograph: pixels [n, 2] (x right, y down)."""
    clip = np.concatenate([points, np.ones((len(points), 1))], 1) @ fit[f'{view}_model'].T @ fit[f'{view}_projection'].T
    xy = clip[:, :2] / clip[:, 3:4]
    return np.stack([xy[:, 0], fit[f'{view}_size'][1] - xy[:, 1]], 1)

def pixel_size(fit, view, points):
    """What a pixel of a view's photograph is at points of FaceBuilder's space (its units)."""
    depth = -(np.concatenate([points, np.ones((len(points), 1))], 1) @ fit[f'{view}_model'].T)[:, 2]
    return depth / fit[f'{view}_projection'][0, 0]

def front_miss(topology, fit, points, landmarks):
    """How far each landmark of a photograph's front lies from the fit's, in the camera's own plane: [468, 2] (right, up; FaceBuilder's units)."""
    at = topology.landmarks(points); miss = (landmarks - pixels(fit, 'front', at)) * pixel_size(fit, 'front', at)[:, None]
    return miss * [1, -1]

def held(points, rule, count):
    """A scattering of a fit's points that a correction leaves where they are."""
    chosen = points[rule]; return chosen[np.linspace(0, len(chosen) - 1, min(len(chosen), count)).astype(int)]

def front_correction(topology, fit, points, landmarks, bias):
    """The move of a fit's points that takes its landmarks to the photograph's, in the front camera's plane (CORRECT):
    [n, 3]. `bias`: the landmarks' mean miss over all the fits (where the detector's landmark and its place on the heads
    differ for everyone), which is no one's shape."""
    miss = front_miss(topology, fit, points, landmarks) - bias; at = topology.landmarks(points)
    still = held(points, points[:, 2] < CORRECT['back'], CORRECT['holds'])
    field = warp_of(np.concatenate([at, still]), np.concatenate([miss, np.zeros((len(still), 2))]), CORRECT['smoothing'])
    return np.concatenate([field(points), np.zeros((len(points), 1))], 1) @ np.linalg.inv(fit['front_model'][:3, :3]).T

def corrected_points(topology, fit, points, landmarks, bias):
    """A fit's points with the front's correction made (CORRECT.passes times, each on what the one before left)."""
    for _ in range(CORRECT['passes']): points = points + front_correction(topology, fit, points, landmarks, bias)
    return points

def profile_outline(topology, fit, points):
    """A fit's outline in its profile photograph: for each row of the face (just over the brow to the chin) the pixel
    furthest forward that the head covers, and which of its points that is: (rows, columns, point ids)."""
    at = pixels(fit, 'profile', points); marks = pixels(fit, 'profile', topology.landmarks(points))
    top, bottom = marks[9, 1], marks[152, 1]; first, last = int(top - CORRECT['over'] * (bottom - top)), int(bottom)
    rows, columns, ids = [], [], []
    for row in range(max(first, 0), min(last, int(fit['profile_size'][1]) - 1) + 1):
        near = np.where(np.abs(at[:, 1] - row) <= 1.5)[0]
        if not len(near): continue
        best = near[np.argmin(at[near, 0])]; rows.append(row); columns.append(at[best, 0]); ids.append(best)
    return np.array(rows, float), np.array(columns), np.array(ids)

def profile_correction(topology, fit, points, edge, rough=False):
    """The move of a fit's points that takes its profile onto the photograph's outline, forward and back only: ([n, 3],
    the share of the rows used), or (None, share) for an outline that is not the face's. `edge`: measure.py's (for each
    row the first column of the head, -1 for none). The outline is first laid on the fit's own (a turn, a shift and a
    size in the picture: the pose FaceBuilder gave the profile from a dozen pins is a degree or two out), each to the
    other, the worst tenth left out."""
    rows, columns, ids = profile_outline(topology, fit, points)
    own = np.stack([columns, rows], 1); edge = np.asarray(edge, float); known = np.where(edge >= 0)[0]
    photo = np.stack([gaussian_filter1d(edge[known], 1.5), known.astype(float)], 1)
    photo = photo[(photo[:, 1] >= rows[0] - 10) & (photo[:, 1] <= rows[-1] + 10)]
    if len(photo) < 20: return None, 0.0
    moved = photo.copy()
    # (`rough`: a camera made by side_camera, which is the right size and turn but not the right place: the outline is
    # first shifted so that its point furthest forward is the fit's.)
    if rough: moved = moved + (own[np.argmin(own[:, 0])] - moved[np.argmin(moved[:, 0])])
    for _ in range(30):
        distance, nearest = cKDTree(moved).query(own); keep = distance <= np.quantile(distance, CORRECT['trim'])
        inside = moved[(moved[:, 1] >= rows[0]) & (moved[:, 1] <= rows[-1])]; back, onto = cKDTree(own).query(inside); kept = back <= np.quantile(back, CORRECT['trim'])
        k, r, t = similarity(np.concatenate([moved[nearest[keep]], inside[kept]]), np.concatenate([own[keep], own[onto[kept]]])); moved = k * moved @ r + t
    scale = pixel_size(fit, 'profile', points[ids])
    distance, nearest = cKDTree(moved).query(own); usable = distance * scale < CORRECT['reach']
    if usable.mean() < CORRECT['least']: return None, float(usable.mean())
    forward = (moved[nearest, 0] - own[:, 0]) * scale
    forward = gaussian_filter1d(np.where(usable, forward, 0.0), CORRECT['along']) / np.maximum(gaussian_filter1d(usable.astype(float), CORRECT['along']), 1e-6)
    # (Nothing off the middle line, the eyes or the back is moved: an eye sits where its socket puts it.)
    marks = topology.landmarks(points); sides = np.abs(marks[:, 0]) > CORRECT['side']; sides[EYES] = True
    still = np.concatenate([marks[sides], held(points, (points[:, 2] < CORRECT['back']) | (np.abs(points[:, 0]) > 2 * CORRECT['side']), 2 * CORRECT['holds'])])
    field = warp_of(np.concatenate([points[ids[usable]], still]), np.concatenate([forward[usable], np.zeros(len(still))]), CORRECT['smoothing'])
    move = np.zeros((len(points), 3)); move[:, 0] = field(points)
    return move @ np.linalg.inv(fit['profile_model'][:3, :3]).T, float(usable.mean())

# ---- the field over the atlas -----------------------------------------------------------------------------------------------

class Atlas:
    """The template and where each of its points lies on FaceBuilder's mean head: what carries a head's move from the
    mean head to the template as a field (FIELD)."""
    def __init__(self, head, marks, topology, mean, log):
        """`mean`: the head of FaceBuilder's that the template is (the sculpt's own fit)."""
        self.head = head; step = FIELD['coarse']; H, W = head.fine.shape[:2]
        self.rows_at = np.arange(step // 2, H, step); self.columns_at = np.arange(step // 2, W, step)
        self.rows, self.dus = head.rows[self.rows_at], head.dus[self.columns_at]; h, w = len(self.rows), len(self.dus)
        ground = head.ground[np.ix_(self.rows_at, self.columns_at)]; normals = normals_of(head.ground)[np.ix_(self.rows_at, self.columns_at)]
        # the mean head laid in the template's frame by the landmarks the two share (a mirror's turn allowed: the frames' hands differ).
        # Not the face's outline (OUTLINE): those landmarks are where a view's silhouette falls, not points of the skin, and
        # on a head seen a little differently they are another place (they drew the ear two fingers forward).
        inner = np.setdiff1d(np.arange(len(marks)), OUTLINE); marks = marks[inner]; theirs_marks = topology.landmarks(mean)[inner]
        # (kept for `closed`: the template's landmarks, which of the detector's they are, and where they lie on the atlas)
        self.topology, self.inner, self.marks, self.theirs = topology, inner, marks, theirs_marks
        _, nearest = cKDTree(head.fine.reshape(-1, 3)).query(marks); self.mark_rows = head.rows[nearest // W]; self.mark_dus = head.dus[nearest % W]
        self.scale, self.turn, self.shift = similarity(theirs_marks, marks, mirror=True)
        laid = self.to_head(mean); facing = topology.normals(mean) @ self.turn
        # the template's points taken towards the mean head's: by the landmarks over the face, and behind them by the
        # point of each head that lies the same way from the centre
        ways = np.array([[np.sin(p) * np.cos(a), np.cos(p), np.sin(p) * np.sin(a)] for p in np.linspace(0.15, 2.4, 14) for a in np.linspace(-np.pi, np.pi, 24, endpoint=False)])
        ways = ways[(ways[:, 0] < 0.1) | (ways[:, 1] > 0.75)]
        along = lambda cloud: cloud[cKDTree(cloud / np.linalg.norm(cloud, axis=1, keepdims=True)).query(ways)[1]]
        outer = laid[(facing * laid).sum(1) > 0]; ours, theirs = along(ground.reshape(-1, 3)), along(outer)
        # and the ears: the point of each ear that stands furthest out to its side, on the template and on the mean head
        # (the face's landmarks stop at the cheek, and the way from the centre is not the same on two heads for a thing
        # as small as an ear: without this a profile's ear was laid a centimetre and a half in front of the template's)
        # (looked for where the ears are, FIELD.ears: lower down the template's widest point is its neck's foot)
        beside = (np.abs(self.dus)[None] > FIELD['ears'][0]) & (np.abs(self.dus)[None] < FIELD['ears'][1]) & ((self.rows > FIELD['ears'][2]) & (self.rows < FIELD['ears'][3]))[:, None]
        fine = head.fine[np.ix_(self.rows_at, self.columns_at)][beside]; level = outer[(outer[:, 1] > fine[:, 1].min()) & (outer[:, 1] < fine[:, 1].max())]
        ears_ours = np.array([fine[np.argmax(side * fine[:, 2])] for side in (-1, 1)]); ears_theirs = np.array([level[np.argmax(side * level[:, 2])] for side in (-1, 1)])
        log(f'ears: the template\'s stand out at {np.round(ears_ours[1], 2)}, the mean head\'s at {np.round(ears_theirs[1], 2)} (forward, up, to the side; head radii)')
        warp = warp_of(np.concatenate([marks, ours, ears_ours]), np.concatenate([self.to_head(theirs_marks) - marks, theirs - ours, ears_theirs - ears_ours]), CORRECT['smoothing'])
        moved = ground.reshape(-1, 3) + warp(ground.reshape(-1, 3))
        distance, ids = cKDTree(laid).query(moved, k=6)
        agree = (facing[ids] * normals.reshape(-1, 1, 3)).sum(-1) > FIELD['facing']
        score = np.where(agree & (distance < FIELD['reach']), 1 / np.maximum(distance, 1e-4), 0.0)
        best = np.argsort(-score, axis=1)[:, :3]; pick = np.take_along_axis
        self.ids = pick(ids, best, 1).reshape(h, w, 3); weights = pick(score, best, 1); self.found = (weights.sum(1) > 0).reshape(h, w)
        self.weights = (weights / np.maximum(weights.sum(1, keepdims=True), 1e-9)).reshape(h, w, 3)
        # where the field is trusted, where it is held at nothing, and the smoothest field between (least bending: the
        # square of the grid's Laplacian), worked out once
        self.trusted = (np.abs(self.dus)[None] <= FIELD['round']) & ((self.rows >= FIELD['rows'][0]) & (self.rows <= FIELD['rows'][1]))[:, None]
        still = (np.abs(self.dus)[None] >= FIELD['back']) | ((self.rows <= FIELD['crown']) | (self.rows >= FIELD['neck']))[:, None]
        self.free = ~(self.trusted | still); index = np.arange(h * w).reshape(h, w)
        pairs = [(index[:-1].ravel(), index[1:].ravel()), (index.ravel(), np.roll(index, -1, axis=1).ravel())]
        a = np.concatenate([p[0] for p in pairs] + [p[1] for p in pairs]); b = np.concatenate([p[1] for p in pairs] + [p[0] for p in pairs])
        laplace = coo_matrix((np.ones(len(a)), (a, b)), shape=(h * w, h * w)).tocsr(); laplace = laplace - coo_matrix((np.asarray(laplace.sum(1)).ravel(), (np.arange(h * w), np.arange(h * w)))).tocsr()
        bend = (laplace @ laplace).tocsr(); free = self.free.ravel()
        self.solve = splu(bend[free][:, free].tocsc()); self.known = bend[free][:, ~free]
        # the sockets: how far forward the lids and the cheeks' tops of the flattest face stand before the deepest-set one's
        smooth = lambda low, high, x: np.clip((x - low) / (high - low), 0, 1) ** 2 * (3 - 2 * np.clip((x - low) / (high - low), 0, 1)); spec = SOCKET
        down = smooth(spec['brow'], spec['lid'], self.rows) * (1 - smooth(*spec['cheek'], self.rows)); across = smooth(*spec['inner'], np.abs(self.dus)) * (1 - smooth(*spec['outer'], np.abs(self.dus)))
        self.sockets = down[:, None] * across[None] * spec['depth'] * spec['share']
        log(f'atlas: {self.found[self.trusted].mean() * 100:.1f} % of the face found on the mean head; {int(free.sum())} points filled between the face and the skull; the sockets\' two ends {np.abs(self.sockets).max() * 100:.1f} mm apart at most')
    def to_head(self, points): return self.scale * points @ self.turn + self.shift
    def to_model(self, points): return (points - self.shift) @ self.turn.T / self.scale
    def field(self, move):
        """A move of FaceBuilder's points ([n, 3], its own space) as the field over the atlas ([h, w, 3], the template's frame, both sides alike)."""
        field = self.scale * ((move[self.ids] * self.weights[..., None]).sum(2) @ self.turn)
        # a point with no place on the mean head, or one whose move strays from its neighbours', takes its neighbours'
        pad = FIELD['window'] // 2; round_the_back = np.concatenate([field[:, -pad:], field, field[:, :pad]], 1)
        middle = np.stack([median_filter(round_the_back[..., axis], size=FIELD['window'], mode='nearest')[:, pad:-pad] for axis in range(3)], -1)
        good = (self.found & (np.linalg.norm(field - middle, axis=-1) < FIELD['stray'])).astype(float)
        soft = lambda image: gaussian_filter(image, FIELD['soft'], mode=('nearest', 'wrap'))
        field = np.stack([soft(field[..., axis] * good) / np.maximum(soft(good), 0.05) for axis in range(3)], -1)
        field[~self.trusted & ~self.free] = 0
        for axis in range(3):
            flat = field[..., axis].ravel().copy(); flat[self.free.ravel()] = self.solve.solve(-(self.known @ flat[~self.free.ravel()])); field[..., axis] = flat.reshape(field.shape[:2])
        field = np.stack([soft(field[..., axis]) for axis in range(3)], -1)
        return (field + field[:, ::-1] * [1, 1, -1]) / 2
    def closed(self, field, move):
        """A field made to carry the landmarks all the way (CLOSE): `field` is `move`'s (FaceBuilder's points' move from the
        template's own head), smoothed, and smoothing takes the top off what is small and sharp: a mouth's corner a
        millimetre or two short of where the photograph has it, the lids a third short of their opening. What each landmark
        still lacks (its move on FaceBuilder's head, less the field's at its place on the atlas) is added as the smoothest
        move of space through them, held at nothing at the back of the head, over the face alone."""
        wanted = self.scale * (self.topology.landmarks(move)[self.inner] @ self.turn)
        if CLOSE['place'] is not None:
            # (the two heads' standing disagreement, its broad part alone: a landmark's own is the detector's jitter on a bare drawing)
            standing = warp_of(self.marks, self.to_head(self.theirs) - self.marks, CLOSE['place'])(self.marks)
            wanted[:, 1:] += standing[:, 1:]
            if CLOSE['deep'] is not None: low = self.mark_rows > CLOSE['deep']; wanted[low, 0] += standing[low, 0]
        across = cKDTree(self.marks * [1, 1, -1]).query(self.marks)[1]
        ground = self.head.ground[np.ix_(self.rows_at, self.columns_at)]
        still = ground[~self.trusted][::CLOSE['still']]
        soft = lambda image: gaussian_filter(image, CLOSE['soft'], mode=('nearest', 'wrap'))
        for _ in range(CLOSE['passes']):
            lacking = wanted - self.at(field, self.mark_dus, self.mark_rows)
            # (both sides alike, as the field is: a landmark's lack with its mirror image's, by the nearest mark across the middle)
            lacking = (lacking + lacking[across] * [1, 1, -1]) / 2
            warp = warp_of(np.concatenate([self.marks, still]), np.concatenate([lacking * CLOSE['share'], np.zeros_like(still)]), CLOSE['smoothing'])
            more = warp(ground.reshape(-1, 3)).reshape(ground.shape) * self.trusted[..., None]
            more = np.stack([soft(more[..., axis]) for axis in range(3)], -1)
            field = field + (more + more[:, ::-1] * [1, 1, -1]) / 2
        return field
    def socket(self, flatter):
        """The field that sets a face's eyes deeper or flatter: `flatter` its place between the two ends against the mean face's (-1..1: half the way between the ends each way)."""
        return np.stack([self.sockets * flatter / 2, np.zeros_like(self.sockets), np.zeros_like(self.sockets)], -1)
    def at(self, field, du, row):
        """A field read at atlas places."""
        i = (np.asarray(row, float) * self.head.fine.shape[0] - 0.5 - self.rows_at[0]) / FIELD['coarse']; j = ((np.asarray(du, float) + 0.5) * self.head.fine.shape[1] - 0.5 - self.columns_at[0]) / FIELD['coarse']
        return np.stack([map_coordinates(field[..., axis], [np.clip(i, 0, field.shape[0] - 1), j], order=1, mode='grid-wrap') for axis in range(3)], -1)
    def moved(self, field):
        """The template moved by a field: a head."""
        H, W = self.head.fine.shape[:2]; row, du = np.meshgrid(self.head.rows, self.head.dus, indexing='ij'); shift = self.at(field, du, row)
        ground = self.head.ground + shift
        normal = self.head.normal + normals_of(ground) - normals_of(self.head.ground); normal /= np.maximum(np.linalg.norm(normal, axis=-1, keepdims=True), 1e-12)
        return Head(self.head.fine + shift, ground, normal, self.head.plain)

def folded(nodes, lid=0.88, rows=None):
    """How many of a lattice's triangles are turned over (test/facecustom.test.js counts the same: a triangle whose normal
    looks against its corners' normals), above the jaw line. `nodes`: the half lattice [rows, columns, 3]."""
    whole = np.concatenate([nodes[:, :0:-1] * [1, 1, -1], nodes], 1); normals = gridtool.lattice_normals(whole)
    last = len(whole) if rows is None else int(np.argmin(np.abs(np.asarray(rows) - lid))) + 1
    a, a1, b, b1 = whole[:last - 1, :-1], whole[:last - 1, 1:], whole[1:last, :-1], whole[1:last, 1:]
    na, na1, nb, nb1 = normals[:last - 1, :-1], normals[:last - 1, 1:], normals[1:last, :-1], normals[1:last, 1:]
    first = (np.cross(a1 - a, b - a) * (na + na1 + nb)).sum(-1); second = (np.cross(a1 - b, b1 - b) * (nb + na1 + nb1)).sum(-1)
    # (the lattice mirrored here is wound the other way round from the game's: a turned triangle has the other sign from most)
    sign = np.sign(np.median(first))
    return int((first * sign < 0).sum() + (second * sign < 0).sum())

# ---- what is written ----------------------------------------------------------------------------------------------------

def lattice_of(head, columns, rows, plane_y):
    """The game's lattice read off the head's ground, as grid.py reads the sculpt's."""
    node_row, node_du = np.meshgrid(rows, columns, indexing='ij'); nodes = head.at(node_du, node_row, head.ground)
    nodes[:, 0, 2] = 0; nodes[:, -1, 2] = 0; nodes[0] = nodes[0].mean(axis=0) * [0, 1, 0]; nodes[-1] = [0, plane_y, 0]
    return nodes

def table_of(head, polars, azimuths):
    """The hair's ground: the head's distance from its centre in each of the table's directions (grid.py's table)."""
    points = head.ground.reshape(-1, 3); radius = np.linalg.norm(points, axis=1)
    polar = np.arccos(np.clip(points[:, 1] / np.maximum(radius, 1e-9), -1, 1)); azimuth = np.arctan2(points[:, 2], points[:, 0])
    fine = 4; P, A = polars * fine, azimuths * fine
    i = np.clip((polar / np.pi * P).astype(int), 0, P - 1); j = ((azimuth + np.pi) / (2 * np.pi) * A).astype(int) % A
    total = np.zeros((P, A)); count = np.zeros((P, A)); np.add.at(total, (i, j), radius); np.add.at(count, (i, j), 1)
    weight = gaussian_filter(count, (fine / 2, fine / 2), mode=('nearest', 'wrap')); image = gaussian_filter(total, (fine / 2, fine / 2), mode=('nearest', 'wrap')) / np.maximum(weight, 1e-9)
    ti, tj = np.meshgrid(np.arange(polars + 1) * fine - 0.5, np.arange(azimuths) * fine - 0.5, indexing='ij')
    return map_coordinates(image, [np.clip(ti, 0, P - 1), tj % A], order=1, mode='grid-wrap')

def simplex_shares(target, vectors):
    """The mix of `vectors` nearest `target`, its shares none below zero and summing to one (headlattice.js had the same)."""
    best = None
    for size in range(1, len(vectors) + 1):
        for members in combinations(range(len(vectors)), size):
            V = np.array([vectors[m] for m in members]); gram = V @ V.T + 1e-12 * np.eye(size)
            solved = np.linalg.solve(np.block([[gram, np.ones((size, 1))], [np.ones((1, size)), np.zeros((1, 1))]]), np.concatenate([V @ target, [1]]))[:size]
            if (solved < -1e-9).any(): continue
            miss = ((target - solved @ V) ** 2).sum()
            if best is None or miss < best[0]: best = (miss, members, solved)
    shares = np.zeros(len(vectors)); shares[list(best[1])] = np.maximum(best[2], 0)
    return shares

SHEET = dict(
    size=300,                     # a picture of a person's sheet, pixels a side
    tile=380,                     # and of the bases' sheets
    # The mesh's lines drawn over a photograph: these rows of the atlas and these shares round it (the features' own rows
    # and places marked: brow, eyes, the nose's foot, the lip line, the chin, the jaw line; the middle line, the eyes'
    # corners, the nose's wings).
    rows=np.linspace(0.24, 0.9, 34), rounds=np.linspace(-0.2, 0.2, 33),
    marked_rows=(0.385, 0.44, 0.605, 0.695, 0.82, 0.88), marked_rounds=(0.0, 0.036, -0.036, 0.098, -0.098),
    turn=0.6,                     # the three-quarter view's turn, radians
    grazing=(0.25, 0.3, 1.0), dark=0.35, close=1.45,   # a light from the head's side and a little before it, and little else: a crease shows as a line
)

def mesh_lines(head, to_pixels, facing):
    """The mesh's lines as polylines of pixels: [(points [n, 2], marked)], only where the surface faces the camera
    (`facing`: a function of normals giving how squarely)."""
    normals = normals_of(head.ground); lines = []
    def run(du, row, marked):
        points = head.at(du, row, head.ground); seen = facing(head.at(du, row, normals)) > 0.12
        pixels = to_pixels(points); start = None
        for index in range(len(points) + 1):
            if index < len(points) and seen[index]:
                if start is None: start = index
            elif start is not None:
                if index - start > 1: lines.append((pixels[start:index], marked))
                start = None
    for row in list(SHEET['rows']) + list(SHEET['marked_rows']):
        du = np.linspace(-0.26, 0.26, 160); run(du, np.full(len(du), row), row in SHEET['marked_rows'])
    for du in list(SHEET['rounds']) + list(SHEET['marked_rounds']):
        row = np.linspace(0.2, 0.92, 160); run(np.full(len(row), du), row, du in SHEET['marked_rounds'])
    return lines

def square(image, size, lines=None):
    """A photograph as a square tile (its top square, as the sheets crop them), with lines drawn over it."""
    from PIL import ImageDraw
    width, height = image.size; edge = min(width, height); left = (width - edge) // 2; scale = size / edge
    tile = image.crop((left, 0, left + edge, edge)).resize((size, size)); pen = ImageDraw.Draw(tile)
    for points, marked in sorted(lines or [], key=lambda entry: entry[1]):
        pen.line([((x - left) * scale, y * scale) for x, y in points], fill=(255, 220, 40) if marked else (60, 230, 120), width=2 if marked else 1)
    return tile


def turned(head, angle):
    """A head's fine surface and normals turned about its upright axis."""
    c, s = np.cos(angle), np.sin(angle); turn = np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])
    return head.fine @ turn, head.normal @ turn

def bare(head, view='front', size=None, angle=0.0, grazing=False, close=1.0):
    """A head drawn in plain skin: a picture. `close`: drawn this many times larger and its middle kept (the head fills the picture)."""
    surface, normal = turned(head, angle) if angle else (head.fine, head.normal)
    light = dict(light=SHEET['grazing'], ambient=SHEET['dark']) if grazing else {}
    size = size or VIEW['size']; large = int(round(size * close))
    image = Image.fromarray(draw(surface, normal, None, skin=SKIN, view=view, size=large, keep=drawn(head), **light)[0])
    image = image.transpose(Image.FLIP_LEFT_RIGHT) if view == 'side' else image
    edge = (large - size) // 2; lift = int(0.04 * large) if close > 1 else 0
    return image.crop((edge, edge - lift, edge + size, edge - lift + size))

def person_sheet(path, head, atlas, fit, front_photo, profile_photo, title):
    """A fitted head against its own photographs: the front with the mesh's lines over it, the head with the front laid on
    it, the bare head; the profile with the mesh's lines over it, the bare head from the side, and the bare head turned
    three quarters under a grazing light."""
    from PIL import ImageDraw
    size = SHEET['size']
    to_photo = lambda view: (lambda points: pixels(fit, view, atlas.to_model(points.reshape(-1, 3))).reshape(points.shape[:-1] + (2,)))
    at = to_photo('front')(head.fine.reshape(-1, 3)); photo = np.asarray(front_photo).astype(float) / 255
    colours = np.stack([map_coordinates(photo[..., c], [at[:, 1], at[:, 0]], order=1, mode='nearest') for c in range(3)], -1).reshape(head.fine.shape)
    tiles = [square(front_photo, size, mesh_lines(head, to_photo('front'), lambda n: n[..., 0]))]
    tiles.append(Image.fromarray(draw(head.fine, normals_of(head.ground), colours, skin=(1, 1, 1), size=size, keep=drawn(head), unlit=True)[0]))
    tiles.append(bare(head, size=size))
    tiles.append(square(profile_photo, size, mesh_lines(head, to_photo('profile'), lambda n: n[..., 2])) if profile_photo is not None else Image.new('RGB', (size, size), (40, 40, 40)))
    tiles.append(bare(head, 'side', size)); tiles.append(bare(head, size=size, angle=SHEET['turn'], grazing=True))
    out = Image.new('RGB', (size * len(tiles), size + 16), 'white')
    for index, tile in enumerate(tiles): out.paste(tile, (index * size, 16))
    ImageDraw.Draw(out).text((4, 2), title, fill='black'); out.save(path, quality=84)

def bases_sheet(path, heads, photos, grazing=False):
    """The bases of a sex in a row each, the same camera and plain skin: front, three quarters and profile, beside
    reference people of the group (`photos`: { base: [paths] }); or, `grazing`, three quarters and profile of both sexes
    under a grazing light."""
    tile = SHEET['tile']; rows = []
    for base, head in heads.items():
        near = SHEET['close']
        if grazing: tiles = [bare(h, size=tile, angle=SHEET['turn'], grazing=True, close=near) for h in head] + [bare(h, 'side', tile, grazing=True, close=near) for h in head]
        else: tiles = [bare(head, size=tile, close=near), bare(head, size=tile, angle=SHEET['turn'], close=near), bare(head, 'side', tile, close=near)] + [square(Image.open(p).convert('RGB'), tile) for p in photos[base][:3]]
        rows.append(tiles)
    out = Image.new('RGB', (tile * len(rows[0]), tile * len(rows)), 'white')
    for r, tiles in enumerate(rows):
        for c, picture in enumerate(tiles): out.paste(picture, (c * tile, r * tile))
    out.save(path, quality=85)

def measured(topology, fits, landmarks, final, log, title):
    """What the fronts show against what the heads have, over every fit: for each feature (a distance between two
    landmarks over the eyes' span) its spread on the photographs and on the heads, the slope of the head's on the
    photograph's (1: the head has all of a face's departure from the mean; under 1: it keeps that share) and how they
    go together."""
    def features(xy):
        span = (np.linalg.norm(xy[133] - xy[362]) + np.linalg.norm(xy[33] - xy[263])) / 2; d = lambda a, b: np.linalg.norm(xy[a] - xy[b]) / span
        return dict(noseWidth=d(129, 358), noseLength=d(168, 2), lipHeight=d(0, 17), upperLip=d(0, 13), lowerLip=d(14, 17), mouthWidth=d(61, 291), eyeHeight=(d(159, 145) + d(386, 374)) / 2,
                    eyeWidth=(d(33, 133) + d(263, 362)) / 2, browHeight=(d(105, 159) + d(334, 386)) / 2, faceWidth=d(234, 454), jawWidth=d(172, 397), jawLow=d(150, 379), faceHeight=d(10, 152), lowerFace=d(2, 152))
    photo = [features(landmarks[name]) for name in fits]; head = [features(pixels(fits[name], 'front', topology.landmarks(final[name]))) for name in fits]
    log(title); slopes = {}
    for key in photo[0]:
        a = np.array([f[key] for f in photo]); b = np.array([f[key] for f in head]); slopes[key] = float(np.polyfit(a, b, 1)[0])
        log(f'  {key:11s} spread on photographs {a.std():.4f}, on heads {b.std():.4f}; slope {slopes[key]:.2f}; correlation {np.corrcoef(a, b)[0, 1]:.2f}')
    return slopes

def main(work, repo):
    report = open(f'{work}/measures.txt', 'w')
    def log(*parts):
        print(*parts, flush=True); print(*parts, file=report, flush=True)
    only = set(sys.argv[3].split(',')) if len(sys.argv) > 3 else None      # (a trial: these picked people's sheets alone; `fields`: no sheets, fields.npz alone; `bases`: everything but the people's sheets)
    grids = {sex: np.load(f'{work}/grid-{sex}.npz', allow_pickle=True) for sex in SEXES}
    measures = json.load(open(f'{work}/measures.json')); sets = sorted(measures['picks'])
    faces, fronts, picks = (load_fits(f'{work}/fb-{kind}') for kind in ('faces', 'fronts', 'picks'))
    topology = Topology(glob.glob(f'{work}/fb-faces/fb-*.npz')[0])
    # (the nose's wings where the photograph has them: the detector's lean to an average nose: tools/photofaces/ft_wings.py)
    def marks_of_photo(points, path):
        points = np.array(points)[:, :2]
        return widened(points, wing_ratio(np.asarray(Image.open(path).convert('L')).astype(float) / 255, points))
    face_marks = {name: marks_of_photo(measures['faces'][name]['points'], f'{work}/refs/comp/{name}.jpg') for name in faces}
    close_marks = {name: marks_of_photo(measures['fronts'][name]['points'], f'{work}/refs/master/{name}-front.jpg') for name in fronts}
    base_of = {name: base for base, anchors in BASES.items() for name in anchors}; base_ids = list(BASES)
    ids_of = lambda name, code: [f'{name}-{code}{k}' for k in range(1, 5)]
    balanced = lambda value: np.mean([np.mean([value[face] for name in BASES[base] for face in ids_of(name, code)], 0) for base in base_ids for code in SEXES.values()], 0)
    # 1. the fits corrected by what the photographs measure
    raw_mean = balanced({name: fit['points'] for name, fit in faces.items()})
    spread = topology.place_landmarks({**faces, **fronts}, {**face_marks, **close_marks}, raw_mean)
    log(f'landmarks placed on the heads: where a landmark lies differs between fits by {spread * 100:.1f} mm (the middle landmark; a 10 cm head radius)')
    raw = measured(topology, {**faces, **fronts}, {**face_marks, **close_marks}, {name: fit['points'] for name, fit in {**faces, **fronts}.items()}, log, 'FaceBuilder\'s fits against the photographs (290 fronts):')
    log(f'  the middle slope of the features a face\'s pins do not fix: {np.median([raw[key] for key in raw if key not in ("eyeHeight", "eyeWidth", "lowerFace")]):.2f} (EXPRESS.gain is its inverse: {EXPRESS["gain"]})')
    larger = lambda points: raw_mean + EXPRESS['gain'] * (points - raw_mean)
    bias = np.mean([front_miss(topology, fit, larger(fit['points']), marks[name]) for fits_, marks in ((faces, face_marks), (fronts, close_marks)) for name, fit in fits_.items()], 0)
    # (How much of that mean miss is taken for the two's standing disagreement and left out: CORRECT.standing. The landmarks'
    # places on the heads are themselves the fits' mean places, so little of it is disagreement; most is what FaceBuilder's
    # heads cannot do at all and every photograph has, a mouth's corners a little up, lids apart, and left out it was
    # missing from every head.)
    log(f'the landmarks\' mean miss over all fits: mouth corners {bias[[61, 291], 1].mean() * 100:+.2f} mm up, upper lids {bias[[159, 386], 1].mean() * 100:+.2f}, lower lids {bias[[145, 374], 1].mean() * 100:+.2f} (a 10 cm head radius)')
    bias = bias * CORRECT['standing']
    corrected = lambda fit, marks: corrected_points(topology, fit, larger(fit['points']), marks, bias)
    final = {name: corrected(fit, face_marks[name]) for name, fit in faces.items()}
    final_front = {name: corrected(fit, close_marks[name]) for name, fit in fronts.items()}
    final_pick = {}; depth = {}; used = {}
    for name, fit in picks.items():
        points = corrected(fit, close_marks[name]); used[name] = None
        if 'profile_model' in fit and name in measures['profiles']:
            move, share = profile_correction(topology, fit, points, measures['profiles'][name]['edge']); used[name] = share
            if move is not None: points = points + move
        final_pick[name] = points; depth[name] = points - final_front[name] if 'profile_model' in fit else np.zeros_like(points)
    log('profiles used (the share of the face\'s rows whose outline is the face\'s):', {name: round(share, 2) for name, share in used.items() if share is not None and share >= CORRECT['least']})
    log('profiles not used:', {name: (None if share is None else round(share, 2)) for name, share in used.items() if share is None or share < CORRECT['least']})
    measured(topology, {**faces, **fronts}, {**face_marks, **close_marks}, {**final, **final_front}, log, 'the corrected heads against the photographs:')
    # 2. a face's head: the picked person's is the close-up's and the profile's; another face takes the depth its set's picked person's profile added
    for name in sets:
        for code in SEXES.values():
            pick = f'{name}-{measures["picks"][name][code]}'
            for face in ids_of(name, code): final[face] = final_pick[f'{name}-{code}'] if face == pick else final[face] + depth[f'{name}-{code}']
    # 3. the bases, and the mean head
    cells = {(base, code): np.mean([final[face] for name in BASES[base] for face in ids_of(name, code)], 0) for base in base_ids for code in SEXES.values()}
    both = {base: (cells[(base, 'm')] + cells[(base, 'w')]) / 2 for base in base_ids}
    count = {base: len(BASES[base]) for base in base_ids}
    sex_part = {code: sum(count[base] * (cells[(base, code)] - both[base]) for base in base_ids) / sum(count.values()) for code in SEXES.values()}
    mean = np.mean([both[base] for base in base_ids], 0)
    base_points = {(base, code): both[base] + sex_part[code] for base in base_ids for code in SEXES.values()}
    marks_of = topology.landmarks
    log('a man against a woman, the heads\' mean (mm, a 10 cm radius): jaw width', round(float((marks_of(sex_part['m'] - sex_part['w'])[[172, 397], 0] * [-1, 1]).sum() * 100 * 1), 1),
        ', brow forward', round(float(marks_of(sex_part['m'] - sex_part['w'])[[105, 334], 2].mean() * 100), 1), ', nose tip forward', round(float(marks_of(sex_part['m'] - sex_part['w'])[4, 2] * 100), 1), ', chin down', round(float(-marks_of(sex_part['m'] - sex_part['w'])[152, 1] * 100), 1))
    # 4. the templates (a sculpt a sex), which of FaceBuilder's heads each is, and the moves carried to them
    sculpt_fits = load_fits(f'{work}/fb-sculpts'); sculpt_measures = json.load(open(f'{work}/sculpts.json'))
    columns, rows = grids['male']['columns'], grids['male']['rows']; node_row, node_du = np.meshgrid(rows, columns, indexing='ij')
    templates, own, sculpted, atlases, plain_nodes, plane_y = {}, {}, {}, {}, {}, {}
    for sex, code in SEXES.items():
        templates[sex] = template(grids, sex); name = f'sculpt-{code}'; fit = sculpt_fits[name]; rough = 'profile_model' not in fit
        if rough: fit = side_camera(fit, topology)
        points = corrected(fit, np.array(sculpt_measures['fronts'][name]['points'])[:, :2])
        move, share = profile_correction(topology, fit, points, sculpt_measures['profiles'][name]['edge'], rough)
        sculpted[sex] = points + move if move is not None else points
        log(f'the {sex} sculpt as one of FaceBuilder\'s heads: its profile ' + (f'used ({share:.2f} of its rows)' if move is not None else f'NOT used ({share:.2f})') + (', by a camera made from the front\'s' if rough else '') +
            f'; it lies {np.linalg.norm(marks_of(sculpted[sex] - cells[(base_ids[0], code)]), axis=1).mean() * 100:.1f} mm (the landmarks\' mean) from the {base_ids[0]} people of its sex, {np.linalg.norm(marks_of(sculpted[sex] - cells[(base_ids[1], code)]), axis=1).mean() * 100:.1f} mm from the {base_ids[1]}')
    for sex, code in SEXES.items():
        # (which of FaceBuilder's heads a template is: the same mix of the sculpts' own heads as the template is of the sculpts)
        other = 'female' if sex == 'male' else 'male'; share = (1 + TEMPLATE['own'][sex]) / 2; own[sex] = sculpted[sex] * share + sculpted[other] * (1 - share)
        # (the template's landmarks from a drawing of it bare: with a face painted on it the detector reads the paint's mouth and
        # eyes, which are wherever the paint was laid, and not the template's own)
        atlases[sex] = Atlas(templates[sex], landmarks_on(templates[sex], None), topology, own[sex], log)
        plane_y[sex] = (float(grids['male']['planeY']) + float(grids['female']['planeY'])) / 2; plain_nodes[sex] = lattice_of(templates[sex], columns, rows, plane_y[sex])
        log(f'the {sex} sculpt\'s own lattice:', folded(plain_nodes[sex], rows=rows), 'triangles turned over')
    def flat_of(light): return float(np.clip((np.log(max(light, 1e-4)) - np.log(SOCKET['deep'])) / (np.log(SOCKET['flat']) - np.log(SOCKET['deep'])), 0, 1))
    flat = {face: flat_of(measures['faces'][face]['socket']) for face in faces}
    for name in sets:
        for code in SEXES.values(): flat[f'{name}-{measures["picks"][name][code]}'] = flat_of(measures['fronts'][f'{name}-{code}']['socket'])
    flat_cells = {(base, code): np.mean([flat[face] for name in BASES[base] for face in ids_of(name, code)]) for base in base_ids for code in SEXES.values()}
    flat_both = {base: (flat_cells[(base, 'm')] + flat_cells[(base, 'w')]) / 2 for base in base_ids}
    flat_sex = {code: sum(count[base] * (flat_cells[(base, code)] - flat_both[base]) for base in base_ids) / sum(count.values()) for code in SEXES.values()}
    log('how flat the sockets are (0 as the man\'s sculpt, 1 as the woman\'s):', {base: round(float(flat_both[base]), 2) for base in base_ids}, '; a man', round(float(flat_sex['m']), 2), ', a woman', round(float(flat_sex['w']), 2))
    # (The two sculpts are the sockets' two ends themselves: SOCKET.)
    sculpt_flat = dict(male=0.5 - TEMPLATE['own']['male'] / 2, female=0.5 + TEMPLATE['own']['female'] / 2); sex_of = {code: sex for sex, code in SEXES.items()}
    field_of = lambda points, flatness, sex: atlases[sex].closed(atlases[sex].field(points - own[sex]), points - own[sex]) + atlases[sex].socket(2 * (flatness - sculpt_flat[sex]))
    def lattice_moved(field, sex):
        nodes = plain_nodes[sex] + atlases[sex].at(field, node_du, node_row); nodes[:, 0, 2] = 0; nodes[:, -1, 2] = 0; nodes[0] = nodes[0].mean(axis=0) * [0, 1, 0]; nodes[-1] = [0, plane_y[sex], 0]
        return nodes
    # the picked people's sheets
    everything = only is None or 'bases' in only
    for name in sorted(picks):
        if only is not None and name not in only: continue
        code = name[-1]; sex = sex_of[code]; field = field_of(final_pick[name], flat[f'{name[:-2]}-{measures["picks"][name[:-2]][code]}'], sex); head = atlases[sex].moved(field); fit = picks[name]
        profile_photo = Image.open(f'{work}/refs/master/{name}-profile.jpg').convert('RGB') if 'profile_model' in fit else None
        turned_over = folded(lattice_moved(field, sex), rows=rows)
        person_sheet(f'{work}/person-{name}.jpg', head, atlases[sex], fit, Image.open(f'{work}/refs/master/{name}-front.jpg').convert('RGB'), profile_photo,
                     f'{name}: photograph with the mesh over it | photograph on the head | bare | profile with the mesh | bare | three quarters, grazing light. {turned_over} triangles turned over; profile ' + ('not used' if not used[name] or used[name] < CORRECT['least'] else f'used ({used[name]:.2f})'))
        log(f'{name}: sheet made, {turned_over} triangles turned over')
    if not everything and 'fields' not in only: return
    # every face's field, and its lattice
    face_sex = {face: sex for name in sets for sex, code in SEXES.items() for face in ids_of(name, code)}
    fields = {face: field_of(final[face], flat[face], face_sex[face]) for face in sorted(final)}
    turned_over = {face: folded(lattice_moved(field, face_sex[face]), rows=rows) for face, field in fields.items()}
    log('triangles turned over, the 232 faces: most', max(turned_over.values()), ', faces with any', {face: value for face, value in turned_over.items() if value})
    np.savez_compressed(f'{work}/fields.npz', rows=atlases['male'].rows, dus=atlases['male'].dus, triangles=topology.triangles,
                        **{f'{key}:{sex}': value for sex, atlas in atlases.items() for key, value in dict(ids=atlas.ids, weights=atlas.weights.astype(np.float32), found=atlas.found).items()},
                        **{f'field:{face}': field.astype(np.float32) for face, field in fields.items()}, **{f'points:{face}': final[face].astype(np.float32) for face in fields})
    if not everything: return
    # the bases
    out = dict(bases=base_ids, columns=columns.tolist(), rows=rows.tolist(), sexes={}); heads = {}; base_fields = {}
    step = OUT['mesh']
    for sex, code in SEXES.items():
        out['sexes'][sex] = {}; plain = templates[sex]; atlas = atlases[sex]
        mesh = dict(uv=np.stack(np.meshgrid(plain.dus[step // 2::step] + 0.5, 1 - plain.rows[step // 2::step]), -1).astype(np.float32), template=plain.fine[step // 2::step, step // 2::step].astype(np.float32),
                    plain=plain.plain[step // 2::step, step // 2::step].astype(np.float32))
        for base in base_ids:
            field = field_of(base_points[(base, code)], flat_both[base] + flat_sex[code], sex); head = atlas.moved(field); heads[(base, sex)] = head; base_fields[(base, sex)] = field
            nodes = lattice_moved(field, sex)
            Image.fromarray(gridtool.bake(head.ground, head.normal, head.plain)).save(f'{repo}/assets/faces/relief-{sex}-{base}.png', optimize=True)
            out['sexes'][sex][base] = dict(nodes=np.round(nodes, 5).tolist(), table=np.round(table_of(head, *gridtool.GRID['table']), 4).tolist())
            mesh[base] = head.fine[step // 2::step, step // 2::step].astype(np.float32)
            log(f'{sex} {base}: {folded(nodes, rows=rows)} triangles turned over; furthest point from the sculpt {np.linalg.norm(field, axis=-1).max() * 100:.1f} mm')
        np.savez_compressed(f'{work}/heads-{sex}.npz', **mesh)
        photos = {base: [f'{work}/refs/master/{name}-{code}-front.jpg' for name in BASES[base]][:2] + [f'{work}/refs/master/{name}-{code}-profile.jpg' for name in BASES[base] if f'{name}-{code}' not in ('french-m', 'blackSouthAfrican-w', 'mexican-m')][:1] for base in base_ids}
        bases_sheet(f'{work}/bases-{sex}.jpg', {base: heads[(base, sex)] for base in base_ids}, photos)
    bases_sheet(f'{work}/bases-grazing.jpg', {base: [heads[(base, 'male')], heads[(base, 'female')]] for base in base_ids}, None, grazing=True)
    # a man's against a woman's of each base, side by side; and the west of Eurasia's man beside his sculpt and two of his people
    tile = SHEET['tile']; near = SHEET['close']; pair = Image.new('RGB', (tile * 6, tile * len(base_ids)), 'white')
    for r, base in enumerate(base_ids):
        views = [dict(), dict(angle=SHEET['turn']), dict(view='side')]
        for c, (view, sex) in enumerate((view, sex) for view in views for sex in SEXES): pair.paste(bare(heads[(base, sex)], size=tile, close=near, **view), (c * tile, r * tile))
    pair.save(f'{work}/bases-sexes.jpg', quality=85)
    man = Image.new('RGB', (tile * 4, tile * 2), 'white')
    sculpt = templates['male']
    for c, picture in enumerate([bare(sculpt, size=tile, close=near), bare(heads[(base_ids[0], 'male')], size=tile, close=near), square(Image.open(f'{work}/refs/master/british-m-front.jpg').convert('RGB'), tile), square(Image.open(f'{work}/refs/master/swiss-m-front.jpg').convert('RGB'), tile),
                                 bare(sculpt, 'side', tile, close=near), bare(heads[(base_ids[0], 'male')], 'side', tile, close=near), square(Image.open(f'{work}/refs/master/british-m-profile.jpg').convert('RGB'), tile), square(Image.open(f'{work}/refs/master/swiss-m-profile.jpg').convert('RGB'), tile)]): man.paste(picture, ((c % 4) * tile, (c // 4) * tile))
    man.save(f'{work}/man-sculpt-base-people.jpg', quality=85)
    # each set's shares of the bases: the mix of the bases' moves nearest its faces' mean move, over the face's points of FaceBuilder's heads
    front = np.where((mean[:, 2] > 0.25) & (np.abs(mean[:, 0]) < 0.7) & (mean[:, 1] > -1.1) & (mean[:, 1] < 0.9))[0][::6]
    base_move = {base: (both[base] - mean)[front] for base in base_ids}
    set_move = {(name, code): np.mean([final[face] for face in ids_of(name, code)], 0)[front] - mean[front] - sex_part[code][front] for name in sets for code in SEXES.values()}
    strays = np.array([(set_move[(name, code)] - base_move[base]).ravel() for base in base_ids for name in BASES[base] for code in SEXES.values()])
    _, sizes, ways = np.linalg.svd(strays, full_matrices=False)
    kept = int(np.argmax(np.cumsum(sizes ** 2) / (sizes ** 2).sum() >= SHARES['left'])) + 1; ways = ways[:kept]
    log('ways the anchors differ among themselves left out:', kept, ', share of their differing:', round(float((sizes[:kept] ** 2).sum() / (sizes ** 2).sum()), 2))
    without = lambda vector: vector - ways.T @ (ways @ vector)
    def shares_for(move):
        shares = simplex_shares(without(move.ravel()), [without(base_move[base].ravel()) for base in base_ids]); shares[shares < SHARES['least']] = 0
        return shares / shares.sum()
    face_rows = [r for r in range(len(rows)) if FIELD['rows'][0] <= rows[r] <= FIELD['rows'][1]][::OUT['probe']]; face_columns = [c for c in range(len(columns)) if columns[c] <= FIELD['round']][::OUT['probe']]
    probes = [(r, c) for r in face_rows for c in face_columns]; probe_row = np.array([rows[r] for r, _ in probes]); probe_du = np.array([columns[c] for _, c in probes])
    read = lambda field, sex: atlases[sex].at(field, probe_du, probe_row)
    face_moves = {face: read(field, face_sex[face]) for face, field in fields.items()}
    fits = dict(bases=base_ids, anchors=BASES, probes=probes, sexes={}, sets={}, faces={})
    for sex in SEXES: fits['sexes'][sex] = {base: np.round(read(base_fields[(base, sex)], sex), 5).tolist() for base in base_ids}
    rms = lambda move: float(np.sqrt((move ** 2).sum(-1).mean())) * 100
    log('each set\'s shares of the bases, and how far (mm, root mean square over the face; a 10 cm radius) its faces\' mean head lies from that mix | from its sex\'s sculpt | from the nearest single base:')
    for name in sets:
        apart = {code: shares_for(set_move[(name, code)]) for code in SEXES.values()}; together = shares_for((set_move[(name, 'm')] + set_move[(name, 'w')]) / 2)
        fits['sets'][name] = dict(group=measures['picks'][name]['group'], picks={sex: measures['picks'][name][code] for sex, code in SEXES.items()}, shares={}); line = []
        for sex, code in SEXES.items():
            mixed = (1 - SHARES['own']) * together + SHARES['own'] * apart[code]; mixed[mixed < SHARES['least']] = 0; mixed /= mixed.sum()
            fits['sets'][name]['shares'][sex] = {base: round(float(share), 3) for base, share in zip(base_ids, mixed) if share > 0}
            its = np.mean([face_moves[face] for face in ids_of(name, code)], 0); bases_at = {base: np.array(fits['sexes'][sex][base]) for base in base_ids}
            line.append(f'{code} {fits["sets"][name]["shares"][sex]} {rms(its - sum(share * bases_at[base] for base, share in zip(base_ids, mixed))):.1f} | {rms(its):.1f} | {min(rms(its - bases_at[base]) for base in base_ids):.1f}')
        log(name.ljust(18), ' ;  '.join(line))
    for name in sets:
        for sex, code in SEXES.items():
            for face in ids_of(name, code): fits['faces'][face] = dict(set=name, sex=sex, move=np.round(face_moves[face], 5).tolist())
    json.dump(out, open(f'{work}/bases.json', 'w')); json.dump(fits, open(f'{work}/fits.json', 'w'))
    log('written: bases.json, fits.json, fields.npz, heads-<sex>.npz, person-*.jpg, bases-<sex>.jpg, bases-grazing.jpg, bases-sexes.jpg, man-sculpt-base-people.jpg, measures.txt; assets/faces/relief-<sex>-<base>.png')

if __name__ == '__main__': main(sys.argv[1], sys.argv[2])
