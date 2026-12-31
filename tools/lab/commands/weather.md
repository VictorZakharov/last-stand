# `npm run lab -- weather`

Hold noon and follow one forecast at each outdoor stop. Check the two neighbours at
the Hall, the public forest road, the woodcutter’s porch and the gate watch and cook at Highwarden. For
each view, compare frame draws and triangles before the rain, during the downpour
and on the drying ground. The two weather mesh counts are triangles in use.
Falling rain, runoff, spray and leaves are counted separately. The final
read at 662 seconds checks that all weather geometry has disappeared.
Whole-frame counts also include changes in characters, effects and shadows.

- `--village`, `--road`, `--croft`, `--castle` or `--cook` selects one view. The cook and
  gate views check the same three walkers.
- `--film` records at 30 fps, with rain and thunder replayed from game cues.
  Use ffmpeg on PATH. The approach takes 20 seconds per settlement and 7 seconds
  per road view. Add `--return` to film the walk back after the storm instead.
  Allow 21 seconds at the castle or 26 in the village. Use `--return` with or without
  recording to occupy the western landing. Both walkers must reach the square.
  The dry walk has no weather soundtrack. The weather alone must use two draws.
  The full west landing view can add four, including two changes to existing batches.
  The ordinary fountain view keeps its two-draw budget. Both checks compare the
  triangle delta with the full geometry submitted by rain and water together.
- `--canary` displaces one walker just for the shelter reading. It must report
  that the walker missed shelter. Omit this flag and `--return` on a road-only run.

```
npm run lab -- weather --screen 844x390@1 --boot low@518400
npm run lab -- weather --village --film
npm run lab -- weather --croft --film
npm run lab -- weather --castle --return --film
```
