# Sunscour, the desert battleground

Read before changing the desert (`src/world/desert.ts`), its foes or its portal in the village.

## What's there for now

- **Its bosses are stand-ins:** `data/biomes.ts` gives it the Colossus and the Stag of Ash for its ladder. It stays last in `BIOMES`: the guide and the Study list a foe under the first battleground that has it, so a desert listed first took the Crypt's. Its music is the Thornwood's.
- **Its portal in the village is temporary** (from the owner: "put a temp portal in village, but we will change its access later"). It stands free on the open grass at the village's south end, not on a way out through the palisade: `ENTRANCES`, `WAY_IDS` and `villagePlan.ts`'s `WAY` hold the Crypt's and the Thornwood's alone. To move it, change `DESERT_PORTAL` (`data/village.ts`): its object, gate, bare ground, minimap mark and the hero's way back all read it. To take it away, delete `data/places/desertPortal.ts` and `world/places/desertPortal.ts`, then what still reads `DESERT_PORTAL`.
- **The village's gate has no point light.** `portalMembrane` adds one to every gate, and the village already has the ten every place has, so `world/places/desertPortal.ts` takes the new one out again.
- **The war table doesn't offer it.** The chart of the Known Lands has no desert to hang a banner on: the table's battlegrounds are `TABLE_BIOMES` (`ui/warTableIcons.ts`), and opened with the desert chosen it goes to the first of them. A banner there needs an icon, a pin (`tablePins`) and a place on the map.

## How it's built

- `desert.ts` places everything, `desertProps.ts` shapes it, and `desertGate.ts` builds a gate, one build for the arena's four and the village's.
- The ten point lights: a portal's each (4), four clusters of storm glass, two bonfires (the two casting the still shadows).
- **Rock is limestone's map, coloured by its vertices** (`bedded`, the sandstone's beds by height). The `rock` map has moss in it: tinted sandy, the columns and the cliffs came out green.
- **The dais's flags are multiplied up** (a colour of about 9): `flagstone(47, 5)` is the Crypt's dark grey, about 0.026 linear, and a plain sand colour over it left the dais black in the sun.
- The sand's ripples and grit are the `sand` map (4 m a tile). The drifts, the trodden ways and the court round the dais lie in world space (`engine/looks/desert.ts`), so no tile repeats show from above. The dunes share the floor's material and its uv's scale, so their foot has no seam.
- **What stands round its edge** is `desertEdge.ts`: four tombs cut in the rim rock with their guardians, two colonnades and two sunken giants' heads behind the rocks, stepped tombs, palms, jars and drifts further out. It adds no light. The front boulders keep out of the tombs (`inTomb`), and the heads stand taller than the rocks before them: at first they were hidden.

## Its foes

| Foe | Its part | What it stands in for | Its own |
| --- | --- | --- | --- |
| Sandnip (`sandnip`) | swarmer | the Voidling's figures | a scarab on its hind legs |
| Linenbound (`linenbound`) | bruiser | the Hollow Husk's, a little tougher | a tomb guard in linen and gold |
| Dust Djinn (`dustdjinn`) | caster | the Rift Witch's, blink and all | an orb of burning dust, let go from between its hands (`tip`) |
| Dunestinger (`dunestinger`) | heavy | the Cinder Brute's | venom flicked from its tail in place of lava |

- **Their bodies share `models/form/bodyNets.ts`**, which cuts a sculpted body into its trunk, hips, arms, hands, shins and feet by the joints' places at rest, each a net with a budget of its own.
- **Venom is lava in another look:** `ThrowDef.venom` (`entities/throws.ts`) changes its colours, its damage (vitality) and where it's let go (the model's `tip`, the sting). Its flight, its ring, its pool and its co-op message are the lava's.
- **The Dunestinger's tail is laid straight back and arched by its pose** (`ARCH`), so what is its top at rest is its outside arched. The links' plates and thorns were built belly up the first time.
- **A colour's full red came out as none in a crowd's copies:** the djinn's palest sand (red 1.0) was teal past the nearest 16, from the way `engine/looks/swarm.ts` unpacked a vertex's colour (`+ 0.5` on a float past 2^23). It's rounded now; look at a new foe in a crowd of 30.
- **A form's net laps the next by `cell * 2.6`** (`bodyNets.ts`): at 1.3 the big Dunestinger showed the sky through the seams at its waist.
