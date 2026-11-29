"""The head against the body, from heads.mjs's answer (its body-front tiles' patches): for each face, how far the face as
drawn stands from the same head in flat skin under the same light at cheek, jaw and chin (the map's doing alone), and
the under-jaw against the upper neck across the head's lower edge. CIE76 dE; under 4 is the gate.
Usage: node tools/headbench/heads.mjs OUT.png SIZE body-front faceId ... > LOG ; python3 join.py LOG"""
import json
import sys
import numpy as np


def lab(rgb):
    c = np.asarray(rgb, float) / 255; c = np.where(c > 0.04045, ((c + 0.055) / 1.055) ** 2.4, c / 12.92)
    xyz = c @ np.array([[0.4124, 0.3576, 0.1805], [0.2126, 0.7152, 0.0722], [0.0193, 0.1192, 0.9505]]).T / [0.9505, 1.0, 1.089]
    f = np.where(xyz > 0.008856, np.cbrt(xyz), 7.787 * xyz + 16 / 116)
    return np.array([116 * f[1] - 16, 500 * (f[0] - f[1]), 200 * (f[1] - f[2])])


text = open(sys.argv[1]).read(); info = json.loads(text[text.index('[{'):text.index('] errors:') + 1]); worst = 0
for entry in info:
    p = entry['patches']; flat = p['flat']; apart = lambda a, b: float(np.linalg.norm(lab(a) - lab(b)))
    row = [apart(p[k], flat[k]) for k in ('cheek', 'jaw', 'chin')] + [apart(p['underJaw'], p['upperNeck']), apart(flat['underJaw'], flat['upperNeck'])]
    worst = max(worst, row[1], row[2], row[3])
    print(f"{entry['face']:22s} map against flat skin: cheek {row[0]:4.1f} jaw {row[1]:4.1f} chin {row[2]:4.1f} | under-jaw to upper neck {row[3]:4.1f} (in flat skin {row[4]:4.1f})")
print('the worst of jaw, chin and the join:', round(worst, 1))
