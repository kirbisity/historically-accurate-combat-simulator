# Where the hair is in the body (not part of the game), from tools/clipcheck/hairrun.mjs results: for each case its still
# poses' hair vertices more than 4 mm inside, by the part of the body they are in (the skeleton's segment nearest):
# shoulders and upper back (the shoulder line, the neck to each shoulder, the trunk), the neck, the arms.
# python3 tools/hairstyles/clipparts.py RESULTS.jsonl
import json, sys
groups = {'shoulders/back': ('lShoulder-rShoulder', 'neck-lShoulder', 'neck-rShoulder', 'pelvis-neck'), 'neck': ('neck-head',), 'arms': ('lShoulder-lElbow', 'rShoulder-rElbow')}
print('| case | pose: shoulders+back / neck / arms (vertices over 4 mm inside), each still pose | worst pose total |\n|---|---|---|')
worst_all = 0
for line in open(sys.argv[1]):
    r = json.loads(line)
    if 'poses' not in r: continue
    cells = []
    worst = 0
    for pose, v in r['poses'].items():
        by = {g: 0 for g in groups}
        for where, n in v['regions'].items():
            seg = where.split(':')[0]
            for g, segs in groups.items():
                if seg in segs: by[g] += n
        cells.append(f"{pose} {by['shoulders/back']}/{by['neck']}/{by['arms']}")
        worst = max(worst, by['shoulders/back'])
    worst_all = max(worst_all, worst)
    print(f"| {r['key']} | {'; '.join(cells)} | {max(v['visible'] for v in r['poses'].values())} |")
print('\nworst shoulders+back count in any still pose of any case:', worst_all)
