# `npm run lab -- neighbours`

Use the player's E key and reply buttons on the live villagers. Check that a
completed reply reaches the journal once and that the hero looks at the speaker.

Use `--voiced work --area square` or `--voiced work --area wall` to record
the answer in real time with the Effects bus. `--voiced order` records Odo's
furniture confirmation in the shop with a pending order fixture. Outputs
are WebM files under `neighbours-voice`. The check matches each caption
to its recorded file and watches WebAudio playback and jaw motion. Add
`--canary` to interrupt the line before it finishes.

- `--area square` visits Piers and Giles by the fountain. It is the default.
- `--area yard` waits for the recruits to rest after ten drills. Aim at
  one, ask about work, leave and watch the pair resume.
- `--area rowan|cedric|berel|athol` visits a driver between weighings at
  the hitch. Check the visitor and driver look at each other and that
  the driver stays in place until the exchange ends.
- `--area hall` visits Alys and Edwin. Stand back to hear them and then
  aim at Alys with Edwin closer. Ask her about the exchange and check that
  the question disappears after she answers.
- `--area wall` approaches an archer from the side of the wall walk. Check
  the gaze during the reply and the facing and position after parting.
- `--area gate` waits on the roof for the gatehouse guard to visit the east
  drum archer, exchange news and walk back. The canary keeps the visitor
  out of earshot, so the exchange must be missing.
- `--offer first|second` gives advice, returns for the outcome and listens for news.
  A visit without a film waits 28 seconds before answering to check both choices stay open.
- `--join` approaches a speaker mid-story and checks the interruption.
- `--touch` measures the smallest question button in CSS pixels.
- `--film` writes normal speed clips to `out/neighbours-<area>/film` at
  20 fps. Without it the report includes stills at the important moments.
- `--canary` presses E to leave in place of asking about work. The test
  must detect a missing reply.
