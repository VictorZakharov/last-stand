# `src/entities/models/person`

The village's folk, Brother Hollis, Bertram and Odo, from their own numbers. **Each has one head**, grown for him by
Bulwark's people module (`src/engine/pkg-people/`, a wasm of its own that a worker loads and the page never does) from
two files in `people/`: the head everyone shares and his own. It's grown off the page in up to three finenesses (near,
middle, far: `finenesses` in `growing.ts`), `far` as the hero nears or walks to his house and the finer ones once he's
inside. The module's code and shader are Bulwark's, private: only a person's numbers are here.

**Never build one of them a head of the game's own again**, to show while his comes, for a slow device or for the lab.
Till #1724 each had one (a light head, its hair, beard, moustache, brows, skin and mouth in fifteen files), and it was
only ever seen by the lab's checks: his own takes 0.1 to 0.5 s and was on before every door opened. Half an hour went on
the light one's lips with a finished PR waiting (from the owner: "why are we using the old head? we dont need it", "the
new head loads in 0.1s from afar", "its very important we dont waste time like that").

**A man with no head on isn't shown** (`Worn` hides him as he's built and shows him as it's put on), and his door waits
for it (`beforeShown` in `puttingOn.ts`): 8 s at most (`HELD_MOST`), then his room opens without him and he comes as it's
ready. One that fails is asked for again three times, 15 s apart. A device that refuses its shaders never shows him: his
talk still opens. `lab folkheads --slow late|refused` holds all of it.

Each head comes with a body and clothes made for him (`BODIES` in `growing.ts`, a `.dress.bin` each), moved by the
game's own rig (`dressed.ts`), and what he was built with is hidden. A pair of files is one package's: never a head from
one with a body from another, and his throat is joined to his own head as they're grown (`meet` in `grow.worker.ts`).
**Say which body a picture shows**: Hollis's was in the PR for two days in his old one while his new one waited, and he
was called right (the owner: "we spent 10 hours to rework his body and he still looks like this ?").

The rules across the game are the [root AGENTS.md](../../../../AGENTS.md).

| File | What it is |
| --- | --- |
| `hollisCoat.json`, `coat.ts` | His coat's left half row by row, its pleats, and the surface read between them |
| `growing.ts`, `grow.worker.ts` | A head asked for, and in which finenesses at which level; grown in its worker |
| `headSpot.ts` | Where on his head's joint it goes, how large, and the two joints his pose turns his eyes by: made with his body |
| `who.ts` | Who has a grown head and where he's met; the models import this, never `growing.ts` |
| `pieces.ts` | A large mesh in several, each handed to the engine in a frame of its own |
| `puttingOn.ts` | A head made ready as the hero nears, and put on as its man is seated: two lines in each room's life |
| `dressed.ts`, `twists.ts` | A body in its clothes moved as the rig stands: arms and legs bent to where the rig's hands and feet are, fingers, what hangs swung as cloth; a forearm's turn shared along it |
| `realHead.ts` | The head on his joints: its shader, its skin bent at the neck and tucked inside his collar, his hair cut under his hat |
| `collar.ts` | What his neck is tucked into, read as points close along its cloth |
| `worn.ts` | His head once it's on him, and the expression it shows: what he says (`audio/lips.ts`) and his look (`data/moods.ts`): what he's saying, else what he's at (`restsAs`), else plain. How his face goes from one look to the next, speaks through it and blinks is Bulwark's (`ActingFace` in its people module): here are only who he is (`OWN`: his lids and brows at rest, how quick his face is) and which mood is asked for |
| `laid.ts` | A piece of cloth's edges brought onto another's surface (his hood on his coat) |

## Where it came from

- sdf-harness, the owner's own private repo: the people were made and `hollisCoat.json` was measured there.
- Bulwark, the owner's own private engine: the people module in `src/engine/pkg-people/`, as it's built. Its source and
  the harness's stay private: here go a person's own numbers (`people/`) and the built module, as the owner said on
  2026-12-24. **Nothing more of either may be published here without the owner's yes**, asked for by name.
- Google's GNM head model (Apache 2.0) and MakeHuman (CC0) are what he was measured on. Each data file says so in its
  `sources`, the two packed ones in their header too: keep that field when a file is trimmed or made again (it was
  dropped once). GNM's licence goes with the game, `public/licenses/gnm.txt`: its terms ask for that.

## Gotchas

- **A dressed man's head hangs from his own body's head, not from the rig's joint**: what reads his head on the screen
  reads `worn.real.root` (his hat is moved there too). The rig's joint is where it was, and is still what's followed.
- **What the game hangs on him needs a place on his own body too**: Bertram's bar cloth, tucked where his built apron
  was, was inside the new one's leather and showed as a white shard at his hip. It hangs by `TUCKED` in `keeper.ts` now,
  one place a body, and `lab tavern --film setOff` films him putting it there.
- **A dressed man's head is made smaller than he was made with** (`HEADS` in `dressed.ts`: Bertram 0.88, Odo 0.94; the
  owner, of the first sheets: "heads too big right ?"). Each was right for his height, and too big over his shoulders.
- **A mouth is judged from where the talk's camera stands**, a little above him and to one side, never from straight
  ahead: his upper lip hid his teeth there and his lower lip all of that row but one at the far corner, which the
  tavern's lamp lit alone (the owner: "and he has no teeth ?"). An open mouth lifts its lip, and the lower side teeth
  take the gums' red, both in Bulwark (`BARED` in its `people/acting.rs`, `ASIDE` in `mouth.rs`): shaded dark instead
  they were a black hole beside his tongue. Look with
  `npm run talk -- --faces --sound aa` and `--say`, and in the engine with `lab people --acting` (`-vowels`).
- **What hangs on him swings at any distance in his room** (`HANGS.near` in `dressed.ts`): his module goes between its two
  shapes in one frame, 14 cm at the median and 29 at most on Bertram's walk to his board, so nothing may switch it as he
  walks. It costs some 0.2 ms of the page's time a frame while he's in the room.
- **What hangs has hung before he's seen** (`HANGS_FIRST` in `dressed.ts`): the engine lets a cloth down over its first
  half second, and walked in on, Hollis had a corner of his coat over his table for that long. Its first 60 frames are
  stepped as he's put on, up to 4 ms of them a frame.
- **A hand laid on his lap is laid on the cloth he's seen in** (`overLap`, `lapCloth.ts`): its points as last drawn, 0.1 ms
  a frame. The clothes he was built with hang on under it hidden, where they were made: Hollis's hands were laid by
  those, so one jerked 40 degrees in a frame, and by nothing his left hand was in his coat to its cuff each time he got
  up, which no reading found till the clip was looked at (`tools/lab/page/scholarPalms.ts` holds it now). Never read a
  hidden piece for anything he's seen to do.
- **He's stepped once a frame, never twice** (`worn.frame`): on his way to his board Bertram's own pose stepped him and
  `chessVisit.ts` did again, and he blinked and his apron swung at double speed. `lab folkheads --chess` counts it.
- **What's still wrong with the bodies** is the harness's to mend, never to be tuned here: no throat shows at Bertram's
  neck, Odo's belly is flat over his belt, his apron stiff, a step where a sleeve meets a shirt, fingers splayed.

- His shoulders are 178 mm out from his middle, not the skeleton's 230 (`scholar.ts`): at 230 his sleeves stood 6 cm off
  his coat's sides, which no cut of the cloth could hide.
- He looks kind. Bowed, his brows slope to his nose and he glowers whatever his brows do (raised 4 to 5 times as far, it
  hardly showed): so at his table his head goes 14 degrees less down than the page asks, his eyes the rest (`HEAD_DOWN`
  in `scholar.ts`, from the owner by pictures). Look at him from a standing hero's height too: more bowed, all that
  showed was the top of his head. His lids come down with his eyes (`lowered` in `worn.ts`): his shader turns the eyes 9
  degrees down at most, and held open over them he glared at whoever stood before his table.
- **See him in a build as it's served, not only in the lab**: `tools/stalls/walks/house.js` walks into his house in any
  build and reads its marks (grown, on, ready); `&then=Ember %26 Oak;Odo's Wares` goes on to the others' in the same
  visit. What only it showed: asked for once, as the room was seated, he kept what the level of that moment gave him for
  the whole visit.
- **He's asked for as his house is approached, never sooner** (`puttingOn.ts`; from the owner: "0.5sec tops", "5-6sec for
  3 heads is a long time"). What made it slow before: one monolithic shader (`people_look`) compiled sequentially in 5
  to 6 s, `-Os` WASM growing 2–4x slower, and eager village-wide preloading. Now each shader group (`1` skin, `4` hair,
  `7` eye + frame, `10` lens via `people_look_of`) has its own module so WebGPU compiles only the groups a villager needs
  in parallel (~1 s total), `grownAhead` grows `far` alone (~0.06–0.17 s, 4–5 MB) when nearing or walking to his door
  (`roomsNear`, `roomWhileGoing`), and `middle`/`near` grow only once inside his room. The worker stays open for 15 s
  (`KEPT_IDLE`) across adjacent house visits (42 MB after a `near` head), then shuts down.
- **The harness makes him lighter and faster, not this folder** (from the owner: "we should let SDF harness optimize the
  asset, not here"), and Bulwark holds what grows him.
- **The base every head shares is opened once and read by each fineness grown**: a buffer of it sent to the page with one
  (`follow`) would leave the next without it: the module hands out a copy.
- **The foot of his neck is the module's to say** (`foot` of a grown person: the same points at every level). Read here
  from a coarser skin's triangles it had breaks of that skin's own in it.
- **His neck ends inside his collar, never cut at it** (`tuck` in `realHead.ts`): his skin whole came through the coat at
  the shoulders; cut where it met the cloth, the edge was a row of teeth; and tucked, the harness's own ragged foot still
  showed as he looked up. So it's drawn in under the collar's edge, its foot carried 6 cm down inside, and what the
  collar holds goes with his neck's joint, as the collar's edge does: shared between his chest and head by the
  harness's own weights, the foot rose 33 mm out of the collar as he looked up, and his nape came through its back as
  he bowed. Look at him from above and behind (level with him, the collar hides it), talked to and reading.
  `lab scholar --grown` reads the foot, and his skin against the collar all round, in each.
- **The lab's pages grow him in `far` alone** (`GROWING.finest`) and wait for it at his door however long it takes, so
  every run draws the same man: the finer ones' own time would say on which of a command's frames he changed. A command
  that looks at him close asks for them (`wearGrown.ts`, `grownOn` in `scholarGrown.ts`, in `tools/lab/page`; `--finest`
  where it films).
- **Very low, a phone, a tablet and a Mac grow `far` alone**, whatever its level: some 70,000 triangles and 5 MB each. It
  took the place of a head built by hand for them, which no work would have brought as near (from the owner: "can we
  get hollis' lighter head looking more like the full quality one? without spending 10 hours on it"): close up beside
  `near`'s 400,000 it looks almost the same. `lab scholar --grown` and `lab folkheads` picture them all from the same
  cameras. In all three each is some 50 MB of geometry, and 21 of skin maps.
- **A new person of the harness's**: his file in `people/`, a line in `Who` and `MET` (`growing.ts`) and in `FILES`
  (`grow.worker.ts`), a `Worn` where he's built (his joints, his collar's cloth, a hat's pieces and
  what hair it holds), a `headSpot` on his head's joint with his head's size for his body, and a `PuttingOn` in his
  room's life. He's set by his spectacles, or by his eyes where he wears none (`placeOf`).
- **A head is sized to its body** (`KEEPER_HEAD_SIZE` in `data/tavern.ts`, `HEAD_SIZE` in `merchant.ts`; from play:
  "odo's and bertram's heads are too small for their bodies"). Their shoulders are the heroes', 46 cm from joint to
  joint under full sleeves (Hollis's are 36), and a head of a man's own size looked a boy's on them. His
  `headSpot` carries the size, and his head and his hat follow it. A larger jaw needs
  more neck: Bertram's was 7.5 cm and his jaw went 13 mm into his neckerchief as he looked down. `lab folkheads`
  pictures each whole, reads his shoulders in his head's heights, and `--sizes 1.1,1.2` shows him in others.
- **Odo's hat goes round his head** (`SEATED` in `odoHat.ts`; from play: "hat is floating"): as first shaped it stood
  on the top 4 cm of his skull, 63 mm over his eyes, with air all round it. Its brim's inner edge goes round his brow
  and the back of his skull, tipped back so it clears his eyes. `hatHolds` says which hair is inside it or over its
  brim, which isn't grown: it came through the felt. `lab folkheads` reads the air under the brim, his skin through it and the room over his head.
- **What hangs on him lies on the chair itself** (`seatOf` in `coatCloth.ts`, `seatUnder` in `world/chessVisit.ts`): a
  seat guessed under Hollis's root was 30 cm ahead of the chair he was backing into, came up inside his coat's tails and
  threw them past his hip in spikes for a quarter of a second as he sat, with any build of the cloth.
- **A collar is read along its cloth, not at its corners** (`collar.ts`): Odo's neckcloth has 40 corners a turn where the
  edge is read 48 ways round, and the ways between had none, which drew holes in his neck.
- **A neck that ends over its collar is eased from over its end** (`tuck`): Odo's stopped 25 mm above his neckcloth, and
  went into it as a tube with a ledge round it. `lab folkheads` reads both necks as they look about.
- **A person file's skin has one open edge, the foot of the neck** (`tools/lab/page/skinHoles.ts`): three newer files had
  a triangle missing on each side of the nape, over the collar, and every other check passed them. `lab folkheads` and
  `lab scholar --grown` fail on any other open edge, in every fineness; look at the back of the neck too.
- **He's put on in `far`, and `middle` and `near` come after it** (`SOONEST_FIRST` in `puttingOn.ts`), a few tenths of a
  second later where the hero is at his door. His picture in the guide waits for `middle` (`DRAWN` in `growing.ts`).
  Medium and Low never grow `near`. Which one shows goes by how large he's drawn (`SHOWN_FROM` in
  `realHead.ts`), a tenth larger before he goes back to a finer one, so he never flips on a line.
- **Whatever poses him steps his head too** (`worn.frame`): it blinks him, and shows the head he's seen as. His day's work
  does it, but at his chess board that stops and `world/chessVisit.ts` poses him: Bertram and Odo never blinked there, and
  stayed in the head they left work in (Odo in `far`, across the board). `lab folkheads --chess` holds both.
- **Per-group shaders compile in parallel, and no loading bar waits for them** (`shadersReady` in `realHead.ts`,
  `pipelinesBeside` in `src/engine/pipelinesAside.ts`): skin, hair, eye+frame and lens each have their own `RustShader`
  (`people_look_of(group)`), compiling side by side on WebGPU in ~1 s total (vs 5–6 s for one monolithic shader), and
  only the groups a character uses are compiled (Bertram and Odo skip `lens`). A triangle per group (`sampleOf`) asks
  for them; a new kind or look group goes in `KIND` and `MET`.
- **He's put on once it can all be drawn, however long that takes, and never where the device refuses it**
  (`shadersReady`): it gave up after 15 s and put him on all the same, so a device slower than that had Bertram at his
  bar with no head till it was done.
- **A change of fineness is read where it happens** (`tools/lab/page/scholarChanges.ts`, in `lab scholar --grown`): his
  head in both at its size there, how much brighter it turns and how far apart the two are, pictured side by side.
- **The harness's shader may have no `switch`** (`check:standards` fails one: an Apple GPU draws it many times slower).
  Asked for there, not edited here.
- **A head is handed to the engine before it's in the scene** (`realHead.ts`'s `add`, `Ahead.handOver`): each piece over
  1 MB, a shape or a picture, in a turn of its own (`turnsOf` in `engine/ahead.ts`). In the scene first, a frame's own
  walk met a piece and handed all of it over at once: the page stood still 146 ms on the owner's PC, 249 on the 4080.
  `lab scholar --grown` fails past 60 ms more than a frame takes.
