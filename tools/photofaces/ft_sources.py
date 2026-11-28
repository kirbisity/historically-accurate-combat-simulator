"""The reference sheets the face textures are made from: which sets there are, where each set's people are from, which
faces the master sheets picked, and where each face sits on its sheet. Plain data for the other ft_ scripts.

The sources (all AI-generated, none a real person) are in ~/Documents/unix_workspace/reference-images/portraits/
(its README): ai-nationality-composites/<group>/<set>.jpg, a grid of 4 men over 4 women; master-sheets/, a front close-up
and a left profile of one man and one woman a set (picks.txt).
To add a set: put its grid under its group, add a line to SETS (and to picks.txt and the master sheets if it has close-ups).
"""
import os
import re

# setId: (file name, group, label, Chinese label, [latitude, longitude]: where its people are from, for the nearest-set
# fallback in src/facecatalog.js). The historical sets at their peoples' heartlands: the Graeco-Roman between Rome and
# Greece (the Ionian Sea), the Jurchen in Manchuria (the upper Songhua), the pre-colonial Andean at Cusco.
SETS = {
    'british': ('british', 'europe', 'British', '英国人', [52, -1]),
    'dutch': ('dutch', 'europe', 'Dutch', '荷兰人', [52, 5]),
    'finnish': ('finnish', 'europe', 'Finnish', '芬兰人', [62, 26]),
    'french': ('french', 'europe', 'French', '法国人', [47, 2]),
    'german': ('german', 'europe', 'German', '德国人', [51, 10]),
    'irish': ('irish', 'europe', 'Irish', '爱尔兰人', [53, -8]),
    'russian': ('russian', 'europe', 'Russian', '俄罗斯人', [56, 38]),
    'spanish': ('spanish', 'europe', 'Spanish', '西班牙人', [40, -4]),
    'swedish': ('swedish', 'europe', 'Swedish', '瑞典人', [60, 15]),
    'swiss': ('swiss', 'europe', 'Swiss', '瑞士人', [47, 8]),
    'afghan': ('afghan', 'middle-east-central-asia', 'Afghan', '阿富汗人', [34, 66]),
    'iranian': ('iranian', 'middle-east-central-asia', 'Iranian', '伊朗人', [32, 53]),
    'uzbek': ('uzbek', 'middle-east-central-asia', 'Uzbek', '乌兹别克人', [41, 64]),
    'chinese': ('chinese', 'east-asia', 'Chinese', '中国人', [35, 110]),
    'japanese': ('japanese', 'east-asia', 'Japanese', '日本人', [36, 138]),
    'korean': ('korean', 'east-asia', 'Korean', '韩国人', [37, 127]),
    'mongolian': ('mongolian', 'east-asia', 'Mongolian', '蒙古人', [47, 105]),
    'filipino': ('filipino', 'southeast-asia', 'Filipino', '菲律宾人', [13, 122]),
    'thai': ('thai', 'southeast-asia', 'Thai', '泰国人', [15, 101]),
    'blackSouthAfrican': ('black-south-african', 'africa', 'Black South African', '南非黑人', [-29, 25]),
    'ethiopian': ('ethiopian', 'africa', 'Ethiopian', '埃塞俄比亚人', [9, 39]),
    'westAfrican': ('west-african', 'africa', 'West African', '西非人', [8, -2]),
    'africanAmerican': ('african-american', 'americas', 'African American', '非裔美国人', [33, -84]),
    'mexican': ('mexican', 'americas', 'Mexican', '墨西哥人', [23, -102]),
    'puertoRican': ('puerto-rican', 'americas', 'Puerto Rican', '波多黎各人', [18, -66]),
    'whiteAmerican': ('white-american', 'americas', 'White American', '美国白人', [39, -95]),
    'graecoRoman': ('graeco-roman', 'historical', 'Graeco-Roman', '希腊罗马人', [39, 18]),
    'jurchen': ('jurchen', 'historical', 'Jurchen', '女真人', [45, 127]),
    'preColonialAndean': ('pre-colonial-andean', 'historical', 'Pre-Colonial Andean', '前殖民安第斯人', [-13.5, -72]),
}

# The groups' ids in the game (camelCase) and their labels.
GROUPS = {
    'europe': ('europe', 'Europe', '欧洲'),
    'middle-east-central-asia': ('middleEastCentralAsia', 'Middle East & Central Asia', '中东与中亚'),
    'east-asia': ('eastAsia', 'East Asia', '东亚'),
    'southeast-asia': ('southeastAsia', 'Southeast Asia', '东南亚'),
    'africa': ('africa', 'Africa', '非洲'),
    'americas': ('americas', 'The Americas', '美洲'),
    'historical': ('historical', 'Historical', '历史'),
}

# A grid's two rows of faces, as shares of its height (the label bar between, about 0.46 to 0.53 on every sheet).
GRID_ROWS = (('male', 0.0, 0.47), ('female', 0.52, 1.0))

# The master sheets: the cells of a close-up sheet (3192 square) and of a profile sheet (2048 square), measured off sheet 1
# (the background's runs); every sheet of a kind has the same layout. Two sets a row, a man then a woman each.
# A row holding a single pair (the last sheet's last) has it centred: `lone`.
CLOSE_CELLS = {'cols': [(48, 808), (816, 1576), (1616, 2376), (2384, 3144)], 'rows': [(96, 774), (868, 1546), (1640, 2318), (2412, 3090)], 'lone': [(832, 1592), (1600, 2360)]}
PROFILE_CELLS = {'cols': [(31, 519), (523, 1012), (1036, 1525), (1528, 2017)], 'rows': [(61, 498), (556, 993), (1051, 1488), (1547, 1983)], 'lone': [(533, 1021), (1027, 1515)]}
# Profiles generated from the close-ups that drifted to another person (the README): not used.
DRIFTED_PROFILES = {'french-m3', 'blackSouthAfrican-w3', 'mexican-m4'}


def portraits(root):
    return os.path.join(os.path.expanduser(root), 'portraits')


def grid_sets(root):
    """Each set's grid: { set, path }, in SETS' order."""
    return [{'set': sid, 'path': os.path.join(portraits(root), 'ai-nationality-composites', group, f'{name}.jpg')} for sid, (name, group, *_rest) in SETS.items()]


def picks(root):
    """picks.txt as { setId: { male: 'm2', female: 'w3' } }, in the sheets' order."""
    by_name = {name: sid for sid, (name, *_rest) in SETS.items()}
    out = {}
    for line in open(os.path.join(portraits(root), 'master-sheets', 'picks.txt')):
        match = re.match(r'\s*[\w-]+/([\w-]+):\s*(m\d)\s+(w\d)', line)
        if match:
            out[by_name[match.group(1)]] = {'male': match.group(2), 'female': match.group(3)}
    return out


def master_cells(root):
    """The master sheets' cells: { face, set, sex, kind: close | profile, path, box }, eight sets a sheet."""
    cells = []
    chosen_sets = list(picks(root).items())
    for index, (sid, chosen) in enumerate(chosen_sets):
        sheet, place = divmod(index, 8)
        row, pair = divmod(place, 2)
        for kind, layout, name in (('close', CLOSE_CELLS, 'face-closeup-sheet'), ('profile', PROFILE_CELLS, 'face-profile-sheet')):
            for k, sex in enumerate(('male', 'female')):
                face = f"{sid}-{chosen[sex]}"
                if kind == 'profile' and face in DRIFTED_PROFILES:
                    continue
                lone = pair == 0 and (index + 1 == len(chosen_sets) or (index + 1) // 8 != sheet)
                (x0, x1), (y0, y1) = layout['lone'][k] if lone else layout['cols'][pair * 2 + k], layout['rows'][row]
                cells.append({'face': face, 'set': sid, 'sex': sex, 'kind': kind, 'path': os.path.join(portraits(root), 'master-sheets', f'{name}-{sheet + 1}.jpg'), 'box': (x0, y0, x1, y1)})
    return cells
