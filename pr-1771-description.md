A new place in the lore: **Highwarden**, the Marshal's castle over the village, with a ward, a royal garden and a keep to walk into, and the people who live there.

**Getting there.** A temporary arch, the Wayfarer's Arch, stands on the village's green: hold E at it, and the same at its twin in the ward to come back. A slide took the pass road this spring, so the arch is the way up "till the road is dug". `src/data/places/castle.ts` says which lines to take out when the castle gets a road.

**The lore.** The Marshal rode out by the north road the autumn before last with nine riders and hasn't come back. The watch-fire has been kept lit since, her seat stands empty, her chamber is kept ready, and nine pegs in the armoury are bare.

**The ward.** Gatehouse, curtain wall and towers, the watch-fire, a smithy, a stable with three horses, the mews, a well, a cook-fire, herb beds and a training sand. The sky and the lamps follow the village's hour.

**The royal garden.** Through a postern in the ward's east wall: an oval terrace let out into alcoves, hedged on three sides and open south on a marble balustrade over the hills. Gravel walks cross at a fountain under four rose arches, and four curved beds hold flowers in ribbons of colour. There's a rotunda, blossom trees, climbing roses and statues, with butterflies by day (they fly off as you come near) and fireflies by night. The ward is as it was, but for the postern and a path to it.

**The keep.** The door in the ward opens into a great hall with the empty seat, a hearth, long tables and chandeliers. Off it are the kitchen, the armoury, the muniment room and the Marshal's chamber. From above, the ceilings and the inner walls over their lowest metre are left out.

**Its second floor.** A great marble stair rises from the hall to the Marshal's seat on its landing, and sweeps up either side of it to galleries and a bridge across the hall. Up there are the solar (a loom, a harp, a half-played game), the riders' long room (nine beds made up, one candle of nine lit), the council chamber (ten chairs round a model of Highwarden) and the star room (a brass telescope and an orrery that turns).

**Its people.** Nine can be talked to, in the new talk UI: the camera flies to them wherever their round has them, and they look into it.

| Who | What they do |
| --- | --- |
| Isolde Marrin | castellan, at her ledger in the ward |
| Wren Tallis | falconer, with the hawk Needle |
| Maud Ferrier | smith |
| Tobin Reed | stable hand |
| Joss Carrow | gate sergeant, by the arch |
| Perrin Ashdown | chronicler, in the muniment room |
| Nell Harrow | housekeeper, in the Marshal's chamber |
| Bram Oakes | quartermaster, in the armoury |
| Alder Quince | royal gardener, pruning the beds |

Guards, two sparring recruits, a water carrier, cooks and a page go about their rounds, with crows and Barley, the Marshal's old hound.

**Before and after**, what the last round on this PR changed

| | Before | After |
| --- | --- | --- |
| Into the ward, from the village | 52.8 s | 7.9 s, with the garden in it |
| Into the keep | 17.9 s | 9.0 s |
| The hall's stair | [![two plain flights](https://raw.githubusercontent.com/VictorZakharov/last-stand/pr-pictures/highwarden/stairfoot-pr3.jpg)](https://raw.githubusercontent.com/VictorZakharov/last-stand/pr-pictures/highwarden/stairfoot-pr3.jpg) | [![the great stair](https://raw.githubusercontent.com/VictorZakharov/last-stand/pr-pictures/highwarden/stairfoot-pr4.jpg)](https://raw.githubusercontent.com/VictorZakharov/last-stand/pr-pictures/highwarden/stairfoot-pr4.jpg) |
| The hall | [![windows blooming](https://raw.githubusercontent.com/VictorZakharov/last-stand/pr-pictures/highwarden/hall-pr3.jpg)](https://raw.githubusercontent.com/VictorZakharov/last-stand/pr-pictures/highwarden/hall-pr3.jpg) | [![windows calmer](https://raw.githubusercontent.com/VictorZakharov/last-stand/pr-pictures/highwarden/hall-pr4.jpg)](https://raw.githubusercontent.com/VictorZakharov/last-stand/pr-pictures/highwarden/hall-pr4.jpg) |
| East of the ward | [![nothing but hill](https://raw.githubusercontent.com/VictorZakharov/last-stand/pr-pictures/highwarden/over-pr3.jpg)](https://raw.githubusercontent.com/VictorZakharov/last-stand/pr-pictures/highwarden/over-pr3.jpg) | [![the royal garden](https://raw.githubusercontent.com/VictorZakharov/last-stand/pr-pictures/highwarden/gardenover-pr4.jpg)](https://raw.githubusercontent.com/VictorZakharov/last-stand/pr-pictures/highwarden/gardenover-pr4.jpg) |

The times are one entry each on a first visit, in a container with no GPU (WebGL2 drawn in software), so read them against each other, not as what a PC takes. Most of the old wait was the folk's heads, made one after another; now they're begun as you near the arch, a few at once, and whoever isn't ready walks in a little later.

**Pictures**

| The garden | Back towards the castle | The fountain |
| --- | --- | --- |
| [![The garden](https://raw.githubusercontent.com/VictorZakharov/last-stand/pr-pictures/highwarden/garden-pr4.jpg)](https://raw.githubusercontent.com/VictorZakharov/last-stand/pr-pictures/highwarden/garden-pr4.jpg) | [![Back towards the castle](https://raw.githubusercontent.com/VictorZakharov/last-stand/pr-pictures/highwarden/gardenback-pr4.jpg)](https://raw.githubusercontent.com/VictorZakharov/last-stand/pr-pictures/highwarden/gardenback-pr4.jpg) | [![The fountain](https://raw.githubusercontent.com/VictorZakharov/last-stand/pr-pictures/highwarden/fountain-pr4.jpg)](https://raw.githubusercontent.com/VictorZakharov/last-stand/pr-pictures/highwarden/fountain-pr4.jpg) |

| The postern, from the ward | The garden by night | From above, by night |
| --- | --- | --- |
| [![The postern, from the ward](https://raw.githubusercontent.com/VictorZakharov/last-stand/pr-pictures/highwarden/postern-pr4.jpg)](https://raw.githubusercontent.com/VictorZakharov/last-stand/pr-pictures/highwarden/postern-pr4.jpg) | [![The garden by night](https://raw.githubusercontent.com/VictorZakharov/last-stand/pr-pictures/highwarden/garden-night4.jpg)](https://raw.githubusercontent.com/VictorZakharov/last-stand/pr-pictures/highwarden/garden-night4.jpg) | [![From above, by night](https://raw.githubusercontent.com/VictorZakharov/last-stand/pr-pictures/highwarden/topgarden-night4.jpg)](https://raw.githubusercontent.com/VictorZakharov/last-stand/pr-pictures/highwarden/topgarden-night4.jpg) |

| Talking to Alder | To Maud | To Perrin |
| --- | --- | --- |
| [![Talking to Alder](https://raw.githubusercontent.com/VictorZakharov/last-stand/pr-pictures/highwarden/talk-gardener4.jpg)](https://raw.githubusercontent.com/VictorZakharov/last-stand/pr-pictures/highwarden/talk-gardener4.jpg) | [![To Maud](https://raw.githubusercontent.com/VictorZakharov/last-stand/pr-pictures/highwarden/talk-smith4.jpg)](https://raw.githubusercontent.com/VictorZakharov/last-stand/pr-pictures/highwarden/talk-smith4.jpg) | [![To Perrin](https://raw.githubusercontent.com/VictorZakharov/last-stand/pr-pictures/highwarden/talk-chronicler4.jpg)](https://raw.githubusercontent.com/VictorZakharov/last-stand/pr-pictures/highwarden/talk-chronicler4.jpg) |

| Highwarden | The gate, the slide beyond it | The arch, by the west wall |
| --- | --- | --- |
| [![Highwarden](https://raw.githubusercontent.com/VictorZakharov/last-stand/pr-pictures/highwarden/over-pr4.jpg)](https://raw.githubusercontent.com/VictorZakharov/last-stand/pr-pictures/highwarden/over-pr4.jpg) | [![The gate, the slide beyond it](https://raw.githubusercontent.com/VictorZakharov/last-stand/pr-pictures/highwarden/gate-pr4.jpg)](https://raw.githubusercontent.com/VictorZakharov/last-stand/pr-pictures/highwarden/gate-pr4.jpg) | [![The arch, by the west wall](https://raw.githubusercontent.com/VictorZakharov/last-stand/pr-pictures/highwarden/arch-pr3.jpg)](https://raw.githubusercontent.com/VictorZakharov/last-stand/pr-pictures/highwarden/arch-pr3.jpg) |

| The great hall | The great stair | From the bridge |
| --- | --- | --- |
| [![The great hall](https://raw.githubusercontent.com/VictorZakharov/last-stand/pr-pictures/highwarden/hall-pr4.jpg)](https://raw.githubusercontent.com/VictorZakharov/last-stand/pr-pictures/highwarden/hall-pr4.jpg) | [![The great stair](https://raw.githubusercontent.com/VictorZakharov/last-stand/pr-pictures/highwarden/stairs-pr4.jpg)](https://raw.githubusercontent.com/VictorZakharov/last-stand/pr-pictures/highwarden/stairs-pr4.jpg) | [![From the bridge](https://raw.githubusercontent.com/VictorZakharov/last-stand/pr-pictures/highwarden/bridge-pr4.jpg)](https://raw.githubusercontent.com/VictorZakharov/last-stand/pr-pictures/highwarden/bridge-pr4.jpg) |

| Ground floor, from above | Upper floor, from above | Upper floor by night |
| --- | --- | --- |
| [![Ground floor, from above](https://raw.githubusercontent.com/VictorZakharov/last-stand/pr-pictures/highwarden/top-keep4.jpg)](https://raw.githubusercontent.com/VictorZakharov/last-stand/pr-pictures/highwarden/top-keep4.jpg) | [![Upper floor, from above](https://raw.githubusercontent.com/VictorZakharov/last-stand/pr-pictures/highwarden/topup-pr4.jpg)](https://raw.githubusercontent.com/VictorZakharov/last-stand/pr-pictures/highwarden/topup-pr4.jpg) | [![Upper floor by night](https://raw.githubusercontent.com/VictorZakharov/last-stand/pr-pictures/highwarden/topup-night4.jpg)](https://raw.githubusercontent.com/VictorZakharov/last-stand/pr-pictures/highwarden/topup-night4.jpg) |

| Kitchen | Armoury | Muniment room | The Marshal's chamber |
| --- | --- | --- | --- |
| [![Kitchen](https://raw.githubusercontent.com/VictorZakharov/last-stand/pr-pictures/highwarden/kitchen-pr3.jpg)](https://raw.githubusercontent.com/VictorZakharov/last-stand/pr-pictures/highwarden/kitchen-pr3.jpg) | [![Armoury](https://raw.githubusercontent.com/VictorZakharov/last-stand/pr-pictures/highwarden/armoury-pr3.jpg)](https://raw.githubusercontent.com/VictorZakharov/last-stand/pr-pictures/highwarden/armoury-pr3.jpg) | [![Muniment room](https://raw.githubusercontent.com/VictorZakharov/last-stand/pr-pictures/highwarden/muniments-pr3.jpg)](https://raw.githubusercontent.com/VictorZakharov/last-stand/pr-pictures/highwarden/muniments-pr3.jpg) | [![The Marshal's chamber](https://raw.githubusercontent.com/VictorZakharov/last-stand/pr-pictures/highwarden/chamber-pr3.jpg)](https://raw.githubusercontent.com/VictorZakharov/last-stand/pr-pictures/highwarden/chamber-pr3.jpg) |

| Solar | Riders' long room | Council chamber | Star room |
| --- | --- | --- | --- |
| [![Solar](https://raw.githubusercontent.com/VictorZakharov/last-stand/pr-pictures/highwarden/solar-pr3.jpg)](https://raw.githubusercontent.com/VictorZakharov/last-stand/pr-pictures/highwarden/solar-pr3.jpg) | [![Riders' long room](https://raw.githubusercontent.com/VictorZakharov/last-stand/pr-pictures/highwarden/longroom-pr3.jpg)](https://raw.githubusercontent.com/VictorZakharov/last-stand/pr-pictures/highwarden/longroom-pr3.jpg) | [![Council chamber](https://raw.githubusercontent.com/VictorZakharov/last-stand/pr-pictures/highwarden/council-pr4.jpg)](https://raw.githubusercontent.com/VictorZakharov/last-stand/pr-pictures/highwarden/council-pr4.jpg) | [![Star room](https://raw.githubusercontent.com/VictorZakharov/last-stand/pr-pictures/highwarden/stars-pr3.jpg)](https://raw.githubusercontent.com/VictorZakharov/last-stand/pr-pictures/highwarden/stars-pr3.jpg) |

**Clips**, six seconds each at normal speed

| Alder at the roses | Butterflies over a bed | A rose arch |
| --- | --- | --- |
| ![Alder at the roses](https://raw.githubusercontent.com/VictorZakharov/last-stand/pr-pictures/highwarden/gardener-clip4.gif)<br>[mp4](https://github.com/VictorZakharov/last-stand/raw/pr-pictures/highwarden/gardener-clip4.mp4) | ![Butterflies over a bed](https://raw.githubusercontent.com/VictorZakharov/last-stand/pr-pictures/highwarden/butterflies-clip4.gif)<br>[mp4](https://github.com/VictorZakharov/last-stand/raw/pr-pictures/highwarden/butterflies-clip4.mp4) | ![A rose arch](https://raw.githubusercontent.com/VictorZakharov/last-stand/pr-pictures/highwarden/roses-clip4.gif)<br>[mp4](https://github.com/VictorZakharov/last-stand/raw/pr-pictures/highwarden/roses-clip4.mp4) |

| Maud at the anvil | The recruits sparring | The water carrier |
| --- | --- | --- |
| ![Maud at the anvil](https://raw.githubusercontent.com/VictorZakharov/last-stand/pr-pictures/highwarden/smith-clip3.gif)<br>[mp4](https://github.com/VictorZakharov/last-stand/raw/pr-pictures/highwarden/smith-clip3.mp4) | ![The recruits sparring](https://raw.githubusercontent.com/VictorZakharov/last-stand/pr-pictures/highwarden/sand-clip3.gif)<br>[mp4](https://github.com/VictorZakharov/last-stand/raw/pr-pictures/highwarden/sand-clip3.mp4) | ![The water carrier](https://raw.githubusercontent.com/VictorZakharov/last-stand/pr-pictures/highwarden/carrier-clip3.gif)<br>[mp4](https://github.com/VictorZakharov/last-stand/raw/pr-pictures/highwarden/carrier-clip3.mp4) |

| Tobin in the stable | The cook | Barley |
| --- | --- | --- |
| ![Tobin in the stable](https://raw.githubusercontent.com/VictorZakharov/last-stand/pr-pictures/highwarden/stable-clip3.gif)<br>[mp4](https://github.com/VictorZakharov/last-stand/raw/pr-pictures/highwarden/stable-clip3.mp4) | ![The cook](https://raw.githubusercontent.com/VictorZakharov/last-stand/pr-pictures/highwarden/kitchen-clip3.gif)<br>[mp4](https://github.com/VictorZakharov/last-stand/raw/pr-pictures/highwarden/kitchen-clip3.mp4) | ![Barley](https://raw.githubusercontent.com/VictorZakharov/last-stand/pr-pictures/highwarden/hound-clip3.gif)<br>[mp4](https://github.com/VictorZakharov/last-stand/raw/pr-pictures/highwarden/hound-clip3.mp4) |

| The page on a round | Perrin writing | The orrery |
| --- | --- | --- |
| ![The page on a round](https://raw.githubusercontent.com/VictorZakharov/last-stand/pr-pictures/highwarden/page-clip3.gif)<br>[mp4](https://github.com/VictorZakharov/last-stand/raw/pr-pictures/highwarden/page-clip3.mp4) | ![Perrin writing](https://raw.githubusercontent.com/VictorZakharov/last-stand/pr-pictures/highwarden/chronicler-clip3.gif)<br>[mp4](https://github.com/VictorZakharov/last-stand/raw/pr-pictures/highwarden/chronicler-clip3.mp4) | ![The orrery](https://raw.githubusercontent.com/VictorZakharov/last-stand/pr-pictures/highwarden/stars-clip3.gif)<br>[mp4](https://github.com/VictorZakharov/last-stand/raw/pr-pictures/highwarden/stars-clip3.mp4) |

| Nell | Bram |
| --- | --- |
| ![Nell](https://raw.githubusercontent.com/VictorZakharov/last-stand/pr-pictures/highwarden/housekeeper-clip3.gif)<br>[mp4](https://github.com/VictorZakharov/last-stand/raw/pr-pictures/highwarden/housekeeper-clip3.mp4) | ![Bram](https://raw.githubusercontent.com/VictorZakharov/last-stand/pr-pictures/highwarden/quartermaster-clip3.gif)<br>[mp4](https://github.com/VictorZakharov/last-stand/raw/pr-pictures/highwarden/quartermaster-clip3.mp4) |


**In the code**
- The two places are houses (`castle`, `castleKeep`), built only when first asked for, in chunks of their own. `House.back` is new: where a house reached from another puts the hero back.
- `PROTOCOL` gets `castle-1`, as both are new `ROOM_IDS`.
- `src/world/villageSky.ts` is the village's sky lifted out of `village.ts`, shared by both. That is why this touches `village.ts`; `data/houses.ts` is touched for `House.back`.
- A place may have more stairs than one (`Storey.others`, `src/world/ground.ts`): `walkPath` takes the shorter way. The Homestead's loft goes through the same code with its one stair.
- One with no talk shot of their own (`data/talkShots.ts`) gets the one Hollis has away from his table, so `game/talkCam.ts` and `game/folkPlaces.ts` are touched. `npm run talk` pictures the castle's folk too.
- `Room.sun` is new: where the sun's shadow box is laid, for a place that reaches further one way (`world/arenaRig.ts`). `House.bounds` is its map's.
- `npm run castle` is a new tool: the ward or the keep pictured and filmed with its folk, no game booted. `npm run castle -- check` walks every floor as a body walks it, climbs both stairs, and looks for faces on one plane, cloths waving through walls and lights too near.

**Checked**
- `npm run castle -- check` finds nothing in either place: 1,346 of 1,346 m² of the ward's and garden's open floor is walked and 493 of 493 m² of the keep's.
- In the dev game (WebGL2, software drawing): into the castle, through the postern to Alder by a click-to-walk, a talk by the keys and out of it; in the keep, up the great stair to the council chamber and the star room with no one talked to through the floor, down again and a talk with Nell. No page errors.
- Typecheck, build, the repo's standards checks and the unit tests pass, but for the traces' and the saves', which were left to the PR checks.
- **Not checked:** the frame rate and WebGPU, as this was made on a machine with no GPU; the garden on a phone; co-op between two players. The ward with its garden is about 850,000 triangles in all, ten lights a place.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_019v3zwMqn21Mp4JWR1Z1PCR
