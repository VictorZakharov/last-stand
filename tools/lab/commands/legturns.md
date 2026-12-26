# `lab legturns`

A leg handed over between a hero's pose and the leg IK, and back (`page/legTurns.ts`): the warrior's lunges, spin,
charges and leap, the ranger's Moonleap, and every hero's sit by a log, a stone and a fire and at two chessboards, the
tavern's stool and the library's chair, up again as the board's panel closes (`page/legMoves.ts`). By name, three other
bodies' too (`page/legMovesOthers.ts`): a Stone Sentinel woken off its knee, and Bertram and Odo called to their
boards, sat there and gone back to work. Each
thigh, knee and ankle's own turn is followed frame by frame, and one that turns 8 degrees or more in a single frame, and
3 times what the frames round it do, has snapped (`page/legTurnRead.ts`, unit tested). How far apart the feet are
across the hips is read each frame too: a left foot 5 cm or more to the right of the right one for over 8 frames, the
body standing (under 0.3 m/s), is a problem. Walking, it is a step over the other foot: Odo takes his corners round
his stands so, for 21 to 27 frames, on every side of an A/B.

```bash
npm run lab -- legturns --class warrior                          # every move of his
npm run lab -- legturns --class mage --moves sitLog,sitFire      # two of them
npm run lab -- legturns --moves wake,chessBertram,chessOdo       # the other bodies'
npm run lab -- legturns --class warrior --ab                     # beside main
npm run lab -- legturns --class warrior --moves charge --trace --span 0,60   # each joint, a line a frame
npm run lab -- legturns --class warrior --tune legsRust.on=0     # the script's solver, not the engine's
npm run lab -- legturns --class warrior --film                   # a clip a move, from his side and his front
npm run lab -- legturns --class warrior --canary                 # a knee turned 20 degrees further, the feet swapped
```

Each snap is told apart by whose it is, and only the hand-over's is a problem:

- **the hand-over's**: the leg was part the pose's and part the solver's, or had just come to be the solver's whole;
- **the pose's**: the pose itself turned the joint half as far or more in that frame (a dash's stride, a leap's tuck);
- **the solver's**: the leg was the solver's whole, or all but (0.97 of it), before and after (a step of his gait);
- **the floor's**: the solver left the joint nearly still, and the model lifted the foot out of the floor after it
  (`groundFeet`).

`--trace` writes, for each frame, how much of each leg is the solver's, then each joint's turn as shown and, after a
slash, as the pose had it, then what each foot is doing (down, or how far through its step), its ankle's height and way
out from its hip (cm), how far its sole is tipped, the hips' height and how far apart the feet are across them.

What it was made for: the solver copied the pose over the leg it had solved and then turned that towards itself, so a
leg was the pose's whole until its share came to one, and jumped to the planted leg in that frame (54 degrees at a
villager's knee, #1787; 34 to 51 at the warrior's in his lunges, charges and spin; 41 to 64 at a hero's as he sat,
till #1688 eased the sits alone). The share was right all along, and no measure of the feet saw it: each foot was
where the pose or the solver had it. With the two blended honestly the solver's own steps showed through a leg that
was a third its own, 56 degrees at a thigh in a frame, which is why the feet take no step while a leg is handed over
([`docs/agents/legs.md`](../../../docs/agents/legs.md)).

The script's solver is chosen as the hero is built, so `--tune legsRust.on=0` is set before the first move's set-up
(`setTunes`): set with it, the first move of a run was still the engine's. It never reaches the village's folk, built as
the page boots: to read them on the script's solver, turn its default in `rustLegs.ts` off and boot.

A hero is let sit (`player.sits`) for the seats at a board: a set-up holds him off every seat, and one asked up then is
put standing in a frame, which read as 70 degrees at both knees.
