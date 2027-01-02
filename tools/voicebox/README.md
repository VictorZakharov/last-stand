# Village dialogue with Chatterbox English

Use one local [Chatterbox English model](https://huggingface.co/ResembleAI/chatterbox)
for all three villagers. The game still plays recorded MP3s. Players need no server.
The folder and command keep their old names so existing instructions still point here.
Those three voices no longer need Voicebox or Qwen profiles. Leave any old takes alone.

## First run for Ken or his agent

1. In the Last Stand checkout, use Node 24 with FFmpeg on PATH.
   Run `node tools/voicebox/voicebox.mjs check`. This works offline, without a server.
   It verifies the MP3s and prints the filenames the server will receive.
2. Use [Chatterbox TTS Server](https://github.com/devnen/Chatterbox-TTS-Server/tree/915ae289340e10c6047f27f47e22eae9bf350c32)
   on `127.0.0.1:8004`. Select **Original Chatterbox** in its settings and reload the model.
   The client rejects Turbo and Multilingual. If you already have the server, skip the installation below.
3. Run the verification and generation commands below from Last Stand. Keep the server open
   while generating. Only the local server receives the reference WAVs and dialogue.

### Installing the server with Docker

Keep the server checkout, Docker storage and model cache on a drive with room for several GB
each. On Windows, check Docker Desktop's disk image location before building.
Use a separate working directory outside the game. The example uses the upstream NVIDIA
CUDA 12.8 build for a compatible GPU with Docker GPU access. For CPU, use `Dockerfile.cpu`
and omit `--gpus all`. CPU renders can exceed the client's timeout.

```sh
git clone https://github.com/devnen/Chatterbox-TTS-Server.git
cd Chatterbox-TTS-Server
git checkout --detach 915ae289340e10c6047f27f47e22eae9bf350c32
```

In this fresh server checkout, change `model.repo_id` in `config.yaml` from
`chatterbox-turbo` to `chatterbox` before building. Keep the container's internal host
`0.0.0.0` and publish the port on loopback only. For a native server set the host to
`127.0.0.1` instead. Keep public sharing disabled.

The first command checks the Dockerfile and base image metadata only. The next two
build and start the actual service. Older Docker versions may lack `--check`.

```sh
docker build --check -f Dockerfile.cu128 -t last-stand-chatterbox .
docker build -f Dockerfile.cu128 -t last-stand-chatterbox .
docker run --rm --name ls-voices --gpus all -p 127.0.0.1:8004:8004 -v ls-models:/app/hf_cache -v ls-refs:/app/reference_audio last-stand-chatterbox
```

The first start downloads the model. Wait for [model info](http://127.0.0.1:8004/api/model-info)
to show `"loaded": true` and `"type": "original"`. In a second terminal, return to the game
checkout. Stop your container with `docker stop ls-voices` when finished. The named volumes
keep model files and reference clips between runs.

## Generate dialogue

```sh
node tools/voicebox/voicebox.mjs setup
node tools/voicebox/voicebox.mjs say bertram "Mind the foam! There's ale under there, I promise."
node tools/voicebox/voicebox.mjs say hollis "We'll put a bookmark there, shall we?"
node tools/voicebox/voicebox.mjs say odo "Gear for gear! What will it be?"
```

Replace the quoted words with the new line. `setup` prepares all voices or just one
(`setup odo`). Each `say` also prepares its speaker. The server reuses identical references
by filename. Each take prints its own WAV path under `tools/voicebox/out/`. No manual JSON
import, transcript, speaker ID from another machine or training step is needed.

Run one short line at a time. The helper requests a single continuous performance.
If a request times out after 110 seconds, check the server log before retrying.
The server may still be rendering after the client disconnects.

## Selected takes

[The recipe](village-voices.json) uses seed `1547`. Filenames below are relative to each
speaker's directory under `src/audio/`. Use the comparison clip to judge the same words.
It is never sent to the model.

| Character | Reference | Comparison | Exaggeration | CFG weight | Temperature |
| --- | --- | --- | ---: | ---: | ---: |
| Bertram | `bitter1.mp3` | `ale2.mp3` | 0.50 | 0.50 | 0.80 |
| Hollis | `hunt.mp3` | `resign.mp3` | 0.50 | 0.50 | 0.80 |
| Odo | `self.mp3` | `start.mp3` | 0.62 | 0.55 | 0.72 |

Bertram's reference sets up a joke. Hollis uses a library story. His recipe sets
`tempo` to 0.8 so FFmpeg slows the finished line by 20% while preserving pitch.
The reference stays at its recorded speed. Omit `tempo` for normal speed.
Odo's introduction
gives him the confident sales pitch. Keep the exclamation mark after the second “gear”
for his audition. If a line feels flat, try a reference with the right delivery, then
adjust one setting at a time. Listen for changes in accent, extra syllables and lost words.

The auditions used Chatterbox 0.1.7 and [these model weights](https://huggingface.co/ResembleAI/chatterbox/tree/5bb1f6ee58e50c3b8d408bc82a6d3740c2db6e18).
The server controls its own dependencies and downloads. The client checks the loaded model
type. The revision in the recipe records provenance. Hardware and server versions can change a take.

### Is it his voice?

```sh
node tools/voicebox/alike.ts odo tools/voicebox/out/odo-take.wav src/audio/forge/odo1.mp3
```

It reads each take's timbre against every recording the villagers have, and says how far it stands from the speaker's own,
its pitch, its length and its loudness. `NOT HIS` means further off than 19 in 20 of his own recordings.
Listen for the words and the delivery yourself.

## Clone another character

1. Pick a clean, single-speaker recording with permission to clone the voice and publish
   the reference. Start with 4–10 seconds in the intended mood. Avoid music, echo and
   overlapping dialogue. Keep another line aside for comparison.
2. Follow the [audio rules](../../src/audio/AGENTS.md) for an approved MP3 under
   `src/audio/<speaker>/<clip>.mp3`. Use lowercase letters for the folder and speaker ID,
   and letters, digits, underscores or hyphens for the filename stem.
3. From the game root, hash the final MP3. Substitute the real path in this PowerShell command.

```powershell
(Get-FileHash -Algorithm SHA256 -LiteralPath 'src/audio/mira/greeting.mp3').Hash.ToLowerInvariant()
```

4. Copy Odo's object inside `voices` in the recipe, separating entries with a comma.
   Set a unique `id`, the repo-relative `reference` with forward slashes and the lowercase
   `sha256` from step 3. Start with `exaggeration` and `cfg_weight` at 0.5 and `temperature` at 0.8.
   Omit `prepare` on new recordings. Bertram and Hollis alone use it to recreate the
   exact earlier reference samples. Its start and exclusive end are sample indices at
   24 kHz, offset is in signed 16-bit PCM units, and pad is silence in samples on each side.
5. Replace `mira` and the example text below. Compare the result against the held-out line.

```sh
node tools/voicebox/voicebox.mjs check mira
node tools/voicebox/voicebox.mjs setup mira
node tools/voicebox/voicebox.mjs say mira "Will you be staying for supper?"
```

When changing an existing reference, review the checksum and any preparation settings together.
Run `node --test tools/voicebox/test/chatterbox.test.mjs` to verify the three selected recipes
and the server requests offline. Keep model files, generated takes and server data out of Git.
For an approved in-game line, follow the character's encoding and pose timing notes and check
the performance in game.

## Cottage residents

This separate workflow still uses Voicebox 0.7.3 on `127.0.0.1:17493` for the eight cottage voices.
The two residents of each work cottage use original synthetic voices. Install Qwen TTS 1.7B
VoiceDesign as well as Base for the first step. Keep both models, the local profiles,
the reference audio and the full-resolution takes on the production machine.

1. Run `node tools/voicebox/households.mjs check` to check the 52 distinct lines per resident.
2. Run `node tools/voicebox/households.mjs design` once. Listen to each reference WAV in
   `out/` and check it against the transcript before registering it.
3. Run `node tools/voicebox/households.mjs record mara 1` for one test line, then
   `node tools/voicebox/households.mjs record` for the cast. The recording step registers
   the reference automatically. A second run skips existing takes with the same profile and words.
   Each request has its own 110 second deadline. Budget several hours for the full cast.
4. With the same local server, run `node tools/voicebox/households.mjs pack` to convert current
   takes to mono Opus and MP3 in `src/audio/neighbours/`. Listen before shipping. Each command can take
   a resident's lowercase name after the action to work on that voice alone.
5. Run `node tools/voicebox/households.mjs verify` to decode each clip and check for missing,
   duplicate or oversized files. This needs only FFmpeg and the checkout.
6. For the existing cast, `node tools/voicebox/households.mjs pair all <master-folder>` adds
   Opus from the local WAVs. It first reproduces each fallback byte for byte to verify the take.
   Use `pair watch <master-folder>` and `verify watch` for the tower voices.
