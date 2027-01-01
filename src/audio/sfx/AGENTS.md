# `src/audio/sfx`

Recorded effects for skills, the Dove pavilion, the heroes' emotes and Wordwatch, the owner's own audio (Kenneth's, made for the game with ElevenLabs' sound
effects): the only sound effects that aren't made by `core/audio.ts`'s voices. Each is fetched and decoded the first
time a hero has its skill, a placed Dove pavilion first sounds or a hero reacts (`core/clips.ts`), never at the install (`scripts/pwa.ts` keeps both formats out of the
offline precache, `MUSIC`, and caches each as it's fetched), and its skill's procedural sound plays till it's in.

The rules across the game are the [root AGENTS.md](../../../AGENTS.md).

- Chess and Wordwatch share the same 17 hero recordings. The original generation IDs, cuts and fades are in
  [the Wordwatch recording notes](https://github.com/VictorZakharov/last-stand/blob/8fda89fa6ba940a174bd8fe6e0ff6bfffa9c0b59/src/audio/sfx/AGENTS.md).
  Keep the take order in `core/sounds/emotes.ts` aligned with the vowels in `entities/models/emoteSpeech.ts`.

- **Never edit a clip by hand.** Each is cut from the owner's file by `npm run music -- sfx` (a loop by `sfxloop`,
  which prints where it loops): the originals aren't committed (no binary asset is but what the game ships), and the
  cuts below make each again. Each listed MP3 is the fallback for a same-stem Opus WebM. Both commands
  write the pair. Give `Clip` the name without the `sfx-` prefix or extension. The original MP3s are mono
  at 44.1 kHz, LAME VBR quality 7 (about 60 kbps).
- **Levelled in the game, not in the file** (`GAIN` in the skill's sounds module): each clip's loudest half second
  within 1 dB of the game's own sound of its kind, read by `npm run lab -- sound <module>.<sound>` with the clips and
  with `--clips=false` (their stand-ins).
- **Moonleap's** (`core/sounds/moonleap.ts`, from the owner's 01 to 08 of 9, 04, 06 and 09 not given and left
  procedural), each cut from its onset with a short fade at its end, its tail of near silence cut:

  | Clip | From | Cut (s) | Length | Plays |
  | --- | --- | --- | --- | --- |
  | `sfx-moonleap-launch.mp3` | 01-launch, 4.0 s | 0.24 to 1.10, fade 0.35 | 0.86 s | as she springs |
  | `sfx-moonleap-float.mp3` | 02-float, 4.0 s | `sfxloop` 0 to 4, crossfade 0.4; loop 0.5 to 4.1 | 4.6 s | looped while aloft |
  | `sfx-moonleap-landing.mp3` | 03-landing, 4.0 s | 0.08 to 1.30, fade 0.4 | 1.22 s | as she lands |
  | `sfx-moonleap-loose.mp3` | 05-loose, 2.0 s | 0.33 to 0.95, fade 0.2 | 0.62 s | each moon arrow, ±4% pitch |
  | `sfx-moonleap-mark.mp3` | 07-mark, 1.0 s | 0.70 to 1.00, fade 0.06 | 0.30 s | the mark on a new head |
  | `sfx-moonleap-headshot.mp3` | 08-headshot, 3.0 s | 2.039 to 2.64, fade 0.2 | 0.60 s | on the headshot's frame |

  For the float's WebM, rebuild the half-second pads from the existing loop with `loopClip` at 48 kHz,
  0.5 to 4.1 s and zero extra crossfade. Transcoding the MP3's pads as-is failed the seam check at
  −16.9 dB. Repeating the decoded body at the ends kept the join below −26 dB at all three delays.

  The headshot is cut at its impact (the original's 2.03 s of hiss and silence before it gone), so its first loud
  sample is 2 ms in and it sounds on the frame the hit is dealt (`lab moonleap`, within a frame; its canary plays it
  120 ms late). The launch's 4.4 kHz whistle carried into the float through the hall, 20.8 dB over the noise
  in `lab sound moonleap`. Filtering the float left the peak unchanged. Put the narrow notch on the launch
  before its hall send. The landing is 98% under 150 Hz, which a phone's or a laptop's speaker hardly plays.

- Dove pavilion (`core/sounds/dove.ts`), two ElevenLabs Sound Effects v3 takes for the Homestead.
  `npm run music -- sfx` cuts coo (2.4 s) from 0.10 to 2.25, fade 0.14, and flutter (1.24 s)
  from 0.08 to 1.23, fade 0.15. Check the close mix with `lab sound pavilion`. The room fades it with distance.
- Emotes (`core/sounds/emotes.ts`), ElevenLabs Sound Effects v3. The first three solo cheers
  play in order. The sender supplies the take so a late joiner hears the same one.
  Alternate two handclaps on palm contact. Think cycles through four hums as the hand reaches the chin.
  Nod alternates takes 2 and 4. Shake cycles all four takes. Check with `lab sound answers`.
  Wave alternates Hello takes 2 and 3. Keep the greeting and cheer vowel times in `emoteSpeech.ts` aligned to the cuts below.
  Check with `lab sound greetings` and `lab wordwatchhome`.
  The sleeve uses WebAudio. Check the mix with `lab sound reactions`.

  | Clip | Generation | Cut (s) | Fade (s) |
  | --- | --- | --- | --- |
  | `sfx-emote-cheer.mp3` | HfSCeLdnFqcDWHkNSPIr | 0.035 to 1.35 | 0.15 |
  | `sfx-emote-whoop.mp3` | KmXYj0KAl4OkdlTBthWx | 0 to 1.34 | 0.14 |
  | `sfx-emote-hurrah.mp3` | VP5gDYIOWiDXp2C1bCNu | 0.005 to 1.46 | 0.12 |
  | `sfx-emote-clap.mp3` | JwZEr34TrJOWfYXwN05X | 0 to 0.24 | 0.07 |
  | `sfx-emote-clap-soft.mp3` | GEjINSzF1E5uq8R3OLOD | 0.016 to 0.27 | 0.075 |
  | `sfx-emote-hello-2.mp3` | 2YmhUApdimc4kiPUGpju | 0.21 to 1.30 | 0.12 |
  | `sfx-emote-hello-3.mp3` | DppWogdx03u7x68j4gmd | 0.365 to 1.315 | 0.11 |
  | `sfx-emote-think-1.mp3` | Hllo7pdBnkGPcIe6G6k5 | 0.09 to 1.29 | 0.12 |
  | `sfx-emote-think-2.mp3` | 07P2CZAnYvRELBXA74nh | 0.095 to 1.33 | 0.15 |
  | `sfx-emote-think-3.mp3` | bphxvP1HyBDPYfSQ0jL4 | 0.13 to 1.45 | 0.12 |
  | `sfx-emote-think-4.mp3` | 47TiOGRL653C1vQmOvfe | 0.105 to 1.47 | 0.12 |
  | `sfx-emote-nod-2.mp3` | 3OFaER8ZX43j5BA3buDb | 0.065 to 1.15 | 0.1 |
  | `sfx-emote-nod-4.mp3` | sHcSIegWWjE9Xn1Fp8o2 | 0.05 to 1.26 | 0.12 |
  | `sfx-emote-shake-1.mp3` | oOnd4nl59wuYmZUZKVUB | 0.105 to 1.245 | 0.12 |
  | `sfx-emote-shake-2.mp3` | gXNqa7s40dZJ13oadt1f | 0.055 to 0.745 | 0.1 |
  | `sfx-emote-shake-3.mp3` | HNx7VY1Wk5InqqfSY0O4 | 0.09 to 1.36 | 0.11 |
  | `sfx-emote-shake-4.mp3` | sQIGIKGlXoJzkuEPKNmw | 0.055 to 1.34 | 0.12 |

- Wordwatch (`core/sounds/wordwatch.ts`), ElevenLabs Sound Effects v3. Load all five on a deal.
  A correct guess plays the single cut note twice at a rising fifth. A miss plays the descending pair.

  | Clip | Generation | Cut (s) | Fade (s) |
  | --- | --- | --- | --- |
  | `sfx-wordwatch-flip.mp3` | 3UF73y2z5OgQMDTKZZgc | 0.047 to 0.418 | 0.08 |
  | `sfx-wordwatch-hover.mp3` | Ba3xPE90aOiIWldfwqGB | 0.072 to 0.224 | 0.045 |
  | `sfx-wordwatch-note.mp3` | 7E5GakydCBuZH09rAE5U | 0.058 to 0.224 | 0.05 |
  | `sfx-wordwatch-pick.mp3` | j620SjPX6SqJS2QrRMkH | 0.072 to 0.19 | 0.03 |
  | `sfx-wordwatch-wrong.mp3` | 7o3WGv54ZlHnmu1S6flY | 0 to 0.748 | 0.12 |
