// Frames of the stick figure drawn: strips of moments, and a clip.
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createCanvas } from '@napi-rs/canvas';
import { balance } from './readings.mjs';

/** each view: a point's place across the picture and up it, and how near the eye it is (m) */
export const VIEWS = {
  behind: (p) => [-p.x, p.y + p.z * 0.25, -p.z],
  side: (p) => [p.z, p.y, -p.x],
  front: (p) => [p.x, p.y, p.z],
  above: (p) => [-p.x, p.z + 0.9, p.y],
};
const NEAR = '#e8590c', FAR = '#1971c2', BODY = '#212529', STEEL = '#495057', PATH = '#f03e3e';
const BONES = [
  ['shoulderL', 'elbowL', FAR, 7], ['elbowL', 'handL', FAR, 6], ['thighL', 'kneeL', FAR, 10],
    ['kneeL', 'ankleL', FAR, 8],
  ['ankleL', 'toeL', FAR, 7], ['hips', 'chest', BODY, 14], ['chest', 'neck', BODY, 12],
    ['shoulderL', 'shoulderR', BODY, 11],
  ['thighL', 'thighR', BODY, 11], ['neck', 'head', BODY, 8], ['thighR', 'kneeR', NEAR, 10],
    ['kneeR', 'ankleR', NEAR, 8],
  ['ankleR', 'toeR', NEAR, 7], ['shoulderR', 'elbowR', NEAR, 7], ['elbowR', 'handR', NEAR, 6],
    ['handR', 'tip', STEEL, 5],
];
/** how much of the tip's path is drawn behind it (s) */
const PATH_TIME = 0.16;

/** Frame `i` of `frames` in `view`, in the box at `x`, `y` of `size` px. */
function figure(ctx, frames, i, view, x, y, size) {
  const see = VIEWS[view];
  const scale = size / 3.3;
  const middle = view === 'side' ? 0.75 : 0;
  const at = (p) => {
    const [across, up] = see(p);
    return [x + size / 2 + (across - middle) * scale, y + size * 0.86 - up * scale];
  };
  const line = (a, b, colour, width) => {
    ctx.strokeStyle = colour;
    ctx.lineWidth = width * size / 420;
    ctx.beginPath();
    ctx.moveTo(...at(a));
    ctx.lineTo(...at(b));
    ctx.stroke();
  };
  const frame = frames[i];
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, size, size);
  ctx.clip();
  ctx.fillStyle = '#f8f9fa';
  ctx.fillRect(x, y, size, size);
  ctx.lineCap = 'round';
  for (let k = -3; k <= 3; k++) {
    line({ x: -3, y: 0, z: k / 2 }, { x: 3, y: 0, z: k / 2 }, '#dee2e6', 1);
    line({ x: k / 2, y: 0, z: -3 }, { x: k / 2, y: 0, z: 3 }, '#dee2e6', 1);
  }
  for (let k = i; k > 0 && frame.time - frames[k - 1].time < PATH_TIME; k--) {
    ctx.globalAlpha = 1 - (frame.time - frames[k].time) / PATH_TIME;
    line(frames[k - 1].tip, frames[k].tip, PATH, 6);
  }
  ctx.globalAlpha = 1;
  const depth = ([a, b]) => see(frame[a])[2] + see(frame[b])[2];
  for (const [a, b, colour, width] of [...BONES].sort((one, two) => depth(one) - depth(two))) {
    line(frame[a], frame[b], colour, width);
  }
  const [hx, hy] = at({ x: (frame.head.x + frame.crown.x) / 2, y: (frame.head.y + frame.crown.y) / 2,
    z: (frame.head.z + frame.crown.z) / 2 });
  ctx.fillStyle = BODY;
  ctx.beginPath();
  ctx.arc(hx, hy, 0.115 * scale, 0, Math.PI * 2);
  ctx.fill();
  line(frame.head, frame.nose, '#868e96', 4);
  // (his weight, straight down to the floor)
  const weight = balance(frame);
  ctx.fillStyle = '#2f9e44';
  ctx.beginPath();
  ctx.arc(...at({ x: weight.x, y: 0, z: weight.z }), 6 * size / 420, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

const label = (ctx, text, x, y, size) => {
  ctx.fillStyle = '#495057';
  ctx.font = `${size}px sans-serif`;
  ctx.fillText(text, x, y);
};

/** A frame's time, and its cut and beat where it has them. */
const momentOf = ({ time, link, beat }) => `${time.toFixed(2)} s`
  + (beat === undefined ? '' : `  cut ${link + 1} beat ${beat.toFixed(2)}`);

/** `count` moments of `frames` spread evenly, a column each, a row a view, written to `file`. */
export function strip(frames, views, count, file, size = 230) {
  const canvas = createCanvas(count * size, views.length * size);
  const ctx = canvas.getContext('2d');
  views.forEach((view, row) => {
    for (let k = 0; k < count; k++) {
      const i = Math.round(k * (frames.length - 1) / (count - 1));
      figure(ctx, frames, i, view, k * size, row * size, size);
      label(ctx, momentOf(frames[i]), k * size + 6, row * size + 16, 12);
    }
  });
  writeFileSync(file, canvas.toBuffer('image/png'));
}

/** `takes` side by side (a row each, its views across) as a clip: at full speed three times, then a quarter's. */
export function clip(takes, views, rate, file, size = 420) {
  const canvas = createCanvas(views.length * size, takes.length * size);
  const ctx = canvas.getContext('2d');
  const longest = Math.max(...takes.map((take) => take.frames.length));
  mkdirSync(join(file, '..'), { recursive: true });
  const dir = mkdtempSync(join(file, '..', 'frames-'));
  const drawn = Array.from({ length: longest }, (_, i) => {
    takes.forEach(({ name, frames }, row) => views.forEach((view, column) => {
      figure(ctx, frames, Math.min(i, frames.length - 1), view, column * size, row * size, size);
      label(ctx, `${name}: ${view}  ${momentOf(frames[Math.min(i, frames.length - 1)])}`, column * size + 10,
        row * size + 22, 16);
    }));
    const picture = join(dir, `${i}.jpg`);
    writeFileSync(picture, canvas.toBuffer('image/jpeg', 90));
    return `${i}.jpg`;
  });
  const held = Array(Math.round(rate / 3)).fill(drawn.at(-1));
  const once = [...drawn, ...held];
  const slow = drawn.flatMap((picture) => [picture, picture, picture, picture]);
  const list = [...once, ...once, ...once, ...slow].map((picture) => `file '${picture}'\nduration ${1 / rate}`)
    .join('\n');
  writeFileSync(join(dir, 'list.txt'), list);
  const made = spawnSync('ffmpeg',
    ['-v', 'error', '-y', '-f', 'concat', '-i', join(dir, 'list.txt'), '-r', String(rate),
    '-pix_fmt', 'yuv420p', '-crf', '20', file], { encoding: 'utf8' });
  rmSync(dir, { recursive: true });
  if (made.status !== 0) throw new Error(`lab: choreo: ffmpeg: ${made.error?.message ?? made.stderr}`);
}
