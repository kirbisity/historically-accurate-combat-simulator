# <python with mediapipe> sculpts.py <work folder> <repo> : the two sculpted heads as "photographs", so that FaceBuilder can
# be run on them as on the reference people (facebuilder.py ... picks, on <work>/sculpts) and bases.py knows which of
# FaceBuilder's heads each sculpt is. Writes <work>/sculpts/master/sculpt-<m|w>-front.jpg and -profile.jpg (each sculpt
# drawn with the average face's colours, 95 mm, from the front and in left profile as the reference sheets show their
# people) and <work>/sculpts.json (the face detector's landmarks on each sculpt drawn bare from the front, and each profile's outline: for each row
# the first column the head covers, read off the drawing itself).
import sys, os, json, numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from headview import draw, normals_of, atlas_colours

SCULPTS = dict(size=1024, rows=0.9, skin=(0.80, 0.62, 0.52))    # the drawings' size; a head drawn down to this row (the jaw line)

def main(work, repo):
    import mediapipe as mp
    mesh = mp.solutions.face_mesh.FaceMesh(static_image_mode=True, max_num_faces=1, refine_landmarks=True, min_detection_confidence=0.2)
    os.makedirs(f'{work}/sculpts/master', exist_ok=True); out = dict(fronts={}, profiles={})
    albedos = sorted(p for p in os.listdir(f'{repo}/assets/faces') if p.endswith('-albedo.jpg'))
    for sex, code in (('male', 'm'), ('female', 'w')):
        grid = np.load(f'{work}/grid-{sex}.npz'); fine = grid['fine'].astype(float); ground = grid['ground'].astype(float); H, W = fine.shape[:2]
        albedo = np.mean([atlas_colours(f'{repo}/assets/faces/{p}', fine.shape) for p in albedos], 0) / json.load(open(f'{repo}/assets/faces/manifest.json'))['neutral']
        rows = (np.arange(H) + 0.5) / H; keep = (rows < SCULPTS['rows'])[:, None] & ~((grid['plain'] > 0.5) & (rows > 0.8)[:, None])
        name = f'sculpt-{code}'
        front, _, _ = draw(fine, normals_of(ground), albedo, skin=SCULPTS['skin'], size=SCULPTS['size'], keep=keep)
        Image.fromarray(front).save(f'{work}/sculpts/master/{name}-front.jpg', quality=95)
        # (The landmarks are read off the bare sculpt, not off this painted drawing, which is FaceBuilder's to find a face in:
        # painted, the detector reads the paint's mouth and eyes, laid level and open on a sculpt whose mouth turns down and
        # whose eyes are shut, and every head kept the sculpt's mouth and lids.)
        bare, _, _ = draw(fine, normals_of(ground), None, skin=SCULPTS['skin'], size=SCULPTS['size'], keep=keep)
        found = mesh.process(bare)
        if not found.multi_face_landmarks: raise RuntimeError(f'no face found on the {sex} sculpt')
        out['fronts'][name] = dict(size=[SCULPTS['size']] * 2, points=[[round(p.x * SCULPTS['size'], 2), round(p.y * SCULPTS['size'], 2), round(p.z * SCULPTS['size'], 2)] for p in found.multi_face_landmarks[0].landmark[:468]])
        side, index, _ = draw(fine, normals_of(ground), albedo, skin=SCULPTS['skin'], view='side', size=SCULPTS['size'], keep=keep)
        side, covered = side[:, ::-1], (index >= 0)[:, ::-1]        # (the face looking left, as the reference profiles)
        Image.fromarray(side).save(f'{work}/sculpts/master/{name}-profile.jpg', quality=95)
        out['profiles'][name] = dict(size=[SCULPTS['size']] * 2, edge=[int(np.argmax(row)) if row.any() else -1 for row in covered])
    json.dump(out, open(f'{work}/sculpts.json', 'w')); print('sculpts drawn and measured:', list(out['fronts']))

if __name__ == '__main__': main(sys.argv[1], sys.argv[2])
