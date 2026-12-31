# `lab yardlook`

The village's training yard from cameras that never move, and what its dressing (`src/world/places/yard.ts`) adds to
each frame.

```bash
npm run lab -- yardlook                             # every camera, 11:00 and midnight
npm run lab -- yardlook --views corner,gate --hours 11
npm run lab -- yardlook --views faces --class ranger --boot high
npm run lab -- yardlook --ab                        # beside main
npm run lab -- yardlook --canary                    # the dressing taken out first: its count must read nothing
```

- **Cameras:** `corner`, `gate`, `inside`, `above` and `hero` (his face beside his hands and clothes) at every hour; `archers`, `target`, `warriors`, `sandbag`,
  `post`, `mending`, `barrel`, `weapons`, `flag` and `tally` close up, at the first hour alone. They are in the yard's own frame (`CAMERAS` in `page/yardLook.ts`).
- **Faces** uses the Ranger on High. It shows all three heads in front and profile, then at the same angle
  still, turning and turning without TAA. Grass TAA must stay active through the turn.
  The front uses the reduced hair at 800 pixels per metre, where a
  split hair could spoil a whole mesh's dye. The other views use 2000. `--canary` plants a lost colour.
- **Counts:** each frame drawn with the dressing's group (`yard dressing`) and without it at one moment, by the engine's
  own counts of draws and triangles. The sun's kept shadow map is not in them.
- **Bodies and arrows:** a hero walks at every piece from the middle and must be stopped, an arrow must stick in the
  targets and the bales, and nobody standing in the open middle may be moved.
- **`--film`:** six seconds of each camera's view at 30 pictures a second, as an mp4: the flags in the wind.
- **`--cost`:** what the dressing, and at night its two lamps, take of the GPU's frame, each on and off in turns within
  one page (`page/gpuTurns.ts`): two runs apart read the shared PC's load, 3 ms either way.
- A new file under `src/world/places/` is found by Vite's glob as its server starts: restart `lab:serve` after adding one.
