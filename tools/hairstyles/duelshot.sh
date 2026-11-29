#!/bin/bash
# tools/hairstyles/duelshot.js for one case, its frames as one sheet (plain over marked, a column a frame and view):
# tools/hairstyles/duelshot.sh OUT.jpg STYLE f|m "[60,120,180]" [PRESET] [VIEWS as JSON]
here=$(dirname "$0"); dir=$(dirname "$1")/duelshot-tmp
female=$([ "$3" = f ] && echo true || echo false)
preset=$([ -n "$5" ] && echo "'$5'" || echo undefined)
rm -rf $dir
node $here/cdp.mjs ${PORT:-9357} $dir "(async () => {
await (async () => { $(cat $here/../clipcheck/clipdetect.js)
})();
await (async () => { $(cat $here/../clipcheck/hairclip.js)
})();
const CASE = { style: '$2', female: $female, preset: $preset, colour: '#8a6a3a' }; const AT = $4; const VIEWS = ${6:-[[2.4, 1.3, 0.12, 0.1], [0.7, 1.3, 0.12, 0.1]]};
return await $(cat $here/duelshot.js)
})()" ${URL:-http://127.0.0.1:8987/index.html?shoot\&look=probe-lite} 2>&1 | grep -v UNDICI | grep -v trace-warnings
python3 -c "
from PIL import Image
import sys, glob, re
d, out = sys.argv[1:3]
plain = sorted(glob.glob(d + '/duelshot-*-plain.jpg'), key=lambda p: [int(x) for x in re.findall(r'\d+', p.split('/')[-1])])
c = Image.new('RGB', (300 * len(plain), 720))
for k, p in enumerate(plain):
    c.paste(Image.open(p).resize((300, 360)), (300 * k, 0))
    c.paste(Image.open(p.replace('plain', 'marked')).resize((300, 360)), (300 * k, 360))
c.save(out, quality=88)" $dir $1
