"""Write src/facecatalog.js, the game's catalogue of the face sets, from ft_sources.py (SETS, GROUPS, picks.txt).

Usage: python3 -I ft_catalog.py <reference-images dir> <repo dir>
"""
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ft_sources import GROUPS, SETS, picks  # noqa: E402

HEADER = '''// The face sets: the reference portraits the photo faces are made from (tools/photofaces/README.md), as plain data (no
// three.js: it runs in Node and in the customiser's picker). Written by tools/photofaces/ft_catalog.py from the sources'
// list: edit that and run it again, not this file.
//
// A set is a people (a nationality of today, or one of three historical peoples): four men and four women, numbered left to
// right as in the source grid (`<set>-m1` .. `-m4`, `<set>-w1` .. `-w4`), each laid on the head atlas as its own albedo and
// normal map (assets/faces/<faceId>-albedo.jpg, -normal.jpg). `place`: where its people are from [latitude, longitude], for
// the nearest-set fallback (faceregions.js). `picks`: the man and the woman the master sheets drew close up (their maps are
// made from the sharper close-up); casting deals them no more often than the rest.
'''


def main():
    root, repo = sys.argv[1:3]
    chosen = picks(root)
    groups = {gid: {'label': label, 'labelZh': zh} for _key, (gid, label, zh) in GROUPS.items()}
    sets = {}
    for sid, (_name, group, label, zh, place) in SETS.items():
        sets[sid] = {
            'label': label, 'labelZh': zh, 'group': GROUPS[group][0], 'place': place,
            'faces': {'male': [f'{sid}-m{k}' for k in range(1, 5)], 'female': [f'{sid}-w{k}' for k in range(1, 5)]},
            'picks': {sex: f"{sid}-{chosen[sid][sex]}" for sex in ('male', 'female')} if sid in chosen else None,
        }
    body = HEADER + f'''
/** The sets' groups, in the order the pickers show them. */
export const FACE_GROUPS = {json.dumps(groups, ensure_ascii=False, indent=2)};

/** The sets: {{ label, labelZh, group, place: [lat, lon], faces: {{ male: [ids], female: [ids] }}, picks: {{ male, female }} }}. */
export const FACE_SETS = {json.dumps(sets, ensure_ascii=False, indent=2)};

/** Every face's id, set by set, men then women. */
export const FACE_IDS = Object.values(FACE_SETS).flatMap((set) => [...set.faces.male, ...set.faces.female]);

/** The set a face id is of (null for an id that is not a face's). */
export function faceSetOf(faceId) {{
  const match = /^(\\w+)-[mw][1-4]$/.exec(String(faceId ?? ''));
  return match && FACE_SETS[match[1]] ? match[1] : null;
}}

/** The sex of a face id's face. */
export const faceIdSex = (faceId) => (/-w[1-4]$/.test(String(faceId ?? '')) ? 'female' : 'male');

/** Great-circle distance between two places ([lat, lon], degrees), in radians. */
export function placeDistance(a, b) {{
  const [lat1, lon1] = a.map((value) => (value * Math.PI) / 180);
  const [lat2, lon2] = b.map((value) => (value * Math.PI) / 180);
  const cosine = Math.sin(lat1) * Math.sin(lat2) + Math.cos(lat1) * Math.cos(lat2) * Math.cos(lon1 - lon2);
  return Math.acos(Math.min(1, Math.max(-1, cosine)));
}}

/** The set whose place is nearest `place` ([lat, lon]), among `among` (set ids; all of them by default). */
export function nearestFaceSet(place, among = Object.keys(FACE_SETS)) {{
  let best = null;
  for (const id of among) if (best === null || placeDistance(place, FACE_SETS[id].place) < placeDistance(place, FACE_SETS[best].place)) best = id;
  return best;
}}
'''
    body = body.replace('"', "'")
    open(os.path.join(repo, 'src', 'facecatalog.js'), 'w').write(body)
    print(len(sets), 'sets')


main()
