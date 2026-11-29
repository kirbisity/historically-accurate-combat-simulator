#!/bin/sh
# Close crops for looking at tools/headbench/expr.js's faces hard: FACES (comma list) at 480 px a tile, the sheet cut into
# three pictures of two states each (calm fury | fear shout | pain blink) beside OUT's name.  exprzoom.sh OUT.jpg face,face
OUT="$1"; FACES=$(echo "${2:-british-m2,thai-w1}" | sed 's/,/","/g'); N=$(echo "${2:-british-m2,thai-w1}" | tr ',' '\n' | wc -l | tr -d ' ')
EXPR="{\"EXPR_FACES\":[\"$FACES\"],\"EXPR_SIZE\":480,\"EXPR_FOV\":8${EXPR_MORE:+,$EXPR_MORE}}" node "$(dirname "$0")/run.mjs" "$(dirname "$0")/expr.js" "$OUT" 2>/dev/null | tail -1
for k in 0 1 2; do /opt/homebrew/bin/ffmpeg -loglevel error -y -i "$OUT" -vf "crop=1920:$((480 * N)):$((1920 * k)):0" -q:v 4 "${OUT%.jpg}-$k.jpg"; done
