// The training yard's one painted sheet (world/places/yard.ts): a straw target's face (512 px), eight boards side by side
// (512 by 256: the barrels' staves, the table), and squares of 256 of straw, sackcloth, a practice shield's face, the tally
// board's chalk, plain cloth and the three classes' banners. Its cloths, shield and straw are near white where a vertex's
// colour tints them. 1024 by 768: 3.1 MB on the GPU, 4.2 with its levels, one draw for all that stands still.
import type { CanvasTexture, Geometry } from '../engine/api/index.ts';
import { canvasOf, ctx2d, textureFromCanvas } from '../core/textures';
import { mulberry, TAU } from '../util';

const CELL = 256;
const SHEET = { across: 4, down: 3 };
/** each picture's place on the sheet: across, down, how wide and how tall, in squares */
const CELLS = {
  target: [0, 0, 2, 2], boards: [2, 0, 2, 1], straw: [2, 1, 1, 1], shield: [3, 1, 1, 1],
  board: [0, 2, 1, 1], cloth: [1, 2, 1, 1], sack: [2, 2, 1, 1], banners: [3, 2, 1, 1],
} as const;
/** the boards on it, each a column */
export const BOARDS = 8;
/** px kept off a picture's edge, so its smaller levels take none of its neighbour */
const INSET = 5;

/** the flags' pictures on the sheet, for the wind to tell how far down one a point is: their top, their height (of the
 *  sheet's), and how many of them the sheet's width would hold */
export const FLAGS_AT = {
  top: 1 - (CELLS.banners[1] * CELL + INSET) / (CELL * SHEET.down),
  tall: (CELL - INSET * 2) / (CELL * SHEET.down),
  columns: SHEET.across * 3,
};

type Pen = CanvasRenderingContext2D;

/** `g`'s uvs (0 to 1) laid in square `cell`; `part` of `parts` columns of it */
export function inCell(g: Geometry, cell: keyof typeof CELLS, part = 0, parts = 1): Geometry {
  const [across, down, cw, ch] = CELLS[cell], uv = g.attributes.uv, inset = parts > 3 ? 2 : INSET;
  const wide = CELL * cw / parts, x0 = across * CELL + part * wide + inset, y0 = down * CELL + INSET;
  const w = wide - inset * 2, h = CELL * ch - INSET * 2;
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

/** a target's face (512 px): a rope of straw coiled from its middle and stitched, each turn round in the light, its rings
 *  painted over it and rubbed through on the coils' backs, worn round the middle by arrows */
function target(g: Pen, rng: () => number): void {
  const size = CELL * 2, mid = size / 2, turn = 15;
  g.fillStyle = '#a37c3a';
  g.fillRect(0, 0, size, size);
  // the straw, laid along the coil
  for (let k = 0; k < 9000; k++) {
    const r = Math.sqrt(rng()) * mid * 1.02, a = rng() * TAU, sweep = (10 + rng() * 34) / Math.max(12, r);
    g.strokeStyle = STRAWS[Math.floor(rng() * STRAWS.length)];
    g.globalAlpha = 0.7;
    g.lineWidth = 0.8 + rng() * 1.3;
    g.beginPath();
    g.arc(mid, mid, r, a, a + sweep);
    g.stroke();
  }
  // the paint, ring in ring, thin enough that the straw shows
  g.globalAlpha = 0.84;
  for (const [r, colour] of [[204, '#e4dcc6'], [158, '#9a3226'], [110, '#e4dcc6'], [60, '#9a3226']] as const) {
    g.fillStyle = colour;
    g.beginPath();
    g.arc(mid, mid, r, 0, TAU);
    g.fill();
  }
  g.globalAlpha = 1;
  for (let k = 0; k < 2600; k++) {
    const r = Math.sqrt(rng()) * 206, a = rng() * TAU, sweep = (6 + rng() * 22) / Math.max(12, r);
    g.strokeStyle = rng() < 0.55 ? `rgba(222,188,112,${0.1 + rng() * 0.3})` : `rgba(60,34,12,${0.05 + rng() * 0.16})`;
    g.lineWidth = 0.8 + rng();
    g.beginPath();
    g.arc(mid, mid, r, a, a + sweep);
    g.stroke();
  }
  // each turn's shade at its seams and light along its back, and the stitches that hold it to the next
  for (let r = turn / 2; r < mid; r += turn) {
    for (const [off, wide, colour] of [[0, 5, 'rgba(48,28,10,.2)'], [0, 2, 'rgba(40,22,8,.42)'], [turn / 2, 4.5, 'rgba(255,240,200,.1)']] as const) {
      g.strokeStyle = colour;
      g.lineWidth = wide;
      g.beginPath();
      g.arc(mid, mid, r + off, 0, TAU);
      g.stroke();
    }
    const stitches = Math.round(r * 0.24) + 5;
    for (let k = 0; k < stitches; k++) {
      const a = (k / stitches) * TAU + r * 1.7;
      g.strokeStyle = 'rgba(92,64,30,.34)';
      g.lineWidth = 1.6;
      g.beginPath();
      g.moveTo(mid + Math.cos(a) * (r - 3), mid + Math.sin(a) * (r - 3));
      g.lineTo(mid + Math.cos(a + 7 / r) * (r + 5), mid + Math.sin(a + 7 / r) * (r + 5));
      g.stroke();
    }
  }
  // (old arrows' holes, close round the middle, each with its straw pushed up pale beside it)
  for (let k = 0; k < 26; k++) {
    const a = rng() * TAU, r = rng() * rng() * 180, x = mid + Math.cos(a) * r, y = mid + Math.sin(a) * r, wide = 2 + rng() * 1.2;
    g.fillStyle = 'rgba(236,206,140,.6)';
    g.beginPath();
    g.arc(x + 1, y + 1.2, wide + 1.2, 0, TAU);
    g.fill();
    g.fillStyle = 'rgba(30,17,7,.9)';
    g.beginPath();
    g.arc(x, y, wide, 0, TAU);
    g.fill();
  }
}

/** eight oak boards standing side by side, each its own tone, its grain up it, its edges in shade */
function boards(g: Pen, rng: () => number): void {
  const wide = CELL * 2 / BOARDS, tones = ['#7d5b3b', '#876442', '#735233', '#805e3e', '#775738', '#8a6847', '#7a593a', '#6d4e32'];
  for (let k = 0; k < BOARDS; k++) {
    const x0 = k * wide, knot = [x0 + wide * (0.3 + rng() * 0.4), CELL * (0.2 + rng() * 0.6)], bow = rng() * TAU;
    g.save();
    g.beginPath();
    g.rect(x0, 0, wide, CELL);
    g.clip();
    g.fillStyle = tones[k];
    g.fillRect(x0, 0, wide, CELL);
    for (let n = 0; n < 46; n++) {
      const x = x0 + rng() * wide, dark = rng() < 0.62;
      g.strokeStyle = dark ? `rgba(44,26,13,${0.06 + rng() * 0.17})` : `rgba(196,160,116,${0.05 + rng() * 0.13})`;
      g.lineWidth = 0.6 + rng() * 1.7;
      g.beginPath();
      for (let up = 0; up <= CELL; up += 16) {
        // (the grain parts round the board's one knot)
        const near = Math.exp(-(((up - knot[1]) / 26) ** 2)), side = Math.sign(x - knot[0]) || 1;
        g.lineTo(x + Math.sin(up * 0.018 + bow) * 2.2 + side * near * 7 * (k % 3 === 0 ? 1 : 0), up);
      }
      g.stroke();
    }
    if (k % 3 === 0) {
      for (const [r, colour] of [[6.5, 'rgba(84,50,24,.5)'], [3.4, 'rgba(48,27,12,.75)']] as const) {
        g.fillStyle = colour;
        g.beginPath();
        g.ellipse(knot[0], knot[1], r * 0.72, r * 1.25, 0, 0, TAU);
        g.fill();
      }
    }
    const shade = g.createLinearGradient(x0, 0, x0 + wide, 0);
    for (const [at, by] of [[0, 0.62], [0.09, 0.16], [0.24, 0], [0.76, 0], [0.91, 0.16], [1, 0.62]]) shade.addColorStop(at, `rgba(34,18,7,${by})`);
    g.fillStyle = shade;
    g.fillRect(x0, 0, wide, CELL);
    g.restore();
  }
}

/** sackcloth: coarse threads over and under, uneven, blotched with dust */
function sack(g: Pen, rng: () => number): void {
  g.fillStyle = '#a89c84';
  g.fillRect(0, 0, CELL, CELL);
  const step = 4;
  for (let row = 0; row < CELL / step; row++) {
    const thick = 0.85 + rng() * 0.3;
    for (let col = 0; col < CELL / step; col++) {
      const over = (row + col) % 2 === 0, by = 0.8 + rng() * 0.2;
      g.fillStyle = over ? `rgba(248,238,214,${0.5 * by * thick})` : `rgba(222,208,178,${0.34 * by})`;
      if (over) g.fillRect(col * step - 0.4, row * step + 0.6, step + 0.8, step - 1.3);
      else g.fillRect(col * step + 0.6, row * step - 0.4, step - 1.3, step + 0.8);
    }
  }
  for (let k = 0; k < 40; k++) {
    g.fillStyle = rng() < 0.6 ? 'rgba(70,54,34,.045)' : 'rgba(255,246,226,.05)';
    g.beginPath();
    g.ellipse(rng() * CELL, rng() * CELL, 14 + rng() * 40, 8 + rng() * 22, rng() * TAU, 0, TAU);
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

/** a plain weave, near white, soft folds down it */
function cloth(g: Pen, rng: () => number, x0 = 0, wide = CELL): void {
  g.fillStyle = '#e4e0d8';
  g.fillRect(x0, 0, wide, CELL);
  for (let y = 0; y < CELL; y += 2) {
    g.fillStyle = `rgba(40,34,28,${0.012 + rng() * 0.03})`;
    g.fillRect(x0, y, wide, 1);
  }
  for (let k = 0; k < wide / 9; k++) {
    g.fillStyle = `rgba(60,48,36,${0.012 + rng() * 0.03})`;
    g.fillRect(x0 + rng() * wide, 0, 2 + rng() * 7, CELL);
  }
}

/** the three banners, a column each: a dark field, its hem and the class's mark pale on it, so one tint colours both */
function banners(g: Pen, rng: () => number): void {
  const wide = CELL / MARKS.length;
  MARKS.forEach((mark, k) => {
    const x0 = k * wide;
    cloth(g, rng, x0, wide);
    g.fillStyle = 'rgba(12,10,10,.5)';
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
  const draws = { target, boards, straw, shield, board, cloth, sack, banners };
  (Object.keys(CELLS) as (keyof typeof CELLS)[]).forEach((name, k) => {
    const [across, down, w, h] = CELLS[name];
    g.save();
    g.beginPath();
    g.rect(across * CELL, down * CELL, w * CELL, h * CELL);
    g.clip();
    g.translate(across * CELL, down * CELL);
    draws[name](g, mulberry(6200 + k));
    g.restore();
  });
  const picture = textureFromCanvas(c);
  picture.anisotropy = 4;
  return picture;
}
