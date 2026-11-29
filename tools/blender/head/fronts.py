# python fronts.py <work folder> <out folder> : the front view of each reference face's own head, for
# tools/photofaces/ft_build.py `--fronts=<out folder>` (<out>/<faceId>.npz).
#
# A face's photograph is laid on its head as a camera in front of the head would project it: a texel's colour is the
# photograph's at the place where the texel's point on the head is seen from the front, the photograph first drawn
# onto the head's own front view by its landmarks. This file is that front view: where every point of the atlas lies
# in it (`xy`: across and up, the head's own units), how squarely it faces the front (`facing`), and where the face
# detector's 468 landmarks lie in it (`marks`): the same detector that reads the photographs, on a drawing of the bare
# template, so that what it calls a nostril's rim on a photograph is laid where it calls one on the head. The head is
# the face's own (the template moved by the face's field, fields.npz: what the game builds for it from its set's mix
# of the bases and its residual, src/faceheads.js), the landmarks carried from the template to it at their places on
# the atlas.
#
# Why not straight rows and columns of the atlas (the way the faces were laid before): the atlas's rows are not level
# over the head. Beside the nose they climb two centimetres, and the wall of a nostril's wing, a centimetre and a half
# high, is seven texels of the atlas: a photograph laid by rows paints the nostril's dark over the whole wall.
import sys, os, json, numpy as np
from scipy.ndimage import map_coordinates
from scipy.spatial import cKDTree
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bases as B
from headview import normals_of

def main(work, out):
    os.makedirs(out, exist_ok=True)
    grids = {sex: np.load(f'{work}/grid-{sex}.npz', allow_pickle=True) for sex in B.SEXES}
    faces = json.load(open(f'{work}/fits.json'))['faces']; fields = np.load(f'{work}/fields.npz')
    for sex, code in B.SEXES.items():
        template = B.template(grids, sex); H, W = template.fine.shape[:2]
        points = B.landmarks_on(template, None)
        # (the subject's left eye, landmark 263, on the head's left, which is -z: whichever way round the drawing was)
        if points[263, 2] > 0: points = points * [1, 1, -1]
        _, at = cKDTree(template.fine.reshape(-1, 3)).query(points); rows = (at // W + 0.5) / H; dus = (at % W + 0.5) / W - 0.5
        plain = np.load(f'{work}/heads-{sex}.npz')['template'].astype(float); h, w = plain.shape[:2]; made = 0
        for face, entry in faces.items():
            if entry['sex'] != sex: continue
            head = plain + fields[f'field:{face}']; made += 1
            marks = np.stack([map_coordinates(head[..., axis], [rows * h - 0.5, (dus + 0.5) * w - 0.5], order=1, mode='grid-wrap') for axis in (2, 1)], -1)
            # (seen from the front, the head's left, -z, is on the picture's right, and up is the picture's top)
            np.savez_compressed(f'{out}/{face}.npz', xy=(head[..., [2, 1]] * [-1, -1]).astype(np.float16), facing=normals_of(head)[..., 0].astype(np.float16), marks=(marks * [-1, -1]).astype(np.float32))
        print(sex, made, 'faces; the landmarks\' places on the template: eyes', np.round([abs(dus[[33, 133, 263, 362]]).mean(), rows[[33, 133, 263, 362]].mean()], 3), 'wings', np.round([abs(dus[[64, 294]]).mean(), rows[[64, 294]].mean()], 3), 'mouth corners', np.round([abs(dus[[61, 291]]).mean(), rows[[61, 291]].mean()], 3), flush=True)

if __name__ == '__main__': main(sys.argv[1], sys.argv[2])
