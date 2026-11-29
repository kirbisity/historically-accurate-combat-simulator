# python residuals.py <work folder> <repo> [<components>] : each reference face's own head, as what it adds to its set's
# mix of the base heads: src/faceheads-data.js (src/faceheads.js reads it).
#
# The game's head for a reference face is its set's shares of the base heads (fits.json). The face's own fitted head
# (bases.py: FaceBuilder's fit corrected by what the photograph measures, which matches the photograph's jaw, face
# height, lips and nose) differs from that mix by a millimetre or three, and the customiser's sliders can express a
# quarter of the difference at most. So a reference face carries the rest itself: its residual over the lattice (its own
# field less its set's mix of the bases' fields, read at the lattice's points: fields.npz, heads-<sex>.npz, bases.json).
# The 232 residuals are kept as their principal components (the faces' own directions of difference, the largest
# first, both sexes together: no mean is taken off, so a face is exactly its coefficients' sum when all are kept) and
# each face's coefficients on them. RESIDUAL.components is how many are kept: set by measurement, below.
#
# It reports, for each count tried, how far a face's head stands from its own fitted head over the face (root mean
# square and the worst face), and for the count kept the triangles turned over on every face's lattice (bases.py's
# count), how large the residual is at the neck's seam, and the file's size.
import sys, os, json, base64, numpy as np
from scipy.ndimage import map_coordinates
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from bases import folded, SEXES

RESIDUAL = dict(
    # The components kept, by the table the script prints (a 10 cm head radius): the set's mix alone leaves a face 2.5 mm
    # from its own fitted head over the face; 8 components 1.0 mm (the worst face 1.8), 16 0.5 (0.9), 24 0.34 (0.48),
    # 48 0.12. 24: a third of a millimetre, the worst face under a half, for 0.8 MB.
    components=24,
    # Over the face: the lattice's points this far round and between these rows (where the fields are trusted: bases.py
    # FIELD.round and FIELD.rows), which is where the distances are measured.
    round=0.22, rows=(0.2, 0.88),
    # The numbers kept: components as whole numbers of 1/`scale` of their largest entry, coefficients to `places`.
    scale=32767, places=4,
)

def main(work, repo, components=None):
    kept = int(components or RESIDUAL['components'])
    bases = json.load(open(f'{work}/bases.json')); fits = json.load(open(f'{work}/fits.json')); fields = np.load(f'{work}/fields.npz')
    rows, columns = np.array(bases['rows']), np.array(bases['columns']); grid_rows, grid_dus = fields['rows'], fields['dus']
    i = (rows - grid_rows[0]) / (grid_rows[1] - grid_rows[0]); j = (columns - grid_dus[0]) / (grid_dus[1] - grid_dus[0])
    I, J = np.meshgrid(np.clip(i, 0, len(grid_rows) - 1), j, indexing='ij')
    at = lambda field: np.stack([map_coordinates(field[..., axis], [I, J], order=1, mode='grid-wrap') for axis in range(3)], -1)
    heads = {sex: np.load(f'{work}/heads-{sex}.npz') for sex in SEXES}
    faces = sorted(fits['faces']); residuals = []; mixes = []
    for face in faces:
        entry = fits['faces'][face]; sex = entry['sex']; shares = fits['sets'][entry['set']]['shares'][sex]
        mix_field = sum(share * (heads[sex][base].astype(float) - heads[sex]['template']) for base, share in shares.items())
        residual = at(fields[f'field:{face}'].astype(float) - mix_field)
        # (as the lattice is closed: bases.py lattice_moved)
        residual[:, 0, 2] = 0; residual[:, -1, 2] = 0; residual[0] = 0; residual[-1] = 0
        residuals.append(residual); mixes.append(sum(share * np.array(bases['sexes'][sex][base]['nodes']) for base, share in shares.items()))
    X = np.array(residuals).reshape(len(faces), -1)
    U, S, Vt = np.linalg.svd(X, full_matrices=False)
    over_face = ((columns <= RESIDUAL['round'])[None] & ((rows >= RESIDUAL['rows'][0]) & (rows <= RESIDUAL['rows'][1]))[:, None]).reshape(-1)
    apart = lambda left: np.sqrt((left.reshape(len(faces), -1, 3)[:, over_face] ** 2).sum(-1).mean(1)) * 100
    print(f'the set\'s mix alone: a face\'s head stands {apart(X).mean():.2f} mm from its own fitted head over the face (root mean square; the worst face {apart(X).max():.2f})')
    for count in (8, 16, 24, 32, 48, 64, 96, len(faces)):
        left = X - (U[:, :count] * S[:count]) @ Vt[:count]
        print(f'  {count:3d} components: {apart(left).mean():.2f} mm, the worst face {apart(left).max():.2f}' + ('   <- kept' if count == kept else ''))
    # the kept ones, as the game will read them
    top = np.abs(Vt[:kept]).max(axis=1, keepdims=True); whole = np.round(Vt[:kept] / top * RESIDUAL['scale']).astype(np.int16)
    coefficients = np.round(U[:, :kept] * S[:kept] * top.T / RESIDUAL['scale'], RESIDUAL['places'] + 4)
    rebuilt = (coefficients @ whole.astype(float)).reshape(X.shape)
    turned = {face: folded(mix + rebuilt[k].reshape(mix.shape), rows=rows) for k, (face, mix) in enumerate(zip(faces, mixes))}
    seam = np.abs(rebuilt.reshape(len(faces), len(rows), len(columns), 3)[:, rows >= 0.95]).max() * 100
    print(f'kept {kept}: as read back {apart(X - rebuilt).mean():.2f} mm from the face\'s own head (the worst {apart(X - rebuilt).max():.2f}); triangles turned over on the 232 lattices: most {max(turned.values())}, faces with any {dict((f, v) for f, v in turned.items() if v)}; the largest move at or under the neck\'s seam {seam:.3f} mm')
    lines = ['// Generated by tools/blender/head/residuals.py; do not edit by hand.',
             '// Each reference face\'s own head as what it adds to its set\'s mix of the base heads (src/faceheads.js): `basis`, `count`',
             '// components over the half lattice (`rows` by `columns` points of three coordinates, Int16, base64), and each face\'s',
             '// coefficients on them; a point of the residual is the sum of coefficient times component, in head radii.',
             'export const FACE_HEAD_DATA = {',
             f'  count: {kept}, rows: {len(rows)}, columns: {len(columns)},',
             f"  basis: '{base64.b64encode(whole.astype('<i2').tobytes()).decode()}',",
             '  faces: {']
    lines += [f"    '{face}': [{','.join(repr(round(float(value), RESIDUAL['places'] + 4)) for value in coefficients[k])}]," for k, face in enumerate(faces)]
    lines += ['  },', '};', '']
    open(f'{repo}/src/faceheads-data.js', 'w').write('\n'.join(lines))
    print(f'src/faceheads-data.js {os.path.getsize(f"{repo}/src/faceheads-data.js")} bytes')

if __name__ == '__main__': main(*sys.argv[1:4])
