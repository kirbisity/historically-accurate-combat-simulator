# The head model

A photo face is drawn on a head model, not on the drawn head: a lattice of points laid out on the photo atlas
(src/headlattice.js builds the head from src/headgrid-data.js). There is a lattice for each of five base heads a sex
(src/facebases.js `FACE_BASES`: West Eurasian, East Asian, African, Southeast Asian, Amerindian); a fighter's head is his
set's shares of them and, on that mix, his own reference face's residual (src/faceheads.js: the face's own fitted head);
the face customiser's sliders are a player's, on top. These scripts make the base heads from the reference photographs,
their relief maps, each reference set's shares of them and each reference face's residual. Nothing here runs in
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
the reference folder's README): those three heads are fitted from the front alone, and their faces' sides in the
textures are another set's.

## The order

From a work folder outside the repository (`~/Documents/3d_modeling/blender/hacs_heads/work`), with
`H=<repo>/tools/blender/head`, `R=~/Documents/unix_workspace/reference-images` and `PY` the Python with MediaPipe:

    Blender -b "<male .blend>" --python $H/cast.py -- - 2 cast-male.npz
    Blender -b "<female .blend>" --python $H/cast.py -- - 2 cast-female.npz
    python3 $H/grid.py male          # grid-male.json, grid-male.npz, model-male-normal.png
    python3 $H/grid.py female
    python3 $H/refs.py $R refs       # refs/master/<set>-<m|w>-<front|profile>.jpg, refs/comp/<set>-<m1..w4>.jpg
    $PY $H/measure.py refs $R/portraits/master-sheets/picks.txt measures.json
    $PY $H/sculpts.py . <repo>       # sculpts/master/sculpt-<m|w>-<front|profile>.jpg, sculpts.json: the sculpts as two more people
    Blender -b --python $H/facebuilder.py -- refs fb-picks picks       # the 58 picked people, close-up and profile
    Blender -b --python $H/facebuilder.py -- refs fb-fronts fronts     # the same people from the close-up alone
    Blender -b --python $H/facebuilder.py -- refs fb-faces faces       # the 232 faces of the grids
    Blender -b --python $H/facebuilder.py -- sculpts fb-sculpts picks  # the two sculpts' own heads
    $PY $H/bases.py . <repo>         # bases.json, fits.json, fields.npz, heads-<sex>.npz, measures.txt, the sheets; <repo>/assets/faces/relief-<sex>-<base>.png
    node <repo>/tools/headbases.mjs bases.json      # writes src/headgrid-data.js
    node <repo>/tools/headrings.mjs > rings.js && mv rings.js <repo>/src/headrings-data.js   # (not straight into the file: the tool reads it)
    node <repo>/tools/facefits.mjs fits.json        # writes src/facebases-data.js (the sets' shares)
    $PY $H/residuals.py . <repo>     # writes src/faceheads-data.js (each face's own head on its set's mix)
    $PY $H/fronts.py . fronts        # fronts/<faceId>.npz: each face's own head as seen from the front
    python3 -I <repo>/tools/photofaces/ft_build.py $R <landmarks.json> faces --fronts=fronts --shade=shade.npy   # the faces' maps (tools/photofaces/README.md)
    Blender -b --python $H/blend.py -- . <repo> male ../hacs-heads-male.blend renders
    Blender -b --python $H/blend.py -- . <repo> female ../hacs-heads-female.blend renders
    node --test <repo>/test/headlattice.test.js <repo>/test/facebases.test.js <repo>/test/facecustom.test.js

`bases.py . <repo> bases` leaves the 58 people's sheets out (a third of the time); `... fields` writes fields.npz alone;
`... <person>,<person>` draws those people's sheets only.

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
- `sculpts.py`: each sculpt drawn from the front and in left profile as a photograph would show it, with its landmarks
  and its profile's outline: FaceBuilder then fits the sculpts as it fits the people, which says which of its heads a
  sculpt is.
- `facebuilder.py`: FaceBuilder's Auto Align by script: the face found in each photograph, the head posed to it,
  FaceBuilder's preset pins put on and its head's shape solved for them. Runs without a window. Every head has the same
  18 024 points in one space, and each photograph's camera is kept. `texture:<person>` writes FaceBuilder's own texture
  of one person, for comparison (not used).
- `bases.py`: the heart of it (its header and its config say how, value by value). The template's and the sculpts'
  landmarks are the face detector's on drawings of them bare (with a face painted on, the detector reads the paint: the
  sculpts' down-turned mouths and shut eyes were taken for level and open, and stayed in every head); the outline's
  landmarks are left out (a view's silhouette, not points of the skin) and the two heads' ears are tied by their
  outermost points. A head is its sex's template (0.8 of
  that sex's sculpt, 0.2 of the other's) moved by a smooth field: the difference between the person's FaceBuilder head
  and the template's own FaceBuilder head, carried over the atlas, trusted over the face, held at nothing over the back
  of the skull, the crown and the cut neck, and the smoothest field between. Nothing is laid on another surface, so no
  triangle turns over (it counts them, on every face and base). FaceBuilder's heads are first corrected by what the
  photographs measure (measures.txt has the figures): they keep about two thirds of a face's departure from the mean, so
  the departure is made half as large again (`EXPRESS`); their landmarks are moved, in each photograph's own camera,
  to where the face detector finds them, less the two's standing disagreement (the nose's wings where the photograph's
  nostrils put them, tools/photofaces/ft_wings.py: the detector leans to an average nose); their profile is moved onto the
  photograph's outline; and the eyes are set deeper or flatter by the socket's light (`SOCKET`). A base head is the mean
  of its anchor sets' faces (all four a set and sex), with the sex's departure the same for every base. A set's shares of
  the bases are the mix of bases nearest its mean head in FaceBuilder's space, the anchor sets' own variation left out
  (`SHARES`); the log gives, per set and sex, how far the mean head lies from that mix. Sheets: `person-<person>.jpg`
  (each fitted head against its own photographs), `bases-<sex>.jpg`, `bases-grazing.jpg` (a raking light: creases
  show), `bases-sexes.jpg` (each base's man beside its woman), `man-sculpt-base-people.jpg`.
- `fronts.py`: the front view of each reference face's own head (the template moved by the face's field): where every
  point of the atlas is seen from the front, and where the face detector's landmarks lie on a drawing of the bare
  template. ft_build.py lays each photograph on its head through it (the atlas's rows are not level over the head:
  beside the nose they climb two centimetres).
- `headview.py`: the 95 mm camera and the drawing of a head that bases.py fits and checks with.
- `tools/headbases.mjs`: packs bases.json as src/headgrid-data.js (generated: do not edit by hand).
- `tools/facefits.mjs`: the sets' shares as src/facebases-data.js (generated). (It used to fit the customiser's sliders to
  each face's own head: with every slider free and hardly held they took a face from 2.6 mm to 1.9 mm of its own head,
  a quarter of the way; the residuals took the job over.)
- `residuals.py`: each reference face's residual over the lattice (its own field less its set's mix of the bases'), all
  232 as their principal components and each face's coefficients: src/faceheads-data.js (generated, 0.86 MB). It prints
  how far a face stands from its own fitted head by the count kept (the set's mix alone 2.5 mm; 8 components 1.0 mm,
  16 0.5, 24 0.34 with the worst face 0.48: 24 are kept), the triangles turned over on the 232 lattices (none) and the
  move at the neck's seam (0.007 mm).
- `blend.py`: the inspection files (below) and a render of each base from the front and the side at 95 mm.

## Inspection blends

`~/Documents/3d_modeling/blender/hacs_heads/hacs-heads-male.blend` and `hacs-heads-female.blend`: one mesh a sex (the
atlas as its UV map, 122 thousand points), a shape key for each base (`Basis` is the sex's template: slide a base's key to 1
to see it, two at a half each to see a mix; the neck's cut edge is left off), a photo face's albedo and that base's relief on it (the others are in the
file: pick them in the material's two image nodes), and two cameras of 95 mm, front and left profile. The body family's
are in `~/Documents/3d_modeling/blender/hacs_family/` (tools/blender/family/README.md).

## FaceBuilder

KeenTools FaceBuilder for Blender (keentools.io) fits a statistical head model to photographs. The add-on's Blender side
is open (GPL-3: github.com/KeenTools/keentools-blender), its core library is closed and licensed. Its Auto Align is three
calls on the core's `FaceBuilder` object (`detect_faces`, `detect_face_pose`, `add_preset_pins_and_solve`), none of which
goes through the viewport: facebuilder.py makes those calls directly. Its licence (EULA of 20 August 2026): the Trial is
15 days from first use (here: 28 November 2026), open to anyone, and commercial use and publishing the output are allowed under it without
royalties (the summary and clause 2; clause 2.6, "any purpose, including paid services", lists the paid and free licences
and not the Trial). After the trial the script stops with an `UnlicensedException` until a licence is bought; the heads
already made, and everything in the repository, do not need it.

## The bench

`tools/headbench/` draws and measures the heads in the game itself (the bundled page over Chrome's DevTools port 9353,
the repository served on 8997) and against the photographs:

- `heads.mjs` + `sheets.py`: likeness sheets (photo beside the game's tiles, head alone or on its body under a studio
  light); `join.py` reads its answer for the head against the body (the map against flat skin, the join).
- `seam.mjs`: the jaw's seam with each of the head's layers off. `battle.mjs`: a 200-man fight and two duels.
  `skin.mjs`: a fighter's skin colour on head and body.
- `tones.py`, `eyes.py`, `features.py`, `trace.py`: a face's tone, its painted eye, its mouth and eye landmarks, and
  those stage by stage from photograph to lattice, against the photograph.
- `grazing.py`: template, set mix, own head and residual bare under a raking light.
- `stages.py`: a face's mouth corners and eye opening sub-step by sub-step from photograph to the game's lattice, the
  lattice read through the photograph's own camera at the end (a close-up's perspective lifts a mouth's corners 0.015
  to 0.02 of its width against a level view: compare like with like). `FRESH=1` works the head out again with the
  tools as they are; `CLOSE_*` and `CORRECT_PASSES` try bases.py's closing and correction settings on a few faces.
- The head against the neck: `rims.mjs` (each face's jaw line against the head of no particular face, which the neck
  is drawn to), `joinmesh.mjs` (head and body as meshes in Node: where the neck becomes the outer surface, the two's
  normals there, whether the head stands out under it), `folds.mjs` (triangles turned over on all 232 own heads and
  crowd heads, the skirt under the jaw included), `rake.mjs` (the join bare under a raking light, in the game's skin
  with `GAME=1`, as edges with `WIRE=1`), `neckat.mjs` (the body's skin points against a head's lower rings in the game).
- `custom.mjs`: the face customiser driven end to end on its own page (photo pick, slider, preset, makeup, view, hair).
  `distance.mjs`: heads from 5, 15 and 40 m at the game's lens. `heads.mjs` with `PRESET=<fighter preset>`: headgear on
  a face's own head.
- Headgear on the heads (src/headfit.js fits each piece, src/headtuck.js draws in the skull hidden under it):
  `headmeasure.js` (page side, through `run.mjs` with `NAPE_FACES=`) measures every face's own head as drawn (crown,
  breadth, length, eyes, brows) and `measures.mjs --pick` names the extremes of each measure per sex (the heads to test
  on); `gearkinds.mjs` lists every headgear kind an outfit's design wears; `gear.mjs` puts them on heads
  (`CASES=all`, or names) and counts what the clip detector cannot see once the head is drawn in: the face cut by a rim
  (`gearlook.js`: points drawn in that can still be seen), the rim's height over the eyes and the brows (`CLIP=1` adds
  the clip detector); `geartable.mjs BEFORE AFTER` tabulates two runs; `gearsheet.mjs` draws a front and side sheet
  per kind; `brow.js` the brow under a helmet's peak.
- `cdp.mjs` reads `HEADBENCH_PAGE` and `HEADBENCH_PORT` for another page and DevTools port.

How a head meets the body: the body's neck is drawn to the jaw line of the head of no particular face
(src/basebody.js neckUnderHead, src/headrings-data.js), whoever's head it carries, its top 3 mm inside the head's wall
from just under that line up. A face's own jaw stands up to 4 mm out or in and 5 mm up or down of it, so the head's own
skin runs on under its jaw line (src/headlattice.js `HEAD_LATTICE.skirt`: the lattice's last rows, which used to be a
flat lid): it leaves the jaw in the wall's direction, turns under and goes into the neck at an angle, lit as the neck
where it goes in, and the head's wall is kept outside the neck's top. The neck is a few hundred points; nothing here
relies on the two surfaces lying in one another.
