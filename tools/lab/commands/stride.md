# `lab stride`

The hero's run at full speed read as a body in motion: what a picture of one moment can't say. `lab form` holds the
legs' curves to a runner's; this holds how the whole body moves from frame to frame (`page/stride.ts`, its judging in
`page/strideJudge.ts`, unit tested in `test/strideJudge.test.mjs`).

```bash
npm run lab -- stride --class mage                          # every way he holds his weapons, each run
npm run lab -- stride --class mage --runs straight --frames # a line a frame: legs, arms, chest, head, heels, hips
npm run lab -- stride --class mage --canary                 # a fault of each kind planted, which it must catch
npm run lab -- stride --class mage --film --views left,front,third
npm run lab -- stride --class mage --runs straight --sweep "runLegs.behind=0.8|0.87" --lines "joints|slid"
```

It runs him up to speed on `form`'s lane (70 frames), then reads 160: four strides and more. The runs are `straight`,
`aimed`, `shootAhead`, `shootAside` and `shootBack` (attacking 60, 0, 90 and 180 degrees off the way he goes: his
feet and legs alone, as the attack owns his arms) and, filmed, `ahead` (over the shoulder) and `eyes` (through his
eyes). Nine more read 100 frames of a change: `start` and `stop`, `turnAside` and `turnBack` (a square turn and a
half turn at a run), `startAside` and `stopAside` (off from standing and to a stop, attacking square to his way),
`stopAsideLeft` and `stopAhead` (that stop going to his left, and attacking the way he goes) and
`shootTurn` (attacking ahead, then backing up). `strafe` is A and D swapped every 42 frames as he
attacks square to them. The Warrior's attack is tapped in rhythm in all of these, which links his strikes; held down it winds
one blow up and keeps it, and `windAside` reads that, square to his way; `block` is on behind his raised shield, with a shield alone. Three more run him from side to side: `curve` (an S steered by the mouse, over the
shoulder), `weave` (on the keys, from above, 0.5 s a side) and `swerve` (W held, A and D pressed in turn every 0.3 s,
over the shoulder), on ground clear along the whole of its way (`clearGround`: on the
straight runs' lane he ran into a prop half a turn in, and every reading after it was of that). A change has no stride to
follow round, so its loop and its head aren't judged. How a stop or a turn goes depends on where in his stride it comes: `--points 12` makes each at twelve points
spread over one (at one point, and then at four, a turn that slid his feet 9 cm at others read as clean).

**`npm run lab -- strides` is the same measure with no browser** (`headless/stridesShare.mjs`): every hero on every run
in about 15 s on a lent laptop, the engine's own code called where the game calls it. Use it for each try, and
`stride` for the films and a last read in the game. It takes `stride`'s `--runs`, `--gear`, `--frames`, `--tune` and `--canary`, and
`--class` for one hero alone; `--lanes 8` gives every run of every weapon a process of its own, eight at a time (a
Warrior's change over many starts in seconds; only on a lent PC); `--partner` plays him as a partner's screen has him, his legs never told where he is
steered (`intend`). Each run starts from him standing square to the way he is about to go: run after run on
one set-up, a start began with a half turn on the foot he stood on, and read as a slide of 4.5 cm.

**`strides --film` draws the runs instead, with no browser** (`headless/drawBody.mjs`: every triangle of him where his
bones have it, shaded flat, his left leg blue and his right one red): a pose tried and looked at in about a minute on
a busy laptop, where the game took two to five to boot. `--later 24,6` a film for each start, `--views back,left`, and
`--beside "widePlant.on=0"` each again with other values, to lay the two side by side. Building him is most of it, so
ask for several starts at once: each film after the first is 7 s, a hero built afresh for it. The values of `--beside`
are put back after its film (`tunesNow` in `page/tunes.ts`): left set, every pair from the second start on was the same
film twice, and looked like a change that did nothing. What he truly looks like (light, cloth in the wind, the room) is
`stride --film`'s.

What it says, each with its limit in `page/stride.ts`:

- **A planted foot slides** (3 cm at most each time it is down), by the least any point of the boot on the ground moved in
  each frame (`page/bootSlip.ts`): the outline of its sole as drawn and the sole's middle line. Read along the middle
  line alone, a boot that tipped on its edge slid 5 to 8 mm a frame with its edge where it was; by the outline alone, one
  that turned flat about its ball did.
- **A foot is up too short a time or moves too far**: under 6 frames, or over 30 cm in one: a foot put down and taken up
  again at once, or thrown to its landing in a frame.
- **His trunk sways quicker than a body tips over** (45 degrees a second at most, from the furthest to one side to the
  furthest to the other, in the three runs from side to side: `page/strideLean.ts`). His first sway is said alone.
- **His arm, or the leg beside it, goes into his shield** (1 cm at most past its back, every drawn point of either read:
  `page/strideShield.ts`; the fist sits in the hollow of its boss). `--wear chest,hands` dresses him: a bracer is
  thicker than a sleeve, so read both, `--wear none` too. `--offhand Shield|Buckler` picks the shield (`Shield` by
  default): the small one fitted while his arm was 4 cm in the big one.
- **His fist hangs off his shield** (over 5 cm off its back in over 5% of the frames: its bar stands about that far behind
  it over a bracer), or the wrist that holds it goes past its range, read of the hand as drawn. The canary draws the
  shield in over his arm, then holds it off his fist.
- **What he holds goes through his own leg** (3 cm at most into a thigh, a shin or a foot, every corner of it read in
  each hand: `page/strideBlades.ts`; a shield has its own reading, above), and where along the weapon: a blade and a
  pommel are kept off him by different solvers. The canary moves a weapon into his left thigh.
- **He hangs off both feet**: over 12 frames (0.2 s), more than a stride's flight. Read with the slides: feet let go
  sooner slid less and less while, turned back as he attacked, he hovered for 22 frames, both slides and snaps better.
- **A joint snaps**: it turned in one frame many times as far as in the frames round it (`jumps.ts`), fingers left out;
  a leg's only past 18 degrees, as a runner's knee and ankle turn 10 to 17 in the frame his foot lands (no published
  figure was found for them: the limit is the run the owner approved, and the legs before it turned 27 to 40).
- **An arm jumps** (`page/strideArms.ts`): an elbow 8 cm or a wrist 12 cm in a frame on his chest, or what he holds 30
  degrees, and far more than in the frames round it. The joints' turns alone don't tell an elbow thrown over to the other
  side of his arm from an arm that only rolls about its own length: both read as 150 degrees at the shoulder. The canary
  puts an elbow out of its place for a frame and turns what he holds.
- **An arm's, the trunk's or the head's turning changes** by more than 4 degrees from a frame to the next: a joint that
  starts or stops at once. The legs' is said, not judged: a foot that lands stops there.
- **The loop's end misses its start**: a joint is over 4 degrees from where it was a stride before (a leg's,
  over 4 more than the most it turns in a frame: the frames of two strides fall either side of a landing).
- **The head isn't held**: over 6 degrees turning or tilting in all, or 12 nodding.
- **The staff rocks**: it leans over 6 degrees differently through a stride, fore and aft or side to side.
- **The bow rides high**: its top tip under 12 cm below his head's joint, in his eyes from behind them and on his face
  from in front.
- **A foot comes down on the wrong side to push him**, setting off from standing: over 12 cm ahead of his hips while
  his speed changes by 7 m/s² or more, up to 3.6 m/s (past it a runner's foot lands ahead of him, pushed or not: the
  Warrior, by his weight, is still pushed at his third step), of the steps begun since he was sent. The ground pushes a body from its feet through its hips, so they are behind him as
  he speeds up and before him as he brakes (a first step 31 to 38 cm ahead of him read as falling forward onto a brake).
  A turn's is said, not judged: turned back from a run he still faces the way he came as he is pushed back, and no hip
  reaches a foot that far behind it.
- **A joint past a body's range** (`entities/models/anatomy.ts`).
- **His trunk leans too far to a side** as he attacks on the move (`page/strideLean.ts`): over 11 degrees, hips to head.
  Off his aim, and ahead of him (his blow's lean), it is said alone. The Warrior's blows throw his trunk 13 to 26 degrees
  to a side whatever his run does, so his is judged by what his run leans him (`LegIK.leansAside`), 7 degrees at most.
- **A leg comes through his coat** (`page/strideCoat.ts`): over 4 cm into the cloth, or over 10 cm of a thigh showing up
  from the knee where the coat is cut to cover it. Both are read, as cloth dragged up to the hip lies round the thigh
  like a cuff, hardly in it: strafing, the Mage's whole thigh stood out of his robe (26 cm) with the cloth 8 cm in.
- Said and not judged: how far the chest turns on the pelvis, how far the head and hips rise and fall, each arm's
  swing, elbow and wrist, and how late the forearm and the hand follow the part above them (degrees of the stride).

- **Stopping, attacking to a side** (`stopAside`, `stopAsideLeft`), how soon the foot on that side is down 15 cm ahead of
  him: said, never judged, as it depends on where in his stride he lets go. Over six starts of every weapon the Warrior's
  brace brings it 1 to 3 frames sooner (`docs/agents/hero-strikes.md`).

`--film` writes a clip a view (`out/stride/film/<run>_<view>.mp4`, 80 frames at 30 a second), and keeps its frames: a
lent PC has no ffmpeg, so fetch the folder (`loaner get`) and join them here. With `--still` the camera keeps the way it
looked as the film began, so his turning is seen; `--later 24,6` films a stop or a turn from 24 and from 6 frames on in
his stride, the starts a measure of `--points` found at fault. `--beside <values>` films each again on the same page with
those values set (`--tune widePlant.on=1 --beside widePlant.on=0`): a page takes two minutes to boot on a busy PC and a
film 10 s, so a before and after of three starts is one boot, not six.

`--frames` says after each slip of a planted foot why it slipped: `t` turned on its ball, `k` skidded on with him, `s`
the leg short of it, `o` the ankle rolled as far as it goes, the foot tipping onto its edge. Its last columns are how far
each foot is out to its own side of his hips across the way he goes (cm), and how his chest and hips tilt.

A value set by `--tune` or `--sweep` reaches the legs only while the body steps them in the script. The engine's own
legs (`rustLegs.ts`) are made with the hero, before a tune is set.
