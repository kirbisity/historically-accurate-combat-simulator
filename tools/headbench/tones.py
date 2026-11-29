"""A face's skin colour in the game against its photographs: its skin's middle colour under the shine and over the shade in its
close-up and in its grid photo (measured here apart from the builder: `patches`), the manifest's skin (what the body and the head's albedo are multiplied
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


def patches(entry, sex):
    """The face's diffuse skin colour in a photo, taken apart from the builder: every pixel inside the detector's face
    outline that is skin by its colour (redder than it is blue, and not near grey), a man's from the nose's tip up, the
    middle colour of those between the 25th and 60th hundredths of their lightness."""
    image = np.asarray(Image.open(entry['source']).convert('RGB'), dtype=float) / 255; p = np.array(entry['points'])[:, :2]
    from PIL import ImageDraw
    oval = [10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379, 378, 400, 377, 152, 148, 176, 149, 150, 136, 172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109]
    canvas = Image.new('L', (image.shape[1], image.shape[0]), 0); ImageDraw.Draw(canvas).polygon([tuple(map(float, q)) for q in p[oval]], fill=255)
    inside = np.asarray(canvas) > 0
    if sex == 'male': inside &= (np.arange(image.shape[0]) < p[4, 1])[:, None]
    px = image[inside]; light = px @ [0.3, 0.59, 0.11]
    skin = (px[:, 0] > px[:, 2] * 1.08) & (px.max(1) - px.min(1) > 0.06)
    px, light = px[skin], light[skin]; low, high = np.quantile(light, [0.25, 0.6])
    return np.median(px[(light >= low) & (light <= high)], axis=0)


hexed = lambda c: '#%02x%02x%02x' % tuple(int(round(v * 255)) for v in c)
for face in faces:
    skin = np.array([int(manifest[face]['skin'][i:i + 2], 16) / 255 for i in (1, 3, 5)])
    sex = marks[face]['sex']; grid = patches(marks[face], sex); close = patches(marks[face + '@close'], sex) if face + '@close' in marks else None
    line = f'{face:20s} game {hexed(skin)}  grid photo {hexed(grid)} dE {np.linalg.norm(lab(skin) - lab(grid)):4.1f}'
    if close is not None: line += f'  close-up {hexed(close)} dE {np.linalg.norm(lab(skin) - lab(close)):4.1f}  (the two photos {np.linalg.norm(lab(grid) - lab(close)):4.1f} apart)'
    print(line)
