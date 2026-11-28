# Photo faces: the tools

The game's photo faces (`assets/faces/`, read by `src/photoface.js`) are made here from the reference portraits in
`~/Documents/unix_workspace/reference-images/portraits/` (its own README). All of them are AI-generated; none is a real
person.

- `ai-nationality-composites/<group>/<set>.jpg`: 29 sets, each a grid of four men over four women. Every face is used.
- `master-sheets/`: one man and one woman a set (`picks.txt`), a tight front close-up (about twice as sharp as the grid)
  and a left profile. The close-up is the front of that face's map. The profiles are not used: they drifted from the
  close-ups (three are another person, the README says), and the atlas takes the face's sides from its own skin.

## The order to run

Python 3.11 with numpy, scipy and Pillow; `ft_landmarks.py` needs MediaPipe too (in a venv:
`python3.11 -m venv v && v/bin/pip install mediapipe`) and its face landmarker model
(`face_landmarker.task`, from MediaPipe's model page). Run from the repository; `<refs>` is the reference-images folder,
`<work>` any scratch folder.

1. `v/bin/python -I tools/photofaces/ft_landmarks.py <refs> face_landmarker.task <work>`: finds every face (the 232 grid
   faces, and the master sheets' close-ups and profiles) and its 478 landmarks: `<work>/landmarks.json`.
2. `python3 -I tools/photofaces/ft_build.py <refs> <work>/landmarks.json <work>/out`: lays each face on the head atlas:
   `<faceId>-albedo.jpg` (1024 x 512), `<faceId>-normal.png` (512 x 256, its fine relief), `rough.png`, `manifest.json`
   (each face's set, sex, skin and hair colour, measured nose, a 32 x 16 thumbnail for crowds) and lit previews in
   `<work>/out/previews/` for contact sheets (not shipped). With face ids after the folder, only those faces (and no
   manifest): for trying a change on a few. A face a process; the whole set takes a few minutes.
3. `python3 -I tools/photofaces/ft_picker.py <work>/landmarks.json <work>/out`: the customiser's picker's thumbnails,
   one sprite, `picker.jpg`.
4. Copy `<work>/out/*-albedo.jpg`, `*-normal.png`, `rough.png`, `manifest.json` and `picker.jpg` into `assets/faces/`.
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
- `ft_build.py`, a face at a time: the photo levelled by its eyes and projected onto the cylindrical atlas through the
  landmarks (the eyes, nostrils, lip line and chin at the atlas's fixed rows, the nose's wings and the mouth's corners drawn
  to the head model's: `src/photoface.js` `PHOTO_ATLAS`); its broad light divided out (over its skin alone, then again
  down the cheeks' sides); what is not skin by colour and brightness (hair, scarves, hoods, a lock over the forehead,
  thin strands, glasses' frames on the faces in `GLASSES`) and a man's beard (`BEARDED`: the game draws beards and paints
  stubble itself) taken out and filled from the skin round it; the rest of the head filled from the face's own skin by
  ever wider blurs and eased to its mean, which is the manifest's skin (the body's), so the neck meets it; the soft older
  sets sharpened towards the sharp newer ones; the colour stored relative to that skin (the cheeks at `NEUTRAL` grey). The
  normal map is the photo's fine luminance as height (creases deeper, the brows' hairs raised), in the tangent-space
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
