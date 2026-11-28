# Blender -b --python blend.py -- <work folder> <repo> <sex> <out .blend> <renders folder>
# The base heads of a sex (bases.py's heads-<sex>.npz) as one mesh with a shape key a base, for looking at: the atlas as its
# UV map, a photo face's maps on it, and two cameras of 95 mm (front, and the left profile the reference sheets show).
# Renders each base from both into the renders folder (<base>-<sex>-front.png, -side.png), for the check sheets.
import sys, os, math
import bpy, numpy as np
from mathutils import Vector

args = sys.argv[sys.argv.index('--') + 1:]
work, repo, sex, out, renders = args[:5]
BLEND = dict(
    radius=0.1,           # metres a head radius: the mesh is life size (a head 20.6 cm long)
    rows=0.885,            # the mesh ends at this row of the atlas, just under the jaw line where the game closes the head: under it is the cut neck
    lens=95, sensor=36,   # the cameras (the at-blender-head skill's lens)
    frame=3.6,            # the picture's height at the head's centre, head radii (headview.py VIEW.frame)
    size=640,
    # The reference set whose picked face each base is shown with (assets/faces/<faceId>-albedo.jpg; its skin colour
    # from the manifest): one of the base's own anchor sets.
    faces=dict(westEurasian='british', eastAsian='chinese', african='westAfrican', southeastAsian='thai', amerindian='preColonialAndean'),
)
data = np.load(f'{work}/heads-{sex}.npz')
bases = [name for name in data.files if name not in ('uv', 'template', 'plain')]
uv = data['uv']; rows = int((1 - uv[:, 0, 1] < BLEND['rows']).sum()); columns = uv.shape[1]

def to_blender(points):
    """The game's head frame (x forward, y up, z across; head radii) to Blender's (z up, the face towards -y; metres)."""
    return np.stack([-points[..., 2], -points[..., 0], points[..., 1]], -1) * BLEND['radius']

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
mesh = bpy.data.meshes.new(f'hacs-head-{sex}')
vertices = to_blender(data['template'][:rows]).reshape(-1, 3)
# (Without the cut under the jaw, `plain` low on the head: its points are the sculpts' necks' cut ends, and stood out of the mesh as spikes.)
cut = (data['plain'][:rows] > 0.5) & (1 - uv[:rows, :, 1] > 0.8)
faces = [(r * columns + c, r * columns + (c + 1) % columns, (r + 1) * columns + (c + 1) % columns, (r + 1) * columns + c) for r in range(rows - 1) for c in range(columns)
         if not (cut[r, c] or cut[r, (c + 1) % columns] or cut[r + 1, c] or cut[r + 1, (c + 1) % columns])]
mesh.from_pydata(vertices.tolist(), [], faces)
layer = mesh.uv_layers.new(name='atlas')
for polygon in mesh.polygons:
    c = polygon.vertices[0] % columns
    for corner, loop in enumerate(polygon.loop_indices):
        vertex = mesh.loops[loop].vertex_index; r, col = divmod(vertex, columns)
        # (the cells across the back's seam: their far corners one whole turn on, so the picture does not run back across them)
        layer.data[loop].uv = (uv[r, col, 0] + (1 if c == columns - 1 and col == 0 else 0), uv[r, col, 1])
for polygon in mesh.polygons: polygon.use_smooth = True
mesh.update()
head = bpy.data.objects.new(f'hacs-head-{sex}', mesh); scene.collection.objects.link(head)
head.shape_key_add(name='Basis (template)')
for base in bases:
    key = head.shape_key_add(name=base); points = to_blender(data[base][:rows]).reshape(-1, 3)
    key.data.foreach_set('co', points.ravel()); key.value = 0
# the material: a photo face's albedo times its skin colour, the base's relief
import json
manifest = json.load(open(f'{repo}/assets/faces/manifest.json')); picks = json.load(open(f'{work}/measures.json'))['picks']
material = bpy.data.materials.new('photo face'); material.use_nodes = True
nodes, links = material.node_tree.nodes, material.node_tree.links
shader = nodes['Principled BSDF']; shader.inputs['Roughness'].default_value = 0.7
picture = nodes.new('ShaderNodeTexImage'); tint = nodes.new('ShaderNodeMixRGB'); tint.blend_type = 'MULTIPLY'; tint.inputs[0].default_value = 1
relief = nodes.new('ShaderNodeTexImage'); bump = nodes.new('ShaderNodeNormalMap'); bump.uv_map = 'atlas'
links.new(picture.outputs['Color'], tint.inputs[1]); links.new(tint.outputs['Color'], shader.inputs['Base Color'])
links.new(relief.outputs['Color'], bump.inputs['Color']); links.new(bump.outputs['Normal'], shader.inputs['Normal'])
nodes.active = picture
mesh.materials.append(material)
images = {}
for base in bases:
    face = f"{BLEND['faces'][base]}-{picks[BLEND['faces'][base]]['m' if sex == 'male' else 'w']}"
    images[base] = (bpy.data.images.load(f'{repo}/assets/faces/{face}-albedo.jpg'), bpy.data.images.load(f'{repo}/assets/faces/relief-{sex}-{base}.png'), manifest['faces'][face]['skin'])
    images[base][1].colorspace_settings.name = 'Non-Color'
    for image in images[base][:2]: image.use_fake_user = True

def wear(base):
    """The material shows this base's photo face and relief."""
    albedo, normal, skin = images[base]
    picture.image = albedo; relief.image = normal
    rgb = [int(skin[k:k + 2], 16) / 255 for k in (1, 3, 5)]
    tint.inputs[2].default_value = [(value / manifest['neutral']) ** 2.2 for value in rgb] + [1]

distance = BLEND['frame'] / 2 / (BLEND['sensor'] / 2 / BLEND['lens']) * BLEND['radius']
centre = Vector((0, 0, -0.25 * BLEND['radius']))
cameras = {}
for name, place, turn in (('front', Vector((0, -distance, 0)), (math.pi / 2, 0, 0)), ('side', Vector((distance, 0, 0)), (math.pi / 2, 0, math.pi / 2))):
    lens = bpy.data.cameras.new(name); lens.lens = BLEND['lens']; lens.sensor_width = BLEND['sensor']
    camera = bpy.data.objects.new(f'camera-{name}-95mm', lens); camera.location = centre + place; camera.rotation_euler = turn
    scene.collection.objects.link(camera); cameras[name] = camera
sun = bpy.data.objects.new('key light', bpy.data.lights.new('key light', 'SUN')); sun.data.energy = 3; sun.rotation_euler = (math.radians(55), 0, math.radians(25)); scene.collection.objects.link(sun)
scene.render.engine = 'BLENDER_WORKBENCH'
shading = scene.display.shading; shading.light = 'STUDIO'; shading.color_type = 'TEXTURE'; shading.show_cavity = True; shading.cavity_type = 'BOTH'
scene.render.resolution_x = scene.render.resolution_y = BLEND['size']; scene.render.film_transparent = False
scene.world = bpy.data.worlds.new('grey'); scene.world.color = (0.25, 0.26, 0.28)
os.makedirs(renders, exist_ok=True)
for base in bases:
    for other in bases: head.data.shape_keys.key_blocks[other].value = 1 if other == base else 0
    wear(base)
    for name, camera in cameras.items():
        scene.camera = camera; scene.render.filepath = f'{renders}/{base}-{sex}-{name}.png'; bpy.ops.render.render(write_still=True)
for other in bases: head.data.shape_keys.key_blocks[other].value = 0
head.data.shape_keys.key_blocks[bases[0]].value = 1; wear(bases[0]); scene.camera = cameras['front']
bpy.ops.file.pack_all()
bpy.ops.wm.save_as_mainfile(filepath=out)
print('saved', out, 'bases', bases, 'points', len(vertices))
