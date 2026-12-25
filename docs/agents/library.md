# The library's room

Brother Hollis's room (`src/world/houses/library.ts`) with its study tower and its gallery, made to match the house outside (from play: "add the tower too, to match the outside, remake inside for Hollis"). What studying a foe there does is [`insights.md`](insights.md); his own rounds are `scholarRounds.ts` (`lab scholar`).

The rules across the game are the [root AGENTS.md](../../AGENTS.md).

## Notes by module

- `houses/library.ts`: the reading desk and its stool are stood round apart. As one piece, the stool standing out of the desk's side, the boards either side of the stool were kept off too (#1794).
- `libraryDressing.ts`, `libraryThings.ts`: what fills the room out (the woven night sky over the door, the orrery, the telescope at the rose window, the scroll rack, the pennants, the tower's candles). The lower floor has no room to spare: a clock 1.2 m along by the door and a plant by the front window each closed the way past the chess table to the study corner, so both stand on the gallery. Before a piece goes down there, ask `walkLength` from the door to every object's `stand` (`HOUSE_OBJECTS`): a circle `r` keeps a hero `r + 0.45 + 0.08` off it, so a way between two needs 1.06 m clear.
- `libraryTower.ts`, `libraryGalleryLive.ts`: the tower at the room's front west corner (`LIBRARY_TOWER`, where the front and west walls stop: `House.corner`), a stair winding up it to the gallery round three walls (`LIBRARY_GALLERY`). Its floors are `Relief.upper`, as the tavern's are (`tavernLoft.ts`): what stands below says `floor: 0`, what stands above is `aloft`. Each outer face of the tower is cut away as the eye passes it; those within the room are seen through. The gallery's posts keep out of the back's corners: at the very corner each one closed the way to the shelves behind it (a hero reached 41 of the 74 books, now all). `lab librarygallery` walks it.
- `roomFloors.ts` (the lab's): what the hero can stand on, floor by floor, against what's drawn (`lab librarygallery --floors`, `--map` prints it). It fails on a wall nobody can see (floor held off with nothing drawn within his body and 14 cm), on a floor no way leads to, and on whoever walks below holding off a hero over him.
- `scholarRounds.ts`: Hollis's body is `aloft: false`. With no floor of its own it stood on both: while he was at the west shelves the hero on the gallery over him stopped at a wall he couldn't see (#1794). His chair's circle goes with the chair; fixed round it drawn out, it held a hero 40 cm off its back while he sat. His own ways still keep off all the chair takes.
- `studyBooks.ts`: the shelf spots a hero reads at are found from where the furniture leaves him room (eight in this room; `lab insights` asks for six). A table moved can take two away.
- The windows are the house's own (`LIBRARY_OUTSIDE`, data/houses/library.ts): moved outside, they move inside.
- The chimney's breast over the mantel is cut away with its wall (`hearth`'s `cut`, `world/rooms.ts`): from past the east wall it stood before the room as a black slab.
