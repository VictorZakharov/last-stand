# The talk's stage

A talk with one of the village's folk, on a page with the engine, his room with him in it, and the talk's screen over it.
No game is booted, so a talk is pictured in some 20 s a room at every screen the UI is held to.

```bash
npm run talk                                            # every talk at every screen
npm run talk -- hunt odo --screens desktop,phone        # these talks, at these screens
npm run talk -- bertram shift --film --screens desktop  # an mp4: flown to him, the choice moved, the second talk, back
npm run talk -- --canary                                # its check that a picture is whole, checked (some 20 s)
```

The talks (`scenes.ts`): `bertram`, `shift`, `hollis`, `hunt`, `medallion`, `odo`, and
Highwarden's by their ids (`castellan`, `smith`, `gardener`...), and
each of the three met off at his work, `bertram-away`, `hollis-away`, `odo-away`. The screens: `desktop`, `small`,
`phone`, `upright`, `tablet`, `tablet-upright`. The pictures go to `out/` (`<talk>-<screen>.png`, `<talk>-<screen>.mp4`).

Each picture is checked: every part inside the window and none over another, words no wider than their button, and on
touch each button a finger's height; what he offers is shown, the hero isn't in the picture, and one met off at his
work stays there, turned to the camera. A picture is taken, and each of a film's, once nothing of it is missing: one
still short of something after a minute is a fault that names it. A fault is said as `FAILED` and the command exits 1.

The hero isn't here (a stand-in nothing draws) and the light is the staged rig's, fuller than the game's. The talk as
it's played is the lab's (`npm run lab -- folktalk`, `npm run lab -- ui --states talk,talkTouch`).
