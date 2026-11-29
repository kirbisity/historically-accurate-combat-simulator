#!/bin/bash
# One style on the man or the woman, arms down, hair settled, close from behind, the side and above, with (DEBUG=1) the
# colliders drawn (not part of the game): tools/hairstyles/manshot.sh OUT.jpg STYLE f|m [PRESET]
here=$(dirname "$0"); dir=$(dirname "$1")
female=$([ "$3" = f ] && echo true || echo false)
preset=$([ -n "$4" ] && echo "'$4'" || echo undefined)
node $here/cdp.mjs ${PORT:-9357} $dir/mantmp "(async()=>{ $(cat $here/colliders.js); const h=window.__hair; const e={style:'$2',female:$female,preset:$preset,colour:'#8a6a3a'}; await h.stage('man-$2', h.scene(e.style,[h.fighter(e)],[h.fighter({...e,name:'other',female:!e.female,preset:undefined,style:'buzz'})])); const v=boxer.state.views[0]; boxer.state.paused=true; h.sinkOthers(0); if (!${GUARD:-0}) h.armsDown(0); h.playHair(150); if (${DEBUG:-0}) window.__hairDebug(v); const s=[]; for (const [t,n,p,d] of [[Math.PI,'a',0.05,0.2],[Math.PI/2,'b',0.05,0.2],[Math.PI*0.8,'c',0.8,0.12],[0.4,'d',0.1,0.15]]) {h.aimAtHead(0,{turn:t,distance:1.1,drop:d,pitch:p}); h.lightHead(); s.push(await h.jpeg('man-'+n,[340,0,600,720]));} return {shots:s}; })()" ${URL:-http://127.0.0.1:8987/index.html?shoot\&look=probe-lite} 2>&1 | grep -c shots > /dev/null
python3 -c "
from PIL import Image
import sys
c=Image.new('RGB',(2400,720))
for i,n in enumerate('abcd'): c.paste(Image.open(sys.argv[1]+f'/man-{n}.jpg'),(600*i,0))
c.resize((1800,540)).save(sys.argv[2])" $dir/mantmp $1
