# `lab roomsketch <room>`

A house's room built by the game's own builders in Node and sketched in plain colours, with no browser and no GPU.

- `--cuts 2.4,5.6`: plans from above, cut at those heights, with what a body is kept off drawn over them.
- `--eyes "x,y,z>x,y,z@fov;..."`: views from an eye to a point, in the room's frame. A one-sided face seen from behind
  is drawn magenta, and more than a few pixels of it is a problem: the game culls it, so the player sees a hole there.
- `--faults lodgers` (one box alone: `lodgers:3`), or boxes of your own as `"x,y,z,x,y,z;..."`: what in each box
  touches nothing, and what lies in one plane with something painted unlike it and in sight, which flickers. It's
  `lab furniturefaults`' reading (`node/modelFaults.mjs`). A patch within 25 cm of a box's side isn't judged, as what
  covers it may stand outside the box, and a thing the box cuts isn't called loose. A box of a room takes about a
  minute, so run the boxes side by side. `--canary` hangs a square in the air and lays two in one plane.
- `--hung`: each thing hung on a wall of the Ember & Oak (its holder named from `HUNG` on, `world/tavernPictures.ts`) looked
  at straight on: what stands out through it or before it, over 4 cm² of it, is a problem (`headless/hungClear.mjs`; a
  post ran through a painting). `--canary` stands a post through each.
- `--doors`: what stands in the way of the Ember & Oak's upstairs doors between shut and open
  (`headless/doorSweeps.mjs`), read from every triangle there.

Against the tavern's first upper floor (68b03b91a) `--doors` said 27 things in the doors' ways, the lanterns of three
rooms among them, and `--faults` 29 faults in the first box and 55 in the corridor: stools' cushions, plant leaves,
door heads in their posts' plane. None now.
