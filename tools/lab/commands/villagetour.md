# Village tour

Run `npm run lab -- villagetour --cold` to check the first flight including the eight cuts between the nine shots, clearance over the roofs, daylight, evening lanterns, blocked autoplay, hold progress, Skip and replay. Repeat with `--no-opus` for the MP3 fallback and `--screen 390x844@3` for the narrow layout. Use `--canary` to check the detectors.

- `villagetour --views` checks each shot and shows the landmarks, both groups of three, and both portal approaches. Check the aisle in portrait too. Read the full flight for turns within each shot and both glides.
- `villagetour --film --screen 1280x720@1` writes numbered JPEGs in `out/villagetour-film` at 30 fps. The camera follows the recorded cues, with a partial E hold and one second of play after the title. The lab clock runs independently of audio. Mix the complete tour MP3 from frame zero. Its nine clips, including both portals, already match the camera clock.
- `villagetour --grass --boot verylow` alternates the normal and extended grass reach at the same opening view, then reports median and p95 GPU time. For normal village play, `perf --village --device phone --hour 15 --ab` and its laptop counterpart include the browser's heap and backing storage after garbage collection.
- `coop --scenarios tour` checks both roles, stepping through all nine cues with a partner watching. The hero stays in the village while the camera visits the Homestead. The shared hour holds and the partner sees the hero standing still.
- `villagetour --preview` times the deployed PR 1333 preview in a fresh browser context with a class chosen. It needs network access and a live preview.
