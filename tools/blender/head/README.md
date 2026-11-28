# The head model

A photo face is drawn on a head model, not on the drawn head: a lattice of points laid out on the photo atlas
(src/headlattice.js builds the head from src/headgrid-data.js). There is a lattice for each of five base heads a sex
(src/facebases.js `FACE_BASES`: West Eurasian, East Asian, African, Southeast Asian, Amerindian); a fighter's head is his
shares of them, with his own face's sliders sculpted on that mix. These scripts make the base heads from the reference
photographs, their relief maps, each reference set's shares of them and each reference face's sliders. Nothing here runs in
the game; test/headlattice.test.js, test/facebases.test.js and test/facecustom.test.js check what they make.

What is needed: Blender (5.2) for cast.py, facebuilder.py and blend.py; KeenTools FaceBuilder 2026.4 in that Blender for
facebuilder.py (a paid add-on with a 15-day trial: see "FaceBuilder" below); Python 3 with numpy, scipy and Pillow for
grid.py and refs.py; a Python with MediaPipe 0.10.14 and OpenCV as well for measure.py and bases.py (`pip install
mediapipe==0.10.14` in a virtual environment: the newer MediaPipe has no `solutions`); Node for the two packers.

## The sources

| What | Where |
| --- | --- |
| The two sculpted heads (one man, one woman) | `~/Documents/3d_modeling/blender/assets/Base Male Mesh.blend`, `female..blend` |
| The reference faces (AI-generated, no real people) | `~/Documents/unix_workspace/reference-images/portraits/` |
| ... 29 sets, four men and four women each | `ai-nationality-composites/<group>/<set>.jpg` |
| ... the picked man and woman of each set, close up and in left profile | `master-sheets/face-closeup-sheet-<n>.jpg`, `face-profile-sheet-<n>.jpg`, `picks.txt` |
| What tells the groups apart | scratchpad notes of beautyanalysis.com's face variations (three masks: Caucasian, Asian, African) |

Three of the profiles are of another person than their close-up (French man, Black South African woman, Mexican man:
the reference folder's README): those three heads are fitted from the front alone.

## The order

From a work folder outside the repository (`~/Documents/3d_modeling/blender/hacs_heads/work`), with
`H=<repo>/tools/blender/head`, `R=~/Documents/unix_workspace/reference-images` and `PY` the Python with MediaPipe:

    Blender -b "<male .blend>" --python $H/cast.py -- - 2 cast-male.npz
    Blender -b "<female .blend>" --python $H/cast.py -- - 2 cast-female.npz
    python3 $H/grid.py male          # grid-male.json, grid-male.npz, model-male-normal.png
    python3 $H/grid.py female
    python3 $H/refs.py $R refs       # refs/master/<set>-<m|w>-<front|profile>.jpg, refs/comp/<set>-<m1..w4>.jpg
    $PY $H/measure.py refs $R/portraits/master-sheets/picks.txt measures.json
    Blender -b --python $H/facebuilder.py -- refs fb                   # fb/fb-<set>-<m|w>.npz, a person's head each
    $PY $H/bases.py . <repo>         # bases.json, fits.json, heads-<sex>.npz, the sheets; <repo>/assets/faces/relief-<sex>-<base>.png
    node <repo>/tools/headbases.mjs bases.json      # writes src/headgrid-data.js
    node <repo>/tools/headrings.mjs > <repo>/src/headrings-data.js
    node <repo>/tools/facefits.mjs fits.json        # writes src/facebases-data.js
    Blender -b --python $H/blend.py -- . <repo> male ../hacs-heads-male.blend renders
    Blender -b --python $H/blend.py -- . <repo> female ../hacs-heads-female.blend renders
    node --test <repo>/test/headlattice.test.js <repo>/test/facebases.test.js <repo>/test/facecustom.test.js

- `cast.py`: a sculpt's head cast along rays from its centre on an even lattice (720 by 1440): its outer surface, its
  smooth normal and its first surface from inside, every opening but the neck's and the eyes' closed. The second argument
  is the subdivision kept: **2** is what the data in the repository was cast at (it reproduces the relief maps that were
  committed before the bases, bit for bit); `-` takes frame.py's default (none on a dense mesh, one on a light one).
- `grid.py`: the cast head laid out on the photo atlas as a lattice (closer over the face), its landmarks at the atlas's
  places (`MODEL` in grid.py: the eye, nose foot, mouth and chin rows are src/photoface.js PHOTO_ATLAS's), the hair's
  ground table, and the relief normal map baked over the lattice. The landmark figures in `MODEL` were read off each
  sculpt's unwrapped picture with session tools that are not kept. Both sculpts come out on the same atlas, point for
  point: that is what lets bases.py mix them and average heads.
- `refs.py`: the reference sheets cut into single faces, named by set (the composite's file name in camelCase: the id a
  cast carries).
- `measure.py`: every front's landmarks (MediaPipe Face Mesh, 468 a face) and socket light, every profile's outline (the
  head cut from its background).
- `facebuilder.py`: FaceBuilder's Auto Align by script, for each of the 58 picked people: the face found in the front and
  in the profile, the head posed to each, FaceBuilder's preset pins put on and its head's shape solved for them. Runs
  without a window.
- `bases.py`: the heart of it (its header says how). A template (the two sculpts mixed) is laid on each person's
  FaceBuilder head: its landmarks moved onto the head's points under the photograph's landmarks, then its surface laid on
  the head's surface. A base head is the mean of its anchor people's heads, with the sex's departure the same for every
  base. Also each set's shares of the bases (from the sets' landmarks and profiles) and the sheets: `person-<person>.jpg`
  (each fitted head against its own photographs) and `check-<base>-<sex>.jpg`. A person with no `fb-<person>.npz` is
  fitted from the landmarks and the profile's outline alone (the route used before FaceBuilder: much weaker, see its sheets).
- `headview.py`: the 95 mm camera and the drawing of a head that bases.py fits and checks with.
- `tools/headbases.mjs`: packs bases.json as src/headgrid-data.js (generated: do not edit by hand).
- `tools/facefits.mjs`: each reference face's own sliders (the customiser's, src/facecustom/), fitted to its landmarks on
  its set's mix of the bases; with the sets' shares, src/facebases-data.js (generated).
- `blend.py`: the inspection files (below) and a render of each base from the front and the side at 95 mm.

## Inspection blends

`~/Documents/3d_modeling/blender/hacs_heads/hacs-heads-male.blend` and `hacs-heads-female.blend`: one mesh a sex (the
atlas as its UV map, 122 thousand points), a shape key for each base (`Basis` is the sex's template: slide a base's key to 1
to see it, two at a half each to see a mix), a photo face's albedo and that base's relief on it (the others are in the
file: pick them in the material's two image nodes), and two cameras of 95 mm, front and left profile. The body family's
are in `~/Documents/3d_modeling/blender/hacs_family/` (tools/blender/family/README.md).

## FaceBuilder

KeenTools FaceBuilder for Blender (keentools.io) fits a statistical head model to photographs. The add-on's Blender side
is open (GPL-3: github.com/KeenTools/keentools-blender), its core library is closed and licensed. Its Auto Align is three
calls on the core's `FaceBuilder` object (`detect_faces`, `detect_face_pose`, `add_preset_pins_and_solve`), none of which
goes through the viewport: facebuilder.py makes those calls directly. Its licence (EULA of 20 August 2026): the Trial is
15 days from first use, open to anyone, and commercial use and publishing the output are allowed under it without
royalties (the summary and clause 2; clause 2.6, "any purpose, including paid services", lists the paid and free licences
and not the Trial). After the trial the script stops with an `UnlicensedException` until a licence is bought; the heads
already made, and everything in the repository, do not need it.
