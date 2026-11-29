# Frame strips (not part of the game): a row of frames per style for a mode.
# Usage: python3 tools/hairstyles/strip.py FRAMES OUT.jpg MODE "label" style [style...]
import os, sys
from PIL import Image, ImageDraw, ImageFont
frames, out, mode, label, *styles = sys.argv[1:]
font = ImageFont.truetype('/System/Library/Fonts/Helvetica.ttc', 18)
rows = []
for st in styles:
    files = sorted(f for f in os.listdir(frames) if f.startswith(f'{mode}-{st}-'))
    ims = [Image.open(os.path.join(frames, f)).resize((200, 280)) for f in files]
    row = Image.new('RGB', (200 * max(1, len(ims)), 306), (240, 238, 232))
    for i, im in enumerate(ims): row.paste(im, (i * 200, 26))
    ImageDraw.Draw(row).text((6, 4), f'{st}: {label}', fill=(0, 0, 0), font=font)
    rows.append(row)
sheet = Image.new('RGB', (max(r.width for r in rows), sum(r.height for r in rows)), 'white')
y = 0
for r in rows:
    sheet.paste(r, (0, y)); y += r.height
sheet.save(out, quality=85)
