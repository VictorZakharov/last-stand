// The Register of Curios' drawings (world/curiosLectern.ts; from play, Kenneth's: "one matching drawing per piece"): a
// small ink sketch of each of Odo's curios (data/decor.ts), drawn beside its line in the register: its outline and a
// touch of red where it has a stone, so each reads as its own piece. A piece added to the pool adds its sketch here (the
// typecheck asks for it).
import type { DecorId } from '../data/decor';

type Pen = CanvasRenderingContext2D;

/** a closed oval at (x, y), half sizes a and b (in the sketch's units) */
const oval = (cx: Pen, x: number, y: number, a: number, b: number): void => {
  cx.moveTo(x + a, y);
  cx.ellipse(x, y, a, b, 0, 0, Math.PI * 2);
};
/** a filled dot of red ink, a stone */
const stone = (cx: Pen, x: number, y: number, r: number): void => {
  cx.save();
  cx.beginPath();
  cx.arc(x, y, r, 0, Math.PI * 2);
  cx.fill();
  cx.restore();
};
/** a line from (x0, y0) to (x1, y1) */
const stroke = (cx: Pen, x0: number, y0: number, x1: number, y1: number): void => {
  cx.moveTo(x0, y0);
  cx.lineTo(x1, y1);
};

/** Each curio's sketch, in a square of side 1 round (0, 0), y down; the path stroked after, stones filled in it. */
const SKETCH: Record<DecorId, (cx: Pen) => void> = {
  amberLantern: (cx) => {
    cx.moveTo(0, -0.36);
    cx.lineTo(-0.38, -0.11);
    cx.lineTo(0.38, -0.11);
    cx.closePath();
    cx.closePath();
    cx.moveTo(-0.27, -0.1);
    cx.lineTo(-0.2, 0.31);
    cx.lineTo(0.2, 0.31);
    cx.lineTo(0.27, -0.1);
    cx.moveTo(-0.31, 0.39);
    cx.lineTo(0.31, 0.39);
    cx.moveTo(0, -0.11);
    oval(cx, 0, -0.38, 0.07, 0.07);
  },
  amulet: (cx) => {
    cx.moveTo(-0.28, 0.38);
    cx.lineTo(-0.28, -0.1);
    cx.quadraticCurveTo(-0.28, -0.42, 0, -0.42);
    cx.quadraticCurveTo(0.28, -0.42, 0.28, -0.1);
    cx.lineTo(0.28, 0.38);
    stroke(cx, -0.36, 0.38, 0.36, 0.38);
    oval(cx, 0, 0.26, 0.2, 0.07);
    cx.moveTo(-0.1, -0.16);
    cx.quadraticCurveTo(0, 0.02, 0.1, -0.16);
    oval(cx, 0, 0.08, 0.07, 0.09);
  },
  anchor: (cx) => {
    cx.moveTo(0, -0.21);
    cx.lineTo(0, 0.4);
    cx.moveTo(-0.26, -0.1);
    cx.lineTo(0.26, -0.1);
    cx.moveTo(-0.39, 0.05);
    cx.quadraticCurveTo(0, 0.75, 0.39, 0.05);
    cx.moveTo(-0.24, 0.1);
    cx.lineTo(-0.39, 0.05);
    cx.lineTo(-0.4, 0.19);
    cx.moveTo(0.24, 0.1);
    cx.lineTo(0.39, 0.05);
    cx.lineTo(0.4, 0.19);
    oval(cx, 0, -0.32, 0.1, 0.1);
  },
  armillary: (cx) => {
    oval(cx, 0, -0.08, 0.3, 0.3);
    oval(cx, 0, -0.08, 0.3, 0.1);
    oval(cx, 0, -0.08, 0.1, 0.3);
    stroke(cx, 0, 0.22, 0, 0.4);
    stroke(cx, -0.2, 0.42, 0.2, 0.42);
  },
  balance: (cx) => {
    cx.moveTo(-0.24, 0.4);
    cx.lineTo(0.24, 0.4);
    cx.moveTo(0, 0.4);
    cx.lineTo(0, -0.38);
    cx.moveTo(-0.34, -0.27);
    cx.lineTo(0.34, -0.27);
    cx.moveTo(-0.28, -0.27);
    cx.lineTo(-0.44, 0.12);
    cx.lineTo(-0.12, 0.12);
    cx.closePath();
    cx.closePath();
    cx.moveTo(0.28, -0.27);
    cx.lineTo(0.44, 0.12);
    cx.closePath();
    cx.lineTo(0.12, 0.12);
    cx.closePath();
    cx.moveTo(-0.44, 0.12);
    cx.quadraticCurveTo(-0.28, 0.38, -0.12, 0.12);
  },
  bell: (cx) => {
    cx.moveTo(-0.3, 0.3);
    cx.quadraticCurveTo(-0.22, -0.2, 0, -0.2);
    cx.quadraticCurveTo(0.22, -0.2, 0.3, 0.3);
    cx.closePath();
    stroke(cx, 0, -0.2, 0, -0.45);
    oval(cx, 0, 0.36, 0.05, 0.05);
  },
  brooch: (cx) => {
    cx.rect(-0.22, 0.38, 0.44, 0.06);
    cx.moveTo(-0.02, 0.38);
    cx.quadraticCurveTo(0.02, 0.1, -0.01, -0.12);
    for (const side of [-1, 1]) {
      cx.moveTo(0, -0.12);
      cx.quadraticCurveTo(side * 0.1, -0.22, side * 0.24, -0.3);
      stroke(cx, side * 0.12, -0.2, side * 0.14, -0.38);
      cx.moveTo(0, -0.02);
      cx.quadraticCurveTo(side * 0.14, -0.06, side * 0.3, -0.14);
      stroke(cx, side * 0.24, -0.3, side * 0.24, -0.2);
      oval(cx, side * 0.24, -0.18, 0.025, 0.03);
      stroke(cx, side * 0.3, -0.14, side * 0.3, -0.06);
      oval(cx, side * 0.3, -0.04, 0.025, 0.03);
    }
    stroke(cx, 0, -0.12, 0, -0.42);
    oval(cx, 0, 0.16, 0.13, 0.1);
    oval(cx, 0, 0.16, 0.07, 0.055);
    oval(cx, 0, 0.32, 0.025, 0.035);
  },
  bust: (cx) => {
    oval(cx, 0, -0.26, 0.11, 0.15);
    stroke(cx, -0.05, -0.12, -0.05, -0.02);
    stroke(cx, 0.05, -0.12, 0.05, -0.02);
    cx.moveTo(-0.32, 0.24);
    cx.quadraticCurveTo(-0.34, -0.04, -0.05, -0.02);
    cx.lineTo(0.05, -0.02);
    cx.quadraticCurveTo(0.34, -0.04, 0.32, 0.24);
    cx.quadraticCurveTo(0, 0.3, -0.32, 0.24);
    stroke(cx, -0.1, 0.27, -0.06, 0.34);
    stroke(cx, 0.1, 0.27, 0.06, 0.34);
    stroke(cx, -0.18, 0.42, 0.18, 0.42);
    stroke(cx, -0.06, 0.34, -0.18, 0.42);
    stroke(cx, 0.06, 0.34, 0.18, 0.42);
  },
  candlesticks: (cx) => {
    for (const x of [-0.18, 0.18]) {
      cx.rect(x - 0.04, -0.42, 0.08, 0.3);
      stroke(cx, x - 0.1, -0.12, x + 0.1, -0.12);
      stroke(cx, x, -0.12, x, 0.35);
      stroke(cx, x - 0.14, 0.38, x + 0.14, 0.38);
    }
  },
  chessSet: (cx) => {
    cx.rect(-0.38, 0.15, 0.76, 0.22);
    oval(cx, -0.12, -0.25, 0.08, 0.08);
    stroke(cx, -0.12, -0.17, -0.12, 0.1);
    stroke(cx, -0.22, 0.12, -0.02, 0.12);
    cx.moveTo(0.1, 0.12);
    cx.lineTo(0.1, -0.15);
    cx.lineTo(0.26, -0.3);
    cx.lineTo(0.3, -0.12);
    cx.lineTo(0.2, -0.05);
    cx.lineTo(0.26, 0.12);
  },
  // (Hollis's Circlet on its cushion: the cushion's soft square, the band's ellipse rising to its brow, its stone)
  circlet: (cx) => {
    cx.moveTo(-0.4, 0.38);
    cx.quadraticCurveTo(0, 0.3, 0.4, 0.38);
    cx.quadraticCurveTo(0.44, 0.22, 0.36, 0.14);
    cx.quadraticCurveTo(0, 0.06, -0.36, 0.14);
    cx.quadraticCurveTo(-0.44, 0.22, -0.4, 0.38);
    oval(cx, 0, 0.08, 0.3, 0.1);
    cx.moveTo(-0.3, 0.08);
    cx.lineTo(-0.3, -0.02);
    cx.quadraticCurveTo(-0.1, -0.06, 0, -0.24);
    cx.quadraticCurveTo(0.1, -0.06, 0.3, -0.02);
    cx.lineTo(0.3, 0.08);
    stone(cx, 0, -0.14, 0.05);
  },
  compass: (cx) => {
    cx.moveTo(-0.06, 0.38);
    cx.lineTo(-0.05, 0.08);
    cx.lineTo(-0.1, 0.0);
    cx.lineTo(0.1, 0.0);
    cx.lineTo(0.05, 0.08);
    cx.lineTo(0.06, 0.38);
    stroke(cx, -0.06, 0.26, 0.06, 0.26);
    stroke(cx, -0.06, 0.14, 0.06, 0.14);
    cx.rect(-0.18, 0.38, 0.36, 0.05);
    stroke(cx, -0.16, 0.0, -0.16, -0.14);
    stroke(cx, 0.16, 0.0, 0.16, -0.14);
    oval(cx, 0, -0.14, 0.16, 0.06);
    cx.moveTo(-0.16, -0.14);
    cx.quadraticCurveTo(0, -0.34, 0.16, -0.14);
    stroke(cx, -0.06, -0.15, 0.06, -0.13);
    for (const side of [-1, 1]) {
      oval(cx, side * 0.32, -0.08, 0.07, 0.07);
      stroke(cx, side * 0.25, -0.04, side * 0.1, 0.0);
      stroke(cx, side * 0.32, -0.15, side * 0.32, -0.2);
    }
  },
  crown: (cx) => {
    cx.moveTo(-0.34, 0.3);
    cx.lineTo(-0.34, -0.15);
    cx.lineTo(-0.17, 0.05);
    cx.lineTo(0, -0.28);
    cx.lineTo(0.17, 0.05);
    cx.lineTo(0.34, -0.15);
    cx.lineTo(0.34, 0.3);
    cx.closePath();
    stroke(cx, -0.34, 0.15, 0.34, 0.15);
  },
  crystals: (cx) => {
    cx.moveTo(-0.38, 0.4);
    cx.quadraticCurveTo(-0.44, 0.12, -0.3, 0.06);
    cx.lineTo(0.3, 0.06);
    cx.quadraticCurveTo(0.44, 0.12, 0.38, 0.4);
    cx.closePath();
    oval(cx, 0, 0.08, 0.3, 0.06);
    for (const [x, h, lean, w] of [[-0.2, 0.32, -0.12, 0.05], [-0.07, 0.5, -0.04, 0.06], [0.06, 0.42, 0.06, 0.055],
      [0.18, 0.28, 0.14, 0.045], [-0.12, 0.22, -0.18, 0.035], [0.12, 0.2, 0.2, 0.035]] as const) {
      cx.moveTo(x - w, 0.08);
      cx.lineTo(x - w + lean, 0.08 - h + w * 1.6);
      cx.lineTo(x + lean * 1.1, 0.08 - h);
      cx.lineTo(x + w + lean, 0.08 - h + w * 1.6);
      cx.lineTo(x + w, 0.08);
      stroke(cx, x + lean * 0.3, 0.08, x + lean * 1.1, 0.08 - h);
    }
  },
  dagger: (cx) => {
    cx.rect(-0.3, 0.12, 0.6, 0.18);
    cx.rect(-0.38, 0.3, 0.76, 0.08);
    stroke(cx, -0.05, 0.12, -0.05, -0.12);
    stroke(cx, 0.05, 0.12, 0.05, -0.12);
    stroke(cx, -0.18, -0.12, 0.18, -0.12);
    stroke(cx, 0, -0.12, 0, -0.38);
  },
  divingHelm: (cx) => {
    cx.moveTo(-0.4, 0.39);
    cx.lineTo(-0.24, 0.22);
    cx.bezierCurveTo(-0.64, -0.65, 0.64, -0.65, 0.24, 0.22);
    cx.lineTo(0.4, 0.39);
    cx.closePath();
    cx.closePath();
    cx.moveTo(-0.07, -0.2);
    cx.lineTo(-0.07, 0.14);
    cx.moveTo(0.07, -0.2);
    cx.lineTo(0.07, 0.14);
    cx.moveTo(-0.17, -0.03);
    oval(cx, 0, -0.03, 0.19, 0.19);
  },
  dragonEgg: (cx) => {
    cx.moveTo(-0.32, 0.22);
    cx.bezierCurveTo(-0.39, -0.06, 0, -0.86, 0.32, -0.01);
    cx.quadraticCurveTo(0.42, 0.23, 0.2, 0.29);
    cx.lineTo(-0.2, 0.29);
    cx.closePath();
    cx.closePath();
    cx.moveTo(-0.2, 0.29);
    cx.lineTo(-0.3, 0.43);
    cx.lineTo(0.3, 0.43);
    cx.lineTo(0.2, 0.29);
    cx.moveTo(-0.25, -0.12);
    cx.lineTo(-0.12, 0);
    cx.lineTo(0, -0.11);
    cx.lineTo(0.12, 0);
    cx.lineTo(0.27, -0.12);
    cx.moveTo(-0.3, 0.06);
    cx.lineTo(-0.14, 0.19);
    cx.lineTo(0, 0.08);
    cx.lineTo(0.14, 0.19);
  },
  fan: (cx) => {
    cx.moveTo(0, 0.34);
    cx.lineTo(-0.45, -0.1);
    cx.quadraticCurveTo(0, -0.59, 0.45, -0.1);
    cx.closePath();
    cx.closePath();
    cx.moveTo(0, 0.34);
    cx.lineTo(-0.2, -0.26);
    cx.moveTo(0, 0.34);
    cx.lineTo(0, -0.33);
    cx.moveTo(0, 0.34);
  },
  fossil: (cx) => {
    for (let k = 0; k < 3; k++) oval(cx, 0, -0.08, 0.32 * 0.6 ** k, 0.3 * 0.6 ** k);
    for (let k = 0; k < 10; k++) {
      const a = k * Math.PI / 5;
      stroke(cx, Math.cos(a) * 0.2, -0.08 + Math.sin(a) * 0.18, Math.cos(a) * 0.32, -0.08 + Math.sin(a) * 0.3);
    }
    cx.rect(-0.4, 0.34, 0.8, 0.08);
  },
  gemDish: (cx) => {
    cx.moveTo(-0.38, 0.0);
    cx.quadraticCurveTo(0, 0.4, 0.38, 0.0);
    cx.closePath();
    for (const x of [-0.16, 0, 0.16]) oval(cx, x, -0.04, 0.06, 0.05);
  },
  gemTray: (cx) => {
    stroke(cx, 0, 0.42, 0, -0.36);
    stroke(cx, -0.18, 0.42, 0.18, 0.42);
    oval(cx, 0, 0.28, 0.36, 0.06);
    oval(cx, 0, 0.02, 0.26, 0.05);
    oval(cx, 0, -0.2, 0.16, 0.04);
    for (const x of [-0.22, 0, 0.22]) oval(cx, x, 0.22, 0.04, 0.03);
    for (const x of [-0.12, 0.12]) oval(cx, x, -0.03, 0.035, 0.03);
  },
  globe: (cx) => {
    oval(cx, 0, -0.08, 0.3, 0.3);
    cx.moveTo(-0.1, -0.35);
    cx.quadraticCurveTo(0.2, -0.08, -0.05, 0.2);
    stroke(cx, 0, 0.22, 0, 0.36);
    stroke(cx, -0.2, 0.4, 0.2, 0.4);
  },
  goblet: (cx) => {
    cx.moveTo(-0.3, -0.4);
    cx.quadraticCurveTo(-0.3, 0, 0, 0.05);
    cx.quadraticCurveTo(0.3, 0, 0.3, -0.4);
    stroke(cx, 0, 0.05, 0, 0.35);
    stroke(cx, -0.2, 0.4, 0.2, 0.4);
  },
  handMirror: (cx) => {
    oval(cx, 0, -0.15, 0.22, 0.28);
    oval(cx, 0, -0.15, 0.16, 0.22);
    stroke(cx, 0, 0.13, 0, 0.45);
  },
  helm: (cx) => {
    cx.moveTo(-0.24, 0.08);
    cx.quadraticCurveTo(-0.24, -0.3, 0, -0.36);
    cx.quadraticCurveTo(0.24, -0.3, 0.24, 0.08);
    cx.lineTo(0.16, 0.2);
    cx.lineTo(-0.16, 0.2);
    cx.closePath();
    stroke(cx, 0, -0.3, 0, 0.2);
    stroke(cx, 0, -0.36, 0.12, -0.46);
    cx.rect(-0.1, 0.2, 0.2, 0.12);
    cx.rect(-0.2, 0.32, 0.4, 0.08);
  },
  horn: (cx) => {
    cx.moveTo(-0.38, 0.0);
    cx.quadraticCurveTo(-0.3, -0.42, 0.1, -0.36);
    cx.quadraticCurveTo(0.36, -0.3, 0.38, 0.08);
    cx.lineTo(0.22, 0.08);
    cx.quadraticCurveTo(0.2, -0.18, 0.06, -0.22);
    cx.quadraticCurveTo(-0.24, -0.26, -0.34, 0.02);
    cx.closePath();
    stroke(cx, -0.26, 0.4, -0.26, -0.04);
    stroke(cx, 0.26, 0.4, 0.26, 0.1);
    cx.rect(-0.42, 0.4, 0.84, 0.05);
  },
  hourglass: (cx) => {
    stroke(cx, -0.25, -0.42, 0.25, -0.42);
    stroke(cx, -0.25, 0.42, 0.25, 0.42);
    cx.moveTo(-0.18, -0.4);
    cx.quadraticCurveTo(-0.18, -0.05, 0, 0);
    cx.quadraticCurveTo(-0.18, 0.05, -0.18, 0.4);
    cx.moveTo(0.18, -0.4);
    cx.quadraticCurveTo(0.18, -0.05, 0, 0);
    cx.quadraticCurveTo(0.18, 0.05, 0.18, 0.4);
  },
  idol: (cx) => {
    cx.rect(-0.36, 0.38, 0.72, 0.07);
    cx.rect(-0.3, 0.32, 0.6, 0.06);
    cx.rect(-0.2, -0.36, 0.4, 0.3);
    cx.moveTo(-0.16, -0.36);
    cx.lineTo(-0.12, -0.46);
    cx.lineTo(0.12, -0.46);
    cx.lineTo(0.16, -0.36);
    stroke(cx, -0.2, -0.32, 0.2, -0.32);
    cx.rect(-0.12, -0.25, 0.08, 0.04);
    cx.rect(0.04, -0.25, 0.08, 0.04);
    stroke(cx, 0, -0.2, 0, -0.14);
    cx.moveTo(-0.07, -0.1);
    cx.quadraticCurveTo(0, -0.13, 0.07, -0.1);
    oval(cx, -0.23, -0.22, 0.03, 0.05);
    oval(cx, 0.23, -0.22, 0.03, 0.05);
    cx.moveTo(-0.16, -0.06);
    cx.lineTo(-0.26, 0.32);
    cx.moveTo(0.16, -0.06);
    cx.lineTo(0.26, 0.32);
    oval(cx, 0, 0.06, 0.06, 0.06);
    cx.rect(-0.24, 0.16, 0.48, 0.07);
  },
  illuminatedBook: (cx) => {
    cx.moveTo(0, -0.25);
    cx.quadraticCurveTo(-0.19, -0.4, -0.41, -0.3);
    cx.lineTo(-0.41, 0.29);
    cx.quadraticCurveTo(-0.19, 0.19, 0, 0.34);
    cx.quadraticCurveTo(0.19, 0.19, 0.41, 0.29);
    cx.lineTo(0.41, -0.3);
    cx.quadraticCurveTo(0.19, -0.4, 0, -0.25);
    cx.lineTo(0, 0.34);
    cx.moveTo(-0.31, -0.13);
    cx.lineTo(-0.1, -0.1);
    cx.moveTo(-0.31, 0);
    cx.lineTo(-0.1, 0.03);
    cx.moveTo(0.1, -0.1);
    cx.lineTo(0.31, -0.13);
    cx.moveTo(0.1, 0.03);
    cx.lineTo(0.31, 0);
  },
  inkwellSet: (cx) => {
    cx.rect(-0.4, 0.25, 0.8, 0.1);
    cx.rect(-0.28, 0.0, 0.22, 0.25);
    stroke(cx, 0.15, 0.25, 0.3, -0.45);
    cx.moveTo(0.3, -0.45);
    cx.quadraticCurveTo(0.4, -0.2, 0.2, 0.0);
  },
  lotus: (cx) => {
    cx.moveTo(-0.43, 0.18);
    cx.quadraticCurveTo(0, 0.66, 0.43, 0.18);
    cx.closePath();
    cx.closePath();
    cx.moveTo(0, 0.18);
    cx.quadraticCurveTo(-0.23, 0, 0, -0.34);
    cx.quadraticCurveTo(0.23, 0, 0, 0.18);
    cx.moveTo(-0.11, 0.17);
    cx.quadraticCurveTo(-0.36, 0.16, -0.42, -0.12);
    cx.quadraticCurveTo(-0.23, -0.15, -0.1, 0.03);
    cx.moveTo(0.11, 0.17);
    cx.quadraticCurveTo(0.36, 0.16, 0.42, -0.12);
  },
  lyre: (cx) => {
    cx.moveTo(-0.35, -0.4);
    cx.bezierCurveTo(-0.1, -0.14, -0.6, 0.32, 0, 0.39);
    cx.bezierCurveTo(0.6, 0.32, 0.1, -0.14, 0.35, -0.4);
    cx.moveTo(-0.28, -0.25);
    cx.lineTo(0.28, -0.25);
    cx.moveTo(-0.15, -0.25);
    cx.lineTo(-0.11, 0.23);
    cx.moveTo(0, -0.25);
    cx.lineTo(0, 0.23);
    cx.moveTo(0.15, -0.25);
    cx.lineTo(0.11, 0.23);
  },
  medallion: (cx) => {
    // (its easel's board and plinth, the medallion hung on it by its chain, its star and its swords crossed behind)
    cx.rect(-0.26, -0.48, 0.52, 0.8);
    cx.rect(-0.38, 0.32, 0.76, 0.12);
    stroke(cx, -0.08, -0.4, 0, -0.32);
    stroke(cx, 0.08, -0.4, 0, -0.32);
    oval(cx, 0, -0.3, 0.03, 0.03);
    oval(cx, 0, -0.02, 0.24, 0.24);
    oval(cx, 0, -0.02, 0.19, 0.19);
    for (let k = 0; k <= 16; k++) {
      const a = (k / 16) * Math.PI * 2 - Math.PI / 2, r = k % 2 ? 0.05 : k % 4 ? 0.1 : 0.16;
      if (k) cx.lineTo(Math.cos(a) * r, -0.02 + Math.sin(a) * r); else cx.moveTo(Math.cos(a) * r, -0.02 + Math.sin(a) * r);
    }
    stroke(cx, -0.15, 0.13, 0.15, -0.17);
    stroke(cx, 0.15, 0.13, -0.15, -0.17);
  },
  meteorite: (cx) => {
    cx.moveTo(-0.26, -0.06);
    cx.quadraticCurveTo(-0.28, -0.3, -0.06, -0.38);
    cx.quadraticCurveTo(0.2, -0.42, 0.28, -0.2);
    cx.quadraticCurveTo(0.34, 0.02, 0.14, 0.12);
    cx.quadraticCurveTo(-0.1, 0.18, -0.26, -0.06);
    oval(cx, 0.02, -0.14, 0.15, 0.13);
    stroke(cx, -0.08, -0.22, 0.1, -0.04);
    stroke(cx, -0.04, -0.24, 0.13, -0.1);
    stroke(cx, -0.1, -0.08, 0.12, -0.2);
    oval(cx, -0.18, -0.24, 0.025, 0.02);
    oval(cx, 0.22, -0.02, 0.02, 0.02);
    stroke(cx, 0, 0.14, 0, 0.32);
    cx.moveTo(-0.02, 0.24);
    cx.quadraticCurveTo(-0.24, 0.2, -0.26, 0.0);
    cx.moveTo(0.02, 0.24);
    cx.quadraticCurveTo(0.26, 0.2, 0.3, 0.0);
    cx.rect(-0.26, 0.32, 0.52, 0.1);
  },
  moth: (cx) => {
    cx.moveTo(0, 0);
    cx.bezierCurveTo(-0.62, -0.77, -0.53, 0.16, -0.19, 0.02);
    cx.quadraticCurveTo(-0.39, 0.44, 0, 0.11);
    cx.quadraticCurveTo(0.39, 0.44, 0.19, 0.02);
    cx.bezierCurveTo(0.53, 0.16, 0.62, -0.77, 0, 0);
    cx.moveTo(-0.13, -0.36);
    cx.lineTo(0, -0.11);
    cx.lineTo(0.13, -0.36);
    cx.moveTo(0, -0.11);
    cx.lineTo(0, 0.27);
  },
  musicBox: (cx) => {
    cx.rect(-0.36, 0.0, 0.72, 0.32);
    cx.moveTo(-0.36, 0.0);
    cx.lineTo(-0.3, -0.4);
    cx.lineTo(0.42, -0.4);
    cx.lineTo(0.36, 0.0);
    for (let k = 0; k < 5; k++) stroke(cx, -0.2 + k * 0.08, 0.08, -0.2 + k * 0.08, 0.2);
  },
  owl: (cx) => {
    oval(cx, 0, 0.12, 0.2, 0.28);
    oval(cx, 0, -0.22, 0.17, 0.17);
    stroke(cx, -0.15, -0.32, -0.2, -0.46);
    stroke(cx, 0.15, -0.32, 0.2, -0.46);
  },
  peacock: (cx) => {
    cx.moveTo(0, 0.34);
    cx.bezierCurveTo(-0.63, 0.18, -0.51, -0.4, 0, -0.4);
    cx.bezierCurveTo(0.51, -0.4, 0.63, 0.18, 0, 0.34);
    cx.moveTo(0, 0.09);
    cx.lineTo(0, -0.34);
    cx.moveTo(-0.09, 0.11);
    cx.lineTo(-0.25, -0.27);
    cx.moveTo(0.09, 0.11);
    cx.lineTo(0.25, -0.27);
    cx.moveTo(-0.31, 0.4);
    cx.lineTo(0.31, 0.4);
    oval(cx, 0, 0.2, 0.1, 0.15);
  },
  pearls: (cx) => {
    for (let k = 0; k <= 10; k++) {
      const a = Math.PI * (0.1 + 0.08 * k);
      oval(cx, Math.cos(a) * 0.32, Math.sin(a) * 0.3 - 0.12, 0.035, 0.035);
    }
  },
  pocketWatch: (cx) => {
    stroke(cx, 0.22, 0.42, 0.22, -0.42);
    stroke(cx, 0.22, -0.42, -0.02, -0.42);
    stroke(cx, 0.06, 0.42, 0.36, 0.42);
    stroke(cx, -0.02, -0.42, -0.02, -0.3);
    oval(cx, -0.02, -0.04, 0.2, 0.2);
    stroke(cx, -0.02, -0.04, -0.02, -0.16);
    stroke(cx, -0.02, -0.04, 0.08, 0.0);
    cx.moveTo(-0.02, 0.16);
    cx.quadraticCurveTo(-0.1, 0.42, 0.14, 0.4);
  },
  reliquary: (cx) => {
    cx.moveTo(-0.28, 0.2);
    cx.quadraticCurveTo(-0.3, -0.36, 0, -0.38);
    cx.quadraticCurveTo(0.3, -0.36, 0.28, 0.2);
    cx.moveTo(-0.12, 0.2);
    cx.quadraticCurveTo(-0.14, -0.34, 0, -0.38);
    cx.moveTo(0.12, 0.2);
    cx.quadraticCurveTo(0.14, -0.34, 0, -0.38);
    oval(cx, 0, -0.38, 0.03, 0.03);
    stroke(cx, 0, -0.41, 0, -0.49);
    stroke(cx, -0.04, -0.46, 0.04, -0.46);
    cx.moveTo(-0.13, 0.08);
    cx.quadraticCurveTo(-0.15, -0.16, 0, -0.17);
    cx.quadraticCurveTo(0.15, -0.16, 0.13, 0.08);
    cx.lineTo(0.08, 0.14);
    cx.lineTo(-0.08, 0.14);
    cx.closePath();
    oval(cx, -0.06, -0.03, 0.04, 0.035);
    oval(cx, 0.06, -0.03, 0.04, 0.035);
    stroke(cx, 0, 0.0, 0, 0.05);
    for (let k = -3; k <= 3; k++) stroke(cx, k * 0.02, 0.09, k * 0.02, 0.13);
    oval(cx, 0, 0.22, 0.3, 0.05);
    cx.rect(-0.34, 0.28, 0.68, 0.12);
  },
  ring: (cx) => {
    cx.moveTo(-0.12, 0.38);
    cx.lineTo(-0.03, -0.42);
    cx.lineTo(0.03, -0.42);
    cx.lineTo(0.12, 0.38);
    cx.closePath();
    cx.rect(-0.2, 0.38, 0.4, 0.05);
    oval(cx, 0, -0.08, 0.1, 0.04);
  },
  runeTablet: (cx) => {
    cx.moveTo(-0.24, 0.32);
    cx.lineTo(-0.24, -0.42);
    cx.lineTo(-0.08, -0.34);
    cx.lineTo(0.04, -0.2);
    cx.lineTo(0.14, -0.24);
    cx.lineTo(0.24, -0.1);
    cx.lineTo(0.24, 0.32);
    stroke(cx, -0.12, 0.2, -0.12, -0.04);
    stroke(cx, -0.12, 0.08, -0.04, 0.0);
    stroke(cx, 0.04, 0.2, 0.12, 0.0);
    stroke(cx, 0.12, 0.2, 0.04, 0.0);
    stroke(cx, -0.04, -0.12, -0.12, -0.24);
    cx.rect(-0.36, 0.32, 0.72, 0.1);
  },
  sapphireRing: (cx) => {
    oval(cx, 0, 0.1, 0.3, 0.3);
    oval(cx, 0, -0.26, 0.12, 0.08);
  },
  ship: (cx) => {
    cx.moveTo(-0.38, 0.1);
    cx.quadraticCurveTo(-0.3, 0.26, -0.1, 0.26);
    cx.lineTo(0.24, 0.26);
    cx.lineTo(0.34, 0.06);
    cx.lineTo(-0.38, 0.1);
    stroke(cx, -0.36, 0.16, 0.3, 0.14);
    stroke(cx, 0.34, 0.06, 0.48, -0.08);
    for (const [x, top] of [[-0.18, -0.4], [0.02, -0.46], [0.2, -0.34]] as const) {
      stroke(cx, x, 0.08, x, top);
      cx.moveTo(x - 0.1, top + 0.06);
      cx.quadraticCurveTo(x - 0.13, top + 0.2, x - 0.09, top + 0.3);
      cx.lineTo(x + 0.09, top + 0.3);
      cx.quadraticCurveTo(x + 0.05, top + 0.2, x + 0.1, top + 0.06);
      cx.closePath();
      stroke(cx, x, top, x + 0.22, 0.06);
    }
    cx.moveTo(-0.44, 0.3);
    cx.quadraticCurveTo(-0.22, 0.24, 0, 0.3);
    cx.quadraticCurveTo(0.22, 0.36, 0.44, 0.3);
    cx.rect(-0.44, 0.34, 0.88, 0.08);
  },
  signetRing: (cx) => {
    cx.rect(-0.04, 0.08, 0.38, 0.34);
    oval(cx, 0.15, 0.0, 0.1, 0.08);
    cx.moveTo(-0.42, 0.42);
    cx.lineTo(-0.24, -0.3);
    cx.lineTo(-0.02, -0.24);
    cx.lineTo(-0.12, 0.42);
    cx.closePath();
  },
  snuffBox: (cx) => {
    cx.rect(-0.42, 0.3, 0.84, 0.08);
    cx.rect(-0.3, 0.04, 0.6, 0.26);
    stroke(cx, -0.3, 0.1, 0.3, 0.1);
    stroke(cx, -0.3, 0.24, 0.3, 0.24);
    cx.moveTo(-0.3, 0.04);
    cx.lineTo(-0.26, -0.38);
    cx.lineTo(0.34, -0.38);
    cx.lineTo(0.3, 0.04);
    oval(cx, 0.04, -0.17, 0.12, 0.1);
  },
  spyglass: (cx) => {
    cx.rect(-0.42, -0.06, 0.3, 0.14);
    cx.rect(-0.12, -0.05, 0.28, 0.12);
    cx.rect(0.16, -0.04, 0.24, 0.1);
    stroke(cx, -0.3, 0.08, -0.3, 0.3);
    stroke(cx, 0.2, 0.06, 0.2, 0.3);
  },
  teapot: (cx) => {
    cx.moveTo(-0.22, -0.16);
    cx.quadraticCurveTo(-0.37, 0.3, 0, 0.3);
    cx.quadraticCurveTo(0.37, 0.3, 0.22, -0.16);
    cx.closePath();
    cx.closePath();
    cx.moveTo(-0.23, -0.16);
    cx.quadraticCurveTo(0, -0.38, 0.23, -0.16);
    cx.moveTo(0.24, -0.03);
    cx.lineTo(0.45, -0.13);
    cx.lineTo(0.26, 0.13);
    cx.moveTo(-0.24, -0.11);
  },
  totem: (cx) => {
    cx.rect(-0.12, -0.36, 0.24, 0.72);
    oval(cx, -0.05, -0.26, 0.04, 0.04);
    oval(cx, 0.05, -0.26, 0.04, 0.04);
    stroke(cx, -0.1, -0.36, -0.14, -0.46);
    stroke(cx, 0.1, -0.36, 0.14, -0.46);
    oval(cx, 0, 0.0, 0.03, 0.04);
    stroke(cx, -0.06, 0.2, 0.06, 0.2);
    stroke(cx, -0.12, -0.1, -0.24, -0.16);
    stroke(cx, 0.12, 0.1, 0.24, 0.04);
    oval(cx, 0, 0.4, 0.24, 0.06);
  },
  tower: (cx) => {
    cx.moveTo(-0.19, 0.33);
    cx.lineTo(-0.19, -0.17);
    cx.lineTo(0, -0.43);
    cx.lineTo(0.19, -0.17);
    cx.lineTo(0.19, 0.33);
    cx.moveTo(-0.39, 0.33);
    cx.lineTo(-0.39, 0.04);
    cx.lineTo(-0.29, -0.09);
    cx.lineTo(-0.19, 0.04);
    cx.moveTo(0.19, 0.04);
    cx.lineTo(0.29, -0.09);
    cx.lineTo(0.39, 0.04);
    cx.lineTo(0.39, 0.33);
    cx.moveTo(-0.41, 0.33);
    cx.lineTo(0.41, 0.33);
    cx.moveTo(0, -0.08);
    cx.lineTo(0, 0.06);
  },
  urn: (cx) => {
    cx.moveTo(-0.12, 0.42);
    cx.quadraticCurveTo(-0.42, 0.05, -0.12, -0.28);
    cx.lineTo(0.12, -0.28);
    cx.quadraticCurveTo(0.42, 0.05, 0.12, 0.42);
    cx.closePath();
    oval(cx, 0, -0.34, 0.06, 0.06);
    stroke(cx, -0.3, 0.05, 0.3, 0.05);
  },
  vial: (cx) => {
    cx.moveTo(-0.05, -0.42);
    cx.lineTo(-0.05, -0.12);
    cx.quadraticCurveTo(-0.26, -0.06, -0.26, 0.1);
    cx.quadraticCurveTo(-0.26, 0.32, 0, 0.32);
    cx.quadraticCurveTo(0.26, 0.32, 0.26, 0.1);
    cx.quadraticCurveTo(0.26, -0.06, 0.05, -0.12);
    cx.lineTo(0.05, -0.42);
    cx.rect(-0.05, -0.48, 0.1, 0.06);
    stroke(cx, -0.24, 0.16, 0.24, 0.16);
    stroke(cx, -0.28, 0.08, -0.36, 0.42);
    stroke(cx, 0.28, 0.08, 0.36, 0.42);
    oval(cx, 0, 0.42, 0.4, 0.04);
  },
  violin: (cx) => {
    cx.moveTo(0, -0.08);
    cx.bezierCurveTo(-0.29, -0.15, -0.07, 0.09, -0.2, 0.19);
    cx.bezierCurveTo(-0.36, 0.45, 0.36, 0.45, 0.2, 0.19);
    cx.bezierCurveTo(0.07, 0.09, 0.29, -0.15, 0, -0.08);
    cx.moveTo(0, -0.42);
    cx.lineTo(0, 0.25);
    cx.moveTo(-0.09, -0.34);
    cx.lineTo(0.09, -0.34);
  },
  windmill: (cx) => {
    cx.moveTo(-0.26, 0.4);
    cx.lineTo(-0.17, -0.15);
    cx.lineTo(0, -0.33);
    cx.lineTo(0.17, -0.15);
    cx.lineTo(0.26, 0.4);
    cx.closePath();
    cx.closePath();
    cx.moveTo(-0.35, -0.41);
    cx.lineTo(0.35, 0.24);
    cx.moveTo(0.35, -0.41);
  },
};

/** where each sketch has its stone, if it has one (x, y, r: the sketch's units) */
const STONES: Partial<Record<DecorId, readonly [number, number, number]>> = {
  amulet: [0, 0.08, 0.06], brooch: [0, 0.16, 0.05], crown: [0, -0.02, 0.06], dagger: [0, -0.4, 0.05],
  gemDish: [0, -0.04, 0.05], gemTray: [0, -0.4, 0.05], goblet: [0, -0.18, 0.06], idol: [0.08, -0.23, 0.02],
  medallion: [0, -0.02, 0.045], pearls: [0, 0.32, 0.07],
  ring: [0, -0.08, 0.04], sapphireRing: [0, -0.26, 0.06], signetRing: [-0.2, -0.02, 0.06],
}

/** Curio `id`'s sketch at (x, y), `s` across, in ink with its stone in red. */
export function sketchOf(cx: Pen, id: DecorId, x: number, y: number, s: number): void {
  cx.save();
  cx.translate(x, y);
  cx.scale(s, s);
  cx.strokeStyle = '#3a2410';
  cx.fillStyle = '#7a1a14';
  cx.lineWidth = Math.max(1.5, s * 0.05) / s;
  cx.lineJoin = 'round';
  cx.beginPath();
  SKETCH[id](cx);
  cx.stroke();
  const at = STONES[id];
  if (at) stone(cx, at[0], at[1], at[2]);
  cx.restore();
}
