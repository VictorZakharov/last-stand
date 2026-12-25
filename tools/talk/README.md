# The talk's stage

## Local English voice experiment

Run `node tools/talk/voices.mjs --setup` with Node 24, Chrome and ffmpeg installed. It verifies a pinned
[mesm-tts Heart bundle](https://huggingface.co/mesmertech/mesm-tts/tree/40a3b2aa25ac9f1eea64b7ecb1da39891590820e/web/v3)
in the ignored `out/heart/` directory and auditions Odo in the lab browser. The model, pronunciation data and
runtime are [Apache 2.0](https://huggingface.co/mesmertech/mesm-tts/blob/main/web/v3/LICENSES.md).
The browser uses the built-in PLX2 pronunciation path. Keep downloaded files local.

Run `npm run dev` and open [/play?at=voices](http://localhost:5173/play?at=voices).
After hero selection, ask Odo about the village. Visit Hollis and Bertram to compare pacing.
Add `&model=v3` for the larger model. Reload without the query to hear the original performances.
Only conversation replies change. The tavern welcome, chess and ambient lines keep their recordings.
For a repeatable comparison, use Odo's opening with curios in stock. The model speed controls
the reading before playback. Lowering the playback rate deepens the voice and stretches pauses.
The same sample clock drives the jaw. The audition files omit the room's reflections.

Pass text to `node tools/talk/voices.mjs "Gear for gear. What will it be?"` to compare
`out/odo-v4.wav` and `out/odo-v3.wav` without entering the village. Add `--node` for a quick
render without the browser worker or its interruption check.

## Pictures and films

A talk with one of the village's folk, on a page with the engine, his room with him in it, and the talk's screen over it.
No game is booted, so a talk is pictured in some 20 s a room at every screen the UI is held to.

```bash
npm run talk                                            # every talk at every screen
npm run talk -- hunt odo --screens desktop,phone        # these talks, at these screens
npm run talk -- bertram shift --film --screens desktop  # an mp4: flown to him, the choice moved, the second talk, back
npm run talk -- --canary                                # its check that a picture is whole, checked (some 20 s)
```

The talks (`scenes.ts`): `bertram`, `shift`, `hollis`, `hunt`, `medallion`, `odo`, and
each of the three met off at his work, `bertram-away`, `hollis-away`, `odo-away`. The screens: `desktop`, `small`,
`phone`, `upright`, `tablet`, `tablet-upright`. The pictures go to `out/` (`<talk>-<screen>.png`, `<talk>-<screen>.mp4`).

Each picture is checked: every part inside the window and none over another, words no wider than their button, and on
touch each button a finger's height; what he offers is shown, the hero isn't in the picture, and one met off at his
work stays there, turned to the camera. A picture is taken, and each of a film's, once nothing of it is missing: one
still short of something after a minute is a fault that names it. A fault is said as `FAILED` and the command exits 1.

The hero isn't here (a stand-in nothing draws) and the light is the staged rig's, fuller than the game's. The talk as
it's played is the lab's (`npm run lab -- folktalk`, `npm run lab -- ui --states talk,talkTouch`).
