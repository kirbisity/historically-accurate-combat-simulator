# The hair-in-body tables (not part of the game) from tools/clipcheck/hairrun.mjs results:
# python3 tools/hairstyles/cliptable.py BEFORE.jsonl AFTER.jsonl
import json, sys
def load(p):
    out = {}
    for l in open(p):
        r = json.loads(l)
        if 'poses' not in r: continue
        body, style = r['key'].split('/')
        still = max(v['visible'] for v in r['poses'].values())
        deep = max([v['deepest'] for v in r['poses'].values()] + [r['duel']['deepest']])
        eyes = max([v['overEyes'] for v in r['poses'].values()] + [r['duel']['overEyes']])
        glove = sum(n for k, n in r['worst']['regions'].items() if 'Lambert' in k)
        out[(body, style)] = (still, r['duel']['worstVisible'], round(r['duel']['meanVisible'], 1), deep, eyes, glove)
    return out
before, after = load(sys.argv[1]), load(sys.argv[2])
alias = {'midLong': 'pageboy', 'ringletUpdo': 'victorianUpdo'}
bodies = ['man', 'woman', 'heavy', 'line', 'samuraiF', 'knightHelm']
f = lambda v: f'{v[0]}/{v[1]}/{v[2]}' if v else '-'
print('Old styles, main -> branch. Cell: worst still pose / duel worst frame / duel mean (hair vertices more than 4 mm inside the body or what is worn)')
print('| style | ' + ' | '.join(bodies) + ' |\n|---|' + '---|' * len(bodies))
for s in sorted({k[1] for k in before}):
    print(f'| {s} | ' + ' | '.join(f'{f(before.get((b, s)))} -> {f(after.get((b, alias.get(s, s))))}' for b in bodies) + ' |')
print('\nAll styles on the branch. Cell: still / duel worst / duel mean; deepest mm; vertices over the eyes')
print('| style | ' + ' | '.join(bodies) + ' |\n|---|' + '---|' * len(bodies))
for s in sorted({k[1] for k in after}):
    print(f'| {s} | ' + ' | '.join((f'{f(after[(b, s)])}; {after[(b, s)][3]}mm; eyes {after[(b, s)][4]}' if (b, s) in after else '-') for b in bodies) + ' |')
same = [(k, (k[0], alias.get(k[1], k[1]))) for k in before if (k[0], alias.get(k[1], k[1])) in after]
print()
for i, name in [(0, 'still poses (worst of rest, head turned and tilted)'), (1, 'duel worst frame'), (2, 'duel mean')]:
    print(f'{name}: {round(sum(before[a][i] for a, b in same), 1)} -> {round(sum(after[b][i] for a, b in same), 1)} over {len(same)} cases')
print('worst duel frames, branch: into gloves', sum(v[5] for v in after.values()), 'of', sum(v[1] for v in after.values()))
