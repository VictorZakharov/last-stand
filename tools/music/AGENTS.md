# `tools/music`

The music's tool (`README.md`): `loops` finds where a piece can loop, `map` pictures it against itself, `make` cuts a track from it and checks its seam, `seam` checks any track's, and `levels` says how loud each is. How the game plays the tracks is the Music note in `docs/agents/audio.md`.

The rules across the game are the [root AGENTS.md](../../AGENTS.md).

- **The pieces are never committed**: they are the owner's WAVs, and what the tool writes stays in its own `out/`.
- **A track made again prints its loop**, which goes in `TRACKS` (`src/data/music.ts`); then run `npm run lab -- music` to hear it played as the game plays it.
- `seam --canary` must catch a seam put 37 ms off: a check that hears nothing there measured nothing.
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
- **`tour-voice` is the village tour's narrator, cut from the owner's one take** (`tourClips.ts`, `tourVoice.ts`, `README.md`): the 12 boundaries between the 13 lines are silences chosen so every line's pace (characters a second) is nearest the whole take's, then each clip is cut, faded 15 ms, slowed by `atempo` (0.82), cut again at its sentences' pauses (`pauseCuts`: a 0.7 s breath put in each, the places in `parts`) and levelled, and packed into one mono MP3 with a manifest. The pace and the silences were checked, not the words: nothing here recognises speech, so listen to it.
- The beat tracker's tempo estimate (8 s autocorrelations at every one of the onsets' frames, hop 64) is most of a
  command's time: about 12 s a piece. `make` and `loops` run it once.
- The loops `make` prints, as `TRACKS` keeps them, are rounded to 0.1 ms, up to 2 samples off the track's own: `seam`
  given them reads a join some 10 dB louder than `make`'s own check (sunlit-battle: -22 dB against -33), still clean.
