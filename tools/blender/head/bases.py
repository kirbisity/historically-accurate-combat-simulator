# <python with mediapipe> bases.py <work folder> <repo> : the base heads, fitted to the reference faces.
#
# The work folder holds grid-<sex>.npz (grid.py: the two sculpted heads laid out on the photo atlas) and measures.json
# (measure.py: every reference face's landmarks and socket light, every profile's outline). A head is fitted to each of the
# master sheets' people (the picked man and woman of each set: a close-up front and a profile), and a base head is the
# average of the fitted heads of its group:
#
#   1. The template. The two sculpts are one man and one woman, each of one ancestry (the man's reads European, long-headed,
#      heavy-browed, his eyes set deep; the woman's East Asian, round, her mid-face flat), so neither is a sex's head. Both
#      are laid out on the same atlas, point for point, so they can be mixed: a person's template is their mean, with
#      `sexDetail` of the sculpt of his or her own sex left in it, and round the eyes the mix that the photograph's own
#      socket light asks for (TEMPLATE.socket: the deep-set sculpt for sockets in shadow, the flat one for lit ones).
#   2. The fit. A person's head is FaceBuilder's (facebuilder.py: a statistical head model solved to the front and the
#      profile, fb-<person>.npz). The template is drawn as a photograph would show it (headview.py, 95 mm), a face
#      detector finds its landmarks on the drawing, and the template is warped (the smoothest warp of space through the
#      landmarks' moves) until each landmark's point lies on FaceBuilder's head where the same landmark lies on the
#      person's photograph; then the face's surface is laid on FaceBuilder's surface (SCAN). The atlas stays where it was
#      on the template, so the photo atlas's eyes, nose and mouth lie on the fitted head's. Only the face is taken: from
#      the ears back the head is the template's (SCAN.keep).
#      A person with no FaceBuilder head is fitted from the photographs alone (fit_head): the detector's landmarks say
#      where a point is across and up the face, the profile's outline (laid on the template's own) how far forward the
#      middle line is, the socket light how deep the eyes are set, and nothing says how far forward the cheeks are. That
#      was the first route; its heads all kept the template's look (the detector's landmarks are drawn towards an average
#      face), and it is kept for a reference set that FaceBuilder has not been run on.
#   3. The bases. A base's head for a sex is the mean of its anchor people's fitted heads of both sexes, plus the sex's
#      own departure, the same for every base (TARGETS.additive): the sex is its own axis, so a base reads as the same
#      ancestry on a man and on a woman.
#   4. What it writes: bases.json (each base's lattice and hair ground, for tools/headbases.mjs), relief-<sex>-<base>.png
#      (assets/faces/: the base's relief normal map, baked as grid.py bakes the sculpt's), fits.json (each set's shares of
#      the bases and each face's landmarks, for tools/facefits.mjs), heads-<sex>.npz (the heads as meshes, for blend.py),
#      person-<set>-<m|w>.jpg (each fitted head against its own photographs: the mesh's lines over the photograph, the
#      photograph laid on the head, the bare head) and check-<base>-<sex>.jpg (each base beside its reference faces).
import sys, os, json, numpy as np
from itertools import combinations
from scipy.interpolate import RBFInterpolator
from scipy.ndimage import gaussian_filter, gaussian_filter1d, map_coordinates
from scipy.spatial import cKDTree
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import grid as gridtool
from headview import VIEW, draw, project, normals_of, atlas_colours

# The bases and the reference sets each is anchored on (the sets' ids: refs.py). Why these five: of the 29 sets' mean
# shapes, three groups stand clear of each other (sub-Saharan African; East Asian; European with West Asian, which the
# landmarks do not tell apart: an Afghan or Iranian set lies among the European ones), and what those three leave
# unexplained is mostly two more: the Southeast Asian sets and the Andean one, neither a mix of the three (a mix of the
# three explains none of the Thai, Filipino or Andean sets' departure from the mean; a base each takes the unexplained
# share of all the sets' variance from 38 % to 26 %; a West Asian base, 37 %). The reference notes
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
    # How much of the sculpt's own sex is left in a sex's template (0: both sexes start from the same mean head, 1: each
    # from its own sculpt). The sculpts differ by more than sex (a heavy-browed long head against a round flat one), and
    # whatever of that the landmarks do not reach stays in every base of that sex: at 1 the women's bases all kept the
    # woman's sculpt's flat mid-face. A third keeps a man's heavier brow and a woman's fuller cheek.
    sexDetail=0.3,
    rowsDrawn=0.9,        # the head is drawn down to this row, just under the jaw line where the game closes it: under it is the cut neck
    # Round the eyes (between these rows, this far round from the middle, fading over `soft`) the mix is the photograph's:
    # the man's sculpt (eyes set deep under the brow) for sockets as dark as `deep` (measure.py socket_light: the darkest
    # twentieth of the close-ups), the woman's (flat) for ones as light as `flat` (the lightest twentieth), between them by
    # the light's logarithm (a shadow's depth is a ratio).
    socket=dict(rows=(0.355, 0.5), round=0.15, soft=0.03, deep=0.04, flat=0.70),
)
TARGETS = dict(
    additive=True,        # a base's target for a sex: the mean, plus the base's departure, plus the sex's
    # The profiles: read between these rows of the atlas' middle line (over the brow to the chin's underside: hair, hats
    # and headbands cover the forehead above it in half the photographs, and the forehead stays the template's), laid on
    # the template's between `fitRows` (brow to chin), a departure further than `reach`
    # (head radii) from the template's profile not the face (a hat's brim, a collar, a stray piece of the cut).
    profileRows=(0.34, 0.9), fitRows=(0.37, 0.88), reach=0.22, samples=96, trim=0.9,
    # A face (brow to chin) is about `face` of a profile picture's width; laid from these sizes of that. The nose's tip is
    # looked for among these rows of the picture.
    face=0.55, sizes=(0.7, 0.8, 0.9, 1.0, 1.1, 1.25, 1.4), tipRows=(0.2, 0.8),
    # A profile that lies further than this from the template's (head radii, the mean over the face) was not laid on it
    # (a beard, a turned head, a cut gone wrong): the person is fitted without it.
    most=0.02,
)
FIT = dict(
    rounds=3,             # draw, detect, warp: the detector's reading settles in two or three
    gain=0.8,             # of what is left each round (the detector's reading of a drawing wanders a pixel or so)
    smoothing=3e-4,       # the warp passes this near its landmarks, not through them: neighbours a millimetre apart disagree
    along=1.5,            # the profile's miss is smoothed over this many of its samples (a sample is 0.8 mm of the profile)
    coarse=8,             # the warp is worked out at every eighth point of the fine picture and read between (it is smooth)
    # Where the photographs say nothing the head stays the template's: these are held still. The back of the head and the
    # crown (x under `back`, or above `crown`), for every direction; for depth (forward), every front landmark further
    # than `side` (head radii) from the middle line as well: the profile moves the nose, the lips and the chin, not the cheeks.
    back=-0.15, crown=0.95, side=0.36, holds=140, browRow=0.4, fade=0.15, neck=0.93,
    skin=(0.80, 0.62, 0.52),
)
SHARES = dict(
    # A set's shares of the bases: the mix nearest its mean face (front landmarks and profile, each coordinate weighed by
    # how little it varies among the anchor sets of one base: a coordinate that differs between sets of one ancestry says
    # nothing of ancestry). The profile counts for `profile` of the whole; a share under `least` is noise and is dropped.
    profile=0.4, least=0.1, ways=12,
    # A sex's shares are the set's (both sexes' faces together), with `own` of that sex's own fit: ancestry is the set's,
    # not the sex's, and a sex's four faces alone give a noisier mix.
    own=0.25,
)
OUT = dict(mesh=4, scale=10000)   # the meshes for Blender: every `mesh`-th point of the fine picture

# ---- the reference faces ---------------------------------------------------------------------------------------------

def similarity(a, b, mirror=False):
    """The scale, turn and shift that take points `a` nearest to `b` (least squares): b ~ k * a @ r + t. `mirror`: the
    turn may be a mirror's (between two frames of opposite hands)."""
    ca, cb = a.mean(0), b.mean(0); A, B = a - ca, b - cb
    u, s, vt = np.linalg.svd(A.T @ B); r = u @ vt
    if np.linalg.det(r) < 0 and not mirror: u[:, -1] *= -1; s[-1] *= -1; r = u @ vt
    k = s.sum() / (A ** 2).sum()
    return k, r, cb - k * ca @ r

def procrustes(shapes, rounds=6):
    """Shapes [n, points, 3] brought to one pose and size about their mean: (aligned, mean), the mean upright (eyes level,
    forehead over chin) and of unit size."""
    X = shapes - shapes.mean(1, keepdims=True); X = X / np.sqrt((X ** 2).sum((1, 2), keepdims=True))
    mean = X[0]
    for _ in range(rounds):
        X = np.array([(lambda k, r, t: k * x @ r + t)(*similarity(x, mean)) for x in X])
        mean = X.mean(0); mean -= mean.mean(0); mean /= np.sqrt((mean ** 2).sum())
        level = np.arctan2(*(mean[263] - mean[33])[[1, 0]]); c, s = np.cos(-level), np.sin(-level)
        mean = mean @ np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]]).T
        pitch = np.arctan2(*(mean[152] - mean[10])[[2, 1]]); c, s = np.cos(pitch), np.sin(pitch)
        mean = mean @ np.array([[1, 0, 0], [0, c, s], [0, -s, c]]).T
    X = np.array([(lambda k, r, t: k * x @ r + t)(*similarity(x, mean)) for x in X])
    return X, mean

def mirror_map(mean):
    """Each landmark's twin on the other side of the face (itself on the middle line)."""
    twin = np.array([np.argmin(((mean[:, :2] - [-p[0], p[1]]) ** 2).sum(1)) for p in mean])
    return np.where(twin[twin] == np.arange(len(mean)), twin, np.arange(len(mean)))

def symmetric(xy, twin):
    """Front landmarks [.., points, 2] made the same on both sides."""
    return (xy + xy[..., twin, :] * [-1, 1]) / 2

def edge_curve(profile):
    """A measured profile's front edge as points (x forward, y up; picture widths), its rows without a head left out."""
    edge = np.array(profile['edge'], float); rows = np.where(edge >= 0)[0]
    return np.stack([-gaussian_filter1d(edge[rows], 1.5), -rows.astype(float)], 1) / profile['size'][0]

def lay_curve(curve, reference, fit):
    """A photograph's profile (points top to bottom, x forward, y up, picture widths) laid on the reference profile
    (points [n, 2], top to bottom; `fit` those of them to lay it by, brow to chin). From several sizes, the nose's tip on
    the reference's (the point furthest forward among the picture's middle rows: over them a fringe of hair, under them a
    collar, may stand further), the similarity that brings the two nearest, each to the other: the reference's points to
    the outline, and the outline between the reference's top and bottom to the reference. Laid one way only, a face laid
    half as large again still finds an outline near every point of it, in the hair and the collar; the other way, its
    real chin and throat then lie far from the reference. The worst tenth is left out each way. Returns the curve in the
    reference's frame and how near the two lie (the mean distance, reference units)."""
    target = reference[fit]; ref_tip = target[np.argmax(target[:, 0])]
    span = np.ptp(curve[:, 1]); middle = (curve[:, 1] < curve[0, 1] - TARGETS['tipRows'][0] * span) & (curve[:, 1] > curve[0, 1] - TARGETS['tipRows'][1] * span)
    tip = curve[int(np.argmax(np.where(middle, curve[:, 0], -np.inf)))]
    def both_ways(moved):
        face = moved[(moved[:, 1] <= target[0, 1]) & (moved[:, 1] >= target[-1, 1])]
        if len(face) < 8: return None
        distance, nearest = cKDTree(moved).query(target); back, onto = cKDTree(target).query(face)
        return face, distance, nearest, back, onto
    best = None
    for size in TARGETS['sizes']:
        moved = (curve - tip) * size * np.ptp(target[:, 1]) / TARGETS['face'] + ref_tip
        for _ in range(40):
            found = both_ways(moved)
            if found is None: break
            face, distance, nearest, back, onto = found
            keep = distance <= np.quantile(distance, TARGETS['trim']); kept = back <= np.quantile(back, TARGETS['trim'])
            k, r, t = similarity(np.concatenate([moved[nearest[keep]], face[kept]]), np.concatenate([target[keep], target[onto[kept]]])); moved = k * moved @ r + t
        found = both_ways(moved)
        if found is None: continue
        _, distance, _, back, _ = found
        cost = (np.sort(distance)[:int(TARGETS['trim'] * len(distance))].mean() + np.sort(back)[:int(TARGETS['trim'] * len(back))].mean()) / 2
        if best is None or cost < best[0]: best = (cost, moved)
    return (best[1], best[0]) if best else (curve, np.inf)

def curve_pixels(profile, laid):
    """The laying of a profile as a function: points of the reference's frame ([n, 2], x forward, y up) to the
    photograph's pixels."""
    curve = edge_curve(profile); k, r, t = similarity(laid, curve) if laid is not curve else (1, np.eye(2), np.zeros(2)); width = profile['size'][0]
    return lambda points: (k * points @ r + t) * [-width, -width]

def curve_normals(curve):
    """A profile's outward normals (in its own plane), top to bottom."""
    tangent = np.gradient(curve, axis=0); tangent /= np.maximum(np.linalg.norm(tangent, axis=1, keepdims=True), 1e-12)
    normal = np.stack([-tangent[:, 1], tangent[:, 0]], 1)
    return normal if normal[np.argmax(curve[:, 0]), 0] > 0 or normal[:, 0].mean() > 0 else -normal

def departure(reference, normals, curve):
    """How far a laid curve stands from each of the reference profile's points, along the reference's normal (NaN where
    it is further than the face can be: TARGETS.reach)."""
    dense = np.stack([np.interp(np.linspace(0, len(curve) - 1, 8 * len(curve)), np.arange(len(curve)), curve[:, axis]) for axis in range(2)], 1)
    _, nearest = cKDTree(dense).query(reference); along = ((dense[nearest] - reference) * normals).sum(1)
    off = np.linalg.norm(dense[nearest] - reference - along[:, None] * normals, axis=1)
    return np.where((np.abs(along) < TARGETS['reach']) & (off < TARGETS['reach'] / 2), along, np.nan)

# ---- the head -----------------------------------------------------------------------------------------------------------

# The detector's landmarks round the two eyes' openings (MediaPipe Face Mesh's own numbering).
EYES = [33, 7, 163, 144, 145, 153, 154, 155, 133, 173, 157, 158, 159, 160, 161, 246, 263, 249, 390, 373, 374, 380, 381, 382, 362, 398, 384, 385, 386, 387, 388, 466]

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

def socket_share(light):
    """How flat a face's sockets are, 0 (set deep) to 1 (flat), from their light (measure.py socket_light)."""
    deep, flat = np.log(TEMPLATE['socket']['deep']), np.log(TEMPLATE['socket']['flat'])
    return float(np.clip((np.log(max(light, 1e-4)) - deep) / (flat - deep), 0, 1))

def template(grids, sex, flat=None):
    """A sex's template: the two sculpts' mean, with TEMPLATE.sexDetail of this sex's own; round the eyes, `flat` of the
    flat-faced sculpt (socket_share) if it is given."""
    man, woman = grids['male'], grids['female']
    share = (1 + TEMPLATE['sexDetail']) / 2
    H, W = man['fine'].shape[:2]
    of_man = np.full((H, W, 1), share if sex == 'male' else 1 - share)
    if flat is not None:
        spec = TEMPLATE['socket']; rows = (np.arange(H) + 0.5) / H; dus = np.abs((np.arange(W) + 0.5) / W - 0.5)
        step = lambda x: np.clip(x, 0, 1) ** 2 * (3 - 2 * np.clip(x, 0, 1))
        region = (step((rows - spec['rows'][0]) / spec['soft']) * step((spec['rows'][1] - rows) / spec['soft']))[:, None] * step((spec['round'] - dus) / spec['soft'])[None]
        of_man = of_man * (1 - region[..., None]) + (1 - flat) * region[..., None]
    mix = lambda name: man[name].astype(float) * of_man + woman[name].astype(float) * (1 - of_man)
    normal = mix('fineNormal'); normal /= np.maximum(np.linalg.norm(normal, axis=-1, keepdims=True), 1e-12)
    return Head(mix('fine'), mix('ground'), normal, np.maximum(man['plain'], woman['plain']).astype(float))

def drawn(head):
    """The points of a head that are drawn: down to TEMPLATE.rowsDrawn, without the cut under the jaw."""
    return (head.rows < TEMPLATE['rowsDrawn'])[:, None] & ~((head.plain > 0.5) & (head.rows > 0.8)[:, None])

class Detector:
    """The landmark detector on a drawing of a head, read back onto the head."""
    def __init__(self, mean, twin, albedo):
        import mediapipe as mp
        self.mesh = mp.solutions.face_mesh.FaceMesh(static_image_mode=True, max_num_faces=1, refine_landmarks=True, min_detection_confidence=0.2)
        self.mean, self.twin, self.albedo = mean, twin, albedo
    def see(self, head):
        """The landmarks the detector finds on the head: their places in the reference faces' frame [468, 2], the points
        of the head they lie on [468, 3] (both made the same on both sides), and what a step in the frame is on the head
        there ([468, 2, 2]: frame steps to [up, to the head's left], head radii). Also the drawing."""
        image, index, cam = draw(head.fine, normals_of(head.ground), self.albedo, skin=FIT['skin'], keep=drawn(head))
        found = self.mesh.process(image)
        if not found.multi_face_landmarks: raise RuntimeError('no face found on the drawing')
        size = cam['size']; raw = np.array([[p.x * size, p.y * size, p.z * size] for p in found.multi_face_landmarks[0].landmark[:468]])
        k, r, t = similarity(raw, self.mean); frame = (k * raw @ r + t)[:, :2]
        # the head's point under each landmark: the nearest drawn pixel's
        seen = np.argwhere(index >= 0); tree = cKDTree(seen[:, ::-1]); _, nearest = tree.query(raw[:, :2])
        points = head.fine.reshape(-1, 3)[index[seen[nearest, 0], seen[nearest, 1]]]
        _, depth = project(points, cam)
        # frame = pixels @ (k r)[:2, :2] (+ depth's part, left be): pixels = frame @ inverse; up = -pixels down, left = -pixels right (the camera's right is the head's right)
        back = np.linalg.inv(k * r[:2, :2])
        step = np.einsum('ab,nbc->nac', back, np.array([[[0, -1], [-1, 0]]]) * (depth / cam['focal'])[:, None, None])   # [n, frame axis, (up, left)]
        frame = symmetric(frame, self.twin)
        points = (points + points[self.twin] * [1, 1, -1]) / 2
        step = (step + step[self.twin] * np.array([[1, -1], [1, -1]]) * np.array([[-1], [1]])) / 2
        self.raw = raw[:, :2]            # (the landmarks' own pixels on the drawing: for laying a photograph over it)
        return frame, points, step, image

def holds(head, neck=True, back=None):
    """Points of the head that the photographs say nothing of (behind `back`, FIT.back unless given, and over FIT.crown;
    the cut neck too unless `neck` is off): spread evenly, both sides."""
    back = FIT['back'] if back is None else back
    step = max(1, int(np.sqrt(head.fine.shape[0] * head.fine.shape[1] / 2 / (FIT['holds'] * 6))))
    points = head.ground[step // 2::step, head.ground.shape[1] // 2::step].reshape(-1, 3)
    low = np.repeat(head.rows[step // 2::step], head.ground[step // 2::step, head.ground.shape[1] // 2::step].shape[1]) > FIT['neck']
    # (And the cut neck, all round: under the face nothing is known, and a warp left free there runs on as it left the jaw.)
    points = points[(((points[:, 0] < back) | (points[:, 1] > FIT['crown'])) & (points[:, 1] > -1.1)) | (low & neck)]
    points = points[np.linspace(0, len(points) - 1, min(len(points), FIT['holds'])).astype(int)]
    return np.concatenate([points, points * [1, 1, -1]])

def warp_of(centres, moves, smoothing=None):
    """The smoothest move of space (least bending) that passes near each centre's move: a function of points [n, 3]."""
    centres, index = np.unique(np.round(centres, 5), axis=0, return_index=True)
    # (The cubic kernel: the linear one, which bends least in space, comes to a point at every centre, and a row of
    # centres along the profile that disagree by a tenth of a millimetre was a row of pimples down the forehead.)
    field = RBFInterpolator(centres, np.asarray(moves)[index], kernel='cubic', smoothing=FIT['smoothing'] if smoothing is None else smoothing, degree=1)
    return field

def apply_warp(head, fields):
    """The head moved by a move of space given as its three directions' fields (each a function of points, or None): its
    surfaces moved, its normals turned as the move turns them. Worked out at every FIT.coarse-th point and read between."""
    step = FIT['coarse']; H, W = head.fine.shape[:2]
    rows = np.arange(step // 2, H, step); columns = np.arange(step // 2, W, step)
    def moved(surface, with_slope=False):
        points = surface[np.ix_(rows, columns)].reshape(-1, 3)
        shift = np.stack([field(points) if field is not None else np.zeros(len(points)) for field in fields], -1)
        out = [shift]
        if with_slope:
            for axis in range(3):
                nudged = points.copy(); nudged[:, axis] += 1e-3
                out.append((np.stack([field(nudged) if field is not None else np.zeros(len(points)) for field in fields], -1) - shift) / 1e-3)
        i = (np.arange(H) - rows[0]) / step; j = (np.arange(W) - columns[0]) / step
        I, J = np.meshgrid(np.clip(i, 0, len(rows) - 1), j, indexing='ij')
        return [np.stack([map_coordinates(part.reshape(len(rows), len(columns), 3)[..., axis], [I, J], order=1, mode='grid-wrap') for axis in range(3)], -1) for part in out]
    shift, dx, dy, dz = moved(head.fine, True)
    # a normal is turned by the inverse transpose of the move's slope: J[a][b] = d(new a) / d(old b)
    J = np.eye(3) + np.stack([dx, dy, dz], -1)
    normal = np.linalg.solve(np.swapaxes(J, -1, -2), head.normal[..., None])[..., 0]
    normal /= np.maximum(np.linalg.norm(normal, axis=-1, keepdims=True), 1e-12)
    out = Head(head.fine + shift, head.ground + moved(head.ground)[0], normal, head.plain)
    # the head stays the same on both sides and its middle line in the middle
    for surface in (out.fine, out.ground):
        surface[:] = (surface + surface[:, ::-1] * [1, 1, -1]) / 2
    out.normal = out.normal + out.normal[:, ::-1] * [1, 1, -1]; out.normal /= np.maximum(np.linalg.norm(out.normal, axis=-1, keepdims=True), 1e-12)
    return out

def fit_head(start, detector, front_target, profile_target, rows, log):
    """The template warped until the detector sees `front_target` on it ([468, 2], the reference frame) and its profile
    lies on `profile_target` ([n, 2] at atlas `rows`, or None). Returns the head and the last reading."""
    head = start.copy(); still = holds(start); best = None
    # (The profile's top end fades in over FIT.fade of its samples: above it nothing is known, and a step there is a ridge.)
    fade = np.clip(np.arange(len(rows)) / (FIT['fade'] * len(rows)), 0, 1) ** 2 * (3 - 2 * np.clip(np.arange(len(rows)) / (FIT['fade'] * len(rows)), 0, 1))
    for round_ in range(FIT['rounds'] + 1):
        frame, points, step, image = detector.see(head)
        miss = front_target - frame
        move = np.einsum('na,nab->nb', miss, step)             # [n, (up, left)]
        line = head.midline(rows); normals = curve_normals(line)
        if profile_target is not None:
            _, nearest = cKDTree(profile_target['dense']).query(line)
            along = ((profile_target['dense'][nearest] - line) * normals).sum(1)
            along = gaussian_filter1d(np.where(profile_target['known'], along, 0.0), FIT['along']) * fade
        else: along = np.zeros(len(line))
        score = np.sqrt((move ** 2).sum(1)).mean() + np.abs(along).mean()
        log(f'    round {round_}: front {np.sqrt((move ** 2).sum(1)).mean() * 100:.2f} profile {np.abs(along).mean() * 100:.2f} (mean miss, mm on a 10 cm radius)')
        # (The detector's reading of a drawing wanders: the round that read nearest is kept, not the last.)
        if best is None or score < best[0]: best = (score, head, dict(frame=frame, points=points, step=step, image=image, line=line, normals=normals, raw=detector.raw, miss=(float(np.sqrt((move ** 2).sum(1)).mean()), float(np.abs(along).mean()))))
        if round_ == FIT['rounds']: break
        gain = FIT['gain']; line3 = np.concatenate([line, np.zeros((len(line), 1))], 1)
        known = profile_target['known'] if profile_target is not None else np.zeros(len(line), bool)
        # (Below the brow only: the forehead is one broad surface, and comes forward or goes back with its middle line.)
        sides = (np.abs(points[:, 2]) > FIT['side']) & (points[:, 1] < line[np.argmin(np.abs(rows - FIT['browRow'])), 1])
        # (And the eyes, inner corners and all: an eye sits where its socket puts it, and a nose's root that the profile
        # moves back or forward leaves it there, flat between the eyes or standing before them.)
        sides[EYES] = True
        # forward: the profile's, and nothing off the middle line or at the back
        forward = warp_of(np.concatenate([line3[known], points[sides], still]), np.concatenate([gain * along[known] * normals[known, 0], np.zeros(sides.sum()), np.zeros(len(still))]))
        up = warp_of(np.concatenate([points, line3[known], still]), np.concatenate([gain * move[:, 0], gain * along[known] * normals[known, 1], np.zeros(len(still))]))
        across = warp_of(np.concatenate([points, line3, still]), np.concatenate([gain * move[:, 1], np.zeros(len(line3)), np.zeros(len(still))]))
        head = apply_warp(head, (forward, up, across))
    return best[1], best[2]

# ---- a head fitted by FaceBuilder as the target -------------------------------------------------------------------------

SCAN = dict(
    # The landmarks' warp: draw, detect, move the landmarks' points onto the scan's, `rounds` times. Passed well clear of
    # (`smoothing`): where the detector puts a landmark on the photograph and on the drawing differ by a few millimetres,
    # and on a nose's side that is as much again in depth. It places the features; the surface is laid after.
    rounds=1, smoothing=3e-3,
    # Then the face's surface is laid on the scan's: each point moved along the scan's normal onto the scan's surface
    # nearest it (`snaps` times, the move smoothed over `soft` points of the fine picture: 4 mm), no further than `reach`
    # (head radii), where the scan's surface faces as the head's does (their normals within `facing`).
    snaps=2, soft=9.0, reach=0.12, facing=0.5, whole=2, every=24, hold=-0.6,
    # The face and the head's sides before the ears: this far round from its middle (fading over `fade`) and between these
    # rows (hairline to the chin's underside, fading over `rowFade`), and not round the ears' places and the cut (the
    # template's own `plain`, spread a little). Behind
    # that the head is the template's as the landmarks' warp left it: the scan has a neck and ears where the game's head
    # is closed and bare, and the hair and the helmets are drawn round the template's skull.
    round=0.27, fade=0.12, rows=(0.2, 0.88), rowFade=0.04,
    ear=dict(x=(-0.5, 0.3), y=(-0.75, 0.25), out=0.55),
    # What is kept of each step (fit_to_scan): the share round from the face's middle over which it fades from all to none,
    # and the rows it is kept between (fading over `fade` after each).
    keep=dict(landmarks=dict(round=(0.24, 0.34), rows=(0.1, 0.89), fade=0.05), surface=dict(round=(0.13, 0.25), rows=(0.19, 0.86), fade=0.04)),     # head radii, the head's own frame: from behind the ear to the cheekbone's back, the jaw's angle to the temple
)

class Scan:
    """A person's head as FaceBuilder fitted it (facebuilder.py's fb-<person>.npz), with its views' cameras."""
    def __init__(self, path):
        data = np.load(path); self.points = data['points'].astype(float); faces = data['faces']
        triangles = np.concatenate([faces[:, :3], faces[faces[:, 3] != faces[:, 2]][:, [0, 2, 3]]])
        normal = np.zeros_like(self.points); cross = np.cross(self.points[triangles[:, 1]] - self.points[triangles[:, 0]], self.points[triangles[:, 2]] - self.points[triangles[:, 0]])
        for corner in range(3): np.add.at(normal, triangles[:, corner], cross)
        self.normals = normal / np.maximum(np.linalg.norm(normal, axis=1, keepdims=True), 1e-12)
        if (self.normals * (self.points - self.points.mean(0))).sum(1).mean() < 0: self.normals = -self.normals
        self.views = {view: dict(model=data[f'{view}_model'], projection=data[f'{view}_projection'], size=data[f'{view}_size']) for view in ('front', 'profile') if f'{view}_model' in data}
        self.to_head = None
    def pixels(self, view, points):
        """Where points of the scan's own space fall in a view's photograph: pixels [n, 2] (x right, y down), and whether each faces the camera needs the normals: see `seen`."""
        cam = self.views[view]; clip = np.concatenate([points, np.ones((len(points), 1))], 1) @ cam['model'].T @ cam['projection'].T
        xy = clip[:, :2] / clip[:, 3:4]
        return np.stack([xy[:, 0], cam['size'][1] - xy[:, 1]], 1)
    def seen(self, view):
        """The scan's points that face a view's camera."""
        cam = self.views[view]; turned = self.normals @ cam['model'][:3, :3].T
        return turned[:, 2] > 0.15
    def under(self, landmarks):
        """The scan's points under a front photograph's landmarks (pixels [n, 2]): read between the scan's points that face the camera."""
        from scipy.interpolate import LinearNDInterpolator, NearestNDInterpolator
        seen = self.seen('front'); xy = self.pixels('front', self.points[seen])
        between = LinearNDInterpolator(xy, self.points[seen]); nearest = NearestNDInterpolator(xy, self.points[seen])
        found = between(landmarks); missing = np.isnan(found).any(1); found[missing] = nearest(landmarks[missing])
        return found
    def lay(self, scan_points, head_points):
        """The scan laid in the head's frame by the points the two share (a mirror's turn allowed: the frames' hands differ)."""
        k, r, t = similarity(scan_points, head_points, mirror=True)
        self.to_head = lambda points: k * points @ r + t; self.from_head = lambda points: (points - t) @ r.T / k
        surface = self.to_head(self.points); facing = self.normals @ r
        # (Without the scan's ears and the side of the head round them, SCAN.ear: the game's head is bare there and has
        # ears of its own, and a cheek laid on the front of the scan's ear was a ridge down the side of the face.)
        box = SCAN['ear']; kept = ~((surface[:, 0] > box['x'][0]) & (surface[:, 0] < box['x'][1]) & (surface[:, 1] > box['y'][0]) & (surface[:, 1] < box['y'][1]) & (np.abs(surface[:, 2]) > box['out']))
        self.surface, self.facing = surface[kept], facing[kept]
        # (both sides alike, as the head is)
        self.tree = cKDTree(np.concatenate([self.surface, self.surface * [1, 1, -1]])); self.both = np.concatenate([self.surface, self.surface * [1, 1, -1]]); self.both_facing = np.concatenate([self.facing, self.facing * [1, 1, -1]])
    def photo_pixels(self, view):
        """A function of points of the head's frame giving their pixels in a view's photograph."""
        return lambda points: self.pixels(view, self.from_head(points.reshape(-1, 3))).reshape(points.shape[:-1] + (2,))

def snap_to_scan(head, scan):
    """The head's surface laid on the scan's between the landmarks (SCAN): returns the head moved."""
    H, W = head.fine.shape[:2]
    step = lambda x: np.clip(x, 0, 1) ** 2 * (3 - 2 * np.clip(x, 0, 1))
    region = (step((head.rows - SCAN['rows'][0]) / SCAN['rowFade'] + 1) * step((SCAN['rows'][1] - head.rows) / SCAN['rowFade'] + 1))[:, None] * step((SCAN['round'] - np.abs(head.dus)) / SCAN['fade'] + 1)[None]
    region = region * (1 - np.clip(gaussian_filter(head.plain, 8, mode=('nearest', 'wrap')) * 3, 0, 1))
    # First as one smooth warp of the whole head, from the moves of a scattering of the face's points (every `every`-th
    # each way): so the sides of the head and the ears' places come with the face, and the laying that follows, which
    # stops at the region's edge, leaves no step there.
    # (The cut neck is left free here: held still under a jaw that the scan moves, it tore the skin between them into a flap.)
    # (And the head is held only well behind the ears, SCAN.hold: held just behind them, the skin between the moved cheek
    # and the held skull was creased round the ear's place.)
    still = holds(head, neck=False, back=SCAN['hold']); every = SCAN['every']
    for _ in range(SCAN['whole']):
        points = head.ground[every // 2::every, every // 2::every].reshape(-1, 3); normals = normals_of(head.ground)[every // 2::every, every // 2::every].reshape(-1, 3)
        distance, nearest = scan.tree.query(points)
        along = ((scan.both[nearest] - points) * scan.both_facing[nearest]).sum(-1)
        usable = ((scan.both_facing[nearest] * normals).sum(-1) > SCAN['facing']) & (np.abs(along) < SCAN['reach']) & (distance < SCAN['reach']) & (region[every // 2::every, every // 2::every].ravel() > 0.5)
        moves = along[usable, None] * normals[usable]
        centres = np.concatenate([points[usable], points[usable] * [1, 1, -1], still]); moves = np.concatenate([moves, moves * [1, 1, -1], np.zeros((len(still), 3))])
        head = apply_warp(head, [warp_of(centres, moves[:, axis], SCAN['smoothing']) for axis in range(3)])
    for _ in range(SCAN['snaps']):
        normals = normals_of(head.ground); points = head.ground.reshape(-1, 3)
        distance, nearest = scan.tree.query(points, k=4)
        agree = (scan.both_facing[nearest] * normals.reshape(-1, 1, 3)).sum(-1)                 # [n, 4]
        along = ((scan.both[nearest] - points[:, None]) * scan.both_facing[nearest]).sum(-1)   # the plane's distance, each of the four
        score = np.where(agree > SCAN['facing'], -distance, -np.inf); best = np.argmax(score, 1); rows_index = np.arange(len(points))
        usable = np.isfinite(score[rows_index, best]) & (np.abs(along[rows_index, best]) < SCAN['reach']) & (distance[rows_index, best] < SCAN['reach'])
        # (Along the head's own normal, by the plane's distance: a point stays on its own line out of the head, so the
        # features the landmarks placed are not slid along the surface.)
        move = np.where(usable[:, None], along[rows_index, best][:, None] * normals.reshape(-1, 3), 0.0).reshape(H, W, 3)
        known = usable.reshape(H, W).astype(float)
        soft = lambda field: gaussian_filter(field, SCAN['soft'], mode=('nearest', 'wrap'))
        # (The mean of the moves that are known, round each point; where none is known near it, none.)
        total = soft(known)
        shift = np.stack([soft(move[..., axis] * known) / np.maximum(total, 0.05) for axis in range(3)], -1) * region[..., None]
        shift = (shift + shift[:, ::-1] * [1, 1, -1]) / 2
        before = normals_of(head.ground)
        head = Head(head.fine + shift, head.ground + shift, head.normal, head.plain)
        # the fine surface's normals: turned as the ground's were
        head.normal = head.normal + normals_of(head.ground) - before; head.normal /= np.maximum(np.linalg.norm(head.normal, axis=-1, keepdims=True), 1e-12)
    return head

def fit_to_scan(start, detector, scan, landmarks, log):
    """The template fitted to a person's scan: the detector's landmarks on the template moved onto the scan's points
    under the photograph's landmarks (`landmarks`: the front photograph's, pixels), then the surface between them laid on
    the scan's. Returns the head and the last reading."""
    head = start.copy(); still = holds(start); under = scan.under(landmarks)
    for round_ in range(SCAN['rounds'] + 1):
        frame, points, step, image = detector.see(head)
        if round_ == 0: scan.lay(under, points)
        target = scan.to_head(under); target = (target + target[detector.twin] * [1, 1, -1]) / 2
        move = target - points
        log(f'    round {round_}: landmarks {np.linalg.norm(move, axis=1).mean() * 100:.2f} mm from the scan\'s')
        if round_ == SCAN['rounds']: break
        fields = [warp_of(np.concatenate([points, still]), np.concatenate([move[:, axis], np.zeros(len(still))]), SCAN['smoothing']) for axis in range(3)]
        head = apply_warp(head, fields)
    laid = snap_to_scan(head, scan)
    # What is kept of each step, by where a point is on the atlas (SCAN.keep): the face's front is the scan's surface;
    # the head's sides, to before the ears, are the template as the landmarks moved it; from the ears back, the crown and
    # the cut neck are the template itself. The scan has ears and a neck where the game's head is bare and closed, and a
    # surface laid on those was creased round the ear's place and torn under the jaw; and the hair and the helmets are
    # drawn round the template's skull.
    step_ = lambda x: np.clip(x, 0, 1) ** 2 * (3 - 2 * np.clip(x, 0, 1))
    def share(spec):
        across = 1 - step_((np.abs(start.dus) - spec['round'][0]) / (spec['round'][1] - spec['round'][0]))
        down = step_((start.rows - spec['rows'][0]) / spec['fade']) * (1 - step_((start.rows - spec['rows'][1]) / spec['fade']))
        return (down[:, None] * across[None])[..., None]
    moved, surface = share(SCAN['keep']['landmarks']), share(SCAN['keep']['surface'])
    fine = start.fine + moved * (head.fine - start.fine) + surface * (laid.fine - head.fine)
    ground = start.ground + moved * (head.ground - start.ground) + surface * (laid.ground - head.ground)
    normal = start.normal + normals_of(ground) - normals_of(start.ground); normal /= np.maximum(np.linalg.norm(normal, axis=-1, keepdims=True), 1e-12)
    head = Head(fine, ground, normal, start.plain)
    frame, points, step, image = detector.see(head)
    distance, _ = scan.tree.query(head.ground[::16, ::16].reshape(-1, 3)[(head.ground[::16, ::16, 0].ravel() > 0.2) & (np.repeat(head.rows[::16], head.ground[::16, ::16].shape[1]) < 0.85)])
    log(f'    laid: the face {np.mean(distance) * 100:.2f} mm from the scan\'s points (mean)')
    return head, dict(frame=frame, points=points, step=step, image=image, raw=detector.raw, miss=(float(np.linalg.norm(move, axis=1).mean()), float(np.mean(distance))))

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
    size=320,                     # a picture of a sheet, pixels a side
    # The mesh's lines drawn over a photograph: these rows of the atlas and these shares round it (the features' own rows
    # and places marked: brow, eyes, the nose's foot, the lip line, the chin, the jaw line; the middle line, the eyes'
    # corners, the nose's wings).
    rows=np.linspace(0.24, 0.9, 34), rounds=np.linspace(-0.2, 0.2, 33),
    marked_rows=(0.385, 0.44, 0.605, 0.695, 0.82, 0.88), marked_rounds=(0.0, 0.036, -0.036, 0.098, -0.098),
    turn=0.6,                     # the three-quarter view's turn, radians
)

def photo_colours(head, cam, raw, photo, landmarks):
    """A front photograph laid on the head as its camera saw it: each point's colour ([rows, columns, 3], 0..1), read from
    the photograph where the point falls in it (the drawing's landmarks `raw` laid on the photograph's)."""
    k, r, t = similarity(raw, landmarks)
    xy, _ = project(head.fine.reshape(-1, 3), cam); at = k * xy @ r + t
    pixels = np.asarray(photo).astype(float) / 255
    colours = np.stack([map_coordinates(pixels[..., c], [at[:, 1], at[:, 0]], order=1, mode='nearest') for c in range(3)], -1)
    return colours.reshape(head.fine.shape), (lambda points: k * project(points, cam)[0] @ r + t)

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

def person_sheet(path, head, reading, cam, front_photo, front_landmarks, profile_photo, profile_pixels, title, front_pixels=None):
    """A fitted head against its own photographs: the front with the mesh's lines over it, the head with the front laid on
    it, the bare head; the profile with the mesh's lines over it, the bare head from the side, and the head with the front
    laid on it turned three quarters."""
    from PIL import ImageDraw
    size = SHEET['size']; keep = drawn(head)
    colours, to_photo = photo_colours(head, cam, reading['raw'], front_photo, front_landmarks)
    if front_pixels is not None:
        # (The scan's own camera for the front: where each point of the head falls in the photograph.)
        to_photo = front_pixels; at = front_pixels(head.fine.reshape(-1, 3)); pixels = np.asarray(front_photo).astype(float) / 255
        colours = np.stack([map_coordinates(pixels[..., c], [at[:, 1], at[:, 0]], order=1, mode='nearest') for c in range(3)], -1).reshape(head.fine.shape)
    tiles = [square(front_photo, size, mesh_lines(head, to_photo, lambda n: n[..., 0]))]
    tiles.append(Image.fromarray(draw(head.fine, normals_of(head.ground), colours, skin=(1, 1, 1), size=size, keep=keep, unlit=True)[0]))
    tiles.append(Image.fromarray(draw(head.fine, head.normal, None, skin=FIT['skin'], size=size, keep=keep)[0]))
    if profile_photo is not None:
        tiles.append(square(profile_photo, size, mesh_lines(head, profile_pixels, lambda n: n[..., 2])))
    else: tiles.append(Image.new('RGB', (size, size), (40, 40, 40)))
    tiles.append(Image.fromarray(draw(head.fine, head.normal, None, skin=FIT['skin'], view='side', size=size, keep=keep)[0]).transpose(Image.FLIP_LEFT_RIGHT))
    c, s_ = np.cos(SHEET['turn']), np.sin(SHEET['turn']); turn = np.array([[c, 0, s_], [0, 1, 0], [-s_, 0, c]])
    tiles.append(Image.fromarray(draw(head.fine @ turn, normals_of(head.ground) @ turn, colours, skin=(1, 1, 1), size=size, keep=keep, unlit=True)[0]))
    out = Image.new('RGB', (size * len(tiles), size + 16), 'white')
    for index, tile in enumerate(tiles): out.paste(tile, (index * size, 16))
    ImageDraw.Draw(out).text((4, 2), title, fill='black'); out.save(path, quality=84)

def base_sheet(path, head, image, photos, title):
    """A base head (as the detector saw it, bare from the front, the side and three quarters) over reference faces of its group."""
    from PIL import ImageDraw
    size = SHEET['size']; keep = drawn(head); tiles = [Image.fromarray(image).resize((size, size))]
    tiles.append(Image.fromarray(draw(head.fine, head.normal, None, skin=FIT['skin'], size=size, keep=keep)[0]))
    tiles.append(Image.fromarray(draw(head.fine, head.normal, None, skin=FIT['skin'], view='side', size=size, keep=keep)[0]).transpose(Image.FLIP_LEFT_RIGHT))
    c, s_ = np.cos(SHEET['turn']), np.sin(SHEET['turn']); turn = np.array([[c, 0, s_], [0, 1, 0], [-s_, 0, c]])
    tiles.append(Image.fromarray(draw(head.fine @ turn, head.normal @ turn, None, skin=FIT['skin'], size=size, keep=keep)[0]))
    tiles += [square(Image.open(photo).convert('RGB'), size) for photo in photos[:4]]
    out = Image.new('RGB', (size * 4, size * 2 + 16), 'white')
    for index, tile in enumerate(tiles[:8]): out.paste(tile, ((index % 4) * size, 16 + (index // 4) * size))
    ImageDraw.Draw(out).text((4, 2), title, fill='black'); out.save(path, quality=84)

def main(work, repo):
    log = lambda *parts: print(*parts, flush=True)
    only = set(sys.argv[3].split(',')) if len(sys.argv) > 3 else None      # (a trial: these people `<set>-<m|w>` alone, nothing kept but their sheets)
    grids = {sex: np.load(f'{work}/grid-{sex}.npz', allow_pickle=True) for sex in SEXES}
    measures = json.load(open(f'{work}/measures.json'))
    sets = sorted(measures['picks'])
    # the fronts: every face, and the picked pair's close-up, to one frame
    names = [f'{name}-{sex}{k}' for name in sets for sex in 'mw' for k in range(1, 5)]
    closeups = [f'{name}-{sex}' for name in sets for sex in 'mw']
    raw = np.array([measures['faces'][n]['points'] for n in names] + [measures['fronts'][n]['points'] for n in closeups], float)
    aligned, mean = procrustes(raw); twin = mirror_map(mean); shapes = symmetric(aligned[:, :, :2], twin)
    face_shape = dict(zip(names, shapes[:len(names)])); close_shape = dict(zip(closeups, shapes[len(names):]))
    cell = {(name, sex): np.mean([face_shape[f'{name}-{sex}{k}'] for k in range(1, 5)] + [close_shape[f'{name}-{sex}']], 0) for name in sets for sex in 'mw'}
    # the average atlas (every face's albedo), so the detector has a face to find
    albedos = sorted(p for p in os.listdir(f'{repo}/assets/faces') if p.endswith('-albedo.jpg'))
    albedo = np.mean([atlas_colours(f'{repo}/assets/faces/{p}', grids['male']['fine'].shape) for p in albedos], 0) / json.load(open(f'{repo}/assets/faces/manifest.json'))['neutral']
    detector = Detector(mean, twin, albedo)
    templates = {sex: template(grids, sex) for sex in SEXES}
    neutral = Head((templates['male'].fine + templates['female'].fine) / 2, (templates['male'].ground + templates['female'].ground) / 2, templates['male'].normal, templates['male'].plain)
    # the profiles: laid on the mean template's own, their departures from it
    rows = np.linspace(*TARGETS['profileRows'], TARGETS['samples']); fit = (rows >= TARGETS['fitRows'][0]) & (rows <= TARGETS['fitRows'][1])
    reference = neutral.midline(rows); ref_normals = curve_normals(reference)
    departures = {}; layings = {}; costs = {}
    for name, profile in measures['profiles'].items():
        laid, cost = lay_curve(edge_curve(profile), reference, fit)
        layings[tuple(name.rsplit('-', 1))] = curve_pixels(profile, laid); costs[name] = cost
        if cost <= TARGETS['most']: departures[tuple(name.rsplit('-', 1))] = departure(reference, ref_normals, laid)
    log('profiles laid:', len(departures), 'of', len(costs), '; not laid:', {name: round(float(cost), 3) for name, cost in costs.items() if cost > TARGETS['most']})
    if only and 'profiles' in only:
        # (A trial: every profile with the template's own profile drawn where it was laid.)
        from PIL import ImageDraw
        tiles = []
        for name in sorted(costs):
            photo = Image.open(f'{work}/refs/master/{name}-profile.jpg').convert('RGB'); pixels = layings[tuple(name.rsplit('-', 1))](reference)
            tile = square(photo, 200, [(pixels, costs[name] > TARGETS['most'])]); ImageDraw.Draw(tile).text((3, 3), f'{name} {costs[name]:.3f}', fill=(255, 255, 0)); tiles.append(tile)
        board = Image.new('RGB', (200 * 11, 200 * ((len(tiles) + 10) // 11)))
        for index, tile in enumerate(tiles): board.paste(tile, ((index % 11) * 200, (index // 11) * 200))
        board.save(f'{work}/profiles-laid.jpg', quality=85); return
    # the landmarks' and the profiles' means, a base and a sex at a time: for the profile where a person has none, and for the sets' shares
    base_ids = list(BASES); base_of = {name: base for base, anchors in BASES.items() for name in anchors}
    front_cells = np.array([[np.mean([cell[(name, code)] for name in BASES[base]], 0) for code in SEXES.values()] for base in base_ids])   # [base, sex, 468, 2]
    def cell_departure(anchors, code):
        found = [departures[(name, code)] for name in anchors if (name, code) in departures]
        return np.nanmedian(found, 0) if found else np.full(len(rows), np.nan)
    profile_cells = np.array([[cell_departure(BASES[base], code) for code in SEXES.values()] for base in base_ids])   # [base, sex, rows]
    def additive(cells):
        """mean + the base's departure + the sex's, from the cells there are (NaN: none)."""
        grand = np.nanmean(cells, (0, 1)); base = np.nanmean(cells, 1) - grand; sex = np.nanmean(cells - (grand + base)[:, None], 0)
        return grand, base, sex
    front_mean, front_base, front_sex = additive(front_cells)
    profile_mean, profile_base, profile_sex = (np.nan_to_num(part) for part in additive(profile_cells))
    out = dict(bases=base_ids, columns=grids['male']['columns'].tolist(), rows=grids['male']['rows'].tolist(), sexes={})
    fits = dict(bases=base_ids, anchors=BASES, profileRows=rows.tolist(), sexes={}, sets={}, faces={}, people={})
    # a head fitted to each of the master sheets' people
    from headview import camera
    cam = camera('front'); sums = {}; counts = {}
    for name in sets:
        for sex_index, (sex, code) in enumerate(SEXES.items()):
            person = f'{name}-{code}'
            if only and person not in only: continue
            flat = socket_share(measures['fronts'][person]['socket'])
            usual = profile_mean + profile_sex[sex_index] + (profile_base[base_ids.index(base_of[name])] if name in base_of else 0)
            own = departures.get((name, code))
            depart = np.where(np.isnan(own), usual, own) if own is not None else usual
            line = reference + ref_normals * depart[:, None]
            dense = np.stack([np.interp(np.linspace(0, len(line) - 1, 8 * len(line)), np.arange(len(line)), line[:, axis]) for axis in range(2)], 1)
            log(f'{person}: sockets {flat:.2f} flat, profile', 'its own' if own is not None else 'the usual of its group')
            front_photo = Image.open(f'{work}/refs/master/{person}-front.jpg').convert('RGB'); front_landmarks = np.array(measures['fronts'][person]['points'])[:, :2]
            if os.path.exists(f'{work}/fb/fb-{person}.npz'):
                # FaceBuilder's head of this person (facebuilder.py) is the target: the template is laid on it.
                scan = Scan(f'{work}/fb/fb-{person}.npz')
                head, reading = fit_to_scan(template(grids, sex, flat), detector, scan, front_landmarks, log)
                profile_photo = Image.open(f'{work}/refs/master/{person}-profile.jpg').convert('RGB') if 'profile' in scan.views else None
                front_pixels = scan.photo_pixels('front'); profile_pixels = scan.photo_pixels('profile') if 'profile' in scan.views else None
                how = f'FaceBuilder\'s head. Landmarks {reading["miss"][0] * 100:.1f} mm, surface {reading["miss"][1] * 100:.1f} mm from it'
            else:
                head, reading = fit_head(template(grids, sex, flat), detector, close_shape[person], dict(dense=dense, known=np.ones(len(rows), bool)), rows, log)
                profile_photo = Image.open(f'{work}/refs/master/{person}-profile.jpg').convert('RGB') if own is not None else None
                front_pixels = None; laying = layings.get((name, code)); profile_pixels = (lambda points: laying(points[..., :2])) if laying else None
                how = f'landmarks and outline. Miss {reading["miss"][0] * 100:.1f} mm front, {reading["miss"][1] * 100:.1f} mm profile'
            fits['people'][person] = dict(flat=round(flat, 3), profile=profile_photo is not None, miss=[round(value * 100, 2) for value in reading['miss']])
            person_sheet(f'{work}/person-{person}.jpg', head, reading, cam, front_photo, front_landmarks, profile_photo, profile_pixels,
                         f'{person}: photograph with the mesh over it | photograph on the head | bare | profile with the mesh | bare | three quarters. Fitted to {how}', front_pixels)
            if name in base_of:
                key = (base_of[name], sex)
                if key not in sums: sums[key] = [np.zeros(head.fine.shape, np.float32) for _ in range(3)]; counts[key] = 0
                for total, part in zip(sums[key], (head.fine, head.ground, head.normal)): total += part
                counts[key] += 1
    if only: return
    # the bases: the mean of a base's people of both sexes, plus the sex's own departure, the same for every base
    means = {key: [total / counts[key] for total in parts] for key, parts in sums.items()}
    both = {base: [(means[(base, 'male')][part] + means[(base, 'female')][part]) / 2 for part in range(3)] for base in base_ids}
    weight = {base: min(counts[(base, 'male')], counts[(base, 'female')]) for base in base_ids}
    sex_part = {sex: [sum(weight[base] * (means[(base, sex)][part] - both[base][part]) for base in base_ids) / sum(weight.values()) for part in range(3)] for sex in SEXES}
    log('people a base:', {f'{base} {sex}': counts[(base, sex)] for base in base_ids for sex in SEXES})
    plane_y = (float(grids['male']['planeY']) + float(grids['female']['planeY'])) / 2
    for sex_index, (sex, code) in enumerate(SEXES.items()):
        out['sexes'][sex] = {}; fits['sexes'][sex] = {}
        step = OUT['mesh']; mesh = dict(uv=np.stack(np.meshgrid(templates[sex].dus[step // 2::step] + 0.5, 1 - templates[sex].rows[step // 2::step]), -1).astype(np.float32),
                                        template=templates[sex].fine[step // 2::step, step // 2::step].astype(np.float32))
        for base in base_ids:
            parts = [(both[base][part] + sex_part[sex][part]).astype(float) if TARGETS['additive'] else means[(base, sex)][part].astype(float) for part in range(3)]
            parts[2] /= np.maximum(np.linalg.norm(parts[2], axis=-1, keepdims=True), 1e-12)
            head = Head(parts[0], parts[1], parts[2], templates[sex].plain)
            frame, points, step_, image = detector.see(head)
            line = head.midline(rows); normals = curve_normals(line)
            nodes = lattice_of(head, grids[sex]['columns'], grids[sex]['rows'], plane_y)
            table = table_of(head, *gridtool.GRID['table'])
            Image.fromarray(gridtool.bake(head.ground, head.normal, head.plain)).save(f'{repo}/assets/faces/relief-{sex}-{base}.png', optimize=True)
            out['sexes'][sex][base] = dict(nodes=np.round(nodes, 5).tolist(), table=np.round(table, 4).tolist())
            dense = np.stack([np.interp(np.linspace(0, len(rows) - 1, 8 * len(rows)), np.arange(len(rows)), line[:, axis]) for axis in range(2)], 1)
            fits['sexes'][sex][base] = dict(frame=np.round(frame, 6).tolist(), points=np.round(points, 5).tolist(), step=np.round(step_, 6).tolist(),
                                            line=np.round(line, 5).tolist(), normals=np.round(normals, 5).tolist(), departure=np.round(np.nan_to_num(departure(reference, ref_normals, dense)), 5).tolist())
            mesh[base] = head.fine[step // 2::step, step // 2::step].astype(np.float32)
            photos = [f'{work}/refs/master/{name}-{code}-front.jpg' for name in BASES[base]][:2] + [f'{work}/refs/master/{name}-{code}-profile.jpg' for name in BASES[base] if (name, code) in departures][:2]
            base_sheet(f'{work}/check-{base}-{sex}.jpg', head, image, photos, f'{base} {sex}: the base head (as the detector saw it; bare front, side, three quarters) over reference faces of its group')
            log(f'{sex} {base}: made')
        np.savez_compressed(f'{work}/heads-{sex}.npz', **mesh)
    # each set's shares of the bases
    spread_front = np.sqrt(np.mean([np.var([cell[(name, code)] - front_sex[si] for name in BASES[base]], 0) for base in base_ids if len(BASES[base]) > 2 for si, code in enumerate(SEXES.values())], 0)) + 1e-4
    def profile_of(name, si, code):
        return departures[(name, code)] - profile_mean - profile_sex[si] if (name, code) in departures else np.full(len(rows), np.nan)
    spread_profile = np.sqrt(np.nanmean([np.nanvar([profile_of(name, si, code) for name in BASES[base]], 0) for base in base_ids if len(BASES[base]) > 2 for si, code in enumerate(SEXES.values())], 0)) + 2e-3
    def feature(front, profile):
        usable = ~np.isnan(profile)
        weights = np.concatenate([np.full(front.size, np.sqrt((1 - SHARES['profile']) / front.size)) / spread_front.ravel(), np.where(usable, np.sqrt(SHARES['profile'] / max(usable.sum(), 1)) / spread_profile, 0)])
        return np.concatenate([front.ravel(), np.nan_to_num(profile)]), weights
    # How the anchor sets of one base differ among themselves is not ancestry (one set's men are broad-jawed, another's
    # long-faced): the few ways they differ most (SHARES.ways of them) are left out of the comparison, so a broad-jawed
    # British set is not read as part East Asian for its breadth.
    plain_weights = feature(np.zeros_like(front_mean), np.zeros(len(rows)))[1]
    strays = []
    for b, base in enumerate(base_ids):
        for name in BASES[base]:
            for si, code in enumerate(SEXES.values()):
                strays.append((np.concatenate([(cell[(name, code)] - front_mean - front_sex[si] - front_base[b]).ravel(), np.nan_to_num(profile_of(name, si, code) - profile_base[b])])) * plain_weights)
    _, sizes, ways = np.linalg.svd(np.array(strays), full_matrices=False); ways = ways[:SHARES['ways']]
    log('ways the anchors differ among themselves, share of it left out:', round(float((sizes[:SHARES['ways']] ** 2).sum() / (sizes ** 2).sum()), 2))
    without = lambda vector: vector - ways.T @ (ways @ vector)
    def shares_for(front, profile):
        target, weights = feature(front, profile)
        vectors = [without(np.concatenate([front_base[b].ravel(), profile_base[b]]) * weights) for b in range(len(base_ids))]
        shares = simplex_shares(without(target * weights), vectors); shares[shares < SHARES['least']] = 0
        return shares / shares.sum()
    for name in sets:
        own = [shares_for(cell[(name, code)] - front_mean - front_sex[si], profile_of(name, si, code)) for si, code in enumerate(SEXES.values())]
        both_sexes = shares_for(np.mean([cell[(name, code)] - front_mean - front_sex[si] for si, code in enumerate(SEXES.values())], 0), np.nanmean([profile_of(name, si, code) for si, code in enumerate(SEXES.values())], 0) if any((name, code) in departures for code in 'mw') else np.full(len(rows), np.nan))
        fits['sets'][name] = dict(group=measures['picks'][name]['group'], picks={sex: measures['picks'][name][code] for sex, code in SEXES.items()}, shares={})
        for si, sex in enumerate(SEXES):
            mixed = (1 - SHARES['own']) * both_sexes + SHARES['own'] * own[si]; mixed[mixed < SHARES['least']] = 0; mixed /= mixed.sum()
            fits['sets'][name]['shares'][sex] = {base: round(float(share), 3) for base, share in zip(base_ids, mixed) if share > 0}
        log(name.ljust(20), '| m', fits['sets'][name]['shares']['male'], '| w', fits['sets'][name]['shares']['female'])
    # each face's own landmarks (the picked pair's: the close-up's, with the profile's departure)
    for name in sets:
        for sex, code in SEXES.items():
            pick = measures['picks'][name][code]
            for k in range(1, 5):
                face = f'{name}-{code}{k}'; picked = pick == f'{code}{k}'
                entry = dict(set=name, sex=sex, frame=np.round(close_shape[f'{name}-{code}'] if picked else face_shape[face], 6).tolist())
                if picked and (name, code) in departures: entry['departure'] = [None if np.isnan(v) else round(float(v), 5) for v in departures[(name, code)]]
                fits['faces'][face] = entry
    json.dump(out, open(f'{work}/bases.json', 'w')); json.dump(fits, open(f'{work}/fits.json', 'w'))
    log('written: bases.json, fits.json, heads-<sex>.npz, person-<set>-<m|w>.jpg, check-<base>-<sex>.jpg; assets/faces/relief-<sex>-<base>.png')

if __name__ == '__main__': main(sys.argv[1], sys.argv[2])
