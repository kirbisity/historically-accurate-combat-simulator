# <python with mediapipe> measure.py <refs folder (refs.py)> <picks.txt> <out measures.json>
# Every reference face measured: a front's face landmarks (MediaPipe Face Mesh: 468 places a face, the same places on every
# face) and how light its eye sockets are (socket_light), a profile's outline (the head cut from its background, its
# front edge row by row). No judgement here: bases.py fits the heads to these.
import sys, os, re, glob, json, numpy as np, cv2, mediapipe as mp

MEASURE = dict(
    detect=0.3,           # the detector's least confidence: every reference face is a face, so low
    # The picks' profiles that came out as another person (reference-images/README.md): not measured.
    drifted=['french-m', 'blackSouthAfrican-w', 'mexican-m'],
    grabcut=4,            # rounds of the outline's refinement on the photograph's own colours
    patch=0.06,           # the patches of skin whose light is read: this share of the distance between the eyes' inner corners
    border=3,             # the picture's outermost columns are never the head (a sheet's frame line)
    neck=31, near=15,     # pixels: 14 mm and 7 mm of a head
    open=9,               # a piece of the cut narrower than this (pixels of a 490-pixel profile: 4 mm) is not the head
)

def socket_light(image, points):
    """How light a front's eye sockets are: the light (linear) of the skin between brow and upper lid over that of the
    cheeks and the forehead. Under the soft light from above that these photographs share, a socket set deep under its
    brow is in shadow (a twentieth of the cheek's light on the deepest-set men) and a flat one is lit (three quarters of
    it): the one thing a front says of how far the brow stands before the eye."""
    p = np.array(points)[:, :2]; reach = MEASURE['patch'] * np.linalg.norm(p[133] - p[362])
    light = (cv2.cvtColor(image, cv2.COLOR_BGR2RGB).astype(float) / 255) ** 2.2 @ [0.2126, 0.7152, 0.0722]
    def patch(at, size):
        x, y, r = int(at[0]), int(at[1]), max(2, int(size))
        return light[max(0, y - r):y + r + 1, max(0, x - r):x + r + 1].mean()
    # (Between each brow's lower edge and the lid's crest under it, three places an eye; the cheeks under the eyes and the forehead's middle.)
    socket = np.mean([patch((p[a] + p[b]) / 2, reach) for a, b in ((55, 157), (65, 158), (52, 159), (285, 384), (295, 385), (282, 386))])
    around = np.mean([patch(p[k], reach * 1.5) for k in (117, 118, 50, 346, 347, 280, 151, 9)])
    return round(float(socket / max(around, 1e-6)), 4)

def front(mesh, path):
    """A front's landmarks, pixels [468, 3] (across, down, and the detector's depth towards the camera's far side in the
    same pixels: its guess, good for telling which way the head is turned, not for a nose's height), and the picture's size;
    None for no face."""
    image = cv2.imread(path); found = mesh.process(cv2.cvtColor(image, cv2.COLOR_BGR2RGB))
    if not found.multi_face_landmarks: return None
    height, width = image.shape[:2]
    points = [[round(p.x * width, 2), round(p.y * height, 2), round(p.z * width, 2)] for p in found.multi_face_landmarks[0].landmark[:468]]
    return dict(size=[width, height], points=points, socket=socket_light(image, points))

def profile(segmenter, path):
    """A left profile's front edge: for each row of the picture the first column of the head (-1 for none), and the size.
    The person is cut out by MediaPipe's segmenter, the cut then settled on the photograph's own colours (GrabCut): the
    segmenter's mask is a quarter of the picture's fineness. A row's edge is the start of its longest run of the cut, the
    cut first opened by `open` pixels: a wisp of background that the cut took with the head (a blurred shape before the
    nose, the picture's own border) is narrower than the head and is passed over."""
    image = cv2.imread(path); height, width = image.shape[:2]
    soft = segmenter.process(cv2.cvtColor(image, cv2.COLOR_BGR2RGB)).segmentation_mask
    cut = np.where(soft > 0.9, cv2.GC_FGD, np.where(soft > 0.5, cv2.GC_PR_FGD, np.where(soft > 0.1, cv2.GC_PR_BGD, cv2.GC_BGD))).astype(np.uint8)
    cv2.grabCut(image, cut, None, np.zeros((1, 65)), np.zeros((1, 65)), MEASURE['grabcut'], cv2.GC_INIT_WITH_MASK)
    mask = ((cut == cv2.GC_FGD) | (cut == cv2.GC_PR_FGD)).astype(np.uint8)
    mask[:, :MEASURE['border']] = 0; mask[:, -MEASURE['border']:] = 0
    mask = cv2.morphologyEx(mask, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (MEASURE['open'], MEASURE['open'])))
    count, labels, stats, _ = cv2.connectedComponentsWithStats(mask)
    mask = (labels == 1 + np.argmax(stats[1:, cv2.CC_STAT_AREA])).astype(np.uint8)
    # A blurred shape of the background that hangs on the head by a neck narrower than `neck` is not the head: what is
    # left of the cut when it is opened that wide, and the cut's own within `near` of that (a nose's tip and the lips,
    # which so wide an opening rounds off, are that near what is left).
    core = cv2.morphologyEx(mask, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (MEASURE['neck'], MEASURE['neck'])))
    mask = (mask & cv2.dilate(core, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * MEASURE['near'] + 1, 2 * MEASURE['near'] + 1)))).astype(bool)
    edge = []
    for row in mask:
        steps = np.diff(np.concatenate([[0], row.astype(np.int8), [0]])); starts = np.where(steps == 1)[0]; ends = np.where(steps == -1)[0]
        edge.append(int(starts[np.argmax(ends - starts)]) if len(starts) else -1)
    return dict(size=[width, height], edge=edge)

def main(refs, picks, out):
    mesh = mp.solutions.face_mesh.FaceMesh(static_image_mode=True, max_num_faces=1, refine_landmarks=True, min_detection_confidence=MEASURE['detect'])
    segmenter = mp.solutions.selfie_segmentation.SelfieSegmentation(model_selection=0)
    camel = lambda name: re.sub(r'-(\w)', lambda m: m.group(1).upper(), name)
    picked = {}
    for line in open(picks).read().splitlines()[1:]:
        place, pair = line.split(': '); picked[camel(place.split('/')[1])] = dict(group=camel(place.split('/')[0]), m=pair.split()[0], w=pair.split()[1])
    faces = {}; profiles = {}; fronts = {}
    for path in sorted(glob.glob(f'{refs}/comp/*.jpg')):
        name = os.path.basename(path)[:-4]; found = front(mesh, path)
        if found: faces[name] = found
        else: print('no face', name)
    for path in sorted(glob.glob(f'{refs}/master/*-front.jpg')):
        name = os.path.basename(path)[:-10]; found = front(mesh, path)
        if found: fronts[name] = found
        else: print('no face', name)
    for path in sorted(glob.glob(f'{refs}/master/*-profile.jpg')):
        name = os.path.basename(path)[:-12]
        if name not in MEASURE['drifted']: profiles[name] = profile(segmenter, path)
    json.dump(dict(picks=picked, faces=faces, fronts=fronts, profiles=profiles), open(out, 'w'))
    print(len(faces), 'faces,', len(fronts), 'close-ups,', len(profiles), 'profiles')

if __name__ == '__main__': main(*sys.argv[1:4])
