"""A face's own head against its photograph, by the face detector's landmarks on each: how far the mouth's corners lie
below the lip line (of the mouth's width), the lips' heights (of the mouth's width) and the eye's height over its length.
The head's landmarks are fronts.py's (the template's, carried to the face's head); the photograph's, ft_landmarks.py's.
Usage: python3 features.py WORK faceId [faceId ...]"""
import json
import sys
import numpy as np
work, faces = sys.argv[1], sys.argv[2:]
marks = json.load(open(f'{work}/landmarks.json'))


def features(q):
    width = abs(q[291, 0] - q[61, 0]); line = (q[13, 1] + q[14, 1]) / 2
    return ((q[61, 1] + q[291, 1]) / 2 - line) / width, abs(q[13, 1] - q[0, 1]) / width, abs(q[17, 1] - q[14, 1]) / width, abs(q[159, 1] - q[145, 1]) / np.hypot(*(q[33] - q[133]))


for face in faces:
    head = np.load(f'{work}/fronts/{face}.npz')['marks'].astype(float)
    photo = np.array(marks[face + '@close' if face + '@close' in marks else face]['points'])[:, :2]
    turn = np.arctan2(*(photo[263] - photo[33])[::-1]); c, s = np.cos(-turn), np.sin(-turn); photo = (photo - photo.mean(0)) @ np.array([[c, s], [-s, c]])
    a, b = features(head), features(photo)
    print(f'{face:18s} head | photo: corners below the lip line {a[0]:+.3f} | {b[0]:+.3f}; upper lip {a[1]:.3f} | {b[1]:.3f}; lower lip {a[2]:.3f} | {b[2]:.3f}; eye height/length {a[3]:.2f} | {b[3]:.2f}')
