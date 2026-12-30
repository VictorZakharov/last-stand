# `lab bootgpu`

```bash
npm run lab -- bootgpu
npm run lab -- bootgpu --canary --ab --fresh
```

The saved warrior outside in the village, cold at 1920×1080@1 on High. The lab draws a frame, reads the
WebGPU ledger, asks Chrome for two collections through `Lab.memory()` and measures the remaining buffers and
textures against a single budget (#1502). Sizes are allocation descriptors in bytes, before driver padding.
The lines labelled MB divide by 1024². The canary creates a 512² depth16unorm texture and requires its exact
524,288 bytes to cross a limit set to the live reading, then checks its release.

## Checking a PR

Run the first command in the PR's worktree on WebGPU. The second also boots the base again and tests the
canary. On a Mac runner use `{"name":"boot","args":"bootgpu --canary"}` in
[`tools/lab/mac.json`](../mac.json) as [MAC.md](../MAC.md) describes. A missing ledger, the wrong fixture or
a total above **755 MiB** fails the run. Both modes also run in `lab check --every`. Ordinary PR checks run
the ledger and budget unit tests without a browser.

## Comparing allocation with content

```bash
npm run lab -- bootgpu --audit --canary
npm run lab -- bootgpu --audit --screen 1920x1080@2
npm run lab -- bootgpu --audit --boot low
```

The audit also accepts Low or a dense display. Only the original fixture checks the 755 MiB ceiling.
It shows physical atlas storage beside logical capacity, occupied slots and painted rectangles (including
cached labels). The active pool distinguishes retired holes from growth space. The mesh comparison prices
the exact same vertices with four float colour channels per vertex, including the cost of shared white.

After measuring, it scans large image sources held by the bridge on meshes in the scene. Clones sharing
an image, flip and colour space count once. Duplicates match every RGBA byte read from the sources.
Candidate sizes exclude mip levels. A grayscale image can still need several channels if a later upload
changes the content or a shader reads other channels. This scan excludes detached rooms, small images,
custom shader inputs and unreadable pictures. It does not inspect GPU memory or predict frame rate.

## How the limit was set

At `5d8e2aa13` the [cold control](https://github.com/VictorZakharov/last-stand/actions/runs/52032256472)
held 777.1 MiB before collection. Its 180 lamp shadow faces at 256² were charged four bytes per texel,
twice the size of depth16unorm. The corrected control is 754.6 MiB. The correction
changes the measurement only. The game allocated those same 22.5 MiB all along.

The [three cold runs](https://github.com/VictorZakharov/last-stand/actions/runs/52035374540) use the
same game revision without #1855. Texture and buffer totals vary independently. One run held a smaller
atlas and two kept an extra 15.2 MiB vertex pool even after collection.

| Run | Atlas | Textures | Buffers before GC | Buffers after GC | Live total |
| --- | ---: | ---: | ---: | ---: | ---: |
| First | 4096² | 522.3 | 195.6 | 195.7 | 718.0 |
| Second | 2560² | 483.3 | 232.6 | 213.1 | 696.4 |
| Third | 4096² | 522.3 | 223.8 | 213.1 | 735.4 |

The limit allows the highest observed texture and buffer readings together, even if a pool survives
collection. In MiB, 522.3 + 232.6 = 754.9, rounded up to 755. For a change to the budget, repeat the
three boots and check which allocations changed before adjusting it.
