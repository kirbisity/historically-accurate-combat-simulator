# Contact sheet (not part of the game): a row per style, its reference crop beside the game's front, three-quarter, side
# and back. Usage: python3 tools/hairstyles/sheet.py SHOTS OUT.jpg TAG style [style...]
import json, sys, os
from PIL import Image, ImageDraw, ImageFont

shots, out, tag, *styles = sys.argv[1:]
here = os.path.dirname(os.path.abspath(__file__))
refs = {e['style']: e.get('ref') for e in json.load(open(os.path.join(here, 'styles.json')))}
REF = os.path.expanduser('~/Documents/unix_workspace/reference-images/hairstyles/picks/')
W, H = 260, 338
try:
    font = ImageFont.truetype('/System/Library/Fonts/Helvetica.ttc', 20)
except Exception:
    font = ImageFont.load_default()
rows = []
for style in styles:
    row = Image.new('RGB', (W * 5, H + 28), (240, 238, 232))
    if refs.get(style):
        ref = Image.open(REF + refs[style]).convert('RGB')
        scale = min(W / ref.width, H / ref.height)
        ref = ref.resize((int(ref.width * scale), int(ref.height * scale)))
        row.paste(ref, ((W - ref.width) // 2, 28 + (H - ref.height) // 2))
    for k, view in enumerate(['front', 'q', 'side', 'back']):
        path = os.path.join(shots, f'{style}{tag}-{view}.jpg')
        if os.path.exists(path):
            row.paste(Image.open(path).convert('RGB').resize((W, H)), (W * (k + 1), 28))
    ImageDraw.Draw(row).text((8, 4), style, fill=(20, 20, 20), font=font)
    rows.append(row)
sheet = Image.new('RGB', (W * 5, sum(r.height for r in rows)), (255, 255, 255))
y = 0
for r in rows:
    sheet.paste(r, (0, y))
    y += r.height
sheet.save(out, quality=85)
print(out, sheet.size)
