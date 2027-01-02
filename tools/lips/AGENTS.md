# `tools/lips`

The recordings' sounds in time (`README.md`): `lips.mjs` the command, `cli.ts` its verbs.

The rules across the game are the [root AGENTS.md](../../AGENTS.md), the tools' [tools/AGENTS.md](../AGENTS.md).

- How it hears: a recording is a cepstrum a hundredth of a second (`sound.ts`); its words are a path of sounds with
  every way of saying them and every pause (`path.ts`, `phones.ts`, `words.txt`); each sound is a few bells
  (`bells.ts`), learnt a speaker at a time, in a thread each (`speaker.ts`), round and round from a rough guess by
  loudness and hiss (`fit.ts`). `track.ts` writes what the game keeps, `kept.ts` puts it there.
- What a mouth does on each sound is Bulwark's (`SpokenLine` in its people module), as the game plays it: no shape is
  written here or in the game. `mouth.ts` asks it for a picture's curves and the tests.
- **`make` writes nothing whose times are wrong** (`proof.ts`): each voice's sounds moved to and fro against the
  recordings must agree best where they are (at most 20 ms off), the key's scene's words are held to where the voice's
  maker said they begin (60 ms in the middle; some of its times are 0.2 s off by the recording itself), and every
  sound put 100 ms late must be told.
- `make castle` times the named speakers whose exact captions have matching takes. It trains on that corpus alone
  so changing a line at Highwarden leaves the other villagers' mouths alone. `make` still fits the village.
- A click inside a word (the shutting of a "k") was once heard as a chuckle and cut the word in two: a laugh is looked
  for only between words (`chuckled` in `track.ts`). The tests count each track's words.
- `script.ts` and `scenes.ts` use WebM for dialogue timing and filmed speech. Both encodings share
  a mouth track and `kept.ts` checks both. The medallion scene streams in chunks, so use its whole MP3
  to fit that track. For a codec change alone, verify the decoded timing and keep the original mouth
  track when it still matches. Fitting every speaker again can move sounds on unchanged lines.
- `track.ts` starts rounding a short “oo” during the previous “y” in the same word. Waiting until the vowel
  left Hollis's lips flat on “you have” in `ruinsSeen`. Keep both ends of the word fixed.
- `words.txt` is sorted, British (an r only before a vowel), and holds only words the villagers say.
- The recordings are the owner's and Kenneth's: never send one to a service to be transcribed.
- `lines.ts` walks the conversation choices and writes one recording request per actor and caption.
  Keep `cast.ts` aligned with new street actor registrations. `npm run lips -- script` reads the actual castle duty
  lists and merchant names. The tool's type check includes the game for its profile and actor types.
- `record.mjs` deduplicates a role's uncovered replies into a local recording page. The recorder exports one
  WAV per caption with a timing manifest for `street.mjs`. Keep sheets and captures outside the game. Test
  the exported HTML with `node tools/lips/checkSheet.mjs path/to/guard.html` (fake input, no real microphone).
- `street.mjs` looks for quiet cuts between timestamped lines and levels each reply separately. Keep private
  session manifests and originals outside the asset tree. Run `script` again to find uncovered lines.
