# The Warrior's skills beside his strikes

Power Strike, the knockdown and the reworked skills, and where to tune each. The strikes themselves: `warrior-strikes.md`.

## What he does

- **Power Strike has no key of its own** (from the owner: "keep power strike as a skill, but remove its key binding... it still
  needs to show cooldown", "you still need power strike skill on the bar somewhere, for it to trigger"). It's `charged: 'cleave'`
  (`SkillDef.charged`): on the bar, a strike held `BRACE.peak` becomes it, whichever way it goes. Off the bar, short of Energy or
  recharging, a hold gives the strong strike.
- **Each way does its own thing** (`combat/powerStrike.ts`): from above it breaks the ground (`breakGround`), across it cuts all in
  its path (`cutOnTheWay`: the foe the cut starts at was passed before the blade bit, and stood there untouched), a thrust runs
  on through the line (`runThrough`), an upswing throws small foes up (`throwUp`).
- **Small foes go down and get up** (`Enemy.fell`, `models/fallPose.ts`): Power Strike's, and those thrown through the air. The fall
  is written twice, as a pose script for the engine's crowd and as a hand-written pose, and `npm run foes -- husk --act fell`
  says where the two part.
- **No two foes fall alike** (`sprawlOf` in `fallPose.ts`, by the foe's id, so every game of a party sees the same): all square to
  the blow, three went down as one. A thrown one is laid out by the top of its flight (`FLAT_BY`, `enemy.ts`): its fall spread over
  the whole of it, it sat in the air. Each is thrown out to the side it stood on (`throwOf`), and a thrust shoves its line to either
  side by turns (`VEERS`), or they land in a heap.
- **The ground is seen to break a moment after the blow bites** (`POWER.quake.after`): at once, it was cracked while the maul's head
  was still at a foe's face.
- **Held through Bull Rush**, the strike waits for the end of the charge (`RUSH_LEAD`) and lands off a planted front foot
  (`chargeLegs`, `STOP_FRONT`, `STOP_BACK` in `models/warrior.ts`). `lab rush --scenarios casts` reads his strides and how far
  apart his feet are as it lands. His strides there are never eased (`legEase`): so fast that each read as a jump, a thigh was held
  back 0.6 rad and the foot was 33 cm off. Two guesses at his height came before reading each frame's thigh said so.
- **Twin Fangs and Steel Tempest** mark and wound through `combat/bladeMark.ts`. Steel Tempest strikes each foe as the edge comes by
  it (`strikePassed`), half a turn apart, for the damage a second it always dealt.

## Tuning it

Every number below is a `tunable`, tried with no edit and no reload:

- **In play**, on a preview or a dev build: F8, Fine tune. Sliders for each group; what's moved survives a reload, and Copy
  changes puts `name.field=value;...` on the clipboard. Its list is `GROUPS` in `src/dev/tune.ts`: a line a slider.
- **In the pose studio**, in seconds: `npm run pose -- tools/pose/motions/spin-shield.json --tries "spin.sits=0.1|0.2|0.3"`, or
  `--set "spin.sits=0.3;spin.dips=0.1"`. One number of a keyed move is its row and column: `fangs.body.3.turn=-20`.
- **In the lab**: `--tune` with the same words, on any command.

Then write the numbers chosen into the code:

| Name | What | Where |
| --- | --- | --- |
| `brace` | how long a hold takes to gather | `BRACE`, `combat/heldStrikes.ts` |
| `powerStrike`, `powerEach`, `powerQuake`, `powerLane` | what each way hits, how hard and how far | `POWER`, `data/powerStrike.ts` |
| `twinFangs` | when its two cuts land | `FANGS`, `data/balance.ts` |
| `fangs` | his body and his blades through it: `cut`, `body` keyed | `models/fangsPose.ts` |
| `spin` | how he throws himself round | `models/spinPose.ts` |

Its cost, recharge and damage are the skill's own (`data/classes/warrior.ts`). How long a foe lies is `FALL`
(`models/fallPose.ts`), compiled into the engine's script, so it's changed in the code.

## Not judged by the owner yet

Twin Fangs' and Steel Tempest's motions are first takes seen from outside, made to be tuned. Through his eyes both are as
they were, and a two-hander's Steel Tempest too.
