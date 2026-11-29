#!/bin/bash
# tools/hairstyles/resttime.js for one case (not part of the game): tools/hairstyles/resttime.sh STYLE f|m [RUNS as JSON] [SECONDS] [FRAMES]
# (SET='{"carry":0}': HAIR_SWING values for the run)
here=$(dirname "$0")
set=${SET:-'{}'}
female=$([ "$2" = f ] && echo true || echo false)
case "$1-$2" in long-f|hime-f) region=japan;; ringlets-f) region=england;; dreads-f) region=westAfrica;; *) region=sweden;; esac
node $here/cdp.mjs ${PORT:-9357} /tmp/hairwatch "const CASE = { style: '$1', female: $female, region: '$region', colour: '#241a14' }; const RUNS = ${3:-[0,1,2,3,4]}; const SECONDS = ${4:-6}; const FRAMES = ${5:-480}; const SET = $set;
$(cat $here/resttime.js)" ${URL:-http://127.0.0.1:8987/index.html?shoot\&look=probe-lite} 2>&1 | grep -v UNDICI | grep -v trace-warnings | python3 -c "
import sys, json
t = sys.stdin.read()
try:
    d = json.loads(t[t.index('{'):])
    for o in d['out']: print('run', o['run'], 'last over 5 cm/s at', o['last'], 's;', 'released: ' + '; '.join(o['released']) if o['released'] else 'no release', '\n   ', o['line'])
except Exception: print(t[:1500])"
