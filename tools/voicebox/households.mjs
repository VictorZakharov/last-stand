// Design each voice once. Keep the reference, its transcript and all the raw takes local.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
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

function encoded(file, name, opus, loudness) {
  const data = execFileSync('ffmpeg', [
    '-nostdin', '-loglevel', 'error', '-i', fileURLToPath(file), '-map_metadata', '-1',
    '-af', 'highpass=f=75,loudnorm=I=' + loudness + ':TP=-2:LRA=7', '-ar', '24000', '-ac', '1',
    '-codec:a', opus ? 'libopus' : 'libmp3lame', '-b:a', opus ? '24k' : '48k', '-f', opus ? 'webm' : 'mp3', 'pipe:1',
  ], { timeout: 8000, windowsHide: true });
  if (data.length < 1000 || data.length > maximum) throw new Error('Review ' + name + ' (' + data.length + ' bytes)');
  return data;
}

function encode(file, name, pair = false) {
  mkdirSync(dest, { recursive: true });
  const mp3 = new URL(name + '.mp3', dest), opus = new URL(name + '.webm', dest);
  if (pair && existsSync(opus)) return;
  if ([mp3, opus].every(clip => existsSync(clip) && statSync(clip).mtimeMs > statSync(file).mtimeMs)) return;
  // A previously approved MP3 must be reproduced exactly before its WAV can supply the other codec.
  const loudness = pair ? -19 : -18;
  const fallback = encoded(file, name, false, loudness);
  if (pair && !readFileSync(mp3).equals(fallback)) throw new Error('Different master for ' + name);
  const primary = encoded(file, name, true, loudness);
  if (!pair) writeFileSync(mp3, fallback);
  writeFileSync(opus, primary);
}

// Pair an existing cast from local master takes without contacting the studio.
function pairTakes(id, directory) {
  const source = directory ? pathToFileURL(directory + '/') : folder;
  const takes = readdirSync(source);
  for (const [topic, lines] of Object.entries(pages[id])) {
    for (const i of lines.keys()) {
      const matches = takes.filter(name => name.startsWith(id + '-' + topic + '-' + i + '-') && name.endsWith('.wav'));
      if (matches.length !== 1) throw new Error('Expected one master for ' + [id, topic, i].join('-'));
      encode(new URL(matches[0], source), id + '-' + topic + i, true);
    }
  }
}

// The same keys the game asks for. Decode every stream, also on a machine with no Voicebox.
function verify(id) {
  const files = [], hashes = new Set();
  for (const [topic, lines] of Object.entries(pages[id])) {
    for (const index of lines.keys()) for (const ext of ['.mp3', '.webm']) {
      const name = id + '-' + topic + index + ext;
      const data = readFileSync(new URL(name, dest));
      const hash = createHash('sha256').update(data).digest('hex');
      if (data.length < 1000 || data.length > maximum || hashes.has(hash)) throw new Error('Review ' + name);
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
const all = speaker === 'all';
if (!watch && !all && speaker && !Object.hasOwn(cast, speaker)) throw new Error('Unknown speaker');
for (const id of !watch && !all && speaker ? [speaker] : Object.keys(cast)) {
  console.log(new Date().toISOString(), action, id);
  if (action === 'design') await design(id);
  else if (action === 'pair') pairTakes(id, limit);
  else if (action === 'register') await register(id);
  else if (action === 'record' || action === 'pack') await record(id, Number(limit ?? 52), action === 'pack');
  else if (action === 'check' || action === 'verify') {
    const lines = Object.values(pages[id]).flat();
    if (new Set(lines).size !== (watch ? 5 : 52)) throw new Error(id + ' needs distinct lines.');
    if (action === 'verify') verify(id);
  } else throw new Error('Expected check, verify, design, register, record, pair or pack, '
    + 'optionally followed by a resident name.');
}
