# Highwarden interaction and animation checks

Compare with `6d9afe95` on #1771. **Lab** and **Studio** mark specific regression assertions. **Inspect** marks a code or pose review, with the scene to check in motion. The numbered list includes visual defects. Props added solely as decoration are outside the count.

Run `npm run castle -- motion` for the ward and `npm run castle -- --keep motion` for the keep. Both follow each actor through ten assignments, check finite joint transforms and follow changes of shift. For the layout, run `npm run castle -- check`. In the lab run `castle --screen 844x390@3 --boot low@518400` and `coop --scenarios castle --boot low@518400`.

## Player and partner

| # | Problem | Correction and check |
|---|---|---|
| 1 | The hero reached across the body for a chair rail. | Use the near hand on the diagonal approach. **Lab** shoulder range during chair entry. |
| 2 | The wrist twisted past its limit between valid chair poses. | Refit the blended arm at the wrist. **Lab** wrist range while rising. |
| 3 | A partner upstairs was drawn on the observer's floor. | Replay the sender's floor with the pose, including feet. **Lab** players trade places on and under the bridge. |
| 4 | Occupancy could reserve a seat through a ceiling. | Discard remote sit reports from another floor. **Inspect** occupied upper seat from the lower level. |
| 5 | A downstairs sit report at the board's coordinates qualified for an upstairs chess reach. | Check the partner's storey before taking control of the hand. **Inspect** peer hand release. |
| 6 | The castellan's chair had no interaction and the table occupied its standing spot. | Register its collision circles and leave approach space. **Lab** chair in the ward. |
| 7 | All four great hall benches were collision only. | Register their lengths with a free aisle side. **Lab** all four midpoints. |
| 8 | A single partner reserved the entire length of a tap-to-sit bench. | Reserve the occupied section. **Inspect** sit at opposite ends. |

## Rounds and hands

| # | Problem | Correction and check |
|---|---|---|
| 9 | Each role relaunched all hero hand workers and reset the mobile sculpt setting. | Reuse the boot sculpts. **Inspect** one warm-up per page. |
| 10 | A failed preparation stayed rejected on subsequent entrances. | Evict rejected role and room promises. **Inspect** retry after a failed load. |
| 11 | A moving worker could start a task several centimetres off the mark. | Finish the walk to the station and zero arrival speed. **Inspect** approaching the second stable. |
| 12 | Talking to a walking speaker let them coast away. | Suppress displacement as soon as conversation starts. **Inspect** catch a worker between stops. |
| 13 | A worker kept advancing into a blocking player while decelerating. | Test the blocking cone before applying residual speed. **Inspect** step into the patrol path. |
| 14 | Waiting by a worker repeated the first task when the stop timer wrapped. | Hold an idle pose until departure. **Inspect** wait by a completed stop. |
| 15 | Approaching from the exact position of a speaker produced a zero-length stand direction. | Fall back to the speaker's forward axis. **Inspect** overlapping talk target. |
| 16 | Same-height guards swayed in lockstep. | Offset idle movement by watch post. **Inspect** both sentries at the door. |
| 17 | Both hands pinched during a one-handed task. | Select the working hand for the folio, seasoning and whistle. **Inspect** free fingers on the opposite hand. |
| 18 | A pointing hand bent only the middle knuckles of the other fingers. | Close the base and end joints as well. **Inspect** cart signal. |
| 19 | Beckoning moved the wrist with static fingers. | Turn the palm up and curl through two beats. **Inspect** the runner signal. |
| 20 | The listening hand showed the back of the hand to the ear. | Turn the palm inward and point fingertips upward. **Inspect** the bell signal. |
| 21 | The guard's halt and wave used the same wrist orientation as a spear grip. | Orient the free palm outward and solve the spear independently. **Inspect** entry guard from the front. |
| 22 | A strip across the backs of clothes interpolated around the entire weave. | Unwrap each triangle across the cylindrical seam. **Inspect** rear view of a coat. |

## Yard and garden

| # | Problem | Correction and check |
|---|---|---|
| 23 | Breathing spread the horses' feet sideways. | Animate only the barrel. **Inspect** planted hooves. |
| 24 | The groom followed the previous frame's horse head. | Pose animals before hand targets. **Inspect** moving noseband. |
| 25 | Ears snapped backward at the first petting frame. | Ease from alert to relaxed ear angles. **Inspect** start and end of a stroke. |
| 26 | A head shake stopped mid-swing on approach. | Attenuate the shake as the animal settles. **Inspect** walk up during a shake. |
| 27 | Tobin offered feed from metres outside the chestnut's stall. | Move the offer to Sorrel's stop and solve against the lowered muzzle. **Studio** oats distance. |
| 28 | The brush passed through the empty hand while cleaning the pad. | Support the pad on the palm and sweep the bristles across it. **Studio** three rows of contact and both tools tracked from belt to hand and back. |
| 29 | A perched raven floated in the air after cutting the wall. | Follow its wall's visibility. **Inspect** cut the near side after a flight. |
| 30 | Random wall perches overlapped sentry posts. | Give each bird a clear stretch of parapet. **Inspect** both wall walks. |
| 31 | Repeated hops took ravens inside scenery or out of the yard. | Check the destination against the ward and solids. **Inspect** chase a raven toward a stall. |
| 32 | The landing check tested the centre of a pecking area before adding a random offset. | Check the final point for hero distance and clearance. **Inspect** wait under a returning bird. |
| 33 | Birds could hop onto an occupied feeding spot. | Check separation from the other birds. **Inspect** clustered birds. |
| 34 | A long flight across the ward took as long as a short hop to the wall. | Scale travel time and clearance by distance. **Inspect** flights to opposite walls. |
| 35 | A raven's head snapped down mid-peck when the peck window opened. | Ease the peck weight. **Inspect** a feeding cycle. |
| 36 | The sideways tail angle froze for the entire flight. | Centre the tail on takeoff and bank in the air. **Inspect** launch and landing. |
| 37 | The carrier's emptying gesture tipped only the beam, leaving both pails vertical. | Pivot the working pail around its bail and start the stream at the lowered rim. **Studio** distinct streams. |
| 38 | Both buckets stayed full on the walk back from pouring. | Track the water level in each pail between refills. **Inspect** walk back to the well. |
| 39 | The water surface leaned with the bucket's swing. | Counter the tilt of the water as its level falls. **Inspect** pouring stroke. |
| 40 | The lower staves and bottom of the pails were open from inside. | Close the walls and fit a wood base under the water. **Inspect** view into an emptied pail. |

## Work surfaces and tools

| # | Problem | Correction and check |
|---|---|---|
| 41 | Inspecting the keep keys left the ring on the belt and a quill in hand. | Hang the ring from the inspecting hand. **Studio** quill visibility. |
| 42 | The castellan sealed orders with an empty left fist. | Seat a signet in the right hand over the paper. **Studio** stamping height. |
| 43 | The duty sheet and folio stayed flat during a page turn. | Rotate a leaf about the spine in time with the left hand. **Studio** page angle. |
| 44 | The chronicler dipped the nib beside the ink. | Move the well within reach and aim from the seated grip. **Studio** distance from the ink surface. |
| 45 | The chronicler examined the feather end of the pen. | Reverse the inspection grip to raise the nib. **Inspect** by the window. |
| 46 | The gallery page carried a jug through two-handed blanket checks. | Free the hands except for the toast. **Studio** pitcher visibility. |
| 47 | The quartermaster kept the oiling rag while counting hooks. | Show the rag only for oiling and buffing. **Studio** free hand. |
| 48 | Testing sword balance pointed the blade at the floor. | Balance horizontally with a wrist-driven pitch. **Inspect** last armoury stop. |
| 49 | The dough pulsed while the baker dusted it with flour. | Tie compression to actual kneading, pressing and rolling. **Studio** resting dough height. |
| 50 | The baker rolled flatbread without a tool. | Fit the roller through the two fist centres and rotate by distance. **Studio** working height and duration. |
| 51 | A ladle followed the fanning and seasoning gestures out of the pot. | Keep it in hand for stirring and sampling only. **Studio** ladle visibility. |
| 52 | The gallery page pulled the right wrist back to a serving pose during a wave, bow or point. | Apply the napkin pose only when serving. **Inspect** signals on the bridge. |
| 53 | Long gaps between the grey horse's locks showed bare coat in stripes down the neck. | Join the roots along the crest and vary the fall on both sides. **Inspect** Old Pepper from inside his stall. |
