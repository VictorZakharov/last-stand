# The Warrior's tapped chain and held strikes

What the owner asked for (#1669), where each part is, and what went wrong before. Read it before changing Rending Cleave's
swings, their poses, trails or hits.

## What he does

- **A tap is a quick cut and taps in rhythm chain; a hold raises a strike and waits for release** (the owner: "yes, this").
  The strike held is a poke with a sword and a swing from underneath with an axe, a mace or a maul, unless the mouse is
  pulled aside (a side cut) or he looks over 10 degrees above the horizon (an overhead). From above, the way the
  cursor is dragged is the way the blow goes, and he faces the cursor all the while. `combat/heldStrikes.ts` decides it all (`lab:test`'s `heldStrikes.test.mjs`).
- **A held side cut turns the foe, shoves it and stuns it; a stab in the back deals 3x**, whoever turned it, said by
  BACKSTAB over it. No boss is turned or backstabbed, and one foe isn't turned again for 3.6 s.
- **A Maul throws what it meets off its balance** (`topple` in `cleave.ts`, `entities/stumble.ts`), the way the blow goes: a small
  foe turns, leans and walks it off in a few steps, stunned until it stands and longer the stronger the blow; a big one is moved
  a little on its feet; never a boss or a rival. `lab coop --scenarios stumble` holds it on both games.
- **Pressed again before it lands, it's a feint**: back to ready, nobody struck.

## Where the motion is

A cut is a table of rows by beat: 0 the wind-up's start, 1 the blow, 2 settled. The body the others see is
`swordChain.ts` (one hand), `greatChain.ts` (two), `pairChain.ts` (a pair); through his eyes `chainEyes.ts` and
`pairEyes.ts`, centimetres right, up and ahead of his eyes, then the way the weapon points.

- **An overhead through his eyes turns over as it comes down, on a slant.** Its keys once had the blade end pointed
  straight ahead: it stood upright before the foe and only sank out of view, and a pair's two stood round the foe as an
  A and cut nothing. A pair's cross through it now.
- **Over the shoulder an overhead comes down beside his head**, on his right: straight down the middle, his own head hid
  the blade till after it had landed.
- **Each two-hander has a way of its own** (`models/greatOwn.ts`): the keys are shared, and a cut's plane is tilted by the
  weapon (the sword level, the axe down from his right, the maul up from low). An axe or a mace goes straight up over his
  shoulder for the chain's first cut (`heaved`): fetched round from low as the sword is, it cracked like a whip.
- **A held overhead follows its own way down till just before it lands** (`HIGH_GREAT_TO`): handed to the chain's keys sooner,
  a maul was at its fastest before it met the foe and landed at 16 m/s instead of 26.
- **Through his eyes the elbow stays low in the forehand alone** (`CHAIN_EYES.across`): kept low in the return cut too, his
  wrist bent 67° at its end; let up in the forehand, his sleeve came down across the whole view. A key out of his arm's
  reach (69 cm) does the same: check the reach before tuning the roll.
- **Over the shoulder the view moves out and up while he fights** (`SEES_PAST`, `core/renderer.ts`), still looking at one spot
  before him (`at`): moved alone, the crosshair went off a foe standing close and he turned 32° aside of it.
- **The wrist is capped** (`CHAIN_EYES.back`, `little`): a key that asks for more reads as the cap in every weapon's film.
  The same number from all of them is the cap, not the key.

## What strikes, and when

- A blow lands on its beat (`sampleCut` in `combat/skills/cleave.ts`), never where a blade happens to meet a body: a pair's
  right-hand cut hurt a Brute while still raised behind his back. The aimed foe is struck on the beat, those beside it as
  the weapon comes round to them (`SWEPT`): all on one frame, a sweep read as a burst with a swing drawn over it. Seen from
  outside, a tapped cut across waits for the drawn head itself to reach each one, the aimed foe too (`comeTo`): by the clock, a
  maul hurt the foe on the right 0.12 s before its head was there. And none but the aimed one is hurt with the weapon away
  from it (`isBy`), an overhead's neighbours too: by the arc alone, one was hurt with an axe 2.5 m off (the lab's `fight`
  scenes fail past 60 cm, `page/besideHits.ts`). One it goes by on the way to the first is hurt as it's passed, before the beat
  (`PASSES_FROM`), so the wind-up must still be outside that foe by then: a two-hander's backhand once crept past it early
  and waited before the next (`GREAT_HAND.back`), and it was hurt by a weapon already gone.
- After a turning cut the next chain opens from the side it left his weapon on (`freeHand`), and a turning cut
  to a foe off to the side goes by the chain's own motion with two-handers as well (`swordChain`).
- **A pair's held strike is made by the hand on the side it comes from, and by both for a thrust, an upswing and an overhead**
  (`pairStrikes`; from the owner: "in 1st person he only ever strikes with right sword with directional attacks, this is
  wrong", "poke should poke with two blades"). A thrust takes two swords: with any other pair both come up from underneath
  (`lowStrike`). The left's is the right's own, mirrored. The hand that rests stands guard close before him and draws back
  to its own side as the other comes through there (`GUARDS`), and a weapon goes between low and high out by its own side
  (`pairWay`: straight there, an axe went by behind his neck). Before his eyes every one of
  them has keys of its own (`pairEyes.ts`), a cut across waiting where the weapon's head is in the view (`HELD_BACK`) with
  the other weapon low, so it's told which will strike. An upswing waits with his fists wide and the heads hanging in
  before them: pointed away, the hafts were foreshortened to loose bits, and lying outward their pommels pointed at the foe.
  Made by the one weapon's arm too,
  the cuts put his sleeve across the view and the left snapped 45 degrees as it was let go.
- What a hold makes by itself is settled only after `BRACE.unasked` with no pull: at once, the weapons went down for it and
  up again as the hand began to pull.
- A pair steps in and cuts through any foe but a boss (`pairCuts`): held off at a Brute's round, it swung short of it.

## Trails, marks and wounds

- **A trail is threads torn out of a sheet, never a smooth band** (`swingTrail.ts`): it's eaten away with age behind a thin hot
  edge, and a strike held to its full strength is drawn hot gold and sheds sparks. The smooth band was "slop" to the owner.
- **A tracer is a solid blade of light first, with a few strands coming loose of it** (`TRAIL.band`, `strays`, `strandGlow`; its
  fire is `fx/trailLook.ts`). With the strands wide and bright, a pair's cut read as loose threads. A short cut gets strands
  too, or one of a pair is a flat ribbon beside a torn one.
- **A held strike keeps the foe it's meant for** (`pursue` in `skills/cleave.ts`): out to `BRACE.turns`, not `STEP_CONE`. Over the
  shoulder a foe at arm's length lies some 35 degrees off the crosshair, so he dropped it as he let go and struck past it.
  `lab cleave` prints whom a held strike is meant for as it's let go and as it lands: read that before guessing.
- **A blow's mark lies along the blow** (`fx/strikeMark.ts`): a slash for an edge, a burst and dust for a maul. An overhead that
  reaches the ground drives dust out all round (`groundStruck`): the shockwave's even ring read as a hoop laid on the paving.
- **A blade leaves a wound** (`fx/wound.ts`): a glowing gash cut across the body where it went, that cools to a dark scar and is
  gone in 2.6 s. It rides in the body's own numbers (`own1`), so foes still draw as one batch, and each body has one, its last.
  A paired overhead tells both edges in that wound at once. Opening two made the second erase the first.
  The three high bits of the code hold their half-spacing in steps of 2.5 cm. Keep the code integral in WGSL,
  since adding 0.5 to a 24-bit integer can change its low bit. A mace contributes no cutting edge.

- **A trail is drawn evened out by the distance travelled** (`even`, `TRAIL.evens` in `swingTrail.ts`), and keeps its light
  through a check in a body (`TRAIL.checked`): drawn point by point, each foe a head dragged in left a kink and a gap.
- **The gash and the slash lie along the line the weapon's plane cuts over the body** (`cutLine`, `fx/cutLine.ts`), never along
  its motion alone: driven straight into the foe ahead, that gave any line, and a level cut opened him from neck to thigh.
  The way and the weapon's lie are the trail's own (`sweptBy`), not the contact's, which a chain tells by the strike's name.
- **A wound is measured along the skin and rides on the part struck** (`woundedPart`): measured through the air it spread
  wherever a jaw or a cheekbone lay near the cut's plane and drew that bone's edge, and on the chest whatever was struck it
  slid over the skull. It is never thinner than a few pixels, so it is read from over the shoulder too. The mark is
  shorter than the trail: longer, it was a star laid over it.
- **`Model.swung` says which weapon can hit as well as which draws a trail. Never empty it to quieten a trail**: every
  swing then hit nothing. `Blade.quiet` stops the trail alone: a raise draws none, nor the hand of a pair that rests.
- `Blade.long` gives the over-the-shoulder trail its longer life and width; for a while it was never set for these cuts,
  and three rounds of tuning read exactly the same.
- A pair's colours light their whole band, so they are dimmer than a lone weapon's (`TRAIL.pairGlow`).
- No charge swirl on the raised weapon: started at every wind-up, it hung on a tapped pair's tip like antlers.
- A blow's mark rides the struck body's chest (`warBurst`'s `on`), and is kept on the body, narrower above the shoulders
  (`keepOn`): left where the edge met an arm held out, it hung in the air. Through his own eyes it's put where the weapon is
  drawn over the foe (`markInView`, by the arms' own lens), in the effects' turn: his arms are placed in the view after the
  blow is dealt, and read before that it was up to 280 px off the axe.
- The blow's light stands over it, and his weapon's own light over him as he strikes (`AURA_STRIKES`, `entities/player.ts`):
  at the blade's point it burned his collar and fists brighter than the hit, and lit a foe a thrust was only held at.
- **A thrust needs room.** Held ready at a foe within its length he gives ground (`roomToThrust`, `GIVES_GROUND`): stood where
  a cut is struck from, the point lay on the foe the whole hold and letting go moved nothing.
- **Both hands stay on a two-hander**: `lab cleave` fails a strike whose left hand lets go of its grip (`BothHands`). Seen from
  outside, the lower hand's slide along the haft had been first person's alone.

## Timing and the sheath

- **The cut out of the sheath is the chain's own backhand** (`fromDraw`, `CUT.sweep`). It had keys of its own, posed joint by joint:
  the blade stood still in the air after its blow and then jumped, and its trail was folded. His elbow comes over faster in it
  (`hewElbow.drawn`), or the blade goes back on its way. Pose it with `tools/pose/motions/draw-cut.json` and read `its arc bent`.
- **The first tap draws a lone Sword and cuts as it clears the sheath** (`SwordReady.owes`). For a while it only drew, and
  the first tap of a fight hit nothing where main's hit three foes: `npm run lab -- hits cleave --class warrior --gear
  oneHanded --weapon Sword --ab` reads it.
- Heavier weapons are checked longer in the body (`BITES`), and a poke lands as its point goes in, not on the beat alone:
  through a golem's round, a Greatsword was ten frames in before it hurt.

## On another player's screen

- A copy holds a raised strike as its own game does (`brace`), and a raise dropped without a strike is told (`lower`):
  its clock ran on, so it stood at rest after 0.4 s and the blow then came from nowhere. `lab coop --scenarios duel-feint`
  compares the raises' lengths on both screens.

## A fade through his eyes

- `slerpFrame` keeps the way round it set out on. With the two poses near opposite, the shorter way changed sides as the
  place it went to moved, and a maul's head leapt across the view in a frame.
- A cut of the chain is held in the body (`CAUGHT`, `CATCHES`) and the weapon takes a share of it by its weight
  (`BITES`): at 0.033 s and a fifth of that, a sword crossed a body at one speed. Five or six frames in it, then on.
- Through the eyes a two-hander goes from a cut to its guard with no wrist clamp (`homeward` in `warrior.ts`): clamped for
  the length of the fade alone, a maul's head was thrown up out of the view and dropped back.
- A two-hander's lower hand runs up the haft to the other when a cut carries the butt out of its reach (`runsUp`).
- Through his eyes the right forearm comes up from under the view as far as the wrist bends (`drawn`, `back`, `flexed` in
  `CHAIN_EYES`), and the unseen upper arm runs on behind it, bent in whichever plane keeps the forearm's turn in its range
  (`rolls`), from the plane it was in last. Its shoulder hung low under the elbow, the hinge faced the wrong way and the
  forearm was wrung up to 90 degrees past its range. A two-hander's lower arm is
  laid the same way (`forearmBehindHand`). The weapon is never moved for it: turned instead, it flew about.
- **A two-hander lands at its fastest and goes on at one speed** (`HEAVY`, `drivenThrough` in `combat/bite.ts`): let go as
  a sword is, it made up the time it was held and was fastest past the foe, which read as unsure.
- **A tapped cut is checked in the body by both its clocks** (`bitten` in `combat/bite.ts`): his arm and trunk are posed by
  `cleave.stroke.beat`, and only `cleave.beat` was checked, so every tapped cut with every weapon went through a foe as
  through air (from the owner: "weak and unsure"). `tools/pose/test/bite.test.ts` holds it, and the pose studio's
  `held` line reads the head's speed in the body.
- **A two-hander's head flies in one plane** (`greatPlane.ts`): his body's turn and bank carried it up to 60 cm off its line in
  flight (from the owner: "should not change trajectory in mid flight, cause its heavy right?"). The haft is turned the little it
  takes; the pose studio reads it (`its arc bent`, `tools/pose/arc.ts`). Where he is held off a foe's body (`meetStroke`) he's
  let forward over the end of the cut: all in one frame, the head jumped 18 cm.
- **Where a head leaves its plane at the blow, move the hands, not the plane** (`handsFor`, `HANDS` in `greatOwn.ts`): a wrist
  tips the haft only so far, and what is asked past it is off the plane by up to 17 cm. A few centimetres lower took the
  bends from 13 to 22 degrees down to 2 to 12 for all but the Greatsword's return (19). The studio says each cut's bend.
- **He doesn't stop between his cuts** (`RUNS_ON`, `warrior.ts`; `PoseFade.cut`'s `goesOn`): each join faded from a still copy
  of the last pose, so his trunk went from 3 degrees a frame to none for three frames and set off again. The studio's
  `TrunkFlow` says a freeze.
- **Through his eyes a two-hander's forearm follows its hand on the way back to guard too** (`forearmBehindHand`): left to the
  pose's own arm it came in from the hand's far side, the wrist bent 76 degrees in full view.
- **A Greataxe hangs low between its first two cuts** (`hungLow`, `greatOwn.ts`): its head swings on down past his left leg and is torn
  up from there. Fetched up over his shoulder as the sword is, it rose and fell again in a sixth of a second, weightless.
- **A pair's arms hang, or are held up with the elbows at his ribs** (`HANGS`, `AXES_READY`, `SWORDS_READY`, `cleavePose.ts`):
  held out sideways at arm's length, from the owner, "this is too much strain on arms/forearms". A dummy near him no longer
  puts his guard up.
- **Between cuts a two-hander winds over his shoulder** (`greatChain.ts`): it stopped in the last foe for some eleven
  frames. Its return cut goes level at the left: rising, the Greatsword passed over that foe's head and missed.
- Through his eyes a two-hander's edge rolls sooner (`GREAT_ROLLS_ON`): late, his elbow was held up and the sleeve
  covered the view after the hit.
- **A chain stays on its foe while the pointer stays where it is** (`stillOn` in `cleave.ts`): chosen afresh at every
  tap, a foe beside the first swayed into the pointer's line and took each second cut, so a two-hander's third was a turn
  back to the first (`WHEEL`) and its overhead was hardly ever seen. `cleave --shots ...:fight` fails a chain that turns.
- **Through his eyes a two-hander has sweeps of its own** (`GREAT_KEYS`, `chainEyes.ts`): its head comes in at a foe's chest
  from the side. On a one-hander's keys it passed over the heads of the foes beside him as they were flung away.
- **An overhead's head goes down behind his back**, square to his forearms, before it comes over: held up in line with them,
  no wrist could keep the edge on the blow's line, and the arm's fit turned an axe broadside and back over his head
  whatever its palm, elbow or trunk were keyed to.
- **A foe a cut goes through is hurt as the weapon goes through it**, on the way to the first as well (`landing` in
  `cleave.ts`): made to wait by a clock too, a maul's head went through the skeleton on his right unfelt. `cleave --shots`
  says each one gone through unfelt, with where it stood and why it could be passed over (`page/besideHits.ts`).
- **Through his eyes a blow lands on the foe where it is seen** (`turnedOnto`), and those beside it by where his weapon is
  seen (`headSeen`): he turns to face the foe he strikes, and the camera stays, so a foe 8 degrees off the crosshair was
  struck by a maul held in the air beside it, and those beside the first were hurt a metre from it.
- **The shield goes down at his side while a blow goes by** (`letShieldDown`) and stays down till the blade has left his
  left: raised again at the blow's end, the blade passed through it.
- A thrust has its own sound (`thrust` in `core/sounds/warrior.ts`), and what a swing from underneath kills is thrown up.
- Told another strike partway through a raise, his body goes on a moment as it was turning (`GOES_ON`): begun again from a
  stop, his trunk jerked 9 degrees in a frame.
- **A weapon held ready faces the foe** (`CutRoll.facing`, `cleavePose.ts`): in a blow the weapon is rolled in the palm to
  lead with its edge, by the way the hand moves. Held, the hand hardly moves, so it stayed as the last blow had left it, up
  to 89 degrees round: a maul stood broadside over his head (from the owner: "direction of two handed should be facing the
  enemy in strike charge position"). While held it's now turned to the foe. `cleave`'s held scenes and the pose studio read
  the weapon as drawn, never its grip: read by the grip, the same pose passed at 9 degrees.
- **Whoever is pressed to his flank is hurt by the haft** (`isBy`, `HAFT_IT`): read by its head alone, a held maul or axe went
  round outside a husk 0.75 m off and never hurt it. A held side cut takes a foe whose side is in its arc, as a tapped one
  does. `cleave --shots <gear>:<weapon>:backstab` holds it, for every weapon.

- **A trail is lit across the blow alone** (`Blade.quiet`): from where the weapon drops into it, a one-hander's hung straight down
  and turned a corner, and past its end it kinked as the point came back.
- **A trail a frame or two old is a thread** (`young`): at its whole width it was as wide as long, a pale slab at the tip.
- **A chain's first cut after another goes straight up to its raise** (`STRAIGHT_UP`): its keys begin at the low carry, and the
  blade dropped there in three frames, a metre each, and was hauled up again. Read the tip's place in `lab cleave --trace`.
- **Let go of, a trail runs to a point at once** (`letGo`): past beat 1.35 through his eyes the blade is quiet and lays no more of
  it, and the band stood square in the air where it had been.
- **A wound is open on the side it was struck from alone** (`open` in `wound_at`), its middle told from out in front of the skin
  (`clear`). It ran right round: a gash across the back of a skull was on its mouth as the head turned, and looked as if it
  slid. Three guesses at what it rode on went by before `lab cleave --trace` said (its `wounds` lines): read that first.
- **The trail is a crescent, a point at both ends** (`crescent` in `fx/swingTrail.ts`): as wide at the blade as behind it,
  its front was a straight bright side, and a fresh reviewer called it a slab. Through his eyes it is wider (`Blade.laid`),
  brighter (`eyesGlow`) and drawn in less (`eyesDrawnIn`): `nearGlow` dims what is that near, and it was a thread.
  After a change to either, count the flashes: `lab cast cleave --gear dual --weapon Axe --views first --biomes crypt`.
- **How long a two-hander's fist rolls over after a cut, and how high its elbow may ride, go together** (`GREAT_ROLLS_ON` to 1.95,
  `CHAIN_EYES.across` -0.14). Rolled over by 1.7 his elbow jumped 28 cm as a lone cut ended (`lab eyes mouse0`); rolled slower
  with the elbow at -0.2, his sleeve stood across the view for one frame of a held run (`lab cleave` films, no check reads it);
  at -0.1 his wrist passed its range. Run both commands after either.
- **A chained trail narrows by its length** (`measure`), not by its columns: a quick frame fills one gap with many of them, and
  the whole narrowing fell there, a flap with a wave behind it. Smoothing its width, its curve and its age changed nothing in
  the picture, which was the sign that the cause was elsewhere.
- **Over the shoulder a trail is no wider than a share of its length** (`slim`): as wide as the blade was laid, a short one
  was a flap beside him. The fine threads fade to their mean where they are finer than a pixel (a comb). It is
  laid across its path as the eye sees it (`acrossPath`): laid along the blade it was a thread where the blade pointed at the
  eye and a triangle where it turned away. Let go of, it thins out over `letGoFar`: cut at once, a great sweep blinked.
- **A wound is opened round to the side the blade came from** (`CAME_FROM` in `cleave.ts`): the body turns with the blow, and one
  opened straight before him was carried round out of his sight.
- **A wound is never told from past the body's middle** (`openWound`): struck at his far shoulder by a long blade, all the skin
  in sight was behind it and no gash was drawn.
- **A blow's mark goes up from where the blade met the body towards its tip** (`TIPWARD`), as the others see it: the trail is
  the tip's, and a greatsword's sparks flew at the hip while its light crossed the chest.
- **A trail's width and age are evened over a longer way than its edge** (`evenWidths`), through his eyes hardly (`evensEyes`):
  evened as far there, a one-hander's lay outside where the blade had been (`lab trail`, 8% of its light against 5).
- **An upright swing's trail is narrow** (`fallsWide`), told by the plane it swings in: his own head hides its lower point.
- **A one-hander's trail is drawn in towards the blade as a two-hander's is** (`oneDrawnIn`), but through his eyes less.
  With the eyes' share everywhere, an overhead beside a shield was a wedge cut off square.
- **A pair's cut hurts the foe beside him as it goes by, through his eyes too** (`passes`): left to the beat it lands on, the
  axe was four frames gone.
- **A wound is wide in its middle and dark inside** (`wound_at`): one width from end to end read as wire round a skull.
- **A return cut's forearm comes to the hand level or from a little above** (`CHAIN_EYES.returns`, -0.14). Lower, his sleeve
  swung over the whole view for a frame; from well under it (0.5) his wrist bent 66 to 72 degrees. Both are read: `pose`
  says `sleeve flashes across his eyes` and `lab cleave` the wrist. `below` does the same for a raised hold (0.12): at
  0.05 the sleeve crossed as he went from a right hold to a left one, at 0.3 the wrist was past its stop.
- **A cut across is told as one**: a contact's own direction is its slip over the body it met, any way at all, and turned
  gashes upright. `cleave.ts`'s `told` goes by the strike, and the trail's motion counts only where it agrees with it.
