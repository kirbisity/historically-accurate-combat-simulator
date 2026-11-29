"""A face's skin colour in the game against its photographs: the mean of cheek and forehead patches (landmarks 205, 425,
151) in its close-up and in its grid photo, the manifest's skin (what the body and the head's albedo are multiplied
by), and how far apart they are (CIE76 dE in Lab; under about 4 is hard to see).
Usage: python3 tones.py WORK REPO faceId [faceId ...]"""
import json
import sys
import numpy as np
from PIL import Image
work, repo, faces = sys.argv[1], sys.argv[2], sys.argv[3:]
marks = json.load(open(f'{work}/landmarks.json')); manifest = json.load(open(f'{repo}/assets/faces/manifest.json'))['faces']


def lab(rgb):
    c = np.asarray(rgb, float); c = np.where(c > 0.04045, ((c + 0.055) / 1.055) ** 2.4, c / 12.92)
    xyz = c @ np.array([[0.4124, 0.3576, 0.1805], [0.2126, 0.7152, 0.0722], [0.0193, 0.1192, 0.9505]]).T / [0.9505, 1.0, 1.089]
    f = np.where(xyz > 0.008856, np.cbrt(xyz), 7.787 * xyz + 16 / 116)
    return np.array([116 * f[1] - 16, 500 * (f[0] - f[1]), 200 * (f[1] - f[2])])


def patches(entry):
    image = np.asarray(Image.open(entry['source']).convert('RGB'), dtype=float) / 255; p = np.array(entry['points'])[:, :2]
    r = max(2, int(np.hypot(*(p[263] - p[33])) / 14))
    return np.mean([np.median(image[int(y) - r:int(y) + r + 1, int(x) - r:int(x) + r + 1].reshape(-1, 3), axis=0) for x, y in p[[205, 425, 151]]], axis=0)


hexed = lambda c: '#%02x%02x%02x' % tuple(int(round(v * 255)) for v in c)
for face in faces:
    skin = np.array([int(manifest[face]['skin'][i:i + 2], 16) / 255 for i in (1, 3, 5)])
    grid = patches(marks[face]); close = patches(marks[face + '@close']) if face + '@close' in marks else None
    line = f'{face:20s} game {hexed(skin)}  grid photo {hexed(grid)} dE {np.linalg.norm(lab(skin) - lab(grid)):4.1f}'
    if close is not None: line += f'  close-up {hexed(close)} dE {np.linalg.norm(lab(skin) - lab(close)):4.1f}  (the two photos {np.linalg.norm(lab(grid) - lab(close)):4.1f} apart)'
    print(line)
