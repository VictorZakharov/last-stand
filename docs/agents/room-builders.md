# A room built in a worker

Every house's room is built in a worker (#1506): the tavern, the library, Odo's shop, the Homestead's living room and
Hall of Records, the Stone Chamber and the Guardian's Deep (`BUILT_APART` in `world/roomWorker.ts`). A worker has none
of the page: no DOM, no engine's bridge, no input, audio, UI, network or the game's state. So a room's builder
(`src/world/houses/<id>.ts`) builds its scene there and nothing more, and what the room does as it runs is made on the
page from what it left. Paths here are `src/`'s.

## What holds it

`npm run check:worker-imports` reads what each builder and each worker loads, following its imports (and its
`import.meta.glob`s: `roomBuild.worker.ts` globs every builder), and fails the PR checks on any module of the page that
an entry held in `scripts/workerImports/entries.mjs` reaches. Every builder is held. A module is the page's when its
code names `document` or `window` (an object's key named `window` isn't), or it sits in one of the page's places (the
renderer, input, audio, `state`, `events`, `net`, `ui`, the engine's bridge). `--entry src/world/houses/<id>.ts` lists
where an entry's imports first cross into the page.

## The way a room comes

- `world/roomWorker.ts`: as the hero nears a door a spare worker is started for each room of its house and told to
  load that room's builder ahead (`readyRoomWorker`, `takeSpare`). With one spare a door, the Homestead's living room
  took it and its Hall of Records' worker was started cold as the hold began: its modules' load made it the opening's
  long pole, and the house showed 2.1 s after the door on the lent 4080, 1.2 s with a spare each (main 1.4). As the door is held the worker is told to build (`apartSteps`), with what the page says a
  build reads (the plates plain or not, `Told` in `roomPack/carriers.ts`) and the stylesheet it links for its fonts
  (`roomPack/fonts.ts`: a sign lettered in a worker came out in a fallback face).
- `world/roomBuild.worker.ts`: runs the builder whole, then what's pure of its finish (`settled`): a room of the rooms'
  kit prepared (`roomPrepare.ts`: its wall sealed, sides and seats kept apart, the floor's contact shade, its still
  casters baked and still parts merged: on the page those were most of what the tavern cost, its seal 60 ms, its merge
  35); a laid room's still casters baked (`stillDone`, so the arena bakes it no more). It packs the room
  (`roomPack/pack.ts`) and hands it over, its buffers moved, not copied, its painted canvases as their pixels and the
  maps as their recipes.
- `world/roomPack/unpack.ts`: the page makes it again a slice of time a piece, each instance by its class's codec
  (`roomPack/codecs.ts`: the scene's classes through their own constructors, so each has this page's ids). Shared
  materials stay shared. **A closure can't cross**: the pack refuses one, naming where it's held. A part's test the
  wall reads (`Wall` crosses whole) is a key the page sets (`Passes`, `Wall.letPass`).
- `world/roomPack/carriers.ts`: a module's store that a build adds to (the tavern's table tops, the stools, the
  chess boards, the pages, the doors' glows, the War Table's flags, and in dev builds the Trials' rock and crystals
  and the Wardens' parts, for the lab) is the worker's alone. Each is read there as the build ends and kept again on
  the page. A builder that adds to a new store lists it here, or what it adds is lost on the page. Nothing says so
  when one is missed: the War Table's flags (`warTablePins.ts`) weren't listed as the Hall of Records moved to its
  worker, and its Crypt and Thornwood buttons stood one above the other in the map's middle until `lab village
  --only tableMarkersOverFlags` held them. A store the UI reads is easiest missed, as the room itself looks whole.
- `world/roomFinish.ts`: the page finishes it (`finishSteps`), from what its builder returned.
- **A house of two rooms** (the Homestead): `sceneSteps` in `world/houses.ts` begins every room's worker and what
  its life waits on (`beginApart`, `beginAhead`: the bust's sculpt) as the hold begins. One after the other, the
  second room's worker waited for the first room to be finished, 1.2 s more of the hold. Each room comes baked and
  merged (`stillDone`), and so does the house joined of them (`joinHouses` in `world/houseScene.ts`): baked again
  as one, the house's caster took in the rooms' casters, 9.8 MB held twice, and the page merged them again.
  Merged a room at a time, the house holds 0.6 MB more geometry than main's merged whole (65.4 MB to 64.9).
- **The curios come built** (`curiosBuilt.ts`): the Homestead's every piece and Odo's day's stock (the page tells
  the worker which, `curiosTold`) are built with the room, each hidden in a holder with its box, and taken up as the
  room is dressed (`takeCurio`). The Marble Bust alone is built on the page (`ON_PAGE` in `decorPieces.ts`): its
  head is the mage's, grown by the people's worker, and its stone parts are carved from it by a worker of its own
  (`bustAhead.ts`, `bustStone.worker.ts`), so the page builds it in steps (`buildPieceSteps`) and gives it its own copies of the
  stone (`ownStone` in `curiosBuilt.ts`: shared, the room's dispose kept them, 12 MB of buffers held after leaving).
  Odo's, when the day stocks it, is built so as his room finishes (`curioOnPageSteps`, his life's `finishing`), its
  head and stone begun ahead (his life's `ahead`): the shop built it whole as he came in, a piece of some 113 ms in
  the room's first frame (#1522). `roomsHeld` opens his shop on a day that stocks it (`dayWithBust`).
- **The library's plate is written in a worker** (`plateWrite.worker.ts`, `plateWorker.ts`): written on the page as
  the door was held, it was 87 to 94 ms, nearly all `measureText`. Where no worker can be had the page writes it.

## The hold, under a 144 Hz frame

The owner's bar: no piece of a hold over a 144 Hz frame (6.9 ms on the 4070 Ti). Each was found by
`npm run lab -- ui --states roomsHeld --cold --profile` (its longest stretches) and `--ab` (each house's longest
piece, all its pieces, the longest task, the hold and the worker's times; the meshes the engine took slowly, by name).
`--houses library` walks into that house alone: two minutes on a lent laptop, where every house takes ten.

- **Pieces of 4 ms** (`ROOM_SLICE_MS` in `game/rooms.ts`), the unpack reading the clock every 4 things
  (`READ_EVERY`: every 32, one slice ran to 9 ms), its pictures 3 ms of copies a task (`picturesOf`), let go by a
  message: one a timer's task, each waited the 4 ms a nested timer waits at the least, the Hall of Records' 182 ms.
- **The finish in steps** (`finishSteps` in `roomFinish.ts`): a hearth a step (`lightHearthSteps`), each side's ghost
  taken a step (`finishPreparedSteps`), the register's two pages written apart (`writeRegisterSteps`).
- **The wall sealed by time** (`Wall.sealing`, `SEAL_MS`): its parts sorted and its slices read a step each 3 ms; the
  Homestead's two rooms joined a step at a time (`joinRooms` a generator, `Wall.taking`): taken whole, the two walls
  and their hulls were most of a 12 ms piece.
- **Pictures painted once, kept by name** (`core/keptPictures.ts`): a curio's painting, the open books' pages, a
  shelf's spines. The worker is told which the page has (`Told.pictures`) and sends those as a name; one the page
  lacks crosses as pixels and is kept as it arrives. Crossed as pictures of their own, the Homestead held 13 MB more
  textures than main; now 1.8.
- **Shared shapes made once**: the hearths' coals (one lump, `fire.ts`) and the tankards' (`mugShape` in
  `entities/models/flask.ts`), marked shared so a room's dispose keeps them.
- **A node crosses by its own `matrix`, never its `matrixWorld`**: a mesh kept for a ray alone, frozen and placed by its
  `matrixWorld`, came out at the world's middle on the page. All 290 parts an arrow meets in the training yard (the sack,
  the posts, the barrels) did, and arrows flew through them (`yardCore.ts`, held by `tools/lab/test/yardCrosses.test.mjs`).
- **A store the page reads after its build is carried** (`roomPack/carriers.ts`): the shelves' books
  (`shelfBooks`), lost on the page, and the curios stood on them no longer hid the books under them (`lab decor`).
- **New meshes are written to the engine over frames** (`Draws.later` in `engine/draws.ts`): a hidden mesh's first
  records wait, 1.5 ms of them a frame (`LATER_MS`).
- **Pip is built with the tavern** (`finchPerch.ts`), his flight and song set going by its life
  (`finchFlight` in `hearthfinch.ts`, from `roomLives/tavern.ts`): they read the game's state and play sounds.
- **An opening is measured in the real game, not the lab alone**: `npm run stalls -- --scenario boot --cold-return
  --warm-behind --before @tools/stalls/walks/house.js --url "this?house=Ember%20%26%20Oak"` walks a production
  build's hero to the door in Chrome on a first visit and a return, and lists the game's marks of each phase from the
  click (`markRoom`, `roomMarks.ts`: on the browser's timeline, kept in production). The lab's `roomsHeld --cold`
  still has the GPU's programs and what the workers keep across visits, plays no hold and runs the dev server: it read
  the tavern 0.94 s from the press while a first visit's bar stood 2.47 s in Chrome, 1.78 s of it Bertram's head and
  face sculpted as he was first seated (the owner: "its easily between 2 and 3 sec total time for the tavern"). Each
  of the three's heads is grown as the hero nears his door now (`grownAhead` in `entities/models/person/puttingOn.ts`),
  and put on as he's seated, before his room shows.
- **A room is begun in its worker as he stands at its door** (`roomAtDoor` in `game/roomsAhead.ts`, from
  `game/village.ts`: its E prompt shown), nothing of it on the page till the hold takes it up; walked off past
  `LET_GO_FAR` first, its worker is stopped (`letGoApart` in `world/roomWorker.ts`). Begun at the press, the
  worker's 0.35 to 0.95 s and the rest ran past the 0.9 s hold, and the bar showed 0.5 to 1 s after it (from the
  owner, of #1523: "it should be instant after I finish holding"; their choice of where: at the door's E prompt).
  `roomsHeld` holds each door by E the hold's time by the browser's clock, from the frame he reaches its prompt.
  Asked of `G.arena.roomBuild`, whether it was built began its build on the page, whose worker waited for a hold to
  step it: `roomIsBuilt` asks. Once built, a hold hands its meshes over and seats its folk at its own budget each
  (`WHILE_HELD`'s 4 ms: at 2 ms, Hollis was seated 0.19 s and the Homestead handed over 0.27 s past the hold).
- **Nothing of a house is loaded on the walk to its door, only at its hold** (from the owner, after a walk up
  slower than main's: "Load at the hold"). Loaded as he came within 12 m of its door (#1523's first pushes: its
  build, hand-over and folk stepped on the page, the nearest door's alone), a house showed 43 to 69 ms past the hold
  with no bar, but its walk up had frames over a 144 Hz frame where main had none (from play: "fps drop below 100 as
  user is approaching every building"). Its share of each frame held to what the frame left (2 ms, a step's overrun
  paid back after), the 4080 still read 2 to 5 frames over against main's 0 and the longest 12 to 21 ms against 4 to 6:
  a step takes a piece, a seat or a mesh whole whatever's left of its share. Off the page there's nothing to pay:
  each house's worker is readied within `WORKER_NEAR` (`roomsNear`, as on main) and its room begun in it at the E
  prompt (`roomAtDoor`, above). `lab walkup` reads the walk up alone, in seconds a house (its frames by their parts,
  the slowest mesh written or handed over named), and what it found shortens the hold's opening too: Hollis's rounds
  planned by an A* to each shelf (23 ms: one flood fill now, `reachFrom` in `scholarRounds.ts`), Bertram's dress and
  its cloth (48 ms, gone with the clothes the game built him), what a room's folk seat after its meshes were listed (the bust, met by the engine in a frame: listed
  again, `stale`), and the Homestead's still shadow caster, 627,891 vertices handed to the engine whole (26 to 30 ms
  of one frame): a room's casters are cut into runs of `CASTER_MOST` (`shadowBake.ts`, the village's and the
  battlegrounds' kept whole). On the 4080 the walk up reads as main's (the library 40 frames over to main's 42, the
  lobby's own building behind it; the rest none), and past the hold (`roomsHeld --cold`): the library 171 ms (main
  419), Odo's 58 (199), Ember & Oak 52 (194), the Homestead 660 (701) under its bar, its worker 0.9 s of it.
- **A room's bar comes up only past `ROOM_BAR_AFTER`** (200 ms, `barLater` in `game/rooms.ts`): one made ready
  within it is walked into with no bar. Brought up at once, the bar glided in and stood full 0.25 s at least for a
  room the hold had all but readied. With both, on the lent 4080 held by E (`lab ui --states roomsHeld --cold`):
  Odo's 66 ms past the hold, Ember & Oak 44, the library 82, the Homestead 67 (begun near its door, below), all with
  no bar (main's, the same run: 201, 194, 524, 471). Begun at its prompt, the Homestead was 381 to 428 ms, its worker
  some 0.6 s of the hold and its 65 MB handed over after.
- **A way in is taken only where he still stands** (`stillAsked` in `game/rooms.ts`: in the lobby, in the room he
  asked from, within `ASKED_MOVED_MOST` of where he asked): one waited for (the rooms' warm-up, its room's
  build) put him in the library after he'd left it and walked to Odo's door (`roomsHeld --cold`).
- **The demo's chair field is held by no spot on the square** (`nearDoors` in `game/roomsAhead.ts`): it has no door, and
  its address leads from beside the fountain, so once visited its 10,000 chairs were kept for as long as he stood
  within 10 m of there (`lab ui --states roomsAhead` waits for every room to be let go).
- **A house walked to to go in is built on the way** (`roomWhileGoing` in `game/roomsAhead.ts`, from
  `game/village.ts`): a click on its name on the village's map, or on its door from afar, steps its build each frame
  of the walk as a held door does, and keeps it held. Begun as he reached the door, a map's way in was the whole
  opening after the walk (#1522).
  Its folk are seated on the way too, once it's handed over (`seatSome`, `folkOf` in `game/roomsAhead.ts`): one
  seating a room, which the bar takes up where it stood; under the bar, the library's Hollis was 0.3 s of it.
  In real Chrome on the 4080 a map's way in shows each house's bar 0.10 to 0.14 s (main 0.65 to 1.3 s), the
  Homestead's none.
- **Each piece is named by its build's stages** (`pieceIn`, `pieceNamed.ts`; `PIECES_NAMED` in `houses.ts`):
  `roomsHeld` says each piece of 5 ms or more by the stages it ran in. The profile reads whole frames, and the
  library's piece of 8 ms (#1522) was found to be the first slice of its unpacking, after its pictures.
  Dev builds keep the slowest thing of each kind an unpack made (`UNPACK_SLOWEST`), said by `roomsHeld`: a
  container's values were walked by a closure each, now none; the library's piece left is one material of 0.4 to
  5.4 ms, run to run.
- **The opening by its phases** (`OPENING_TIMED` in `game/rooms.ts`, `FINISH_TIMED` in `houses.ts`, said by
  `roomsHeld`): the room built (its waits on the workers and pictures, each), its folk seated, handed over, compiled
  and the bar held full, which is 100 ms now (`ROOM_FULL`: 300, a fifth of a small house's opening). On the 4080 the
  tavern is faster than main's, 0.94 s to 1.88: main's builds the room in 0.22 s and then takes 1.65 s more, its
  keeper seated and its bar; the others' workers wait 0.33 to 0.69 s where main's built the room on the page in 0.33
  to 0.93 s, in hitches.
- **What's left**: the library's and the tavern's folk take 0.35 to 0.4 s, seated in 4 ms slices a frame each; a long task of the game's own
  frame (the hero's animation, the heroes built behind the lobby) may fall in one on a loaded PC: read the profile
  before taking it for the room's.

## What a builder returns

- **Built** (`built` in `rooms.ts`): a room of the rooms' kit (`Build b`), what it adds to its `Room`, and what its life
  is made from. The page runs its life (`life` in `world/roomLives/<id>.ts`, found by the folder) and then `finish`:
  its walls sealed and cut away as ghosts (`roomGhosts.ts`), its candles' flames, the motes of dust, its hearths lit
  (`lightHearths`, each fire's updater put where it stood among the room's, `HearthFire.updaterAt`, so they run in the
  order they did). The life is made in the piece the builder ended with and the room finished in the next, as the
  builder did itself: the lab reseeds its random numbers each frame, and the tavern's keeper made a piece later began
  his day a frame later, every line of `lab tavern --ab` a little off main's.
- **Laid** (`laid` in `rooms.ts`): a room that builds none of the kit's, its whole `Room` left to its life (`LaidLife`
  in roomFinish.ts). The Trials' islands are laid (`buildIsland` in `houses/trials.ts` returns `IslandLaid`: their wall,
  relief, slices' cuts as data, lights and the parts that move), and `liveIsland` (`world/trials/islandLive.ts`) makes
  the room: the chamber's waking, the stone (`liveStone`), the cavern's glass and glints (`liveCavern`), the fall
  (`liveFall`), the lights, the motes, the tunnel's zoom and what's seen round it, their updaters pushed in the order
  the old builder pushed them.

**What moves is found by name.** A builder lays the geometry and names the nodes and materials that move (`fall n`,
`water glints n`, `cavern crystal glass`, `floor crystals glow`, `vortex gas`, `stone glow`, the trophies' parts, the
medallion's...); the life finds them by name and makes the closures. A part the life moves is kept out of the merge
by its builder (`noMerge`, `moving`, as `markWake` does for the chamber's), or it's merged away before the page sees it.

## The kits, apart from what reaches the page

Each module a builder loads that also held what runs on the page was split by purpose, the old module re-exporting the
kit's names so its other importers are unchanged; a builder imports the kit:

- `core/canvasMaker.ts`: the canvases every drawn picture takes (`canvasOf` in `core/textures.ts`): the page's own,
  set as it boots by `core/pageCanvas.ts`, `main.ts`'s first import, so nothing is drawn before it; else an
  `OffscreenCanvas`. Its type stays `HTMLCanvasElement`: what a room draws asks nothing an offscreen one lacks.
- `core/effectGlow.ts`: `nearGlow` and `additive`, apart from the material kit (`core/materials.ts` reads the page's
  preferences).
- `core/seeThroughMarks.ts`: a material's thinning as it's marked and merged, apart from `core/seeThrough.ts`, which is
  tuned as the game runs.
- `entities/models/coin.ts`: Odo's coin, apart from his model.
- `world/cryptKit.ts`: the crypt's environment's colours, which the rooms are lit by, and its banners' cloth.
- `world/propKit.ts`: the arena's radius, boxes with their UVs in metres, instances placed, `staticShadow`, `Updater`.
- `world/rockGeo.ts`: `boxUVs` and `boulderGeo`, apart from `world/props.ts`.
- `world/seatKit.ts`: what a seat is, how each kind is made and where its top stands, apart from `world/seats.ts`.
- `world/shadowBake.ts`: the still casters baked (`bakeStaticShadows`), apart from `world/props.ts`.
- `world/shopSpots.ts`: the spots Odo's curios stand on, apart from `world/shopDecor.ts`, which stocks them on the page.
- Built apart from what runs: `homeLoft.ts` and `homeLoftLive.ts`, `knownLands.ts` and `knownLandsLive.ts`, a trophy's
  model and its life (`trophies/lives/`), the Waking Stone (`trials/stoneBuild.ts`, `trials/stone.ts`) and the
  chamber's waking parts (`trials/chamberParts.ts`, `trials/chamberWake.ts`).

## A new house, or a builder changed

A new house's builder is built in the worker once it's in `BUILT_APART` and held in `entries.mjs`. Whatever it reaches
of the page is split out by purpose (never stubbed), and what it does as it runs goes to its life. Read its room
against main's: `lab houses --ab` (the village's houses) or its house's own command (`lab trials`, `lab trialtunnel`,
`lab chamberwake` for the Trials), and `lab ui --states roomsHeld --cold` for its door's held time and longest frame.
