# python3 refs.py <reference-images folder> <out folder> : the reference photographs cut into single faces.
#   <out>/master/<set>-<m|w>-<front|profile>.jpg   the master sheets' picked pair of each set, close up and in left profile
#   <out>/comp/<set>-<m1..m4|w1..w4>.jpg            the composites' four men and four women of each set, left to right
# <set> is the composite's file name in camelCase (british, blackSouthAfrican, preColonialAndean, graecoRoman): the id the
# game's casts carry (src/facebases.js).
import sys, os, re, glob, numpy as np
from PIL import Image
from scipy import ndimage

# The master sheets' sets in the order they are laid out (reference-images/README.md), a man and a woman each.
SHEETS = [['British', 'Dutch', 'Finnish', 'French', 'German', 'Irish', 'Russian', 'Spanish'],
          ['Swedish', 'Swiss', 'Afghan', 'Iranian', 'Uzbek', 'Chinese', 'Japanese', 'Korean'],
          ['Mongolian', 'Filipino', 'Thai', 'Black South African', 'Ethiopian', 'West African', 'African American', 'Mexican'],
          ['Puerto Rican', 'White American', 'Graeco-Roman', 'Jurchen', 'Pre-Colonial Andean']]

def camel(name):
    parts = re.split(r'[\s-]+', name.strip())
    return parts[0].lower() + ''.join(part.capitalize() for part in parts[1:])

def photographs(path):
    """A sheet's photographs as boxes (top, left, bottom, right), row by row: what is not the sheet's paper, a pair cut in two."""
    image = Image.open(path).convert('RGB'); pixels = np.asarray(image).astype(int)
    mask = ndimage.binary_opening(np.abs(pixels - pixels[8, 8]).sum(-1) > 20, iterations=3)
    labels, _ = ndimage.label(mask); boxes = []
    for found in ndimage.find_objects(labels):
        top, left, bottom, right = found[0].start, found[1].start, found[0].stop, found[1].stop
        if bottom - top < 0.15 * pixels.shape[0] or right - left < 0.1 * pixels.shape[1]: continue    # a caption
        if right - left > 1.6 * (bottom - top):
            middle = (left + right) // 2; boxes += [(top, left, bottom, middle - 2), (top, middle + 2, bottom, right)]
        else: boxes.append((top, left, bottom, right))
    boxes.sort(key=lambda box: (round(box[0] / (0.1 * pixels.shape[0])), box[1]))
    return image, boxes

def main(source, out):
    os.makedirs(f'{out}/master', exist_ok=True); os.makedirs(f'{out}/comp', exist_ok=True)
    for kind, view in (('closeup', 'front'), ('profile', 'profile')):
        for sheet, names in enumerate(SHEETS):
            image, boxes = photographs(f'{source}/portraits/master-sheets/face-{kind}-sheet-{sheet + 1}.jpg')
            assert len(boxes) == 2 * len(names), (kind, sheet, len(boxes))
            for index, (top, left, bottom, right) in enumerate(boxes):
                image.crop((left + 2, top + 2, right - 2, bottom - 2)).save(f"{out}/master/{camel(names[index // 2])}-{'mw'[index % 2]}-{view}.jpg", quality=92)
    for path in sorted(glob.glob(f'{source}/portraits/ai-nationality-composites/*/*.jpg')):
        image = Image.open(path).convert('RGB'); width, height = image.size
        for row, sex in enumerate('mw'):
            for column in range(4):
                box = (round(column * width / 4), row * height // 2, round((column + 1) * width / 4), (row + 1) * height // 2)
                image.crop(box).save(f'{out}/comp/{camel(os.path.basename(path)[:-4])}-{sex}{column + 1}.jpg', quality=92)
    print(len(os.listdir(f'{out}/master')), 'master,', len(os.listdir(f'{out}/comp')), 'composite faces')

if __name__ == '__main__': main(sys.argv[1], sys.argv[2])
