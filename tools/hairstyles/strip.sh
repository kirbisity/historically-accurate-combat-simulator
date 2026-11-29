#!/bin/bash
# The stability run's frames as one sheet, a row per case (not part of the game): tools/hairstyles/strip.sh DIR TAG OUT.jpg
python3 -c "
from PIL import Image
import sys, os
d, tag, out = sys.argv[1:4]
cases = ['long-f', 'hime-f', 'ringlets-f', 'dreads-f', 'long-m']
c = Image.new('RGB', (300 * 5, 360 * len(cases)))
for r, case in enumerate(cases):
    for k, n in enumerate(['0', '1', '2', '3', 'rest']):
        p = os.path.join(d, f'{tag}-{case}-{n}.jpg')
        if os.path.exists(p): c.paste(Image.open(p).resize((300, 360)), (300 * k, 360 * r))
c.save(out, quality=88)" "$@"
