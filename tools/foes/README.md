# The foe studio

A foe's sculpt pictured in seconds: the engine and the foe alone on a page, no game booted. It makes the pictures a foe's
look is judged by, beside main's and a reference, and the table a PR shows them in. How a foe is remade, start to end:
`docs/agents/foe-models.md`.

```bash
npm run foes                                          # every foe pictured, a sheet of its body and one of its head
npm run foes -- brute --watch                         # one foe, pictured again on each save (4 to 14 s a round)
npm run foes -- brute --parts                         # each piece's triangles and the time it takes to sculpt
npm run foes -- brigand outlaw --act attack           # The Last Wagon, at each attack's in-game timing
npm run foes -- --grip                                # check both highwaymen's weapon contact at 60 Hz without pictures
npm run foes -- mossback --without moss,stones        # those pieces left out: which piece is that stray patch?
npm run foes -- colossus --act slam,walk,die          # its moments through each, a strip an action (`open`: its weak spot; with `--close`, of that spot)
npm run foes -- cantor --close 0.4,5.8,0.6,0.5        # a close look: the point (m, at its size) and how wide
npm run foes -- bosses                                # every boss
npm run foes -- brute --webgl2                        # drawn by the WebGL2 renderer, into out/webgl2/
npm run foes:cards -- husk witch                      # their painted cards, by Codex, in the background (2 to 3 min)
npm run foes:cards -- all --sheet                     # the paintings side by side, `--add` makes them the game's files
npm run foes:refs -- colossus cantor                  # their references, by Codex, in the background (10 to 20 min)
npm run foes -- brute --refs .tmp/foe-refs            # with the references from <folder>/<foe>/ in the sheets
npm run foes -- brute witch --refs .tmp/foe-refs \
  --before .tmp/before --table .tmp/table             # a PR's table: a row a view, before, after and reference
```

- The pictures are `out/<foe>-studio-<view>.png` (front, quarter, side, back, above, head, headside), the sheets
  `out/<foe>-body.png` and `out/<foe>-head.png`. The cameras and the light are the lab's `foelook`'s
  (`tools/lab/page/foeFrames.ts`), so the two compare.
- A piece with a number in it that isn't one, or with faces wound against their own normals, is said as `FAULT <piece>`
  each time it's sculpted (`faults.ts`): drawn, the first is a hole and the second its own inside.
- `--refs` takes `<folder>/<foe>/head.png`, `headside.png`, `quarter.png` and `sheet.png`. With a `sheet.png` each
  view's outline is laid on the reference's (`outlines.mjs`): the share they have in common, both drawn over each other
  (`out/<foe>-outlines.jpg`), and how wide each is at thirteen heights, in metres to put straight in the sculpt. The
  Brute the owner approved has 81 to 87% in common.
- `foes:cards` paints a foe as a Versus mob player picks it by (`src/ui/foeCards/`, 256 by 208 WebP) from its brief
  and our pictures of it, into `.tmp/foe-cards/<foe>/card.png`: look at the sheet before `--add`, its small ones at a
  card's size, where each must be told from every other with no name on it.
- `foes:refs` reads `briefs/<foe>.md` (what it's made of, how its head is framed, then the foe in plain words) and our
  own pictures from `out/`, so picture the foe first. It writes `.tmp/foe-refs/<foe>/`, and `<foe>-all.jpg` for the
  reviewer; `--prompt` writes what Codex is told and stops there.
- `--before` takes another run's pictures: main's, from its checkout or `npm run lab -- foelook`.
- `--table` writes the cells as JPEGs and `table.md`, to paste in a PR's body and attach with `gh pr edit --attach`. A
  figure is cut out of its backdrop at one scale for all three.
- It draws the foe drawn whole, still. How it moves, and how the crowd's copies draw it, are the lab's (`perf --coming`).
