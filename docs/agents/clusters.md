# The game's own meshes as clusters

A still mesh of the game's own drawn by Bulwark's virtual geometry (Nanite-style clusters, a level picked per
instance on the GPU). Read this before drawing another mesh so, or changing `src/engine/clustered.ts` or
`src/engine/clusterLevels.ts`. Paths are from the repo root.

## How it works

- **Asked for by the mesh's maker**: `drawAsClusters(mesh)` on an instanced mesh whose instances stand still (the
  village trees' bark, `src/world/village.ts`; the castle's stones, `src/world/castleRoom.ts`).
- **`alone`**: drawn as clusters or not at all, for a mesh whose whole would sink any GPU (the castle's 25,000 stones
  are 1.19 billion triangles). Its records are never drawn, not even for its shadows: it casts the sun's alone, by
  the engine's clusters, and no lamp's.
- **`given`**: its levels made already, handed over as they are (the castle's, made in workers with each stone:
  `src/world/castleStones.ts`).
- **Made on the page as the engine first draws it** (`clusterLevels.ts`, meshoptimizer's simplifier and
  clusterizer):
  - levels simplified from the mesh itself, each kept only where it has at most 85% of the last one's triangles;
  - each level cut into clusters of at most 128 triangles;
  - a level switches as one: its clusters' error is the simplifier's reached error, measured over the whole mesh's
    ball.
- **Handed over once** (`add_pulled`, `add_pulled_tests`, `set_pulled_rows`), with every instance's row: its matrix
  in the world and its tint.
- **Each frame** (`clusteredCut`, from `bridge.ts` once the globals are written): the view alone. The GPU picks a
  level for each instance (at most `clusters.px` of error, 0.25 px) and culls its clusters by the view and by the
  depth drawn first.
- **Its shadows are cast as before**:
  - Its own records stay in the frame for its shadows alone (`clusteredBefore`, before the records are written:
    `castsUnseen` on the hidden layer, as the hero's body through his eyes), so it casts into the sun's and the
    lamps' maps exactly as it did.
  - The engine's clusters cast the sun's shadow too (Bulwark ffe2968), over the records' own. With the records'
    casting taken out, `lab ownclusters`'s change moved by 0.2% of the bark's pixels at most, but the lamps then
    lost the mesh.
- **Drawn as it was**:
  - where its geometry is swapped (a level's simple trees, `src/world/simpleTrees.ts`);
  - on WebGL2 (`add_pulled` gives 0);
  - with `clusters.on` 0.

## What it costs and saves

`lab ownclusters` (a 4070 Ti at 1080p, High, the GPU shared with other work): the three bark meshes, 161 trees, made
into 6 or 7 levels and 17 to 32 clusters each.
- **Its load**: about 20 ms of work on the page's thread, and 0.3 to 1.1 ms to hand over.
- **The picture**: the same. At most 1.1% of the bark's pixels changed, 0.0% in most views. Adversarial review
  passed it close up, among the trees, from 30 and 60 m and by midnight.
- **The GPU's time**: 0.0 to 0.2 ms more in each view, the turns interleaved (an earlier run read 1.2 ms more by
  midnight with the GPU at 100% from other work, and 0.08 again after).
  - A tree is 700 to 1,300 triangles, a handful of clusters, so the cut has nothing to save.
  - Each clustered mesh adds the cut's passes.
  - Clusters pay for a mesh finer than the screen, many times over: the chair field of PR 1537 (108,424 triangles
    a chair, 10,000 of them) costs 1.4 to 2.2 ms in all.

## Drawing another mesh so

- It must stand still once named: the rows are handed over once.
- One material, opaque: no cut-out, nothing blended, and no look that moves its vertices.
- It needs positions and normals. Its uvs are its first set; it has no tangents (the lit shader takes them from the
  screen's derivatives), no vertex colours and no second uv set.
- Its look must read nothing a record carries that a row doesn't (the kit's own numbers, the hero's hole flags).
  - The bark's 'prop' thinning round the hero never showed in review.
  - A mesh that must thin round him should be checked from the view above him.
- Measure it in `lab ownclusters` (its views follow the bark's trees: give a new mesh views of its own). The check
  takes the mesh away to find its own pixels, and allows at most a tenth of them to change.

## How it went wrong before

- **The pictures compared a moment apart**: 2 to 6.5% of them changed. The grass and the leaves sway with the
  game's clock. Read at one moment, both ways, they change 0.0%.
- **Its share of the whole picture**: the canary (the mesh taken away) failed only 2 of 5 views at 1%. Trunks
  under crowns are a small share. It's read now against the mesh's own pixels: 100% changed under the canary.
- **0.5 px from 60 m up** changed 10.1% of the bark's pixels: its thin branches went at the coarser levels.
  - 0.25 px: 1.1%.
  - 0.1 px: 0.3%.
