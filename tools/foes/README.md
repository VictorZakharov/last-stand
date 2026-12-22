# The foe studio

A foe's sculpt pictured in seconds: the engine and the foe alone on a page, no game booted. It makes the pictures a foe's
look is judged by, beside main's and a reference, and the table a PR shows them in. How a foe is remade, start to end:
`docs/agents/foe-models.md`.

```bash
npm run foes                                          # every foe pictured, a sheet of its body and one of its head
npm run foes -- brute --watch                         # one foe, pictured again on each save (4 to 14 s a round)
npm run foes -- brute --parts                         # each piece's triangles and the time it takes to sculpt
npm run foes -- mossback --without moss,stones        # those pieces left out: which piece is that stray patch?
npm run foes -- brute --webgl2                        # drawn by the WebGL2 renderer, into out/webgl2/
npm run foes -- brute --refs .tmp/foe-refs            # with the references from <folder>/<foe>/ in the sheets
npm run foes -- brute witch --refs .tmp/foe-refs \
  --before .tmp/before --table .tmp/table             # a PR's table: a row a view, before, after and reference
```

- The pictures are `out/<foe>-studio-<view>.png` (front, quarter, side, back, above, head, headside), the sheets
  `out/<foe>-body.png` and `out/<foe>-head.png`. The cameras and the light are the lab's `foelook`'s
  (`tools/lab/page/foeFrames.ts`), so the two compare.
- `--refs` takes `<folder>/<foe>/head.png`, `headside.png`, `quarter.png` and `sheet.png`.
- `--before` takes another run's pictures: main's, from its checkout or `npm run lab -- foelook`.
- `--table` writes the cells as JPEGs and `table.md`, to paste in a PR's body and attach with `gh pr edit --attach`. A
  figure is cut out of its backdrop at one scale for all three.
- It draws the foe drawn whole, still. How it moves, and how the crowd's copies draw it, are the lab's (`perf --coming`).
