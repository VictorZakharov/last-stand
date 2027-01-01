// Design each voice once. Keep the reference, its transcript and all the raw takes local.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { api, render, setup } from './cottageVoicebox.mjs';
import { SAYINGS } from '../../src/data/neighbourTalk.ts';

import { WATCH } from '../../src/data/watchLines.ts';

// The same local studio and recording setup as the cottages. Run design before record.
const watch = process.argv[3] === 'watch';
const pages = watch ? Object.fromEntries(Object.entries(WATCH).map(([id, w]) =>
  [id, { hello: [w.hello], again: [w.again], ask: w.asks.map(pair => pair[1]) }])) : SAYINGS;
const cast = watch ? {
  eastWatch: 'Measured English male watch captain in his late forties, deep, composed, slightly dry wit.',
  northWatch: 'Friendly adult Welsh man in his thirties. Warm expressive clear tenor, eager to tell a tale.',
  southWatch: 'Older man from Yorkshire in his seventies, mellow slightly gravelly bass, gently amused.',
  westWatch: 'Young English man of twenty, light natural voice, quick bright delivery, a little nervous.',
} : {
  mara: 'Warm middle-aged woman, northern English vowels, textured low alto, dry humour, measured and clear.',
  pip: 'A lively little English boy of nine with a high, light, boyish voice, eager and quick, full of curiosity.',
  fenn: 'Gentle English gentleman in his sixties, mellow gravelly bass, unhurried country lilt, amused.',
  ena: 'Cheerful young adult woman from rural Ireland, bright clear soprano, lilting, open and friendly.',
  nessa: 'Stern woman around forty, low resonant Scottish voice, precise, brisk and slightly impatient.',
  bram: 'English man in his twenties, light tenor, quick and softly spoken with an occasional mischievous smile.',
  orrin: 'Broad-voiced Welsh man in his forties, strong baritone, earthy, firm and plain spoken.',
  lark: 'A girl about ten with a light high British voice, quiet and thoughtful, a little shy but happy.',
};
const transcript = 'I heard a splash, and there it was, a little boat caught in the reeds!';
const folder = new URL('./out/', import.meta.url);
const dest = new URL(watch ? '../../src/audio/watch/' : '../../src/audio/neighbours/', import.meta.url);
const maximum = watch ? 75264 : 24576;
const reference = id => new URL(id + '-reference.wav', folder);

async function design(id) {
  const file = reference(id);
  if (existsSync(file)) return;
  const name = 'Last Stand - ' + id + ' studio';
  const prompt = cast[id] + ' Natural conversational speech in English. Clean dry studio recording.';
  const profile = (await api('/profiles')).find(item => item.name === name) ?? await api('/profiles', {
    name, voice_type: 'designed', design_prompt: prompt, default_engine: 'qwen_voice_design', language: 'en',
  });
  if (profile.design_prompt !== prompt) throw new Error('Review the design of ' + name);
  await render({ id }, profile.id, transcript, { design: true, file });
}

async function register(id) {
  const wav = readFileSync(reference(id));
  const sha256 = createHash('sha256').update(wav).digest('hex');
  const voice = { id, name: 'Last Stand - ' + id + ' ' + sha256.slice(0, 10), reference: id, transcript, sha256 };
  return setup(voice, wav);
}

// Resume after interruption without reusing a take for revised words.
async function record(id, limit, pack) {
  const profile = await register(id);
  let count = 0;
  for (const [topic, lines] of Object.entries(pages[id])) {
    for (const [index, text] of lines.entries()) {
      const hash = createHash('sha256').update(profile + text).digest('hex').slice(0, 12);
      const file = new URL([id, topic, index, hash].join('-') + '.wav', folder);
      if (pack) {
        if (existsSync(file)) encode(file, id + '-' + topic + index);
        else console.log('Missing', id, topic, index);
        continue;
      }
      if (existsSync(file)) continue;
      if (count >= limit) return;
      console.log(new Date().toISOString(), id, topic, index);
      await render({ id }, profile, text, { file });
      count++;
    }
  }
}

function encode(file, name) {
  mkdirSync(dest, { recursive: true });
  const mp3 = new URL(name + '.mp3', dest);
  if (existsSync(mp3) && statSync(mp3).mtimeMs > statSync(file).mtimeMs) return;
  const data = execFileSync('ffmpeg', [
    '-nostdin', '-loglevel', 'error', '-i', fileURLToPath(file), '-map_metadata', '-1',
    '-af', 'highpass=f=75,loudnorm=I=-19:TP=-2:LRA=7', '-ar', '24000', '-ac', '1',
    '-codec:a', 'libmp3lame', '-b:a', '48k', '-f', 'mp3', 'pipe:1',
  ], { timeout: 8000 });
  if (data.length < 2100 || data.length > maximum) throw new Error('Review ' + name + ' (' + data.length + ' bytes)');
  writeFileSync(mp3, data);
}

// The same keys the game asks for. Decode every stream, also on a machine with no Voicebox.
function verify(id) {
  const files = [], hashes = new Set();
  for (const [topic, lines] of Object.entries(pages[id])) {
    for (const index of lines.keys()) {
      const name = id + '-' + topic + index + '.mp3';
      const data = readFileSync(new URL(name, dest));
      const hash = createHash('sha256').update(data).digest('hex');
      if (data.length < 2100 || data.length > maximum || hashes.has(hash)) throw new Error('Review ' + name);
      hashes.add(hash);
      files.push(name);
    }
  }
  execFileSync('ffmpeg', ['-nostdin', '-v', 'error', '-xerror',
    ...files.flatMap(name => ['-threads', '1', '-i', name]),
    ...files.flatMap((_, i) => ['-map', i + ':a:0']), '-f', 'null', '-'],
  { cwd: dest, timeout: 18000 });
  console.log('Decoded', files.length, 'different clips');
}

const [, , action, speaker, limit] = process.argv;
if (!watch && speaker && !Object.hasOwn(cast, speaker)) throw new Error('Unknown speaker');
for (const id of !watch && speaker ? [speaker] : Object.keys(cast)) {
  console.log(new Date().toISOString(), action, id);
  if (action === 'design') await design(id);
  else if (action === 'register') await register(id);
  else if (action === 'record' || action === 'pack') await record(id, Number(limit ?? 52), action === 'pack');
  else if (action === 'check' || action === 'verify') {
    const lines = Object.values(pages[id]).flat();
    if (new Set(lines).size !== (watch ? 5 : 52)) throw new Error(id + ' needs distinct lines.');
    if (action === 'verify') verify(id);
  } else throw new Error('Expected check, verify, design, register, record or pack, '
    + 'optionally followed by a resident name.');
}
