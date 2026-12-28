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

On the `chesschair`, and the `homechair` he comes to from 14 cm further out, how deep he goes into the chair and the table is read too, every frame from the first of his way in to
the last of his way out (`page/inChair.ts`, which `lab sit` runs on the game's own chairs): his arms, his legs and his
trunk by the capsules and ellipsoids round his bones, and what's drawn of him by its points, one frame in three. A
line says the deepest of each in the chair's back, its seat and the table; a limb over 1.5 cm in, or what's drawn of
him over 2 (3 for a hem brushing the table's edge), is wrong. His thighs and what he sits on may press into the cushion
once he's down on it, his back into the chair's, and his hands hold its rail and the seat's edges, but the skin of one no more than 1 cm into a knob on the rail's end (laid on the rail, it stood through his palm by 1.4 to 1.7 cm on 18 frames read). What hangs from his hips is judged
against the seat on his feet alone: as he sits it hangs straight down through any seat, on `main` too. Its canary stands him with his right elbow in the middle of
the back, then his right hand's skin in the middle of each knob.

`--plan` draws each such sit from above and from the side, a picture in `out/sitmotions/` (`headless/chairPlan.mjs`), and
lists every frame he's in the chair, with how high his hips are and how far his knees bend as he walks (a half-squat shows there). `--tries "roundChair.out=0.4 | roundChair.out=0.36;roundChair.stands=0.42"` runs the
same sits once for each set of values in one boot, some 10 seconds a sit.

`--moments n` sits him from n moments of his idle, 0.37 s apart, and `--most "elbow R goes","ankle L goes"` says those
readings at their most in every sit, over their limit or not. What he sits from (his idle, the step he comes to rest
on) moves a reading by half its size: with two swords on the bench his right elbow went 5 to 11 cm in a frame (the
limit is 10), and the whole run, which reads each sit from one moment, failed or passed by what was sat on before it. A
fault a whole run alone shows is looked for so: that seat, two dozen moments, its reading at its most. A fix is judged
by as many: a chess chair's walk ending a little later read 13 cm at most from 7 moments, and 17 from the one in 14
where a foot was hurried down otherwise.
For a jump, the report includes the five frames on either side of the peak. Those readings distinguish a single
snap from the fastest part of a smooth movement.

The floor is level and at 0 (`stageSeat` throws if it isn't). It was the arena's own at first, whose dais stands 35 cm
high in its middle, right where the seats were: he sat 35 cm over every seat and nothing ever met one, or the floor.
Asked for a holding none has (`--only "Axe and shield"`; it's `Axe+shield`), it throws: it read no sit and passed. The
armchair has its arms. A piece is judged against how deep it stands in the seat as he stands before it once he's up: a
longbow is carried 9 cm into a tall column by anyone near one, which no sit can help.

The seats are `headless/seatStage.mjs`'s own shapes, kept to the game's sizes: a bed's rail is open under 22 cm, as
Odo's are, and `lowbench` is the campfire's log (0.49 m). With every seat at the studio's height it passed a maul whose
forearm went 8 cm into his chest at that log: a check stands on the game's sizes, and reads his arms against his trunk. It reads no cloth and no picture: look at the game too, with `lab sit --poses`.

He gets up hurried, as a key or a foe gets him up: what's flung then is flung only then. His ankles and each piece's far end are read too (`ankleGoes`, `endGoes`): grips alone, at his own pace, passed a hand going over his shoulder 18 cm a frame, which `lab sit --holdings all` found in 10 minutes and this finds in one.
