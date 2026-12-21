# `src/world/places`

## Notes by module

- `yard.ts`, `../yardPicture.ts`, `../../data/yardDressing.ts`: the training yard's dressing, laid out in the data (the builder, the meadow's worn ground `wearYard`, the minimap and its two lamps read it). One group merged apart: three materials, 3 draws and 21 thousand triangles, one painted sheet (1024 by 768, 4.2 MB with its levels). Keep the middle bare and each station to a thing or two (from Kenneth's play: a table of nine things was "a bit overwhelming", the standing stone and the sparring ring went). An open barrel needs its inside and its floor built: with its outside alone, the grass showed through its far side. The flags (`engine/looks/flag.ts`) read how far down they are by their picture: a merged mesh's own points are told from its middle, and by them the top left its bar. The two lamps fill the lit shaders' list (24): another needs a street lamp less. `lab yardlook` pictures, films (`--film`), counts and times it (`--cost`).
