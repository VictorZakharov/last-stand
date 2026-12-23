# The houses from outside

The village's houses' outsides past the plain cottage (`buildCottage` in `src/world/village.ts`).

- `houseKit.ts`: what a house is dressed in outside (tiles, casements, flower boxes, lanterns). Most of it is one
  grain coloured in its vertices, so a new colour costs no draw: tone a piece, never add a material. Small pieces go
  through `trim`, which casts nothing. Its panes are duller than the cottages': glossy, the hero's own light stood in one
  as a white spot from above (`lab houselook --views over`).
- `tavernHouse.ts`, `tavernYard.ts`: the Ember & Oak outside, a look of its own so it's found without its sign (from
  Kenneth: "have Tavern look a bit different from other village homes, maybe add some props outside"). Its footprint, door
  and roof planes stay the cottage's (`COTTAGE`, `cottageHigh` with its `loft`), which its room, its path, the sight and
  `eavesClosed` read. `buildCottage` still draws its shutters' four random numbers, or all placed after it moves. The
  yard is built before the lamps, which keep off it, and its trodden ground is `TAVERN_WORN`. Its lanterns are unlit:
  no light added. `lab houselook --houses tavern` pictures it from fixed cameras and walks its path.
- `stonework.ts` (stones laid in level courses, joints staggered, quoins at the corners), `houseRoof.ts` (the tiled slopes,
  gable ends, a round roof), `yardKit.ts` (what stands before a house, its ground worn): shared by the houses below.
- `libraryHouse.ts`, `libraryYard.ts`; `merchantHouse.ts`, `merchantYard.ts`: Hollis's library and Odo's shop, listed with
  the tavern in `DRESSED` (`village.ts`). The library's path leaves past its tower (`data/village.ts`).
- `merchantWindows.ts` (Odo's shop inside): the room's windows are its house's, in place, width and lights
  (`data/houses/merchant.ts`'s `windows`; from Kenneth: "match window shapes"), under the awnings' striped cloth. A wide
  front window takes the wall a thing hung on before: the weapon rack stands at `RACK_X`, a shield over the door.
  `lab shop --shots window` pictures them, `--shots none` reads the room alone; whole, it runs past 200 s here.
