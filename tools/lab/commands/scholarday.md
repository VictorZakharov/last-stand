# `scholarday`

One command of the lab in full, beside [`COMMANDS.md`](../COMMANDS.md), which lists every command.

`scholarday`: Brother Hollis's rounds in Node, with no browser (`headless/scholarDay.mjs`, `legTrail.mjs`
and `handRests.mjs` there; `src/world/scholarRounds.ts`, `src/entities/models/scholar.ts`), in the body and clothes the
player sees, grown in Node as his library opens (`seatFolk` in `headless/stage.mjs`).
His library is staged as `keeperday`'s tavern is (`headless/stage.mjs`), and each round is followed frame by frame by
`lab scholar`'s own measure (`page/scholarRounds.ts`), so what fails here fails there. All seven take some two
minutes with `--jobs 4` on the owner's PC; `lab scholar` takes 290 s, and reads his looks, his talk and a hero in his
way as well, so end with it.

It judges four things `lab scholar` doesn't: a shoe at most 1 cm in the floor, a foot dragged at most 8 cm along it
in one go while its shoe is on it, a foot at most 2.6 m/s as he sits down or gets up, and a palm on his thigh or his
seat all the while he's low (neither for at most 0.1 s), no more than 1.5 cm into what it lies on. How his coat hangs
and swings is his grown body's, held where it's made (Bulwark's `lab people --taped`), never here.

Last, it reads what one who comes into the library late is told of it (`headless/lateComer.mjs`): put back to how his
books were before the rounds and then to how they are after them, each must stand or lie where he left it.

- `--rounds browse,keep,restock,tidy,globe,uneven,loop`: these alone. `loop` is his reading at his table, its 64
  seconds read by `lab scholar`'s own measure in 20: his joints, the page he turns, his fingers, his sleeves.
  `uneven` is a browse on frames of 8, 33, 16 and 50 ms, judged by how fast his joints and his hips change their
  speed (a joint's turn a frame is judged on the game's frames alone). Judge on all of them in this order: his footfalls follow from the rounds before, and two
  rounds run alone hid a knee's jump. `grips`, asked for by name, takes a book at every spot of the cases: minutes, shared out
  among `--jobs n` processes (`--share k/n` one share alone, of the takes, the books opened and the rows squared: 60 takes one after another passed 15 minutes on a lent laptop).
  `spots` (80 s) browses from every spot he can walk to, his hands and the open book against the room's furniture and
  its ladder: which one a day's round takes is chance, and `lab scholar` failed on a laptop with what it had passed
  here (the ladder, read as one wide circle: it's read by its rails and rungs alone now). With `--canary`, a stand is
  put where he reads.
- `--legs`: the worst of each beat in a few seconds: his joints' turning, his hips, his feet's sliding, how deep they
  stand in the floor, how far apart they are and how far off his sat pose, and what a frame of his takes. It judges nothing.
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
  foot dragged, a foot flung, a sole in the floor and his hands hung in the air must each be found, or it fails. The
  hands are planted in a run of their own. A leg's joints are read apart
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

**His feet.** With the snaps gone, reviewers saw what they had hidden: his soles 2.8 cm in the floor sat
and 8 cm in it on the way down, and his feet dragged 90 to 270 cm along it with his chair. His feet now stand where
they come down and go on by small steps (`calmSteps`), to where they stand sat before he's down (`scholarFeet`).
A step took 0.2 s however far it went. On uneven frames a foot now and then waited for the other while its place went
on, had 42 cm and more to go where a step has 25 to 30, and was flung there at 3 m/s:
once in some 15 rounds, and only the six run in order showed it. A step takes longer the farther it goes and the
farther it turns the foot (`calmSteps.away`, 0.75 s a metre, and `turns`, 0.25 s a radian): his feet go at 2.4 m/s at
most over the six rounds and over eight of his days. (#1810's own rule, the time of a step past 34 cm
drawn out by its length alone, was taken in by it as #1821 merged. That slows every step past 27 cm.)
The canary flings a foot by that fault itself, left to wait till its place is 30 cm off and then sent there in 0.1 s:
planted as a step of no time at all, it was found only by the snaps of the solver's old blend, and went unseen once
#1821 had taken those out.

**The coat this was first made for is gone.** The game built him a coat of simulated cloth, and half of this command
judged it: his boots under it, its hem, its cord, its bulge at his hips. Since #1724 he's seen in his grown body's
clothes, so all of it read cloth nobody saw, and it went with that coat. A measure of his clothes reads the points his
body wears (`page/drawnClothes.ts`).

**His hands.** They pointed at the floor as he pushed up and went in through his coat, so they were held 30 cm over his
knees, and there they hung in the air, his weight carried by nothing. Each palm lies on its thigh now
(`scholarOnThighs`), just above the knee while he's low and sliding up as he straightens, till he's nearly up. Between
thigh and seat they go one at a time (`scholarSeatHands`; `HandAim.lap`: how far an aim at the seat has gone to his
thigh), so one always bears him: together, both were off everything while he was lowest. Three things kept a palm on
its thigh, each of which left it 2 to 6 cm in the air or 3 cm in his leg until it was read here a frame at a time:

- It's put there last (`plantHands`), after his pose is eased toward where it's wanted: his arms are a moment behind his
  body, and a blend of two arms that both reach a place doesn't reach it.
- It lies on his coat as that was last drawn, sloped as the cloth is there (`feelCoat`), not a set way off the bone. How
  much of a hand it lies over is read by `page/scholarPalms.ts`.
- Its share of the hold turns its joints, never moves its goal: moved, his elbow jumped 11 degrees in a frame.

**His arms at a book** (`page/scholarArms.ts`). Each beat at a book reads how deep his left hand is in it (6 mm at
most, by the book's boards, spine and pages apart) and how fast each hand and elbow goes about him, over a tenth of a
second (1.5 and 1.1 m/s at most). A failure says when in the beat, for how long and where on the book, so `npm run
pose -- --scholar <round> --from "<beat>" --at <those seconds>` pictures it. Before, his left hand was 28 mm in a book
he put back and his left arm fell to his side at 2.3 m/s, and every round passed. The first fault it found by itself was
his hand let go of his chair's rail, at 2.1 m/s.

**What bears a book** (`page/scholarBorne.ts`). On its way between a shelf and his chest a book rests on his left hand:
within 3 cm of it all the while. And as he lays a book on his stack or takes one up, no finger is more than 6 mm in
another book of it. Each failure names the finger, the beat and the time. Nor does a book go on nothing: over his
stack one no hand bears is at most 1 cm off what lies under it (`readLoose`), and at a shelf one less than 55% on its
board is let go of for at most 0.05 s (`readTeeters`). A thumb bears a board only where its end is under it
(`thumbOnBoard`, `page/bookHold.ts`): beside the spine it read as a hold until that was asked. The planted faults, a
book moved off his left hand, one borne by nothing and a hand put down into the stack, are part of `--canary`. Before, he carried a shelf's book out on his right hand
alone, and his left hand went 35 mm through the top of the stack: a reviewer of the clips saw both.

Bertram and Odo walk on the same `FolkGait` without any of this, and move as they did.
