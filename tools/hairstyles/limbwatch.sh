#!/bin/bash
# tools/hairstyles/limbwatch.js for one case (not part of the game): tools/hairstyles/limbwatch.sh STYLE f|m [FRAMES] [PRESET]
here=$(dirname "$0")
female=$([ "$2" = f ] && echo true || echo false)
preset=$([ -n "$4" ] && echo "'$4'" || echo undefined)
node $here/cdp.mjs ${PORT:-9357} ${TMPDIR:-/tmp}/hairlimb "const CASE = { style: '$1', female: $female, preset: $preset, colour: '#8a6a3a' }; const FRAMES = ${3:-480};
$(cat $here/limbwatch.js)" ${URL:-http://127.0.0.1:8987/index.html?shoot\&look=probe-lite} 2>&1 | grep -v UNDICI | grep -v trace-warnings
