#!/bin/bash
# The hair's colliders drawn over the body, close, from the side, behind and above, the hair hidden (HIDE=0: shown), the
# arms down (not part of the game): tools/hairstyles/fieldshot.sh OUT.jpg STYLE   (PORT, URL as probe.sh; PRE='js;')
here=$(dirname "$0"); dir=$(dirname "$1")
dbg=$(cat $here/colliders.js)
OUT=$dir/fieldtmp $here/probe.sh $2 "$dbg; ${PRE:-} boxer.state.paused=true; h.sinkOthers(0); h.armsDown(0); h.playHair(120); const sw=v.head.hairSwing; window.__hairDebug(v); if (${HIDE:-1}) for (const e of sw.entries) e.mesh.visible=false; const s=[]; for (const [t,n,p] of [[Math.PI/2,'a',0.05],[Math.PI,'b',0.05],[Math.PI*0.75,'c',0.9]]) {h.aimAtHead(0,{turn:t,distance:1.3,drop:0.2,pitch:p}); h.lightHead(); s.push(await h.jpeg('field-'+n,[340,0,600,720]));} return {shots:s, radii: sw.colliders.filter(c=>c.table).map(c=>c.part+' '+Math.round(c.radius*1000))}"
python3 -c "
from PIL import Image
import sys
c=Image.new('RGB',(1800,720))
for i,n in enumerate('abc'): c.paste(Image.open(sys.argv[1]+f'/field-{n}.jpg'),(600*i,0))
c.save(sys.argv[2])" $dir/fieldtmp $1
