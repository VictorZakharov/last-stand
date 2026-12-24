# Sunscour, the desert battleground

Read before changing the desert (`src/world/desert.ts`) or its portal in the village.

## What's there for now

- **Its foes and bosses are stand-ins.** `data/biomes.ts` gives it the Crypt's roster, and the Colossus and the Stag of Ash for its ladder. It stays last in `BIOMES`: the guide and the Study list a foe under the first battleground that has it, so a desert listed first took the Crypt's foes. Its music is the Thornwood's.
- **Its portal in the village is temporary** (from the owner: "put a temp portal in village, but we will change its access later"). It stands free on the open grass at the village's south end, not on a way out through the palisade: `ENTRANCES`, `WAY_IDS` and `villagePlan.ts`'s `WAY` hold the Crypt's and the Thornwood's alone. To move it, change `DESERT_PORTAL` (`data/village.ts`): its object, gate, bare ground, minimap mark and the hero's way back all read it. To take it away, delete `data/places/desertPortal.ts` and `world/places/desertPortal.ts`, then what still reads `DESERT_PORTAL`.
- **The village's gate has no point light.** `portalMembrane` adds one to every gate, and the village already has the ten every place has, so `world/places/desertPortal.ts` takes the new one out again.
- **The war table doesn't offer it.** The chart of the Known Lands has no desert to hang a banner on: the table's battlegrounds are `TABLE_BIOMES` (`ui/warTableIcons.ts`), and opened with the desert chosen it goes to the first of them. A banner there needs an icon, a pin (`tablePins`) and a place on the map.

## How it's built

- `desert.ts` places everything, `desertProps.ts` shapes it, and `desertGate.ts` builds a gate, one build for the arena's four and the village's.
- The ten point lights: a portal's each (4), four clusters of storm glass, two bonfires (the two casting the still shadows).
- **Rock is limestone's map, coloured by its vertices** (`bedded`, the sandstone's beds by height). The `rock` map has moss in it: tinted sandy, the columns and the cliffs came out green.
- **The dais's flags are multiplied up** (a colour of about 9): `flagstone(47, 5)` is the Crypt's dark grey, about 0.026 linear, and a plain sand colour over it left the dais black in the sun.
- The sand's ripples and grit are the `sand` map (4 m a tile). The drifts, the trodden ways and the court round the dais lie in world space (`engine/looks/desert.ts`), so no tile repeats show from above. The dunes share the floor's material and its uv's scale, so their foot has no seam.
