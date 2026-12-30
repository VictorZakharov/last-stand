# `src/audio/music`

The music's tracks, one for each biome's lobby (and between its runs' waves) and one for its waves' fights, played by `core/music.ts` (the Music note in `docs/agents/audio.md`) where `data/music.ts` says each loops. `tools/music/README.md` says how each was cut from its piece.

The rules across the game are the [root AGENTS.md](../../../AGENTS.md).

- The Homestead spinet plays Beethoven’s Für Elise from `furniture/data/elise.ts` using `furniture/game/spinet.ts` on the music bus. Its timing reference is the Clavier-Music performance (Pixabay 216331). No recording ships with the instrument.

- `merchants-cozy-satchel.mp3` plays for the whole visit to Odo's Wares, but through a talk with him (below). Use the
  hero's room, since trading and looking around are all part of the same visit. Keep the file at the usual level and the quieter shop
  mix in `TRACKS` so it applies to both formats.
- **A house's own music plays alone** (`House.music` in `data/houses.ts`, Odo's Wares' alone so far; `DOOR` in
  `data/music.ts`): at the door the track going out fades to silence (0.8 s) before the other fades in (1 s), never
  the two at once (from the owner: "if both are playing at the same time (overlap), it doesn't sound good"; they
  crossfaded over 2 s, both heard for 238 frames). The village's track is paused where it was, kept decoded inside,
  and comes back from that spot. `core/music.ts` keeps such a track in `alone` until it's silent and the track
  coming back is up, so stepping in and straight out, a run started inside, or the hour's track changing all go one
  track at a time. `lab music` holds it (`tools/lab/page/musicDoor.ts`): one track heard at a time, the village's
  back within 5 ms of where it was paused.

- **A talk with one of the village's folk is had with the music out** (`talkMusic` in `game/talkMusic.ts`; from Victor:
  "when talking to characters, need to fade out the music... and fade it back in after finish"): the place's track fades
  to silence as the card opens (1.2 s, 0.8 at Odo's), is paused there kept decoded, and comes back from that spot once the
  talk is over (3 s, 1 at Odo's), after Bertram's words on an ale ordered. It's asked of what's up each frame, never set
  and cleared, so no way out of a talk can leave the music off. Trading, chess and the remarks said in passing keep the
  music. `lab music` plays talks in the village and at Odo's counter: held, shut at once, opened as it comes back.
- **Never edit a track by hand.** Each is made by `npm run music -- make` from its piece, which prints where it loops; that loop goes in `TRACKS` (`data/music.ts`), to the last digit, every time a track is made again. `make` writes its chunks too: a folder of the track's name beside it (`<id>/<id>.NN.webm`, 3 s of Opus each, and `chunks.json`, where each one stands), which the game streams; the MP3 is fetched only where a browser can't decode Opus.
- **The pieces aren't committed.** They are WAVs the owner keeps; any in the repo's root are waiting to be made into tracks: leave them untracked.
- The tracks are MP3s at 44.1 kHz, LAME's VBR quality 5 (about 110 kbps), within a dB of each other (`npm run music -- levels`); keep a new one the same. Their chunks are Opus at 48 kHz, a 32 kbps target (about 44 kbps as coded, 1.84 MB for the four where the MP3s are 4.94): neither is in the install's precache (`scripts/pwa.ts`), each kept once fetched.
- **`npm run check:music` holds every track to how `make` packages it, on every PR** (`tools/music/check.ts`, under a second, its files and headers alone: no decoding, no ffmpeg). How a track sounds is the owner's ear and `make`'s, `seam`'s, `joins`'s and `lab musicstream`'s checks, never the gate's; what a person can't see by listening is its job. Its rules (`npm run check:music -- --rules`), each a finding naming the file:
  - `tracks`: every id in `TRACKS` has its `<id>.mp3` and its `<id>/chunks.json`.
  - `files`: this folder holds the tracks' MP3s, their folders and the chunks each `chunks.json` lays out (`<id>.NN.webm`, from `00`), and these notes: nothing else. A chunk missing isn't heard as a fault: the game plays that track from its MP3 (`chunksOf`, `core/musicStream.ts`), the whole of it downloaded.
  - `pieces`: no WAV, FLAC or AIFF is committed anywhere in the repository.
  - `layout`: `chunks.json` is `make`'s layout to the frame (`layOut`, `tools/music/chunks.ts`): 48 kHz, a pad of 0.1 s, a fade of 0.02 s, the intro and the loop each cut into equal chunks of 3 s at most, the loop's two ends joins.
  - `loop`: its loop is `TRACKS`' at 48 kHz, its start to the frame and its end within the 4 frames `make` moves it to line up.
  - `opus`, `opus-rate`: every chunk is WebM of one Opus track, 48 kHz, stereo; a track's chunks average 24 to 64 kbps (the 32 kbps target codes at 35 to 50 on this music), none over 80.
  - `mp3`, `mp3-rate`: the MP3 is MPEG-1 Layer III, 44.1 kHz, stereo, VBR with its Xing tag and the encoder's delay and padding (what lets a browser trim them, and the loop points hold), averaging 64 to 160 kbps (quality 5 made 103 to 144 on the shipped five; the tag ffmpeg writes doesn't say the quality).
  - `mp3-length`: it plays its loop's end and 0.5 s more (`make`'s 1 s tail past the crossfade less the decoder's lead), within 2 ms: an MP3 made with another loop than `TRACKS`' fails, as does one whose chunks run past its end. (Merchant's Cozy Satchel's, #1452, is 0.7 ms longer than its loop says, its seam clean: a make with another ffmpeg.)
  - `docs`, `lab`: `tools/music/README.md`'s table has a row for every track with its loop as `TRACKS` has it, and `lab musicstream`'s `--tracks` choices name it.
  Each rule has its canary in `tools/music/test/check.test.ts` (`npm run music:test`, also in the PR checks): a fault planted in a copy of a shipped track, which it must name. There's no budget for all the music together: it streams, a few chunks ahead, and none of it is precached, so the rates bound what a player downloads.
- `check:music` checks `FILM_CUES` against the same file, codec and rate limits. Each cue ends at the last sample of the MP3 with no loop tail. Speech joins can move by up to 250 ms on the shorter grid used by `once`. Check playback in the film itself.
- `golden-medallion` plays once during Hollis’s film alongside the supplied `hollis-voice` take. Make it with `npm run music -- make <piece> src/audio/music/golden-medallion.mp3 --once`. Use the same command with the voice recording and `hollis-voice.mp3`. The empty loop at the final frame marks a cue without a seam. `core/ledgerScore.ts` schedules its Opus chunks or MP3 fallback directly against the film. Check `lab training --gift 10 --film` for the recorded mix.
- `make --once` encodes a cutscene song with an empty loop at its final sample and no tail. The stream stops scheduling there. `lab musicstream` checks the ending and a replay. For the three older Trials loops use `chunks` on the shipped MP3 as described in `tools/music/README.md`.
- The Trials' two (`cave-`) play below the village alone (`game/caveMusic.ts`, `CAVE` in `data/music.ts`): fetched on the first way down, never precached (like every `.mp3` and `.webm`: `MUSIC` in `scripts/pwa.ts`, whatever the name), and read by `lab trialfight` (unfetched in the village, each heard where it plays), not by `lab music`.
- The ruins' (`ruins-`) and the chamber's (`chamber-`) are the Trials' cutscenes' songs and the ruins' waiting song (`game/ruinsWake.ts`, `game/chamberWake.ts`), fetched as they're first wanted and never precached, as every track is. `ruins-waiting.mp3` (Kenneth's Glass-Bedded Ruins, round 24) is the one track played under the others' level: `TRACKS`' `gain` 0.55, 5.2 dB, some 6.7 under the others as mastered, a quiet bed by the ruins, heard in the yard behind the hall alone (`RUINS_YARD` in `data/sunkenTrials.ts`): the stash and the chronicle on its porch have the village's tune. `lab cavemusic` and `lab ruinswake` read it where it plays.
- A new track needs its id and loop in `TRACKS`, its import in `core/music.ts`'s `WHOLE_TRACKS`, a biome's `music` that plays it, its place in `lab music`'s `EXPECTED` (`tools/lab/page/music.ts`, where a biome plays it) and in `lab musicstream`'s `WHOLE` and `--tracks`, and its row in `tools/music/README.md`'s table (`check:music` holds the last two); its chunks are found by their folder (`core/musicStream.ts`). Check them with `npm run lab -- musicstream --canary`, and the MP3s as a browser without Opus plays them with `npm run lab -- music --no-opus`.
