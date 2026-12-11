# `src/audio/sounds`

Sounds from files, Kenneth's own (round 23: "no procedural versions"), where every other sound is made of voices
(`core/audio.ts`): the exception the root's Product rules name. Played by `core/samples.ts`, each placed by a moment in
it on the moment it's for.

The rules across the game are the [root AGENTS.md](../../../AGENTS.md).

- The Trials' three (`cave-`, `core/sounds/trialWay.ts`): `cave-suck-in.mp3` (5.0 s, its climax at 2.075 s) as he's
  drawn into the Waking Stone, `cave-come-out.mp3` (4.0 s, its burst at 2.26 s) as it throws him back out, and
  `cave-teleport.mp3` (3.0 s, its onset at 0.075 s) on the cut down the sunken stair and back up. Each moment was read
  off the file's loudness by 50 ms and `npm run music -- onsets <mp3> --near <s>`; a file made again needs it read
  again, and its gain set so its peak stays under the cave music's (`lab waysound` holds both).
- Fetched only while they may be wanted soon (`readyWaySounds` from `game/trialFight.ts`'s `updateTrial`: the
  teleport once the stair may open, the other two below) and let go after; never precached, as their names begin
  `cave-` (`OPTIONAL` in `scripts/pwa.ts`).
- Kept as Kenneth gave them: never edited by hand, nor their source files committed beside them.
