# The talk's stage

A talk with one of the village's folk, on a page with the engine, his room with him in it, and the talk's screen over it.
No game is booted, so a talk is pictured in some 20 s a room at every screen the UI is held to.

```bash
npm run talk                                            # every talk at every screen
npm run talk -- hunt odo --screens desktop,phone        # these talks, at these screens
npm run talk -- bertram shift --film --screens desktop  # an mp4: flown to him, the wheel in and out, the choice moved, the second talk, back
npm run talk -- --faces                                # each man's face in every mood, a sheet a man (hollis --faces wry,glad: these)
npm run talk -- bertram --faces --sound aa              # the same, his mouth held on a sound (aa, uw, m): do his teeth look like teeth?
npm run talk -- --say hollis/quest,bertram/self3       # a recording said to the camera: an mp4 with his voice, a sheet of his mouth sound by sound
npm run talk -- hollis --screens upright --level verylow # as a phone at Very low has it (--share 0: at the level's own pixels)
npm run talk -- stablehand smith --rounds               # Highwarden's, met all along their rounds and from every side: does anything cross the face?
npm run talk -- --canary                                # its checks, checked (some 20 s; --rounds --canary: the rounds')
```

The talks (`scenes.ts`): `bertram`, `shift`, `hollis`, `hunt`, `medallion`, `odo`, and
Highwarden's by their ids (`castellan`, `smith`, `gardener`...), and
each of the three met off at his work, `bertram-away`, `hollis-away`, `odo-away`. The screens: `desktop`, `small`,
`phone`, `upright`, `tablet`, `tablet-upright`. The pictures go to `out/` (`<talk>-<screen>.png`, `<talk>-<screen>-near.png` with the wheel turned all the way in,
`<talk>-<screen>.mp4`).

Each picture is checked: every part inside the window and none over another, words no wider than their button, and on
touch each button a finger's height; what he offers is shown, the hero isn't in the picture, and one met off at his
work stays there, turned to the camera. His whole head, the one grown for him, is in from the screen's edges with no
words over it, at rest and with the wheel in, which brings him nearer. A picture is taken, and each of a film's, once
nothing of it is missing: one still short of something after a minute is a fault that names it. Nothing of the room may stand between the camera and his face. `--rounds` watches
that for 3 s of each talk, nothing pictured, and says how long the longest took to begin. A page that comes no further says
what it was still at. A fault is said as
`FAILED` and the command exits 1.

A mood is what a line of his is marked with (`{worried}The wind tore…`, `src/data/moods.ts`). A new one is an entry of
`MOODS`: look at it with `--faces` on all three before a line is given it. `npm run talk:test` fails on a mark that names
none.

`--say` names a recording by its voice and its line (`src/audio/<voice>/AGENTS.md` lists them), said in the mood its
talk gives it, or its take's own. It takes about a minute a line. Its sheet has his face in the middle of each sound,
the sound, its word and its time over it, the ones he leans on in gold: look there for lips shut on an "m", a "b" and
a "p", an open mouth on an "ah", round lips on an "oo".

The hero isn't here (a stand-in nothing draws) and the light is the staged rig's, fuller than the game's. The talk as
it's played is the lab's (`npm run lab -- folktalk`, `npm run lab -- ui --states talk,talkTouch`).
