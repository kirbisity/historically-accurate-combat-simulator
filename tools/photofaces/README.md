# Photo faces: the tools

The game's photo faces (`assets/faces/`, read by `src/photoface.js`) are made here from the reference portraits in
`~/Documents/unix_workspace/reference-images/portraits/` (its own README). All of them are AI-generated; none is a real
person.

- `ai-nationality-composites/<group>/<set>.jpg`: 29 sets, each a grid of four men over four women. Every face is used.
- `master-sheets/`: one man and one woman a set (`picks.txt`), a tight front close-up (about twice as sharp as the grid)
  and a left profile. The close-up is the front of that face's map. The profiles are not laid on the maps: the head's
  sides are the person's own skin with its grain (laid as patches they painted an ear beside the model's, a flushed
  cheek on the jaw and a line where they met the front); the head tools read each profile's outline for the head's shape.

## The order to run

Python 3.11 with numpy, scipy and Pillow; `ft_landmarks.py` needs MediaPipe too (in a venv:
`python3.11 -m venv v && v/bin/pip install mediapipe`) and its face landmarker model
(`face_landmarker.task`, from MediaPipe's model page). Run from the repository; `<refs>` is the reference-images folder,
`<work>` any scratch folder.

1. `v/bin/python -I tools/photofaces/ft_landmarks.py <refs> face_landmarker.task <work>`: finds every face (the 232 grid
   faces, and the master sheets' close-ups and profiles) and its 478 landmarks: `<work>/landmarks.json`.
2. `python3 -I tools/photofaces/ft_build.py <refs> <work>/landmarks.json <work>/out --fronts=<fronts> --shade=<work>/shade.npy`:
   lays each face on the head atlas. `<fronts>` is the folder `tools/blender/head/fronts.py` writes (each set's head seen
   from the front: needed). `--shade` names the light the photographs share: a
   full build with no such file yet runs twice, the first time to find it and write it, and a build of a few faces
   afterwards reads it. Writes
   `<faceId>-albedo.jpg` (1024 x 512), `<faceId>-normal.jpg` (768 x 384, its fine relief and its lids), `rough.png`, `manifest.json`
   (each face's set, sex, skin and hair colour, measured nose, a 32 x 16 thumbnail for crowds) and lit previews in
   `<work>/out/previews/` for contact sheets (not shipped). With face ids after the folder, only those faces (and no
   manifest): for trying a change on a few. A face a process; the whole set takes a few minutes.
3. `python3 -I tools/photofaces/ft_picker.py <work>/landmarks.json <work>/out`: the customiser's picker's thumbnails,
   one sprite, `picker.jpg`.
4. Copy `<work>/out/*-albedo.jpg`, `*-normal.jpg`, `rough.png`, `manifest.json` and `picker.jpg` into `assets/faces/`.
5. `python3 -I tools/photofaces/ft_catalog.py <refs> .`: writes `src/facecatalog.js` (the sets, their places, faces and
   picks) from `ft_sources.py`.
6. `node tools/photofaces/ft_tones.mjs`: each set's tone on the skin ladder from the new manifest, for
   `src/faceregions.js` `REGION_TONES`.

`ft_shared.py <out>` makes the maps every face shares (`detail.png`, `wrinkles.png`, `pores.png`); they do not change
with the faces. `ft_lowers.py <work>/landmarks.json <sheet.jpg>` draws every man's lower face, labelled, to read off who has
a beard (`ft_build.py` `BEARDED`).

## What each step does

- `ft_sources.py`: the data the others read: the sets (file, group, labels, place on the map), the grids' rows, the master
  sheets' cells, `picks.txt`, and the profiles that drifted.
- `ft_wings.py`: the nose's width read off the photograph (its nostrils' outer ends and a wing's wall): the detector's
  wing landmarks lean to an average nose. Used here and by `tools/blender/head/bases.py`.
- `ft_build.py`, a face at a time: the photo laid on the atlas as a camera in front of the face's head would project it:
  drawn onto the head's front view by its landmarks (a thin plate's warp to where the same detector finds them on the
  bare head; the eye's own landmarks but its corners left out, so an open eye is not drawn to the model's closed lid),
  each texel taking the colour where its point on the head is seen (the features land on the model's:
  `src/photoface.js` `PHOTO_ATLAS`); its broad light divided out (over its skin alone, then again
  down the cheeks' sides); what is not skin by colour and brightness (hair, scarves, hoods, a lock over the forehead,
  thin strands, glasses' frames on the faces in `GLASSES`) taken out and filled from the skin round it; a forehead's
  marks filled likewise (`FOREHEAD`: darker than the skin round it over the brows and beside the eyes, or, at the
  forehead's sides, than the forehead's middle); a bearded man's lower face eased to his skin over twice the way
  (`BEARD_FADE`), so his beard thins towards the jaw; the light all the
  photographs share (the middle face's skin lightness: `COMMON`) divided out, so the nose's sides and the sockets are not
  painted dark under the head model's own shading; the profile's side laid where the front's edge fades, in the front's
  colour (`SIDES`); the rest of the head filled from the face's own skin by ever wider blurs, with the cheeks' grain
  (`GRAIN`), and eased to its mean, which is the manifest's skin (the body's), so the neck meets it; the soft older
  sets sharpened towards the sharp newer ones; the colour stored relative to that skin (the cheeks at `NEUTRAL` grey). The
  normal map is the photo's fine luminance as height (creases deeper, the brows' hairs raised; over the sockets a
  broader band too, the face's own lids, and the eyes' openings set back: `RELIEF_LID`), in the tangent-space
  encoding the shader reads (`src/photoface.js` lays it over the head model's relief map). A close-up's skin colour is its
  grid photo's (the master sheets were graded apart). Every tuning value is named at the top of the file with its reason.
- `ft_picker.py`: every grid face cropped about its eyes to the same framing.
- `ft_catalog.py`, `ft_tones.mjs`: as above.

## Adding a set

Put its grid under its group in the reference folder, add a line to `SETS` in `ft_sources.py` (its file, group, labels and
place), and to `picks.txt` and the master sheets if it has close-ups; then run the steps above. Read its men's lower faces
off `ft_lowers.py`'s sheet into `BEARDED`. Map the kits and old regions that should wear it in `src/faceregions.js`
(`KIT_REGIONS`, `LEGACY_REGION_SETS`) and give it a shape group (`REGION_GROUP`).

The other files here (`drive.mjs`, `harness.js`, `summarise.py`, `proportions.mjs`) are the heads' benches: shots of the
game over CDP, and the head's proportions measured on its meshes.
