# Before and after strips (not part of the game): for each style its reference, then the front, three-quarter, side and back
# shots from BEFORE over the same from AFTER (two shoot.sh folders), small JPEG.
# Usage: python3 tools/hairstyles/beforeafter.py BEFORE AFTER OUT.jpg style [style...]
import json, os, sys
from PIL import Image, ImageDraw, ImageFont

before, after, out, *styles = sys.argv[1:]
here = os.path.dirname(os.path.abspath(__file__))
refs = {e['style']: e.get('ref') for e in json.load(open(os.path.join(here, 'styles.json')))}
REF = os.path.expanduser('~/Documents/unix_workspace/reference-images/hairstyles/picks/')
W, H = 200, 260
font = ImageFont.truetype('/System/Library/Fonts/Helvetica.ttc', 16)
rows = []
for style in styles:
    row = Image.new('RGB', (W * 5, 2 * H + 24), (240, 238, 232))
    if refs.get(style):
        ref = Image.open(REF + refs[style]).convert('RGB')
        scale = min(W / ref.width, 2 * H / ref.height)
        ref = ref.resize((int(ref.width * scale), int(ref.height * scale)))
        row.paste(ref, ((W - ref.width) // 2, 24 + (2 * H - ref.height) // 2))
    for line, folder in enumerate([before, after]):
        for k, view in enumerate(['front', 'q', 'side', 'back']):
            path = os.path.join(folder, f'{style}-{view}.jpg')
            if os.path.exists(path):
                row.paste(Image.open(path).convert('RGB').resize((W, H)), (W * (k + 1), 24 + line * H))
    draw = ImageDraw.Draw(row)
    draw.text((6, 3), f'{style}: reference | before (top), after (bottom)', fill=(20, 20, 20), font=font)
    rows.append(row)
sheet = Image.new('RGB', (W * 5, sum(r.height for r in rows)), (255, 255, 255))
y = 0
for r in rows:
    sheet.paste(r, (0, y))
    y += r.height
sheet.save(out, quality=80)
print(out, sheet.size)
