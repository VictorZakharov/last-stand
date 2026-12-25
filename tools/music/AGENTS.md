# `tools/music`

The music's tool (`README.md`): `loops` finds where a piece can loop, `map` pictures it against itself, `make` cuts a track from it and checks its seam, `seam` checks any track's, and `levels` says how loud each is; `sfx` and `sfxloop` cut a skill's recorded sounds (`src/audio/sfx/AGENTS.md`). How the game plays the tracks is the Music note in `docs/agents/audio.md`.

The rules across the game are the [root AGENTS.md](../../AGENTS.md).

- **The pieces are never committed**: they are the owner's WAVs, and what the tool writes stays in its own `out/`.
- **A track made again prints its loop**, which goes in `TRACKS` (`src/data/music.ts`); then run `npm run lab -- music` to hear it played as the game plays it.
- **`check:music` checks packaging, never sound** (`check.ts`; the owner, as it was made: "I will listen to all
  audio myself, but its hard for me as a human to check it was packaged correctly", and the gate "does not need to
  check that all audio is coherent"). It reads headers alone (`containers.ts`), so it runs on every PR in under a
  second with no ffmpeg. A first version decoded every track for its seam, joins and levels: 12 s for four, 25 s for
  five, growing with every track, and ffmpeg to install on the runner. A rule is added with its canary in
  `test/check.test.ts`.
- The MP3s' Xing tag doesn't say their VBR quality: ffmpeg's muxer writes its quality field as 0 whatever `-q:a`
  was, so `mp3-rate` bounds their bitrate instead.
- `onsets` (`onsets.ts`) lists the strongest onsets near a time (a spectral flux at hop 256, each with its rise in
  dB): the chamber's beam strikes on the one it found at 34.011 s in "chamber-awakening" (round 21). `--canary`
  shifts the piece 250 ms and must find the onset moved with it.
- `seam --canary` must catch a seam put 37 ms off: a check that hears nothing there measured nothing.
- `sfx` and `sfxloop` both encode WebM and MP3 from one cut, including for an older MP3 output path.
  Check the seam in both formats. The Moonleap float recut at LAME quality 7 had a step 1.52 times
  the original after a 50 ms decoder delay. Quality 5 kept it at 1.00 for 52 more bytes.
- **The chunks are coded CELT alone** (`-application lowdelay` in `encodeOpus`, `audio.ts`): in libopus's default
  mode each file's first 300 ms or so came out 3 to 4 samples out of line with the track (a hybrid mode at its
  start), and every join was heard. CELT's decoder still settles over a file's first 40 ms or so, which the tenth of
  a second of pad either side of a chunk's span (`PAD` in `chunks.ts`) keeps out of what's heard. A join is judged
  against each side's own coding error, never against the error mid-chunk: that swings 15 dB with the music, and
  read so every join failed. `joins --canary` reads every other chunk 37 samples late and must hear it; `lab
  musicstream` runs the same check (`joins.ts`) on the browser's own decoder: Chrome's joins as clean as ffmpeg's.
- `make` made the MP3s again byte for byte as it wrote the chunks: a track's MP3 and its chunks come from one make.
- **No Python** (#975): the tool was Python on librosa, scipy and soundfile until then, and `dsp/` ports what it took
  from them line by line, librosa 0.11's defaults and quirks with it, since they place the beats and the loops:
  `chroma_cqt` estimates the tuning first and builds its CQT an octave at a time, resampling down between octaves;
  `power_to_db` floors 80 dB under the whole spectrogram's loudest; the onsets are shifted 17 frames at hop 64; the
  beat tracker's convolution leaves out its first term and its trim clears frames from either end, not beats (its
  first beat is Crypt Motif's loop start). Rounding is numpy's (`roundHalfEven`) wherever the Python rounded.
- The port was checked against the Python's own outputs: `make` remade all four tracks byte for byte (the same loop
  points to the last digit and the same MP3 bytes), and `map`'s pictures came within 8 of 255 grey of the Python's
  (mean 0.1 to 0.5). What differs is the resampler: soxr's HQ is stood in for by a Kaiser sinc with its rejection
  and band edges (`dsp/resample.ts`), so the top 5% under 11 kHz isn't the same; nothing found reads it.
- **`tour-voice` is the village tour's narrator, cut from a continuous take** (`tourClips.ts`, `tourVoice.ts`, `README.md`): the boundaries between the lines (9 clips for the cut scenes) are silences chosen so every line's pace (characters a second) is nearest the whole take's, then each clip is cut, faded 15 ms, at tempo 1 (`--tempo`), cut again at its sentences' pauses (`pauseCuts`, the places in `parts`) and levelled, and packed into one mono MP3 with a manifest. The shipped edit uses three takes (see `README.md`). `tour-chunks` encodes the finished MP3 as one non-looping stream without redoing the word cuts. Its joins can fall in silence, where every shift matches and zero wins the tie. The pace and the silences were checked, not the words: nothing here recognises speech, so listen to it.
- The beat tracker's tempo estimate (8 s autocorrelations at every one of the onsets' frames, hop 64) is most of a
  command's time: about 12 s a piece. `make` and `loops` run it once.
- **The loops `make` prints are to the microsecond** (a twentieth of a sample), and `TRACKS` keeps them so: rounded
  to 0.1 ms they were up to 2 samples off the track's own, and `seam` given them heard Quiet Beginnings' and Crypt
  Motif's joins (-16 dB under the music, where `make`'s own check read -30 to -34); at the microsecond every track's
  seam reads as `make`'s.
- **A chunk is the same bytes each time it's made** (`-fflags +bitexact` in `encodeOpus`): ffmpeg's WebM muxer wrote
  a random id of 8 bytes twice in each file, so every `make` changed all of a track's chunks in git, the music the
  same.
