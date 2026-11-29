"""Where a mouth corner's lift (or an eye's opening) is lost between photograph and game head, one picked face at a time:
the measure at each stage. Corners: how far the mouth's corners lie below the lip line, of the mouth's width (negative:
lifted). Eye: its height over its length. Stages: the detector's landmarks in the close-up; FaceBuilder's fit as it
came (its landmarks seen through the photo's own camera); the corrected head (fields.npz points, same camera); the
lattice head's landmarks from the front (fronts.py). Usage: <python with mediapipe's deps> trace.py WORK faceId"""
import glob
import json
import os
import sys
import numpy as np
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'blender', 'head'))
import bases as B

work, face = sys.argv[1], sys.argv[2]
name, slot = face.rsplit('-', 1); person = f'{name}-{slot[0]}'
measures = json.load(open(f'{work}/measures.json'))


def read(q):
    q = np.asarray(q, float)[:, :2]; turn = np.arctan2(*(q[263] - q[33])[::-1]); c, s = np.cos(-turn), np.sin(-turn); q = q @ np.array([[c, s], [-s, c]])
    width = abs(q[291, 0] - q[61, 0]); line = (q[13, 1] + q[14, 1]) / 2
    return ((q[61, 1] + q[291, 1]) / 2 - line) / width, abs(q[159, 1] - q[145, 1]) / np.hypot(*(q[33] - q[133]))


topology = B.Topology(glob.glob(f'{work}/fb-faces/fb-*.npz')[0])
fit = {key: value.astype(float) for key, value in np.load(f'{work}/fb-picks/fb-{person}.npz').items() if key != 'faces'}
raw_mean = None
stages = [('photo, detector', np.array(measures['fronts'][person]['points']))]
fields = np.load(f'{work}/fields.npz')
# (the landmarks' places on FaceBuilder's heads are set by all the fits: bases.py place_landmarks; here from the saved file if there is one)
faces, fronts = (B.load_fits(f'{work}/fb-{kind}') for kind in ('faces', 'fronts'))
marks = {**{n: np.array(measures['faces'][n]['points'])[:, :2] for n in faces}, **{n: np.array(measures['fronts'][n]['points'])[:, :2] for n in fronts}}
base_ids = list(B.BASES); ids_of = lambda n, code: [f'{n}-{code}{k}' for k in range(1, 5)]
mean = np.mean([np.mean([faces[f]['points'] for n in B.BASES[b] for f in ids_of(n, code)], 0) for b in base_ids for code in B.SEXES.values()], 0)
topology.place_landmarks({**faces, **fronts}, marks, mean)
stages.append(('FaceBuilder as it came', B.pixels(fit, 'front', topology.landmarks(fit['points']))))
stages.append(('corrected head', B.pixels(fit, 'front', topology.landmarks(fields[f'points:{face}'].astype(float)))))
front = np.load(f'{work}/fronts/{face}.npz')['marks'].astype(float)
stages.append(('lattice head, front view', front))
for label, points in stages:
    corner, eye = read(points); print(f'{face} {label:26s} corners {corner:+.3f}  eye {eye:.2f}')
