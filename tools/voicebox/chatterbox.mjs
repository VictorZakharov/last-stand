import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import recipe from './village-voices.json' with { type: 'json' };

const server = 'http://127.0.0.1:8004';

function digest(bytes) {
  return createHash('sha256').update(bytes).digest('hex');
}

// Two chosen takes used samples already trimmed, centered and padded by Voicebox.
// Recreate those PCM samples from the originals without exporting another audio asset.
function filters(prepare) {
  const chain = ['aformat=sample_fmts=s16:sample_rates=24000:channel_layouts=mono'];
  if (prepare) {
    const { start, end, offset, pad } = prepare;
    if (![start, end, offset, pad].every(Number.isSafeInteger) ||
        start < 0 || end <= start || Math.abs(offset) > 32767 || pad < 0 || pad > 24000) {
      throw new Error('Invalid reference preparation');
    }
    chain.push('atrim=start_sample=' + start + ':end_sample=' + end,
      'aeval=val(0)+' + offset + '/32768', 'adelay=' + pad + 'S', 'apad=pad_len=' + pad);
  }
  return chain.join(',');
}

function convert(source, filter, input) {
  const wav = execFileSync('ffmpeg', [
    '-v', 'error', '-nostdin', '-i', source, '-af', filter,
    '-c:a', 'pcm_s16le', '-bitexact', '-f', 'wav', 'pipe:1',
  ], { input, timeout: 10000, maxBuffer: 4000000 });
  // FFmpeg leaves both lengths unknown on a pipe. Bitexact PCM has a 44-byte header.
  if (wav.length <= 44 || wav.toString('ascii', 36, 40) !== 'data') throw new Error('Unexpected WAV header');
  wav.writeUInt32LE(wav.length - 8, 4);
  wav.writeUInt32LE(wav.length - 44, 40);
  return wav;
}

/** Check the source and decode a seekable MP3 so FFmpeg respects encoder padding. */
export function reference(voice) {
  if (!/^[a-z]+$/.test(voice.id) || !/^src\/audio\/[a-z]+\/[\w-]+\.mp3$/.test(voice.reference)) {
    throw new Error('Invalid reference path for ' + voice.id);
  }
  const source = new URL('../../' + voice.reference, import.meta.url);
  if (digest(readFileSync(source)) !== voice.sha256) {
    throw new Error('Reference changed. Review the recording and settings for ' + voice.reference);
  }
  const wav = convert(fileURLToPath(source), filters(voice.prepare));
  return { wav, name: 'laststand-' + voice.id + '-' + digest(wav.subarray(44)).slice(0, 16) + '.wav' };
}

async function request(path, body) {
  const response = await fetch(server + path, {
    redirect: 'error',
    signal: AbortSignal.timeout(path === '/tts' ? 110000 : 15000),
    method: body ? 'POST' : 'GET',
    headers: typeof body === 'string' ? { 'Content-Type': 'application/json' } : {},
    body,
  });
  if (!response.ok) throw new Error(path + ' ' + response.status + ' ' + await response.text());
  return response;
}

/** Refuse Turbo and Multilingual before sharing any samples with the local server. */
export async function checkModel() {
  const info = await (await request('/api/model-info')).json();
  if (!info.loaded || info.type !== 'original') {
    throw new Error('Load Original Chatterbox English in Chatterbox TTS Server on ' + server);
  }
}

/** The server skips duplicate filenames. A different waveform always gets a new name. */
export async function setup({ wav, name }) {
  const form = new FormData();
  form.set('files', new Blob([wav], { type: 'audio/wav' }), name);
  const result = await (await request('/upload_reference', form)).json();
  if (!result.uploaded_files?.includes(name)) throw new Error('Server rejected ' + name);
}

/** Render one continuous take with the selected character settings. */
export async function render(voice, name, text) {
  const tempo = voice.tempo ?? 1;
  if (!Number.isFinite(tempo) || tempo < 0.5 || tempo > 2) throw new Error('Invalid voice tempo');
  const response = await request('/tts', JSON.stringify({
    voice_mode: 'clone', reference_audio_filename: name, text, seed: recipe.seed,
    exaggeration: voice.exaggeration, cfg_weight: voice.cfg_weight, temperature: voice.temperature,
    language: 'en', speed_factor: 1, output_format: 'wav', split_text: false, stream: false,
  }));
  const wav = Buffer.from(await response.arrayBuffer());
  if (wav.length <= 44 || wav.toString('ascii', 0, 4) !== 'RIFF' || wav.toString('ascii', 8, 12) !== 'WAVE') {
    throw new Error('Expected a WAV from Chatterbox');
  }
  // Keep the pitch and avoid server-specific resampling for speed changes.
  return tempo === 1 ? wav : convert('pipe:0', 'atempo=' + tempo, wav);
}
