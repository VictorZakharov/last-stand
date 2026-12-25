# `scholarday`

One command of the lab in full, beside [`COMMANDS.md`](../COMMANDS.md), which lists every command.

`scholarday`: Brother Hollis's rounds in Node, with no browser (`headless/scholarDay.mjs`, `legTrail.mjs`,
`coatCover.mjs` and `coatHang.mjs` there; `src/world/scholarRounds.ts`, `src/entities/models/scholar.ts`).
His library is staged as `keeperday`'s tavern is (`headless/stage.mjs`), and each round is followed frame by frame by
`lab scholar`'s own measure (`page/scholarRounds.ts`), so what fails here fails there. All six rounds take under two
minutes with `--jobs 4` on the owner's PC; `lab scholar` takes 290 s, and reads his looks, his talk and a hero in his
way as well, so end with it.

It judges five things `lab scholar` doesn't: a shoe at most 1 cm in the floor, a foot dragged at most 8 cm along it
in one go while its shoe is on it, a boot at most 0.4 cm out through his coat as drawn, and, as he sits and rises, his
coat's hem at most 3 m/s past him and the cord along it at most 1.2 cm off the cloth.

- `--rounds browse,keep,restock,tidy,globe,uneven`: these alone. `uneven` is a browse on frames of 8, 33, 16 and
  50 ms, judged by how fast his joints and his hips change their speed (a joint's turn a frame is judged on the
  game's frames alone). Judge on all of them in this order: his footfalls follow from the rounds before, and two
  rounds run alone hid a knee's jump. `grips`, asked for by name, takes a book at every spot of the cases: minutes.
- `--legs`: the worst of each beat in a few seconds: his joints' turning, his hips, his feet's sliding, how deep they
  stand in the floor, how far apart they are and how far off his sat pose, and his boots out of his coat. It judges
  nothing.
- `--trail`: his legs frame by frame round each jump and each long slide: his knees, his hips' height, where he is and
  what each foot's step is doing.
- `--tries "scholarCalm.feet=18 | scholarCalm.feet=26"`: the rounds once for each set of values, in the one room, or
  with `--jobs` in rooms of their own.
- `--canary`: what holds each of these taken away, over a browse alone unless `--rounds` says more. A leg snapping, a
  foot dragged, a sole in the floor, a boot out of his coat, a hem kicked out and a cord off the cloth must each be
  found, or it fails. The hem is planted in a run of its own: with his legs snapping too, it wasn't told apart.

**What it was made for.** `lab scholar` read his knees turning 30 to 54 degrees in a frame as he sat down and got up,
and his hips' speed changing 36 to 61 m/s in a second as he moved his chair and walked. Each cause has its part in
`src/entities/models/calmLegs.ts`:

- The leg IK's blend with the sat pose never mixed the two: a leg is the pose's until the gait's share is whole, then
  the gait's at once (`solveLeg` in `ik.ts`, and the engine's `solve.rs` the same). His feet and knees are eased over
  it. The fault itself is in the heroes' sits and lunges too and stands as it was: mending it changes how they move.
- The gait is a fighter's: a foot steps round in 0.12 s, and the hips drop at once for a foot out of reach. Both are
  followed as a weight on a damped spring goes (`scholarCalm`: feet 26 a second, body 12).
- A straight leg's knee broke 13 degrees in the frame it left full reach: its last 3% is straightened over softly.
- The walk's rise and sway read his feet a frame late, so a short frame after a long one moved his hips by the long
  one's share. Eased on the frame's own time, his hips' worst went from 32 to 15.5 m/s in a second (20 allowed).

Easing the feet alone left the knees jumping: the way each knee points comes from the IK too, and is eased with them.

**His feet and his coat.** With the snaps gone, reviewers saw what they had hidden: his soles 2.8 cm in the floor sat
and 8 cm in it on the way down, and his feet dragged 90 to 270 cm along it with his chair. His feet now stand where
they come down and go on by small steps (`calmSteps`), to where they stand sat before he's down (`scholarFeet`).
Then his boots came out through his coat, 16.6 cm as he rose: his coat is one of two shapes blended by how far down he
is, and only the hanging one made room for his legs. `src/entities/models/coatOverLegs.ts` pushes the coat out past
his boots as it's drawn, whatever its shape. Hiding his boots' tops meanwhile looked right from his left and wrong
from his front: look from both.

What passed the check still looked wrong, and each was found in pictures alone:

- Cloth drawn in again under his knee stood round it as a ball. It hangs plumb now from what holds it out, comes down
  no faster than `coatOverLegs.falls`, and how far each ring stands out is evened round it, or his front creased.
- One point of the cloth pushed out at his knee as he neared his feet was a spike. What pushes it is spread to the
  points round it (`coatOverLegsRounded`), but never in the crook of his knee sat, where that put his boot 3.4 cm out.
- The cords down his front and along his hem were tied to the nearest corners of the cloth and broke into pieces, up to
  6 cm off it. Each lies on the cloth's own lines now.
- The hanging shape makes room for a stride, and as he rose still bowed that room kicked a corner of his hem 13 cm out
  in two frames. It fades out as he sits (`scholarStridesCoat`).
- Room for his boots all round made his sat coat a barrel, and room in the crook of his knee alone a notch there. His
  boot is a tube 8 cm round its bone: each point of the coat goes out to where its way leaves that tube, and the cloth
  under his thigh goes back, square to his shin, not down along it.
- A boot stood through his coat's front for a quarter of a second and read 0.1 cm: each of its points was judged by the
  ring of the coat nearest it, and that ring lay at a slant. It's judged now by the coat's own triangles, whether one
  lies between the leg's bone and the boot's surface.
- His hands went through his coat: they pointed at the floor as he pushed up, and went to the seat while he was still
  bent over his knees, his forearms through his lap. They lie palm down on his knees (`scholarOnKnees`) and go to the
  seat only once he's nearly down (`scholarSeatHands`). No value of where the hand goes round his lap helped: it was
  when it went.

Bertram and Odo walk on the same `FolkGait` without any of this, and move as they did.
