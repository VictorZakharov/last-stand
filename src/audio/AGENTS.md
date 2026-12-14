# `src/audio`

The music (`music/`) and Brother Hollis's requested prerecorded lines (`hollis/`) are the exceptions to the game's procedural sound. Keep other effects synthesized with WebAudio (`core/audio.ts`).

- `hollis.ts` plays a single local line through Effects and Master. Changing the reply or leaving the encounter cancels pending fetches and fades the old voice. The same decoded samples drive the model and portrait on the audio clock. See [the script](hollis/AGENTS.md).

The music plays through a volume of its own and the master's (`musicOutput` in `core/audio.ts`, the pause menu's Music and Master sliders, #408), not straight to the speakers.

The rules across the game are the [root AGENTS.md](../../AGENTS.md); each directory under this one has an AGENTS.md of its own.
