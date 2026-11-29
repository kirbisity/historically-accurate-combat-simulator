#!/bin/bash
# Every style shot and sheeted (not part of the game): tools/hairstyles/all.sh DIR PREFIX  -> PREFIX-a..f.jpg, PREFIX-all.jpg
here=$(dirname "$0")
$here/shoot.sh $1 2>&1 | grep -E '"shots"|"errors"|FAILED|exception'
$here/sheets.sh $1 $2 > /dev/null
python3 $here/overview.py $2 $2-all.jpg 1300
