// Run from any checkout. Only the local Voicebox server sees samples and dialogue.
import { mkdirSync, writeFileSync } from 'node:fs';
import { setTimeout as wait } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { lowerPriority } from '../lab/node/priority.mjs';
const recipe = {
  "voicebox": "0.7.3",
  "engine": "qwen",
  "model": "Qwen/Qwen3-TTS-12Hz-1.7B-Base",
  "revision": "fd4b254389122332181a7c3db7f27e918eec64e3",
  "language": "en",
  "seed": 1547,
  "normalize": true,
  "modelSize": "1.7B"
};

lowerPriority();
const server = 'http://127.0.0.1:17493';
const out = new URL('./out/', import.meta.url);

async function request(path, body, retries = 2) {
  const form = body instanceof FormData;
  const response = await fetch(server + path, {
    redirect: 'error',
    signal: AbortSignal.timeout(form ? 60000 : 15000),
    method: body ? 'POST' : 'GET',
    headers: form ? {} : { 'Content-Type': 'application/json' },
    body: form ? body : JSON.stringify(body),
  }).catch(async error => {
    // A shared backend can drop a pooled socket between polls. Never resubmit a generation.
    if (body || !retries || !['ECONNRESET', 'UND_ERR_SOCKET'].includes(error.cause?.code)) throw error;
    await wait(500);
    return request(path, undefined, retries - 1);
  });
  if (!response.ok) throw new Error(path + ' ' + response.status + ' ' + await response.text());
  return response;
}

/** Talk to the local Voicebox backend. */
export async function api(path, body) {
  return (await request(path, body)).json();
}

/** Reuse only a matching, single-sample profile. */
export async function setup(voice, wav) {
  const matches = (await api('/profiles')).filter(p => p.name === voice.name);
  let profile = matches[0];
  if (!profile) {
    profile = await api('/profiles', {
      name: voice.name, language: recipe.language, voice_type: 'cloned', default_engine: recipe.engine,
      description: 'Last Stand ' + voice.reference + ' SHA256 ' + voice.sha256,
    });
    const form = new FormData();
    form.set('file', new Blob([wav], { type: 'audio/wav' }), voice.id + '.wav');
    form.set('reference_text', voice.transcript);
    await api('/profiles/' + profile.id + '/samples', form);
  }
  const samples = await api('/profiles/' + profile.id + '/samples');
  const hash = profile.description?.match(/SHA256 ([a-f0-9]{64})/)?.[1];
  if (matches.length > 1 || profile.voice_type !== 'cloned' || (hash && hash !== voice.sha256) ||
      samples.length !== 1 ||
      samples[0].reference_text !== voice.transcript) {
    throw new Error('Check and rename the conflicting or incomplete Voicebox profile before retrying ' + voice.name);
  }
  console.log('Ready', profile.name);
  return profile.id;
}

/** Generate one take with the recipe settings or design an original reference. */
export async function render(voice, profile, text, options = {}) {
  const engine = options.design ? 'qwen_voice_design' : recipe.engine;
  const model = options.design ? recipe.model.replace('-Base', '-VoiceDesign') : recipe.model;
  const { models } = await api('/models/status');
  if (!models.some(m => m.hf_repo_id === model && m.downloaded && m.available)) {
    throw new Error('Download and enable ' + model + ' in Voicebox first.');
  }
  mkdirSync(out, { recursive: true });
  const job = await api('/generate', {
    profile_id: profile, text, engine, model_size: recipe.modelSize, language: recipe.language,
    normalize: recipe.normalize, seed: recipe.seed, require_downloaded: true,
  });
  console.log('Rendering', job.id);
  const deadline = Date.now() + 110000;
  let pending = true;
  try {
    while (Date.now() < deadline) {
      await wait(700);
      const state = await api('/history/' + job.id);
      if (state.status === 'completed') {
        pending = false;
        const wav = Buffer.from(await (await request('/audio/' + job.id)).arrayBuffer());
        if (wav.toString('ascii', 8, 12) !== 'WAVE') throw new Error('Expected WAV audio');
        const file = options.file ?? new URL(voice.id + '-' + encodeURIComponent(job.id) + '.wav', out);
        writeFileSync(file, wav, { flag: 'wx' });
        console.log(fileURLToPath(file));
        return file;
      }
      if (state.error || ['failed', 'cancelled', 'error'].includes(state.status)) {
        pending = false;
        throw new Error(state.error || state.status);
      }
    }
    throw new Error('Voicebox timed out after 110 seconds');
  } catch (error) {
    if (pending) await request('/generate/' + job.id + '/cancel', {}).catch(console.error);
    throw error;
  }
}
