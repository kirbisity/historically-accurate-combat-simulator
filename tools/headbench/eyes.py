"""The painted eye's opening on the head against the photograph's: its height over its length, both eyes' mean. On the head
it is the eye's opening as the face's normal map holds it (its blue), seen from the front (fronts.py's view of the
face's own head); in the photograph, the detector's eye outline. Usage: python3 eyes.py WORK REPO faceId [faceId ...]"""
import json
import sys
import numpy as np
from PIL import Image
EYES = ([33, 7, 163, 144, 145, 153, 154, 155, 133, 173, 157, 158, 159, 160, 161, 246], [263, 249, 390, 373, 374, 380, 381, 382, 362, 398, 384, 385, 386, 387, 388, 466])
work, repo, faces = sys.argv[1], sys.argv[2], sys.argv[3:]
marks = json.load(open(f'{work}/landmarks.json'))
for face in faces:
    front = np.load(f'{work}/fronts/{face}.npz')['xy'].astype(float); h, w = front.shape[:2]
    blue = np.asarray(Image.open(f'{repo}/assets/faces/{face}-normal.jpg').resize((w, h), Image.BILINEAR), dtype=float)[..., 2] / 255
    open_ = blue < 0.5; on_head = []
    for half in (slice(0, w // 2), slice(w // 2, w)):
        xy = front[:, half][open_[:, half]]
        if len(xy) > 4: on_head.append(np.ptp(xy[:, 1]) / np.ptp(xy[:, 0]))
    photo = np.array(marks[face + '@close' if face + '@close' in marks else face]['points'])[:, :2]
    turn = np.arctan2(*(photo[263] - photo[33])[::-1]); c, s = np.cos(-turn), np.sin(-turn); photo = photo @ np.array([[c, s], [-s, c]])
    in_photo = [np.ptp(photo[eye, 1]) / np.ptp(photo[eye, 0]) for eye in EYES]
    a, b = float(np.mean(on_head)) if on_head else float('nan'), float(np.mean(in_photo))
    print(f'{face:20s} eye height/length: painted {a:.2f}, photo {b:.2f}, painted/photo {a / b:.2f}')
