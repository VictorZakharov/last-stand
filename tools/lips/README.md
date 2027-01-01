# Lips

Finds when each sound of the villagers' recordings is said, so their mouths move to what they say: shut on an "m", open
on an "ah", pushed out on an "oo". It listens to each recording with its words before it and writes a track a
recording, which the game plays (`src/audio/<who>/lips.json`, some 11 KB zipped for all of them).

Needs Node and ffmpeg on the path. Nothing is downloaded and nothing leaves this PC: the voices are learnt from their
own recordings each time, in some 30 s.

```bash
npm run lips -- make                                 # every track made anew, its times checked, then written
npm run lips -- picture hollis/quest,bertram/ale1    # what it heard: the sounds over the recording's pitches, the mouth under
npm run lips:test                                    # the tracks are of today's recordings and scripts (in the PR checks)
npm run talk -- --say hollis/quest                   # the line said to the camera, his voice in the film (tools/talk)
```

## A new recording

1. Put the [Opus WebM and MP3 fallback](../../src/audio/AGENTS.md) beside the others of its voice with the
   same filename stem. Put the words in the voice's script (`src/audio/<who>/AGENTS.md`).
2. Name its take in the voice's `poses.ts`: how far his brows go on the words he leans on.
3. `npm run lips -- make`. A word it doesn't know is named: add it to `words.txt`, by its sounds.
4. Look at it with `npm run talk -- --say <who>/<line>`.

`npm run lips:test` fails while a recording or its words have changed since its track was made.
