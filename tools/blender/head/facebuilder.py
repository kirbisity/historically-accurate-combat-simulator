# Blender -b --python facebuilder.py -- <refs folder (refs.py)> <out folder> <which> [<name> ...]
# <which>: `picks` (the master sheets' people, each from the close-up front and the profile), `fronts` (the same people from
# the close-up alone: what the profile adds is the difference) or `faces` (every one of the composites' 232 faces, from
# its front). A head fitted to each by KeenTools FaceBuilder (the add-on must be installed and licensed:
# a paid add-on with a 15-day trial; its core is closed, its Blender side is GPL and this drives the same calls its Auto
# Align button makes). For each person the close-up front and the profile are two views of one head: the face is found in
# each (detect_faces), the head posed to it (detect_face_pose), FaceBuilder's own preset pins put on it and the head's
# shape solved for them (add_preset_pins_and_solve). Writes <out>/fb-<name>.npz: the neutral head (points, faces,
# FaceBuilder's own space, the same points in the same order for everyone), and for each view that aligned its camera (model and projection matrices, picture size), its
# pins and how far each pin's place on the head falls from where it was put on the picture (the residuals: pixels).
# Nothing here goes through the viewport, so it runs without a window. All people if none are named. A person named
# `texture:<person>` also gets FaceBuilder's own texture from the two views (<out>/fb-<person>-texture.png, unwrapped on
# its own UV set): a sample, for whoever makes the faces' textures.
import sys, os, glob, importlib
import bpy, numpy as np, addon_utils

FB = dict(
    focal=95.0, sensor=36.0,      # the lens the fit starts from (mm on a 36 mm frame); FaceBuilder then estimates each view's own
    near=0.1, far=1000.0,
    emotions=False,               # the reference faces are at rest: the head is fitted as a neutral face
    # The picks' profiles that came out as another person (reference-images/README.md): those heads are fitted from the front alone.
    drifted=['french-m', 'blackSouthAfrican-w', 'mexican-m'],
    # The sample texture: its size, and the add-on's own defaults for the rest (how much a view's angle to the surface
    # counts, the edges' spread, faces turned from a view left out).
    texture=dict(size=2048, angles=10.0, expand=0.1, cull=True),
)
args = sys.argv[sys.argv.index('--') + 1:]
refs, out, which = args[:3]; textured = [name[8:] for name in args[3:] if name.startswith('texture:')]; wanted = [name.replace('texture:', '') for name in args[3:]]
# The photographs of each view, by what is fitted.
VIEWS = dict(picks=dict(front='master/{}-front.jpg', profile='master/{}-profile.jpg'), fronts=dict(front='master/{}-front.jpg'), faces=dict(front='comp/{}.jpg'))[which]
module = [m.__name__ for m in addon_utils.modules() if 'keentools' in m.__name__][0]
pkt = importlib.import_module(module + '.blender_independent_packages.pykeentools_loader').module()

def projection(width, height):
    """FaceBuilder's projection matrix for a picture (the add-on's utils/coords.py projection_matrix: pixels out)."""
    scale = 1.0 if width >= height else height / width; focal = scale * width * FB['focal'] / FB['sensor']; depth = FB['near'] - FB['far']
    return np.array([[focal, 0, 0, 0], [0, focal, 0, 0], [-0.5 * width, -0.5 * height, (FB['near'] + FB['far']) / depth, -1], [0, 0, 2 * FB['near'] * FB['far'] / depth, 0]]).transpose()

class Views(pkt.FaceBuilderCameraInputI):
    """The views' pictures' sizes, as FaceBuilder asks for them."""
    def __init__(self): super().__init__(); self.sizes = {}
    def projection(self, keyframe): return projection(*self.sizes[keyframe])
    def view(self, keyframe): return np.eye(4)
    def image_size(self, keyframe): return self.sizes[keyframe]

def picture(path):
    """A picture as FaceBuilder takes it: [rows, columns, 4] of 0..1, the bottom row first (Blender's own order)."""
    image = bpy.data.images.load(path); width, height = image.size
    pixels = np.empty(width * height * 4, np.float32); image.pixels.foreach_get(pixels); bpy.data.images.remove(image)
    return pixels.reshape(height, width, 4), (width, height)

def fit(person):
    views = Views(); builder = pkt.FaceBuilder(views)
    builder.set_use_emotions(FB['emotions']); builder.set_varying_focal_length_estimation()
    found = {}
    for keyframe, view in enumerate(VIEWS, 1):
        path = f'{refs}/' + VIEWS[view].format(person)
        if not os.path.exists(path) or (view == 'profile' and person in FB['drifted']): continue
        pixels, size = picture(path); views.sizes[keyframe] = size
        builder.set_centered_geo_keyframe(keyframe)
        faces = builder.detect_faces(pixels, 1.0)
        posed = bool(faces) and builder.detect_face_pose(keyframe, faces[0])
        if posed:
            builder.remove_pins(keyframe); builder.add_preset_pins_and_solve(keyframe)
        else:
            builder.remove_keyframe(keyframe)
        found[view] = dict(faces=len(faces), posed=bool(posed), keyframe=keyframe)
    geo = builder.applied_args_model().mesh(0)
    data = dict(points=np.array([geo.point(i) for i in range(geo.points_count())], np.float32),
                faces=np.array([[geo.face_point(i, j) for j in range(3)] + [geo.face_point(i, geo.face_size(i) - 1)] for i in range(geo.faces_count())], np.int32))
    report = []
    for view, state in found.items():
        if not state['posed']: report.append(f'{view}: {state["faces"]} faces, not posed'); continue
        keyframe = state['keyframe']
        pins = [builder.pin(keyframe, index) for index in range(builder.pins_count(keyframe))]
        put = np.array([pin.img_pos for pin in pins], np.float32)
        projected = np.array([pin.img_pos for pin in builder.projected_pins(keyframe)], np.float32)
        residual = np.linalg.norm(put - projected, axis=1) if len(put) == len(projected) else np.zeros(0)
        data[f'{view}_model'] = np.array(builder.model_mat(keyframe)); data[f'{view}_projection'] = np.array(builder.projection_mat(keyframe))
        data[f'{view}_size'] = np.array(views.sizes[keyframe]); data[f'{view}_pins'] = put; data[f'{view}_residual'] = residual
        report.append(f'{view}: {len(pins)} pins, residual mean {residual.mean() if len(residual) else -1:.4f} most {residual.max() if len(residual) else -1:.4f}')
    np.savez_compressed(f'{out}/fb-{person}.npz', **data)
    if person in textured:
        posed = [(state['keyframe'], view) for view, state in found.items() if state['posed']]
        def frame(index):
            keyframe, view = posed[index]; loaded = pkt.texture_builder.FrameData()
            loaded.geo = builder.applied_args_model_at(keyframe); loaded.image = picture(f'{refs}/' + VIEWS[view].format(person))[0]
            loaded.model = builder.model_mat(keyframe); loaded.view = np.eye(4); loaded.projection = builder.projection_mat(keyframe)
            return loaded
        class Quiet(pkt.ProgressCallback):
            def set_progress_and_check_abort(self, progress): return False
        spec = FB['texture']
        built = pkt.texture_builder.build_texture(len(posed), frame, Quiet(), spec['size'], spec['size'], spec['angles'], spec['expand'], spec['cull'], False, False, False)
        image = bpy.data.images.new(f'fb-{person}', built.shape[1], built.shape[0], alpha=True); image.pixels.foreach_set(np.asarray(built, np.float32).ravel())
        image.filepath_raw = f'{out}/fb-{person}-texture.png'; image.file_format = 'PNG'; image.save()
        print('FB texture', person, built.shape, flush=True)
    print('FB', person, len(data['points']), 'points;', '; '.join(report), flush=True)

os.makedirs(out, exist_ok=True)
people = wanted or sorted(os.path.basename(path)[:-len(VIEWS['front'].split('{}')[1])] for path in glob.glob(f'{refs}/' + VIEWS['front'].format('*')))
for person in people:
    try: fit(person)
    except Exception as error: print('FB', person, 'FAILED', repr(error), flush=True)
