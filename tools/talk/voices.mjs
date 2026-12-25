// Local voice auditions. The same worker and text path the dev build uses, without a full village boot.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createServer } from 'vite';
import { launchBrowser, useLocalTemp } from '../lab/node/browser.mjs';
import { lowerPriority } from '../lab/node/priority.mjs';

const out = join(import.meta.dirname, 'out');
const base = 'https://huggingface.co/mesmertech/mesm-tts/resolve/40a3b2aa25ac9f1eea64b7ecb1da39891590820e/web/v3/';
const manifest = '012b5a14278003ef32255a89f1df6399ca5fa3260cfabc75fab196888d768e18';
const hash = bytes => createHash('sha256').update(bytes).digest('hex');

async function asset(file, digest) {
  const path = join(out, 'heart', file);
  try {
    const bytes = readFileSync(path);
    if (hash(bytes) === digest) return bytes;
    throw new Error('Unexpected local file ' + path);
  } catch (error) {
    if (error.code !== 'ENOENT' || !process.argv.includes('--setup')) throw error;
  }
  const response = await fetch(base + file, { signal: AbortSignal.timeout(20000) });
  if (!response.ok) throw new Error(file + ' HTTP ' + response.status);
  const bytes = Buffer.from(await response.arrayBuffer());
  if (hash(bytes) !== digest) throw new Error('Checksum mismatch for ' + file);
  mkdirSync(join(path, '..'), { recursive: true });
  writeFileSync(path, bytes, { flag: 'wx' });
  return bytes;
}

async function install() {
  const list = await asset('SHA256SUMS', manifest);
  for (const entry of list.toString().trim().split(/\r?\n/)) {
    const [digest, file] = entry.split(/\s+/);
    if (/^(engine\/|frontend\/|models\/v[34]\.pdn$|LICENSES.md$|paradee.mjs$)/.test(file)) await asset(file, digest);
  }
}

function save(model, result) {
  const file = join(out, 'odo-' + model + '.wav');
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'f32le', '-ar', String(result.rate), '-ac', '1', '-i', '-', '-ar', '24000', file],
    { input: Buffer.from(Float32Array.from(result.pcm).buffer), timeout: 5000 });
  console.log(file, (result.pcm.length / result.rate).toFixed(2), 's');
}

async function audition(page, model, words) {
  const result = await page.evaluate(async ({ model, words }) => {
    const { villageVoice } = await import('/src/dev/villageVoice.ts');
    const voice = villageVoice(model);
    const first = voice.say('odo', 'This should be interrupted.');
    const line = voice.say('odo', words);
    if (await first.samples !== null) throw new Error('Stale reply reached the player');
    const pcm = await line.samples;
    voice.stop();
    if (!pcm?.length || !pcm.every(Number.isFinite) || !pcm.some(x => Math.abs(x) > 0.05)) throw new Error('No usable speech');
    return { rate: line.rate, pcm: Array.from(pcm) };
  }, { model, words });
  save(model, result);
}

lowerPriority();
await install();
useLocalTemp(out);
const server = await createServer({ configFile: false, optimizeDeps: { noDiscovery: true },
  cacheDir: join(out, 'voice-vite'), logLevel: 'error',
  server: { host: '127.0.0.1', port: 5293, hmr: false, watch: null, preTransformRequests: false } });
await server.listen();
const words = process.argv.slice(2).filter(x => !x.startsWith('--')).join(' ') || 'Gear for gear. What will it be?';
const address = server.resolvedUrls.local[0];
const timer = setTimeout(() => { console.error('Voice audition timed out'); process.exit(1); }, 35000);
try {
  if (process.argv.includes('--node')) {
    const { loadParadee } = await import('./out/heart/paradee.mjs');
    const { delivery } = await import('../../src/dev/villageVoice.ts');
    for (const model of ['v4', 'v3']) {
      const engine = await loadParadee({ model, base: address + 'tools/talk/out/heart/' });
      const pcm = await engine.synth(words, { speed: delivery.odo.speed });
      save(model, { pcm, rate: Math.round(engine.sampleRate * delivery.odo.pitch) });
    }
  } else {
    console.log('Starting browser');
    const browser = await launchBrowser();
    try {
      console.log('Opening audition');
      const page = await browser.newPage();
      page.on('console', msg => console.log(msg.text()));
      page.on('pageerror', e => console.error(e.message));
      await page.route('**/audition.html', route => route.fulfill({ contentType: 'text/html', body: '<title>Voices</title>' }));
      await page.goto(address + 'audition.html', { timeout: 10000 });
      const timeout = setTimeout(() => void page.close(), 20000);
      try {
        for (const model of ['v4', 'v3']) await audition(page, model, words);
      } finally { clearTimeout(timeout); }
    } finally { await browser.close(); }
  }
} finally { clearTimeout(timer); await server.close(); }
