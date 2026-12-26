// A recording as a picture: its pitches over time, each sound where it was found over them, and the mouth under it, so
// what the tool heard is judged by eye.
import { createCanvas, type SKRSContext2D } from '@napi-rs/canvas';
import type { Said } from './path.ts';
import { HEARD, pitchesOf } from './sound.ts';

/** a second's width, a row's most seconds and its height, and a pitch band's height (px) */
const WIDE = 420;
const ROW = 4;
const BAND = 5;
const LABELS = 22;
const MOUTH = 60;
/** the range of loudness shown (dB under the loudest) */
const RANGE = 70;

/** A curve under the sounds: its colour, and how far (0 to 1) at a time (s). */
export interface Curve { colour: string; at: (seconds: number) => number }

/** `path` from `from` to `to` (s), `said` over it and `curves` under it, as a PNG. */
export async function pictureOf(
  path: string,
  said: readonly Said[],
  curves: readonly Curve[],
  from = 0,
  to = Infinity,
): Promise<Buffer> {
  const { bands, frames } = await pitchesOf(path);
  const ends = Math.min(to, frames.length / HEARD);
  const rows = Math.ceil((ends - from) / ROW);
  const tall = LABELS + bands * BAND + MOUTH + 8;
  const canvas = createCanvas(Math.ceil(Math.min(ROW, ends - from) * WIDE), rows * tall);
  const pen = canvas.getContext('2d');
  pen.fillStyle = '#101216';
  pen.fillRect(0, 0, canvas.width, canvas.height);
  const loudest = Math.max(...frames.map((frame) => Math.max(...frame)));
  for (let row = 0; row < rows; row++) {
    const start = from + row * ROW;
    pen.save();
    pen.translate(0, row * tall);
    drawPitches(pen, frames, start, bands, loudest);
    drawSounds(pen, said, start, bands * BAND + LABELS);
    for (const curve of curves) drawCurve(pen, curve, start, bands * BAND + LABELS);
    pen.restore();
  }
  return canvas.toBuffer('image/png');
}

function drawPitches(pen: SKRSContext2D, frames: Float32Array[], start: number, bands: number, loudest: number): void {
  const first = Math.round(start * HEARD);
  for (let k = 0; k < ROW * HEARD && first + k < frames.length; k++) {
    frames[first + k].forEach((level, band) => {
      const shade = Math.round(255 * Math.max(0, 1 - (loudest - level) / RANGE));
      pen.fillStyle = `rgb(${shade},${shade},${shade})`;
      pen.fillRect((k * WIDE) / HEARD, LABELS + (bands - 1 - band) * BAND, WIDE / HEARD + 0.5, BAND);
    });
  }
}

function drawSounds(pen: SKRSContext2D, said: readonly Said[], start: number, foot: number): void {
  pen.font = '13px sans-serif';
  for (const { phone, from, to, stressed } of said) {
    if (to < start || from > start + ROW) continue;
    const x = (from - start) * WIDE;
    pen.fillStyle = 'rgba(255,190,60,0.9)';
    pen.fillRect(x, 0, 1.5, foot);
    pen.fillStyle = stressed ? '#ffffff' : '#9fd0ff';
    pen.fillText(phone.toLowerCase(), x + 3, 15);
  }
}

function drawCurve(pen: SKRSContext2D, { colour, at }: Curve, start: number, top: number): void {
  pen.strokeStyle = colour;
  pen.lineWidth = 2;
  pen.beginPath();
  for (let x = 0; x < ROW * WIDE; x += 2) pen.lineTo(x, top + MOUTH - MOUTH * Math.min(1, at(start + x / WIDE)));
  pen.stroke();
}
