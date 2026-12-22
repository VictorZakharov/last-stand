# The houses from outside

The village's houses' outsides past the plain cottage (`buildCottage` in `src/world/village.ts`).

- `houseKit.ts`: what a house is dressed in outside (tiles, casements, flower boxes, masonry, lanterns). Most of it is one
  grain coloured in its vertices, so a new colour costs no draw: tone a piece, never add a material. Small pieces go
  through `trim`, which casts nothing. Its panes are duller than the cottages': glossy, the hero's own light stood in one
  as a white spot from above (`lab houselook --views over`).
- `tavernHouse.ts`, `tavernYard.ts`: the Ember & Oak outside, a look of its own so it's found without its sign (from
  Kenneth: "have Tavern look a bit different from other village homes, maybe add some props outside"). Its footprint, door
  and roof planes stay the cottage's (`COTTAGE`, `cottageHigh` with its `loft`), which its room, its path, the sight and
  `eavesClosed` read. `buildCottage` still draws its shutters' four random numbers, or all placed after it moves. The
  yard is built before the lamps, which keep off it, and its trodden ground is `wearTavernYard`. Its lanterns are unlit:
  no light added. `lab houselook --houses tavern` pictures it from fixed cameras and walks its path.
