"""The nose's width read off the photograph itself.

The face detector's landmarks at the nose's wings (MediaPipe 64 and 294, and the points round them) lean to an average
nose: on a narrow nose they sit outside the wings, on a broad one on them (drawn on enlarged crops, a British man's were
a sixth too wide and a West African man's right). The nostrils are in the picture whatever the nose: the two darkest
shapes under its tip. A nose is as wide as its nostrils' outer ends and the wall of a wing outside each. `wing_ratio`
is how much wider or narrower than the landmarks say the nose is by that; `widened` moves the wings' landmarks by it.
(The wing's own edge was tried first, as the steepest darkening going outward along the wings' rows: on a dark skin
that is the nostril's edge and on a pale one a shadow on the cheek.)
"""
import numpy as np
from scipy.ndimage import gaussian_filter

# `dark`: a nostril is darker than this share of the cheeks' brightness; `rows`: it is looked for from this far down
# from the nose's tip to its foot (shares of that height: above is the tip's own shade, below a moustache); `reach`:
# and no further out than this many times the landmarks' half width; `wall`: a wing's thickness outside its nostril, as a
# share of the span between the eyes' outer corners (two and a half millimetres of ninety: read off the same crops, 0.026
# and 0.030); `smooth`: the blur before the nostrils are read (a share of that span: a pixel on a grid face); `most`: no
# nose is moved by more than this.
WINGS = {'dark': 0.5, 'rows': (0.3, 1.1), 'reach': 1.25, 'wall': 0.028, 'smooth': 0.006, 'most': (0.75, 1.2)}
# The landmarks that move with the wings (the wings' rims, their sides, the creases beside them and the nostrils' outer
# ends), left then right.
WING_MARKS = ([64, 48, 129, 49, 102, 219, 235, 98, 240, 59, 75, 166, 79, 218, 115, 131, 198, 209], [294, 278, 358, 279, 331, 439, 455, 327, 460, 289, 305, 392, 309, 438, 344, 360, 420, 429])


def wing_ratio(light, points):
    """The nose's width by the picture over its width by the landmarks; 1 where no nostril is found. `light`: the photo's
    brightness [rows, columns]; `points`: its landmarks [n, 2+] in pixels."""
    points = np.asarray(points)[:, :2]
    span = float(np.hypot(*(points[263] - points[33])))
    middle, half = (points[64, 0] + points[294, 0]) / 2, (points[294, 0] - points[64, 0]) / 2
    tip, foot = points[4, 1], points[2, 1]
    top, bottom = (int(round(tip + share * (foot - tip))) for share in WINGS['rows'])
    left, right = int(middle - WINGS['reach'] * half), int(middle + WINGS['reach'] * half) + 1
    light = gaussian_filter(light, max(0.7, WINGS['smooth'] * span))
    cheeks = np.median([light[int(y) - 2:int(y) + 3, int(x) - 2:int(x) + 3] for x, y in points[[205, 425]]])
    dark = np.where((light[top:bottom + 1, left:right] < WINGS['dark'] * cheeks).any(axis=0))[0] + left
    sides = [dark[dark < middle], dark[dark > middle]]
    if not len(sides[0]) or not len(sides[1]):
        return 1.0
    width = sides[1].max() - sides[0].min() + 2 * WINGS['wall'] * span
    return float(np.clip(width / (2 * half), *WINGS['most']))


def widened(points, ratio):
    """The landmarks with the wings' moved out or in about the nose's middle by `ratio`."""
    points = np.array(points, dtype=float)
    middle = (points[64, 0] + points[294, 0]) / 2
    marks = [i for side in WING_MARKS for i in side]
    points[marks, 0] = middle + (points[marks, 0] - middle) * ratio
    return points
