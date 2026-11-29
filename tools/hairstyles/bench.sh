#!/bin/bash
# The 200-man battle timed on two trees in turn (not part of the game): tools/hairstyles/bench.sh OUT.txt ROUNDS NAME=URL [NAME=URL...]
here=$(dirname "$0"); out=$1; rounds=$2; shift 2
expr="const SHOOT = false;
$(cat $here/bench.js)"
: > $out
for round in $(seq 1 $rounds); do
  for pair in "$@"; do
    name=${pair%%=*}; url=${pair#*=}
    node $here/cdp.mjs ${PORT:-9357} /tmp/hairbench "$expr" "$url" 2>/dev/null | python3 -c "
import sys,json
t=sys.stdin.read(); d=json.loads(t[t.index('{'):]); print(sys.argv[1], d.get('median'), 'men', d.get('fighters'), 'hair swinging', d.get('fullHair'))" $name | tee -a $out
  done
done
