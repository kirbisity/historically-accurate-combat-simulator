# All six sheets side by side at reduced size (not part of the game): python3 tools/hairstyles/overview.py PREFIX OUT.jpg [height]
import sys
from PIL import Image
prefix, out = sys.argv[1:3]
height = int(sys.argv[3]) if len(sys.argv) > 3 else 1500
sheets = [Image.open(f'{prefix}-{k}.jpg') for k in 'abcdef']
sheets = [s.resize((int(s.width * height / s.height), height)) for s in sheets]
canvas = Image.new('RGB', (sum(s.width for s in sheets), height), (255, 255, 255))
x = 0
for s in sheets:
    canvas.paste(s, (x, 0))
    x += s.width
canvas.save(out, quality=85)
print(out, canvas.size)
