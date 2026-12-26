// What the keep's tapestries show, all on one sheet: the hills over the valley with Highwarden on its rock, the pass
// road's map with the slide marked, the riders going out by the north road, the wheel of the sky, and a tree with two
// birds in it. How one hangs is hangings.ts'.
import { mulberry, TAU } from '../../util';
import { disc, inPlace, leaf, star, threads, type Pen, type Place, type Sheet } from './sheet';
import { deer, horseman } from './workedBeasts';

/** each picture on the sheet */
export const WORKED = {
  hills: [0, 0, 640, 416], map: [640, 0, 640, 416],
  riders: [0, 416, 576, 448], star: [576, 416, 448, 448], tree: [1024, 416, 256, 448],
} as const satisfies Record<string, Place>;
export type Worked = keyof typeof WORKED;

const GOLD = '#b78f4b', PALE = '#d8c69c', DARK = '#1a1612', RED = '#7d2a22', BLUE = '#22355a', SKY = '#3e5f86';

/** The border every hanging has: a dark edge, gold lines, and a running vine in it. `paint` fills what it leaves. */
function bordered(pen: Pen, wide: number, tall: number, ground: string, field: string, paint: (w: number, h: number) => void): void {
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
function flowers(pen: Pen, rng: () => number, wide: number, y0: number, y1: number, count: number): void {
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
function woodland(pen: Pen, rng: () => number, x: number, foot: number, high: number): void {
  pen.fillStyle = '#3d2a1a';
  pen.fillRect(x - high * 0.04, foot - high * 0.45, high * 0.08, high * 0.45);
  for (let k = 0; k < 26; k++) {
    const angle = rng() * TAU, out = Math.sqrt(rng()) * high * 0.3;
    const [lx, ly] = [x + Math.cos(angle) * out, foot - high * 0.66 + Math.sin(angle) * out * 1.05];
    leaf(pen, lx, ly, high * 0.17, high * 0.055, angle, ['#2f4a2e', '#46663a', '#6b8a4a'][k < 9 ? 0 : k < 19 ? 1 : 2]);
  }
}

/** Highwarden: a wall and its towers on their rock, roofs in the Marshal's blue. */
function castle(pen: Pen, x: number, foot: number, size: number): void {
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
function range(pen: Pen, wide: number, tall: number, foot: number, rise: (x: number) => number, dye: string, shade: string): void {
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

function hills(pen: Pen, wide: number, tall: number): void {
  const rng = mulberry(21);
  bordered(pen, wide, tall, BLUE, '#b9a679', (w, h) => {
    disc(pen, w * 0.2, h * 0.24, 30, '#d3a24a');
    for (let k = 0; k < 20; k++) {
      const angle = (k * TAU) / 20;
      leaf(pen, w * 0.2 + Math.cos(angle) * 34, h * 0.24 + Math.sin(angle) * 34, k % 2 ? 18 : 28, 3.4, angle, k % 2 ? '#c2563c' : '#d3a24a');
    }
    pen.strokeStyle = '#7a4c22';
    pen.lineWidth = 1.5;
    pen.beginPath();
    pen.arc(w * 0.2, h * 0.24, 25, 0, TAU);
    pen.stroke();
    for (const [x, y, size] of [[0.42, 0.14, 1], [0.5, 0.2, 0.8], [0.88, 0.12, 0.9]]) {
      pen.strokeStyle = BLUE;
      pen.lineWidth = 2.4;
      pen.beginPath();
      pen.moveTo(w * x - 12 * size, h * y - 5 * size);
      pen.quadraticCurveTo(w * x - 5 * size, h * y - 6 * size, w * x, h * y);
      pen.quadraticCurveTo(w * x + 5 * size, h * y - 7 * size, w * x + 13 * size, h * y - 6 * size);
      pen.stroke();
    }
    range(pen, w, h, h * 0.58, (x) => 34 + 26 * Math.sin(x * 0.021) + 14 * Math.sin(x * 0.05 + 1), '#7f8f9c', '#66768a');
    range(pen, w, h, h * 0.68, (x) => 20 + 74 * Math.exp(-(((x - w * 0.7) / 92) ** 2)) + 10 * Math.sin(x * 0.03), '#5f7a62', '#45604c');
    castle(pen, w * 0.7, h * 0.45, 92);
    range(pen, w, h, h * 0.76, (x) => 18 + 30 * Math.exp(-(((x - w * 0.16) / 100) ** 2)) + 8 * Math.sin(x * 0.04), '#46683f', '#304c2e');
    // (the river down out of the hills, light along its middle)
    for (const [thick, dye] of [[30, BLUE], [24, SKY], [4, '#a9bfcf']] as const) {
      pen.strokeStyle = dye;
      pen.lineWidth = thick;
      pen.beginPath();
      pen.moveTo(w * 0.47, h * 0.7);
      pen.bezierCurveTo(w * 0.36, h * 0.78, w * 0.58, h * 0.82, w * 0.4, h * 1.02);
      pen.stroke();
    }
    for (const [x, y, high] of [[0.05, 0.78, 84], [0.15, 0.82, 104], [0.27, 0.8, 78], [0.62, 0.84, 88], [0.9, 0.82, 110], [0.79, 0.86, 80]]) {
      woodland(pen, rng, w * x, h * y, high);
    }
    pen.fillStyle = '#33502f';
    pen.fillRect(0, h * 0.93, w * 0.32, h);
    pen.fillRect(w * 0.5, h * 0.93, w, h);
    flowers(pen, rng, w * 0.33, h * 0.86, h * 0.95, 13);
    pen.save();
    pen.translate(w * 0.54, 0);
    flowers(pen, rng, w * 0.45, h * 0.88, h * 0.95, 16);
    pen.restore();
    deer(pen, w * 0.71, h * 0.93, 0.62);
  });
}

function riders(pen: Pen, wide: number, tall: number): void {
  const rng = mulberry(33);
  bordered(pen, wide, tall, RED, '#1f3050', (w, h) => {
    flowers(pen, rng, w, h * 0.05, h * 0.95, 60);
    range(pen, w, h, h * 1.02, (x) => 20 + 8 * Math.sin(x * 0.03), '#2f4a33', '#22382a');
    // (nine riders, three and three, and one before them in gold)
    const coats = ['#d6c8a6', '#7c4a2a', '#a99c86'];
    for (let row = 0; row < 3; row++) {
      for (let k = 0; k < 3; k++) {
        const x = w * (0.17 + k * 0.215 + (row % 2) * 0.045), foot = h * (0.41 + row * 0.27);
        horseman(pen, x, foot, 0.72, coats[(k + row) % 3], (k + row) % 2 ? '#8b2f26' : '#3f5f8e', '#b8bcc0');
      }
    }
    horseman(pen, w * 0.84, h * 0.7, 0.98, '#e6dcc0', '#2f568e', '#d8a94c');
    star(pen, w * 0.86, h * 0.13, 21, 8, 0.4, '#d8a94c');
    star(pen, w * 0.86, h * 0.13, 11, 8, 0.4, PALE);
  });
}

function sky(pen: Pen, wide: number, tall: number): void {
  const rng = mulberry(57);
  bordered(pen, wide, tall, RED, '#16233f', (w, h) => {
    const [x, y, r] = [w / 2, h / 2, w * 0.45];
    for (let k = 0; k < 90; k++) star(pen, rng() * w, rng() * h, 1.6 + rng() * 2.8, 4, 0.3, k % 4 ? PALE : GOLD, rng());
    const ring = (at: number, thick: number, dye: string): void => {
      pen.strokeStyle = dye;
      pen.lineWidth = thick;
      pen.beginPath();
      pen.arc(x, y, r * at, 0, TAU);
      pen.stroke();
    };
    disc(pen, x, y, r, '#1c2d52');
    ring(1, 4, GOLD);
    ring(0.79, 2.4, GOLD);
    ring(0.5, 2.4, GOLD);
    for (let k = 0; k < 72; k++) {
      const angle = (k * TAU) / 72;
      const from = k % 6 ? 0.95 : 0.79;
      pen.lineWidth = k % 6 ? 1.2 : 2.2;
      pen.beginPath();
      pen.moveTo(x + Math.cos(angle) * r * from, y + Math.sin(angle) * r * from);
      pen.lineTo(x + Math.cos(angle) * r, y + Math.sin(angle) * r);
      pen.stroke();
    }
    // (the moon's twelve faces round it)
    for (let k = 0; k < 12; k++) {
      const angle = ((k + 0.5) * TAU) / 12;
      const [mx, my] = [x + Math.cos(angle) * r * 0.87, y + Math.sin(angle) * r * 0.87];
      disc(pen, mx, my, 9.5, PALE);
      if (k !== 0) disc(pen, mx + (k < 6 ? 1 : -1) * (k < 6 ? k : 12 - k) * 2.2, my, 9.5, '#1c2d52');
    }
    // (figures of stars, lined)
    for (let k = 0; k < 8; k++) {
      const angle = (k * TAU) / 8 + 0.2;
      const points = [0, 1, 2, 3].map((n) => [
        x + Math.cos(angle + n * 0.13) * r * (0.55 + (n % 2) * 0.13 + rng() * 0.05), y + Math.sin(angle + n * 0.13) * r * (0.55 + (n % 2) * 0.13 + rng() * 0.05),
      ]);
      pen.strokeStyle = '#6f88b0';
      pen.lineWidth = 1.2;
      pen.beginPath();
      points.forEach(([px, py]) => pen.lineTo(px, py));
      pen.stroke();
      points.forEach(([px, py], n) => star(pen, px, py, n ? 4 : 6, 5, 0.42, n ? PALE : '#e0b45a'));
    }
    star(pen, x, y, r * 0.47, 8, 0.4, GOLD);
    star(pen, x, y, r * 0.42, 8, 0.4, RED);
    star(pen, x, y, r * 0.36, 8, 0.42, '#d8a94c', Math.PI / 8);
    disc(pen, x, y, r * 0.17, GOLD);
    disc(pen, x, y, r * 0.15, '#e3bd68');
    pen.fillStyle = '#7a4c22';
    for (const way of [-1, 1]) pen.fillRect(x + way * 9 - 3, y - 6, 6, 2.4);
    pen.fillRect(x - 1, y - 4, 2.2, 10);
    pen.fillRect(x - 6, y + 9, 12, 2);
  });
}

function tree(pen: Pen, wide: number, tall: number): void {
  const rng = mulberry(71);
  bordered(pen, wide, tall, BLUE, '#5f1d1c', (w, h) => {
    flowers(pen, rng, w, h * 0.86, h * 0.93, 9);
    pen.strokeStyle = '#a77d3d';
    pen.lineCap = 'round';
    const branch = (x: number, y: number, angle: number, long: number, thick: number): void => {
      const [ex, ey] = [x + Math.cos(angle) * long, y + Math.sin(angle) * long];
      pen.lineWidth = thick;
      pen.beginPath();
      pen.moveTo(x, y);
      pen.quadraticCurveTo(x + Math.cos(angle - 0.5) * long * 0.6, y + Math.sin(angle - 0.5) * long * 0.6, ex, ey);
      pen.stroke();
      if (long < 16) {
        leaf(pen, ex, ey, 17, 5.5, angle, rng() > 0.4 ? '#7f9a55' : '#5f7f45');
        leaf(pen, x, y, 14, 4.5, angle + 1.1, '#6f8c4c');
        if (rng() > 0.72) disc(pen, ex, ey, 4, '#d3a24a');
        return;
      }
      for (const turn of [-0.62, 0.05, 0.62]) branch(ex, ey, angle + turn + (rng() - 0.5) * 0.25, long * 0.62, thick * 0.62);
    };
    pen.lineWidth = 11;
    pen.beginPath();
    pen.moveTo(w / 2, h * 0.9);
    pen.quadraticCurveTo(w * 0.46, h * 0.76, w / 2, h * 0.66);
    pen.stroke();
    for (const [y, turn, long] of [[0.72, -0.35, 44], [0.72, -2.8, 44], [0.66, -1.05, 58], [0.66, -2.1, 58], [0.62, -1.57, 66]]) branch(w / 2, h * y, turn, long, 7);
    for (const way of [-1, 1]) {
      pen.save();
      pen.translate(w / 2 + way * w * 0.27, h * 0.74);
      pen.scale(way, 1);
      pen.fillStyle = '#5b7fb0';
      pen.beginPath();
      pen.moveTo(-15, -9);
      pen.quadraticCurveTo(-4, -20, 8, -4);
      pen.lineTo(28, 10);
      pen.lineTo(6, 6);
      pen.quadraticCurveTo(-8, 8, -13, -3);
      pen.lineTo(-20, -6);
      pen.fill();
      leaf(pen, -3, -6, 18, 4, 0.5, '#d8a94c');
      disc(pen, -11, -8, 1.4, DARK);
      pen.restore();
    }
    pen.fillStyle = '#d8a94c';
    pen.beginPath();
    pen.moveTo(w / 2 - 24, h * 0.1);
    for (const [dx, dy] of [[-28, -18], [-13, -6], [0, -24], [13, -6], [28, -18], [24, 0]]) pen.lineTo(w / 2 + dx, h * 0.1 + dy);
    pen.fill();
    for (const dx of [-28, 0, 28]) disc(pen, w / 2 + dx, h * 0.1 - (dx ? 19 : 25), 3, PALE);
  });
}

/** The pass road and the valley under it, inked and coloured on linen. */
function road(pen: Pen, wide: number, tall: number): void {
  const rng = mulberry(83);
  bordered(pen, wide, tall, '#4b2a1c', '#b9a67c', (w, h) => {
    for (let k = 0; k < 40; k++) {
      pen.globalAlpha = 0.05;
      disc(pen, rng() * w, rng() * h, 20 + rng() * 60, k % 2 ? '#6b4a24' : '#e6d7ae');
    }
    pen.globalAlpha = 1;
    const ink = '#3a2614';
    pen.strokeStyle = ink;
    const mountain = (x: number, foot: number, high: number): void => {
      pen.fillStyle = '#a08c62';
      pen.lineWidth = 2;
      pen.beginPath();
      pen.moveTo(x - high * 0.62, foot);
      pen.lineTo(x - high * 0.12, foot - high * 0.9);
      pen.lineTo(x, foot - high);
      pen.lineTo(x + high * 0.66, foot);
      pen.fill();
      pen.stroke();
      pen.lineWidth = 1.1;
      for (let k = 1; k < 6; k++) {
        pen.beginPath();
        pen.moveTo(x + (k / 6) * high * 0.6, foot - high * (1 - k / 6.4));
        pen.lineTo(x + (k / 6) * high * 0.6 - high * 0.1, foot - high * (1 - k / 6.4) * 0.35);
        pen.stroke();
      }
    };
    for (let k = 0; k < 11; k++) mountain(24 + k * 50 + rng() * 14, h * (0.2 + (k % 2) * 0.07) + rng() * 8, 36 + rng() * 26);
    for (const [x, foot, high] of [[0.86, 0.42, 48], [0.94, 0.5, 40], [0.08, 0.44, 42]]) mountain(w * x, h * foot, high);
    pen.strokeStyle = '#46688c';
    for (const [thick, dye] of [[9, '#3b5878'], [5, '#7c9cb4']] as const) {
      pen.lineWidth = thick;
      pen.strokeStyle = dye;
      pen.beginPath();
      pen.moveTo(w * 0.2, h * 0.32);
      pen.bezierCurveTo(w * 0.1, h * 0.6, w * 0.36, h * 0.6, w * 0.32, h * 0.78);
      pen.bezierCurveTo(w * 0.3, h * 0.9, w * 0.5, h * 0.92, w * 0.48, h * 1.02);
      pen.stroke();
    }
    for (let k = 0; k < 40; k++) {
      const [x, y] = [w * (0.52 + rng() * 0.42), h * (0.64 + rng() * 0.28)];
      if (x > w * 0.72 && y > h * 0.7) continue;
      leaf(pen, x, y, 15, 5, -Math.PI / 2, '#4f6b3c');
      pen.fillStyle = ink;
      pen.fillRect(x - 0.6, y - 1, 1.3, 5);
    }
    castle(pen, w * 0.6, h * 0.53, 56);
    // (the road: down from the keep, over the river by its bridge, to the village's roofs)
    pen.strokeStyle = '#8b2f26';
    pen.lineWidth = 3.4;
    pen.setLineDash([10, 6]);
    pen.beginPath();
    pen.moveTo(w * 0.6, h * 0.54);
    pen.bezierCurveTo(w * 0.62, h * 0.7, w * 0.4, h * 0.58, w * 0.33, h * 0.68);
    pen.bezierCurveTo(w * 0.26, h * 0.78, w * 0.18, h * 0.76, w * 0.15, h * 0.82);
    pen.stroke();
    pen.beginPath();
    pen.moveTo(w * 0.6, h * 0.42);
    pen.bezierCurveTo(w * 0.68, h * 0.34, w * 0.6, h * 0.22, w * 0.7, h * 0.06);
    pen.stroke();
    pen.setLineDash([]);
    for (const [dx, dy] of [[0, 0], [22, 8], [-20, 9], [4, 18]]) {
      const [x, y] = [w * 0.12 + dx, h * 0.86 + dy];
      pen.fillStyle = '#d7c79c';
      pen.fillRect(x - 7, y - 7, 14, 8);
      pen.fillStyle = '#8b2f26';
      pen.beginPath();
      pen.moveTo(x - 10, y - 6);
      pen.lineTo(x, y - 16);
      pen.lineTo(x + 10, y - 6);
      pen.fill();
    }
    // (where the slide took it)
    pen.strokeStyle = ink;
    pen.lineWidth = 4;
    for (const way of [-1, 1]) {
      pen.beginPath();
      pen.moveTo(w * 0.47 - 9, h * 0.62 - way * 9);
      pen.lineTo(w * 0.47 + 9, h * 0.62 + way * 9);
      pen.stroke();
    }
    const [cx, cy] = [w * 0.86, h * 0.82];
    disc(pen, cx, cy, 41, ink);
    disc(pen, cx, cy, 38.5, '#cdbc90');
    star(pen, cx, cy, 36, 8, 0.36, '#8b2f26', Math.PI / 8);
    star(pen, cx, cy, 37, 4, 0.24, '#22355a');
    disc(pen, cx, cy, 5, GOLD);
  });
}

export const HANGING_SHEET: Sheet = {
  wide: 1280, tall: 864, share: 0.75,
  paint: (pen) => {
    inPlace(pen, WORKED.hills, (wide, tall) => hills(pen, wide, tall));
    inPlace(pen, WORKED.map, (wide, tall) => road(pen, wide, tall));
    inPlace(pen, WORKED.riders, (wide, tall) => riders(pen, wide, tall));
    inPlace(pen, WORKED.star, (wide, tall) => sky(pen, wide, tall));
    inPlace(pen, WORKED.tree, (wide, tall) => tree(pen, wide, tall));
    threads(pen, 1280, 864, mulberry(5), 2.667);
  },
};
