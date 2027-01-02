# Music

Makes the game's music tracks (`src/audio/music/`) from the composer's pieces. The tool finds where a piece repeats
and cuts one loop of it. It crossfades the loop's end into its start and writes the result as an MP3. Then it checks
the seam as a browser decodes the MP3 and loops it. It cuts the track into Opus chunks too, which the game streams, and
checks every join between them.

Needs Node and ffmpeg on the path. The pieces are WAVs, which aren't kept in the repo: no binary asset is, apart from
the tracks themselves. A command takes a few seconds to about 20 (the beat tracking is most of it).

```bash
npm run music -- loops piece.wav                                  # where it can loop, the best first
npm run music -- loops piece.wav --lag 67.88                      # how alike it sounds 67.88 s on, along the piece
npm run music -- map piece.wav                                    # its self-similarity: tools/music/out/
npm run music -- make piece.wav src/audio/music/x.mp3 --from 9.46 --to 77.34   # the track, its seam checked
npm run music -- seam src/audio/music/x.mp3 --start 11.959229 --end 79.839864 --canary
npm run music -- joins src/audio/music/x.mp3 --canary                 # its chunks' joins, the seam among them
npm run music -- levels src/audio/music/*.mp3                     # how loud each is
npm run check:music                                               # every track packaged as make packages it
npm run music -- onsets src/audio/music/x.mp3 --near 34 --canary # its strongest onsets round 34 s
npm run music -- sfx clip.mp3                                     # a sound effect's onset, end and level
npm run music -- sfx clip.wav --from 0.24 --to 1.1 --fade 0.35 --out src/audio/sfx/sfx-x.webm   # mono pair
npm run music -- sfxloop clip.wav --crossfade 0.4 --out src/audio/sfx/sfx-x.webm   # check both loop seams
```

## Sound effects

A skill's recorded sounds (`src/audio/sfx/`, which lists each one's cut) come as generated, longer than the sound.
`sfx` reads a clip's level in 5 ms windows: its loudest, its onset (the first window within 12 dB of the loudest,
walked back over the rise to it) and where its sound ended (its last window over 45 dB under the loudest, or -70
dBFS). With `--out` it cuts it from `--from` (the onset by default) to `--to` (the end), a 2 ms fade in and
`--fade` out (equal power). Both commands write a mono Opus WebM at 28 kb/s and its MP3 fallback from
the same samples. Either output extension selects the pair. Choose a stem that differs from the source.
The MP3 uses LAME VBR quality 7 for a single play and 5 for a loop. Both files are measured after decoding.
`sfxloop` fades the last `--crossfade` seconds into the first, pads both sides with half a second from
the opposite end, prints the loop points and checks both seams.

## Film music

`npm run music -- make The-Golden-Medallion.mp3 src/audio/music/golden-medallion.mp3 --once` makes the
26-second cue for Hollis from the supplied recording. The MP3 and Opus chunks keep its original ending.
Use the same command for the spoken take with `hollis-voice.mp3` as the output. The pause timings
and per-line levels live in `src/core/hollisVoice.ts`. For speech, the tool moves joins out of quiet breaths when possible so there is enough signal to check alignment. An empty loop at the end tells the join check to stop at the last chunk. The film provides the playback clock.

## How a track is made

1. **Find the loop.** `loops` compares the piece with itself, moment by moment, by its harmony and timbre. It lists
   pairs of moments at least 30 s apart that sound alike for 6 s after them. The loop runs from the first moment to
   the second. A loop starts on a beat. Its end is placed by the onsets where they line up, or else a whole number
   of bars on. Where the two ends are the same samples, the waveform lines it up to the sample. `map` draws the same
   comparison as a picture, where repeats show as diagonal lines.
2. **Make the track.** `make` writes the piece from its start up to the loop's end. Then comes a crossfade (2 s by
   default) from what plays there into what played at the loop's start, and 1 s more of the loop's start. The
   crossfade is straight when the two ends are the same samples, and equal power when they aren't. Whatever followed
   the loop's end in the piece, such as a section played again or an ending, is cut.
3. **Loop it in the game.** `make` prints where to loop the track: from just past the crossfade to the same distance
   past the loop's end. Both sides of that seam are the same samples of the piece. A browser's decoder may add up to
   half a second of delay at a file's start, and the seam stays exact through any of it. Put that loop in
   `TRACKS` (`src/data/music.ts`).
4. **Check it.** `make` checks its own track, and `seam` checks any track:
   - **The seam:** decoded as a browser decodes it, at 0, 25 and 50 ms of decoder delay. The joined samples must differ
     from the same samples played straight by 20 dB under the music at least, with no step between samples larger
     than straight's by half. With `--canary`, the seam is put 37 ms off, and the check must hear it.
   - **The crossfade's level:** it must stay within the music's own range round it, give or take 3 dB.
5. **Cut it into chunks.** `make` writes the track again at 48 kHz as Opus chunks of 3 s at most, in a folder of
   its name beside the MP3, with `chunks.json` saying where each stands. The intro and the loop are cut into equal
   spans apart, so the loop's last chunk ends where its first starts, both moved a few samples to where the two ends
   match best. Each chunk carries a tenth of a second of the music either side of its span, and the game crossfades
   one into the next over 20 ms at their join.
   - **The joins:** every chunk decoded, and each join made as the game makes it, against the track's own samples.
     The two chunks must line up within a sample over their overlap, the join's error must stay within a dB of each
     side's own coding error, and no step between its samples may be larger than the track's own by half. `joins`
     checks a made track's chunks; with `--canary`, every other chunk is read 37 samples late, and the check must
     hear it.

The tracks are MP3s at 44.1 kHz and LAME's VBR quality 5, about 110 kbps, which the game fetches only where a browser
can't decode Opus (Safari before 17.4). The chunks are Opus at a 32 kbps target, about 44 kbps as coded, and keep the
treble an MP3 that small loses: 1.84 MB for the four tracks, where the MP3s are 4.94.

## The tracks

| Track | Piece | Plays | Made with | Loop in the track (s) |
| --- | --- | --- | --- | --- |
| `merchants-cozy-satchel.mp3` | Merchant's Cozy Satchel | inside Odo's Wares | `--from 0.801 --to 168.8004 --crossfade 3` | 4.301088 to 172.300363 |
| `quiet-beginnings.mp3` | Quiet Beginnings | the forest's lobby and between waves | `--from 0 --to 70` | 3.315601 to 73.317959 |
| `shadowed-dusk.mp3` | Shadowed Forest Dusk | the crypt's lobby and between waves | `--from 26 --to 73.27` | 28.311882 to 75.58771 |
| `sunlit-battle.mp3` | Sunlit Forest Battle | the forest's fights | `--from 9.46 --to 77.34` | 11.959229 to 79.839864 |
| `crypt-motif.mp3` | Crypt Motif | the crypt's fights | `--from 0 --to 104` | 2.711882 to 106.693741 |
| `cave-shaft-of-light.mp3` | The Shaft of Light | the Trials' stone chamber | `--from 52.004 --to 109.5169` | 54.504 to 112.0169 |
| `cave-iron-crown-siege.mp3` | Iron Crown Siege | the Trial's fight in the Deep | `--from 56.314 --to 92.3138 --crossfade 1.5` | 58.314195 to 94.313832 |
| `chamber-awakening.mp3` | Awakening of the Stone | the chamber waking | `--once` | 55.4935 to 55.4935 |
| `gift-from-above.mp3` | The Gift from Above | receiving a Trial skill, ElevenLabs take four | `--once` | 9.04 to 9.04 |
| `ruins-awakening.mp3` | The First Light Below | the ruins waking | `--once` | 39.8535 to 39.8535 |
| `ruins-waiting.mp3` | Glass-Bedded Ruins | by the open ruins, before he goes down | `--from 9.1 --to 23.6` | 11.4629 to 21.8393 |

- **Merchant's Cozy Satchel** uses the supplied MP3 decoded to 44.1 kHz stereo PCM16. The opening strings
  come back 168 seconds later, after the flute returns. A three-second crossfade spans a bar there.
- **Quiet Beginnings:** its harmony repeats every 70.000 s. The track is one period, from the first beat, and the
  original's other 36 s played it again.
- **Shadowed Forest Dusk:** an intro, then a section of 104 beats that comes back twice. The track plays the intro
  once, then loops the section.
- **Glass-Bedded Ruins:** 30 s, the owner's own, given as an MP3 (decoded to a WAV, its first 2.9 s of silence cut, before `make`). Too short for `loops` (its pairs are 30 s apart), so the loop was chosen from its loudness second by second: its steady middle, 9.1 to 23.6 s, which `make` placed on its beats at 8.96 to 19.34 s (10.4 s), the seam 47 dB under the music. A longer loop from 6 s had its crossfade read uneven. Mastered 1.5 dB under the others, and played 5.2 dB under its own level (`gain` 0.55 in `TRACKS`), some 6.7 under theirs.
- **Sunlit Forest Battle:** it comes back to sound as it did at 9.5 s, 67.9 s on. The track loops there, and the
  piece's ending is cut.
- **Crypt Motif:** nothing in it comes back. Its best match held for about 4 s, so the track loops the whole piece,
  from its first downbeat to its last downbeat before the fade.

- Use `npm run music -- make <original> <mp3> --once` for the two waking scenes. Both cuts keep their
  original timing. The identical loop endpoints mark the final sample. There is no repeat or extra tail.
  The source takes are in commit `d35a8dc0d` under the same names.
- The two cave loops and Glass-Bedded Ruins predate streaming. Rebuild their Opus chunks from the existing
  MP3 with `npm run music -- chunks <mp3>`. For Iron Crown Siege add `--kbps 40`. At 32 kbps the join at
  34.989 s had a step ratio of 1.62. At 40 it stays under the same 1.5 limit.
- **The Shaft of Light:** its harmony comes back 57.5 s on from 52 s (alike 0.69; its onsets don't line up there,
  so the seam is a 2 s equal-power crossfade, -37 dB under the music). Its last 38 s are cut.
- **Iron Crown Siege** plays its build once and loops 96 beats of the orchestral section. The 1.5 s crossfade
  ends half a second before the join. Keep six decimals from the beat grid (56.314195 and 92.313832 s before
  adding 2 s). Rounding the printed end to four decimals puts the seam one sample off and fails `seam`.
- The cave tracks were levelled with ffmpeg before encoding (+0.8 dB for The Shaft of Light and -1.9 dB for
  Iron Crown Siege, decoded from the supplied MP3 to 44.1 kHz 24-bit PCM). The worker leaves them out of the install as it does every `.mp3` and `.webm` (`MUSIC` in `scripts/pwa.ts`).

`npm run check:music` checks every track's files on each PR, in under a second: what `make` wrote is all there,
laid out, coded and named as `make` writes it, and matches `TRACKS` and the table above. It reads headers alone, so
it says nothing of how a track sounds: that is for the checks above and for listening. Its rules are in
`src/audio/music/AGENTS.md`; `--rules` lists them.

Which track plays where is each biome's `music` (`src/data/biomes.ts`). `npm run lab -- music` plays every biome's
music through in the game and judges it (`tools/lab/README.md`). The cave's are the Trials' (`game/caveMusic.ts`),
read by `npm run lab -- trialfight`.

## The sources

TypeScript, run by Node itself. Each module has one job:

- `audio.ts`: reads, decodes and encodes audio.
- `period.ts`: the frames' features and a piece's periods.
- `frames.ts`: the feature frames, pooled and scaled.
- `match.ts`: lines up waveforms.
- `beats.ts`: the beat and the onsets.
- `loops.ts`: finds the loops.
- `track.ts`: makes the track.
- `seam.ts`: checks the seam and the crossfade's level.
- `chunks.ts`: lays out and writes the chunks.
- `joins.ts`: checks the chunks' joins (pure: the lab runs it on the browser's own decoding).
- `sfx.ts`: reads, cuts and loops a sound effect.
- `similarity.ts`: draws the map.
- `containers.ts`: what an MP3's and a WebM's headers say of them, read without decoding.
- `check.ts`: the gate's rules; `gate.ts` its command line, which `check.mjs` runs.
- `cli.ts`: the command line, which `music.mjs` runs below normal priority.
- `dsp/`: the analysis, as librosa computes it: the FFT, STFT, mel spectrogram and MFCCs, the constant-Q chroma with
  its tuning estimate, resampling, onset strength and the beat tracker.

Its tests: `npm run music:test` (a couple of seconds, no ffmpeg; also in the PR checks).

## The village tour's voice

The shipped mono MP3 (48 kbps) mixes the owner's three recordings with a fourth ElevenLabs take by the same
voice (David, Raspy and Soft) for the welcome, cottage question and answer, campfire and practice. All nine clips play at their recorded speed on the flight clock.
For a new recording that reads all nine stops in order, `npm run music -- tour-voice <take.mp3>
src/audio/tour/tour-voice.mp3 [--tempo 0.95]` cuts it into one clip a stop of `src/data/tourScript.ts` and packs them
into one mono MP3 (64 kbps) with the clips' places in `tour-voice.json`, every clip a WAV in `out/tour/` to listen to.
The same command writes the streaming Opus chunks alongside the fallback MP3. To rebuild just the chunks from
the checked recording, run `npm run music -- tour-chunks src/audio/tour/tour-voice.mp3`. This preserves the
sentence and shot timings. A null loop in the chunk manifest stops playback after the last word.
Run `npm run music -- joins src/audio/tour/tour-voice.mp3 --canary` to check that a shifted chunk is caught.

- The current edit keeps 7.95–22.78 s of the previous mix in place and moves the portals from 27.77 s onward 4.5 s later.
  Move the closing line another 0.55 s later to 38.15 s. Leave its breath after the Crypt free of captions.
  From the new take use 0–1.90, 2–3.95, 3.95–5.75, 5.94–11.64 and 12.04–14.81 s at −2.8 dB.
  Place these at 0.35, 3.05, 5.66, 22.90 and 29.10 s respectively. Fade at the silent boundaries.
  The trailing silence brings the fallback to 42.26 s, keeping the 14 Opus joins clear of noisy cuts.
  A new edit needs a fresh check of the sentence marks in `tour-voice.json`, the shots in `src/data/tour.ts`
  and the independent spoken cues in `tools/lab/page/villagetour.ts`. Run `npm run lab -- villagetour --cold`.
