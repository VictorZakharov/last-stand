# Highwarden voices

Rowan's opening and the later warnings and thanks use the same Sound voice.
The two-second pause in the loss take is deliberate. Use the original pitch and
pace, a 75 Hz high-pass and −20 to −22 LUFS after encoding. Measure both formats
including the short calls, which single-pass normalization can leave 10 dB low.
Leave a short lead and tail on each line.
The timing and script
are in `data/wagonSpeech.ts`, his thanks in `game/wagon.ts`, and the matching
mouth shapes in `world/castle/freightDriver.ts`. Keep the leading silence on each
take. The opening borrows Odo's shop recordings and their existing lip tracks.

The nine people in [castleLines.ts](../../data/castleLines.ts) share a timing file for greetings and answers.
Run `npm run lips -- make castle` and `npm run lips:test` after adding a take. Old captions describing the
blocked road and former rooms are silent where the new script has no matching recording.
Keep the display text as the script. [line.ts](line.ts) names a take from the speaker id and that exact caption,
including punctuation. Reordering the replies is safe. If the words change, record the new line and replace the old
pair. The card still works without audio. From the repository root, get the stem for a line with Node:

```sh
node --input-type=module -e "import { lineName } from './src/audio/castle/line.ts'; console.log(lineName('falconer', 'Needle remembers you. She has not decided how.'))"
```

The local reference performances were designed with Qwen3-TTS VoiceDesign 1.7B, seed 1547. Each speaker's
return greeting (`again`) is the reference to reuse. For a new line, decode that speaker's MP3 to 24 kHz
mono PCM WAV and use it with Original Chatterbox English (seed 1547, exaggeration 0.46, CFG 0.5, temperature
0.74, one continuous take). For Bram use exaggeration 0.32 and temperature 0.68. For Alder’s answers use
exaggeration 0.35. Listen against the greeting, especially for names, lost words and speed. Keep
models and intermediate WAVs outside the game.

| Speaker | Direction |
| --- | --- |
| castellan | Isolde Marrin, composed and commanding, dry welcome |
| chronicler | Perrin Ashdown, precise and amused by his own jokes |
| falconer | Wren Tallis, quiet, bright and protective |
| gardener | Alder Quince, slow and fond of his plants |
| gateSergeant | Joss Carrow, projecting across the yard, a little put out |
| housekeeper | Nell Harrow, bustling and fussing over the visitor |
| quartermaster | Bram Oakes, terse, deep and deadpan |
| smith | Maud Ferrier, confident and direct over the forge |
| stablehand | Tobin Reed, eager and easily flustered |

Encode both files from the same mono master at −18 LUFS. Use 24 kb/s Opus in WebM and a 24 kHz MP3
fallback at 64 kb/s (lower the rate for a longer line to keep it under 100 KiB). The browser fetches
the selected line on demand. A failed Opus decode switches dialogue to MP3 for the session. A failed
download or a cancelled reply does not. Run `npm run castle:test` for the request and cancellation checks.
