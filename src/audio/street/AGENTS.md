# Street dialogue

Each performed line uses Opus in WebM and an MP3 fallback from the same master.
Export both with `tools/lips/street.mjs`. The filename is the role and the hash of the exact
displayed text, computed by `../castle/line.ts`. Preserve punctuation. The village
neighbours and supply drivers can have individual readings. Shared lines are keyed
separately. Recheck every alias with the dialogue inventory after a script change.
Keep masters and generator state outside the game. The effects bus handles volume
and recording. A cancelled load must never play over the next speaker.

The watch uses complete guard takes and short edits of those recordings, cut in pauses.
The 15 watch edits and two shortened Odo delivery lines used the edited MP3s for
the Opus migration. Keep both encodings in sync when a recording changes.
`postAnswers` selects by duty for both the game and the recording list. Verify
each of the 28 guards in `npm run lips:test`. A shared voice can resolve the URL
while changing the speaker in the middle of a reply.
