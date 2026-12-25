# The village's life: watchtowers, animals, the kitchen garden, oddments

From Kenneth: "Also add random props around the village. Add animals walking around. maybe archers on towers around the
perimeter / able to climb ladder and talk to them". Read before changing any of the four. Its measure:
`npm run lab -- villagelife` (`--only climb,cat,dog,goat,hen,rooster,scuffle,animals,garden,props,weights`, `--towers eastWatch`; `--only ground` maps the open ground
and says where a plot fits).

## Watchtowers

- `src/data/watchtowers.ts`: where the four stand (`TOWERS`), their measures (`TOWER`) and what's used on each (the
  ladder from below, the archer, the ladder from above). `data/watchTalk.ts` has what the archers say. The ladder's and
  the archers' objects are `unmapped`: no name on the village's map or its minimap.
- The walk grid (`walkPath.ts`) has an odd count of cells however large the village is: at an even one its middles shift a quarter
  metre, none falls in the gap of the hall's door, and no walk gets into the hall (`village --only walksAcross`).
- A tower stands where 3 m before its ladder's foot is clear: the washing line, a solid block 7 m wide in `collision.ts`, stood
  there and he was moved 25 cm in the climb's first frame. The north one's ladder faces the gap beside the hall, or its archer is
  hidden by the hall's roof from the square (`villagelife --only far,climb`).
- `src/world/places/watchtowers.ts` builds them. The platform isn't a second floor (`Relief.upper`): its height is painted
  into the village's one relief (`PlaceKit.raise`), and the space between the legs is filled with stores, so nobody
  walks under. Four thin slabs in the wall keep a body out below and in on the platform.
- **The player climbs** (`src/game/ladderWay.ts`), from Victor's review: "really climb, and be able to change direction".
  E takes hold; W and S or the touch stick, held, climb; let go, he ends his step and stops where both hands and feet are on
  their rungs (`RESTS` in `entities/ladderClimb.ts`); turned back, he turns back at once. A click from above, or a place
  picked off the map, sends him by himself till a key takes over. On it he has no collision (`Player.ladder`).
  `villagelife --only hold` checks all of it, `--only ladder` the pose.
- **Two on one ladder keep `APART`**, and nobody takes hold under a partner's boots or over his hands (`taken`). A game
  tells its partners the tower, how far up and how fast (`ld`): `lab coop --scenarios ladder`.
- The archers are two ranger models built behind the lobby, each stood on two towers as a merged still copy
  (`stillCopySteps`). Only on the tower the hero is up does the live one stand in for his copy.
- **The watch wears its own uniform** (`entities/models/watchLivery.ts`), put on the ranger's model once it's dressed, so
  the copies and the talk's portrait have it: a red tabard, linen sleeves, a kettle helm. From review: "need to wear
  special uniform with village insignia, visibly different from player". The insignia (`entities/models/watchCrest.ts`,
  an oak with a gate in its trunk over the palisade's stakes) flies on the towers' banners too: anything else of the
  watch's takes it from there.

## Animals

- `src/data/villageAnimals.ts` (which, where, how each goes about), `src/game/villageAnimals.ts` (walks them),
  `src/world/animals.ts` (a kind's skin and its beast), `src/world/beasts/` (each kind). From Kenneth, of ones made of
  stiff pieces on hinges: "animals need better animations, and better models".
- Each is one soft body: sculpted standing, coloured in its vertices, skinned to joints of its own (`beasts/pelt.ts`).
  Four legs share `beasts/quadruped.ts` (`Hold`: how a kind stands, sits, feeds...); the birds
  share `Fowl` (`beasts/hen.ts`).
- **Legs go by footfalls, not by a clock** (`beasts/footfalls.ts`): a foot stays where it was set down till its turn
  comes, and the leg bends to reach it. Holds are eased on a spring (`beasts/manner.ts`), and none walks off till it's on
  its feet. From Kenneth, of the clock's: "Dog needs work on smoother animations, and same for cat, seems too robotic".
- **A bird's head goes on once for each step**, and is held over the ground between ("head not moving naturally, not with
  each step it takes like a real chicken would do"). `villagelife --only cat,dog,goat,hen,rooster` fails on a foot that
  slides or is held up, a joint that jolts, and a head out of step; it pictures every hold.
- Two roosters live with the hens (`beasts/rooster.ts`; coats 0 copper, 1 silver). They crow now and then
  (`core/sounds/rooster.ts`) and **have a scuffle every minute or three** (`game/roosterScuffle.ts` says when and where,
  `beasts/scuffle.ts` how it goes), from "Have more then one rooster, and have them fight once in a while with eachother":
  ten seconds, three leaps, one gives way, neither hurt. It takes clear ground, sends the hens off, and any player who
  comes near breaks it up. `villagelife --only scuffle` checks all of that.
- **The roosters' necks and wings** (`beasts/rooster.ts`), from Kenneth's "Rooster neck looks like a flower, too much.
  Also wings need work / wing flapping animation": the hackles were 8 clumps, each hung on one joint, and stood out as
  petals; they are three rings of narrow feathers, each shared by the two joints beside it, so the ruff opens whole. A
  wing is an arm and a hand (`fan`, `hand`): thrown down and forward spread, drawn up half folded at the wrist.
- **A bird's held head stays put as its body waddles** (`beasts/hen.ts`): its neck leans against the body's roll. On the
  body's own roll it swayed 2 to 3 cm from side to side with every step.
- They're each game's own: nothing is sent to a partner. They walk straight clear ways within their own ground. A hero
  walks through one, as it has no obstacle.
- Every mesh is in the houses' `dressed` material, so they add none. A coat's edge is tufts set on the skin (`fur`:
  hair, or a round feather with an `edge`); eyes, horns, hooves and combs are pieces of their own hung from a joint.
  Past 13 m each is drawn as a second, coarser sculpt.
- **The dog trots where it has some way to go** (`Habits.trot`), its legs in opposite pairs, and walks into it and out of
  it (`TROTS_OFF`): off at once, its hind feet were left behind. A four-legged trunk works over its legs: the hip over a
  planted foot is held up and the other sinks, each goes forward with its own foot, the back bends between (`quadruped.ts`).
  The other way about, and head and back held like a board, it went as if lame. From review: "still half disabled".
- **The cat's face** (`beasts/cat.ts`), from "Cat needs better eyes" and "now fix ears": an eye is a ball deep in an
  almond opening, its lid turning under the skin (a dome over a round ball let the pupil through as it shut); an ear is a
  cup with a thickness to it, its hair in two uneven rows (stiff and even, it read as needles, then as a comb).
  Its shape is by two cats of another game's that Kenneth sent ("neck is off, face proportions are off", of a tall face on
  a stretched neck with a white bib): a low skull, one slope from brow to nose, a small muzzle and small slanted eyes;
  its neck a wedge from the depth of its chest, its throat one line from chin to chest (`HEAD` sets its head down into
  its shoulders); legs heavy above and thin below; quiet coats, one smoke grey and one dusty orange (`bars`: how much its
  stripes show). Its short hair (`fur` with `tones`) is close to the skin's own tone: far from it, it was scratches.
  Washing, its elbow goes out to the side (`swivel`): bent up in front, the leg went through its chest.
- The four-legged animals' hair is a tile of its own (`beasts/coat.ts`, colour and relief, 256 a side, 0.7 MB on the GPU
  with its mips), combed by the bone each point is nearest: from the nose back, down each leg, and down the breast and
  the rump (round and back there too, it all ran out from one point as a star). They wore the houses' dirt before, and
  read as clay. What isn't furred (eyes, nose, horns) takes the tile's plain corner (`BARE`).
- The dog comes up to a hero who stands still near him and sits by him (`Habits.comes`), once till he has gone off.

## The kitchen garden

- Its plan is `src/data/garden.ts`, built in `src/world/places/garden.ts`. From review: "Garden patch need to be more
  thought out logistically. Maybe a greenhouse nearby (we can make it pretty)". The hens are outside its fence, its gate
  on their side; every bed has a path on two sides; the shed's trough fills the butt; the compost is behind.
- What a body meets is slabs drawn nowhere (`keeps`), not circles: a path between two beds is 1.4 m wide.
  `villagelife --only garden` walks every path and tries the fence. It caught the training yard's fence through a corner:
  fences aren't among the village's obstacles, so plan with `--only ground`, which asks the wall too.
- Its greenhouse (`src/world/pottingShed.ts`) is a village's of the time: field stone to the benches, crooked oak, small
  diamond panes in lead (one tile, `leaded`, all one blended material), thatch on the shaded slope. It was white bars and
  glass ("Greenhouse might be too modern for the time"), then a wattle shed ("greenhouse looks too new, try medieval
  greenhouse"). A stone is lit by a normal of its own, rounded: by its facets those turned down read as holes in the wall.

## Oddments

- `src/world/places/oddments.ts`: what stands about the greens (`ODDMENTS`), a builder each. Spots were picked clear of
  roads, paths and doors by `builtAt`; one a tree grew on moves aside a little, or is left out.

- **An archer is drawn from afar as a coarse copy** (`entities/models/coarse.ts`): three of them (
  `LEVELS`: to 13 m, to 32 m, and one drawn from anywhere, since none past 32 m left the towers empty in full view:
  `villagelife --only far`), and the man himself only while the hero is up
  his tower. Whole, the four were 130 thousand triangles each. `lab villagelife --only weights` says what everything weighs.

## What it costs

- **An animal has four bodies** (`beasts/bodies.ts`): its whole sculpt within 13 m of the camera, a coarse one to 21 m,
  then one of 1 to 3 thousand triangles (`coarsened`), and past 34 m a coarser one still. Each casts its shadow from the next one down. With two
  bodies that cast as they were drawn, the sun's shadow was 85 thousand triangles a frame, main's 8
  (`lab rust --village`). Every animal is told how far off it is each frame: one past the reach of its walk kept its
  whole sculpt, 62 thousand triangles, across the village.
- **Each group of props is merged apart** (`mergeApart`: a house's yard, the garden; the oddments in squares of
  24 m, and the houses' boards and tiles, `userData.mergeCell` on the material), so it's drawn only where it's in view.
  Merged into the village's still parts, all of it, 549 thousand triangles, was drawn from every stand.
- **What stands still is drawn coarser from afar** (`world/farCopies.ts`, `coarseFromAfar`): the yards', the garden's and
  the oddments' merges swap to a copy in 7 cm cells past 28 m and back at 26 m, made behind the lobby. A look over the
  square drew every petal across it: 1,046 thousand triangles by the Thornwood's gate, 975 with the copies.
  `lab villagelife --only weights` lists them.
- The village's sweep holds the animals at home (`holdAnimalsHome`), so its counts don't follow where they wander.
- A flower's petals are `floret`s (4 triangles), not blades (8): a bed of them is a few pixels a petal.

## The roomier village

- **The houses stand apart by what they're for** (`COTTAGES` in `data/village.ts`): the tavern with Odo's shop beside it in the
  east, the library alone in the south-west, the campfire by itself in the west, the plain cottages at the farm end and
  by the ways out. The village is `GROWN` by 1.42 (`data/villageGrown.ts`), but the palisade behind the hall stands where it
  did, as the ruins fill the ground up to it. `ODDMENTS` and `ANIMALS` are where they stand, not grown: move them by hand.
- **A street lamp keeps 4.6 m inside the palisade** (`STREET.fence`): one just inside the Crypt's gate left the hero no moon
  shadow by it (`lab village --only heroShadowByLamp`). The engine lights 24 lamps at the most, and a closer
  `STREET.every` made 27: `placeLamps` says so on the console, which the lab counts as an error in the page.
- **The library's court** (`world/libraryCourt.ts`): flagstones, a low wall with urns, broken columns, and two Wardens carved
  from the Trials' far wall's statue (`trials/wardenStatue.ts`) at 0.083 of its size, their points gathered 1.6 cm apart
  (`coarsened`), as whole they are 25 thousand triangles each. `stoneProps.ts` holds the stone's look and the well.
- `lab villageabove` pictures the village from above and at its corners, the court and the well.

## The river, the hill and the farm

From Kenneth: "have library separate on a small hill... add river flowing through somewhere. Windmill"; "add river banks,
more realistic, add fish"; "Add some камыши, river looks too basic"; "more rocks, better textures, better ground under river".

The hill comes down to nothing before the training yard's fence (`OFF_YARD` in `villageLand.ts`): its slope ran on into the
yard's back corner, the fence there buried 0.86 m deep and a shot at the corner aimed over it. Hold new land off the yard
(`lab village --only arrowsStayInYard` reads its ground).

- **The land is one function** (`landHeight` in `world/villageLand.ts`), read by the ground, the grass, the bodies' floor
  (`RELIEF`), clicks and the maps. The river is a list of points (`RIVER.points`) kept over 7 m from every house and square
  across the Thornwood's road: `bridgeAt` finds the bridge from the two lines.
- **Its banks follow its bends** (`riverBend`): cut steep on the outside of one (0.75 m), a long gravel bar on the inside
  (1.9 m), where the stones lie thickest and no grass grows.
- **The bed is the village ground's own look** (`engine/looks/shore.ts`, called by the sward's where it lies under the
  village's level): stones of two sizes in sand, wet to a hand over the water. It costs the rest of the ground one compare.
- **The water** (`engine/looks/river.ts`) takes how far off the bank is from its strip's colour: clear by the edge, greener
  over the deep, foam round `GREAT`'s stones alone. Wide foam in big soft shapes read as a cartoon's.
- **What lives in it** (`world/riverLife.ts`, `engine/looks/riverLife.ts`): bulrushes and sedge in beds, lily pads, 34 trout
  holding against the current. The first three leap, every 17, 23 and 29 s; the water rings by the same clock. All of it
  is moved on the GPU, nothing sent a frame. Animals keep out of the water (`openWay`).
- **The windmill** (`world/places/windmill.ts`, its plan `data/windmill.ts`): the sails are one mesh in the village's
  coordinates, turned by `engine/looks/sails.ts`. They cast no shadow: the shadow map would hold them still.
- The maps draw all of it from the same plans (`ui/villageMinimapLand.ts`).
- `lab villageabove --only river,farm,greenhouse,windmill` pictures it and `--film` films it; `lab village --only
  landClicks` clicks on the bridges and both banks.

## There on a busy PC

From Victor's play of #1693: "animals sometimes not there on load, but on lower load, its there"; "can't walk forward here".

- **The animals and the watchmen stand within seconds of the lobby, whatever the load** (`game/villageFolk.ts`,
  `FOLK_SOON`): left to the idle queue, a PC with no idle time never built them. They get a small share of each frame
  instead. The animals' bodies (2 s of sculpting) are made in a worker (`world/beasts/skins.worker.ts`), so nothing it
  imports may touch the page. `lab village --only folkInTime`: all there in 254 frames of 33 ms, 14.5 ms the longest
  frame's building.
- **A yard's prop keeps bodies off as drawn** (`asDrawn` in `world/solids.ts`): one box round the washing line kept them
  off 7.5 by 2.3 m of empty grass. `lab solids --rooms village` names a wall with nothing in it.
- **What stands over the village's land is met by rays cut to its spot** (`cutTo` in `world/trials/settle.ts`): the land is
  one mesh, and every ray under every fallen stone met all of it. With the CPU 4 times slower, "Raising the walls" took
  28 s on a return, 18.7 now (main's flat village 13): `npm run stalls -- --scenario boot --cpu-slowdown 4 --cold-return`.
