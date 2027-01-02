# Lips

Finds when each sound of the villagers' recordings is said, so their mouths move to what they say: shut on an "m", open
on an "ah", pushed out on an "oo". It listens to each recording with its words before it and writes a track a
recording, which the game plays (`src/audio/<who>/lips.json`, some 11 KB zipped for all of them).

Needs Node and ffmpeg on the path. Nothing is downloaded and nothing leaves this PC: the voices are learnt from their
own recordings each time, in some 30 s.

```bash
npm run lips -- make                                 # every track made anew, its times checked, then written
npm run lips -- script                               # export dialogue and speaker identities into tools/lips/out/
npm run lips -- picture hollis/quest,bertram/ale1    # what it heard: the sounds over the recording's pitches, the mouth under
npm run lips:test                                    # the tracks are of today's recordings and scripts (in the PR checks)
npm run talk -- --say hollis/quest                   # the line said to the camera, his voice in the film (tools/talk)
```

## Recording script

`npm run lips -- script [folder]` writes `lines.json` and `speakers.json`. Each line lists the runtime actor ID, role,
female flag, exact caption and dialogue kind. Each speaker has line and word counts plus a name where available.
The same named character can have a talk card and a street identity. Match those by role and name. Keep different
people in the same job separate, including the two villagers and the four carters.

The list covers street dialogue, Odo’s order and wagon lines and missing takes for the nine Castle speakers.
It tests story roles, rooms, time, weather and exclusions. It deliberately includes potential partners in a
room even when their current patrols seldom cross. Existing classic Castle recordings are skipped by caption.
Rebuild after changing a character, an assignment or a line. A player’s prompts and receipt facts stay silent.
The export checks the game’s URL lookup for every request. `missing.json` lists the readings that still need audio.

To package recorded sessions, run `node path/to/tools/lips/street.mjs sessions.json` in the private recording
folder with ffmpeg on PATH. Use an array of sessions, each with a local `wav` filename, `role` and ordered `rows`.
Each row gives the exact `text`, `start` and `end` in seconds and an optional speaker override in `role`.
For a change of register or speed across a session, supply optional `pitch` and `pace` ratios (both default to 1).
The splitter keeps existing MP3s. Set `STREET_OUT` to stage new takes outside the game while reviewing them.

An empty `missing.json` means every caption has a recording. For a role listed there, run
`node tools/lips/record.mjs tools/lips/out ROLE` with its role name to prepare a human recording session.
Open the resulting HTML locally in Chrome or Edge. Record and review one line at a time,
then save the ZIP before closing the page. Extract it in a private folder and run the splitter above on
`sessions.json`. The sheet never sends audio over the network.
Listen at any reported noisy boundary and verify new takes before publishing.

## A new recording

1. Put the [Opus WebM and MP3 fallback](../../src/audio/AGENTS.md) beside the others of its voice with the
   same filename stem. Put the words in the voice's script (`src/audio/<who>/AGENTS.md`).
2. Name its take in the voice's `poses.ts`: how far his brows go on the words he leans on.
3. `npm run lips -- make`. A word it doesn't know is named: add it to `words.txt`, by its sounds.
4. Look at it with `npm run talk -- --say <who>/<line>`.

`npm run lips:test` fails while a recording or its words have changed since its track was made.
