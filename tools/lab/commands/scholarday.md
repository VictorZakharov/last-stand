# `scholarday`

One command of the lab in full, beside [`COMMANDS.md`](../COMMANDS.md), which lists every command.

`scholarday`: Brother Hollis's rounds in Node, with no browser (`headless/scholarDay.mjs`, `legTrail.mjs`,
`coatHang.mjs` and `handRests.mjs` there, `page/coatCover.ts`; `src/world/scholarRounds.ts`,
`src/entities/models/scholar.ts`).
His library is staged as `keeperday`'s tavern is (`headless/stage.mjs`), and each round is followed frame by frame by
`lab scholar`'s own measure (`page/scholarRounds.ts`), so what fails here fails there. All six rounds take under two
minutes with `--jobs 4` on the owner's PC; `lab scholar` takes 290 s, and reads his looks, his talk and a hero in his
way as well, so end with it.

It judges nine things `lab scholar` doesn't: a shoe at most 1 cm in the floor, a foot dragged at most 8 cm along it
in one go while its shoe is on it, a foot at most 2.6 m/s as he sits down or gets up, a boot or a shoe at most 0.4 cm
out through his coat as drawn, his coat's hem at most 3 m/s past him, the cord along it at most 1.2 cm off the cloth,
the coat on his feet at most 4 cm wider to a side at his hips than at his waist, a palm on his thigh or his seat all
the while he's low (neither for at most 0.1 s), and no palm more than 1.5 cm into what it lies on.

- `--rounds browse,keep,restock,tidy,globe,uneven`: these alone. `uneven` is a browse on frames of 8, 33, 16 and
  50 ms, judged by how fast his joints and his hips change their speed (a joint's turn a frame is judged on the
  game's frames alone). Judge on all of them in this order: his footfalls follow from the rounds before, and two
  rounds run alone hid a knee's jump. `grips`, asked for by name, takes a book at every spot of the cases: minutes.
  `spots` (80 s) browses from every spot he can walk to, his hands and the open book against the room's furniture and
  its ladder: which one a day's round takes is chance, and `lab scholar` failed on a laptop with what it had passed
  here (the ladder, read as one wide circle: it's read by its rails and rungs alone now). With `--canary`, a stand is
  put where he reads.
- `--legs`: the worst of each beat in a few seconds: his joints' turning, his hips, his feet's sliding, how deep they
  stand in the floor, how far apart they are and how far off his sat pose, his boots out of his coat and where, how fast
  its hem goes and on which side of him, and what a frame of his takes. It judges nothing.
- `--trail`: his legs frame by frame round each jump and each long slide: his knees, his hips' height, where he is and
  what each foot's step is doing.
- `--day 3`, `--days 8 --jobs 4`: another of his days, or his first eight, each in a process of its own. Which books
  he takes and which way he turns with one follow from the page's random numbers, so a change elsewhere in the game can
  move the day this plays: before a new line is blamed on a change, play the same days on both sides. (The blend's PR
  read a book 2.6 cm into a stool and a shoe dragged 8.9 cm, both new. Over eight days the shoe was the PR's own, 6 to 9
  cm dragged against `main`'s 4 to 6; the book was `main`'s too, on the day it's opened at that spot.)
- `--tries "scholarCalm.feet=18 | scholarCalm.feet=26"`: the rounds once for each set of values, in the one room, or
  with `--jobs` in rooms of their own.
- `--canary`: what holds each of these taken away, over a browse alone unless `--rounds` says more. A leg snapping, a
  foot dragged, a foot flung, a sole in the floor, a boot out of his coat, a hem kicked out, a coat bulging at his
  hips, a cord off the cloth and his hands hung in the air must each be found, or it fails. The hem and the hands are
  planted in a run of their own: with his legs snapping too, the hem wasn't told apart. A leg's joints are read apart
  from the rest: his hands lie on his thighs, so a leg's snap throws his hand farther, and only the hand was named.

**What it was made for.** `lab scholar` read his knees turning 30 to 54 degrees in a frame as he sat down and got up,
and his hips' speed changing 36 to 61 m/s in a second as he moved his chair and walked. Each cause has its part in
`src/entities/models/calmLegs.ts`:

- The leg IK's blend with the sat pose never mixed the two: a leg was the pose's until the gait's share was whole, then
  the gait's at once (`solveLeg` in `ik.ts`, and the engine's `solve.rs` the same). His feet and knees were eased over
  it. The blend itself is mended since, for him and for the heroes' sits and lunges (`lab legturns`,
  `docs/agents/legs.md`); the easing stays, for the gait's own steps below.
- The gait is a fighter's: a foot steps round in 0.12 s, and the hips drop at once for a foot out of reach. Both are
  followed as a weight on a damped spring goes (`scholarCalm`: feet 26 a second, body 12).
- A straight leg's knee broke 13 degrees in the frame it left full reach: its last 3% is straightened over softly.
- The walk's rise and sway read his feet a frame late, so a short frame after a long one moved his hips by the long
  one's share. Eased on the frame's own time, his hips' worst went from 32 to 15.5 m/s in a second (20 allowed).

Easing the feet alone left the knees jumping: the way each knee points comes from the IK too, and is eased with them.

**His feet and his coat.** With the snaps gone, reviewers saw what they had hidden: his soles 2.8 cm in the floor sat
and 8 cm in it on the way down, and his feet dragged 90 to 270 cm along it with his chair. His feet now stand where
they come down and go on by small steps (`calmSteps`), to where they stand sat before he's down (`scholarFeet`).
A step took 0.2 s however far it went. On uneven frames a foot now and then waited for the other while its place went
on, had 42 cm and more to go where a step has 25 to 30, and was flung there at 3 m/s with his coat's hem on it at 3.4:
once in some 15 rounds, and only the six run in order showed it. A step takes longer the farther it goes and the
farther it turns the foot (`calmSteps.away`, 0.75 s a metre, and `turns`, 0.25 s a radian): his feet go at 2.4 m/s at
most over the six rounds and over eight of his days, his hem at 2.7. (#1810's own rule, the time of a step past 34 cm
drawn out by its length alone, was taken in by it as #1821 merged. That slows every step past 27 cm.)
The canary flings a foot by that fault itself, left to wait till its place is 30 cm off and then sent there in 0.1 s:
planted as a step of no time at all, it was found only by the snaps of the solver's old blend, and went unseen once
#1821 had taken those out.
Then his boots came out through his coat, 16.6 cm as he rose: his coat was one of two shapes blended by how far down he
is. Rules that pushed that shape off his legs (six rounds of them) held his boots in, and it still moved as a board:
reviewers saw its hem's corner stand out as he rose, a ball round his knee, a tuck at the hem and a broken cord.

**It's cloth now** (`src/entities/models/coatCloth.ts`, drawn by `coatDrawn.ts`): a grid of 16 rows of 20 points with
weight, held at his waist, kept to its cut's lengths and outside his legs and his chair's seat, a step or two a frame.
The folds and the hem's cut are laid back over it as it's drawn. The rules took 1.62 ms a frame of his update on the
lent 3060's laptop; the cloth takes 0.74, and 0.18 while he sits reading, when it sleeps. What went wrong on the way:

- Sat, it was put to its cut whole each frame, after it was kept off his legs, and his boots came out 4 cm as he drew
  his chair in. It's drawn into the cut from where it lies, and kept off him last.
- His chair's seat, solid to the floor and gone over at every turn of a step, put the hem he had walked into it out at
  7 m/s, and held the coat ahead of his calves as they went in under it. It's the seat and its apron alone, and pushes
  once a step, at 1.5 m/s at the most.
- It goes past him at 2.4 m/s at the most (`CLOTH.fastest`): on uneven frames, all a long one left to put right went in
  the short one after it, and his hem flicked out at 3.4.
- The clearance of the cloth as drawn was thinner than his boot's turned top (8 cm round the bone), which showed
  through as small brown patches: numbers taken by thickness must be the boot's own.
- A boot stood through his coat's front for a quarter of a second and read 0.1 cm: each of its points was judged by the
  ring of the coat nearest it, and that ring lay at a slant. It's judged now by the coat's own triangles, whether one
  lies between the leg's bone and the boot's surface. Look from his left and his front both: each hides what the other
  shows.

**Sewn to his jacket.** His sat coat was a tube laid along his thighs, open behind him: a pouch stood over his seat and
a ledge ran round his hips. It's cut bent over his lap and round his seat (`COAT_HINGE` in `scholar.ts`), only its top
row is held, at the jacket's foot, and its first rows follow his spine as it bends (`BENDS`). His pocket's welts and his
watch's chain are laid on the jacket (`onCoat`): one welt stood 5 cm off his side as a stick.

**Its body fits its cut.** Under a coat cut from his own measurements (#1724), narrower than the one the cloth was made
for, the seat it's kept off stood 8 cm out past the cloth on each side: his skirt went round his hips as a balloon under
a narrow jacket, dented where an arm hung, and every reading here passed. `coatClothBody`'s `seat` and `thighUp` lie
inside the coat as he stands, and `COAT_WAIST` (`scholar.ts`) is the jacket's own waist: a coat cut anew wants both read
again. His palms lie on this cloth as he pushes up, so his thighs stay `full` till they've let go (`act.sit` 0.3): thinned
all the way up, the cloth sank from under his right hand and it jerked, which `uneven` alone found.

**His hands.** They pointed at the floor as he pushed up and went in through his coat, so they were held 30 cm over his
knees, and there they hung in the air, his weight carried by nothing. Each palm lies on its thigh now
(`scholarOnThighs`), just above the knee while he's low and sliding up as he straightens, till he's nearly up. Between
thigh and seat they go one at a time (`scholarSeatHands`; `HandAim.lap`: how far an aim at the seat has gone to his
thigh), so one always bears him: together, both were off everything while he was lowest. Three things kept a palm on
its thigh, each of which left it 2 to 6 cm in the air or 3 cm in his leg until it was read here a frame at a time:

- It's put there last (`plantHands`), after his pose is eased toward where it's wanted: his arms are a moment behind his
  body, and a blend of two arms that both reach a place doesn't reach it.
- It lies on his coat as that was last drawn, sloped as the cloth is there (`feelCoat`), not a set way off the bone. In
  the game that's the coat of his own body, which only `lab scholar` can show: how much of a hand it lies over is read
  there (`page/scholarPalms.ts`), here he's in the clothes he was built with.
- Its share of the hold turns its joints, never moves its goal: moved, his elbow jumped 11 degrees in a frame.

Bertram and Odo walk on the same `FolkGait` without any of this, and move as they did.
