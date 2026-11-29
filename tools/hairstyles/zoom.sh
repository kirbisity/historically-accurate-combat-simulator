#!/bin/bash
# One style close, four sides in a strip at full size (not part of the game): tools/hairstyles/zoom.sh OUT.jpg STYLE [distance]  (HIDE=mass|locks: without that mesh)
here=$(dirname "$0"); dir=$(dirname "$1")
rm -f $dir/zoomtmp/zoom-?.jpg
OUT=$dir/zoomtmp $here/probe.sh $2 "boxer.state.paused=true; { const hm=[]; v.head.group.traverse(o=>{if(o.userData.photoHair) hm.push(o)}); const hide='${HIDE:-}'; if (hide==='mass') hm[0].visible=false; if (hide==='locks') hm[1].visible=false; } h.sinkOthers(0); h.armsDown(0); h.playHair(90); const s=[]; for (const [t,n] of [[0,'a'],[0.75,'b'],[Math.PI/2,'c'],[Math.PI,'d']]) {h.aimAtHead(0,{turn:t,distance:${3:-0.72},pitch:${PITCH:-0.06},drop:${DROP:-0.03}}); h.lightHead(); s.push(await h.jpeg('zoom-'+n,[390,0,500,720],0.92));} let tris=0; v.head.group.traverse(o=>{if(o.userData.photoHair&&o.visible) tris+=o.geometry.index.count/3}); return {shots:s, tris}"
python3 -c "
from PIL import Image
import sys
c=Image.new('RGB',(2000,720))
for i,n in enumerate('abcd'): c.paste(Image.open(sys.argv[1]+f'/zoom-{n}.jpg'),(500*i,0))
c.save(sys.argv[2], quality=90)" $dir/zoomtmp $1
