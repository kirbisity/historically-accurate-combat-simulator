#!/bin/bash
# Four views of each named style (all when none named) into OUT (not part of the game):
# tools/hairstyles/shoot.sh OUT [style...]   (PORT, URL from the environment; defaults 9357 and this round's server)
here=$(dirname "$0"); out=$1; shift
list=$(python3 -c "
import json,sys
want=sys.argv[2:]
print(json.dumps([e for e in json.load(open(sys.argv[1])) if not want or e['style'] in want]))" $here/styles.json "$@")
node $here/cdp.mjs ${PORT:-9357} $out "window.__hair.views($list)" ${URL:-http://127.0.0.1:8997/index.html?shoot\&look=probe-lite}
