Odo's Wares as its goods are made (#992), the hero put straight into the shop (no door, no village): each of its wares
pictured close up, and the shop as the player sees it over the shoulder and from above, from the bow wall and from the
middle of the room.

```
npm run lab -- shop              # the pictures, the costs, what hangs and what rests
npm run lab -- shop --canary     # four faults planted, each of which must be found
npm run lab -- shop --shots none    # measure the room and its supports without taking pictures
npm run lab -- shop --shots window  # inspect the front, back and west windows without running the measures
```

Check the window sills against the wall openings in these close-ups. Run the measurements separately
to check the shields, scroll rack, books and vases against their actual supports.

It fails when the shop costs more than `SHOP_BUDGET` (`page/shop.ts`, each raise with its reason beside it), when a hung
thing stands off its wall or goes into it, or when a resting thing lies on nothing that holds it.

**The costs are read on one day, whole.** Odo's four curios change at midnight UTC and weigh 25 to 89 thousand triangles
and 0.7 to 10 MB by the lot, so the reading followed the date: the shop is stocked for `SHOP_DAY` (`page/shopDay.ts`, the
village sweep's too), and the curios the build made for the browser's own day are let go before the room is weighed. The
chess set is put back under every triangle first (`setsWhole`): from afar it's drawn from fewer, and the room's weight
followed the camera. The room's parts are listed by weight, so a budget passed says what grew.

**A view is counted once it has gone still** (`goneStill`). The fewer triangles the chess set is drawn from across the
room are made aside, in the browser's own time: counted at once, one view read 317 thousand triangles in two runs and 411
in the third, the set whole in it, and another 428 and 440, a budget set between them.

**A hung thing is read by rays against the room as drawn** (`RoomRays`: its meshes cut into chunks, not what the shadow
map alone draws): from each of its points nearest the wall, the wall's face behind it (the first of the shell's
materials, `userData.shell`, a ray from the room meets) and what's behind it toward the wall. The wainscot's rail stands
7 cm proud of the plaster, and a shield read against the plaster's plane passed while its foot stood behind the rail. A
thing "into its wall" is named with the part it was read against: `front wall` is the wall, anything else is furniture in
the wall's materials stood before it. A shield by the door "39.0 cm into its wall (shop wares)" had the scroll cabinet
over its foot, put there by #1378.

**A resting thing is read down** from points along its undersides onto what holds it (by its material), each ray started
2 mm up inside it and a fraction of a millimetre aside: started on the point, a touch at no distance was left out, and a
ray through a corner two triangles share missed both (a pile's scrolls touch corner to corner). Points from its corners
alone missed a scroll lying along a shorter one (a cylinder's corners are at its ends), and its lowest points by the
floor's cells lost a strap's top on its peg to its runs.

**A material is compared by what it was built in** (`ghostOf`, `src/world/roomGhosts.ts`). A room's walls and furniture
are drawn in copies of their materials, so that they can thin before the camera: compared as drawn, no wall was the
shell's and no peg the oak a thing rests on, and the check said "no wall found behind it" of all nine hung things and
"rests on nothing that holds it" of all 59 resting ones, from 5 to 26 December.

**The rays go at the meshes their boxes reach** (`MeshBoxes`, `page/rayChunks.ts`): sent at every chunk of the room, they
were 147 s of the command's 211.

The canary stands a ball of 120 thousand triangles in the room, moves the first hung thing's points off its wall (further
than a thing is thick: they're cast from through it) and the last's into it, and lifts the first resting thing.
