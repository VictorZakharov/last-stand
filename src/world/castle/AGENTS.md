# `src/world/castle`

Highwarden, the Marshal's castle over the village: its ward (`room.ts`, a chunk `houses/castle.ts` fetches) and the keep's
inside (`keepRoom.ts`, `houses/castleKeep.ts`). Its plan, its folk and their rounds are data (`src/data/castle.ts`,
`castleKeep.ts`), what they say `src/data/castleTalk.ts`. The rules across the game are the
[root AGENTS.md](../../../AGENTS.md); the world's are [`src/world/AGENTS.md`](../AGENTS.md).

**The lore, kept to by every line:** the Marshal rode out by the north road the autumn before last with nine riders, and
hasn't come back. The watch-fire was lit that night and is kept lit; her seat stands empty, her chamber is kept ready,
nine pegs in the armoury are bare. This spring a slide took the pass road, so the tinker's Wayfarer's Arch on the
village's green is the only way up, **till the road is dug**.

**The arch is temporary** (from the owner: "put a temporary teleport from village to there"). To take it down:
`data/places/castle.ts` says which lines go and where the road's `way` goes instead.

- **It's pictured by `npm run castle`** (`tools/castle/README.md`): the ward or the keep alone, with its folk, in a minute. **`npm run castle -- check`
  after any change to its walls, its furniture or its cloths**, some 25 s: every floor walked as a body walks it (what's
  shut that looks open, what's walked through, who can't be come to, both ways up the great stair climbed and come down), faces lying on
  one plane, cloths waving through walls, lights too near. All but the stairs have a canary. It was made after the owner found half of
  every room shut and surfaces flickering, none of which a still shows.
- **Two places, one behind the other.** The keep is a house reached `from` the castle: the ward is held while he's inside
  (`keptHeld`, `game/roomsAhead.ts`), and `House.back` is where in it he comes out. Neither is built in the rooms' worker
  (`roomBuild.worker.ts` leaves them out): their folk and fires are the page's.
- **Built late:** both are `later`, nothing of them in the main bundle or made at boot. Keep `data/` and `talking.ts`
  free of imports from the rest of this folder, as the page loads those.

## Notes by module

- `acts.ts`, `folk.ts`: reach the wrists first, then turn a tool in the root's frame with `guide` and seat it in
  the closed hand. A handle nearly parallel to the forearm needs a palm direction (Maud's tongs). Check contact
  through the stroke with `npm run castle -- motion` and `npm run castle -- --keep motion`.
- `ahead.ts`: heads start in parallel near the arch. Keep `Company.seating` in the room's own opening
  sequence until all the workers and bodies are done. A 1200 ms deadline used to open the ward with missing
  characters and talk targets on cold visits. The studio and live game now take the same path.
- `arch` (`ward.ts`): the Wayfarer's Arch stands by the west wall, never before the gate (from the owner: "portal
  blocking the gate is not logical"); the open gate shows the slide's rocks and the sky, or it's a black hole.
- `company.ts`: whoever is walking or working in one place; `FOLK_NOW` is where each speaker stands now, so talking to
  one who has walked on goes to them. Heads are made by workers, waited on a body at a time.
- `company.ts` poses each group on its own floor with `onStorey`. The gallery's page and guard belong under
  `shell.storey`, so they disappear with the bridge. The wall guards have no walkable floor under them.
- `company.ts` uses `data/castleHours.ts` for the watches, supper and sleep. Quartering happens offstage.
  The nine riders' beds and the Marshal's stay empty. Keep talks, solids, the stablehand's horse and the
  wall cut in step with attendance. Run both castle studio motion checks through midnight and morning.
- `furniture.ts`, `place.ts`, `dressing.ts`, `upperRooms.ts`: the pieces, how one is stood or hung, and what fills the
  rooms below and above. `stood` keeps a body off what's drawn, `passed` is walked over or past, `hungOn` hides with its
  wall. Rugs' borders are straw, never `gold`: gilt flat on the floor glared under each lamp.
- `keep.ts`: a wall inside a room is added with its hull's planes (`hullOf`), or it shuts the floor behind it: a wall's
  bounds are read by rays from the middle of the place, and half of every room was shut.
- `garden.ts`, `greenery.ts`, `butterflies.ts`: the royal garden east of the ward, through the postern (from the owner: "we need
  a royal garden, butterflies, gardener etc, make it fancy... yard is fine, just expand the area around the castle"). Its
  leaves and its flowers are an instanced mesh each (`Planting`), its hedges one mesh. A place has ten lights and the ward has
  them all, so four of its lamps' lights stand by the garden's lanterns while he's out there (`lightGarden` in `room.ts`), and
  only the east wall is ever cut away for him there. The sun's shadow box takes in both (`Room.sun`). A white flower in the
  sun blooms: the white ones are a grey cream. Its plan (`data/castleGarden.ts`) was a square of square beds first ("can we not
  have rectangular regions? it looks boring"): the edge is a smooth line through `EDGE`'s points, shut by a slab a stretch,
  and a bed's keep-off is `bedPieces`, convex pieces, as an outlined solid has to be.
- `greatStair.ts`: one flight to a landing (the Marshal's seat stands there), a sweep either side of it to the galleries.
  The landing is the lower floor's (`Storey.from` is over it), and the cursor's ray meets it by `Storey.landings`. A sweep's
  line, its steps, its balustrade and what holds a body to it are all read from `onSweep`; the floor's height is
  `stairHeight`'s, which the relief is baked from: change `SWEEP` and all of them follow. Two straight flights by the door
  stood here first (from the owner: "this is very lame stairs", "like a king's place").
- `keep.ts`: an inner wall is two pieces, its lowest metre always drawn and the rest hidden from above with the ceiling and
  all that hangs on it. Put what hangs on a wall on that wall's node, or it's left in the air.
- `glass.ts` and `keepRoom.ts` share an atlas across the stained windows. Keep the day glow at 0.4 so the leading
  survives the bloom. The softer lanterns sit above head height, with reflected light filling the stacks.
- `keepRooms.ts`: a place takes ten lights, two of them casting (`arena.ts`' check), so the candles are lit pieces and one
  light stands for a table's or a ring's. A light within half a metre of a wall or a body burns it white: the hearth's
  stands 1.7 m out, and the cook's over the pot (at his belly it was a glare by night).
- `handwork.ts` uses the horse head's current transform. Set the wrist before solving the arm, then place the
  fingers on the tangent to the cheek or blaze. The final grip on a carried object belongs to `acts.ts`.
- `lighter.ts`: a hand is sculpted for a hero's own eyes, 12,500 triangles; the folk's are thinned to about a fifth, once,
  and shared (the ward went from 1,017,000 triangles to 728,000, the keep from 555,000 to 427,000).
- `provisions.ts`: the supply wagon, dyer, bowyer, counter, orders and flower tubs use the ward's solids. The planting
  uses the garden's materials in a separate batch so butterflies stay in the garden.
- `rest.ts` registers the chairs and beds with the same seat system as Homestead. A seat keeps the actual obstacle
  references for its approach. Keep the floor in world units and hip height relative to that floor.
  The solar uses the shared chess table and two chairs. Exercise it with `lab chessdemo --reactions --venue castleKeep --cold`.
- `routine.ts` divides each worker's stop among the actions in `jobs.ts`. Each watch in `watch.ts` belongs to
  one of the eight posts assigned in `company.ts`. Keep the task clock paused during a conversation, and use
  the same local time for the tool, material and hands. The studio records the tasks actually reached
  in each room, including separate copies of each livery.
- `spar.ts`: pose both shields before targeting either blade. Check the ten hits with the studio's `motion`
  after changing the spacing, grips, gait or armour. Keep the orbit still until recovery.
- `stairFade.ts` reveals the gallery through the landing independently of the collision floor. Swap materials only
  during the reveal. The actors, seats and chess pieces keep their positions.
- `storey.ts`: the upper floor (`UPPER`), its galleries and its bridge; the stair up to them is `greatStair.ts`'. The room tells the ground which
  floor he's on each frame (`standAt`), or the walls and obstacles are the other floor's; an obstacle or a wall says
  whose it is by `aloft`. From above, the upper floor is left out while he's under it, and `showUpper` says so to the
  cursor. The four rooms' lamps move up with him (`LAMPS_UP`): ten lights are all a place has.
- `surfaces.ts`: the cloth, grain, rugs, illuminated sheets and charts are shared repeatable maps.
  Eleven 512² designs including three coats and two 256² maps use 11.5 MiB as RGBA8 before mipmaps. Reuse the maps across visits.
  A sheet needs the whole UV square, so use a box directly (the kit's block repeats by metre).
- `talking.ts`: a talk has the camera fly to them (`game/talkCam.ts`). They've no shot of their own in `data/talkShots.ts`, being
  met on their rounds: each has the one Hollis has away from his table, from before them on the hero's side, and is followed by
  `castleBodies`. They look into `G.talkEye`. `npm run talk -- gardener smith chronicler` pictures them.
- `../villageSky.ts`: the hour's sky, shared with the village; the keep's lancets and the ward's lamps follow `dayness`,
  asked again as the hour changes (`Room.byHour`): read once as the place was built, it stayed the hour he came at.
