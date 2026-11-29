# A labelled grid of shots (not part of the game): python3 tools/hairstyles/grid.py DIR OUT.jpg COLUMNS "file-prefix|label" ...
# Each row is a prefix's views (suffixes given by VIEWS, comma-separated, in the environment; default q,side,back).
import os, sys
from PIL import Image, ImageDraw, ImageFont
d, out, columns, *rows = sys.argv[1:]
views = os.environ.get('VIEWS', 'q,side,back').split(',')
font = ImageFont.truetype('/System/Library/Fonts/Helvetica.ttc', 18)
w, h = 300, 405
cells = []
for spec in rows:
    prefix, label = spec.split('|')
    cell = Image.new('RGB', (w * len(views), h + 25), (240, 238, 232))
    for i, v in enumerate(views):
        p = os.path.join(d, f'{prefix}-{v}.jpg')
        if os.path.exists(p): cell.paste(Image.open(p).resize((w, h)), (i * w, 25))
    ImageDraw.Draw(cell).text((6, 3), label, fill=(0, 0, 0), font=font)
    cells.append(cell)
columns = int(columns)
cw, ch = cells[0].size
sheet = Image.new('RGB', (cw * columns, ch * ((len(cells) + columns - 1) // columns)), 'white')
for i, c in enumerate(cells): sheet.paste(c, ((i % columns) * cw, (i // columns) * ch))
sheet.save(out, quality=85)
