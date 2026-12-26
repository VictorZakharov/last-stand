# `lab odo`

From [`COMMANDS.md`](../COMMANDS.md): Odo's day in his shop, in full.

`npm run lab -- odo --tasks weigh` follows the coin to and from the pan before the gem. The side views
show the wrist bend in degrees. The palm must stay within 50° of the forearm and within 35° as the
coin changes hands between the stack and the fingertips. Its centre must then be within 10 mm of
the top of the stack. Both transfers must occur.

`npm run lab -- odo --motion` reopens the shop on each task, including both coin and gem, and pictures the
first pose before a step. It makes his card portrait while he has the duster, checks that it stays in his
hand, then follows the greeting and the four ways of waiting. Wrist speeds are measured relative to his
body over the time between posed frames, including distant frames. The bend is between the forearm and
the palm, excluding roll. Add `--canary` to drop the right wrist 40 cm on the first dusting step.

`npm run lab -- odo --tasks write` frames his clothes and face as he leans over the ledger, then shows
Odo and Brother Hollis side by side under the same portrait lighting. Both card pictures must be made.

Odo's day in his shop as a player meets it (`page/odo.ts`; `src/entities/models/odoLife.ts`, posed by
`merchant.ts`, his shop `src/world/houses/merchant.ts`, its goods `merchantWares.ts`). The hero walks in with Odo dusting: the duster must be set down, his
desk reached within 9 s, the hero greeted and his head within 25 degrees of him. With the hero by the door he must
be back at work within 16 s; each task is then taken up (`OdoLife.force`) and pictured at its heart within 40 s (a
jar lifted and the second set on the shelf, the shelves dusted, the dagger turned in his hands, the coin at his eye,
the ledger written in), and a glance at the hero within 30 s at his ledger. Every frame he's posed, a foot the heroes' gait
has planted (he walks on it as every folk figure does, `src/entities/models/folkGait.ts`) must slip under 5.5 cm, as
the heroes' own (`lab tavern` reads Bertram's alike; on his own heel-to-toe walker his ankles were held within 4 mm a
frame and 1 cm of its feet); no program may be
compiled in the shop; his update must cost under 0.5 ms a frame at its 90th percentile by the browser's clock (the
figure in the glance's notes, so the report's lines are the same every run). Pictures are taken round him by
turning the hero, whose facing the views follow: from his front three-quarters and side at the counter, over each
shoulder at the shelves, from the room and along behind the counter (his legs, which the counter hides) as he
walks; the room's walls aren't cut away for them, so a camera past a wall pictures the wall. `--canary` sets his
feet afresh under him every frame, dragged along under his moving body, which the slip must catch. Close-ups of what was asked after play: his walk in four
frames a fifth of a second apart along behind the counter (his breeches, boots and steps), waiting at his desk, the
room round him, his bent elbow, and each thing he handles in his hand (the jar, the duster, the dagger, the coin,
framed on the coin itself, and the pen); the coin read at its size within 4.5 cm of his fingertips' last joints
(stuck to his palm it was 4 cm from any). Every frame he's posed, his arm (the upper arm's middle, the elbow, the
forearm's middle, the wrist) must go no more than 1.2 cm into the counter, his arms no more than 2 cm into his
trunk (`anatomy.ts` `overlaps`, the worst moment pictured as `odo-into-body` when it fails, with where he stood, what
he held and where each hand was wanted), and the quill's shaft and the dagger's blade no more than 4 mm into his
hands' capsules (`handCapsules`). Close-ups from above (the lab's `above` view, its turn taken off the hero's
facing) of the pen and the dagger, his shoulder from behind, and the scale and the gems. About 3 minutes booted
alone.

The frame as the player sees it is reported (its draws and triangles: the screen's render's, shadows' passes among them), so a change to the shop's goods says what it costs, and before and after pictures of the room from its door, the showpieces (`odo-showpiece-sword`, `odo-showpiece-circlet`) and the display table are made with `--ab`. `lab merchant` waits for Odo to reach his desk before picturing him at the trade.

His hands against his ledger (`page/odoLedger.ts`, #1068), at the end of the run or alone with `--ledger` (about a
minute): with the hero at the counter, each way of waiting at his desk held in turn (`OdoLife.holdWaiting`: resting,
reading the ledger with his arms at his sides, leaning, thumbs in his belt) and read every frame for 7 s, then a line written with the hero by
the door, 10 s. Every point of both hands' skin and nails as drawn (blended by dual quaternions, as the hands are
skinned) must go no more than 2 mm into the ledger's cover or its pages' block (`INTO_LEDGER_MOST`, a point's least way
out: `ledgerDepth` in `odoLife.ts`); each point is checked to lie on its hand first. Each way is pictured from over the
counter as the player stands at it and from his side (`odo-ledger-rest`, `-read`, `-lean`, `-write`), the frame a
hand went deepest past the limit too (`odo-ledger-into`), and the player's view at rest. Its canary reads his hands
15 mm lower, sunk into the pages where they rest on them, which must be caught; `--canary` on the whole run plants it
with the feet's.

Every frame he's posed, his hands' skin as drawn (`page/odoHands.ts`) is read against what he handles
(`page/odoTouch.ts`, from Kenneth's play on #1068): each jar on the crate and the shelf where a wrist is within 40 cm
(its lathe's profile and stopper), his scale (its base's drums, its post, fork, beam, pointer's plate and chains as
rods, its pans' dishes and rims) and the gems' bowl (through its inside under its rim); the crates the jars stand on, each a whole box (a hand between
two slats is in it), against his hands and, where he stands within 95 cm of them, his thighs, shins and boots as his
own body draws them (`legSkin`); and while he holds the duster,
its stick against the shelves' boards and brackets (`OdoShop.dust.boards`). Each 2 mm at most (`TOUCH_MOST`), its
worst frame pictured (`odo-into-jar`, `-crate`, `-legs`, `-scale`, `-bowl`, `-stick`). The weighing is seen twice, a coin and then a gem
(`OdoLife.weighed` set before each). Its canary reads the jars, the crates, the scale and the bowl 15 mm wider, the crates
15 cm wider for his legs and the shelves 5 cm out, each of which must be caught. Two more every frame (Kenneth's play on #1068): his head's side tilt off his chest's
up, 12 degrees at most (`TILT_MOST`), and, while he has held a jar 20 frames, his left hand's digits' pads on its glass
(each digit's last segment's skin within 3 mm of the jar's surface, `PAD_ON_GLASS`; at most one of the five off it,
`PADS_OFF_MOST`: the thumb's wrap is the loosest); their canaries roll his head 0.6 rad and straighten his fingers off
the jar. And as he restocks (`odoPosture.ts`; Kenneth's play on #1083, "that neck does not look healthy": he stooped
deep at the waist, his head hung under his shoulders): his spine's lean off upright, its base to his neck, 35 degrees at
most; his neck's bend, his head's up off his chest's, 25 at most; reaching for a jar on the crate, his eyes' way off its
belly, 15 at most, and neither shoulder under the crate's top (`POSTURE_MOST`). Its canary plants his old stoop, his
spine bent 0.45 rad at its base and his head hung 0.6 on his neck, which must be caught. `--tasks stock,dust,...` runs
those tasks alone from the hero by the door, no
walk-in, glance or ledger (about 20 s a task once `lab:serve` has a page booted).
