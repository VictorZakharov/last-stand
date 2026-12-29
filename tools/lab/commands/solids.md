# `lab solids`

Whether what keeps bodies off in each house's room, and in the village out of doors, is what's drawn there (#1634,
`src/world/solids.ts`). Each room is walked into as the player walks in (`enterRoom`); the village (`--rooms
village`) is read as shown, its floor only round its obstacles and what's drawn at a body's height (a metre past
them: its open ground is 7,000 m²). Its floor is read in 5 cm cells:

- **drawn**: every shown mesh's triangles between 0.3 and 1.7 m over the floor under them (a body steps over what's
  lower, and what's higher hangs over him), but the folk's bodies, what writes no depth or colour or adds its light,
  and what's thinned under half. A stair's steps are floor (`groundHeight`), walked up. A long triangle is cut in
  pieces of 0.3 m at most, each judged over the floor under its own middle, and over the lowest floor under it (a
  plinth's sides stand over the dais beside it, not its own top): read over one floor, a wall's long face along a
  sloping road was out of the band at one end and in it at the other. A depth-only plane over the square (it writes
  no colour) read as four patches of 4 m².
- **kept off**: every obstacle a body on the floor meets (as `walkPath.ts` reads them: 0.3 m high or more, not
  `moves`, not up in the loft).
- **walked past**: what's drawn of a piece the room says is walked past (`walkedPast`: its stools, the Wordwatch's
  chairs, the library's ladder's foot), counted apart, never a fault.

Cells inside the room's walls a body can't stand in are left out. A patch drawn and kept off by nothing, its worst
cell more than 10 cm outside every circle, is **walked through**; a circle more than half over nothing drawn (and
0.1 m² of it or more) **keeps off nothing**, an unseen wall. Either is a problem, named by the meshes drawn there.

Options: `--rooms a,b` (the furnished houses by default; the Homestead's two rooms are one, `home`; `village`, out
of doors), `--canary` (the first room's obstacle standing most alone taken away: a walked-through patch must be found
within its circle), `--pictures n` (each place's n largest patches pictured from above and the side, a sheet in
`out/solids/`), `--spots=x:z,...` (spots of the village pictured from above and aside whatever is there:
the same views of a spot before and after a change, made by swapping its files as the root's A/B rule says; `lab
solids` is new, so `--ab` has no main side). A merged mesh's patch is named by the parts merged into it (their boxes, kept in dev builds), a
part with no name by its size; a circle wholly inside another isn't read as keeping off nothing (the fountain's
tiers' circle, for shots).

Measured against main (40e52f1) as the rooms were ported (each piece stood round as drawn, `standing`): main's rooms
were walked through in 67 patches (the tavern's 25, its hearth's mantel ends 58 cm outside its one circle; the
Homestead's 22, its stair's foot, the war table's corners and the chests' ends; the library's 14, its bookcases'
ends and floor stacks; the shop's 6, its counter's corners) and the shop kept bodies off 2 places by its arms rack
where nothing hung. Each room reads none of either now. 2.8 s for the four rooms on a booted page.

The village as main typed it was walked through in 141 patches, and 6 circles kept off nothing: the stair's rubble's
two 2.7 m up the steps from it, the fountain's corners 12 cm out of its circle, the hall's plinths' 22 cm. The ruins'
pieces, the plinths, the basin, the rubble and the gate's fallen stones (both while the ruins sleep) are stood round
as drawn now, and the cottages' door steps walked past. The stones lie in a band by the gate now (`LOST.deep`):
laid as far as the hall's back wall and stood round, they closed the court before the stair, and `lab trials`'
ways round the hall never reached it; 46 patches and 5 circles are left, listed in the PR (the
cottages' small merged props, the hall's front, a few by the ruins, the campfire's ring, a box by the yard's fence).
