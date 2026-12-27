// The keep's small painted things, all on one sheet: three shields' faces, an open book's two pages, a letter, a chart
// of the pass for a table, and the globe's lands and seas.
import { mulberry, TAU } from '../../util';
import { disc, inPlace, leaf, star, type Pen, type Place, type Sheet } from './sheet';

export const PAINTED = {
  star: [0, 0, 170, 170], quarters: [170, 0, 170, 170], bars: [340, 0, 172, 170],
  pages: [0, 170, 256, 172], letter: [256, 170, 100, 172], chart: [356, 170, 156, 172],
  globe: [0, 342, 340, 170], cards: [340, 342, 172, 170],
  music: [0, 512, 118, 172], orders: [120, 512, 100, 172], ledger: [224, 512, 256, 172],
} as const satisfies Record<string, Place>;
export type Painted = keyof typeof PAINTED;
export type ShieldFace = 'star' | 'quarters' | 'bars';

const BLUE = '#2c4770', RED = '#8a2b22', GOLD = '#c39a4e', PALE = '#d8cba8', INK = '#33251a';

/** A shield's painted boards: `paint` its device, then the planks' joints and years of knocks over it. */
function boards(pen: Pen, wide: number, seed: number, field: string, paint: (r: number) => void): void {
  const rng = mulberry(seed);
  const r = wide / 2;
  pen.fillStyle = field;
  pen.fillRect(0, 0, wide, wide);
  pen.save();
  pen.translate(r, r);
  paint(r);
  pen.restore();
  for (let k = 1; k < 7; k++) {
    pen.fillStyle = 'rgba(20, 12, 8, 0.5)';
    pen.fillRect((k * wide) / 7 - 0.7, 0, 1.4, wide);
    pen.fillStyle = 'rgba(255, 235, 200, 0.12)';
    pen.fillRect((k * wide) / 7 + 0.9, 0, 1, wide);
  }
  for (let k = 0; k < 26; k++) {
    const [x, y, angle] = [rng() * wide, rng() * wide, rng() * TAU];
    const long = 4 + rng() * 14;
    pen.strokeStyle = k % 3 ? 'rgba(214, 188, 140, 0.45)' : 'rgba(24, 14, 8, 0.4)';
    pen.lineWidth = 0.6 + rng();
    pen.beginPath();
    pen.moveTo(x, y);
    pen.lineTo(x + Math.cos(angle) * long, y + Math.sin(angle) * long);
    pen.stroke();
  }
}
const ringed = (pen: Pen, r: number, dye: string, thick = 4): void => {
  pen.strokeStyle = dye;
  pen.lineWidth = thick;
  pen.beginPath();
  pen.arc(0, 0, r, 0, TAU);
  pen.stroke();
};

/** Lines of writing: `rows` in a column, none of them words. */
function writing(pen: Pen, x: number, y: number, wide: number, rows: number, step: number, rng: () => number): void {
  pen.fillStyle = INK;
  for (let row = 0; row < rows; row++) {
    const end = row === rows - 1 ? wide * 0.6 : wide * (0.94 + rng() * 0.06);
    for (let at = 0; at < end;) {
      const long = Math.min(end - at, 3 + rng() * 9);
      pen.fillRect(x + at, y + row * step, long, 1.5);
      if (rng() > 0.55) pen.fillRect(x + at + long * rng(), y + row * step - 1.6, 1, 2.6);
      at += long + 2.4;
    }
  }
}
function paper(pen: Pen, wide: number, tall: number, rng: () => number): void {
  pen.fillStyle = PALE;
  pen.fillRect(0, 0, wide, tall);
  for (let k = 0; k < 22; k++) {
    pen.globalAlpha = 0.06;
    disc(pen, rng() * wide, rng() * tall, 6 + rng() * 26, k % 2 ? '#8a6a36' : '#f2e6c4');
  }
  pen.globalAlpha = 0.4;
  pen.strokeStyle = '#8f7244';
  pen.lineWidth = 3;
  pen.strokeRect(0, 0, wide, tall);
  pen.globalAlpha = 1;
}

/** An open book: a page of writing under a painted capital, and a page with a picture over its writing. */
function pages(pen: Pen, wide: number, tall: number, ledger = false): void {
  const rng = mulberry(9);
  paper(pen, wide, tall, rng);
  const half = wide / 2;
  const shade = pen.createLinearGradient(half - 22, 0, half + 22, 0);
  shade.addColorStop(0, 'rgba(70, 46, 20, 0)');
  shade.addColorStop(0.5, 'rgba(50, 30, 12, 0.6)');
  shade.addColorStop(1, 'rgba(70, 46, 20, 0)');
  pen.fillStyle = shade;
  pen.fillRect(half - 22, 0, 44, tall);
  pen.fillStyle = BLUE;
  pen.fillRect(17, 18, 27, 27);
  star(pen, 30.5, 31.5, 11, 8, 0.4, GOLD);
  writing(pen, 50, 21, half - 72, 4, 7, rng);
  writing(pen, 17, 53, half - 38, 14, 7, rng);
  pen.strokeStyle = RED;
  pen.lineWidth = 1.3;
  pen.strokeRect(half + 21, 18, half - 39, 62);
  pen.fillStyle = '#8fa9b8';
  pen.fillRect(half + 22, 19, half - 41, 40);
  pen.fillStyle = '#5f7f4c';
  pen.fillRect(half + 22, 54, half - 41, 25);
  star(pen, half + 40, 34, 9, 10, 0.5, GOLD);
  pen.fillStyle = '#8b8069';
  pen.fillRect(half + 60, 38, 24, 22);
  for (const x of [57, 79]) pen.fillRect(half + x, 31, 8, 30);
  pen.fillStyle = RED;
  for (const x of [57, 79]) pen.fillRect(half + x, 26, 8, 5);
  writing(pen, half + 21, 90, half - 39, ledger ? 4 : 9, 7, rng);
}

function letter(pen: Pen, wide: number, tall: number, sealed = true): void {
  const rng = mulberry(17);
  paper(pen, wide, tall, rng);
  writing(pen, 14, 18, wide * 0.4, 1, 7, rng);
  writing(pen, 14, 34, wide - 28, 12, 7.6, rng);
  writing(pen, wide * 0.5, 134, wide * 0.36, 1, 7, rng);
  if (!sealed) return;
  disc(pen, 26, 143, 12.5, '#6b1c17');
  disc(pen, 25, 142, 9, RED);
  star(pen, 25, 142, 6.5, 8, 0.4, '#6b1c17');
}

/** The pass on a table's chart: ridges, the road, the river and where it's blocked. */
function chart(pen: Pen, wide: number, tall: number): void {
  const rng = mulberry(23);
  paper(pen, wide, tall, rng);
  pen.strokeStyle = 'rgba(51, 37, 26, 0.3)';
  pen.lineWidth = 0.7;
  for (let k = 1; k < 6; k++) {
    pen.beginPath();
    pen.moveTo((k * wide) / 6, 8);
    pen.lineTo((k * wide) / 6, tall - 8);
    pen.moveTo(8, (k * tall) / 6);
    pen.lineTo(wide - 8, (k * tall) / 6);
    pen.stroke();
  }
  pen.strokeStyle = INK;
  pen.lineWidth = 1.2;
  for (let k = 0; k < 13; k++) {
    const [x, y, high] = [16 + ((k * 47) % 124), 28 + Math.floor(k / 5) * 26 + (k % 2) * 8, 13 + rng() * 8];
    pen.beginPath();
    pen.moveTo(x - high * 0.7, y);
    pen.lineTo(x, y - high);
    pen.lineTo(x + high * 0.7, y);
    pen.moveTo(x, y - high);
    pen.lineTo(x + high * 0.22, y - high * 0.2);
    pen.stroke();
  }
  pen.strokeStyle = '#46688c';
  pen.lineWidth = 3;
  pen.beginPath();
  pen.moveTo(20, 60);
  pen.bezierCurveTo(60, 90, 40, 130, 100, 168);
  pen.stroke();
  pen.strokeStyle = RED;
  pen.lineWidth = 2;
  pen.setLineDash([6, 3.5]);
  pen.beginPath();
  pen.moveTo(120, 14);
  pen.bezierCurveTo(70, 60, 130, 96, 74, 118);
  pen.lineTo(30, 152);
  pen.stroke();
  pen.setLineDash([]);
  pen.lineWidth = 3;
  pen.beginPath();
  pen.moveTo(90, 94);
  pen.lineTo(104, 108);
  pen.moveTo(104, 94);
  pen.lineTo(90, 108);
  pen.stroke();
  star(pen, 132, 140, 15, 4, 0.25, BLUE);
  star(pen, 132, 140, 10, 4, 0.25, GOLD, Math.PI / 4);
}

/** The world, as far as anyone has told it: laid round the globe once. */
function world(pen: Pen, wide: number, tall: number): void {
  const rng = mulberry(41);
  pen.fillStyle = '#4b6d7e';
  pen.fillRect(0, 0, wide, tall);
  pen.strokeStyle = 'rgba(220, 205, 160, 0.35)';
  pen.lineWidth = 0.8;
  for (let k = 0; k < 12; k++) pen.strokeRect((k * wide) / 12, -1, wide / 12, tall + 2);
  for (let k = 1; k < 6; k++) pen.strokeRect(-1, (k * tall) / 6, wide + 2, 0.01);
  for (const [x, y, size] of [[60, 62, 34], [128, 104, 26], [205, 58, 40], [262, 112, 28], [312, 70, 20], [160, 34, 16]]) {
    for (const [grown, dye] of [[3.5, '#2f4a52'], [0, '#b59a62']] as const) {
      const lobes = mulberry(x);
      pen.fillStyle = dye;
      for (let k = 0; k < 11; k++) {
        const angle = lobes() * TAU, out = lobes() * size * 0.62;
        disc(pen, x + Math.cos(angle) * out * 1.35, y + Math.sin(angle) * out * 0.8, size * (0.22 + lobes() * 0.26) + grown, dye);
      }
    }
    for (let k = 0; k < 7; k++) leaf(pen, x + (rng() - 0.5) * size * 1.3, y + (rng() - 0.5) * size * 0.7, 5, 1.8, -Math.PI / 2, k % 2 ? '#6d7a40' : '#7a5a30');
  }
  pen.strokeStyle = RED;
  pen.lineWidth = 1.2;
  pen.setLineDash([4, 3]);
  pen.beginPath();
  pen.moveTo(66, 70);
  pen.bezierCurveTo(110, 40, 150, 120, 206, 66);
  pen.stroke();
  pen.setLineDash([]);
}

/** Two notes and two covers for a desk's litter. */
function cards(pen: Pen, wide: number, tall: number): void {
  const rng = mulberry(29);
  inPlace(pen, [0, 0, wide / 2, tall], (w, h) => {
    paper(pen, w, h, rng);
    writing(pen, 10, 16, w - 20, 8, 7, rng);
    pen.strokeStyle = INK;
    pen.lineWidth = 1;
    for (let k = 0; k < 4; k++) {
      pen.beginPath();
      pen.arc(w / 2, 118, 8 + k * 9, 0, TAU);
      pen.stroke();
    }
    star(pen, w / 2, 118, 8, 6, 0.5, RED);
  });
  inPlace(pen, [wide / 2, 0, wide / 2, tall], (w, h) => {
    paper(pen, w, h, rng);
    for (let row = 0; row < 17; row++) {
      writing(pen, 10, 15 + row * 8.6, w * 0.42, 1, 7, rng);
      writing(pen, w * 0.68, 15 + row * 8.6, w * 0.2, 1, 7, rng);
    }
    pen.fillStyle = 'rgba(138, 43, 34, 0.7)';
    pen.fillRect(w * 0.6, 8, 1, h - 16);
  });
}

/** A page of music: a gilt first letter, five staves of square notes, the words under each. */
function music(pen: Pen, wide: number, tall: number): void {
  const rng = mulberry(17);
  paper(pen, wide, tall, rng);
  for (let stave = 0; stave < 5; stave++) {
    const y = 15 + stave * 31;
    const from = stave ? 10 : 34;
    pen.fillStyle = RED;
    for (let line = 0; line < 4; line++) pen.fillRect(from, y + line * 4.4, wide - 10 - from, 0.8);
    pen.fillStyle = INK;
    let step = 1;
    for (let x = from + 7; x < wide - 14; x += 5.5 + rng() * 5) {
      step = Math.max(-0.5, Math.min(3.5, step + Math.round((rng() - 0.5) * 3) * 0.5));
      pen.fillRect(x, y + step * 4.4 - 1.6, 3.4, 3.4);
      if (rng() < 0.3) pen.fillRect(x + 2.8, y + step * 4.4, 0.8, 9);
    }
    writing(pen, from, y + 21, wide - 10 - from, 1, 5, rng);
  }
  pen.fillStyle = BLUE;
  pen.fillRect(9, 10, 21, 25);
  star(pen, 19.5, 22.5, 9, 8, 0.45, GOLD);
}

export const PAPER_SHEET: Sheet = {
  wide: 512, tall: 688, share: 1,
  paint: (pen) => {
    inPlace(pen, PAINTED.music, (wide, tall) => music(pen, wide, tall));
    inPlace(pen, PAINTED.star, (wide) => boards(pen, wide, 3, BLUE, (r) => {
      ringed(pen, r * 0.86, GOLD, 5);
      star(pen, 0, 0, r * 0.78, 8, 0.42, GOLD);
      star(pen, 0, 0, r * 0.68, 8, 0.4, PALE, Math.PI / 8);
      disc(pen, 0, 0, r * 0.34, BLUE);
    }));
    inPlace(pen, PAINTED.quarters, (wide) => boards(pen, wide, 5, BLUE, (r) => {
      pen.fillStyle = PALE;
      pen.fillRect(0, -r, r, r);
      pen.fillRect(-r, 0, r, r);
      for (const [x, y, dye] of [[-0.45, -0.45, GOLD], [0.45, 0.45, GOLD], [0.45, -0.45, RED], [-0.45, 0.45, RED]] as const) star(pen, x * r, y * r, r * 0.22,
        5, 0.42, dye);
      pen.fillStyle = GOLD;
      pen.fillRect(-2.5, -r, 5, r * 2);
      pen.fillRect(-r, -2.5, r * 2, 5);
    }));
    inPlace(pen, PAINTED.bars, (wide) => boards(pen, wide, 7, RED, (r) => {
      pen.rotate(-0.62);
      for (const [y, dye] of [[-0.36, PALE], [0.18, PALE]] as const) {
        pen.fillStyle = GOLD;
        pen.fillRect(-r * 1.5, y * r - 3, r * 3, r * 0.2 + 6);
        pen.fillStyle = dye;
        pen.fillRect(-r * 1.5, y * r, r * 3, r * 0.2);
      }
      pen.rotate(0.62);
      ringed(pen, r * 0.9, GOLD, 4);
    }));
    inPlace(pen, PAINTED.pages, (wide, tall) => pages(pen, wide, tall));
    inPlace(pen, PAINTED.ledger, (wide, tall) => pages(pen, wide, tall, true));
    inPlace(pen, PAINTED.letter, (wide, tall) => letter(pen, wide, tall));
    inPlace(pen, PAINTED.orders, (wide, tall) => letter(pen, wide, tall, false));
    inPlace(pen, PAINTED.chart, (wide, tall) => chart(pen, wide, tall));
    inPlace(pen, PAINTED.globe, (wide, tall) => world(pen, wide, tall));
    inPlace(pen, PAINTED.cards, (wide, tall) => cards(pen, wide, tall));
  },
};
