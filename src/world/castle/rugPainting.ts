// What the keep's knotted rugs look like: each painted in its place on one small sheet (`rugs.ts` lays them). A rug is the
// same to either side of both its middles, so only its quarter is painted; a runner's half is, a panel at a time, and a long
// one is dealt its panels in turn: of one panel over and over it read as printed (from the owner: "we need a less repeating
// carpet pattern").
import { mulberry } from '../../util';
import { disc, inPlace, leaf, star, threads, type Pen, type Place, type Sheet } from './sheet';

/** each rug's quarter (its outer corner at the top left, its middle at the bottom right), and the runner's halves: the chain that
 *  repeats along a table or a loom, and the panels a long one is woven of, each as long as the runner is wide */
export const RUGS = {
  madder: [0, 0, 320, 224], indigo: [320, 0, 320, 224],
  madderRound: [0, 224, 256, 256], indigoRound: [256, 224, 256, 256],
  runner: [512, 224, 128, 256],
  runnerEnd: [0, 480, 128, 256], runnerVine: [128, 480, 128, 256], runnerLozenge: [256, 480, 128, 256],
  runnerTower: [384, 480, 128, 256], runnerMedallion: [512, 480, 128, 256],
} as const satisfies Record<string, Place>;
export type Rug = Exclude<keyof typeof RUGS, `runner${string}` | `${string}Round`>;

interface Dyes { field: string; deep: string; gold: string; wool: string; other: string }
const DYES: Record<Rug, Dyes> = {
  madder: { field: '#6e1f1c', deep: '#1d2a44', gold: '#b08a4c', wool: '#c9b48a', other: '#3f5474' },
  indigo: { field: '#22324f', deep: '#5c1b1a', gold: '#a98649', wool: '#c2ae88', other: '#8a3a2c' },
};

/** A running stem along a border, a leaf either side of it in turn and a flower at each bend. */
function runningStem(pen: Pen, long: number, y: number, swing: number, step: number, { gold, wool, other }: Dyes): void {
  pen.lineWidth = 1.6;
  pen.strokeStyle = gold;
  pen.beginPath();
  for (let x = 0; x <= long; x += 2) pen.lineTo(x, y + Math.sin((x / step) * Math.PI) * swing);
  pen.stroke();
  for (let k = 0; k * step < long + step; k++) {
    const x = (k + 0.5) * step, up = k % 2 ? -1 : 1;
    const at = y + up * swing;
    star(pen, x, at, swing * 0.85, 8, 0.62, wool);
    star(pen, x, at, swing * 0.52, 4, 0.5, other);
    disc(pen, x, at, swing * 0.15, gold);
    leaf(pen, x + step * 0.3, y + up * swing * 0.45, step * 0.34, swing * 0.24, up * 0.9, wool);
    leaf(pen, x - step * 0.3, y + up * swing * 0.45, step * 0.34, swing * 0.24, Math.PI - up * 0.9, gold);
  }
}

/** A great medallion about (x, y): rings of petals, the outermost pointed. */
function medallion(pen: Pen, x: number, y: number, r: number, { field, deep, gold, wool, other }: Dyes): void {
  star(pen, x, y, r, 16, 0.86, gold);
  star(pen, x, y, r * 0.965, 16, 0.86, deep);
  for (let k = 0; k < 16; k++) {
    const angle = (k * Math.PI) / 8;
    leaf(pen, x + Math.cos(angle) * r * 0.56, y + Math.sin(angle) * r * 0.56, r * 0.32, r * 0.075, angle, k % 2 ? gold : wool);
    disc(pen, x + Math.cos(angle + Math.PI / 16) * r * 0.76, y + Math.sin(angle + Math.PI / 16) * r * 0.76, r * 0.026, gold);
  }
  star(pen, x, y, r * 0.58, 8, 0.8, gold);
  star(pen, x, y, r * 0.54, 8, 0.8, field);
  for (let k = 0; k < 8; k++) {
    const angle = (k * Math.PI) / 4;
    leaf(pen, x + Math.cos(angle) * r * 0.14, y + Math.sin(angle) * r * 0.14, r * 0.34, r * 0.09, angle, wool);
    leaf(pen, x + Math.cos(angle) * r * 0.18, y + Math.sin(angle) * r * 0.18, r * 0.24, r * 0.045, angle, other);
  }
  star(pen, x, y, r * 0.18, 8, 0.6, gold);
  disc(pen, x, y, r * 0.07, deep);
}

/** A field sown with small knots, each its own. */
function sown(pen: Pen, x0: number, y0: number, x1: number, y1: number, step: number, { gold, wool, other }: Dyes): void {
  for (let row = 0; y0 + row * step < y1; row++) {
    for (let k = 0; x0 + k * step < x1; k++) {
      const [x, y] = [x0 + (k + (row % 2 ? 0.5 : 0)) * step, y0 + row * step];
      star(pen, x, y, step * 0.2, 4, 0.4, (k + row) % 3 ? gold : wool);
      disc(pen, x, y, step * 0.05, other);
    }
  }
}

/** A rug's quarter: guard stripes, a border of running flowers, a field of knots, a corner spandrel and the medallion. */
function quarter(pen: Pen, wide: number, tall: number, dyes: Dyes): void {
  const { field, deep, gold, wool } = dyes;
  const inset = (by: number, dye: string): void => {
    pen.fillStyle = dye;
    pen.fillRect(by, by, wide, tall);
  };
  inset(0, '#1c1310');
  inset(3, gold);
  inset(5, deep);
  inset(44, gold);
  inset(46, wool);
  inset(48.5, deep);
  inset(52, gold);
  inset(53.5, field);
  runningStem(pen, wide, 24.5, 9.5, 27, dyes);
  pen.save();
  pen.transform(0, 1, 1, 0, 0, 0);
  runningStem(pen, tall, 24.5, 9.5, 27, dyes);
  pen.restore();
  // (the corner where the two borders meet: a square of its own over their ends)
  pen.fillStyle = deep;
  pen.fillRect(5, 5, 39, 39);
  star(pen, 24.5, 24.5, 17, 8, 0.7, gold);
  star(pen, 24.5, 24.5, 14.5, 8, 0.7, field);
  star(pen, 24.5, 24.5, 8, 8, 0.5, wool);
  sown(pen, 64, 64, wide, tall, 19, dyes);
  pen.save();
  pen.beginPath();
  pen.rect(53.5, 53.5, wide, tall);
  pen.clip();
  medallion(pen, 53, 53, 74, dyes);
  pen.restore();
  medallion(pen, wide, tall, Math.min(wide, tall) - 64, dyes);
  // (a pendant off the medallion along the rug's length)
  const reach = wide - Math.min(wide, tall) + 64;
  star(pen, reach - 26, tall, 26, 8, 0.72, gold);
  star(pen, reach - 26, tall, 22, 8, 0.72, deep);
  star(pen, reach - 26, tall, 12, 4, 0.5, wool);
}

/** A round carpet's quarter, its middle at the bottom right. */
function roundQuarter(pen: Pen, wide: number, tall: number, dyes: Dyes): void {
  const { field, deep, gold, wool, other } = dyes;
  const ring = (r: number, dye: string): void => disc(pen, wide, tall, r * wide, dye);
  ring(1.45, '#1c1310');
  ring(0.985, gold);
  ring(0.975, deep);
  ring(0.8, gold);
  ring(0.79, wool);
  ring(0.778, field);
  for (let k = 0; k <= 8; k++) {
    const angle = Math.PI + (k * Math.PI) / 16;
    const at = (r: number): [number, number] => [wide + Math.cos(angle) * r * wide, tall + Math.sin(angle) * r * wide];
    star(pen, ...at(0.887), 17, 8, 0.66, k % 2 ? gold : wool);
    star(pen, ...at(0.887), 10, 4, 0.5, k % 2 ? field : other);
    const between = angle + Math.PI / 32;
    leaf(pen, wide + Math.cos(between) * 0.83 * wide, tall + Math.sin(between) * 0.83 * wide, 29, 6, between, gold);
    for (const way of [-1, 1]) disc(pen, ...at(0.887 + way * 0.055), 2.4, wool);
    star(pen, ...at(0.68), 10, 4, 0.42, k % 2 ? gold : wool);
  }
  medallion(pen, wide, tall, wide * 0.6, dyes);
}

/** A runner's ground: its long border down the left, its field from there to its middle. */
function runnerGround(pen: Pen, wide: number, tall: number, dyes: Dyes): void {
  const { field, deep, gold, wool } = dyes;
  for (const [x, dye] of [[0, '#1c1310'], [2, gold], [5, deep], [32, gold], [34, wool], [36.5, field]] as const) {
    pen.fillStyle = dye;
    pen.fillRect(x, 0, wide, tall);
  }
  pen.save();
  pen.transform(0, 1, 1, 0, 0, 0);
  runningStem(pen, tall, 18.5, 6.5, tall / 12, dyes);
  pen.restore();
}

/** A lozenge about (x, y), `r` to its points either way of the middle and `long` up and down. */
function lozenge(pen: Pen, x: number, y: number, r: number, long: number, dye: string): void {
  pen.beginPath();
  for (const [dx, dy] of [[0, -long], [r, 0], [0, long], [-r, 0]]) pen.lineTo(x + dx, y + dy);
  pen.closePath();
  pen.fillStyle = dye;
  pen.fill();
}

/** The runner's half that repeats: a chain of lozenges down its middle. */
function chain(pen: Pen, wide: number, tall: number): void {
  const { field, deep, gold, wool, other } = DYES.indigo;
  for (let k = -1; k <= 4; k++) {
    const y = (k + 0.5) * (tall / 4);
    star(pen, wide, y, 34, 4, 0.72, k % 2 ? gold : wool);
    star(pen, wide, y, 30.5, 4, 0.72, k % 2 ? deep : other);
    star(pen, wide, y, 15, 8, 0.55, gold);
    disc(pen, wide, y, 4, field);
    star(pen, wide - 46, y + tall / 8, 13, 8, 0.6, gold);
    star(pen, wide - 46, y + tall / 8, 7, 4, 0.5, wool);
  }
}

/** The end of a long runner, at the picture's top: the border carried across it, and half a flower on it. */
function endPanel(pen: Pen, wide: number, tall: number): void {
  const dyes = DYES.indigo;
  const { field, deep, gold, wool, other } = dyes;
  for (const [y, dye] of [[0, '#1c1310'], [3, gold], [6, deep], [36, gold], [38, wool], [40.5, field]] as const) {
    pen.fillStyle = dye;
    pen.fillRect(y < 30 ? y : 36.5 * (y / 40.5), y, wide, y < 30 ? 41 - y : 6);
  }
  runningStem(pen, wide + 20, 21, 7.5, 26, dyes);
  pen.fillStyle = deep;
  pen.fillRect(5, 6, 27, 30);
  star(pen, 18.5, 21, 13.5, 8, 0.66, gold);
  star(pen, 18.5, 21, 8.5, 4, 0.5, wool);
  sown(pen, 52, 172, wide, tall - 14, 24, dyes);
  // (the flower stands on the end, its petals up the runner)
  for (let k = 0; k <= 8; k++) {
    const angle = (k * Math.PI) / 8;
    leaf(pen, wide + Math.cos(angle) * 42, 44 + Math.sin(angle) * 56, 44, 12, angle, k % 2 ? gold : wool);
    leaf(pen, wide + Math.cos(angle) * 40, 44 + Math.sin(angle) * 53, 32, 6.5, angle, k % 2 ? deep : other);
  }
  disc(pen, wide, 41, 26, gold);
  disc(pen, wide, 41, 22, deep);
  star(pen, wide, 41, 15, 12, 0.5, wool);
}

/** A vine up the runner's middle, its branches curling out to a flower at each. */
function vinePanel(pen: Pen, wide: number, tall: number): void {
  const { gold, wool, other, deep } = DYES.indigo;
  pen.lineWidth = 3;
  pen.strokeStyle = gold;
  pen.beginPath();
  pen.moveTo(wide, 6);
  pen.lineTo(wide, tall - 6);
  pen.stroke();
  for (let k = 0; k < 4; k++) {
    const y = tall - 26 - k * 60;
    pen.lineWidth = 2.2;
    pen.beginPath();
    pen.moveTo(wide, y + 12);
    pen.bezierCurveTo(wide - 18, y - 14, wide - 62, y - 8, wide - 58, y - 30);
    pen.stroke();
    const flower = k % 2 ? deep : other;
    star(pen, wide - 57, y - 31, 19, 10, 0.68, wool);
    star(pen, wide - 57, y - 31, 15, 10, 0.68, flower);
    disc(pen, wide - 57, y - 31, 5, gold);
    for (const [out, up, turn] of [[24, -6, -2.6], [40, -8, 2.5], [16, 16, 2.3]] as const) leaf(pen, wide - out, y + up, 20, 6, turn, k % 2 ? gold : wool);
    star(pen, wide, y - 16, 9, 6, 0.6, k % 2 ? wool : gold);
  }
}

/** One long lozenge in madder, others within it, a spray in each corner. */
function lozengePanel(pen: Pen, wide: number, tall: number): void {
  const dyes = DYES.indigo;
  const { field, deep, gold, wool, other } = dyes;
  const y = tall / 2;
  for (const [share, dye] of [[1, gold], [0.955, deep], [0.72, wool], [0.69, field], [0.46, gold], [0.425, other]] as const) {
    lozenge(pen, wide, y, 86 * share, 118 * share, dye);
  }
  for (let k = 0; k < 4; k++) {
    const share = (k + 0.5) / 4;
    for (const way of [-1, 1]) star(pen, wide - 71 * share, y + way * 97 * (1 - share), 7, 4, 0.45, k % 2 ? wool : gold);
  }
  star(pen, wide, y, 26, 8, 0.6, wool);
  star(pen, wide, y, 20, 8, 0.6, deep);
  disc(pen, wide, y, 6, gold);
  for (const way of [-1, 1]) {
    for (const [turn, dye] of [[0.5, wool], [1.05, gold], [0, gold]] as const) leaf(pen, 58, y + way * 100, 30, 7, way * -turn, dye);
    star(pen, 50, y + way * 108, 9, 8, 0.6, other);
  }
}

/** Her tower in a wreath, stars over it and under it. */
function towerPanel(pen: Pen, wide: number, tall: number): void {
  const { field, deep, gold, wool, other } = DYES.indigo;
  const y = tall / 2;
  disc(pen, wide, y, 82, gold);
  disc(pen, wide, y, 79, deep);
  for (let k = 0; k <= 12; k++) {
    const angle = Math.PI / 2 + (k * Math.PI) / 12;
    leaf(pen, wide + Math.cos(angle) * 68, y + Math.sin(angle) * 68, 21, 7, angle + 1.1, k % 2 ? gold : wool);
  }
  disc(pen, wide, y, 56, gold);
  disc(pen, wide, y, 53, field);
  pen.fillStyle = wool;
  pen.fillRect(wide - 17, y - 16, 17, 50);
  pen.fillRect(wide - 22, y - 26, 22, 11);
  for (const left of [22, 9]) pen.fillRect(wide - left, y - 35, 7, 10);
  pen.fillRect(wide - 23, y + 30, 23, 6);
  pen.fillStyle = deep;
  pen.fillRect(wide - 6, y + 14, 6, 22);
  disc(pen, wide, y + 14, 6, deep);
  pen.fillRect(wide - 11, y - 8, 3.5, 11);
  star(pen, wide, y - 44, 7, 5, 0.42, gold);
  for (const way of [-1, 1]) {
    star(pen, wide, y + way * 106, 17, 8, 0.6, gold);
    star(pen, wide, y + way * 106, 10, 4, 0.5, wool);
    star(pen, wide - 56, y + way * 98, 13, 6, 0.55, way > 0 ? other : wool);
    star(pen, wide - 56, y + way * 98, 7, 6, 0.5, gold);
  }
}

/** The great medallion, a pendant over it and under it. */
function medallionPanel(pen: Pen, wide: number, tall: number): void {
  const y = tall / 2;
  const { deep, gold, wool } = DYES.madder;
  for (const way of [-1, 1]) {
    star(pen, wide, y + way * 101, 24, 8, 0.7, gold);
    star(pen, wide, y + way * 101, 20, 8, 0.7, deep);
    star(pen, wide, y + way * 101, 11, 4, 0.5, wool);
    medallion(pen, 34, y + way * 126, 42, DYES.madder);
  }
  medallion(pen, wide, y, 84, DYES.madder);
}

export const RUG_SHEET: Sheet = {
  wide: 640, tall: 736, share: 1,
  paint: (pen) => {
    inPlace(pen, RUGS.madder, (wide, tall) => quarter(pen, wide, tall, DYES.madder));
    inPlace(pen, RUGS.indigo, (wide, tall) => quarter(pen, wide, tall, DYES.indigo));
    inPlace(pen, RUGS.madderRound, (wide, tall) => roundQuarter(pen, wide, tall, DYES.madder));
    inPlace(pen, RUGS.indigoRound, (wide, tall) => roundQuarter(pen, wide, tall, DYES.indigo));
    for (const [place, panel] of [
      [RUGS.runner, chain], [RUGS.runnerEnd, endPanel], [RUGS.runnerVine, vinePanel], [RUGS.runnerLozenge, lozengePanel],
      [RUGS.runnerTower, towerPanel], [RUGS.runnerMedallion, medallionPanel],
    ] as const) {
      inPlace(pen, place, (wide, tall) => {
        pen.save();
        // (what's on the field keeps to it, but for the end's border)
        const field = new Path2D();
        field.rect(36.5, 0, wide, tall);
        runnerGround(pen, wide, tall, DYES.indigo);
        if (panel !== endPanel) pen.clip(field);
        panel(pen, wide, tall);
        pen.restore();
      });
    }
    threads(pen, 640, 736, mulberry(12));
  },
};
