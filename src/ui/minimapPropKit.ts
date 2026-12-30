// What the minimap's props are painted with (`minimapProps.ts`): the materials, one light from the top left that
// every prop is lit by however it's turned, and the ways a prop is given form under it: a gradient across it, a
// bevel round its edge, faces shaded by the way each turns, a fire's flames. Shapes are `Path2D`s, so one is filled,
// clipped to and stroked again without being traced twice (a ragged one draws its corners from a stream).

/** the props' materials, the same on every battleground (from the owner: "if we use grey for props, it needs to be
 *  consistent between biomes") */
export const PROP_LOOK = {
  stone: '#a39d92',
  wood: '#86603a',
  bark: '#4e3a26',
  leaf: '#4f7d36',
  /** the wood round the village, a little darker than the groves inside it */
  woodLeaf: '#44702f',
  moss: '#5f8a3a',
  iron: '#2c2a2a',
  fire: '#ffa548',
  spirit: '#8fd8ff',
  glow: '#66e3c4',
  gold: '#d6a84a',
  ink: 'rgba(8,6,4,.9)',
  shadow: 'rgba(0,0,0,.55)',
};

/** `hex` (#rrggbb) at `k` times its brightness, as css. */
export function tone(hex: string, k: number, alpha = 1): string {
  const value = parseInt(hex.slice(1), 16);
  const channel = (shift: number): number => Math.min(255, Math.round(((value >> shift) & 255) * k));
  return `rgba(${channel(16)},${channel(8)},${channel(0)},${alpha})`;
}

/** A point of a shape, in metres. */
export interface Point { x: number; z: number }

/** the way to the light in the prop's own frame (the arena's top left, turned back by the prop's turn) */
export const light: Point = { x: -Math.SQRT1_2, z: -Math.SQRT1_2 };

/** Turns the light into the frame of a prop turned `along` radians. */
export function lightFor(along: number): void {
  const cos = Math.cos(-along);
  const sin = Math.sin(-along);
  light.x = -Math.SQRT1_2 * cos + Math.SQRT1_2 * sin;
  light.z = -Math.SQRT1_2 * sin - Math.SQRT1_2 * cos;
}

/** How much a face turned toward (`x`, `z`) faces the light, -1 to 1. */
export function facing(x: number, z: number): number {
  const length = Math.hypot(x, z) || 1;
  return (x * light.x + z * light.z) / length;
}

/** A gradient across `r` m round (`x`, `z`), lit at its light side, dark at the other. */
export function sheen(c: CanvasRenderingContext2D, hex: string, r: number, x = 0, z = 0, bright = 1.3,
  dark = 0.66): CanvasGradient {
  const gradient = c.createLinearGradient(x + light.x * r, z + light.z * r, x - light.x * r, z - light.z * r);
  gradient.addColorStop(0, tone(hex, bright));
  gradient.addColorStop(0.45, tone(hex, 1));
  gradient.addColorStop(1, tone(hex, dark));
  return gradient;
}

/** A round thing's gradient: its brightest point toward the light, darkening to its rim, `r` m round (`x`, `z`). */
export function dome(c: CanvasRenderingContext2D, hex: string, r: number, x = 0, z = 0, bright = 1.4,
  dark = 0.6): CanvasGradient {
  const gradient = c.createRadialGradient(x + light.x * r * 0.4, z + light.z * r * 0.4, r * 0.05, x, z, r);
  gradient.addColorStop(0, tone(hex, bright));
  gradient.addColorStop(0.55, tone(hex, 1));
  gradient.addColorStop(1, tone(hex, dark));
  return gradient;
}

/** A cylinder lying along x, `side` m either side of its axis: its gradient across it, a highlight on its lit side. */
export function barrel(c: CanvasRenderingContext2D, hex: string, side: number): CanvasGradient {
  const lit = light.z < 0;
  const gradient = c.createLinearGradient(0, lit ? -side : side, 0, lit ? side : -side);
  gradient.addColorStop(0, tone(hex, 0.95));
  gradient.addColorStop(0.28, tone(hex, 1.38));
  gradient.addColorStop(0.62, tone(hex, 0.92));
  gradient.addColorStop(1, tone(hex, 0.55));
  return gradient;
}

/** Fills `shape` in `fill`, casting a soft shadow down and right, and outlines it dark. */
export function solid(c: CanvasRenderingContext2D, px: number, fill: string | CanvasGradient, shape: Path2D): void {
  c.save();
  c.shadowColor = PROP_LOOK.shadow;
  c.shadowBlur = 2.5;
  c.shadowOffsetX = 1.4;
  c.shadowOffsetY = 1.8;
  c.fillStyle = fill;
  c.fill(shape);
  c.restore();
  c.lineWidth = px * 0.9;
  c.strokeStyle = PROP_LOOK.ink;
  c.stroke(shape);
}

/** A bevel round the inside of `shape`, `px` m a pixel: a light band along its lit edge, a dark one along the
 *  other (its outline stroked again inside it, moved off the light and toward it). */
export function bevel(c: CanvasRenderingContext2D, px: number, shape: Path2D, hex: string, wide = 1.3): void {
  const width = px * wide;
  c.save();
  c.clip(shape);
  c.lineWidth = width * 2;
  for (const [k, away] of [[1.7, 1], [0.42, -1]] as const) {
    c.save();
    c.translate(-light.x * width * away, -light.z * width * away);
    c.strokeStyle = tone(hex, k, 0.85);
    c.stroke(shape);
    c.restore();
  }
  c.restore();
}

/** A line from (x0, z0) to (x1, z1) in `ink`, `width` m wide. */
export function line(c: CanvasRenderingContext2D, ink: string | CanvasGradient, width: number, x0: number,
  z0: number, x1: number, z1: number): void {
  c.beginPath();
  c.moveTo(x0, z0);
  c.lineTo(x1, z1);
  c.strokeStyle = ink;
  c.lineWidth = width;
  c.stroke();
}

/** A line cut into stone: dark, a lit edge beside it on its far side from the light. */
export function carved(c: CanvasRenderingContext2D, hex: string, px: number, x0: number, z0: number, x1: number,
  z1: number): void {
  const off = px * 0.8;
  line(c, tone(hex, 1.5, 0.8), px * 0.7, x0 - light.x * off, z0 - light.z * off, x1 - light.x * off, z1 - light.z * off);
  line(c, tone(hex, 0.5, 0.9), px * 0.8, x0, z0, x1, z1);
}

/** A disc round (x, z). */
export function disc(c: CanvasRenderingContext2D, x: number, z: number, r: number, fill: string | CanvasGradient): void {
  c.beginPath();
  c.arc(x, z, r, 0, Math.PI * 2);
  c.fillStyle = fill;
  c.fill();
}

/** A circle's path. */
export function round(r: number, x = 0, z = 0): Path2D {
  const path = new Path2D();
  path.arc(x, z, r, 0, Math.PI * 2);
  return path;
}

/** A closed path through `points`. */
export function polygon(points: readonly Point[]): Path2D {
  const path = new Path2D();
  points.forEach((p, i) => (i ? path.lineTo(p.x, p.z) : path.moveTo(p.x, p.z)));
  path.closePath();
  return path;
}

/** A rectangle's path. */
export function box(x: number, z: number, w: number, h: number): Path2D {
  const path = new Path2D();
  path.rect(x, z, w, h);
  return path;
}

/** `count` corners round the origin at `r` times 0.78 to 1.12, from `rng`, squashed `squash` across. */
export function raggedPoints(r: number, count: number, rng: () => number, squash = 1): Point[] {
  const points: Point[] = [];
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    const d = r * (0.78 + rng() * 0.34);
    points.push({ x: Math.cos(a) * d, z: Math.sin(a) * d * squash });
  }
  return points;
}

/** A ragged round outline traced on `c` (the moss's patches): `points` corners at `r` times 0.78 to 1.12. */
export function ragged(c: CanvasRenderingContext2D, r: number, points: number, rng: () => number): void {
  raggedPoints(r, points, rng).forEach((p, i) => (i ? c.lineTo(p.x, p.z) : c.moveTo(p.x, p.z)));
  c.closePath();
}

/** Split stone: the faces between `rim`'s corners and a peak pushed toward the light, each shaded by the way it
 *  turns, a crack or two across them, its outline dark. */
export function faceted(c: CanvasRenderingContext2D, px: number, hex: string, rim: readonly Point[],
  rng: () => number): void {
  const outline = polygon(rim);
  solid(c, px, tone(hex, 1), outline);
  const peak = { x: light.x * 0.18 * spanOf(rim), z: light.z * 0.18 * spanOf(rim) };
  rim.forEach((a, i) => {
    const b = rim[(i + 1) % rim.length];
    const mid = { x: (a.x + b.x) / 2 - peak.x, z: (a.z + b.z) / 2 - peak.z };
    c.fillStyle = tone(hex, 1 + facing(mid.x, mid.z) * 0.5 + (rng() - 0.5) * 0.1);
    c.fill(polygon([peak, a, b]));
  });
  rim.forEach((p, i) => {
    if (i % 2 === 0) line(c, tone(hex, 0.7, 0.55), px * 0.5, peak.x, peak.z, p.x, p.z);
  });
  c.lineWidth = px * 0.9;
  c.strokeStyle = PROP_LOOK.ink;
  c.stroke(outline);
}

/** How far `points` reach from the origin, at most. */
function spanOf(points: readonly Point[]): number {
  return Math.max(...points.map((p) => Math.hypot(p.x, p.z)));
}

/** A light's glow round (`x`, `z`), `r` m out. */
export function glow(c: CanvasRenderingContext2D, r: number, colour: string, strength = 0.7, x = 0, z = 0): void {
  const halo = c.createRadialGradient(x, z, 0, x, z, r);
  halo.addColorStop(0, tone(colour, 1, strength));
  halo.addColorStop(0.5, tone(colour, 1, strength * 0.35));
  halo.addColorStop(1, tone(colour, 1, 0));
  c.fillStyle = halo;
  c.fillRect(x - r, z - r, r * 2, r * 2);
}

/** A light's glow added over what's drawn round (`x`, `z`), `r` m out: its fire's ring lit, never washed out. */
export function shine(c: CanvasRenderingContext2D, r: number, colour: string, strength = 0.5, x = 0, z = 0): void {
  c.save();
  c.globalCompositeOperation = 'lighter';
  glow(c, r, colour, strength, x, z);
  c.restore();
}

/** A fire seen from above, `r` m: tongues of flame round a white-hot heart, yellow to orange to red at their tips
 *  (`hex` the flame's colour: the braziers' and bonfires' orange, the beacons' spirit blue). */
export function flame(c: CanvasRenderingContext2D, r: number, hex: string, rng: () => number): void {
  const tongues = 7;
  const path = new Path2D();
  for (let i = 0; i <= tongues * 2; i++) {
    const a = (i / (tongues * 2)) * Math.PI * 2 + rng() * 0.15;
    const d = i % 2 ? r * 0.55 : r * (0.85 + rng() * 0.3);
    if (i) path.lineTo(Math.cos(a) * d, Math.sin(a) * d);
    else path.moveTo(Math.cos(a) * d, Math.sin(a) * d);
  }
  path.closePath();
  const heat = c.createRadialGradient(0, 0, 0, 0, 0, r * 1.1);
  heat.addColorStop(0, 'rgba(255,252,230,1)');
  heat.addColorStop(0.3, tone(hex, 1.35));
  heat.addColorStop(0.7, tone(hex, 1));
  heat.addColorStop(1, tone(hex, 0.55, 0.9));
  c.fillStyle = heat;
  c.fill(path);
  disc(c, 0, 0, r * 0.28, 'rgba(255,255,245,.95)');
}

/** A tapering limb from (x0, z0), `w0` m wide, to (x1, z1), `w1` m: a quad with round ends. */
export function limb(x0: number, z0: number, w0: number, x1: number, z1: number, w1: number): Path2D {
  const length = Math.hypot(x1 - x0, z1 - z0) || 1;
  const nx = -(z1 - z0) / length;
  const nz = (x1 - x0) / length;
  const path = new Path2D();
  path.moveTo(x0 + nx * w0 / 2, z0 + nz * w0 / 2);
  path.lineTo(x1 + nx * w1 / 2, z1 + nz * w1 / 2);
  path.arc(x1, z1, w1 / 2, Math.atan2(nz, nx), Math.atan2(nz, nx) + Math.PI);
  path.lineTo(x0 - nx * w0 / 2, z0 - nz * w0 / 2);
  path.arc(x0, z0, w0 / 2, Math.atan2(-nz, -nx), Math.atan2(-nz, -nx) + Math.PI);
  path.closePath();
  return path;
}

/** Round clumps that stand in a ring, each over the next, as one outline: the way round all of them. */
function roundLumps(ring: readonly { x: number; z: number; r: number }[]): Path2D {
  /** the way (rad) from `one`'s middle to where its edge leaves the outline for `next`'s, and from `next`'s to there */
  const meets = ring.map((one, nth) => {
    const next = ring[(nth + 1) % ring.length], [dx, dz] = [next.x - one.x, next.z - one.z];
    const far = Math.hypot(dx, dz), along = (far * far + one.r * one.r - next.r * next.r) / (2 * far);
    const aside = Math.sqrt(Math.max(0, one.r * one.r - along * along));
    // (of the two places they cross, the one out from the ring's middle)
    const [x, z] = [one.x + (dx * along + dz * aside) / far, one.z + (dz * along - dx * aside) / far];
    return { leaves: Math.atan2(z - one.z, x - one.x), comes: Math.atan2(z - next.z, x - next.x) };
  });
  const path = new Path2D();
  ring.forEach((one, nth) => {
    path.arc(one.x, one.z, one.r, meets[(nth + ring.length - 1) % ring.length].comes, meets[nth].leaves);
  });
  path.closePath();
  return path;
}

/** A tree's crown round the origin, `r` m: clumps of leaves, each rounded by the light, the far ones first and the
 *  lit ones over them, a dark heart showing between; `flat`, with no outline and no shadow (a wood of crowns small
 *  and close, which those darkened to black). */
export function crown(c: CanvasRenderingContext2D, r: number, px: number, rng: () => number, leaf = PROP_LOOK.leaf,
  flat = false): void {
  const lumps: { x: number; z: number; r: number }[] = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + rng() * 0.5;
    lumps.push({ x: Math.cos(a) * r * 0.42, z: Math.sin(a) * r * 0.42, r: r * (0.5 + rng() * 0.15) });
  }
  for (let i = 0; i < 3; i++) {
    const a = rng() * Math.PI * 2;
    const d = r * 0.25 * rng();
    lumps.push({ x: Math.cos(a) * d, z: Math.sin(a) * d, r: r * (0.32 + rng() * 0.1) });
  }
  const whole = roundLumps(lumps.slice(0, 6));
  if (flat) {
    c.fillStyle = tone(leaf, 0.6);
    c.fill(whole);
  } else {
    solid(c, px, tone(leaf, 0.55), whole);
  }
  lumps.sort((a, b) => facing(a.x, a.z) * Math.hypot(a.x, a.z) - facing(b.x, b.z) * Math.hypot(b.x, b.z));
  c.lineWidth = px * 0.8;
  c.strokeStyle = tone(leaf, 0.38, 0.85);
  for (const lump of lumps) {
    disc(c, lump.x, lump.z, lump.r * 0.92, dome(c, leaf, lump.r, lump.x, lump.z, 1.55, 0.5));
    if (flat) continue;
    c.beginPath();
    c.arc(lump.x, lump.z, lump.r * 0.92, 0, Math.PI * 2);
    c.stroke();
  }
  if (flat) return;
  for (let i = 0; i < 7; i++) {
    const a = rng() * Math.PI * 2;
    const d = r * 0.7 * Math.sqrt(rng());
    disc(c, Math.cos(a) * d + light.x * r * 0.15, Math.sin(a) * d + light.z * r * 0.15, r * 0.09,
      tone(leaf, 1.75, 0.85));
  }
}
