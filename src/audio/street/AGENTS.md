# Street dialogue

Each performed line uses Opus in WebM and an MP3 fallback from the same master.
Export both with `tools/lips/street.mjs`. The filename is the role and the hash of the exact
displayed text, computed by `../castle/line.ts`. Preserve punctuation. The village
neighbours and supply drivers can have individual readings. Shared lines are keyed
separately. Recheck every alias with the dialogue inventory after a script change.
Keep masters and generator state outside the game. The effects bus handles volume
and recording. A cancelled load must never play over the next speaker.
