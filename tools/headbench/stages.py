"""Where a face's mouth corners and eye opening change between photograph and game head, sub-step by sub-step (one or
more picked faces). Measures: how far the mouth's corners lie below the lip line, of the mouth's width (negative:
lifted); the eye's height over its length. Stages:
  photo            the detector's landmarks on the close-up
  fit, camera      the corrected FaceBuilder head's landmarks seen through the photograph's own camera
  fit, level       the same landmarks in the template's frame, seen level from the front (as every later stage is:
                   what differs from the line above is the photograph's pose and perspective, not shape)
  template         the detector's landmarks on the bare template itself (every head starts from these)
  template's fit   the template's own FaceBuilder head's landmarks, in the template's frame
  by its move      the template's landmarks moved as the fit's moved from the template's fit (what the field aims at)
  field            the template's landmarks moved by the smoothed field alone
  closed           ... and by the closing step
  fine head        ... as fields.npz has it (with the sockets' depth): what fronts.py and the textures use
  lattice          the same read on the game's lattice (72 rows by 59 columns a half), the field read at its points
  lattice, 24      the lattice as the game builds it: the set's mix and 24 components of the face's residual
  lattice, camera  the lattice's landmarks seen through the photograph's own camera: what the first line is to be compared with
FRESH=1 in the environment works the face's head out again with the tools as they are (not fields.npz; no 24-component line).
Usage: <python with mediapipe> stages.py WORK faceId [faceId ...]"""
import glob, json, os, sys
import numpy as np
from scipy.ndimage import map_coordinates
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'blender', 'head'))
import bases as B
from PIL import Image

work, wanted = sys.argv[1], sys.argv[2:]; fresh = bool(os.environ.get('FRESH'))
# (a trial: CLOSE_PASSES, CLOSE_PLACE (`none` or a smoothing), CLOSE_SHARE, CORRECT_PASSES in the environment set bases.py's for this run)
for key, table, kind in (('CLOSE_PASSES', B.CLOSE, int), ('CLOSE_PLACE', B.CLOSE, lambda v: None if v == 'none' else float(v)), ('CLOSE_SHARE', B.CLOSE, float), ('CLOSE_DEEP', B.CLOSE, lambda v: None if v == 'none' else float(v)), ('CLOSE_SMOOTHING', B.CLOSE, float), ('CORRECT_PASSES', B.CORRECT, int)):
    if key in os.environ: table[key.split('_', 1)[1].lower()] = kind(os.environ[key])
measures = json.load(open(f'{work}/measures.json')); fields = np.load(f'{work}/fields.npz'); fits_json = json.load(open(f'{work}/fits.json')); bases = json.load(open(f'{work}/bases.json'))
grids = {sex: np.load(f'{work}/grid-{sex}.npz', allow_pickle=True) for sex in B.SEXES}
faces, fronts, picks = (B.load_fits(f'{work}/fb-{kind}') for kind in ('faces', 'fronts', 'picks'))
topology = B.Topology(glob.glob(f'{work}/fb-faces/fb-*.npz')[0])
marks_of_photo = lambda points, path: B.widened(np.array(points)[:, :2], B.wing_ratio(np.asarray(Image.open(path).convert('L')).astype(float) / 255, np.array(points)[:, :2]))
face_marks = {n: marks_of_photo(measures['faces'][n]['points'], f'{work}/refs/comp/{n}.jpg') for n in faces}
close_marks = {n: marks_of_photo(measures['fronts'][n]['points'], f'{work}/refs/master/{n}-front.jpg') for n in fronts}
ids_of = lambda n, code: [f'{n}-{code}{k}' for k in range(1, 5)]; base_ids = list(B.BASES)
raw_mean = np.mean([np.mean([faces[f]['points'] for n in B.BASES[b] for f in ids_of(n, code)], 0) for b in base_ids for code in B.SEXES.values()], 0)
topology.place_landmarks({**faces, **fronts}, {**face_marks, **close_marks}, raw_mean)
larger = lambda points: raw_mean + B.EXPRESS['gain'] * (points - raw_mean)
bias = np.mean([B.front_miss(topology, fit, larger(fit['points']), marks[n]) for fits_, marks in ((faces, face_marks), (fronts, close_marks)) for n, fit in fits_.items()], 0) * B.CORRECT['standing']
corrected = lambda fit, marks: B.corrected_points(topology, fit, larger(fit['points']), marks, bias)
sculpt_fits = B.load_fits(f'{work}/fb-sculpts'); sculpt_measures = json.load(open(f'{work}/sculpts.json'))
sculpted = {}
for sex, code in B.SEXES.items():
    name = f'sculpt-{code}'; fit = sculpt_fits[name]; rough = 'profile_model' not in fit
    if rough: fit = B.side_camera(fit, topology)
    points = corrected(fit, np.array(sculpt_measures['fronts'][name]['points'])[:, :2])
    move, share = B.profile_correction(topology, fit, points, sculpt_measures['profiles'][name]['edge'], rough)
    sculpted[sex] = points + move if move is not None else points


def read(q, level=False):
    """(corners below the lip line of the mouth's width, eye height over length) of landmarks [468, 2] (x right, y down)."""
    q = np.asarray(q, float)[:, :2]
    if not level: turn = np.arctan2(*(q[263] - q[33])[::-1]); c, s = np.cos(-turn), np.sin(-turn); q = q @ np.array([[c, s], [-s, c]])
    width = abs(q[291, 0] - q[61, 0]); line = (q[13, 1] + q[14, 1]) / 2
    eye = np.mean([abs(q[a, 1] - q[b, 1]) / np.hypot(*(q[c] - q[d])) for a, b, c, d in ((159, 145, 33, 133), (386, 374, 263, 362))])
    return ((q[61, 1] + q[291, 1]) / 2 - line) / width, eye


front = lambda p: np.asarray(p)[:, [2, 1]] * [-1, -1]      # (level from the front: across, down; a head's own units)
rows, columns = np.array(bases['rows']), np.array(bases['columns'])
# (the residuals' components, as residuals.py makes them)
grid_rows, grid_dus = fields['rows'], fields['dus']; i = (rows - grid_rows[0]) / (grid_rows[1] - grid_rows[0]); j = (columns - grid_dus[0]) / (grid_dus[1] - grid_dus[0])
I, J = np.meshgrid(np.clip(i, 0, len(grid_rows) - 1), j, indexing='ij'); at_nodes = lambda field: np.stack([map_coordinates(field[..., axis], [I, J], order=1, mode='grid-wrap') for axis in range(3)], -1)
heads = {sex: np.load(f'{work}/heads-{sex}.npz') for sex in B.SEXES}; all_faces = sorted(fits_json['faces']); residuals = {}
mix_of = lambda face: sum(share * (heads[fits_json['faces'][face]['sex']][base].astype(float) - heads[fits_json['faces'][face]['sex']]['template']) for base, share in fits_json['sets'][fits_json['faces'][face]['set']]['shares'][fits_json['faces'][face]['sex']].items())
X = np.array([at_nodes(fields[f'field:{f}'].astype(float) - mix_of(f)) for f in all_faces]).reshape(len(all_faces), -1)
U, Sv, Vt = np.linalg.svd(X, full_matrices=False); rebuilt = (U[:, :24] * Sv[:24]) @ Vt[:24]


def on_lattice(nodes, mark_rows, mark_dus):
    """A half lattice's surface [rows, columns, 3] read at atlas places (either side of the middle)."""
    r = np.interp(mark_rows, rows, np.arange(len(rows))); c = np.interp(np.abs(mark_dus), columns, np.arange(len(columns)))
    p = np.stack([map_coordinates(nodes[..., axis], [r, c], order=1) for axis in range(3)], -1)
    return p * np.where(mark_dus[:, None] < 0, [1, 1, -1], [1, 1, 1])


atlases = {}
for face in wanted:
    name, slot = face.rsplit('-', 1); code = slot[0]; sex = {v: k for k, v in B.SEXES.items()}[code]; other = 'female' if sex == 'male' else 'male'
    if sex not in atlases:
        template = B.template(grids, sex); share = (1 + B.TEMPLATE['own'][sex]) / 2; own = sculpted[sex] * share + sculpted[other] * (1 - share)
        atlases[sex] = (B.Atlas(template, B.landmarks_on(template, None), topology, own, lambda *a: None), own, B.landmarks_on(template, None))
    atlas, own, all_marks = atlases[sex]; person = f'{name}-{code}'; fit = picks[person]; P = fields[f'points:{face}'].astype(float)
    if fresh:
        # (the face's head worked out again by the tools as they are now, not read from fields.npz)
        P = corrected(fit, close_marks[person])
        if 'profile_model' in fit and person in measures['profiles']:
            profile_move, _ = B.profile_correction(topology, fit, P, measures['profiles'][person]['edge'])
            if profile_move is not None: P = P + profile_move
    full = lambda inner_points, base: (lambda out: (out.__setitem__(atlas.inner, inner_points), out)[1])(np.array(base, float).copy())
    lm = topology.landmarks; move = P - own; smooth = atlas.field(move); closed = atlas.closed(smooth, move); final = closed if fresh else fields[f'field:{face}'].astype(float)
    at = lambda field: atlas.at(field, atlas.mark_dus, atlas.mark_rows)
    plain_nodes = B.lattice_of(atlas.head, columns, rows, 0.0); k = all_faces.index(face)
    node_field = at_nodes(final); node_24 = at_nodes(mix_of(face)) + rebuilt[k].reshape(len(rows), len(columns), 3)
    T = all_marks
    stages = [
        ('photo', read(close_marks[person])), ('fit, camera', read(B.pixels(fit, 'front', lm(P)))),
        ('fit, level', read(front(atlas.to_head(lm(P))), True)), ('template', read(front(T), True)), ('template\'s fit', read(front(atlas.to_head(lm(own))), True)),
        ('by its move', read(front(full(atlas.marks + atlas.scale * (lm(move)[atlas.inner] @ atlas.turn), T)), True)),
        ('field', read(front(full(atlas.marks + at(smooth), T)), True)), ('closed', read(front(full(atlas.marks + at(closed), T)), True)), ('fine head', read(front(full(atlas.marks + at(final), T)), True)),
        ('lattice', read(front(full(on_lattice(plain_nodes + node_field, atlas.mark_rows, atlas.mark_dus), T)), True)),
        ('lattice, 24', read(front(full(on_lattice(plain_nodes + node_24, atlas.mark_rows, atlas.mark_dus), T)), True)),
    ]
    if fresh: stages.pop()
    camera = lambda head_points: read(B.pixels(fit, 'front', atlas.to_model(head_points)))
    stages.append(('lattice, camera', camera(full(on_lattice(plain_nodes + node_field, atlas.mark_rows, atlas.mark_dus), T))))
    turned = B.folded(plain_nodes + node_field, rows=rows)
    R = fit['front_model'][:3, :3] / np.cbrt(abs(np.linalg.det(fit['front_model'][:3, :3])))
    # (the photograph's view of the head against the template's level one: the head frame's axes as the camera has them)
    h = atlas.to_head(lm(P)) - atlas.to_head(lm(P)).mean(0); cam = (lm(P) - lm(P).mean(0)) @ R.T; seen = np.stack([cam[:, 2], cam[:, 1], -cam[:, 0]], 1) * atlas.scale
    u, _, vt = np.linalg.svd(h.T @ seen); Q = u @ vt; tilt = np.degrees(np.arctan2(Q[0, 1], Q[0, 0]))
    for label, angle in (('fit, as the photograph sees it', tilt),):
        c, s_ = np.cos(np.radians(angle)), np.sin(np.radians(angle)); G = np.array([[c, s_, 0], [-s_, c, 0], [0, 0, 1]])
        stages.insert(3, (label, read(front(h @ G), True)))
    print(f'{face}: the photograph sees the head tilted {tilt:+.1f} degrees from the template\'s level view (mirror {np.linalg.det(Q):+.0f}; fit error {np.abs(h @ Q - seen).max() * 100:.2f} mm)')
    print(f'{face}: the photograph\'s camera sees the head pitched {np.degrees(np.arcsin(-R[2, 1])):+.1f} degrees (chin down positive, FaceBuilder\'s pose)')
    for label, (corner, eye) in stages: print(f'  {label:30s} corners {corner:+.3f}  eye {eye:.2f}')
    (pc, pe), (lc, le) = stages[0][1], stages[-1][1]
    print(f'  SUMMARY {face}: lattice through the photograph\'s camera against the photograph: corners {lc:+.3f} | {pc:+.3f} (apart {lc - pc:+.3f} of the mouth\'s width); eye {le:.2f} | {pe:.2f} ({(le / pe - 1) * 100:+.0f} %); {turned} triangles turned over')
