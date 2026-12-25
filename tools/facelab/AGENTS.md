# `tools/facelab`

The face harness: a hero's head rendered in a studio and compared with a reference picture, feature by feature (`README.md` says how to run it). What a face is tuned by, and how the tuning went wrong before, is `docs/agents/heads.md`.

The rules across the game are the [root AGENTS.md](../../AGENTS.md).

- **No Python** (from the owner, #975: "we should not need venv to check anything"): Node, the lab's browser and npm
  packages alone. The measures run in a page of their own (`analysis.html`, the stages in `analysis/`, each called by
  `session.run(name, options)` and writing its sheets and report lines through the harness's file route). They were
  Python until #975 and were ported line by line, OpenCV's conventions with them (`resample.ts`: pixel centres,
  bicubic at -0.75, area shrink; `filters.ts`: reflected borders; `picture.ts`: Lab, OpenCV's 8-bit HSV), so a
  report reads as it did; a measure added here goes into a stage, never a script beside it.
- **A module a job** (#150). `facelab.mjs` runs a tag's stages in turn: its options are read in `options.mjs`, the
  studio's pictures taken by `shoot.mjs` (the page's own measures with them, `bodyMeasures.mjs`), a turnaround rebuilt
  by `rebuild.mjs`, the comparison's stages called by `compare.mjs`, the harness checked by `canary.mjs`; the commands
  run by hand are `commands.mjs`'s. The page's measures (`beard.ts`, `hair.ts`, `shoulders.ts`, `neck.ts`) share
  `meshes.ts` (what shows, triangles placed in a frame), `raster.ts` (a triangle over a grid of cells) and `figures.ts`.
  The fitter is `fit.mjs`: what it moves and how far off that leaves the face in `fitProblem.mjs`, the least squares in
  `fitSolve.mjs`, face.ts written by `fitApply.mjs`.
- **Check a rewrite on the same pictures:** two renders of one hero differ a little (he breathes and looks about), so
  copy a tag's folder and run `--no-render` on it before and after: the report and every sheet come out byte for byte the
  same. `beard.txt`'s last line is the hero as he stands, so it alone moves from render to render.
- The studio opens the game at `/play`: at the root is the home page (since Dec 19), where the harness found no hero and
  stopped at its first step.
- The models are in `models/`, fetched by `npm run facelab -- --setup` against pinned SHA-256s (`setup.mjs`) and never
  committed (the BFM is under a research licence). Its pickles are read once by `pickle.mjs`, which reads numbers and
  refuses every global but numpy's three array rebuilders, into `bfm.bin`/`bfm.json`; the page reads those. MediaPipe's
  wasm and onnxruntime-web's are served from `node_modules` (`/__facelab/mediapipe/`, `/__facelab/ort/`), never a CDN.
- Vite must not reload the analysis page mid-run: its dependencies are listed in `optimizeDeps.include`
  (`session.mjs`), or the first import of one makes Vite optimise it and reload the page, and a stage's promise never
  settles. Don't edit `analysis/` while a run is going, for the same reason.
- The rebuild's numbers move a little from recon.py's (its least squares and starts are its own, its random draws
  seeded differently): on scholar-clay the views' turns came within about 8 degrees of the old ones and the residuals
  within half a mm. A rebuild older than `analysis/recon/`'s code, or with no `recon-mesh.f32` (recon.py's had none), is
  made again.
- `--canary` is the harness's own check (README's Checking the harness): run it after changing a stage.
- **Open, 2026-11-29:** on the engine's renders ours's face outline below the jaw's angle follows the neck
  (`sheet-outline.png`, `sheet-sides.png`: the warrior's and the mage's): `ours-face.png` holds the neck too and the
  depth under the jaw ramps into it with no step of 4 between samples, so the jaw standing in front of the neck isn't
  found. The rows from about 1.4 eye distances down compare the reference's jaw with our neck until it's fixed
  (`depth.ts` or the face pass, not the comparison: the comparison's code is recon.py's and compare.py's, ported).
- A reference picture is never committed either (pictures are only screenshots in `docs/`): pass its path.
- Shape first, then colour: tune a face's shape against clay views and several views of the reference before its colours, and turn each complaint about it into a measure here.
- A reference made for the shape alone (a clay turnaround from Codex, made from our own clay renders with the anatomy
  fixed) measures the head's shape far better than a photo: its outline has no hair over it. Ask for one when a shape
  complaint can't be read off the look reference (the mage's skull and jaw, 2026-10-27: `.tmp/references/scholar-clay`).
- `facelab` runs once on a fresh page; exclude scratch, harness output and any leftover Python environment from its
  Vite watcher, and do not follow symlinks (`session.mjs`). Vite's config merge can discard `watch: null`; profiling
  found it still traversing a worktree's linked Python environment and holding page load past 30 seconds. Give
  navigation the same 180-second boot allowance as the lab. A copied reference's cached reconstruction is reusable
  when its views and `analysis/recon/` are unchanged; a fresh checkout's timestamps alone can otherwise make the
  harness rebuild it. A rebuild writes `<prefix>recon/` beside the views: copy a reference out of `.tmp/references`
  before running on it, never let the harness write there.
- For face-only iterations use `--face-only`: the beard, hair, shoulder and neck measures build and raycast extra models
  but do not inform a face comparison. Run the full measures when the change can affect those parts.
- Use `--render-only` with a fresh tag to inspect a shape while iterating; it skips every measurement and comparison, so
  run the full face comparison on the final shape before deciding it is right. `--no-render` runs the measures again
  on a tag's pictures (a change to a stage, checked without rendering).
- **The pictures are the engine's** (`studio.ts`, `pictures.ts`; three's renderer, its `onBeforeRender`, materials and
  render targets went with #973, and the harness stopped at its first step). The studio is drawn from a camera of its
  own in the frame's task before the frame (`sceneApart`: the frame's grade, no labels, outline or panels), again each
  frame until two in a row leave no draw out for a pipeline still compiling, and read off the canvas in that task.
  Every place is hidden (the village is this branch's lobby: left shown, its houses filled every flat picture), the
  engine's point lights are out (`TUNE.points`: the village's lamps light from their list whether it's shown or not),
  and the backdrop and fog are set at each draw (the village's daylight writes the hour's sky into the scene's
  background colour every frame, and the masks' black came out pale grey).
- **The engine grades every pixel, a flat colour too** (tone curve, grain): the flat pictures (`ours-parts.png`,
  `ours-hair.png`, `ours-face.png`, `turn-sil.png`, `turn-silhair.png`) are drawn with a palette beside them under the
  same grade, no vignette, every colour at 0.8 of its light so nothing reaches the bloom's threshold (the bloom and
  samples stay the frame's: drawn with others, the engine makes its targets and pipelines again at each draw), and
  read back by it (`masks.ts`): a part as the exact colour it was given (the comparison's eye mask reads exact cyan
  now; three's grade had lifted its red to 120-200), a mask as the light it was drawn with, through a ramp of greys,
  written sRGB-encoded as three's render targets were (written as linear light, the hair's pass read about 51 where
  three's read 124, under the comparison's threshold of 110, and ours's hair came out empty).
- **The depth picture is rasterised on the CPU** (`depth.ts`): the engine has no depth material and would grade the
  depth. The face's triangles into a depth buffer at pixel centres, `1 - depth` as a byte, as three's
  `MeshDepthMaterial` wrote it into a render target. The engine's projections are WebGPU's, clip depth 0 to 1:
  read as three's -1 to 1, the nearest face read 80 where it reads 160.
- A beard's cards are grey in the parts (the rest's colour), cut by their map: taken for eyes by their map, the
  ranger's beard was cyan.
