#!/bin/bash
# tools/hairstyles/crownwatch.js for one case (not part of the game): tools/hairstyles/watch.sh STYLE f|m [FRAMES] [over|speed] [EVERY]   (SET='{"carry":0}': HAIR_SWING values for the run)
here=$(dirname "$0")
set=${SET:-'{}'}
female=$([ "$2" = f ] && echo true || echo false)
node $here/cdp.mjs ${PORT:-9357} /tmp/hairwatch "const CASE = { style: '$1', female: $female, region: 'japan', colour: '#241a14' }; const FRAMES = ${3:-480}; const WATCH = '${4:-over}'; const EVERY = ${5:-1}; const SET = $set;
$(cat $here/crownwatch.js)" ${URL:-http://127.0.0.1:8987/index.html?shoot\&look=probe-lite} 2>&1 | grep -v UNDICI | grep -v trace-warnings
