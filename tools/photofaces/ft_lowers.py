"""A sheet of every man's lower face from his source photo, labelled, to read off which have a beard or moustache
(ft_build.py BEARDED).

Usage: python3 -I ft_lowers.py <landmarks.json (ft_landmarks.py)> <out.jpg>
"""
import json
import os
import sys

import numpy as np
from PIL import Image, ImageDraw

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ft_sources import SETS  # noqa: E402

CELL = (96, 72)


def main():
    landmarks, out = sys.argv[1:3]
    marks = json.load(open(landmarks))
    cells = []
    for sid in SETS:
        for k in range(1, 5):
            fid = f'{sid}-m{k}'
            entry = marks[fid]
            p = np.array(entry['points'])
            ipd = float(np.hypot(*(p[473, :2] - p[468, :2])))
            mid = (p[2, 0] + p[152, 0]) / 2
            box = (mid - 0.9 * ipd, p[2, 1] - 0.2 * ipd, mid + 0.9 * ipd, p[152, 1] + 0.1 * ipd)
            cell = Image.open(entry['source']).convert('RGB').crop(tuple(int(v) for v in box)).resize(CELL)
            ImageDraw.Draw(cell).text((2, 2), fid, fill=(255, 255, 0))
            cells.append(cell)
    cols = 16
    sheet = Image.new('RGB', (CELL[0] * cols, CELL[1] * ((len(cells) + cols - 1) // cols)))
    for i, cell in enumerate(cells):
        sheet.paste(cell, ((i % cols) * CELL[0], (i // cols) * CELL[1]))
    sheet.save(out, quality=88)


main()
