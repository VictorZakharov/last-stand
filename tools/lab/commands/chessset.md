The chess sets alone: Bertram's in the tavern, Odo's, Hollis's glass, the Homestead's and the four-player tray, each on
its own table. No game is booted (`page/chessset/stage.ts`). The room's own builder makes the table and the lights, and
everything it built away from the table is dropped before the first frame, so a set is lit as it is in play and nothing
of the room is drawn. The renderer, its grade and its bloom are the game's, at High. A set takes some 5 s, on WebGL2 on
a machine with no GPU too.

```
npm run lab -- chessset                                  # every set from the seat, from above and beside the white pieces
npm run lab -- chessset --set tavern --views knights,corner --ab    # close up, main's beside it
npm run lab -- chessset --open --set odo                 # a page to look round in
npm run lab -- chessset --canary                         # jewels lit from within: must be caught
```

Pictures go to `out/chessset/here`, another commit's (`--ab`, `--ab=<ref>`) to `out/chessset/<sha>`. The other commit's
set is drawn by this tree's page, whether or not it had one.

It then measures **glow**: a view drawn with bloom and without, the candle, the table and the floor left out and their
light kept, and the share of it the bloom of the board and its pieces alone lights. Past 8 in a thousand it fails. On
main before the command (`2b5eba60`) the tavern's set read 104 from the seat and 136 beside the pieces, its gilt letters
and jewels each in a halo; after, 1.

From the seat's side it measures **fewer triangles** too: the set just past where the game first draws it from fewer
(`world/chessFar.ts`), whole, whole with the view swayed half a pixel, and from fewer, cropped alike. The share of
the board's 4 by 4 pixel blocks that look otherwise must stay under 0.6 of what the sway alone changes, and the set must
give up 70% of its triangles or more. A fixed share of blocks failed sets no eye could tell apart, as their carving is
finer than a pixel there. The canary draws the fewer at the seat. The four-player tray isn't measured: its pieces are
its own.

`--open` serves the page and prints its address, till Ctrl+C. `1` to `7` are the views, dragging turns, the wheel comes
nearer, `?set=` is another set, `?fen=` another position.

What it can't show: the walls' shade, the players, their hands, a move being played. Those are `lab ui --states chess`
and its neighbours. `--webgpu` draws on WebGPU as most players do; without a GPU it takes minutes.
