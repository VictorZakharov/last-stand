# `src/audio`

The recorded audio here covers music and Hollis’s medallion performance (`music/`), Trials travel sounds, Hollis’s scene and Hollow Star (`sounds/`), Highwarden’s conversations (`castle/`), the smith’s and Odo’s sword delivery (`forge/`), Bertram’s, Hollis’s and Odo’s lines, Bertram’s welcome, the Dove pavilion and Moonleap, a ranger skill since retired (`sfx/`). Keep other effects synthesized with WebAudio (`core/audio.ts`).

## Audio formats

Use Opus in WebM first for every recording, including dialogue, music, ambience, cutscenes
and sound effects. Encode both the WebM and the required MP3 fallback from the same
master with the same edits, gain and timing. Keep them out of the install download. Fetch one format
at a time. The MP3 settings for existing files below describe those recordings and their fallbacks.

For dialogue use mono Opus at 24 kb/s and −18 LUFS. Use `audioFiles` for URL maps.
Give `recording.ts` the WebM as `url`
and the matching MP3 as `fallback`. A decode failure switches the session to MP3. A cancellation
or network error leaves the codec choice alone. Check both paths with `npm run castle:test`. For music,
keep the [Opus chunks and whole-track fallback](music/AGENTS.md). Keep procedural sounds procedural.

The older village, forge, welcome, key, emote and effect WebMs used their released MP3s as sources.
Use the lossless master for both encodings when replacing one. Check the files with `npm run check:standards`,
village URL pairs with `npm run talk:test` and effects and scene stems with `tools/lab/test/recordings.test.mjs`.

## Notes by module

- `approach.ts` rotates three lines per villager. `world/chessVisit.ts` cues one within 2.4 m of the chair entry on the way in. Use the world position here and for volume, since Hollis’s root is in his reading desk’s frame. Cancel on a withdrawn invitation and let a playing line finish before the opening commentary.
- `bertram-welcome.webm` is the first talk at the Ember & Oak. Bertram Voice - Last Stand in ElevenLabs v4,
  MP3 fallback mono 24 kHz, 64 kb/s, 180 KB limit, fetched only for this conversation. The opening starts at
  0.25 s and the offer at 4.91 s. All three drinks are one continuous take at 8.72 s. Use
  `/eɪl/ to keep you standing.` in the voice prompt and “Ale” in the caption. Replacing a single
  word broke the rhythm. Keep edits in the pauses between passages and update `data/tavern.ts`
  and `bertramSpeech.ts` together when timing changes.
- `bertram.ts` rotates the [tavern lines](bertram/AGENTS.md) per topic in the save's optional `talk.keeper.next`. Keep the next question with the preceding take in `data/talk.ts`. The accepted order speaks after the card closes, and leaving the tavern cancels it. Check the four visits, voice, beard and portrait in `lab talk` and the seated voice in `lab ui --states chessBertramBoard`.
- `castle.ts` selects one of Highwarden’s [recordings](castle/AGENTS.md) by speaker and displayed text. Keep both formats out of the install download. Only the URL strings are eager. The ward is open to the sky, so skip the room reflections there.
- `dialogueReader.ts` fetches the take for a street, shop or talk caption via `streetClip.ts`. Effects and Master
  already apply their levels on the output bus. Sample mouths from the AudioContext clock, wait with the mouth
  closed during fetch and abort on departure. Missing or late recordings leave the captions available.
  The dev server uses `streetFiles.dev.ts` to index filenames without importing every URL module.
  Keep the same relative keys as the hashed production URLs in `streetFiles.ts`.
- `farewell.ts` cues one goodbye per approach to the inside door, within 0.95 m or as the exit hold starts. Each villager rotates three walk-up lines separately from two short hold lines. Warm the pair on entry and check their decoded length against the remaining hold before starting. A slow fetch used to lose the last word on exit. Check all three doors with `lab talk` and record them with `lab talk --doors`.
- `forgeDialogue.ts` plays the sword delivery through Effects and Master. `forgeRecordings.ts` pairs both formats of Odo’s and the smith’s five takes each in their order in `world/swordTalk.ts`. Keep each clip within its caption. The first three per speaker belong at the forge and the last two in the shop. Verify all ten in `lab forge --dialogue`.
  When replacing a take, measure its integrated loudness with FFmpeg’s `ebur128` filter. `SMITH_DB` brings each reply to Odo’s average of −18.6 LUFS. Keep that gain on every distance update. The original smith takes range from −26.8 to −37.1 LUFS.
  Use `voiceOffset` from each speaker’s head and `VoiceRoom` for both scenes. The forge has no reflections. The farewell uses the shop’s walls. The cart’s volume stays full for 4 m, so reserve it for the cart. Voices fade out over the last 4 m before the 24 m cutoff. The lab compares the takes at equal distance and checks the actual mix separately.
- `forgeHearing.ts` distinguishes walking into the Hall of Heroes (`inHall` on the terrace) from opening hero selection (`hallShown`). Ease the outdoor voices toward the opening over the first 2 m inside and measure their distance via the door. The anvil is 18.3 m away at the door, close to the 2% cutoff. Apply that cutoff before fading the work and cart another 8 m into the Hall. Filter the direct sound and its reverb send together. Hero selection stops both the lines and the active effects. Check the porch, inside, side wall and dais in `lab forge --dialogue`.
- `hollis.ts` selects the [library replies](hollis/AGENTS.md). Its takes are in `hollis/poses.ts`.
- `hollisSpeech.ts` is his face as he hands over the medallion, apart from the lines and times it follows
  (`core/hollisVoice.ts`): the library's builder reads those in a worker, and `lips.ts` with them brought the
  engine's module there (`npm run check:worker-imports`). `lab training --gift 3` reads his lips at moments heard in the
  recording (vowels, the chuckle, three silences) and counts his blinks: a new take needs those times read again.
- `lips.ts` is every villager's mouth: a recording's sounds in time (`<voice>/lips.json`, made by `npm run lips -- make`, `tools/lips`), shaped by Bulwark's people module (`SpokenLine`: which mouth a sound has is its, never the game's), and where in a recording the moods marked in its words fall (`feltIn`). Till #1724 each line had mouth shapes timed by hand and a jaw moved by loudness, so lips stood open on an "m". A `take` in `<voice>/poses.ts` says how far his brows go on what he leans on, and his mood where no talk gives it. A changed recording or script fails `npm run lips:test` till its track is made again. `npm run talk -- --say <voice>/<line>` films one said.
- `odo.ts` selects the [shop lines](odo/AGENTS.md). Reserve the door remark (`browse3`) for pieces that need the largest delivery crate. Queue only the last item inspected and let Odo finish talking before an aside. Never take his hands away from work or a chess move.
- `odo.ts` uses the receipt's text and the counter recording for a paid curio or furniture order only.
  Check the item and committed deadline together. The first outstanding case may be a different purchase.
  `tools/castle/test/odoDelivery.test.ts` checks the selected clip, lips, interruption and expiry.
- `speech.ts` plays a single local line through Effects and Master. A line belongs to the room where it began, including while it loads and through a chess follow-up. Changing the reply cancels pending fetches and fades the old voice. On leaving a finished chess game, keep the result and replace any pending rematch line with the farewell. Keep `chessFarewell` separate because `stepFarewell` silences door lines while the villager walks back from the board. `addressing` follows playback for the speaker’s glance and the pause in his work. The same decoded samples drive the speaker's model and portrait on the audio clock.
- `voiceRoom.ts` places the speaker’s head relative to the hero’s ears. The camera sets left and right, so zooming out leaves the distance alone. Direct sound stays full to 1.5 m and falls to a quarter at 7.5 m. The room’s short stereo reflections fade more slowly. Disconnect both paths on room change even when the recording has ended. How big a space it rings in is `voiceSpace.ts`'s: a village house is one, and in the castle it's the room the speaker stands in (a whole floor as one box rang for over six seconds). `lab talk` checks rendered samples, every room of the castle's among them, and `lab talk --voices odo` records a first-person comparison.

- `wagon.ts` plays the dispatch and courtyard lines on the cutscene clock. The original Odo recordings retain their own lip tracks. Rowan uses Highwarden's dual encodings, with matching face cues in `world/castle/freightDriver.ts`. Stop the current take and cancel late loads on skip.

The music plays through a volume of its own and the master's (`musicOutput` in `core/audio.ts`, the pause menu's Music and Master sliders, #408), not straight to the speakers.

The rules across the game are the [root AGENTS.md](../../AGENTS.md); each directory under this one has an AGENTS.md of its own.
