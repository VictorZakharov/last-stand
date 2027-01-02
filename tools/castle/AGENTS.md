# `tools/castle`

The castle studio (`README.md`): `castle.mjs` the command, `runs.mjs` what a run does, `serve.mjs` the server and browser
it runs on or keeps up; `studio.html` and `studio.ts` its page, `places.ts` the four places it can boot,
`views.ts`, `highViews.ts` and `cellarViews.ts` where each is looked at from, `pieces.ts` its props
alone, `counts.ts` its numbers; `checks.ts` its faults looked for (`walk.ts`, `faces.ts`, `seatCheck.ts`), `cullCheck.ts`,
`motionCheck.ts` (`gestures.ts`). What it pictures: `src/world/castle/AGENTS.md`.

The rules across the game are the [root AGENTS.md](../../AGENTS.md), the tools' [tools/AGENTS.md](../AGENTS.md).

- It boots the engine and one place, never the game. Import nothing on its page that starts the game.
- `armour.ts` runs the quartermaster through all ten tasks without the keep. The same checks in `motion`
  include the return to the bench. Check the tip across changes of task. It once jumped over a metre as
  the cloth was put away and the sword vanished for four seconds at the brazier.
  Raycast the right middle finger against the cloth itself. The plane passed with the fingertip 34 mm
  beyond the end. Project the index down its last joint to check the nine peg tips in order.
  Sample the full blade on the turns past the bench and brazier. Checking the tip height alone missed
  a strike 115 mm into the bench. Follow the knee and shin at the same time as the weapon comes forward.
  Check parked steel in world coordinates. Turning across the room moves a bench through Bram's
  local space. Seek to the last order for the bracer inspection and the far column of the book.
- `blade.ts` clips the blade centre and four long edges to the shield rim. A tip outside the rim says
  nothing about the rest of the blade. Measure the spear foot from the guard's world origin, which
  already includes the gallery height. Subtracting that floor again read a planted spear as 4.5 m low.
- `bread.ts` measures the middle fingertips and barrel against the moving loaf. Follow the handle through
  both closed fists on the way up and down and check the resting barrel against the wrists on the walk back.
  A height range alone passed a roller tilted by fifteen degrees and fingers 86 mm into the dough.
  Cast against the actual mesh for the seam. It rises 17 mm above the ellipsoid before the final press.
- `chancery.ts` casts down into the actual book, loose orders and wax. Height alone passed with the
  seal nowhere over the letter. Interrupt both tools before they settle. Check the whole ward too, so
  the next pickup after a walk is measured. Use `orders` for the reach and `ink` for the near details.
  `passroad` sees over the chart. Cast from the index pad to the road itself, measure its travel and
  check all four weights against the fingers. Check the right hand resting on the table as she
  reads, traces and turns the duty sheet, then every fingertip as she lifts to take the seal.
- `delivery.ts` follows the load in the actual bed, out onto the scale and back for a refused basket.
  Run `delivery 24hz lead` for the approach, tying up, exchange and departure. A check of the
  handoff alone missed the halter through the board on turns and the tail during the reach.
  The `waylead` view follows the team from ahead, keeping the hip and the hitch in frame.
  Check the scale's two sliding grips together. The old far stop took the hand 13 cm off the receipt slide.
  `loadrun` follows the parcel. Use `--clock --hour 10` to get both a split sack and refused oil.
  The men start with the chest at second 57, the other loads follow at one minute intervals.
  At second 139 `catchtray` shows the second man closing his hand over the catch pan handle.
  Check both the grains in flight and the growing pile against the pan's taper. The old pile
  crossed the inside by 16 mm on the first frame. Keep the torn seam when changing rooms.
  An early shutter caught the withdrawing hand by 52 mm. Check the return through the gate too.
  `delivery 60hz cellar` follows the actual cellar and kitchen porters. Check `binrun` from
  second 100 and `kitchenrun` from 466. Sample both sides of the shutter and the tray beneath
  the cargo. Read both palms against the actual handles throughout each lift.
- `drill.ts` runs both practice fighters alone through two rounds. `workshop drill` checks wrist bend, rate of roll, hilt contact and blade clearance. Use `workshop 24hz drill` and `workshop 60hz drill` on either side of the studio rate.
- `freight.ts` reads the vertices of the two actual tug loops and checks against the shafts as they change
  angle. A reading at the bone alone missed 28 mm on the return turn. Also check the lead, strap keeper,
  water level under the muzzle and both wheels. During unloading follow the eye against the moving
  shaft pin and the rope against the merchant's legs. Measure the actual fingers when he lets go.
  Sample the ear tip relative to the poll after the chest lands. Use `draught` as the donkey drinks at second 54.
- `gestures.ts` checks the guard's elbow and seven points down the forearm against a padded chest ellipse.
  Also check mail topology. A 720×450 view hid a missing elbow that showed at 480×300.
- `grooming.ts` follows both stalls, using the real Company and horse update order. Check the interval after
  reaching and before withdrawal. A single minimum distance passed even with the brush facing away from the horse.
  Between stalls check the end rows as well as the middle in the moving pad's frame. Count the sweep too,
  so a brush resting on the pad for the whole task cannot pass.
  The 60 s isolated round measures both tools at 30 Hz or 60 Hz right through inspection. Measure travel in the
  stablehand's frame. With the tools hidden between jobs the brush jumped 0.755 m going from oats to grooming.
  A limit on travel alone still allowed a 165 mm miss at release. Check support against the moving hip
  or the posed hand, count actual returns, and interrupt each task. The `greybelt` and `chestnutbelt`
  views include the hand opening after release. Cast to both the horse and the palm under its chin.
  Check `chestnutfeed@31.75` at the dip. Measure the skinned fingers and the sleeve against the bin.
  The shaft of the forearm cleared the near rim even when the full cuff entered it by 53 mm.
  The isolated visit also tracks one sole vertex per hoof on each horse through a full breath. Check distance
  from the initial point as well as floor height. Scaling the whole horse slid the hooves sideways on the floor.
- The page hands the room's own floor to `setRelief` as the game does: without it the default dais lifted whoever walked
  over the middle, his knees bent in the air.
- `galleryRoute.ts` follows Nell and the upper page through the hall, with a visitor on each flight.
  Run `--keep motion gallery` at 30 and 60 Hz. Use the drawn marble, carpet, rods, boot edges and hem.
  The navigation grid misses the projecting noses. The hero's clearance sent Nell around the east sweep
  even with the west stair as her destination. Check both sides of the chimney and the pitcher shelf.
- `hallTraffic.ts` tracks six workers at curfew and dawn, including the camera cut during passage.
  Test a skipped evening. Two workers could stand on the same spot just inside the hall,
  even with a single person between the door leaves. `service` also blocks the doorway mid-pour.
- `hawking.ts` follows Needle for two whistles and a late change of perch on the descent. Check which wing
  is shown before measuring it against Wren's face. A separate clock for the bird left her high above
  an empty glove during feeding. The `peregrine` camera follows both circuits without banking with her.
  Use the furthest point of the hooked bill to check the peck. Cast down onto the skinned palm
  while Wren offers the morsel, including a conversation interrupting her reach.
  The `whistle` view and test follow the thumb and index pads to the lip twice with a break in between.
  `birdCalls.ts` renders both whistles, the climbing cry and the recorded and offline wings through
  the effects mixer. Check their order as well. A conversation can last longer than both circuits.
  Hold the conversation through the whole flight. A shorter talk hid a second launch on the same
  whistle because the bird had yet to land. After resuming, wait for the next recall before testing supper.
  Also ring supper during the first note. The cuff stays on after the bird leaves. Track the top
  of the tether against the elbow through the walk, even when the right hand is idle.
- `ledger.ts` tests both lines against the printed triangles and follows the near edge of the moving page
  between the thumb and index pads. Cast 2 mm inside the sheet for flatness. The exact edge sometimes
  falls outside the last triangle after the world transform. Use `--keep ledgeredge` to see nib height.
  For the shelf, cast down at the inset paper during the pull and into the spine during the push.
  Distance from the spine alone missed a loose hand throughout the pull. Follow the nib across stops too.
- `linen.ts` interrupts a lift and a pin transfer for a second apiece. Check the return for the pin on the next
  visit. A check ending with the first folded sheet missed the return through the wood.
- `motion` reads each tool through the first strokes, including two shield contacts per recruit and
  the quartermaster's cloth in blade coordinates. It then runs every walker for 145 s at 30 Hz, checks each
  stop is reached, and catches jumps and invalid poses. For a page's or guard's portrait use `page-up` or
  `guard-up` to select the gallery instead of the hall.
  The named meshes are the same ones used in play. The keep check also switches from downstairs to upstairs
  between views to check the cut. `check` alone seats nobody.
- `motionCheck.ts` measures the keep ladle against the broth, the rim and the right grip. Account for
  the shaft's wider section at an angle. At rest check the hands against it and the salt inside the pot.
- `motionCheck.ts` follows Nell's middle fingertips in the moving sheet's frame. Check the tabletop separately,
  including the first reach after a whole walk around the gallery. Contact on the lifted hem missed fingers
  going 43 mm through the wood. Use `--keep linenedge` to inspect the pickup and `--keep linen` for the full fold.
- `motionCheck.ts` counts arrivals in `rounds.ts`. The gardener returns to the same arch, and
  a page can take the same corner twice. Step out of the 15 cm radius to count another visit.
- `motionCheck.ts` first checks the ordinary watch. Allow the raised arm time to settle into its first
  drill before measuring it. Starting halfway into a signal measured the idle hand at 57 cm reach.
  Only the motion check and an explicit `--task` request set `rehearse`. Film the ordinary watch without it.
  The ward then follows the relief. Check the spear shaft against the other body as well as the two roots.
  From straight ahead they briefly look like one guard. Use `--clock` to cross a watch change in a single visit.
  The passage check samples the hinges and both bodies at 30 Hz for each change of watch. A count
  at the end of the shift missed guards appearing on the wrong side of a shut door.
  Follow all six speakers as well. On the large ward a worker outside the path grid jumped to supper before
  the door test even began. Check the garden route crosses the postern and the bodies move at walking speed.
  The first garden search includes a cold grid. Compare the shift ticks separately.
- `pails.ts` samples the rings of the drawn jets. Compare the first ring with the spout or lip while it flows, then follow the tail in free fall. The old test saw two streams even when both landed on bare ground. Run `workshop carrier` and the full ward `motion`. In `wetsteps` compare each new pair of marks with the ball and heel, then wait for the apron to dry.
  Check the return with empty buckets too. A clear route for the feet still let the inside pail swing through the stone.
  Check the spray against the staves and trough, including the first impact. A second transparent face made
  the jet milky over light stone. Compare `pailrim@6.8` against `washside@35.5` in direct light.
- `quill.ts` checks newly exposed edges against the live nib at both desks, including the dry return, retention after writing and the moving sheet. Initialise from the current draw range because the keep pre-roll ends partway through a word. `returns@2 returns@10` and `--keep riders@1.3 riders@6.4` read over the writers’ shoulders.
- `ridge.ts` samples the sightline to each moving part of the team on arrival and departure.
  The old test at z=51 missed the curved ridge. Keep the clear view down the bridge as a control.
- `rounds.ts` checks each keep work route against the circles on its own floor, including the way home.
  The player can walk every metre of a room while a worker cuts through a table. Verify the actual visit
  to every corner in `motionCheck.ts` as well as the clearance of the route in the data.
- `runs.mjs` films at the same 30 Hz as the pre-roll. A cut in a continuous walk used to
  resume on a different foot because the film ran at 24 Hz and the seek at 30.
  Draw all angles before the next step. Advancing once per view used to start a second
  film a whole take late. Decode and count every frame before replacing the previous clip.
- `sampling.ts` selects 24, 30 or 60 Hz. Compare speeds per second and distances in metres.
  Run `delivery 24hz cellar` as well as 30 and 60. At 24 the returning porter crossed his feet
  turning out of the stair. A remainder test with a fractional frame interval skipped the racks.
- `service.ts` samples the first 4.5 seconds of `motion` too, since that's when he fills the west cup.
  Track the same napkin from the pitcher arm to the table and back. Check its top against the fingers
  and allow its underside to touch the plank. A separate wiper could pass while the napkin hung unused.
  Follow the outermost vertex above the neck. The belly extends further forward than the spout.
  Check the pitcher mesh against the cup on approach, and return to the filled cup without overflowing it.
  Look down the handle with `pour`, then at the foot with `jug`. Include the first frame in the wrist
  check and the moments before the right fingertips support the pitcher in the clearance check.
  For curfew, lower both cups before the next round. A full cup only gets a brief inspection.
  Ring the bell during the stream and follow his grip and the pitcher axis until he leaves the hall.
  Upstairs, `bridgecup` faces the page and `bridgerail` shows his left hand from the side. Follow the foot
  back to the shelf. Check clearance as the fingers open too, when they used to pass through the edge.
- `shiftGear.ts` calls supper mid-inspection, at the brazier and halfway through filling the buckets.
  Run `workshop break` and `workshop 60hz break`. Track the same objects after the workers leave and on their
  return. Check the elbows too. A perfect grip concealed a 15 cm jump as the hands opened over the forks.
  See `--keep blade@49.2 --hour 18.4883 --clock --hero 0,0` and
  `yokerack@69 --hour 17.4979166667 --clock --hero 0,13`.
- `studio.ts` sets the camera after the simulation step. A second view at zero elapsed time still
  updates cutaways and the floor under the hero. Keep the planted feet, wrists and head in the
  same place. `workshop redraw` compares both views during the watch change and the water run.
- `studio.ts` can start a conversation on a job cue. Film `--keep linen --at 16.8 --film 10.5
  --hero 4,4 --talk housekeeper@pin:0.22:1.5` to stop Nell a frame before pickup. The pin used
  to jump 23 cm on resuming work. In `--keep motion` check the return as well as the outward reach.
  A second base pose without the leg solver moved a hand by 79 mm. Count moving actors too.
  For freight check the driver and both porters separately, including during a pivot with the chest.
  In `porters 30hz`, the basket gate holds the job clock for ten seconds. Run the pose clock
  continuously and measure all four palms over the catch-up frame and both grips after kitchen issue.
- `transitions.ts` checks the whole round at 30 Hz, including unlabelled walks and task changes.
  For both writers, check all ten fingertips against the desk and front moulding through the next
  approach. Starting at the book missed hands swinging through the wood on the return from the aisle.
  The last 12% of the page turn is for lifting the wrists away. Measure the first steps after it too.
  Measure wrist travel in the root frame and toe movement in the world. Count steps as well as slips.
  A foot solver on the wrong floor may never plant either boot. Follow the rendered sole after easing,
  including the heel and toe, and use the stone step heights at the keep. A test looking just at the
  solver's planted flag missed 21 cm jumps between steps. Run `workshop watch` and `workshop 60hz watch`.
  `workshop halt` puts the player across each guard's path on the stairs for 1.4 seconds. Check both
  soles after he settles, then follow his steps all the way to his new post. Vary the rate to change
  which foot leads on the landing. A guard once kept a boot 25 cm up until the player moved.
  Use `halt1` through `halt7` for other stones. Check the single worst skid as well as the share
  of affected frames. A 36 mm slide on the top landing lasted one frame in 4,400 at 24 Hz.
  `Tread contact` samples both corners at each station on the welt and the bottom of the spear.
  A planted ankle alone does not clear the next riser when the foot turns.
  Downstairs, `westcloth` shows the wiping stroke. Cast from both fingertips to the moving fabric and
  measure the whole trip from the sleeve and back. A 77 mm jump per frame passed the tabletop test
  alone. The cloth contacts the planks between CLOTH_DOWN and 1 - CLOTH_DOWN. The plate has its own timing.
  Check the napkin's vertices against the table edge throughout the reach. The `trencher` view shows
  the first adjustment at 24 seconds and the check at 80 seconds. The dish should stay square after 26.
- `transitions.ts` checks the ring and token against the pinching fingertips whenever they leave the belt.
  Check the ring at rest too. The leather and studs move on the same hip as the keys, opposite
  the pouch. Test both fingertips against the heads of the studs during pickup and return.
  Use `workshop 30hz gate` for normal duty. Film `gatekeys --at 28.5 --film 8.5` and `token --at 7 --film 8`
  with `--hero 0,13`. A named task also stages the adjacent drills.
- `workshop.ts` runs 150 seconds of individual ward jobs at 30 Hz. Use `workshop gardener` to read the
  handle centre from each closed hand against its own blade, including on walks and between cuts.
  Check the three low cuts against the edging and the three raised cuts against the east arch.
  `rosework@37 rosetop@41` show the blade tips and body clearance from the side and above.
  `workshop cook` follows the ladle through stirring, lifting a spoonful and leaving the pot. Check the scoop stays in the broth, its handle stays in the fist and the shaft waits on the rim while the cook walks away. See `stew@1.5 stew@11 stew@17 stew@27`.
  Add `carrier` to check the pointing finger against the wash trough, the carrier's glance and the
  quiet pass without a delivery. Use `washcall@31 washcall@33 washcall@72` to see both men together.
  The turn away from the kettle used to leave the arriving carrier behind the cook's back.
  The smith needs only the additive pool stepped for the hammer sparks. The full particle update
  asks for a rendered camera even when the isolated run has none.
  With `workshop smith`, measure the centre of the striking face against the iron across the toe,
  then follow the jaws and the shoe to the coals. A head at the right height can still strike with
  its corner. Check `anvilface` for contact, `anvil` for the whole swing and `anvilwalk` for the carry.
- `yardShift.ts` follows the receiving crew on the same visit through closing and the next dawn.
  Include the watch in the run. It can delay all three walkers past their scheduled starts.
  Check both the crossing and the return to the exact working post. An earlier queue passed
  all six crossings but left two people waiting forever on the way back to the scales.
- The page's port is the same from run to run, as the maps the browser keeps are that address's. Beside another run it
  takes the next free one. The port `serve` is asked on is the worktree's own.
- `check` takes the floor a plant grows from for open (`trodden` in `greenery.ts`): what keeps a body off a rose is its
  bed's own keep-off.
- `culls` and `fewer` compare the place as played with the place drawn whole: what's across a wall left out, and the
  ladder's fewer triangles. A picture's number says little of a far flower: look at the pair.
- `topstair` stands him part way up the great stair (`View.stands`), where neither floor is his: the gallery's reveal is
  judged there.
- A piece is found by the name it's stood under in the place, so a prop worth looking at alone wants a name of its own.
  Hold it beside a `design:` of the Homestead's: a prop alone looks finished till it stands by one.
