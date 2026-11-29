#!/bin/bash
# tools/hairstyles/fieldfit.js for one body (not part of the game): tools/hairstyles/fieldfit.sh STYLE f|m [PRESET] [guard]   (FIT='{"proud":0}': HAIR_FIT values for the run)
here=$(dirname "$0")
female=$([ "$2" = f ] && echo true || echo false)
preset=$([ -n "$3" ] && echo "const PRESET = '$3';" || echo "")
guard=$([ "$4" = guard ] && echo "const GUARD = true;" || echo "")
node $here/cdp.mjs ${PORT:-9357} /tmp/hairfit "(async () => { const STYLE = '$1'; const FEMALE = $female; $preset $guard const FIT = ${FIT:-null};
await (async () => { $(cat $here/../clipcheck/clipdetect.js)
})();
return await $(cat $here/fieldfit.js)
})()" ${URL:-http://127.0.0.1:8987/index.html?shoot\&look=probe-lite} 2>&1 | grep -v UNDICI | grep -v trace-warnings
