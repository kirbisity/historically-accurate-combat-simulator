#!/bin/sh
# The whole chain after a change to the head tools, unattended: fields and bases, the packed data, each face's own head,
# the faces' sides and front views, the faces' maps, the bundle. From the repository:
#   sh tools/blender/head/rebuild.sh <work folder> <python with mediapipe> <reference-images folder> <landmarks.json> <log>
# (README.md has what each step is. The people's sheets and the inspection blends are not made here: bases.py with the
# people's names, and blend.py.) bases.py is run from a copy, so the script may be edited while it runs.
set -e
WORK=$1; PY=$2; REFS=$3; MARKS=$4; LOG=$5; H=tools/blender/head
mkdir -p $WORK/run; cp $H/bases.py $H/headview.py $H/grid.py tools/photofaces/ft_wings.py $WORK/run/
quiet='^W0|^I0|INFO|Warn|warn|WARN|relief lean'
{
  $PY $H/sculpts.py $WORK $PWD 2>&1 | tail -1
  $PY $WORK/run/bases.py $WORK $PWD bases 2>&1 | grep -Ev "$quiet" || true
  node tools/headbases.mjs $WORK/bases.json
  node tools/headrings.mjs > $WORK/run/headrings-data.js && test -s $WORK/run/headrings-data.js && mv $WORK/run/headrings-data.js src/headrings-data.js
  node tools/facefits.mjs $WORK/fits.json
  $PY $H/residuals.py $WORK $PWD 2>&1 | grep -E 'components|kept|bytes|mix alone' || true
  rm -rf $WORK/sides $WORK/fronts $WORK/faces $WORK/shade.npy
  $PY $H/unwrap.py $WORK $WORK/sides 2>&1 | tail -1
  $PY $H/fronts.py $WORK $WORK/fronts 2>&1 | grep 'faces;'
  python3 -I tools/photofaces/ft_build.py $REFS $MARKS $WORK/faces --fronts=$WORK/fronts --sides=$WORK/sides --shade=$WORK/shade.npy 2>&1 | grep -E 'shared light|faces$|Error|Traceback' || true
  cp $WORK/faces/*-albedo.jpg $WORK/faces/*-normal.jpg $WORK/faces/rough.png $WORK/faces/manifest.json assets/faces/
  npm run -s bundle 2>&1 | tail -1
  echo DONE
} > $LOG 2>&1
