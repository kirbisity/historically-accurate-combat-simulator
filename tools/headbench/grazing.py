"""Where a line on a head's side comes from: the same face's head four ways, bare, under a raking light, in three quarters
and in profile: its sex's template; its set's mix of the bases; its own fitted head (the template moved by its field);
and that head less the set's mix, on the template (the face's residual alone). From the head tools' work folder
(heads-<sex>.npz, fields.npz, fits.json). Usage: <python with scipy> grazing.py WORK OUT.jpg faceId [faceId ...]"""
import json
import os
import sys
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'blender', 'head'))
from headview import draw, normals_of, refine

GRAZING = dict(light=(0.25, 0.35, 0.9), ambient=0.25, size=760, crop=(120, 150, 640, 640), turn=0.9, rows=0.9)   # a light from the head's side and a little above

work, out, faces = sys.argv[1], sys.argv[2], sys.argv[3:]
fits = json.load(open(f'{work}/fits.json')); fields = np.load(f'{work}/fields.npz')
tiles = []
for face in faces:
    entry = fits['faces'][face]; sex = entry['sex']; heads = np.load(f'{work}/heads-{sex}.npz')
    plain = heads['template'].astype(float); mix = sum(share * heads[base].astype(float) for base, share in fits['sets'][entry['set']]['shares'][sex].items())
    own = plain + fields[f'field:{face}']
    row = []
    for surface in (plain, mix, own, plain + own - mix):
        fine = refine(surface, 2); rows = (np.arange(fine.shape[0]) + 0.5) / fine.shape[0]; keep = np.repeat((rows < GRAZING['rows'])[:, None], fine.shape[1], 1)
        for angle in (GRAZING['turn'], 0.0):
            c, s = np.cos(angle), np.sin(angle); turned = fine @ np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])
            x0, y0, x1, y1 = GRAZING['crop']
            row.append(draw(turned, normals_of(turned), None, view='side', size=GRAZING['size'], keep=keep, light=GRAZING['light'], ambient=GRAZING['ambient'])[0][y0:y1, x0:x1])
    # (the three-quarter views over the profiles: template, mix, own, residual across)
    tiles.append(np.concatenate([np.concatenate(row[0::2], 1), np.concatenate(row[1::2], 1)], 0))
Image.fromarray(np.concatenate(tiles, 0)).save(out, quality=88)
