# The castle studio

Highwarden pictured with its folk at their work: the engine and one of its places alone on a page, no game booted: the ward
with the keep's roof, or inside the keep its two lower floors (`--keep`), its second floor (`--high`) or its cellars (`--cellars`). A run takes about a minute on a machine with no GPU (WebGL2 in software), most of it the folk's heads.

```bash
npm run castle                                       # the ward from above, from the arch and from over its walls
npm run castle -- smith carrier recruit              # some of its folk, wherever their round has them
npm run castle -- castellan-face castellan-side      # close on one of them (also -back)
npm run castle -- --keep top hall kitchen hound      # the keep's inside
npm run castle -- --keep hallpass --hour 21.9995 --clock --at 0 --film 22 --hero 0,0 # last cup and curfew
npm run castle -- --keep greatflight --hour 20.9995 --clock --at 26 --film 23 --hero 0,13 # Nell on the great stair
npm run castle -- --keep motion gallery 60hz         # heel, toe, skirt and a visitor on each flight
npm run castle -- --keep motion shifts               # all six workers through the staffed hall doors
npm run castle -- motion shifts                      # simultaneous curfew and dawn with a blocked front stair
npm run castle -- --keep topup stairs bridge ridersroom page-up  # its first floor
npm run castle -- --high top library solar chamber   # its second floor
npm run castle -- --cellars top vault well gaoler    # its cellars
npm run castle -- rooftop roofturret roofbeacon      # its roof, walked on
npm run castle -- maps                               # the minimap's maps alone, painted in seconds (ward, keep, high, cellars)
npm run castle -- maps sheets                        # its large map (M) as each of them has it
npm run castle -- motion                             # measure the tools, shield contacts and full patrols
npm run castle -- delivery 30hz                      # cart, receiving crew, clerks and cellar hoist
npm run castle -- delivery 24hz lead                 # rope length and clearance from the writing board, both journeys
npm run castle -- delivery 24hz cellar               # boot spacing on the household stair at dawn and closing
npm run castle -- delivery 60hz cellar               # both lifts, shelf handoffs and the walk past the racks
npm run castle -- yardshift 60hz                     # last delivery, keep door, seven treads and dawn return
npm run castle -- freight 60hz                       # leather, hooves, cart, rollers and the water crossing
npm run castle -- porters attachments                # tag fasteners, seals, slings and the rolling radius alone
npm run castle -- cartwalk --at 0 --film 52 --hour 10 --clock --hero 0,13 # from the gate to the receiving yard
npm run castle -- waylead --at 0 --film 9 --hour 10.0125 --clock --hero 0,13 # belt, lead and hitch from the front
npm run castle -- visitor --at 0 --film 8.5           # hero crosses in front of the inner sentry
npm run castle -- workshop 30hz water                 # kitchen, stable, forge, break and return
npm run castle -- harness --hour 10.0175 --clock --at 0.45 --film 6.5 --hero 0,13 # check the strap
npm run castle -- harnessover --hour 10.088 --clock --at 1.1 --film 7.6 --hero 0,13 # watch both fists
npm run castle -- porters 60hz                       # both sets of grips, lid, wheels, stair, gate, feet and elbows
npm run castle -- porters 30hz tailoring             # hem clearance on the walking cast
npm run castle -- loadrun --at 56 --film 28 --hour 10 --clock --hero 0,13 # the two-person lift
npm run castle -- weighboard --hour 10.04 --clock --at 0 --film 6 --hero 0,13 # tally the frayed sack
npm run castle -- weighboard --hour 10.073333333 --clock --at 0 --film 6 --hero 0,13 # reject broken wax
npm run castle -- --cellars binrun --hour 10 --clock --at 100 --film 20 # chest to cellar
npm run castle -- --cellars call --hour 10.12333333 --clock --film 19 # dispatch and first crate
npm run castle -- --keep bramorders --at 57 --hour 10.15 --film 27 # park the sword, sign, collect
npm run castle -- --keep rearm --hour 9.59 --clock --film 16 # the two handover hooks
npm run castle -- --keep kitchenrun --clock --hour 10.129166667 --at 1 --film 19 # same chest to pantry
npm run castle -- workshop 30hz kitchen              # dough, cuffs, palm beside face and stew
npm run castle -- workshop 30hz closing              # put away the hot tools and shears, recover them at dawn
npm run castle -- workshop 60hz break                # the gate keys, sword and water yoke across supper
npm run castle -- workshop 30hz redraw               # second camera, same boot, wrist and head positions
npm run castle -- yokerack --hour 17.497916667 --clock --at 64.9 --film 8 --hero 0,13 # set down empty pails
npm run castle -- yokerack --hour 17.9995 --clock --at 32.85 --film 9.5 --hero 0,13 # pick them up again
npm run castle -- armour                             # Bram alone through the three passes, fittings and walk
npm run castle -- chancery                           # Isolde at her desk, interrupted at four different tasks
npm run castle -- passroad --at 17 --film 5 --hero 0,13 # tracing the northern road from the map side
npm run castle -- grooming                           # Tobin with both horses, without the rest of the ward
npm run castle -- grooming 60hz                      # fingers and cuffs at the bin, grain on the palm
npm run castle -- chestnutfeed --at 30.68 --film 6.4 --hero 0,13 --tag oats
npm run castle -- hawking                            # Wren, both flights, a change of perch and night at the mews
npm run castle -- hawking 60hz                       # bag rim and straps, palm contact from pickup to peck
npm run castle -- peregrine --at 11 --film 20 --hero 0,13  # follow Needle off the glove and back
npm run castle -- service                            # both pages, two cups, the return visit and the gallery shelf
npm run castle -- workshop gardener                  # wrist, tool and foot motion without building the ward (also carrier, cook, gateSergeant, smith)
npm run castle -- workshop 60hz drill                # both recruits, ten contacts, both wrists and every blade edge
npm run castle -- workshop 60hz watch                # the relief alone, both ways on the stone stairs (24hz, 30hz or 60hz)
npm run castle -- workshop 24hz halt                 # interrupt both guards on the stair and check both feet through the restart
npm run castle -- workshop 24hz halt5                # choose the blocking step from halt1 (top) to halt7 (bottom)
npm run castle -- workshop 60hz carrier              # both grips, bucket openings, the two pours and their landing
npm run castle -- watertrip --at 0 --film 46 --hero 0,13 --size 640,400  # turn clear of the well and walk to the trough
npm run castle -- workshop 30hz gate                 # the ordinary watch, both grips and returns to the belt
npm run castle -- gatekeys --at 28.5 --film 8.5 --hero 0,13
npm run castle -- token --at 7 --film 8 --hero 0,13
npm run castle -- pailrim@7.5 pails@8 wash@34 washside@37  # filling at the well and tipping into the trough
npm run castle -- stride --at 49 --film 5 --hero 0,13 --size 640,400  # side view on level ground
npm run castle -- grey@2 grey@10 chestnut@33 chestnut@37 --tag visit  # several moments on one boot
npm run castle -- exchange --at 43 --film 56 --hero 0,13  # follow the relief from the inner gate to the door and back
npm run castle -- relief --hour 1.9995 --clock --at 0.5 --film 26 --hero 0,13 --size 640,400 --tag passage  # night watch at two
npm run castle -- staffstairs --hour 22.9995 --clock --at 18 --film 13 --hero 0,13 --size 640,400 --tag curfew  # Isolde heads in
npm run castle -- staffstairs --hour 6.4995 --clock --at 0.3 --film 13 --hero 0,13 --size 640,400 --tag dawn    # back to work
npm run castle -- staffside --hour 6.4995 --clock --at 1 --film 10 --hero 0,13 --tag hem  # boots and dress
npm run castle -- staffstairs --hour 17.9995 --clock --at 55 --film 16 --hero 0,13 --tag shift  # receiving crew
npm run castle -- --keep motion                      # the kitchen, sword, linen, pitcher, rounds and floor cut
npm run castle -- --keep dough --film 25 --hero 0,0 --size 640,400 --tag loaf   # the whole stop at the bench
npm run castle -- --keep doughhooks --at 9 --film 7 --hero 0,0 --size 640,400 --tag roller  # lift and return
npm run castle -- --keep kettle --at 26 --film 17 --hero 0,0 --size 640,400 --tag broth  # the stop at the hearth
npm run castle -- --keep ledger --at 0 --film 29 --hero 0,0 --size 640,400 --tag register  # copy, dip, read and turn the page
npm run castle -- --keep windowpen --at 30.8 --film 12 --hero 0,0 --size 640,400 --tag nib  # inspect the nib
npm run castle -- --keep spine --at 48 --film 6.5 --hero 0,0 --size 640,400 --tag volume  # pull and replace the book
npm run castle -- --keep sorting --at 43 --film 17 --hero 0,0 --size 640,400 --tag aisle  # walk around the sorting table
npm run castle -- --keep benchway --at 22.7 --film 8 --hero 0,0 --size 640,400 --tag corner
npm run castle -- --keep westwalk --at 16 --film 13 --hero 0,0 --size 640,400 --tag gallery
npm run castle -- --keep blade --at 0 --film 27 --hero 0,0 --size 640,400 --tag oil
npm run castle -- --keep hookwall --at 27 --film 7 --hero 0,0 --size 640,400 --tag count
npm run castle -- --keep hooks --at 32.7 --film 6 --hero 0,0 --size 640,400 --tag tang
npm run castle -- --keep coals --at 38 --film 12 --hero 0,0 --size 640,400 --tag warm
npm run castle -- --keep hooks --at 50 --film 7 --hero 0,0 --size 640,400 --tag balance
npm run castle -- --keep linen --film 23 --hero 4,4 --size 640,400 --tag fold  # from the loose hem to a pinned bundle
npm run castle -- --keep linen --at 72 --film 17.5 --hero 0,0 --size 640,400 --tag return  # her next round
npm run castle -- --keep linen --talk housekeeper@pin:0.22:1.5 --at 17 --film 10 --hero 4,4  # stop just before pickup
npm run castle -- check                              # the ward and the keep walked and looked over for faults (--keep, --high, --cellars: that one)
npm run castle -- --keep culls                       # what no doorway shows left out, held to the frame drawn whole (--high, --cellars)
npm run castle -- culls                              # the same of what the ward's walls hide
npm run castle -- fewer garden roses                 # fewer triangles beside all of them, and how far apart
npm run castle -- pieces anvil "feed trough" design:masterBed --tag feed  # props alone, on one sheet, by name
npm run castle -- count well                         # triangles, draws, casters and sizes, by piece
npm run castle -- instances                          # each set of instances: how many, how far they spread
npm run castle -- serve                              # keep the page's server and browser up; stop ends them
npm run castle -- sand --film 6 --at 9               # six seconds of it, as an mp4, from its ninth second
npm run castle -- stride exchange --at 49 --film 5   # two angles of exactly the same five seconds
npm run castle -- shaftturn --hour 10.0975 --clock --at 1 --film 12 --hero 0,13  # shaft to flank on departure
npm run castle -- arrive --hour 21                   # by night
npm run castle -- 0,2.6,11,0,1.9,-8,58               # from a point, to a point, a field of view
```

- `delivery`, `freight`, `grooming`, `hawking`, `porters`, `workshop`, `yardshift` and `--keep motion gallery`
  accept `24hz`, `30hz` (default) or `60hz`. These set the simulation step for checks. Films stay at 30 fps.
- `--him` stands a plain figure of a man's size where the hero would be, to see whether what's seen through leaves him in sight.
- `--empty` pictures the place with nobody in it, in a third of the time. `--at <s>` how far into its day, `--hero <x,z>` where the hero stands (who looks up at him), `--talk <id>` one of them
  talked to, `--task <name>` a `doer` view at that job, `--size <w,h>`, `--tag <name>` put after each file's name (`keep` for the keep).
  For a single interruption use `--talk id@action:phase:seconds`. It starts on the first matching action at or
  beyond that fraction of the motion. The studio reports a missed cue if the take ends before it happens.
- What takes its colours from a photo waits for it (`PHOTOGRAPHED`, `studio.ts`): without the cobbles' the studio drew grey stones no
  player sees, and a review failed them.
- `check` pictures nothing: it walks both places' floors, the keep's upper one and its stairs too (`checks.ts`,
  `walk.ts`), and looks for faces on one plane (`faces.ts`), cloths through walls, lights too near, and seats drawn
  at another height than they're sat on, or a chair or a bed with its way in shut, or a seat the
  game's own planner has no way to (`seatCheck.ts`), each with a canary it must catch.
  It fails with where each fault is and what makes it: the obstacles that shut a floor or pinch a gap, both faces'
  colour and size, what a cloth is in. Both places take some 105 s. `npm run castle:test` tests its parts.
- `motion` measures the working hands, including contact between the pitcher and stream, the oiling cloth
  and sword, and both blades and shields. It checks that the supporting foot stays on the sand, then follows
  everyone on their rounds for 145 seconds. Run it once in each place. It checks ten distinct jobs per
  person, including the watch drills. Before starting those drills it checks the ordinary watch has
  no unsolicited signals and that each fixed guard stays at his post with his free arm down.
  It samples the two wrists and head in ten phases of each assignment. It removes the starting
  position before comparing paths to catch still or repeated motions. It also checks the gate guard's
  reach, elbow and wrist bend, forearm clearance, armour at the elbow, the gallery reveal and the sightline through the postern.
  It checks all ten shield contacts, clips the blade centre and four edges to the opposing rim and tests
  the change of shifts at supper, midnight, 04:00 and 11:00.
- Use `npm run lab -- castle --cold --screen 844x390@3 --boot low@518400` to test short taps and holds
  through the arch, the keep's door and a stair, there and back, and `npm run lab -- coop --scenarios castle --cold --boot low@518400` to check
  both players on arrival. The first test checks approaches to every bed of the keep's three floors, reclining
  and waking on one of each kind and sitting on a chair drawn from its table, and that every batch of the ward's stone came from its worker. Both use the day shift so every speaker should be available.
- Run `npm run lab -- chessdemo --reactions --venue castleKeep --cold` to enter through the ward,
  sit at the riders' board and play the six reactions in a practice match.
- `npm run lab -- castlestairs` takes every stair and door between the four places both ways and pictures where he comes out.
- The views' names are in `views.ts`, `highViews.ts` and `cellarViews.ts`: a place's, a speaker's (`-face`, `-side`, `-back`) or six numbers, a point, a point
  and a field of view. Each says what it drew. A name there's no view of is a fault, said at the end: the others are pictured. The pictures and films are in `out/`.
- For a sequence of stills give each view an absolute time in seconds after `@`, in ascending order, up to 240 s.
  The hour stays fixed unless you give `--clock`, which advances the hour by elapsed scene time even during films.
  Timed views keep the hero in place between cameras. Use `--at` for films. The close views `grey` and `chestnut`
  look across the stable doors. Use `watch` for the whole sentry, `signal` and `cuff` for his armour and
  `archer` for the gate tower. A named task rehearses a drill, for example `--task "Admit the provisioner" doer`.
  Both `grooming` and the ward's `motion` cast rays through three rows of bristles into the actual head meshes.
  A negative gap measures compressed bristles. They also check the whole middle of the feeding gesture.
  Between visits they measure how far the bristles sweep across the leather pad and whether both ends touch.
  See it with `npm run castle -- pad --at 23.8 --film 5 --hero 0,13`.
  The last stop, `brush@56.3`, shows the bristles turned up to his face with the wrist underneath.
  `grooming` also checks both tools stay visible as they move between hand and belt, and all twelve hooves
  stay planted while the horses breathe.
- `serve` finds the maps made and reads again only what changed, so a picture is seconds. It keeps the tool's own Node
  code (`castle.mjs`, `runs.mjs`, `serve.mjs`) as it started: `stop` it and serve again after changing those.
  Shared runs print the active job and the number ahead every 15 seconds. A queued command starts
  timing its own work only when it gets the browser.
- It ends with the counts: triangles by what they're of, meshes, lights (ten, two of them casting) and obstacles.
