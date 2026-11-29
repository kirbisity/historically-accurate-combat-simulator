#!/bin/bash
# tools/hairstyles/restwatch.js for one case (not part of the game): tools/hairstyles/rest.sh STYLE f|m [RUNS as JSON] [FRAMES]
# (SET='{"carry":0}': HAIR_SWING values for the run)
here=$(dirname "$0")
set=${SET:-'{}'}
female=$([ "$2" = f ] && echo true || echo false)
region=$([ "$2" = f ] && echo japan || echo sweden)
node $here/cdp.mjs ${PORT:-9357} /tmp/hairwatch "const CASE = { style: '$1', female: $female, region: '$region', colour: '#241a14' }; const RUNS = ${3:-[0,1,2,3,4]}; const FRAMES = ${4:-480}; const SET = $set;
$(cat $here/restwatch.js)" ${URL:-http://127.0.0.1:8987/index.html?shoot\&look=probe-lite} 2>&1 | grep -v UNDICI | grep -v trace-warnings
