# `src/audio/sounds`

Sounds from files, Kenneth's own (round 23: "no procedural versions"), where every other sound is made of voices
(`core/audio.ts`): the exception the root's Product rules name. Played by `core/samples.ts`, each placed by a moment in
it on the moment it's for.

The rules across the game are the [root AGENTS.md](../../../AGENTS.md).

Use `sample` in `core/samples.ts` with the stem, gain and cue time. Every WebM has an MP3 fallback
of the same name. Preserve the stereo mix for the strings, Hollow Star and cave sounds.

- `hollis-dialogue.webm` and `hollis-strings.webm` are the two tracks of the library cutscene, requested
  from ElevenLabs by Kenneth. Keep their leading silence. Bill's five v4 takes start at 0.42, 1.74, 5.15, 10.61
  and 14.90 s. The second ends in a chuckle. `game/hollisVoice.ts` follows the takes' word timings and pauses.
  The instrumental (Music v2.5) puts the plucked phrase under the joke and bowed strings over the vault opening.
  `core/hollisScore.ts` plays both from the same scene time through Effects and Music respectively.
  Check the mix with `lab sound hollis` and the handoff with `lab trialscenes --key`.
- `hollow-star.webm` is Kenneth's four-second Hollow Star cast. Start it as the hole opens and let its tail run
  through the half-second collapse. It is a combat sound, separate from the cave travel tracks.
- `cave-touch.webm` is the selected second ElevenLabs take, two seconds. It plays when the trial chooser opens.
  Keep it separate from the stone breaking on the return trip.
- The Trials' three (`cave-`, `core/sounds/trialWay.ts`): `cave-suck-in.webm` (5.0 s, its climax at 2.075 s) as he's
  drawn into the Waking Stone, `cave-come-out.webm` (4.0 s, its burst at 2.26 s) as it throws him back out, and
  `cave-teleport.webm` (3.0 s, its onset at 0.075 s) on the cut down the sunken stair and back up. Each moment was read
  off the file's loudness by 50 ms and `npm run music -- onsets <webm> --near <s>`. A file made again needs it read
  again, and its gain set so its peak stays under the cave music's (`lab waysound` holds both).
- Fetched only while they may be wanted soon (`readyWaySounds` from `game/trialFight.ts`'s `updateTrial`: the
  teleport once the stair may open, the other two below) and let go after. Both formats are kept out
  of the install (`MUSIC` in `scripts/pwa.ts`) and cached once fetched.
- Kept as Kenneth gave them: never edited by hand, nor their source files committed beside them.
