"""Find every face in the reference sheets and its 478 landmarks (MediaPipe's face landmarker).

Usage: <venv>/bin/python -I ft_landmarks.py <reference-images dir> <face_landmarker.task> <out dir>
Writes <out>/landmarks.json: { faceId: { set, sex, slot, source, box, points: [[x, y, z], ...] } } for the 232 grid faces
(`source: grid`) and, keyed `<faceId>@close` and `<faceId>@profile`, the master sheets' close-ups and profiles of the picks.
Points are in the source image's pixels (z in the same scale, MediaPipe's relative depth).

The grids: 4 men over 4 women with a label bar between; each face is looked for in its quarter of its half (padded, the
largest face found wins), so a gutter's exact place does not matter. The master sheets: a 4 x 4 grid of cells, a man and a
woman a set, in picks.txt's order (ft_sources.py).
"""
import json
import os
import sys

import numpy as np
from PIL import Image
import mediapipe as mp
from mediapipe.tasks.python import vision
from mediapipe.tasks.python.core.base_options import BaseOptions

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ft_sources import GRID_ROWS, grid_sets, master_cells  # noqa: E402

PAD = 0.06  # of the cell's width: the face may sit off its quarter's middle


def landmarker(model):
    options = vision.FaceLandmarkerOptions(base_options=BaseOptions(model_asset_path=model), num_faces=3,
                                           min_face_detection_confidence=0.2, min_face_presence_confidence=0.2)
    return vision.FaceLandmarker.create_from_options(options)


def find(detector, image, box):
    """The largest face in `box` of `image` (PIL), its points in the image's pixels, or None."""
    x0, y0, x1, y1 = [int(round(v)) for v in box]
    crop = np.ascontiguousarray(np.asarray(image.crop((x0, y0, x1, y1)).convert('RGB')))
    result = detector.detect(mp.Image(image_format=mp.ImageFormat.SRGB, data=crop))
    best, size = None, 0
    w, h = x1 - x0, y1 - y0
    for face in result.face_landmarks:
        pts = np.array([[p.x * w + x0, p.y * h + y0, p.z * w] for p in face])
        extent = np.ptp(pts[:, 0]) * np.ptp(pts[:, 1])
        if extent > size:
            best, size = pts, extent
    return best


def main():
    root, model, out = sys.argv[1:4]
    os.makedirs(out, exist_ok=True)
    detector = landmarker(model)
    found = {}
    for entry in grid_sets(root):
        image = Image.open(entry['path'])
        W, H = image.size
        for (sex, top, bottom) in GRID_ROWS:
            for slot in range(4):
                pad = PAD * W / 4
                box = (max(0, slot * W / 4 - pad), top * H, min(W, (slot + 1) * W / 4 + pad), bottom * H)
                pts = find(detector, image, box)
                fid = f"{entry['set']}-{'m' if sex == 'male' else 'w'}{slot + 1}"
                if pts is None:
                    print('missed', fid)
                    continue
                found[fid] = {'set': entry['set'], 'sex': sex, 'slot': slot + 1, 'source': entry['path'], 'box': box, 'points': np.round(pts, 2).tolist()}
    for cell in master_cells(root):
        image = Image.open(cell['path'])
        pts = find(detector, image, cell['box'])
        key = f"{cell['face']}@{cell['kind']}"
        if pts is None:
            print('missed', key)
            continue
        found[key] = {'set': cell['set'], 'sex': cell['sex'], 'source': cell['path'], 'box': cell['box'], 'points': np.round(pts, 2).tolist()}
    json.dump(found, open(f'{out}/landmarks.json', 'w'))
    print(len(found), 'faces found')


main()
