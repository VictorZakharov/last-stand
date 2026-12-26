// What the tapestries' pictures (worked.ts, workedStag.ts) are woven on and of: the border, strewn flowers, trees, hills, and
// Highwarden on its rock; and the wools they share.
import { TAU } from '../../util';
import { disc, inPlace, leaf, star, type Pen } from './sheet';

export const GOLD = '#b78f4b', PALE = '#d8c69c', DARK = '#1a1612', RED = '#7d2a22', BLUE = '#22355a', SKY = '#3e5f86';

/** The border every hanging has: a dark edge, gold lines, and a running vine in it. `paint` fills what it leaves. */
export function bordered(pen: Pen, wide: number, tall: number, ground: string, field: string, paint: (w: number, h: number) => void): void {
  const band = 34;
  pen.fillStyle = DARK;
  pen.fillRect(0, 0, wide, tall);
  pen.fillStyle = GOLD;
  pen.fillRect(4, 4, wide - 8, tall - 8);
  pen.fillStyle = ground;
  pen.fillRect(7, 7, wide - 14, tall - 14);
  const run = (long: number, y: number): void => {
    const count = Math.round(long / 34);
    const step = long / count;
    pen.lineWidth = 2;
    pen.strokeStyle = '#5f7a45';
    pen.beginPath();
    for (let x = 0; x <= long; x += 3) pen.lineTo(x, y + Math.sin((x / step) * Math.PI) * 6);
    pen.stroke();
    for (let k = 0; k < count; k++) {
      const x = (k + 0.5) * step, up = k % 2 ? -1 : 1;
      for (const way of [-1, 1]) leaf(pen, x + way * step * 0.5, y, 14, 4.5, up * way * 0.9 + (way < 0 ? Math.PI : 0), '#6f8a4e');
      star(pen, x, y + up * 5, 7.5, 5, 0.6, k % 3 ? PALE : '#c2563c', k);
      disc(pen, x, y + up * 5, 2.4, GOLD);
    }
  };
  run(wide, 7 + (band - 7) / 2);
  run(wide, tall - 7 - (band - 7) / 2);
  pen.save();
  pen.transform(0, 1, 1, 0, 0, 0);
  run(tall, 7 + (band - 7) / 2);
  run(tall, wide - 7 - (band - 7) / 2);
  pen.restore();
  for (const x of [band / 2 + 3, wide - band / 2 - 3]) {
    for (const y of [band / 2 + 3, tall - band / 2 - 3]) {
      disc(pen, x, y, 15, GOLD);
      disc(pen, x, y, 13, RED);
      star(pen, x, y, 11, 8, 0.5, PALE);
    }
  }
  pen.fillStyle = GOLD;
  pen.fillRect(band, band, wide - band * 2, tall - band * 2);
  inPlace(pen, [band + 3, band + 3, wide - band * 2 - 6, tall - band * 2 - 6], (w, h) => {
    pen.fillStyle = field;
    pen.fillRect(0, 0, w, h);
    paint(w, h);
  });
}

/** Small flowers strewn over a ground from y0 to y1, as a weaver fills one. */
export function flowers(pen: Pen, rng: () => number, wide: number, y0: number, y1: number, count: number): void {
  for (let k = 0; k < count; k++) {
    const x = ((k + rng() * 0.8) / count) * wide, y = y0 + rng() * (y1 - y0);
    const dye = [PALE, '#c2563c', GOLD, '#7f9bbd'][Math.floor(rng() * 4)];
    leaf(pen, x, y + 9, 9, 2.4, -2.3, '#68834a');
    leaf(pen, x, y + 9, 9, 2.4, -0.9, '#54703c');
    pen.fillStyle = '#54703c';
    pen.fillRect(x - 0.7, y, 1.4, 10);
    star(pen, x, y, 4.6, 5, 0.55, dye, rng() * TAU);
    disc(pen, x, y, 1.4, DARK);
  }
}

/** A tree as a weaver has it: a stem and a crown of leaves in three greens. */
export function woodland(pen: Pen, rng: () => number, x: number, foot: number, high: number): void {
  pen.fillStyle = '#3d2a1a';
  pen.fillRect(x - high * 0.04, foot - high * 0.45, high * 0.08, high * 0.45);
  for (let k = 0; k < 26; k++) {
    const angle = rng() * TAU, out = Math.sqrt(rng()) * high * 0.3;
    const [lx, ly] = [x + Math.cos(angle) * out, foot - high * 0.66 + Math.sin(angle) * out * 1.05];
    leaf(pen, lx, ly, high * 0.17, high * 0.055, angle, ['#2f4a2e', '#46663a', '#6b8a4a'][k < 9 ? 0 : k < 19 ? 1 : 2]);
  }
}

/** Highwarden: a wall and its towers on their rock, roofs in the Marshal's blue. */
export function castle(pen: Pen, x: number, foot: number, size: number): void {
  const wall = (left: number, up: number, wide: number, high: number, dye: string): void => {
    pen.fillStyle = dye;
    pen.fillRect(x + left * size, foot - (up + high) * size, wide * size, high * size);
    for (let k = 0; k < Math.round(wide / 0.09); k += 2) {
      pen.fillRect(x + (left + k * 0.09) * size, foot - (up + high + 0.05) * size, 0.09 * size, 0.055 * size);
    }
  };
  const roof = (middle: number, up: number, half: number, high: number): void => {
    pen.fillStyle = BLUE;
    pen.beginPath();
    pen.moveTo(x + (middle - half) * size, foot - up * size);
    pen.lineTo(x + middle * size, foot - (up + high) * size);
    pen.lineTo(x + (middle + half) * size, foot - up * size);
    pen.fill();
    pen.strokeStyle = '#6685ad';
    pen.lineWidth = 1.2;
    pen.beginPath();
    pen.moveTo(x + (middle - half * 0.3) * size, foot - (up + 0.03) * size);
    pen.lineTo(x + middle * size, foot - (up + high) * size);
    pen.stroke();
    pen.fillStyle = '#c2563c';
    pen.fillRect(x + middle * size, foot - (up + high + 0.12) * size, 0.13 * size, 0.06 * size);
    pen.fillStyle = DARK;
    pen.fillRect(x + middle * size - 0.6, foot - (up + high + 0.12) * size, 1.4, 0.13 * size);
  };
  wall(-0.3, 0.28, 0.6, 0.55, '#8f8672');
  roof(0, 0.88, 0.2, 0.3);
  wall(-0.7, 0, 1.4, 0.34, '#a89f88');
  for (const [middle, high] of [[-0.7, 0.55], [0.7, 0.55], [-0.24, 0.48], [0.24, 0.48]]) {
    wall(middle - 0.1, 0, 0.2, high, '#bcb298');
    roof(middle, high + 0.04, 0.15, 0.26);
  }
  pen.fillStyle = DARK;
  for (const [wx, wy] of [[-0.7, 0.36], [0.7, 0.36], [-0.12, 0.6], [0.12, 0.6], [0, 0.6]]) pen.fillRect(x + wx * size - 1.6, foot - wy * size, 3.2, 7);
  pen.beginPath();
  pen.arc(x, foot - 0.12 * size, 0.09 * size, Math.PI, 0);
  pen.lineTo(x + 0.09 * size, foot);
  pen.lineTo(x - 0.09 * size, foot);
  pen.fill();
}

/** A range of hills: its crest by `rise`, in one dye, hatched down its lee. */
export function range(pen: Pen, wide: number, tall: number, foot: number, rise: (x: number) => number, dye: string, shade: string): void {
  pen.fillStyle = dye;
  pen.beginPath();
  pen.moveTo(0, tall);
  for (let x = 0; x <= wide; x += 4) pen.lineTo(x, foot - rise(x));
  pen.lineTo(wide, tall);
  pen.fill();
  pen.strokeStyle = shade;
  pen.lineWidth = 1.3;
  for (let x = 6; x < wide; x += 13) {
    const y = foot - rise(x);
    pen.beginPath();
    pen.moveTo(x, y + 4);
    pen.quadraticCurveTo(x + 7, y + 14, x + 8, y + 34);
    pen.stroke();
  }
}
