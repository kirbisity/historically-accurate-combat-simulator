#!/usr/bin/env python3
"""The factions' emblems (the user's sheet, 2026-11-30: reference-images/factions/) packed for small display.

  python3 tools/emblems.py [--import <sheet folder>]

--import copies the sheet's PNGs into assets/factions/png/, named by the game's keys (a region's 'region-<key>'). Then
every PNG there is packed into one WebP sheet, assets/factions/emblems.webp (CELL px squares, the emblem fitted inside
with its aspect kept), and its layout written to src/emblems-data.js for src/emblems.js.
"""
import json
import os
import shutil
import sys

from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PNG = os.path.join(ROOT, 'assets', 'factions', 'png')
SHEET = os.path.join(ROOT, 'assets', 'factions', 'emblems.webp')
DATA = os.path.join(ROOT, 'src', 'emblems-data.js')
CELL = 96
COLUMNS = 8

# The sheet's icon (its path under icons/) for each game key. South Asia and the East India Company are kept though no
# region or faction shows them (the sepoy is Britain's); the wokou are a period of Japan.
IMPORT = {
    'region-europe': '1-europe/0-europe.png', 'england': '1-europe/01-england.png', 'france': '1-europe/02-france.png',
    'empire': '1-europe/03-hre.png', 'swiss': '1-europe/04-swiss.png', 'genoa': '1-europe/05-genoa.png',
    'spain': '1-europe/06-spain.png', 'orders': '1-europe/07-crusader.png', 'dutch': '1-europe/08-dutch.png',
    'romans': '1-europe/09-rome.png', 'gladiators': '1-europe/10-gladiators.png', 'goths': '1-europe/11-goths.png',
    'britain': '1-europe/12-britain.png', 'frenchEmpire': '1-europe/13-napoleonic.png',
    'region-eastAsia': '2-east-asia/0-east-asia.png', 'japanese': '2-east-asia/01-japan.png', 'ming': '2-east-asia/02-ming.png',
    'han': '2-east-asia/03-han.png', 'jurchen': '2-east-asia/04-jurchen.png', 'wokou': '2-east-asia/05-wokou.png',
    'region-steppe': '3-central-asia/0-central-asia.png', 'xiongnu': '3-central-asia/01-xiongnu.png',
    'huns': '3-central-asia/02-huns.png', 'mongols': '3-central-asia/03-mongols.png', 'cumans': '3-central-asia/04-cumans.png',
    'region-westAsia': '4-west-asia/0-west-asia.png', 'parthians': '4-west-asia/01-parthia.png',
    'ayyubids': '4-west-asia/02-ayyubids.png', 'ottomans': '4-west-asia/03-ottomans.png',
    'region-southAsia': '5-south-asia/0-south-asia.png', 'eic': '5-south-asia/01-eic.png',
    'region-americas': '6-americas/0-americas.png', 'mexica': '6-americas/01-mexica.png', 'inca': '6-americas/02-inca.png',
    'region-nonHistorical': '7-non-historical/0-non-historical.png', 'street': '7-non-historical/01-civilians.png',
    'ring': '7-non-historical/02-ring-sports.png', 'law': '7-non-historical/03-modern.png',
    'machines': '7-non-historical/04-machines.png', 'primates': '7-non-historical/05-primates.png',
}


def import_sheet(folder):
    os.makedirs(PNG, exist_ok=True)
    for key, path in IMPORT.items():
        shutil.copyfile(os.path.join(folder, 'icons', path), os.path.join(PNG, f'{key}.png'))


def pack():
    keys = [key for key in IMPORT if os.path.exists(os.path.join(PNG, f'{key}.png'))]
    rows = (len(keys) + COLUMNS - 1) // COLUMNS
    sheet = Image.new('RGBA', (COLUMNS * CELL, rows * CELL), (0, 0, 0, 0))
    for at, key in enumerate(keys):
        icon = Image.open(os.path.join(PNG, f'{key}.png')).convert('RGBA')
        icon = icon.crop(icon.getbbox())
        scale = (CELL - 2) / max(icon.size)
        icon = icon.resize((max(1, round(icon.width * scale)), max(1, round(icon.height * scale))), Image.LANCZOS)
        x = (at % COLUMNS) * CELL + (CELL - icon.width) // 2
        y = (at // COLUMNS) * CELL + (CELL - icon.height) // 2
        sheet.alpha_composite(icon, (x, y))
    sheet.save(SHEET, 'WEBP', quality=70, method=6)
    layout = {'file': 'emblems.webp', 'cell': CELL, 'columns': COLUMNS, 'width': sheet.width, 'height': sheet.height, 'keys': keys}
    with open(DATA, 'w') as out:
        out.write('// Written by tools/emblems.py: where each emblem lies in assets/factions/emblems.webp.\n')
        out.write(f'export const EMBLEM_INDEX = {json.dumps(layout)};\n')
    print(f'{len(keys)} emblems, {os.path.getsize(SHEET)} bytes')


if __name__ == '__main__':
    if '--import' in sys.argv:
        import_sheet(sys.argv[sys.argv.index('--import') + 1])
    pack()
