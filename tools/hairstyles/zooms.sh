#!/bin/bash
# Several styles close, a strip each, stacked (not part of the game): tools/hairstyles/zooms.sh OUT.jpg style [style...]
here=$(dirname "$0"); out=$1; shift; dir=$(dirname "$out")
for s in "$@"; do $here/zoom.sh $dir/zoomtmp/strip-$s.jpg $s | grep -E "tris|page|FAILED"; done
python3 -c "
from PIL import Image
import sys
names=sys.argv[3:]
c=Image.new('RGB',(2000,720*len(names)))
for i,n in enumerate(names): c.paste(Image.open(sys.argv[1]+f'/zoomtmp/strip-{n}.jpg'),(0,720*i))
k=min(1.0, 1900/c.height)
c.resize((int(2000*k) if k<1 else 2000, int(c.height*k) if k<1 else c.height)).save(sys.argv[2], quality=88)" $dir $out "$@"
