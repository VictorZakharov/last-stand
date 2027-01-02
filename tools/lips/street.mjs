// Split timed, single-speaker recording sessions on quiet boundaries. Run
// from a private directory containing the originals and the session JSON.
import { spawnSync } from 'node:child_process';
import { readFileSync, existsSync, statSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { lineName } from '../../src/audio/castle/line.ts';

const output = process.env.STREET_OUT
  ? resolve(process.env.STREET_OUT) : resolve(import.meta.dirname, '../../src/audio/street');
mkdirSync(output, { recursive: true });
const hz = 24000, block = 240;
const ffmpeg = args => {
  const result = spawnSync('ffmpeg', ['-nostdin', '-v', 'error', ...args], { maxBuffer: 16000000, timeout: 15000 });
  if (result.status !== 0) throw Error(result.stderr?.toString() || 'ffmpeg failed');
  return result.stdout;
};

function envelope(wav) {
  const raw = ffmpeg(['-i', wav, '-ar', String(hz), '-ac', '1', '-f', 's16le', '-']);
  const samples = new Int16Array(raw.buffer, raw.byteOffset, raw.length / 2);
  const peak = new Float32Array(Math.ceil(samples.length / block));
  for (let i = 0; i < samples.length; i++) {
    const frame = Math.floor(i / block);
    peak[frame] = Math.max(peak[frame], Math.abs(samples[i]) / 32768);
  }
  return peak;
}

function boundary(peak, target) {
  const at = Math.round(target * 100);
  let best = at, min = Infinity;
  for (let i = at - 32; i <= at + 32; i++) {
    let energy = 0;
    for (let j = i - 9; j <= i + 9; j++) energy = Math.max(energy, peak[j] ?? 0);
    const cost = energy + 0.00005 * Math.abs(i - at);
    if (cost < min) {
      min = cost;
      best = i;
    }
  }
  return { frame: best, quiet: min < 0.012 };
}

for (const path of process.argv.slice(2)) {
  const sessions = JSON.parse(readFileSync(path, 'utf8'));
  for (const { wav, role, rows, pitch = 1, pace = 1 } of sessions) {
    const tempo = pace / pitch;
    if (!(pitch >= 0.7 && pitch <= 1.3 && tempo >= 0.5 && tempo <= 2)) throw Error('Check session tuning');
    const tune = pitch === 1 && pace === 1 ? '' :
      `aresample=${hz},asetrate=${Math.round(hz * pitch)},aresample=${hz},atempo=${tempo},`;
    if (!existsSync(wav)) {
      console.error('Missing session', role);
      process.exitCode = 1;
      continue;
    }
    const peaks = envelope(wav);
    let left = 0, count = 0;
    for (const [i, row] of rows.entries()) {
      const next = rows[i + 1];
      const cut = next ? boundary(peaks, (row.end + next.start) / 2) : { frame: peaks.length, quiet: true };
      const right = cut.frame;
      if (!cut.quiet) console.warn('Check boundary', role, row.text, right / 100);
      let a = left, b = right;
      left = right;
      if (!row.text) continue;
      const stem = lineName(row.role ?? role, row.text);
      const file = resolve(output, stem + '.mp3'), opus = resolve(output, stem + '.webm');
      if (existsSync(file) && existsSync(opus)) continue;
      if (existsSync(file) || existsSync(opus)) {
        throw Error('Incomplete pair for ' + stem + '. Export both to a clean STREET_OUT.');
      }
      while (a < b && peaks[a] < 0.008) a++;
      while (a < b && peaks[b - 1] < 0.008) b--;
      if (b - a < Math.max(12, row.text.length * 1.7)) {
        console.error('Short or silent', role, row.text);
        process.exitCode = 1;
        continue;
      }
      const start = Math.max(0, a - 11) / 100;
      const end = Math.min(right, b + 18) / 100;
      const kbps = Math.min(56, Math.floor(760 * pace / (end - start) / 8) * 8);
      const filter = ['-af', tune + 'highpass=f=75,loudnorm=I=-18:TP=-2:LRA=9', '-ac', '1', '-ar', String(hz)];
      ffmpeg(['-n', '-ss', String(start), '-to', String(end), '-i', wav,
        ...filter, '-b:a', kbps + 'k', file, ...filter, '-c:a', 'libopus', '-b:a', '24k', opus]);
      const size = statSync(file).size;
      if (size < 1000 || size > 100000) throw Error('Check file size of ' + stem);
      count++;
    }
    console.log(role, count, 'new lines');
  }
}
