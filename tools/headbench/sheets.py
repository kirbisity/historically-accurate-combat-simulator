"""Likeness sheets from heads.mjs's picture: each face's close-up photograph beside the game's tiles at the same size,
five faces a sheet. Usage: python3 sheets.py GAME.png SIZE TILES WORK faceId [faceId ...] OUT-PREFIX
(WORK: the head tools' work folder, whose refs/master/<set>-<m|w>-front.jpg are the photographs; a face that is not its
set's picked one has no close-up and gets a blank.)"""
import os
import sys
from PIL import Image
game = Image.open(sys.argv[1]).convert('RGB'); size, tiles, work = int(sys.argv[2]), int(sys.argv[3]), sys.argv[4]
faces, prefix = sys.argv[5:-1], sys.argv[-1]
for start in range(0, len(faces), 5):
    part = faces[start:start + 5]; sheet = Image.new('RGB', (size * (tiles + 1), size * len(part)), 'white')
    for r, face in enumerate(part):
        name, slot = face.rsplit('-', 1); path = f'{work}/refs/master/{name}-{slot[0]}-front.jpg'
        if os.path.exists(path):
            photo = Image.open(path).convert('RGB'); w, h = photo.size; e = min(w, h)
            sheet.paste(photo.crop(((w - e) // 2, 0, (w - e) // 2 + e, e)).resize((size, size), Image.LANCZOS), (0, r * size))
        sheet.paste(game.crop((0, (start + r) * size, size * tiles, (start + r + 1) * size)), (size, r * size))
    sheet.save(f'{prefix}-{start // 5 + 1}.jpg', quality=88)
