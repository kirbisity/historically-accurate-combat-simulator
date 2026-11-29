#!/bin/bash
# Six contact sheets of all 42 styles (not part of the game): tools/hairstyles/sheets.sh SHOTS PREFIX
here=$(dirname "$0"); d=$1; p=$2
python3 $here/sheet.py $d $p-a.jpg "" caesar matronUpdo vikingUndercut shieldmaiden sakayaki mongolBraid queue
python3 $here/sheet.py $d $p-b.jpg "" topknot edoPinned hime long renaissanceCurls pageboy longWaves
python3 $here/sheet.py $d $p-c.jpg "" braidedUpdo powderedWig sidePart ringlets victorianUpdo gibson fingerWave
python3 $here/sheet.py $d $p-d.jpg "" afro mullet mopTop modBob buzz topKnotFade sweptBack
python3 $here/sheet.py $d $p-e.jpg "" cleanShort twoBlock bun precisionBob dreads cornrows maasaiBraids
python3 $here/sheet.py $d $p-f.jpg "" nativeBraids kegul spiky fade ponytail ringletPigtails bald
