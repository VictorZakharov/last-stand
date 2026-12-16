# Warrior Cleave in the lab

Start with `npm run lab -- cleave --class warrior --showcase --weapon Sword --turns --gameview --canary`.
Repeat with `--quarter --plain` to see the plants and handoffs without the trails or shake.
For measurements alone add `--metrics`. This runs the same fight and inputs as `--plain`, including the final
pose after both actors have moved, and skips picture readback and sound.

<!-- sorted -->
- `cleave.ts`: `lab cleave --motion --canary` checks straight combos and the Maul's miss. Read each physical blade
  (`swung`), never the cast point (`tip`, which switches hands). Compare with actual damage frames. The old check
  passed a Maul parked on its target for a quarter second. Watch the release and next gather with `--pictures`.
  The canaries freeze frames in the air, jump the head and report the return late. The full command adds redirects,
  the pack, the Brute and the dropped combo link. For the turning finisher check the actual cast form,
  the pointed dummy and a contact for each payment. Swords and the Greataxe should sweep both dummies.
  A short axe or checked impact can catch only the new one. A later opener must never stand in for a miss.
- `cleaveAnatomy.ts` checks equipped parts against posed head, torso and limb segments in the showcase.
  Count each hand once a tick for overlaps deeper than 5 mm. The independent grid samples the links every
  2 cm. At 60 Hz it also checks three interpolated poses per interval. At 0.25× the real poses already run
  at 240 Hz, so use the pose columns there. The limb volumes approximate the body under armour.
  Wrist and tip speed are measured in the chest frame so a pivot by itself does not read as an arm swing.
  A canary places a prop through the middle of an arm, away from both joints. A Maul can meet the
  Brute's leaning head or ribs out in front of the upright body. Check the visible head against his
  pose before recoil at that contact. On a crossing finisher, follow the hand that paid the hit
  back through the windup, including when the other shoulder led the turn.
- `cleaveContacts.ts` samples both full sword segments against each live capsule every posed frame in the Sword
  showcase. A grid independent of the game's projection checks the spare hand and recovery too. The minimum
  gap during an interpolated frame can be negative even when both rendered poses are clear. Use `--quarter`
  for four times as many real simulation poses. The showcase reports signed surface travel and closing distance
  in mm at each paid contact and its height in cm. Only the Warrior's damage counts. A Brute can kill a husk
  during another actor's recovery. Compare `--weapon Sword`, `--weapon Axe`, `--weapon Greataxe` and `--weapon Maul`.
- `cleaveDrive.ts`, `cleaveSupport.ts` check the 133 ms before each strike in the live three-foe turn.
  Read the soles against the ground, then the pelvis and attacking shoulder in the root's frame. A fast
  blade used to pass with the hips moving backwards on the return. The belt must have moved and turned
  a tick before contact. Measure the low turn's rise vertically. Freeze each input in turn to check detection.
  A discontinuity report includes the pass and pivot phases around the worst frame. Losing both in a crowd
  moved a wrist about 70 cm in one frame.
- `cleaveHand.ts` reads the two physical tips separately in the moving hero frame. Look at the whole
  1/60 s interval even on the quarter clock. Taking only the faster tip let the other arm stall.
  Keep the stricter peak check at joins in `--links`. Reset a trace only across a real break in motion.
  For paired Swords, `--links` and the `--physics` showcase also read the local Y axes of both carried grips
  in world space, from the first guard through the release. The old guard started 5° apart and the five-hit
  chain spent 57% of the quarter-speed run under 30°. Count both the total time and longest stretch below
  that angle. A brief crossing is fine. The canary holds the swords parallel for seven game frames.
  With `--physics`, the three-foe `--turns` and `--encounter corner` showcases count the first paid
  hand per cast (a sweep can hit two bodies). Check that it changes on each handoff, with at least
  10 cm of independent tip travel in the moving chest's frame over the 100 ms before the other hand
  lands. The last hit needs no new windup. Film through release and check both grips below the
  shoulders with both points down throughout the last 200 ms. The canaries repeat a hand, freeze
  the waiting tip and leave one point up.
- `cleaveInputs.ts`, `cleaveShowcase.ts` record a lone Sword against a live Brute with
  `lab cleave --class warrior --showcase --gear oneHanded --weapon Sword --gameview --canary`.
  It runs into the opening cut. Add `--encounter brute` to start up close with no movement input,
  `--quarter --plain` for a separate 240 Hz run without effects, or `--metrics` to skip film.
  The return uses the same hand. A turn can land during follow-through, so wait for the hit before
  moving the pointer. Read draw (mm along the edge) beside travel across the surface on the straight chain,
  and check both the upright body and moving limbs. A contact between clear poses can look like a miss.
- `cleaveInputs.ts`, `cleaveShowcase.ts`: `lab cleave --showcase --weapon Sword` records actual held input against a live
  pack. Maul holds on a Brute and Greataxe taps each link. Read the keys on every simulation frame. Project the
  aimed point through the moving spectator camera. The run writes 30 fps JPEGs and stereo fight.wav in a fresh
  take folder. `--pictures` samples the same fight twice a second. Use the drawn hands in range checks.
  With Maul or Mace, measure the head centre against the Brute's rounded body from damage through the rebound,
  and its root tilt on each surviving hit. The old Mace could deal damage 35 cm short, then sink 65 cm into it.
  Use `--quarter` to run the actual fight on the dev clock at 0.25× and `--gameview` for the closest gameplay zoom.
  In that view put the keys above the action and draw the mouse where the game read it. Aim along the same line
  inside the viewport when a foe is still outside it. The real-time take has audio and the plain take is silent.
  Time scaling changes the integration step, so kills may land on different frames. Inspect the initial reaction
  and first 1/60 s of drift as well as peak recoil. Check the pose in the recording too.
  Read the change in world lean at each hit. On a return the Brute is still leaning into the previous blow.
  Measure the active hand's travel in hero space up to damage, excluding the follow-through. A running
  hero, an idle blade or contact followed by a late swing must not pass. `--canary` checks the swing gate
  and a second hit during the first catch step.
  Sync the crowd rig before reading head and hands in the model's own frame. A shove alone should measure zero.
  Compare the first 1/60 s of shoulder travel to the later hip drop. Root tilt measures direction in world space,
  but can't measure the onset of a planted reaction. Check it against the arc through each separate victim.
  Add `--receive` to start mid-windup. Mace must lose the cast to a slam and start again on held input.
  Sword must finish the same cast through a Husk's hit, with a measurable delay on the swing clock.
- `cleaveLinks.ts`: `lab cleave --links --quarter --film --canary` runs five held dual attacks with dev time
  at 0.25× and records a silent 30 fps take. Omit `--quarter` for real time or `--film` for numbers alone.
  Watch the two physical tips and the angle of the chest within 50 ms either side of each new cast. Per-action
  fades hid a reset to the next guard within 65 ms, even when every blow passed the older timing checks.
  Read the three grip/tip speeds around the peak. An extra 12 ms of lead on a standing opener caused
  a 35 m/s tip spike with the grip still near 6 m/s. Anticipate the step separately from the arms.
  Add `--weapon Mace` for the single-hand sequence or `--weapon Mace --gear shield` for the shield.
  Read head displacement over the 50 ms before damage, the following 50 ms of contact and the next 50 ms of
  release, plus body travel over the preceding 100 ms. A deliberate stop must give way to a rebound.
  A fast recovery alone can hide a weak approach. Use `--gear dual` for the handoff check with two Maces.
- `cleavePhysics.ts` draws the two tip trails, speeds, foot states and estimated centre of mass. Add
  `--physics` to the Sword showcase. Read motion after IK separately from the reduced controller's
  energy and yaw momentum. Positions and speeds are relative to the travelling root. The motors' masses
  and inertias are animation parameters, so these estimates only compare runs on this rig. A stance
  offset applied after integration moved the head twice on the first tick of the new attack.
  The multiplier after each impulse is the striking hand’s pending damage scale before stats, armour and crits.
  Re-run the same inputs with `--legacy` to see the previous controller. Choose `--turns` for two
  rear switches or `--encounter corner` for the live side switch. With `--encounter miss`, `husk` or
  `brute`, hold the same aim through the opener. On a miss he turns to the approaching enemy on release.
  Add `--receive` to `--encounter brute` for a slam during windup. Use `--receive` alone for a light hit.
  `--pictures --plain` checks the same encounter without recording every frame. Leave off `--physics`
  for a player view with just the input display.
- `cleaveSequence.ts`: `lab cleave --sequence --canary` changes aim from a distant target back to a close one
  during a long pursuit. The original wait was 97 frames. Keep the blade joints even on the frame the trail
  turns off between casts. Check two whole Maul combos, especially the transition from finisher to opener.
  `--film` adds diagnostic frames at 20 fps, in `out/cleave/frames`.
- `cleaveStudy.ts` isolates a draw tap and a second tap against a stationary Brute with an empty off hand. Run
  `lab cleave --showcase --gear oneHanded --weapon Sword --encounter study --canary` and add
  `--quarter` for a separate 240 Hz simulation. Compare damage events, measured draw, the actor roots,
  chest-frame speed and the longest contact after both rigs update. The latter can differ from
  the continuous patch at damage. Damage rolls use the ordinary random spread. A still prop and
  movement shared with the target are negative cases in `test/swordStroke.test.mjs`.
  Use `--metrics` for no pictures. Without it, every tick saved has three images, gameplay, side
  and front of the Brute. The names share a frame number with prefixes empty, `side-` and `front-`.
  At quarter speed save every other tick. Read those same frames at 120 fps for real time and
  30 fps for slow playback. `--pictures` samples the whole draw and return and puts the third
  camera at the left hip. `--gameview` keeps only gameplay, from the belt through the timeout.
  Gameplay alone includes effects and a synchronized `fight.wav`. Use `--plain` to see the motion
  without them. The three-angle, picture and measurement runs stay silent.
  At normal speed it adds the moving tap and a hold from the belt. `--metrics` checks all three
  at either speed. `cleaveBelt.ts` reads both arms against the torso and the free left arm against
  the case. During the held attack the cursor sweeps behind the hero after the gather. Require the
  pointer to actually cross behind him and the original strike to land without turning. Check the
  visible Sword's total rotation between 70% of windup and halfway through recovery against the
  direct angle between those poses. The old opener spent about 22 extra degrees changing direction.
  A forward jab with a rigid prop can pass that test. `Sweep` compares the lateral spans of tip and
  grip along the same fixed camera-independent axis. During release the point must cover at least
  1.35 m more than the grip. Near contact the grip must retreat less than 10 cm. `--canary` tests
  a tip that follows the hand and a second reach with 19 cm of pullback.
  `Exit` checks projection in the fixed 1280 × 720 game view. The point must extend 36 px past both
  the hip and left shoulder for at least 32 ms during the last half of the follow-through. The same
  cut looked clear from the front yet disappeared behind the tunic from this angle. A single frame
  outside the torso fails. Review the film too, as the projected joints only approximate the outline.
  Compare with `live stage 60,69,72,76,81,84,180 cut --views front,side` to isolate the pose.
  Check the wrist crossing the front of the waist in both directions. A seated Sword
  alone once hid an elbow going through the chest on the way back.
  `carryAudit.ts` reads both final visible hands after the finger poses, the actual grip, torso,
  exposed blade and case. Watch turnR/L in degrees per tick, lipStep and braceGap in mm, and the
  first failing lane and frame. Each pose gets four broken readings per arm (bent wrist with a
  seated grip, misplaced grip, forearm too far round, elbow beyond its stop). A grip check alone
  passed a hand bent 87 degrees against the cuff. Check front, belt, side and overhead even on a
  passing run. The limb and trunk shapes approximate skin and do not cover individual clothing seams.
- `cleaveTurns.ts`: `lab cleave --turns --canary` runs both rear shoulders back to back, a side switch and a change
  of aim three frames into the final cast. The lone Sword must stay inside the walk cap. Only on the
  walking strides between attacks does tip speed follow gait. Keep checking freezes, pivots and the
  actual swings at both ends. Check changes in angular velocity as well as peak speed. The old
  constant-speed pivot passed the snap test even though it started and stopped in a single frame.
  A missed target prints the last ten tip clearances in plan view and heights above the hero's base in cm.
  Check both. On a six-metre reversal the tip crossed the dummy's outline 1.94 m up and missed its head.
  `lab cleave --showcase --turns --weapon Sword` isolates a live reversal on a fixed bearing, optionally at
  `--quarter`. The third blow must follow a turn of at least 149°. Use `--gear twoHanded --weapon Maul`
  for one measured route without the showcase. Alongside average slip, check the worst frame with the
  sole on the ground at both ends. A boot already 7 cm up at toe-off could still read as planted.
  Dual runs each offhand with the selected main hand. Compare the visible mesh's +X with the head's motion relative to the
  travelling hero, keeping the sign on a single Axe. Use the actual recipient and the striking hand. An idle hand
  crossing the lane can hide a miss, and a frozen wrist on a running hero can pass a world-speed check. The
  canaries break support, turn direction, motion, arc and edge alignment in copies of a measured reversal.
