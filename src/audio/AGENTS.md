# `src/audio`

The audio the game doesn't make as it plays: the music (`music/`), and the Trials' three sounds from Kenneth's own files (`sounds/`, round 23). Every other sound effect is synthesized with WebAudio (`core/audio.ts`), and no other audio file may be added unasked.

The music plays through a volume of its own and the master's (`musicOutput` in `core/audio.ts`, the pause menu's Music and Master sliders, #408), not straight to the speakers.

The rules across the game are the [root AGENTS.md](../../AGENTS.md); each directory under this one has an AGENTS.md of its own.
