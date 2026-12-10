# `src/audio/music`

The music's tracks, one for each biome's lobby (and between its runs' waves) and one for its waves' fights, played by `core/music.ts` (the Music note in `docs/agents/audio.md`) where `data/music.ts` says each loops. `tools/music/README.md` says how each was cut from its piece.

The rules across the game are the [root AGENTS.md](../../../AGENTS.md).

- **Never edit a track by hand.** Each is made by `npm run music -- make` from its piece, which prints where it loops; that loop goes in `TRACKS` (`data/music.ts`), to the last digit, every time a track is made again.
- **The pieces aren't committed.** They are WAVs the owner keeps; any in the repo's root are waiting to be made into tracks: leave them untracked.
- The tracks are MP3s at 44.1 kHz, LAME's VBR quality 5 (about 110 kbps), within a dB of each other (`npm run music -- levels`); keep a new one the same.
- The Trials' two (`cave-`) play below the village alone (`game/caveMusic.ts`, `CAVE` in `data/music.ts`): fetched on the first way down, never precached (the worker's `OPTIONAL`, `scripts/pwa.ts`), and read by `lab trialfight` (unfetched in the village, each heard where it plays), not by `lab music`.
- The ruins' (`ruins-`) and the chamber's (`chamber-`) are the Trials' cutscenes' songs and the ruins' waiting song (`game/ruinsWake.ts`, `game/chamberWake.ts`), fetched as they're first wanted and never precached, as the cave's are. `ruins-waiting.mp3` (Kenneth's Glass-Bedded Ruins, round 24) is the one track played under the others' level: `TRACKS`' `gain` 0.55, 5.2 dB, some 6.7 under the others as mastered, a quiet bed by the ruins. With it the music is 10.5 MB, 4.9 MB of it precached (the four biomes' tracks) and 5.5 MB fetched as the Trials want it, 271 KB of that the waiting song. `lab cavemusic` and `lab ruinswake` read it where it plays.
- A new track needs its id and loop in `TRACKS`, its import in `core/music.ts`'s `URLS`, a biome's `music` that plays it, and its place in `lab music`'s `EXPECTED` (`tools/lab/page/music.ts`).
