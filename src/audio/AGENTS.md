# `src/audio`

The recorded audio here covers music and Hollis’s medallion performance (`music/`), the owner’s recorded village tour (`tour/`), Trials travel sounds, Hollis’s scene and Hollow Star (`sounds/`), Bertram’s, Hollis’s and Odo’s lines, Bertram’s welcome, the Dove pavilion and Moonleap, a ranger skill since retired (`sfx/`). Music and the tour stream as WebM Opus chunks with an MP3 fallback. Keep other effects synthesized with WebAudio (`core/audio.ts`).

## Notes by module

- `approach.ts` rotates three lines per villager. `world/chessVisit.ts` cues one within 2.4 m of the chair entry on the way in. Use the world position here and for volume, since Hollis’s root is in his reading desk’s frame. Cancel on a withdrawn invitation and let a playing line finish before the opening commentary.
- `bertram-welcome.mp3` is the first talk at the Ember & Oak. Bertram Voice - Last Stand in ElevenLabs v4,
  mono 24 kHz, 64 kb/s, 180 KB limit, fetched only for this conversation. The opening starts at
  0.25 s and the offer at 4.91 s. All three drinks are one continuous take at 8.72 s. Use
  `/eɪl/ to keep you standing.` in the voice prompt and “Ale” in the caption. Replacing a single
  word broke the rhythm. Keep edits in the pauses between passages and update `data/tavern.ts`
  and `bertramSpeech.ts` together when timing changes.
- `bertram.ts` rotates the [tavern lines](bertram/AGENTS.md) per topic in the save's optional `talk.keeper.next`. Keep the next question with the preceding take in `data/talk.ts`. The accepted order speaks after the card closes, and leaving the tavern cancels it. Check the four visits, voice, beard and portrait in `lab talk` and the seated voice in `lab ui --states chessBertramBoard`.
- `farewell.ts` cues one goodbye per approach to the inside door, within 0.95 m or as the exit hold starts. Each villager rotates three walk-up lines separately from two short hold lines. Warm the pair on entry and check their decoded length against the remaining hold before starting. A slow fetch used to lose the last word on exit. Check all three doors with `lab talk` and record them with `lab talk --doors`.
- `hollis.ts` selects the [library replies](hollis/AGENTS.md). The shared lip shapes and timed accents live in `hollis/poses.ts`.
- `odo.ts` selects the [shop lines](odo/AGENTS.md). Reserve the door remark (`browse3`) for pieces that need the largest delivery crate. Queue only the last item inspected and let Odo finish talking before an aside. Never take his hands away from work or a chess move.
- `speech.ts` plays a single local line through Effects and Master. A line belongs to the room where it began, including while it loads and through a chess follow-up. Changing the reply cancels pending fetches and fades the old voice. On leaving a finished chess game, keep the result and replace any pending rematch line with the farewell. Keep `chessFarewell` separate because `stepFarewell` silences door lines while the villager walks back from the board. `addressing` follows playback for the speaker’s glance and the pause in his work. The same decoded samples drive the speaker's model and portrait on the audio clock.
- `voiceRoom.ts` places the speaker’s head relative to the hero’s ears. The camera sets left and right, so zooming out leaves the distance alone. Direct sound stays full to 1.5 m and falls to a quarter at 7.5 m. The room’s short stereo reflections fade more slowly. Disconnect both paths on room change even when the recording has ended. `lab talk` checks rendered samples and `lab talk --voices odo` records a first-person comparison.

The music plays through a volume of its own and the master's (`musicOutput` in `core/audio.ts`, the pause menu's Music and Master sliders, #408), not straight to the speakers. The narrator goes through the master alone. Rebuild its chunks with `npm run music -- tour-chunks src/audio/tour/tour-voice.mp3`. Keep the timing JSON beside the fallback intact.

The rules across the game are the [root AGENTS.md](../../AGENTS.md); each directory under this one has an AGENTS.md of its own.
