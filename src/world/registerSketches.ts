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
  armillary: (cx) => {
    oval(cx, 0, -0.08, 0.3, 0.3);
    oval(cx, 0, -0.08, 0.3, 0.1);
    oval(cx, 0, -0.08, 0.1, 0.3);
    stroke(cx, 0, 0.22, 0, 0.4);
    stroke(cx, -0.2, 0.42, 0.2, 0.42);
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
    stroke(cx, 0, 0.42, 0, -0.36);
    stroke(cx, -0.22, 0.42, 0.22, 0.42);
    stroke(cx, 0, -0.1, -0.26, -0.26);
    stroke(cx, 0, -0.1, 0.26, -0.26);
    stroke(cx, 0, 0.08, -0.22, -0.02);
    stroke(cx, 0, 0.08, 0.22, -0.02);
    oval(cx, -0.26, -0.18, 0.03, 0.04);
    oval(cx, 0.26, -0.18, 0.03, 0.04);
    oval(cx, 0, 0.16, 0.1, 0.07);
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
  compass: (cx) => {
    stroke(cx, 0, 0.42, 0, 0.0);
    stroke(cx, -0.16, 0.42, 0.16, 0.42);
    cx.moveTo(-0.18, 0.0);
    cx.lineTo(0.18, 0.0);
    cx.lineTo(0.14, -0.12);
    cx.lineTo(-0.14, -0.12);
    cx.closePath();
    cx.moveTo(-0.14, -0.12);
    cx.quadraticCurveTo(0, -0.36, 0.14, -0.12);
    oval(cx, -0.32, -0.06, 0.07, 0.07);
    oval(cx, 0.32, -0.06, 0.07, 0.07);
    stroke(cx, -0.25, -0.06, -0.18, -0.06);
    stroke(cx, 0.25, -0.06, 0.18, -0.06);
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
    for (const [x, h, lean] of [[-0.18, 0.5, -0.15], [0, 0.7, 0], [0.18, 0.55, 0.15]] as const) {
      cx.moveTo(x - 0.07, 0.35);
      cx.lineTo(x - 0.07 + lean, 0.35 - h + 0.1);
      cx.lineTo(x + lean, 0.35 - h);
      cx.lineTo(x + 0.07 + lean, 0.35 - h + 0.1);
      cx.lineTo(x + 0.07, 0.35);
    }
    stroke(cx, -0.32, 0.38, 0.32, 0.38);
  },
  dagger: (cx) => {
    cx.rect(-0.3, 0.12, 0.6, 0.18);
    cx.rect(-0.38, 0.3, 0.76, 0.08);
    stroke(cx, -0.05, 0.12, -0.05, -0.12);
    stroke(cx, 0.05, 0.12, 0.05, -0.12);
    stroke(cx, -0.18, -0.12, 0.18, -0.12);
    stroke(cx, 0, -0.12, 0, -0.38);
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
    oval(cx, 0, -0.16, 0.2, 0.18);
    oval(cx, 0, 0.18, 0.24, 0.2);
    stroke(cx, -0.08, -0.36, -0.1, -0.44);
    stroke(cx, 0, -0.34, 0, -0.46);
    stroke(cx, 0.08, -0.36, 0.1, -0.44);
    oval(cx, -0.08, -0.17, 0.04, 0.03);
    oval(cx, 0.08, -0.17, 0.04, 0.03);
    stroke(cx, -0.08, -0.06, 0.08, -0.06);
    cx.rect(-0.34, 0.38, 0.68, 0.07);
  },
  inkwellSet: (cx) => {
    cx.rect(-0.4, 0.25, 0.8, 0.1);
    cx.rect(-0.28, 0.0, 0.22, 0.25);
    stroke(cx, 0.15, 0.25, 0.3, -0.45);
    cx.moveTo(0.3, -0.45);
    cx.quadraticCurveTo(0.4, -0.2, 0.2, 0.0);
  },
  meteorite: (cx) => {
    cx.moveTo(-0.3, -0.04);
    cx.lineTo(-0.2, -0.3);
    cx.lineTo(0.06, -0.38);
    cx.lineTo(0.3, -0.2);
    cx.lineTo(0.32, 0.06);
    cx.lineTo(0.12, 0.2);
    cx.lineTo(-0.18, 0.18);
    cx.closePath();
    stroke(cx, -0.1, -0.16, 0.12, -0.02);
    stroke(cx, 0.0, -0.26, 0.18, -0.18);
    stroke(cx, -0.16, 0.18, -0.06, 0.36);
    stroke(cx, 0.16, 0.16, 0.06, 0.36);
    cx.rect(-0.28, 0.36, 0.56, 0.07);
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
    cx.moveTo(-0.3, 0.32);
    cx.lineTo(-0.3, -0.06);
    cx.quadraticCurveTo(-0.3, -0.38, 0, -0.38);
    cx.quadraticCurveTo(0.3, -0.38, 0.3, -0.06);
    cx.lineTo(0.3, 0.32);
    stroke(cx, 0, -0.38, 0, -0.48);
    stroke(cx, -0.05, -0.44, 0.05, -0.44);
    oval(cx, 0, 0.06, 0.13, 0.13);
    oval(cx, -0.05, 0.05, 0.03, 0.03);
    oval(cx, 0.05, 0.05, 0.03, 0.03);
    cx.rect(-0.36, 0.32, 0.72, 0.1);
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
    cx.moveTo(-0.42, 0.15);
    cx.lineTo(0.42, 0.15);
    cx.lineTo(0.3, 0.32);
    cx.lineTo(-0.32, 0.32);
    cx.closePath();
    stroke(cx, -0.12, 0.15, -0.12, -0.42);
    stroke(cx, 0.14, 0.15, 0.14, -0.32);
    cx.rect(-0.24, -0.34, 0.24, 0.2);
    cx.rect(0.04, -0.24, 0.2, 0.16);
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
    cx.rect(-0.3, 0.05, 0.6, 0.25);
    oval(cx, 0, 0.05, 0.3, 0.07);
    cx.moveTo(-0.3, 0.05);
    cx.lineTo(-0.2, -0.35);
    cx.lineTo(0.3, -0.25);
    cx.lineTo(0.3, 0.05);
  },
  spyglass: (cx) => {
    cx.rect(-0.42, -0.06, 0.3, 0.14);
    cx.rect(-0.12, -0.05, 0.28, 0.12);
    cx.rect(0.16, -0.04, 0.24, 0.1);
    stroke(cx, -0.3, 0.08, -0.3, 0.3);
    stroke(cx, 0.2, 0.06, 0.2, 0.3);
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
};

/** where each sketch has its stone, if it has one (x, y, r: the sketch's units) */
const STONES: Partial<Record<DecorId, readonly [number, number, number]>> = {
  amulet: [0, 0.08, 0.06], brooch: [0, 0.16, 0.06], crown: [0, -0.02, 0.06], dagger: [0, -0.4, 0.05],
  gemDish: [0, -0.04, 0.05], gemTray: [0, -0.4, 0.05], goblet: [0, -0.18, 0.06], idol: [0.08, -0.17, 0.03], pearls: [0, 0.32, 0.07],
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
