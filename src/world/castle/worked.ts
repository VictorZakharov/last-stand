// What the keep's tapestries show, all on one sheet: the hills over the valley with Highwarden on its rock, the pass
// road's map with the slide marked, the riders going out by the north road, the wheel of the sky, and a tree with two
// birds in it. How one hangs is hangings.ts'.
import { mulberry, TAU } from '../../util';
import { disc, inPlace, leaf, star, threads, type Pen, type Place, type Sheet } from './sheet';
import { deer, horseman, type How } from './workedBeasts';
import { bordered, castle, flowers, range, woodland, GOLD, PALE, DARK, RED, BLUE, SKY } from './workedGround';

/** each picture on the sheet */
export const WORKED = {
  hills: [0, 0, 640, 416], map: [640, 0, 640, 416],
  riders: [0, 416, 576, 448], star: [576, 416, 448, 448], tree: [1024, 416, 256, 448],
} as const satisfies Record<string, Place>;
export type Worked = keyof typeof WORKED;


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
    // (the evening they went: a red band under the stars, the mountains the road goes in by)
    pen.fillStyle = '#6b3a35';
    pen.fillRect(0, h * 0.2, w, h * 0.16);
    pen.fillStyle = '#a5663c';
    pen.fillRect(0, h * 0.29, w, h * 0.07);
    for (let k = 0; k < 26; k++) star(pen, rng() * w, rng() * h * 0.17, 1.6 + rng() * 2.4, 4, 0.3, k % 3 ? PALE : GOLD, rng());
    star(pen, w * 0.8, h * 0.1, 19, 8, 0.4, '#d8a94c');
    star(pen, w * 0.8, h * 0.1, 10, 8, 0.4, PALE);
    range(pen, w, h, h * 0.36, (x) => 34 + 26 * Math.abs(Math.sin(x * 0.021 + 1)) + 9 * Math.abs(Math.sin(x * 0.06)), '#59627c', '#454d66');
    range(pen, w, h, h * 0.43, (x) => 22 + 12 * Math.sin(x * 0.017 + 2.4), '#3f5a4a', '#31483b');
    castle(pen, w * 0.17, h * 0.41, h * 0.2);
    range(pen, w, h, h * 0.62, (x) => 20 + 9 * Math.sin(x * 0.014 + 0.6), '#46653f', '#365032');
    range(pen, w, h, h * 0.86, (x) => 16 + 9 * Math.sin(x * 0.012 + 3), '#34502f', '#273d25');
    // --- the road: down from the gate, round, and up to the pass ---
    const road = (broad: number, dye: string): void => {
      pen.strokeStyle = dye;
      pen.lineCap = 'round';
      for (let k = 0; k < 60; k++) {
        const [[x0, y0], [x1, y1]] = [roadAt(k / 60), roadAt((k + 1) / 60)];
        pen.lineWidth = broad * (0.24 + 0.9 * ((y0 - 0.36) / 0.6)) + (dye === '#8a744d' ? 3 : 0);
        pen.beginPath();
        pen.moveTo(x0 * w, y0 * h);
        pen.lineTo(x1 * w, y1 * h);
        pen.stroke();
      }
    };
    road(40, '#8a744d');
    road(40, '#c0a878');
    flowers(pen, rng, w, h * 0.66, h * 0.97, 34);
    for (const [x, foot, high] of [[0.03, 0.66, 74], [0.97, 0.63, 66], [0.4, 0.55, 42], [0.96, 0.98, 120], [0.03, 0.99, 96]]) woodland(pen, rng, x * w, foot * h, high);
    // --- the nine, the farthest first, and she before them in gold ---
    const coats = ['#d6c8a6', '#7c4a2a', '#a99c86', '#4a3426', '#b98d5c'];
    const dyes = ['#3f5f8e', '#8b2f26', '#5c6f4a', '#3f5f8e', '#8c6a2e'];
    const how: How[] = [{ head: 'hood', arm: 'none', stride: 1 }, { arm: 'lance', lean: 0.1 }, { arm: 'banner', stride: 1 }, { head: 'bare', arm: 'none' },
      { arm: 'lance', lean: -0.08, stride: 1 },
      { head: 'hood', arm: 'lance', lean: 0.22 }, { head: 'bare', arm: 'horn', stride: 1 }, { arm: 'lance', lean: 0.02 }, { arm: 'banner', stride: 0 }];
    for (let k = 0; k < 9; k++) {
      const [x, y] = roadAt(0.2 + k * 0.0735);
      horseman(pen, x * w, y * h + 6, 0.27 + (y - 0.4) * 0.92, coats[(k * 2) % 5], dyes[(k * 3) % 5], k % 3 ? '#b8bcc0' : '#8f979f', how[k]);
    }
    horseman(pen, 0.83 * w, 0.93 * h, 0.94, '#e6dcc0', '#2f568e', '#d8a94c', { arm: 'lance', lean: 0.04 });
  });
}

/** Where the riders' road is, 0 at Highwarden's gate and 1 before the weaver: shares of the picture. */
function roadAt(share: number): [number, number] {
  const line = [[0.17, 0.41], [0.36, 0.44], [0.62, 0.47], [0.8, 0.54], [0.62, 0.62], [0.3, 0.66], [0.13, 0.75], [0.3, 0.87], [0.62, 0.93], [0.98, 0.96]];
  const at = Math.min(0.9999, share) * (line.length - 1);
  const k = Math.floor(at), t = at - k;
  const [p0, p1, p2, p3] = [line[Math.max(0, k - 1)], line[k], line[k + 1], line[Math.min(line.length - 1, k + 2)]];
  const on = (axis: number): number => 0.5 * (2 * p1[axis] + (p2[axis] - p0[axis]) * t + (2 * p0[axis] - 5 * p1[axis] + 4 * p2[axis] - p3[axis]) * t * t
    + (3 * p1[axis] - p0[axis] - 3 * p2[axis] + p3[axis]) * t ** 3);
  return [on(0), on(1)];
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
