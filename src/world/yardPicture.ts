// The training yard's one painted sheet (world/places/yard.ts): six squares of 256 px, a straw target's face, straw, a
// practice shield's face, the tally board's chalk, plain cloth, and the three classes' banners side by side. Its
// cloth, shield and straw are near white where a vertex's colour tints them. 768 by 512: 1.5 MB on the GPU, 2 with its
// levels, one draw for all of it.
import type { CanvasTexture, Geometry } from '../engine/api/index.ts';
import { canvasOf, ctx2d, textureFromCanvas } from '../core/textures';
import { mulberry, TAU } from '../util';

const CELL = 256;
const SHEET = { across: 3, down: 2 };
/** the sheet's squares, across then down */
export const CELLS = { target: 0, straw: 1, shield: 2, board: 3, cloth: 4, banners: 5 } as const;
/** px kept off a square's edge, so its smaller levels take none of its neighbour */
const INSET = 5;

type Pen = CanvasRenderingContext2D;

/** `g`'s uvs (0 to 1) laid in square `cell`; `part` of `parts` columns of it */
export function inCell(g: Geometry, cell: keyof typeof CELLS, part = 0, parts = 1): Geometry {
  const k = CELLS[cell], uv = g.attributes.uv;
  const wide = CELL / parts, x0 = (k % SHEET.across) * CELL + part * wide + INSET, y0 = Math.floor(k / SHEET.across) * CELL + INSET;
  const w = wide - INSET * 2, h = CELL - INSET * 2;
  for (let i = 0; i < uv.count; i++) {
    const u = Math.min(1, Math.max(0, uv.getX(i))), v = Math.min(1, Math.max(0, uv.getY(i)));
    uv.setXY(i, (x0 + u * w) / (CELL * SHEET.across), 1 - (y0 + (1 - v) * h) / (CELL * SHEET.down));
  }
  return g;
}

const STRAWS = ['#e6c878', '#c79f4e', '#f3dd9a', '#a87f38', '#d8b562', '#8a6428'];

/** straw lying along x, stalk over stalk */
function straw(g: Pen, rng: () => number): void {
  g.fillStyle = '#9a7434';
  g.fillRect(0, 0, CELL, CELL);
  for (let k = 0; k < 1500; k++) {
    const x = rng() * CELL, y = rng() * CELL, long = 18 + rng() * 60, lean = (rng() - 0.5) * 0.34;
    g.strokeStyle = STRAWS[Math.floor(rng() * STRAWS.length)];
    g.lineWidth = 0.8 + rng() * 1.6;
    g.beginPath();
    g.moveTo(x - long / 2, y - long * lean / 2);
    g.lineTo(x + long / 2, y + long * lean / 2);
    g.stroke();
  }
}

/** a target's face: a rope of straw coiled from its middle, stitched, its rings painted on it and worn by arrows */
function target(g: Pen, rng: () => number): void {
  const mid = CELL / 2, rings: [number, string][] = [[124, '#c9a655'], [100, '#ded6c0'], [77, '#8c2a20'], [54, '#ded6c0'], [30, '#8c2a20']];
  g.fillStyle = '#b48c42';
  g.fillRect(0, 0, CELL, CELL);
  for (const [r, colour] of rings) {
    g.fillStyle = colour;
    g.beginPath();
    g.arc(mid, mid, r, 0, TAU);
    g.fill();
  }
  // (the coils, each its own dark seam and pale back; the straw showing through the paint)
  for (let r = 6; r < 127; r += 8) {
    g.strokeStyle = 'rgba(52,32,12,.38)';
    g.lineWidth = 1.5;
    g.beginPath();
    g.arc(mid, mid, r, 0, TAU);
    g.stroke();
    for (let k = 0; k < r * 1.5; k++) {
      const a = rng() * TAU, at = r + 1 + rng() * 6, sweep = (4 + rng() * 12) / Math.max(8, r);
      g.strokeStyle = rng() < 0.5 ? `rgba(240,212,140,${0.12 + rng() * 0.3})` : `rgba(70,44,16,${0.1 + rng() * 0.28})`;
      g.lineWidth = 0.7 + rng();
      g.beginPath();
      g.arc(mid, mid, at, a, a + sweep);
      g.stroke();
    }
    // (its stitches slant, close together: few and straight, they read as bricks' joints)
    const stitches = Math.round(r * 0.75) + 5;
    for (let k = 0; k < stitches; k++) {
      const a = (k / stitches) * TAU + r;
      g.strokeStyle = 'rgba(70,46,20,.24)';
      g.lineWidth = 1.1;
      g.beginPath();
      g.moveTo(mid + Math.cos(a) * r, mid + Math.sin(a) * r);
      g.lineTo(mid + Math.cos(a + 5 / r) * (r + 8), mid + Math.sin(a + 5 / r) * (r + 8));
      g.stroke();
    }
  }
  // (old arrows' holes, closest round the middle)
  for (let k = 0; k < 46; k++) {
    const a = rng() * TAU, r = rng() * 92;
    g.fillStyle = 'rgba(28,16,6,.85)';
    g.beginPath();
    g.arc(mid + Math.cos(a) * r, mid + Math.sin(a) * r, 1.4 + rng() * 1.4, 0, TAU);
    g.fill();
  }
}

/** a practice shield: boards painted in two fields (the vertices' colour), hacked down to the wood */
function shield(g: Pen, rng: () => number): void {
  const mid = CELL / 2;
  g.fillStyle = '#e8e2d4';
  g.fillRect(0, 0, CELL, CELL);
  g.fillStyle = '#8f8a80';
  g.fillRect(0, 0, mid, mid);
  g.fillRect(mid, mid, mid, mid);
  for (let x = 0; x < CELL; x += 36) {
    g.fillStyle = 'rgba(20,12,6,.65)';
    g.fillRect(x, 0, 2.5, CELL);
    for (let k = 0; k < 22; k++) {
      g.fillStyle = `rgba(40,26,14,${0.05 + rng() * 0.12})`;
      g.fillRect(x + rng() * 34, rng() * CELL, 1, 20 + rng() * 80);
    }
  }
  for (let k = 0; k < 34; k++) {
    const x = rng() * CELL, y = rng() * CELL, a = rng() * TAU, long = 10 + rng() * 40;
    for (const [off, colour, wide] of [[1.5, 'rgba(20,10,4,.75)', 3], [0, 'rgba(255,232,190,.9)', 1.8]] as const) {
      g.strokeStyle = colour;
      g.lineWidth = wide;
      g.beginPath();
      g.moveTo(x, y + off);
      g.lineTo(x + Math.cos(a) * long, y + off + Math.sin(a) * long);
      g.stroke();
    }
  }
}

/** a class's mark, `s` px to its half height, drawn about (0, 0): a bow and its arrow, a sword, a flame */
const MARKS: readonly ((g: Pen, s: number) => void)[] = [
  (g, s) => {
    g.beginPath();
    g.arc(-s * 0.55, 0, s, -1.1, 1.1);
    g.moveTo(-s * 0.1, -s * 0.89);
    g.lineTo(-s * 0.1, s * 0.89);
    g.moveTo(-s * 0.75, 0);
    g.lineTo(s * 0.8, 0);
    g.moveTo(s * 0.5, -s * 0.22);
    g.lineTo(s * 0.8, 0);
    g.lineTo(s * 0.5, s * 0.22);
    g.stroke();
  },
  (g, s) => {
    g.beginPath();
    g.moveTo(-s * 0.13, s * 0.4);
    g.lineTo(-s * 0.13, -s * 0.72);
    g.lineTo(0, -s);
    g.lineTo(s * 0.13, -s * 0.72);
    g.lineTo(s * 0.13, s * 0.4);
    g.closePath();
    g.fill();
    g.fillRect(-s * 0.45, s * 0.4, s * 0.9, s * 0.13);
    g.fillRect(-s * 0.07, s * 0.5, s * 0.14, s * 0.4);
    g.beginPath();
    g.arc(0, s * 0.94, s * 0.13, 0, TAU);
    g.fill();
  },
  (g, s) => {
    g.beginPath();
    g.moveTo(s * 0.05, -s);
    g.bezierCurveTo(s * 0.15, -s * 0.4, s * 0.7, -s * 0.2, s * 0.58, s * 0.4);
    g.bezierCurveTo(s * 0.5, s, -s * 0.5, s, -s * 0.58, s * 0.4);
    g.bezierCurveTo(-s * 0.62, 0, -s * 0.3, -s * 0.1, -s * 0.28, -s * 0.45);
    g.bezierCurveTo(-s * 0.05, -s * 0.3, s * 0.08, -s * 0.6, s * 0.05, -s);
    g.moveTo(0, -s * 0.05);
    g.bezierCurveTo(-s * 0.35, s * 0.35, -s * 0.2, s * 0.68, 0, s * 0.68);
    g.bezierCurveTo(s * 0.25, s * 0.68, s * 0.3, s * 0.3, 0, -s * 0.05);
    g.fill('evenodd');
  },
];

/** the tally board: a mark a class, and its hits chalked in fives */
function board(g: Pen, rng: () => number): void {
  g.fillStyle = '#23282a';
  g.fillRect(0, 0, CELL, CELL);
  for (let k = 0; k < 60; k++) {
    g.fillStyle = `rgba(210,215,205,${0.01 + rng() * 0.03})`;
    g.beginPath();
    g.ellipse(rng() * CELL, rng() * CELL, 14 + rng() * 40, 4 + rng() * 10, rng() * 0.6, 0, TAU);
    g.fill();
  }
  g.lineCap = 'round';
  const counts = [17, 13, 15];
  MARKS.forEach((mark, row) => {
    const y = 48 + row * 80;
    g.save();
    g.translate(36, y);
    g.strokeStyle = g.fillStyle = 'rgba(232,230,216,.9)';
    g.lineWidth = 3;
    mark(g, 24);
    g.restore();
    g.strokeStyle = 'rgba(232,230,216,.85)';
    for (let n = 0; n < counts[row]; n++) {
      const five = Math.floor(n / 5), x = 80 + five * 45, k = n % 5;
      g.lineWidth = 2.6 + rng();
      g.beginPath();
      if (k < 4) {
        g.moveTo(x + k * 8 + rng() * 2, y - 17 + rng() * 4);
        g.lineTo(x + k * 8 + rng() * 2, y + 15 + rng() * 4);
      } else {
        g.moveTo(x - 6, y + 11);
        g.lineTo(x + 31, y - 11);
      }
      g.stroke();
    }
    if (row < 2) {
      g.strokeStyle = 'rgba(232,230,216,.28)';
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(14, y + 39);
      g.lineTo(242, y + 41);
      g.stroke();
    }
  });
}

/** a plain weave, near white, blotched */
function cloth(g: Pen, rng: () => number, x0 = 0, wide = CELL): void {
  g.fillStyle = '#e4e0d8';
  g.fillRect(x0, 0, wide, CELL);
  for (let y = 0; y < CELL; y += 3) {
    g.fillStyle = `rgba(40,34,28,${0.05 + rng() * 0.08})`;
    g.fillRect(x0, y, wide, 1);
  }
  for (let k = 0; k < wide / 6; k++) {
    g.fillStyle = `rgba(60,48,36,${0.02 + rng() * 0.05})`;
    g.fillRect(x0 + rng() * wide, 0, 1 + rng() * 5, CELL);
  }
}

/** the three banners, a column each: a dark field, its hem and the class's mark pale on it, so one tint colours both */
function banners(g: Pen, rng: () => number): void {
  const wide = CELL / MARKS.length;
  MARKS.forEach((mark, k) => {
    const x0 = k * wide;
    cloth(g, rng, x0, wide);
    g.fillStyle = 'rgba(12,10,10,.62)';
    g.fillRect(x0 + 12, 13, wide - 24, CELL);
    g.save();
    g.translate(x0 + wide / 2, 98);
    // (the cloth is 0.56 m by 1.4 on a column of 1 to 3: the mark drawn wide by what the cloth narrows it)
    g.scale(0.83, 1);
    g.strokeStyle = g.fillStyle = '#f2eee2';
    g.lineWidth = 5;
    g.lineCap = 'round';
    mark(g, 30);
    g.restore();
    g.fillStyle = 'rgba(242,238,226,.8)';
    g.fillRect(x0 + 18, 156, wide - 36, 4);
    g.fillRect(x0 + 18, 166, wide - 36, 2);
  });
}

/** The yard's sheet, drawn. */
export function yardPicture(): CanvasTexture {
  const c = canvasOf(CELL * SHEET.across, CELL * SHEET.down), g = ctx2d(c);
  [target, straw, shield, board, cloth, banners].forEach((draw, k) => {
    g.save();
    g.beginPath();
    g.rect((k % SHEET.across) * CELL, Math.floor(k / SHEET.across) * CELL, CELL, CELL);
    g.clip();
    g.translate((k % SHEET.across) * CELL, Math.floor(k / SHEET.across) * CELL);
    draw(g, mulberry(6200 + k));
    g.restore();
  });
  const picture = textureFromCanvas(c);
  picture.anisotropy = 4;
  return picture;
}
