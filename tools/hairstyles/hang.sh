#!/bin/bash
# How a style hangs on the body (not part of the game): side and back, wide, arms down, the colliders and chains drawn over
# (DEBUG=0: not; DROP=part,part: without those colliders; PRE='js;': run first). tools/hairstyles/hang.sh OUT.jpg STYLE
here=$(dirname "$0"); dir=$(dirname "$1")
dbg=$(cat $here/colliders.js)
OUT=$dir/hangtmp $here/probe.sh $2 "$dbg; ${PRE:-} boxer.state.paused=true; { const sw0=v.head.hairSwing; const orig=sw0.update.bind(sw0); const drop='${DROP:-}'.split(','); sw0.update=(dt,g,c)=>orig(dt,g,(c||[]).filter(x=>!drop.includes(x.part))); } h.sinkOthers(0); h.armsDown(0); h.playHair(120); const sw=v.head.hairSwing; if (${DEBUG:-1}) window.__hairDebug(v); const s=[]; for (const [t,n] of [[Math.PI/2,'a'],[Math.PI,'b'],[0.5,'c']]) {h.aimAtHead(0,{turn:t,distance:2.0,drop:0.25}); h.lightHead(); s.push(await h.jpeg('hang-'+n,[340,0,600,720]));} return {shots:s, tips: sw.chains.filter(c=>c.ring).map(c=>Math.round(100*Math.hypot(c.raw[c.count*3-3],c.raw[c.count*3-2],c.raw[c.count*3-1]))).join(' ')}"
python3 -c "
from PIL import Image
import sys
c=Image.new('RGB',(1800,720))
for i,n in enumerate('abc'): c.paste(Image.open(sys.argv[1]+f'/hang-{n}.jpg'),(600*i,0))
c.resize((1500,600)).save(sys.argv[2])" $dir/hangtmp $1
