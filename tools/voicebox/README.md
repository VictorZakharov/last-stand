# Village dialogue in Voicebox

Use this offline production tool to audition a written line as Bertram, Brother Hollis or Odo.
The cottage residents have a separate production script below. Players download only the lines they hear.

## First run for Ken or his agent

1. From the repository root, use Node 24 and put FFmpeg on PATH. Run
   `node tools/voicebox/voicebox.mjs check`. This verifies the reference MP3 hashes and decodes
   each clip in memory, even if Voicebox isn't installed.
2. Install [Voicebox 0.7.3](https://github.com/jamiepine/voicebox/releases/tag/v0.7.3)
   for the host OS and start it. See the [installation guide](https://docs.voicebox.sh/overview/installation).
   Use a local backend on `127.0.0.1:17493`. Pick a drive with space for the model, cache and
   backend before downloading. Enable CUDA on a supported NVIDIA machine.
3. In Models, download **Qwen TTS 1.7B** (engine `qwen`, Base for cloning).
   Allow about 4.6 GB for the model alone. VoiceDesign and CustomVoice serve different purposes.
   With the server running, an agent can instead request the same download once using PowerShell.

```powershell
$base = 'http://127.0.0.1:17493'
Invoke-RestMethod "$base/health"
$models = (Invoke-RestMethod "$base/models/status").models
$model = $models | Where-Object model_name -eq 'qwen-tts-1.7B'
if ($model -and !$model.downloaded -and !$model.downloading) {
  Invoke-RestMethod "$base/models/download" -Method Post -ContentType application/json -Body '{"model_name":"qwen-tts-1.7B"}'
}
```

Repeat the models query until `downloaded` and `available` are true. For a standalone server,
set `VOICEBOX_MODELS_DIR` and `HF_HUB_CACHE` to the same absolute models folder before launch.
Set `HF_HOME`, `TEMP` and `TMP` on the same roomy drive. Start the installed backend with
`--host 127.0.0.1 --port 17493 --data-dir <absolute-data-folder>`. Use only one backend.
After downloading, the tested server also runs with `HF_HUB_OFFLINE=1` and `TRANSFORMERS_OFFLINE=1`.

## Cottage residents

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
   takes to mono MP3s in `src/audio/neighbours/`. Listen before shipping. Each command can take
   a resident's lowercase name after the action to work on that voice alone.
5. Run `node tools/voicebox/households.mjs verify` to decode each clip and check for missing,
   duplicate or oversized files. This needs only FFmpeg and the checkout.

## Build profiles and speak

Run these commands from the repo root. Setup prepares every profile in the recipe. For one voice,
`say` also handles setup on its own. Pass the entire new line as one quoted argument.

```sh
node tools/voicebox/voicebox.mjs setup
node tools/voicebox/voicebox.mjs say bertram "Mind the foam! There's ale under there, I promise."
node tools/voicebox/voicebox.mjs say hollis "We'll put a bookmark there, shall we?"
node tools/voicebox/voicebox.mjs say odo "Gear for gear. What will it be?"
```

Run one short line at a time. The first can take a minute to load the model.
The helper requests cancellation after 110 seconds of polling. If interrupted, check Voicebox
history for an active job before retrying. Stop a standalone server you started when done.

Each successful take prints the path of a new WAV under `tools/voicebox/out/`.
Listen there or in Voicebox history. Adjust punctuation for pauses and spell tricky names
phonetically in the spoken text if needed. Leave the reference transcript verbatim.
The MP3s below let you compare the same words without feeding the test line to the synthesizer.

| Speaker | Reference in src/audio | Original for comparison in src/audio |
| --- | --- | --- |
| Bertram | `bertram/house2.mp3` | `bertram/ale2.mp3` |
| Brother Hollis | `hollis/hunt.mp3` | `hollis/resign.mp3` |
| Odo | `odo/village.mp3` | `odo/start.mp3` |

## Clone another character

1. Choose an English recording you have permission to use for voice cloning. Start with
   roughly 6–12 seconds of clean speech in the character's usual accent and delivery.
   Listen for music, sound effects, echo or a second speaker and choose a cleaner take if
   you hear any. Save a different line for comparison.
2. Use an approved MP3 at `src/audio/<speaker>/<clip>.mp3`. The folder accepts lowercase
   letters only. The filename stem accepts letters, digits, underscores and hyphens.
   For a new asset, check the [audio rules](../../src/audio/AGENTS.md) and permission
   to publish the recording before committing it.
3. From the repo root, replace the example path below with the actual MP3 path. Hash the
   final MP3 before Voicebox converts it. PowerShell prints the lowercase SHA-256 digest.

```powershell
(Get-FileHash -Algorithm SHA256 -LiteralPath 'src/audio/mira/greeting.mp3').Hash.ToLowerInvariant()
```

4. In [village-voices.json](village-voices.json), copy one object inside `voices`.
   Separate adjacent objects with a comma. Change all five fields and leave the shared
   generation settings alone.

| Field | What to enter |
| --- | --- |
| `id` | A unique command-line name using lowercase letters only, such as `mira` |
| `name` | A unique local Voicebox profile name, such as `Mira - Greeting reference` |
| `reference` | The same repo-relative MP3 path you hashed, using forward slashes |
| `sha256` | The 64 lowercase hexadecimal characters from the command |
| `transcript` | Exactly what the speaker says in the reference, including repeats and contractions. Punctuate the pauses you hear. |

5. Replace `mira` below with the new ID. Run `check` offline first. Then start Voicebox,
   run `setup` for that speaker and use `say` with the words from the separate comparison line.

```sh
node tools/voicebox/voicebox.mjs check mira
node tools/voicebox/voicebox.mjs setup mira
node tools/voicebox/voicebox.mjs say mira "Will you be staying for supper?"
```

Compare the generated WAV with the second recording for accent, pace, emphasis and missing
words. If the voice sounds wrong, check the transcript against the reference first. If you
switch clips, update the path, hash and transcript together and use a fresh profile name.

## What travels with the checkout

[The recipe](village-voices.json) points to Ken's ElevenLabs recordings and stores their
transcripts, checksums and generation settings. The helper reads it directly. There is no
JSON import step in the app. A profile pairs a mono 24 kHz PCM16 WAV with its transcript.
Qwen uses that pair at generation time without training new weights. The profile ID, sample
copy, model and generated history stay on each machine. Use the recordings only within the
rights granted for the project.

The recipe records the [tested model snapshot](https://huggingface.co/Qwen/Qwen3-TTS-12Hz-1.7B-Base/tree/fd4b254389122332181a7c3db7f27e918eec64e3).
The helper checks the installed model ID, without enforcing the snapshot. Even with the same
seed, versions and hardware can change the delivery.

Setup reuses a matching cloned profile by name, single transcript and source hash when recorded.
It cannot verify the audio in a manually edited profile. If the reference changes, review the
hash and words together and give the new recipe a fresh profile name. If setup stopped during
upload or a name collides, inspect and rename the local profile in Voicebox, then rerun setup.
The helper never deletes profiles.

Keep takes and exports out of Git. To ship an approved line, follow the speaker's
[recording instructions](../../src/audio/AGENTS.md) and the notes in their audio folder for
encoding, dialogue text and pose timing. Check the performance against the new audio in game.
