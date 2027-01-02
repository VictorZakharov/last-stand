# `tools/pose`

The pose studio (`README.md`): `pose.mjs` the command (`arguments.mjs` its words, `plays.mjs` a play, `studio.mjs` the
page's server and browser, `kept.mjs` and `askKept.mjs` the studio kept up, `watching.mjs` `--watch`), `stage.html` and
`stage.ts` its page, `actor.ts` a hero taken through a motion, `arm.ts` an arm solved to where its hand goes,
`bake.ts` a motion made into the game's file and `bakeCheck.ts` that file played beside the studio's, `said.mjs` what
was read as words, `kept.ts` when his fist is on a piece and his arm going with it, `like.mjs` a motion said as
another's changes,
`motion.ts` a motion's file, `tracks.ts` its keys, `keeper.ts` the tavern's keeper at a task (`--keeper`),
`merchant.ts` the shop's merchant at a task (`--merchant`), `scholar.ts` the library's scholar at a round
(`--scholar`), `looking.ts` how they are staged alone in their room and
pictured, `room.ts` a house's room from its named eyes (`--room`).

The rules across the game are the [root AGENTS.md](../../AGENTS.md), the tools' [tools/AGENTS.md](../AGENTS.md).

## Posing a motion

1. Say it in a sentence, as the owner did: "he sits, then puts his weapons down on the ground beside him".
2. Copy the nearest of `motions/`, change its places and moments, and play it (`--watch`). Judge the pictures first,
   the `LOOK` lines second.
3. Film it from the front and both sides (`--film --views front,left,right`), look at the film whole, and show the owner that one rough clip: one hero, one weapon.
4. Only after his yes: carry its places, moments and arms into the game's code, then the other weapons and heroes, then
   clipping, then the lab's checks, once.

**What the studio took the place of.** The heroes' gear as they sit (#1688) took over 25 hours, and the owner found
four faults in it in minutes: gear on his back by a fire where it was to be laid down, a squat before sitting on a log,
a shield arm twisted behind his back, a bow standing off his back edge-on. Read back from the session's log, 84% of it
was waiting for commands. What went wrong, so it isn't done again:

- **The whole game was booted to look at one body.** A saved pose cost a boot of about a minute. Load what the question
  is about: here the hero, the ground, the seat.
- **Arms were tuned as numbers against measures**, and the solver took any arm that got there, twisted or not. A
  comfortable arm is what's solved for (`arm.ts`'s `COSTS`), and the picture is the judge.
- **Everything was finished before anything was shown**: every weapon, each clip and check, for motions the owner then
  turned down. A motion's shape is agreed on a rough clip first.
- **The design was changed to get round a fault** (gear moved to his back because it clipped on the ground). A fault is
  fixed or shown to the owner; what the owner asked for isn't the agent's to change.

## Notes

- `quickStop.ts` flags rearward lean and planted slip from the actual Warrior model.
  Measure the low end of the sole through toe-off. A flat ankle path let the
  toe drag for seven frames. Read the final trunk angle after the whole-body lean from the legs.
  At the first landing keep the knee's original bend and the trailing ankle's velocity. Using a pitched
  foot as the knee pole turned the thigh 15° in one tick. Filter the torso separately from the planted feet.
- `runCourse.ts` steers with the game's `stepVelocity` and `WEIGHTY`. Keep the facing and reversal rules in step
  with `Player`. Give the legs a stop while braking against the run but keep the turn goal for the upper body.
  `runView.ts` shows the path he actually took, which rounds off even a square change of input.
  For a stop, release the input and let cadence follow his remaining speed. A reversal keeps full input
  even when he passes through zero speed. Use the side view to spot an excessive backward lean on release.
- `runner.ts` stages the Warrior with his Sword sheathed by default. Wait for `heroHead` before filming.
  The belt positions the Sword by moving its grip relative to his free wrist after the skirt pass. In
  `swordRun.ts`, move the arm before that pass and only pose the visible hand afterwards.
  Moving the wrist after the belt has placed the Sword pulled the blade out of its case once a stride.
  Turn the free wrist target and elbow pole with the root before the world-space solve. A straight run
  along +z hides a missing turn, so look at a cut to either side and the first step after a reversal too.
- `stairRun.ts` stages the ten Hall risers in each direction with level approaches and a landing.
  Use `--walker warrior --from stairs --seconds 5.4 --views left,track,right,front --film`.
  Each mark is a support point. Frame the camera along the rise, keeping the runner's own bounce visible.
- `stopBalance.ts` measures how far his neck travels back relative to the camera target. A forward chest alone
  still went back 37 cm on release with the mace and shield. Check the drift of both ends of each sole too.

- **A close-up begins some way in front of the eye** (`cleared` in `scholar.ts`'s `CLOSE_ON`), so his table isn't in
  the way, and what reaches farther toward the eye than that is cut open: his coat over his knees, 0.67 m ahead of his
  hips as he rises, was, and his boot behind it read as a hole in the cloth. Straight, blocky edges are the sign. Look
  from another side, or read it (`lab scholarday`), before mending it.
- **Keep the studio up while posing (`--keep`), and try values, not saves** (from the owner: "dont reload the game to
  test each pose"): name the pose's numbers with `tunable` (`src/core/tuning.ts`), try them with `--tries`, and write the
  chosen ones into the code once. A page of its own cost 60 s a look; a try in the kept one takes one to three. End it
  with `--stop`: it holds a browser and a built room. Run a headless check beside it only with the PC free: three at
  once with it reloading timed out.
- A second play in one page begins with what the first left him (a mug in his hand, one on the bar): `goesOn` in
  `keeper.ts` drops his tasks and steps on until his hands are his own, before it asks for the next.
- `brims.ts` circles under all four ranger hats with his quiver off. Use
  `--farm ranger --from brims --seconds 16 --views front --film` to check the lining against a plain background.
- `portrait.ts` uses the game's face clock and the same gear, camera and two backdrops as the still cards
  (`tools/lab/page/cardStudio.ts`). The card view bakes in the home page sky. Leave the fade to the page so a
  visitor can finish on any frame. Match the standing scale in `Player` before framing the head. Without that the
  Mage and Ranger grew by 8% on hover. `lab landing --heroes` compares each first frame with its still.
  The films are for the home page alone and stay out of the game's motion bake.
- `room.ts`: judge a picture on a wall `--as third`. Through the eyes and from above the grade adapts to a brightly lit
  wall and turns its middle tones over, so a painting reads as its own negative there.
- `keeper.ts` stages his room by the lab's headless host (`lab/headless/stage.mjs`), as `lab keeperday` does, so what
  is pictured is what is measured. Modules are loaded by their plain address (`load`): Vite gives an import of a name in
  a variable a query, and the page had a second copy of each, the game's state among them. Look before tuning: his broom
  put back was tuned by its numbers for an hour, from 5 cm in his apron to 13 cm in his chest, and the first strip showed
  why in 36 seconds (its corner was at his right, the broom in his left hand). From a save to the strip takes some 11 s
  with `--watch`.
- **Odo greets the hero before he takes up a task**: a hero in his shop is a customer who has just come in, and a task
  asked for at once was dropped for the greeting (`CALLED_IN` in `merchant.ts`). What he goes into is read against boxes
  (`stock.crates`, his counter as one), as `lab odo` reads it: hand `crateReader` one more box to read one more thing.
  Its counter is read by his hands' skin, where `lab odo` reads his arms' joints: his hand was 10 cm in it as his wrist
  was 3. A play that starts at his desk breaks his work off, his fingers through its edge for a frame: not his day's.
- `cleaning.ts` reads both hands on the approach, the stroke and the release. Run
  `npm run pose -- --farm cleaning --where --from lark`, or omit `--from` for all eight residents.
  The Node host skips drawing. Use `--farm lark --from wipe --seconds 5 --views right --film` or
  `--farm fenn --from scrub --seconds 9 --views right --film` for a visual check. The flat wrist
  rotation must follow the last call to `poseHand`. It resets the wrist, including when called by `layOn`.
- `residentGrips.ts` measures seven handles, a needle between two pads, the paper between five pads, pencil point, mug rim and spoon tip for
  eight residents. Use `--farm grips --seconds 0.1 --views front --at 0`. The short strip is just the result.
  Use `--farm grips --where --from orrin` for a single cook. Check the skin of both hands at every frame,
  including the release. The left fingers dipped into the table when the wrist turned, and the right hand
  passed through the edge 0.5 s before the end. Film `--farm orrin --from stir --seconds 12 --views right,left --film`
  for a view into the bowl and across the supporting hand.
  Use `--farm pip --from sketch --seconds 8 --views front,paper --film` to see a slip fill in.
  Check the tripod grip at the thumb and index pads and the side of the middle finger. A pencil can
  pass a handle test in the middle of a closed fist while the whole hand hides the marks.
  Use `--farm nessa --from snack --seconds 8 --views front,lip --film` for both bites. Check the skin on
  each face of the biscuit as well as the break at the lip. The digit capsules reached the crust while
  the tapered tips of the drawn hand still hovered on either side.
  Keep the twelve seconds of stirring in the check. Orrin lost the handle on a later turn of the spoon.
  Use `--farm orrin --from hands --seconds 24 --views front,left,right --film` for a closer look.
  Use `--farm mara --from sew --seconds 5 --views front,left,above --film` for the hoop and the needle. The
  hoop stays in the lap until the left hand arrives. Check the needle's point in hoop space and its shaft
  against the right thumb and index pads. A flat grip put it through an open palm.
- `tableTalk.ts` checks both guests on the long benches. Use `--farm marketGardener --from story --near mug --seconds 34 --views right,above --at 0,9.3,9.63,10.26` and `stockman`. Keep the palm's resting bend and the skinned wrist seam in the check. A rigid sleeve over a ball at the wrist cleared the tabletop but left a step when the palm turned. The wrist has to follow the visible palm after the mug grip has been solved.
- `workbench.ts` checks the skinned hands of both chandlers and potters against the wax, clay and bench edge.
  Use `--farm workbench --seconds 0.1 --views front --at 0`, or film `--farm ena --from wax --seconds 8
  --views front,right,above --near mug --film` and `--farm bram --from clay`. Moving closer to cure a long reach
  put fingertips through the board before contact. Keep the lift close to the apron. For clay the thumb needs
  room over the lip and the heel of the palm needs its full depth, or fingers show through the wall.
  Use `--farm workbench --from press --seconds 0.1 --views front --at 0` for both sets of fingers from
  reach to release, and `--farm lark --from press --seconds 8 --views left,right --film` for the grip
  beside a wider view. The five strokes include the time it takes the cider to reach the cup. The two
  strokes in the shorter film use the same sound crossings, with their own period.
- Import nothing on the page that starts the game (`main.ts`, the lab's own page). `studio.ts` of the lab is the
  light, the lens and the read back alone.
- His gear says his hands are empty once the motion starts, so his class poses a body with free hands, and the studio
  puts each piece where the motion has it. How the game itself carries it over is the game's code.
- This PC too busy (a page over 20 s to come up): film on a lent PC (`loaner run ... npm run -s pose -- x.json --film`),
  which keeps its frames in `out/x-frames` as it has no ffmpeg; `loaner get` them, then `--join` here.
- `chainer.ts` waits for the first tap and passes each cut's form to the model, as Rending Cleave does. With no form
  the torso struck and both boots stayed in the idle stance. A standing two-hander starts at its guard without the
  lone Sword's extra preparation.
- `power.ts` reads whether a blow is sure of itself: wound far enough, at its fastest as it lands, checked in the body,
  then driven on. The two-handers were "weak and unsure" to the owner while every check passed: each braked before its
  blow and was fastest in the empty air past it (a Greataxe landed at 16 m/s and left at 31). Read this before tuning keys.
  For a grip keyed `fromChest`, check the last 150 ms too. The old opener's hips were fastest a third of a second
  before impact and the hands finished the cut alone. `driveFault` compares how far the hips, chest and grip turn
  into a side cut and checks that a toe stays down. `--steps` gives chest turn and fold and, for keyed boots,
  the world positions of the pelvis and both toes. On the travelling backhand check the change of support too.
  His hips turned through the old return while his grip slid 45 cm up the haft. Watch him step across from behind.
- `shieldFaults.ts` reads a weapon passing through his own shield, and how much of his view a shield covers.
- The forearms are read by the hand as drawn (`drawnHand`), never the hand's joint, which is turned otherwise.
- `strikeBody.ts` tries torso keys for a two-handed chain in the studio. `recover` adds seconds to the final lift
  after contact. To see the Greataxe study beside its starting pose, run
  `node tools/pose/pose.mjs tools/pose/motions/greataxe-drive.json --views back,right,front,left --film`
  with `--tries "strikeBody.share=0|strikeBody.share=1;greataxeLow.at=32,-27,25"`. The second setting puts the grip
  further out on the first follow-through so the axe slows on the way into the return.
  For the Greataxe, `slide` moves both hands up the haft in cm. Bring the head in low before lifting it by his side.
  `roll` gives the cumulative turn about the haft in degrees. Both tracks use the chain's continuous beat.
  Let the other bit lead the return. Following the head's velocity spun the blade one way and back each time the
  swing reversed. `--steps` includes the drawn edge, and `rollOf` counts both turns after removing the swing.
- `strikeWeapon.ts` substitutes studio keys for the game's before the Warrior solves both arms. A path in
  `strikeBody` is relative to the motion file. The shipped Greataxe and the studio share those keys. Try
  `node tools/pose/pose.mjs tools/pose/motions/greataxe-thunder.json --views back,right,front,left --fx --film --fps 60`.
  `pace` maps seconds since the first tap to one continuous beat for the chain. Odd beats meet the target, even
  beats join cuts. Keep `action.t` continuous for the whole paced take. Restarting it per cut made the Warrior
  blend out of guard at each join, freezing his hips and lifting the axe 7 cm in a frame. Each stroke keeps its
  own local beat. Include resistance and the final lift in the curve. Key the `weapon` and `arm` tracks across
  those joins. Per-cut keys eased to a stop twice and the old palm roll kicked the head up at the Warrior's hip.
  With `fromChest`, key the fist offset and haft direction in the chest's axes. The pose reads this frame's
  trunk turn before solving both arms. Keep the palm in hero space and the elbow in chest space.
  `HeadFlow` checks the drawn head across those joins at 60 Hz. `travel` and `boots` use seconds from the start of
  the film, with boot spots in world space. The sparring partner steps back on contact and falls on the chop. This rough
  shows the blade alone, since the trail drawn on a travelling strike came away from the axe.
- `strikeFaults.ts` is what the strikes' `LOOK` lines are told from, each fault planted in its test.
- `sleeve flashes across his eyes` is told for a single frame (`readSleeve`, `striker.ts`): a mean over the strike hid it.
- `--fx` draws a strike's trail, marks and wounds on real foes at night (`effects.ts`); `arc.ts` reads whether a heavy head
  keeps to one plane from its wind-up till it's spent.
- `striker.ts` plays the warrior's strikes by the game's own clock and model: a strike's keys are the game's
  (`pairEyes.ts`, `pairChain.ts`), never a copy. Give a strike a late pull (0.25 s) as well: past 0.16 s he has begun
  the low one, and what is shown on the way from it was missed with a pull told at once.
- The strip and film are of the model's own pose: no wind, no other animation, no terrain.
- **Look at what he holds before posing it.** `gearOf` never told his model what he had put by, so a mage's wand was
  drawn as his full staff, and a wand was posed twice as long as it is. It says so now (`putBy`), as the game does.
- **A move begun before the last one ended jumps** (`pieces`: each moment plus how long it takes, against the next), and
  so does his fist where the next place doesn't say its `holds`. Both passed unread, as only a piece in his hand was
  read for jerks; `jumps from one frame to the next` reads every step now. `test/bad/belt-wand-jumps.json` must say both.
- **A reading is taken to a motion's end only if `--at` is**: the play stops at the last moment asked for (`--at 60`).
- **Nothing goes behind a mage's belts**: they lie tight on his coat, and a wand put through them went into the cloth.
  It hangs outside them in a hook of his belt (`hook`, `src/entities/models/beltHook.ts`).
- **What crosses his front crosses wide of it**: 10 cm clear at the far end, not just clear. The game's idle turns what
  he holds a few degrees in his fist, and the wand that passed here sank into his coat there (`lab sitmotions` reads it).
- **An empty hand is given something to do, or it reads as a fault.** Kept out of a sword's way on his belly, his left hand
  looked like a stomach ache; on his hip by the hook it steadies his belt.
- **What hangs drops as it's let go, and his hand rests on its hilt** (`hangs`, `sat`, `onHilt` in `belt-sword.json`). A
  sword that stayed as his hand had left it, 25° below level, read as glued on: let go it falls to 44° (`takes`), and
  tips up to 34° as he sits. His free hand went over the hilt to his thigh, hung in the air there, then went down through
  the table's edge: on the hilt it has a reason to be, and never passes the table. It's told every 0.15 s while he moves,
  slid toward the pommel as he bends, when his elbow can't fold far enough (`onPommel`). The scepter's butt clears the
  table's top at that slant, where nearer level it went through its rim, 28 cm ahead of his hips and 15 above.
- **A blade is turned over ahead of him, never beside his head** (`swung`): straight from upright to across him it swept
  his neck, and turned over in a quarter second it weighed nothing. It tips ahead, then down, in half a second.
- **An empty hand comes back from over his shoulder by his side** (`shieldSide`): straight to his belt it went down his
  face in 0.3 s. He starts to sit once it's down.
- **A hand moved on his thigh moves his forearm**: 7 cm nearer his hip, clear of the chess table's edge, it leaned 3 cm
  into the axe that hung head up at his side all the while he sat. Read the whole of it again.
- **A `LOOK` line is of the motion named after it**, not before: several played at once print each one's readings first.
- **A weapon hangs across from its hand, its blade or its head down** (from the owner, of an axe hung head up: "axe
  should be blade down, for safety"; an axe and a mace go by the sword's motion). A place with `hook: "L"` or `"R"`
  is measured from that hip's ring: `grip` how far the point it hangs by is from the ring's middle, `points` how it
  hangs, `faces` how it's turned (a guard lies along his body, or it stands out into the table). Behind the hip the ring took his hand
  behind his ribs; a sword at its own hand's side had to be drawn a metre up past his face. What tips up behind him as he
  sits swings with a place of its own (`sat`). A pair is put by one after the other, the first hand out of the way.
- **An empty hand is on its way past his thigh, not on it, at `thigh: 0`**: a place measured from the hip's joint. Held to
  his leg there as a hand at rest is, it strayed 11 to 19 cm in the game.
- **A hand far over his shoulder goes out past it on its way to his front** (`shieldHigh` between `shieldOver` and the
  next): straight there his arm turned over through its top, the hand crossed his face, and coming back it went 23 cm in
  a frame, unread. `his hand L jumps from one frame to the next` reads it (`leapsOf`, `flow.ts`). What it takes there is
  taken once the arm has arrived, not 0.1 s before: the piece came to a hand still on its way.
- **`--check` reads each thing from what carries it** (`carriedBy`, `bakeCheck.ts`): his idle sways him by the clock, 5 cm
  otherwise at the chest and 9 at the hips than in the studio as he rises, and an axe on his belt read as 9.6 cm off with
  nothing wrong. `--told` prints each hand and piece over time, and every frame round the worst.
- **What the studio doesn't read, it must not be said to pass.** The owner saw two faults in a clip it had called fine
  but for small drops: his arm through his shield (arms were left out of the clipping, "as they hold it") and the axe
  jerking (nothing read how a piece moves). Both are read now (`touch.ts`'s `depthInLimb`, `flow.ts`), and that motion
  is kept in `test/bad/`: played, it must say `LOOK` for his forearm and for the axe. A fault the owner finds gets its
  measure, and its motion goes there. Look at the film's end as closely as its start.
- **An exception in a check is where the next fault hides.** His fingers came out through the shield's face as he went
  from its rim to its strap: the check left his hand out "near a taking or a letting go", which is when it happens.
  `throughFace` asks one thing with no exception: does a bone of his arm or fingers cross the face. Before a clip is
  shown, its frames round each hand on a piece are looked at close up, 15 a second.
- **Film and look from every side: `--views front,left,right`.** His right hand went 11 cm into his thigh as he bent to
  his left, in a clip filmed from the front and the left. `rest` is his body's own pose, which knows nothing of `back`
  bending him: an arm left there while he bends sinks into his leg, so it's put on his thigh (`thigh`) or the seat.
- **The order can be the fault.** An axe held while he bends for his shield is waved about: on a log it goes down first
  and is taken up last. A shield is let go standing on its edge, then tipped back by its rim: laid straight against the
  log, its strap is behind it and his arm goes through its face.
- **Joints are judged together, not one by one.** Holding the axe out as he sat turned his forearm 59° and bent his wrist
  42° and 18° at once: each inside its own stop, and the owner's first words were "this twist is not natural".
  `handTwist` (`arm.ts`) reads the three together, costs them as an arm is solved and says `LOOK` past 0.9. The twist came
  of a place on the way that nobody needs (the axe held out to the side): take such a place out before tuning it.
- **Pick a place from `--where`, not by guessing.** Six rounds went on a bow that brushed his arrows, moving a place his
  hand never got to: it stopped 7 cm short. What cleared it was the bow swinging in a loose grip (`swings`), as a man does.
- **A long weapon is planted, then tipped back.** Leaned on a log from standing, a greatsword took his arm behind his
  back, or let the blade through the log. Its point set down beside him, his hand kept on it as he sits (`kept`), then
  tipped back: every arm is in front of him. (Two-handers and staffs are kept in hand since: below.)
- **A swing of near half a turn has two ways round**, and which one it takes changes from frame to frame: a blade went
  round behind him, and a staff spun. Give it a place on the way (blade ahead, then down), not a longer swing.
- **A hand kept on a piece follows it, frame by frame** (`kept.ts`). Solved only at its keys, his fist drifted 14 cm off a
  sword he was tipping back, seen in the film's frames 5 apart and in no reading; `off the weapon it's kept on` reads it.
- **Look at the shoulder.** Every arm was "fine", and the owner's first words were "unrealistic shoulder rotation": sat with
  a greatsword upright, its grip is 26 cm above his shoulder, so his upper arm was raised 106 to 141°. A pole is held
  elbow down, his forearm going up to it (`low`), or lower on its haft (`holds`). `his elbow above his
  shoulder` reads it on every frame, and `test/bad/log-great-shoulder.json` must say it.
- **Where a long weapon goes** (from the owner): at a log he keeps hold of it, a two-hander straight up on its end and a
  staff nearly so; sat on the ground he lays it down, then both hands on his knees; at a table it goes on his back.
- **A fist closes round what it holds.** With the haft let swing freely in his fist, his elbow came down and every place
  was reached, while the haft lay across the backs of his fingers: `111° off` was printed and passed over, since swinging
  excused it. His hand is turned to the haft now (`closeRound`), which may slant 25° through a fist and no more, and
  `across his hand` reads it on every frame. Upright on its point, a sword is held thumb down (`flipped`). Look at each
  hand close up (`--views handR-right,handL-left`) before showing anything: a whole figure hides it.
- **Heavy is moved as heavy.** A maul was waved out in one hand. A two-hander is taken in both hands (`both`), its head
  goes to the ground first, and the ground bears it while he sits; `its weight in one hand` reads it. His left arm is
  solved along the haft every moment (`withHaft`): solved at its ends alone it went through his chest. A staff is light:
  none of this is for it.
- **A two-hander weighs 10 kg** (from the owner: 20 at first, "his back would snap around this moment", of a clip where
  he stood feet together and lowered it from the hilt; then "maybe make it 10kg"). The studio had it at 4 kg, so nothing
  it read could say so (`HEFT`). Such a weight is moved by the whole body, not by better arms: feet apart, hips down and
  back, turning with it (`stance`, the game's `models/stance.ts`), close against him, its point down first, then walked upright. `out from
  his hips` reads it; `test/bad/log-great-arms-length.json` and `log-great-feet-together.json` must say it.
- **No hand on a blade: his hands hold the two ends of the handle** (from the owner: "he cannot be grabbing the blade with
  hands", "he can only grab at the ends of handle for leverage, for the rest, use body"): his right against the guard, his
  left at the pommel. `the blade, past its guard` reads it; `test/bad/log-great-hand-on-blade.json` must say it.
- **Down and up are two motions, each one move** (from the owner, of a sword let down in four moves each eased to a stop,
  then lifted by the same played backwards: "a few jerk robotic motions, it should be smooth, and use gravity to help him
  take it off, on and off animation should be different if item is heavy, putting down is much easier"). Down, it tips
  off his shoulder and falls, slow to fast, his body going down with it to brake it; up, he sinks and sets himself, his
  legs start it slowly, and it swings up and drops onto his shoulder, his knees taking it. Places on the way are
  `through`, their moments say how fast. `stops in the air` reads it; `test/bad/log-great-stops.json` must say it.
- **A maul or a greataxe is held in the middle, a sword never** (from the owner): to let one down or lift it both hands
  slide up the haft (`holds`, `holdsLeft`), so its head is by him and not 1 m out. With his right hand alone slid up, his
  left at the butt, it still read 101 cm out from his hips.
- **By a fire a heavy one is swung out to his right on its end before he sits**, then its haft laid down as he's sat: sat
  down with it still before him, it went through his thigh. An arm that misses between two places wants a place there
  (`slung`), as it's solved at its keys; an axe's flat is said at every place, or it turns the long way round into him.
- **On the ground it lies close by him, along his leg, its handle by his hip** (from the owner, of one laid out at a
  slant: "on the ground weapon should end up closer to the character"). To get there it tips as he sinks (a place
  halfway): still upright as he sat, it took his elbow over his shoulder and his hand off the handle. Its `faces` is
  the way its edge goes, not its flat: kept to his side all the way down, its head doesn't roll on the ground.
- **A hand that must turn over takes a new grip** (`regrips`): his right hand holds a haft palm up by the ground and
  knuckles out once it stands beside him; kept closed, it flipped in two frames with the haft through his forearm.
  It opens, turns and closes again while his left holds. Look at every frame there: strips a third of a second apart
  passed it. Each clash says how long it lasts too, as one worst moment hid another.
- **What sticks out past his fist goes through his arm** as he sits by a haft and lays it down: he holds it by its very end
  there (`holds` below nothing).
- **On his way to carrying it is not carrying it.** On the last of a move to his shoulder the studio took a maul for held:
  nothing brought his hand to it or read it, and a fist closed on air passed every reading. `asCarried` asks both now.
- **Read the hand at the point it holds, and the weight till it has landed.** His left hand was read at the wrong point
  of the haft and called closed 10 cm beside it, and the weight went unread while the piece was on its way to the ground.
- **Open a strip only once its run has printed its name**: a run that failed leaves the last strip there.
- **A flat thing lies flat.** A blade on his back, a staff's ring on the ground: say which way it `faces`, and look from
  behind and from above. The bow had this fault first, and the greatsword was shown with it again.
- **A fresh reviewer sees the pictures before the owner does**: the three faults above were all plain in them.
- **Back at a place, he reaches it as he did before** (`known`, `arm.ts`): searched from nothing each time, the arm that
  took the axe up again missed the one that had laid it down, and dropped it 7 cm.
- **A film that failed leaves the last one's frames**, and a shorter one once ended on a longer one's tail (cleared
  first since). Check that the run ended as it should before looking at pictures.
- A miss is said, never passed over: a bow's arm 50 cm short was once called fine, as only the places a piece is laid
  at were read.
- **The game plays the studio's motion, baked** (`--bake`, into `src/data/sitMotions/`; `--check` plays each beside the
  studio's and with the weapons like it, and says how far apart they are; `npm run pose:test` fails one whose motion was
  changed since). Written again by hand in the game's code, a motion was tuned twice.
- **Leaned on a bed, a weapon is tipped back as he goes down, his hand on it**: leaned as he stood, its place was 40 cm out
  of reach, and once sat 28 to 60 cm. A
  two-hander leans steep and wide of him (0.53 m), or his legs go through it as he lies back; a one-handed axe leans at
  the log's own slant (0.8 ahead for each 1 down): steep, 20 cm of its haft went up through his bracer.
- **A hand at rest touches what it rests on** (`rests` in `arm.ts`): a few cm of reach were traded for an easier arm, and
  his palms hung over his knees with his elbows high, called fine. `hovers over his knee` reads it.
- **The bake smooths what the studio solves key by key** (`spread`, `bake.ts`): his arms, a piece's place in his hand and
  his left hand's on the haft are spread alike, or one goes without the other. Unspread, a hold's start turned 34° in a frame.
- **A place is out of reach for one of two reasons**: too far, or so near that a straight arm overshoots it. Moving an
  axe's foot nearer him made his arm miss by 30 cm in place of 11: hold it higher or lower (`holds`) before moving it.
- **An arm that passes near a thigh wants a key every 0.15 s there**: solved at its ends alone, his hand went through it.
- **The game's picture can look longer in the arm than the studio's**: `lab sit --poses` stands close with a wide lens.
  Compare the joints' places from his root before moving anything: the greatsword's were the same to the centimetre.
