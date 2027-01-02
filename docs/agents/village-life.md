# The village's life: watchtowers, animals, the kitchen garden, oddments

From Kenneth: "Also add random props around the village. Add animals walking around. maybe archers on towers around the
perimeter / able to climb ladder and talk to them". Read before changing any of the four. Its measure:
`npm run lab -- villagelife` (`--only climb,cat,cow,dog,goat,hen,rooster,sheep,scuffle,animals,pets,garden,props,weights`, `--towers eastWatch`; `--only ground` maps the open ground
and says where a plot fits).

## Watchtowers

- `src/data/watchtowers.ts`: where the four stand (`TOWERS`), their measures (`TOWER`) and what's used on each (the
  ladder from below, the archer, the ladder from above). `data/watchTalk.ts` has what the archers say. The ladder's and
  the archers' objects are `unmapped`: no name on the village's map or its minimap.
- `villageRoutes.ts` gives residents a weighted copy of the outdoor walk grid. Stamp the same winding roads,
  cottage paths and trails as the meadow. Never let the hero's straight-line optimisation erase a bend or cross
  the river outside a deck. Check a full round with `lab households --scenes square` and both workers with
  `lab villagelife --only farm,farmRoutes`. Include all carried props before calling `onTheMove` on a new rig,
  since wall culling otherwise remembers a tool's first position even after its owner has left that spot.
- The walk grid (`walkPath.ts`) has an odd count of cells however large the village is: at an even one its middles shift a quarter
  metre, none falls in the gap of the hall's door, and no walk gets into the hall (`village --only walksAcross`).
- A tower stands where 3 m before its ladder's foot is clear: the washing line, a solid block 7 m wide in `collision.ts`, stood
  there and he was moved 25 cm in the climb's first frame. The north one's ladder faces the gap beside the hall, or its archer is
  hidden by the hall's roof from the square (`villagelife --only far,climb`).
- `src/world/places/watchtowers.ts` builds them. The platform isn't a second floor (`Relief.upper`): its height is painted
  into the village's one relief (`PlaceKit.raise`), and the space between the legs is filled with stores, so nobody
  walks under. Four thin slabs in the wall keep a body out below and in on the platform. A fifth
  (`deck`) only hides: the west tower's platform stood over the windmill's door from above, and thins for a hero there now.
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
  each step it takes like a real chicken would do"). `villagelife --only cat,cow,dog,goat,hen,rooster,sheep` fails on a foot that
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
- **The whole party sees the same animals** (`net/villageLink.ts`; from Kenneth: "ensure everything in synced for all
  people in party"). One game leads (`leadsVillage`) and thinks for them, about every hero alike; the others are told what
  each is about as it changes its mind (its bout, its way, what it does there) and walk it there themselves
  (`shareLife('a', ...)`), some 1.7 messages a second in all. The roosters' scuffle (`'s'`) and the birds (`'b'`) go the same way.
  The lowest slot outdoors leads. It sends changes in `vl` messages and a full update every four seconds,
  about 250 bytes per second in total. Fish, feeding spots and swallows follow the shared `villageClock`
  and need no individual messages.
- **Getting out of the way** (`stepsAside`): look ahead 0.52 s and share an escape path. Pushing an animal's root
  away from boots every frame made the animal slide sideways without taking a step. `scatter` gives a chicken
  more warning for a sprint directly at it. It tries the nearer verge first, turning across the runner's path only
  if already on its centre line. Each game derives the bound from the shared destination and distance left.
  After two seconds still, a hero can be greeted by a familiar dog or cat. A hen pecks beside the hero.
- `petVisits.ts` offers a first visit after a quiet wait nearby. The leader steers the animal. Its visitor owns
  the camera and ball. Both players draw the hand and treat from the village start time and the animal's head
  on their own page. Check the shared offer with `lab coop --scenarios households --visits square` and film both
  species with `lab villagelife --only pets --film`. `petTrust.ts` saves the dog and each cat separately
  in the slot's shared lists. The cat's following route uses its own retry time because a greeting may already be
  pending as the hero walks off. Check with `npm run lab -- villagelife --only pets` (also `--canary`).
- `beasts/dog.ts` and `beasts/dogFace.ts` use the same head joint for the skull, eyes and the visitor's palm target.
  Keep the body's box past the nape. Ending it at z = 0.31 cut through the ruff and left daylight under the chin.
  `petVisits.ts` moves the palm over the crown in head space and lifts it for the return. `villagelife --only pets`
  samples both ends of the stroke and checks the dog lifts its muzzle. The canary holds the palm still.
- **What runs off walks on** (`walksOn`): no stop between, its pace easing down (`EASES_OFF`).
- **They go down to the river to drink** (`DRINKS`, a way each, checked clear when it's taken), the roosters to the trough.
- **The rabbit** (`beasts/rabbit.ts`) lives in the little wood by its burrow (`BURROW`, `world/places/burrow.ts`): it hops in
  bounds, crops the clearing, runs from anyone who walks within 5.4 m (stands, 2.4 m), home once pressed (2.9 m), lies low, looks out
  and comes back. It goes nowhere it couldn't run home from (`wayHome`).
  Keep the final waypoint at the mouth. A 40 cm shortcut clipped its shoulders against the bank. The mound and the
  paws read `burrowFloor` and the pose folds the ears by distance from the arch. `lab villagelife --only wildlife`
  checks the approach, ear tips, hiding and exit, then runs a hero at the flock and checks clearance. A slower
  simulated approach missed the hen under the Ranger's boot. Add `--film` for the three clips, `--things burrow`
  or `--things flock` for one scene and `--canary` to check the failure paths.
- A frame no time goes by in (a game held still) isn't theirs: a hero's speed over 0 s was no number, and theirs with it.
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

## The sheep and the cows

- From Kenneth, of grazers made of stretched balls: "I'd sculpt proper bodies, faces and wool, with more detail the closer
  you get", "I expect great animations"; of their levels: "transition should be seamless between detail".
- `beasts/sheep.ts` (a dark face, curled horns, a black one) and `beasts/cow.ts` (red with a white face, dun, black and
  white) are on four legs as the goats are. **Wool is locks** (`beasts/wool.ts`): the fleece's own distance field bulges
  lock by lock and the colour goes dark in the same partings; a smooth field was a balloon whatever was painted on it.
- **What one does of itself is its `lives`** (`beasts/lively.ts`, laid over the pose by `Quadruped.stirs`): the tug at
  each bite, the jaw thrown sideways on the cud, one ear at a time, a tail swung to the side about z (about y a tail
  that hangs only spins). All read off the animal's own clock, so nothing of it is sent.
- **They go down on their knees first** and get up haunches first (`holds.kneel`, met half way through `lie`).
- A hoof has no paw's heel (`gait.heels`): with a dog's, each planted foreleg buckled at the knee as it went back.
- **Past the palisade each flock has its day** (`game/flockDay.ts`): ten minutes worked out once from the flock's seed, which
  ends as it began, read by `villageClock`. So a party sees the same with no messages. `grazer` (`vistas/land.ts`) puts
  them down and `vistas/pasture.ts` reads what stands on their ground off the stones as laid. `game/farFlock.ts` poses
  them: 20 times a second from a tower, 6 from the ground, not at all behind the palisade's logs.
- **Levels give way pixel by pixel** (`beasts/levels.ts`, `engine/looks/levels.ts`): for a few metres both bodies are drawn,
  each in the pixels the other leaves. A material a level (`beasts/herdCoat.ts`, apart from `coat.ts`: the skins' worker reads that and may
  not reach a look). Up a tower each finer one reaches further out (`ALOFT`). Whole from up there, one flock was 600
  thousand triangles for locks of wool a third of a pixel wide.
- Three sheep and a cow graze inside, by the river over from the kitchen garden (`ANIMALS`), led and shared as the goats are. They
  crop their way on a step at a time (`cropsOn`), look up at a hero, and step aside; a hero can't walk through them (`keepsOut`).
- `node --test tools/lab/test/flockDay.test.mjs` holds a day to its ground, its end and its neighbours.

## The birds

- `data/villageBirds.ts` (`FLOCKS`: where each feeds, goes on to and flies up to), `game/villageBirds.ts` (flies them),
  `world/birds/model.ts` (six kinds, feather by feather), `engine/looks/birds.ts` (poses them on the GPU: one draw for all).
  From Kenneth: "if you come to they they fly away to branch house or other part of map, then fly back".
- Where they feed is worked out from the party's clock (`villageClock`), so nothing is sent for it; only a flight off is told.
  The four swallows go by the clock alone and never come down. On the ground they walk or hop on planted feet; they perch on
  ridges and on a bare limb grown on a tree for them (`world/perchLimbs.ts`).

## The kitchen garden

- Its plan is `src/data/garden.ts`, built in `src/world/places/garden.ts`. From review: "Garden patch need to be more
  thought out logistically. Maybe a greenhouse nearby (we can make it pretty)". The hens are outside its fence, its gate
  on their side; every bed has a path on two sides; the shed's trough fills the butt; the compost is behind.
- What a body meets is slabs drawn nowhere (`keeps`), not circles: a path between two beds is 1.4 m wide.
  `villagelife --only garden` walks every path and tries the fence. It caught the training yard's fence through a corner:
  fences aren't among the village's obstacles, so plan with `--only ground`, which asks the wall too.
- Its growing house (`src/world/pottingShed.ts`) has no glass, from Kenneth: "glass in medival ages for a greenhouse, i dont
  think so". Field stone to the benches, a crooked oak frame, and hatches of boards on props: open over the beds by day, let
  down on a cold night. A stone is lit by a normal of its own, rounded: by its facets those turned down read as holes in the wall.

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
- **A way out moves with the palisade**: `PALISADE_LINE` passes through each of `ENTRANCES`' gaps and straight across its way,
  as the logs are left out round the gap alone. Bent out round Russet House, the line left the crypt's gap 3 m behind, and its
  logs stood in the crypt's gate. The yard's shields likewise hang clear of both its gates (`villageWalkways.test.mjs`).
- **A street lamp keeps 4.6 m inside the palisade** (`STREET.fence`): one just inside the Crypt's gate left the hero no moon
  shadow by it (`lab village --only heroShadowByLamp`). The engine lights 24 lamps at the most, and a closer
  `STREET.every` made 27: `placeLamps` says so on the console, which the lab counts as an error in the page.
- **The library's court** (`world/libraryCourt.ts`): flagstones, a low wall with urns, broken columns, and two small stone owls
  on books at its way in.
  `stoneProps.ts` holds the stone's look and the well.
- **The library's walls hold though it stands on a hill** (`Wall.groundAt`): a part's outline was read at heights over 0, and a
  house 1.3 m up had none to walk into.
- **The farmer's house** stands on the grass by the washing line (`COTTAGES[1]`), his barrow and crates against its walls.
- **The washing** (`world/washingLine.ts`, `engine/looks/washing.ts`): each piece is a closed cloth with a thickness, its
  weave, seams, patches and creases drawn in its look, moved by the wind there.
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
- **The water** (`engine/looks/river.ts`) takes the distance to the bank from the strip's colour. The noise cell returns
  its value and both derivatives together. Rotate the cross waves' slope back into the river's frame before turning
  the combined slope into world space. An eddy bends the current. Away from the rocks only crossing wave tips
  break white. A separate noise texture stretched 11:1 downstream made straight parallel streaks, especially when
  seen from the bank. Check both angles with `lab villageabove --only river --hour 11 --film`.
- **It runs, and it answers who wades** (`world/river/water.ts`): each foot sets off a ring where it comes down, a hero leaves
  a wake drawn off downstream, with splashes and a sound of their own (`core/sounds/wade.ts`).
- **What grows in it** (`world/riverLife.ts`, `engine/looks/riverLife.ts`): bulrushes and sedge in beds, lily pads, on the GPU.
- **The fish** (`world/river/fish.ts`, `engine/looks/fish.ts`): trout, perch, dace and more, each with its own body and coat. What a shader places (fish, birds) has `frustumCulled` off, or the culls behind houses drop it.
  Where each holds goes by the party's clock and what it shies from is any hero in the water near it, worked out by each game,
  so nothing is sent. Their tails beat by a phase that's added up: a clock times a rate that changed jumped, which was the jitter.
- **It runs on past the palisade** (`riverComes`, `riverGoes`) to the hills at either end, seen from the towers and the arches.
- **It comes in and goes out by a water gate** (`world/places/waterGates.ts`, `WATER_GATES`): a wall with an arch and an iron
  grate, a pier either side, the palisade's logs stood on top of all three (`onWaterGate`).
- **The windmill** (`world/places/windmill.ts`, its plan `data/windmill.ts`): the sails are one mesh in the village's
  coordinates, turned by `engine/looks/sails.ts`. They cast no shadow: the shadow map would hold them still.
- **It's entered** (`data/houses/mill.ts`, a room with a `way` in its own door and no cottage; `world/houses/mill.ts`): the
  sails' shaft, the brake wheel, the great spur wheel and the stones turn together at the rates their teeth give.
- **The archers' range** (`data/practiceRange.ts`, `world/places/practiceRange.ts`) is by the west tower, its lane clear of every way.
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

## What the towers look out on

- `data/vistas.ts` (which tower sees what), `world/places/vistas.ts`, `world/vistas/` (one each: the lake, the keep, the mill
  farm, the aqueduct; `pile.ts` lays stone by stone, `land.ts` the hills, woods and hamlets round them all). From Kenneth:
  "Add mroe detail for the background stuff, that archer towers are looking at".
- The hills' fields and the mountains' rock and snow are drawn in one look (`engine/looks/distance.ts`), not modelled. All of it
  stands still in eight parts round the village, so a view draws the two or three before it; from the square, the hall and the
  palisade hide most.
