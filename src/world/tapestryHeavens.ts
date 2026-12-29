// The heavens on the library's tapestry (libraryTapestry.ts), from the middle out: the sun with its face, the planets on
// their two rings, the dial of hours, the moon through its month.
import { circle, cord, DEEP_GOLD, GOLD, H, IVORY, NIGHT, PALE_GOLD, type Pen, pick, type Rng, satin, type Spot, star, TAU, type Thread, traced, W } from './tapestryStitches';

/** the heavens' middle and their rings, out from it (px) */
export const SUN = { x: W / 2, y: H / 2, face: 56, rays: 108 };
const RING = { inner: 128, outer: 160, hours: [186, 222], moons: 263 } as const;

const about = (turn: number, r: number): Spot => [SUN.x + Math.cos(turn) * r, SUN.y + Math.sin(turn) * r];


/** The sun in splendour: sixteen rays, straight and waving in turn, about a face. */
export function sun(cx: Pen, rng: Rng): void {
  const { x, y, face, rays } = SUN;
  const light = cx.createRadialGradient(x, y, face * 0.8, x, y, rays * 1.5);
  light.addColorStop(0, 'rgba(255,214,130,0.42)');
  light.addColorStop(1, 'rgba(255,214,130,0)');
  cx.fillStyle = light;
  circle(cx, x, y, rays * 1.5)();
  cx.fill();
  for (let k = 0; k < 16; k++) {
    const turn = (k / 16) * TAU - Math.PI / 2, long = k % 2 ? rays * 0.88 : rays, half = 0.165;
    for (const side of [-1, 1]) {
      const edge = Array.from({ length: 9 }, (_, i): Spot => {
        const t = i / 8, sway = k % 2 ? Math.sin(t * Math.PI * 2) * 0.075 : 0;
        return about(turn + side * half * (1 - t) + sway, face - 3 + (long - face + 3) * t);
      });
      const spine = Array.from({ length: 9 }, (_, i): Spot => {
        const t = i / 8, sway = k % 2 ? Math.sin(t * Math.PI * 2) * 0.075 : 0;
        return about(turn + sway, face - 3 + (long - face + 3) * t);
      });
      satin(cx, rng, () => traced(cx, [...edge, ...spine.reverse()]), about(turn, (face + long) / 2), rays / 2, turn + side * 0.55, side < 0 ? PALE_GOLD : DEEP_GOLD);
    }
  }
  // (its disc in stitches out from its middle, lit from over its left shoulder)
  cx.lineWidth = 2.1;
  for (let k = 0; k < 300; k++) {
    const turn = (k / 300) * TAU, lit = 0.5 + 0.5 * Math.cos(turn + 2.3), from = about(turn, 3 + rng() * 14), to = about(turn, face);
    cx.strokeStyle = (lit + (rng() - 0.5) * 0.5 > 0.66 ? PALE_GOLD : lit + (rng() - 0.5) * 0.4 > 0.25 ? GOLD : DEEP_GOLD)[rng() < 0.5 ? 1 : 2];
    cx.beginPath();
    cx.moveTo(...from);
    cx.lineTo(...to);
    cx.stroke();
  }
  circle(cx, x, y, 18)();
  cx.fillStyle = '#e4bd68';
  cx.fill();
  visage(cx);
  cord(cx, circle(cx, x, y, face), 4, GOLD);
}

/** The sun's face, drawn in brown thread: brows run down into the nose, heavy lids, a closed and quiet mouth. */
function visage(cx: Pen): void {
  const { x, y } = SUN, line = (wide: number, draw: () => void): void => {
    cx.lineWidth = wide;
    cx.beginPath();
    draw();
    cx.stroke();
  };
  for (const s of [-1, 1]) {
    const blush = cx.createRadialGradient(x + s * 25, y + 14, 0, x + s * 25, y + 14, 14);
    blush.addColorStop(0, 'rgba(190,84,40,0.5)');
    blush.addColorStop(1, 'rgba(190,84,40,0)');
    cx.fillStyle = blush;
    circle(cx, x + s * 25, y + 14, 14)();
    cx.fill();
    // (the eye: white under a heavy lid, looking out)
    cx.fillStyle = '#f7ecd0';
    cx.beginPath();
    cx.moveTo(x + s * 9, y - 8);
    cx.quadraticCurveTo(x + s * 19, y - 18, x + s * 31, y - 7);
    cx.quadraticCurveTo(x + s * 19, y - 1, x + s * 9, y - 8);
    cx.fill();
    cx.fillStyle = '#4a2a10';
    circle(cx, x + s * 20, y - 9, 4.2)();
    cx.fill();
    cx.strokeStyle = '#5a3412';
    line(2.6, () => { cx.moveTo(x + s * 8, y - 8); cx.quadraticCurveTo(x + s * 19, y - 19, x + s * 32, y - 7); });
    line(1.3, () => { cx.moveTo(x + s * 11, y - 5); cx.quadraticCurveTo(x + s * 19, y, x + s * 29, y - 5); });
    line(2.4, () => { cx.moveTo(x + s * 36, y - 17); cx.quadraticCurveTo(x + s * 20, y - 32, x + s * 7, y - 19); cx.quadraticCurveTo(x + s * 4, y - 4, x + s * 6, y + 9); });
    line(1.6, () => { cx.moveTo(x + s * 6, y + 9); cx.quadraticCurveTo(x + s * 10, y + 13, x + s * 4, y + 15); });
  }
  line(1.8, () => { cx.moveTo(x - 4, y + 15); cx.quadraticCurveTo(x, y + 18, x + 4, y + 15); });
  cx.fillStyle = '#a4452a';
  traced(cx, [[x - 15, y + 26], [x - 5, y + 22.5], [x, y + 24.5], [x + 5, y + 22.5], [x + 15, y + 26], [x + 6, y + 32], [x - 6, y + 32]]);
  cx.fill();
  line(1.7, () => { cx.moveTo(x - 17, y + 25); cx.quadraticCurveTo(x, y + 30, x + 17, y + 25); });
  line(1.4, () => { cx.moveTo(x - 7, y + 39); cx.quadraticCurveTo(x, y + 42, x + 7, y + 39); });
}

/** The planets on their two rings, each a ball of thread lit by the sun, one with a ring of its own. */
export function planets(cx: Pen, rng: Rng): void {
  for (const r of [RING.inner, RING.outer]) cord(cx, circle(cx, SUN.x, SUN.y, r), 2.2, DEEP_GOLD);
  const balls: readonly (readonly [number, number, number, Thread, boolean?])[] = [
    [RING.inner, 0.6, 8, ['#7b8794', '#b3bdc6', '#e8eef2']], [RING.inner, 2.75, 10, ['#a5824a', '#e2c78a', '#fff0c4']], [RING.inner, 4.55, 9, ['#5f241c', '#a9452f', '#dc7d56']],
    [RING.outer, 1.75, 13, ['#7a4a2a', '#bf8a58', '#ecc795']], [RING.outer, 3.7, 11, ['#6d5a33', '#b89c5e', '#ead9a2'], true], [RING.outer, 5.65, 11, ['#1e4a52', '#3f8790', '#9ad2cf']],
  ];
  for (const [r, turn, size, thread, ringed] of balls) {
    const [x, y] = about(turn, r);
    circle(cx, x + 1, y + 1.6, size + 1.4)();
    cx.fillStyle = 'rgba(4,6,16,0.55)';
    cx.fill();
    satin(cx, rng, circle(cx, x, y, size), [x, y], size, turn + 1.1, thread);
    // (its far side from the sun in shade)
    const shade = cx.createLinearGradient(x - Math.cos(turn) * size, y - Math.sin(turn) * size, x + Math.cos(turn) * size, y + Math.sin(turn) * size);
    shade.addColorStop(0.35, 'rgba(8,10,28,0)');
    shade.addColorStop(1, 'rgba(8,10,28,0.72)');
    cx.fillStyle = shade;
    circle(cx, x, y, size)();
    cx.fill();
    if (ringed) cord(cx, () => { cx.beginPath(); cx.ellipse(x, y, size * 1.8, size * 0.55, -0.45, -0.35, Math.PI + 0.35); }, 2.2, PALE_GOLD);
  }
}

/** A numeral's strokes (x across, y down, -1..1 of its half height), its letters side by side. */
function numeral(value: number): { strokes: Spot[][]; wide: number } {
  const text = ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'][value];
  const widths = { I: 0.62, V: 1.3, X: 1.3 }, strokes: Spot[][] = [];
  let at = 0;
  for (const letter of text as Iterable<'I' | 'V' | 'X'>) {
    const [l, r, m] = [at + 0.12, at + widths[letter] - 0.12, at + widths[letter] / 2];
    if (letter === 'I') strokes.push([[m, -1], [m, 1]]);
    if (letter === 'V') strokes.push([[l, -1], [m, 1]], [[m, 1], [r, -1]]);
    if (letter === 'X') strokes.push([[l, -1], [r, 1]], [[r, -1], [l, 1]]);
    at += widths[letter];
  }
  return { strokes, wide: at };
}

/** The dial of hours: a band of night between two cords, its twelve numerals in gold, the hour's quarters ticked. */
export function hours(cx: Pen, rng: Rng): void {
  const [near, far] = RING.hours, middle = (near + far) / 2, high = (far - near) * 0.27;
  cx.strokeStyle = '#0f1736';
  cx.lineWidth = far - near;
  circle(cx, SUN.x, SUN.y, middle)();
  cx.stroke();
  cx.lineWidth = 1.5;
  for (let k = 0; k < 720; k++) {
    const turn = (k / 720) * TAU;
    cx.strokeStyle = pick(NIGHT, rng);
    cx.beginPath();
    cx.moveTo(...about(turn, near));
    cx.lineTo(...about(turn, far));
    cx.stroke();
  }
  for (let k = 0; k < 144; k++) {
    const turn = (k / 144) * TAU, long = k % 12 === 6 ? 9 : k % 3 ? 3.5 : 6;
    cx.strokeStyle = PALE_GOLD[1];
    cx.lineWidth = k % 3 ? 1 : 1.7;
    cx.beginPath();
    cx.moveTo(...about(turn, far - 3));
    cx.lineTo(...about(turn, far - 3 - long));
    cx.stroke();
    if (k % 12 === 6) star(cx, ...about(turn, middle - 2), 6.5, 4, PALE_GOLD, 0.3);
  }
  for (let hour = 0; hour < 12; hour++) {
    const { strokes, wide } = numeral(hour), turn = (hour / 12) * TAU;
    cx.save();
    cx.translate(...about(turn - Math.PI / 2, middle - 1.5));
    cx.rotate(turn);
    for (const [[ax, ay], [bx, by]] of strokes) {
      cord(cx, () => traced(cx, [[(ax - wide / 2) * high, ay * high], [(bx - wide / 2) * high, by * high]], { open: true }), 2.7, PALE_GOLD);
    }
    cx.restore();
  }
  for (const r of RING.hours) cord(cx, circle(cx, SUN.x, SUN.y, r), 3.2, GOLD);
}

/** The moon through its month on the outer ring: full over the sun, new under it, waxing up the left side. */
export function moons(cx: Pen, rng: Rng): void {
  const size = 21;
  cord(cx, circle(cx, SUN.x, SUN.y, RING.moons), 3, GOLD);
  for (let k = 0; k < 24; k++) if (k % 3) star(cx, ...about((k / 24) * TAU - Math.PI / 2, RING.moons), k % 3 === 1 ? 7 : 7, 4, PALE_GOLD, 0.3);
  for (let k = 0; k < 8; k++) {
    const [x, y] = about((k / 8) * TAU - Math.PI / 2, RING.moons), lit = Math.abs(1 - k / 4), waning = k > 0 && k < 4;
    satin(cx, rng, circle(cx, x, y, size + 7), [x, y], size + 7, 0.4, NIGHT);
    satin(cx, rng, circle(cx, x, y, size), [x, y], size, 0.4, ['#1c274e', '#2a3768', '#384880'], 'rgba(150,170,220,0.5)');
    // (the lit side out to the limb, in to a line that is half an ellipse: as the month has it, never a second disc)
    if (lit > 0) {
      const side = waning ? -1 : 1, bulge = lit * 2 - 1;
      const limb = Array.from({ length: 25 }, (_, i): Spot => {
        const turn = -Math.PI / 2 + (i / 24) * Math.PI;
        return [x + side * Math.cos(turn) * size, y + Math.sin(turn) * size];
      });
      const line = Array.from({ length: 25 }, (_, i): Spot => {
        const turn = Math.PI / 2 - (i / 24) * Math.PI;
        return [x - side * Math.cos(turn) * size * bulge, y + Math.sin(turn) * size];
      });
      const path = (): void => traced(cx, [...limb, ...line]);
      satin(cx, rng, path, [x, y], size, 0.4, IVORY, 'rgba(80,70,50,0.6)');
      cx.save();
      path();
      cx.clip();
      cx.fillStyle = 'rgba(150,136,104,0.42)';
      for (const [dx, dy, r] of [[-6, -7, 5], [5, -2, 6.5], [-3, 7, 4.5], [9, 9, 3.5], [-12, 2, 3]]) {
        circle(cx, x + dx, y + dy, r)();
        cx.fill();
      }
      cx.restore();
    }
    cord(cx, circle(cx, x, y, size + 7), 3, GOLD);
  }
}
