# Cottage voices

These actors have synthetic English reference voices designed locally with Voicebox 0.7.3
and Qwen VoiceDesign 1.7B. Qwen TTS 1.7B Base uses one reference per resident to keep their
voice consistent. The generation workflow, including the reference transcript, lives in
[tools/voicebox](../../../tools/voicebox/README.md). Keep references and uncompressed takes local.

Each name matches a speaker, topic and zero-based line in `src/data/neighbourTalk.ts`.
Question and answer indices correspond across speakers. Each new line needs its matching
recording. Keep mono 24 kHz MP3, 48 kb/s, high-pass at 75 Hz, target −19 LUFS, 24 KiB maximum.
The game requests individual files at playback and still shows the caption offline.

Run `node tools/voicebox/households.mjs verify` for a local integrity check and
`npm run lab -- households --voices` to exercise asset URLs, decoding and articulation in game.
