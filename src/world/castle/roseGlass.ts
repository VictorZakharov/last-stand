// The rose window over the hall's way out: its glass, one leaded picture of twelve petals about the Marshal's star, and the
// stone it's held in, thin bars that follow the picture's own lines (`ROSE`, in metres), so all between them is glass.
// Counters of colour let into a plate of stone, as it was, read as a painted shield.
import { Node, type LitMaterial } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { mulberry, TAU } from '../../util';
import { board, framed } from './joinery';
import type { CastleMats } from './mats';
import { put } from './wallwork';

/** The rose's lines: the glass's reach, the eye in its middle, its petals' foot, where their round heads spring, and the
 *  roundels between the heads (m). */
const PETALS = 12;
const HALF_PETAL = Math.PI / PETALS;
const SPRUNG = 0.82;
const ROSE = {
  glass: 1.3, eye: 0.29, foot: 0.33,
  /** a head's middle out from the rose's, and how wide it is: from one bar to the next */
  head: SPRUNG * Math.cos(HALF_PETAL), wide: SPRUNG * Math.sin(HALF_PETAL),
  roundel: { out: 1.115, r: 0.145 },
} as const;

/** the picture's side (px): all of the glass across it */
export const ROSE_PX = 512;
const LEAD = '#1d1a26';
const GLASS = {
  ruby: ['#a8242b', '#c4373a', '#8f1c2c'], blue: ['#23509a', '#2f68b8', '#1d3f80'], sea: ['#1f6f86', '#2a8a96', '#1a5a78'],
  gold: ['#f2b941', '#ffd36a', '#dd9a2c'], pearl: ['#f6e8b8', '#fff4cf', '#e3cf98'], leaf: ['#4d8a46', '#6aa553', '#3b7040'],
} as const;
type Glass = keyof typeof GLASS;

/** The rose's glass as painted. */
export function roseGlass(ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D): ImageData {
  const random = mulberry(612);
  const scale = ROSE_PX / 2 / ROSE.glass;
  const of = (kind: Glass): string => GLASS[kind][Math.floor(random() * 3)];
  /** a piece of glass in its lead, its outline drawn by `trace` */
  const piece = (kind: Glass, lead: number, trace: () => void): void => {
    ctx.beginPath();
    trace();
    ctx.closePath();
    ctx.fillStyle = of(kind);
    ctx.fill();
    ctx.strokeStyle = LEAD;
    ctx.lineWidth = lead / scale;
    ctx.stroke();
  };
  const disc = (x: number, y: number, r: number, kind: Glass, lead = 3): void => piece(kind, lead, () => ctx.arc(x, y, r, 0, TAU));
  ctx.fillStyle = LEAD;
  ctx.fillRect(0, 0, ROSE_PX, ROSE_PX);
  ctx.save();
  ctx.translate(ROSE_PX / 2, ROSE_PX / 2);
  ctx.scale(scale, scale);
  ctx.lineJoin = 'round';
  // --- the ground: small panes in rings, blue going to sea-green ---
  const rings = [0.3, 0.52, 0.74, 0.93, 1.06, 1.18, 1.32];
  for (let ring = 1; ring < rings.length; ring++) {
    const count = ring < 3 ? 24 : 48;
    for (let k = 0; k < count; k++) {
      const [from, to] = [(k / count) * TAU, ((k + 1) / count) * TAU];
      piece((k + ring) % 3 ? 'blue' : 'sea', 2, () => {
        ctx.arc(0, 0, rings[ring], from, to);
        ctx.arc(0, 0, rings[ring - 1], to, from, true);
      });
    }
  }
  for (let k = 0; k < PETALS; k++) {
    const red = k % 2 === 0;
    ctx.save();
    ctx.rotate((k * TAU) / PETALS);
    // --- a petal: its border, a leaf of the other colour up its middle, a flower in its head ---
    piece(red ? 'ruby' : 'blue', 4, () => {
      ctx.moveTo(ROSE.foot * Math.sin(HALF_PETAL), -ROSE.foot * Math.cos(HALF_PETAL));
      ctx.lineTo(ROSE.wide, -ROSE.head);
      ctx.arc(0, -ROSE.head, ROSE.wide, 0, Math.PI, true);
      ctx.lineTo(-ROSE.foot * Math.sin(HALF_PETAL), -ROSE.foot * Math.cos(HALF_PETAL));
    });
    for (const [side, kind] of [[-1, 'leaf'], [1, 'leaf']] as const) piece(kind, 2.4, () => {
      ctx.moveTo(0, -0.4);
      ctx.quadraticCurveTo(side * 0.125, -0.54, side * 0.05, -0.68);
      ctx.quadraticCurveTo(side * 0.02, -0.56, 0, -0.4);
    });
    piece('pearl', 2.4, () => {
      ctx.moveTo(0, -0.4);
      ctx.quadraticCurveTo(0.06, -0.55, 0, -0.68);
      ctx.quadraticCurveTo(-0.06, -0.55, 0, -0.4);
    });
    for (let leaf = 0; leaf < 6; leaf++) {
      const way = (leaf / 6) * TAU;
      disc(Math.sin(way) * 0.085, -ROSE.head - 0.02 - Math.cos(way) * 0.085, 0.052, red ? 'gold' : 'ruby', 2.4);
    }
    disc(0, -ROSE.head - 0.02, 0.05, 'pearl', 2.6);
    // --- the roundel by it: a quatrefoil ---
    ctx.rotate(HALF_PETAL);
    disc(0, -ROSE.roundel.out, ROSE.roundel.r, red ? 'gold' : 'ruby', 4);
    for (let leaf = 0; leaf < 4; leaf++) {
      const way = ((leaf + 0.5) / 4) * TAU;
      disc(Math.sin(way) * 0.058, -ROSE.roundel.out - Math.cos(way) * 0.058, 0.046, red ? 'ruby' : 'gold', 2);
    }
    disc(0, -ROSE.roundel.out, 0.026, 'pearl', 2);
    ctx.restore();
  }
  // --- the eye: the Marshal's star ---
  disc(0, 0, ROSE.eye, 'gold', 4);
  disc(0, 0, ROSE.eye * 0.86, 'blue', 3);
  for (let k = 0; k < 8; k++) {
    ctx.save();
    ctx.rotate((k * TAU) / 8);
    const long = k % 2 ? 0.15 : 0.225;
    for (const side of [-1, 1]) piece(side < 0 ? 'gold' : 'pearl', 2, () => {
      ctx.moveTo(0, -long);
      ctx.lineTo(side * 0.045, -0.075);
      ctx.lineTo(0, 0);
    });
    ctx.restore();
  }
  disc(0, 0, 0.042, 'ruby', 2.4);
  ctx.restore();
  // (the blowpipe's streaks and blisters)
  for (let k = 0; k < 1100; k++) {
    ctx.fillStyle = k % 3 ? '#fffce32e' : '#20143126';
    ctx.fillRect(random() * ROSE_PX, random() * ROSE_PX, 0.7 + random() * 1.8, 1 + random() * 8);
  }
  return ctx.getImageData(0, 0, ROSE_PX, ROSE_PX);
}

/** The rose in a wall's inner `face`, its middle at y. */
export function rose(face: Node, y: number, mats: CastleMats, glass: LitMaterial): void {
  const node = framed(face, 0, y, 0);
  const stone = mats.trim;
  put(node, shapes.circle(ROSE.glass, 56), glass, 0, 0, 0.02).castShadow = false;
  // (its ring: a broad round, a hollow in it, a bead against the glass)
  put(node, shapes.torus(1.385, 0.105, 8, 56), stone, 0, 0, 0.045);
  put(node, shapes.torus(1.272, 0.034, 6, 56), stone, 0, 0, 0.05);
  put(node, shapes.torus(ROSE.eye + 0.02, 0.032, 7, 32), stone, 0, 0, 0.05);
  for (let k = 0; k < PETALS; k++) {
    const petal = framed(node, 0, 0, 0);
    petal.rotation.z = (k * TAU) / PETALS;
    const head = shapes.torus(ROSE.wide, 0.021, 6, 12, Math.PI);
    put(petal, head, stone, 0, ROSE.head, 0.045);
    const between = framed(node, 0, 0, 0);
    between.rotation.z = ((k + 0.5) * TAU) / PETALS;
    board(between, 0.04, SPRUNG - ROSE.eye - 0.02, 0.066, 0, ROSE.eye + 0.02, 0.042, stone, { ease: 0.012 });
    put(between, shapes.torus(ROSE.roundel.r, 0.019, 6, 18), stone, 0, ROSE.roundel.out, 0.045);
  }
}
