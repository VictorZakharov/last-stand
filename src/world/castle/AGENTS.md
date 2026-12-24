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

- **It's pictured by `npm run castle`** (`tools/castle/README.md`): the ward or the keep alone, with its folk, in a minute.
- **Two places, one behind the other.** The keep is a house reached `from` the castle: the ward is held while he's inside
  (`keptHeld`, `game/roomsAhead.ts`), and `House.back` is where in it he comes out. Neither is built in the rooms' worker
  (`roomBuild.worker.ts` leaves them out): their folk and fires are the page's.
- **Built late:** both are `later`, nothing of them in the main bundle or made at boot. Keep `data/` and `talking.ts`
  free of imports from the rest of this folder, as the page loads those.

## Notes by module

- `acts.ts`, `folk.ts`: a deed is a pose a frame, its hands put where the thing is by `hold`, so a table or a pot moved in
  the data is still reached. The joints' heights at rest are in `folk.ts`.
- `company.ts`: whoever is walking or working in one place; `FOLK_NOW` is where each speaker stands now, so talking to
  one who has walked on goes to them. Heads are made by workers, waited on a body at a time.
- `keep.ts`: an inner wall is two pieces, its lowest metre always drawn and the rest hidden from above with the ceiling and
  all that hangs on it. Put what hangs on a wall on that wall's node, or it's left in the air.
- `keepRooms.ts`: a place takes ten lights, two of them casting (`arena.ts`' check), so the candles are lit pieces and one
  light stands for a table's or a ring's. A light within half a metre of a wall or a body burns it white: the hearth's
  stands 1.7 m out, and the cook's over the pot (at his belly it was a glare by night).
- `lighter.ts`: a hand is sculpted for a hero's own eyes, 12,500 triangles; the folk's are thinned to about a fifth, once,
  and shared (the ward went from 1,017,000 triangles to 728,000, the keep from 555,000 to 427,000).
- `talking.ts`: `castleSitters` is how a portrait is built (`ui/guide/folkPortraits.ts`), given only once the castle has
  made that head: before that the portrait waits.
- `../villageSky.ts`: the hour's sky, shared with the village; the keep's lancets and the ward's lamps follow `dayness`.
