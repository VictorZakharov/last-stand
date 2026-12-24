# `src/world/places`

## Forge

- `forge.ts`, `../forge.ts`, `../forgeKit.ts`, `../forgeTools.ts`, `../smithLife.ts`, `../smithTools.ts`, `../../data/forge.ts`: the blacksmith's forge and its smith at work. Read [`docs/agents/forge.md`](../../../docs/agents/forge.md) before changing them.

## Notes by module

- `garden.ts`, `oddments.ts`, `river.ts`, `vistas.ts`, `watchtowers.ts`, `windmill.ts`: the kitchen garden, the props about the greens, the river and its bridges, what the towers look out on, the four towers climbed by a ladder, the farm's mill; with the village's animals, `docs/agents/village-life.md`.
- `yard.ts`, `../yardPicture.ts`, `../../data/yardDressing.ts`: the training yard's dressing, laid out in the data (the builder, the meadow's worn ground `wearYard`, the minimap and its two lamps read it). One group merged apart in 9 m cells, the small ones joined (`mergeCellLeast`): 8 draws and 21 thousand triangles, each cell drawn only in the view, one painted sheet (1024 by 768, 4.2 MB with its levels). Keep the middle bare and each station to a thing or two (from Kenneth's play: a table of nine things was "a bit overwhelming", the standing stone and the sparring ring went). A piece stands so near the fence that a body set down in it is pushed out through the fence: a skill that sets one down asks `staysInYard` (`world/collision.ts`, #1707), and `lab village --only setDownKeptInYard` casts them at every piece `YARD_DRESSING` lists (a new kind of piece goes in its `pieces`). An open barrel needs its inside and its floor built: with its outside alone, the grass showed through its far side. The flags (`engine/looks/flag.ts`) read how far down they are by their picture: a merged mesh's own points are told from its middle, and by them the top left its bar. The two lamps fill the lit shaders' list (24): another needs a street lamp less. `lab yardlook` pictures, films (`--film`), counts and times it (`--cost`).
