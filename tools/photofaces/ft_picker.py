"""The customiser's face picker's thumbnails: every face's portrait from its grid, cropped about its landmarks to the same
framing (the eyes at the same height, the face the same width), in one sprite sheet: a row a set (in SETS' order), the four
men then the four women across.

Usage: python3 -I ft_picker.py <landmarks.json (ft_landmarks.py)> <out dir>   (writes <out>/picker.jpg)
"""
import json
import os
import sys

import numpy as np
from PIL import Image

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ft_sources import SETS  # noqa: E402

# A cell's size (px; src/faceui/view.js FACE_VIEW.pickerCell reads the same) and its framing: as wide as this many eye
# spacings, the eyes this far down it.
CELL = (64, 80)
WIDTH_IN_EYES = 2.9
EYES_AT = 0.42
QUALITY = 82


def main():
    landmarks, out = sys.argv[1:3]
    marks = json.load(open(landmarks))
    cw, ch = CELL
    sheet = Image.new('RGB', (cw * 8, ch * len(SETS)), (40, 40, 40))
    for row, sid in enumerate(SETS):
        for col, fid in enumerate([f'{sid}-m{k}' for k in range(1, 5)] + [f'{sid}-w{k}' for k in range(1, 5)]):
            entry = marks.get(fid)
            if not entry:
                continue
            p = np.array(entry['points'])
            a, b = p[468, :2], p[473, :2]
            ipd = float(np.hypot(*(b - a)))
            angle = np.degrees(np.arctan2(b[1] - a[1], b[0] - a[0]))
            centre = (a + b) / 2
            image = Image.open(entry['source']).convert('RGB')
            width = WIDTH_IN_EYES * ipd
            height = width * ch / cw
            # (Turned level about the eyes, then cropped: the box about the eyes' middle.)
            big = image.rotate(angle, center=tuple(centre), resample=Image.BICUBIC)
            box = (centre[0] - width / 2, centre[1] - EYES_AT * height, centre[0] + width / 2, centre[1] + (1 - EYES_AT) * height)
            x0, y0, x1, y1 = entry['box']
            box = (max(box[0], x0), max(box[1], y0), min(box[2], x1), min(box[3], y1))
            sheet.paste(big.crop(tuple(int(round(v)) for v in box)).resize(CELL, Image.LANCZOS), (col * cw, row * ch))
    sheet.save(f'{out}/picker.jpg', quality=QUALITY, optimize=True, progressive=True)
    print(sheet.size, os.path.getsize(f'{out}/picker.jpg'), 'bytes')


main()
