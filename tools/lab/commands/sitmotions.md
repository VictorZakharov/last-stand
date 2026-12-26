# `lab sitmotions`

Every hero with everything he can hold, sat on each kind of seat by the game's own code and up again, in Node: no
browser, some three minutes for all 338 sits (a class alone: `--class`).

```bash
npm run lab -- sitmotions
npm run lab -- sitmotions --class warrior --only maul,shield --seats bench,bed
npm run lab -- sitmotions --canary --class mage --seats bench    # a staff moved off as he gets up: it must be found
```

A line a sit: the motion he went by and how long down and up took. Under it, what's wrong and when:

- how deep what he carries goes into him, the seat or the floor;
- what goes or turns too far in a frame, his hands and each piece;
- a piece not drawn, or not back in his fist as he carries it once he's up;
- an arm held straight out to what it keeps, sat (over 99% of its length: the greatsword at the campfire's log, from
  pictures of the game).

On the `chesschair` (a chessboard's, its back 1.14 m high) what he carries isn't drawn, so the reading is the other way
round: a piece drawn while he goes down, sits or gets up is wrong, and so is one not drawn on his feet. His arms are read
from the frame it goes. Up again, each piece must be drawn within half a second, his arms gone back first, and turn no
more than 20 degrees into place once it is (drawn at once, a sword turned 93). Its canary draws a piece half a second
into his getting up, and reads each one back half a radian off.

On the `tavern` stool and the `barstool` (0.66 m, the bar's) short weapons hang on his belt: each must go there by a
`belt-` motion and lie within 1.5 cm of its hook's middle as he sits, the hook drawn. Its canary moves one out of it.
On its way there and back it may go 2 cm into his belt as it's drawn (`beltShape`, `tools/pose/touch.ts`), 3 to 5 cm
outside the body's own shape: his idle turns a wand a few degrees in his fist, so one that just cleared him in the
studio went 6 cm into his coat in the game, half a metre from his hand, and every reading passed it. Its canary puts what he
holds through the middle of his belt for a frame; missed, either canary throws.

The floor is level and at 0 (`stageSeat` throws if it isn't). It was the arena's own at first, whose dais stands 35 cm
high in its middle, right where the seats were: he sat 35 cm over every seat and nothing ever met one, or the floor.
Asked for a holding none has (`--only "Axe and shield"`; it's `Axe+shield`), it throws: it read no sit and passed. The
armchair has its arms. A piece is judged against how deep it stands in the seat as he stands before it once he's up: a
longbow is carried 9 cm into a tall column by anyone near one, which no sit can help.

The seats are `headless/seatStage.mjs`'s own shapes, kept to the game's sizes: a bed's rail is open under 22 cm, as
Odo's are, and `lowbench` is the campfire's log (0.49 m). With every seat at the studio's height it passed a maul whose
forearm went 8 cm into his chest at that log: a check stands on the game's sizes, and reads his arms against his trunk. It reads no cloth and no picture: look at the game too, with `lab sit --poses`.

He gets up hurried, as a key or a foe gets him up: what's flung then is flung only then. His ankles and each piece's far end are read too (`ankleGoes`, `endGoes`): grips alone, at his own pace, passed a hand going over his shoulder 18 cm a frame, which `lab sit --holdings all` found in 10 minutes and this finds in one.
