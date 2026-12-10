# `lab trials`' checks, and `lab runes`

Notes on the modules of `lab trials` and `lab trialscost` (the Trials' way in and the Stone Chamber), a bullet a
module, in their alphabetical place: moved out of [`AGENTS.md`](AGENTS.md) as it passed 60k characters.

- `runesOnStone.ts`: `lab runes` reads every mesh marked `runesOnStone` (the sunken stair's runes, the tunnel
  portal's threads, the Deep's shrines' rings; the Deep is built for it) against the place's opaque stone, cut into
  chunks: points every centimetre along each triangle's edges, half a millimetre in from them, and its middle, cast
  along its face's normal from 5 cm either side, each within 6 mm off and 3 mm into what it meets. A point read on
  the edge itself passed between the thread's triangle and its neighbour and read the stone behind. Triangles within
  4 cm of each other are one rune, and a fault names the mesh met (a chunk carries its mesh's name, `rayChunks.ts`):
  named, the shrines' "rings under stone" were their coping laid across them. Its canary lays a copy of a stair rune
  0.2 m along its face (across a joint) and one 3 cm off it.
- `trialBlows.ts`: `lab trialfight`'s guardians' blows of round 18 (Kenneth: the Sentinels "a ranged throw and a
  sweeping slash", the Guardian "an impressive close attack with wind-up and impact"): a Sentinel's slash and thrown
  stone and the Guardian's smite, each brought on by its own AI, pictured as a strip of four moments from above and
  close up (`trial-slash-N`, `trial-stone-N`, `trial-smite-N`, each with `-pose-N`), then held to its warning: the
  hero left where it's aimed must be met, stepped 0.6 m past its warning's edge 12 frames after it shows he must not
  be. What met him is the game's own count (`GUARDIAN_HITS.met` in src/entities/deepstone.ts), read through the module's
  namespace so an A/B's older commit says it has none. Read by his life, a second Sentinel woken during the walks'
  reads walked up and slashed him where he'd stepped out (the other awake ones are put back to sleep meanwhile, the
  sleeping ones' wakes and the Guardian's `comesAfter` put off: its 32 s ran out in the stone's frames). The slash's
  arc was first swung along the Sentinel's facing as it struck, which had turned after the hero: it's swung along the
  way it was warned. Its canary strikes 1.5 times wider than warned (`GUARDIAN_HITS.wider`): each step out is met.
- `trialWalkClip.ts`: `lab trialfight`'s walk reads how far a guardian's legs stand through what hangs over them
  (round 18, Kenneth: no leg clipping through the tabard or plates): each tabard by its plate's outline and faces
  in its joint's space, each tasset by the least radius of its shell in bins of angle and height, against the
  thighs' and knees' vertices, every frame it isn't acting; past 1 cm is a fault, and its deepest frame is pictured
  from either side (`trial-deepstone-walk-legs`). The tabards swung by the thigh's Euler before the leg IK read 55 to
  106 cm: what hangs is posed after the IK, from the thighs' quaternions. Swung by the thighs alone a bent knee and
  its calf still came 20 to 49 cm through: the tabards now swing the least that clears the legs' plates
  (`clearSwing` in models/deepstone.ts) and ride out off the belt where a raised thigh's top meets them (`rideOut`),
  the front one narrowed to hang between the thighs. A commit whose joints are unnamed reads nothing and says so.
  Its canary (`--canary`) walks the Guardian with what hangs held still (`GUARDIAN_WALK.skirts` 0): 118 cm.
- `trialWalk.ts`: `lab trialfight`'s walk measure: a guardian set on a lane over the island's open south floor
  (`WALK_LANE` in trialFight.ts) walks at the hero, stood at its far end and seen from above, and its ankles are read
  as its model poses them for 180 frames after 60 to settle. A planted foot (its ankle within 1.5 cm of its lowest)
  may slide 1.5 cm a frame, an ankle may move 3.5 times the body's and 1 cm more. Left out of the read: a frame the
  body was pushed (a prop, a foe), one its leg IK was off (`Enemy.seenNear`: out of the camera's view the IK lets go
  and plants the feet afresh as it comes back, a 60 cm jump), one in an action (a slam as it reaches him); the walk
  must be seen half the read. What went wrong first: walked at a hero across the stone, the Guardian found no path 2 m
  wide through the ruins and pressed into the altar's boulders (the battleground's room is phase B's), the canary's
  walk wedged where the first left it, over the shoulder the camera behind him lost the foe half the read, at 4 cm an
  ankle rolling round its heel read as a 2 cm slide (`lab feet` reads a sole for that), and read 30 frames after
  it's set on the lane the IK's fresh plant read as both ankles jumping 26 and 40 cm. Its canary brings the
  Sentinels' old walk back (`GUARDIAN_WALK`: its cycle snapped to sixths, no leg IK): snapped alone, the IK kept the
  feet planted and the canary passed clean. It reads how far forward a thigh swings too (`thighForward`, from the
  hip's joint to the knee's along its facing, at most `KNEE_MOST`): Kenneth's round 16 found the knees "going up to
  high", and the read showed the guardians walking in a crouch, their hips their legs' length over the floor with the
  sabatons lifting the ankles 0.16 off it, the knees bent 55 degrees on a planted foot and the thighs swung 65 to 73
  degrees (`STAND_UP` in models/deepstone.ts: 46 to 56 now, their middle 39 to 41 from 52 to 54). Quicker, shorter steps
  (`EnemyDef.gait`) and a smaller bob and knee in the cycle moved it a degree or two: the leg IK takes them over.
- `trialFight.ts`: `lab trialfight` presses the stone's Begin as a player does and steps the browser too till
  the fight's foes are readied (their warm-up runs on its time). Its pictures are `lab.screen`, the camera placed
  behind him (`faceCamera`, `settleCamera`): `lab.picture`'s crops round the hero showed only him. But a
  Sentinel's wake and the Guardian's whole body are `lab.picture` framed on the foe itself (`at`), the hero stood
  behind it and the close-up's front his facing's: over his shoulder a column or he himself hid the wake, and
  framed from before the Guardian the camera stood in the Waking Stone's lightning (it's pictured from its side). The
  beam is pictured from above: over his shoulder it's seen down its length, a white blot over him. The Guardian is
  held at one spot by a frame callback and its attacks brought on by its bag's turn (`brain.turn`); the stamp
  needs its second phase (`fx('bossPhase')` first), and its lights its bag's third (`turn` 1), pictured from 13 m.
  The canary clears every circle on the beam's line: with the columns alone taken out, the fallen drum behind one
  still stopped it 0.2 m short of him. The rise's strip checks he's lifted to the stone's middle and no further, and
  pictures him drawn into its black hole (`drawnIn`: halfway and near its end, his size under 0.6 of his own). The
  Guardian is pictured close from behind and before too (`trial-deepstone-back`), where its plates' insides showed.
- `trials.ts`: the shut stair held at must be heard (`shutCrack`: round 15's "satisfying sound", its fallen stone shoved, `rubbleSounds.shut` counted as the hold tries it; the lock is the game's own `trialsLock`, put back so after the canary lets it go). What it sounds like and how loud is `lab sound rubble.shut` (-37.5 dB over its loudest half second); going down plays the teleport now (`lab waysound`).
- `trials.ts`, `trialsCavern.ts`, `trialsStone.ts`, `trialsTunnel.ts`: the tunnel and the chamber's pieces (`trialsTunnel.ts`): pictured over his shoulder as he arrives and goes down, and from the free camera; the stair up climbed with W held from the way up's stand (`stairUpClimbed`: how far, his feet on its slope, Climb out's reach every frame; it found the guard round the island's edge stopping him short of the mist's box), the stairs walked with W held, his body's height (`obj.position.y`, never `pos.y`, the floor's plane) held to `groundHeight` within 0.25 m (the game damps it, so it trails a ramp by 0.21); every point of the room as drawn within 120 m (a merged mesh hides a stray part's group, so it reads the room's meshes as merged); the walls from 192 eyes, a slice cut more than π/16 off the eye's way a problem, its canary the slice across cut. Round 6 pictures the crack looked up from the tunnel (its daylight over the
  rockfall), a boulder up close, the rim's stones, and the towers from back on the island, 10 m up (round 7: from a
  step past the rim the nearest tower filled the frame like a wall), and from the rim at a man's eyes (round 8). The chamber is walked at its rim 7 ways from its middle, W held till he stops (`walkTillStopped`: held on against the guard, his legs were thrown), and must stop 0.3 m short of the rim or more; its canary lets the wall go and he must be found past it. It says what the engine draws through his eyes and at the rim (`countedFrame`), and pictures the drop and the roof from the free camera. The stone's light is read off the engine's frame in a box round its middle, frame by frame over 6 s (more than one whole pulse of 0.22 a second): at its dimmest brighter than the frame round it, rising over its dimmest across the pulse, and its rises through its middle (with a margin, so noise counts none) under 1.5 a second. The stone's group hidden is its canary. The crack before the quest is held 1.5 times its hold and must leave him in the village (the canary lets the lock go). Hollis is asked at wave 14 and 15, his talk's lines shown by a click before its replies are read. With the quest taken up the quest card is laid out as `quest`'s check has it and no two of its lines may overlap (`trialsTracker.ts`, its canary `quest`'s title on one line): the step, said on one line, ran past the card's edge on #1130's preview, cut mid-word, and no check had shown the card with this quest.
- `trialsCost.ts`: `lab trialscost` times the Stone Chamber's frame on the engine's GPU clock where the player stands
  (through his eyes at the way in, over his shoulder at the rim, as `lab trials` counts them), played as a device
  (`--device phone`: its screen at more pixels, its quality). The GPU is shared, and one tree's median read 122 ms
  in a run and 29 in the next: each stand is drawn whole first (`drawnWhole`), and the best quarter of 48 frames
  is said beside the median. Its canary is the frame drawn twice, read at 1.5 times once or more. The chamber is
  reached through Hollis's quest and the crack (`intoChamber`), which `perf --device` never walks.
- `trialsCrystals.ts`: `lab trials` tests every crystal shaft against its own rock and the rock it grows out of as drawn (`CRYSTALS_GROWN`, dev builds: a room's merge joins every rock mesh into one), never against the shape the game roots it by: every corner of its foot 2 cm inside, and nothing of it in rock again past where it comes out (a pass through a dent of its own lumpy rock is counted apart, no fault). Inside is by the parity of the faces a ray crosses, three rays voting: winding is never read, as the towers' faces are wound facing in. Straight up, the rays ran along the towers' upright facets and their count flipped deep in the air; they climb at 45 degrees three ways round. A wall cluster is read against every slice and the roof (a ray from by a slice's edge crosses its neighbour). Before round 17's fix (read as a whole room's rock): 849 of 1,252 tower and cliff shafts with a foot in the air, 86 of the floor's 132, 101 of the walls' 360; now none. Its canary lifts a tower shaft out till its foot is 0.3 m out of the rock. Close-ups from under a cluster were tried and dropped: a free eye near a wall has its slice cut away (black), and under a tower its dark rock filled the frame; `trials-towers` and `trials-towers-eye` show the clusters as played.
- `trialsSpires.ts`, `trialsInside.ts`: `lab trials` tests every stalagmite against the island's rock as built
  (`TRIALS_ROCK`, the merged rock's geometry and its pieces' runs of points, dev builds: a room's merge folds its
  mesh away, so it's read off the record, not the mesh): no point of a spire inside a rock or another spire, nor of a
  rock inside a spire, a point inside a closed piece by the parity of a skewed ray's crossings (`pointInside`, unit
  tested: an axis ray lands on the corners two triangles share). With the placement's clearance off it read round 7's
  fault, two spires 411 and 83 points into boulders. Its canary moves a copy of a rock onto the first spire's foot.
- `trialsUnarmed.ts`: a room is shown in the village's place, and the chamber's cavern spreads over the training
  yard's ground: there the yard's test armed him and the yard's dummies' names showed on the cave wall (Kenneth's
  round 9). He's stood over the yard's middle in the chamber: unarmed, no name shown; its canary in the yard itself.
- `trialsWays.ts`: `lab trials` walks the hero from the grass beside each of the hall's wings to the sunken stair's
  stand of himself (`walkTo`, the walk's planner, as a click on it sends him), and fails a way he doesn't come by or
  that crosses the hall's middle line before its back (Kenneth's round 14: "make sure accesible from both sides").
  Its canary lays a row of stones across the west way, put into the place's own obstacles and taken out again (the
  planner's grid is made afresh when what stands changes, `standingOf` in src/world/walkPath.ts).
- `deepstoneBeamWidth.ts`: `lab trialfight` holds the Guardian's beam to the width it hurts (round 18, Kenneth of
  366.png: narrower, dimmer, its warning as wide as its hit): its warning's lane once locked and its glow as it
  burns each within 5% of `DEEPSTONE.beam.width` (0.8 m, from 1.3), its haze within 1.2 of it breathing (it reached
  1.57) and its core inside the glow, read off the meshes the engine is handed. The warning was a thin line 0.12 m
  wide round a hit 1.3 m wide, and its haze 2 m. Its canary draws the beam as it was (`holdOldBeam`). A commit
  before round 18 names no width mesh: its glow is read as its narrowest stretched glow there.
