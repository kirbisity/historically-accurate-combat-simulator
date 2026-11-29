#!/bin/bash
# Stage one style and evaluate BODY (a function body given h = window.__hair, v = the fighter's view) (not part of the game):
# tools/hairstyles/probe.sh STYLE 'return ...'
here=$(dirname "$0")
entry=$(python3 -c "
import json,sys
print(json.dumps([e for e in json.load(open(sys.argv[1])) if e['style']==sys.argv[2]][0]))" $here/styles.json $1)
node $here/cdp.mjs ${PORT:-9357} ${OUT:-/tmp/hairprobe} "(async()=>{const h=window.__hair; const e=$entry; await h.stage('probe-'+e.style, h.scene(e.style,[h.fighter(e)],[h.fighter({...e,name:'other',female:!e.female,preset:undefined})])); const v=boxer.state.views[0]; $2 })()" ${URL:-http://127.0.0.1:8997/index.html?shoot\&look=probe-lite} 2>&1 | grep -v UNDICI | grep -v trace-warnings
