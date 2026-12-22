// Eyes that read as eyes: a ball with its iris, its pupil (round or a slit), the dark ring round the iris and a glint
// painted in its vertex colours, and how strongly each part glows in its uv (`glowRamp`), so an iris can burn round a
// pupil that stays black. A plain ball in a glowing material read as a flat disc from every distance. Its lids are the
// face's own (`Brush`). A skeleton's is a light with no pupil, hot in the middle and dying out at its edge.
import { Attribute, floats, Geometry, type CanvasTexture } from '../../../engine/api/index.ts';
import { canvasOf, toTexture } from '../../../core/textures';
import type { Tone } from './bodyForm';

/** One part of an eye: its colour, and how strongly it glows (0 not at all, 1 the material's whole emissive). */
export interface EyePart { tone: Tone; glow: number }

export interface Eye {
  /** the ball's radius (m) */
  r: number;
  /** the iris's reach round the ball from the way it looks (rad) */
  iris: number;
  /** the pupil's share of the iris (0 for a light with none), and how narrow it is (1 round, less a standing slit) */
  pupil: number;
  slit?: number;
  /** from the middle out: the pupil, the iris's heart round it, its body, the dark ring at its edge, the white */
  parts: { pupil: EyePart; heart: EyePart; iris: EyePart; ring: EyePart; white: EyePart };
  /** the glint's reach (a share of the iris; 0 none) */
  glint?: number;
}

const AROUND = 20;
const TURN = Math.PI * 2;
/** where on the ramp (`glowRamp`) a strength is read: clear of its two ends, which run into each other */
export const litAt = (glow: number): number => 0.02 + 0.96 * Math.min(1, glow);

/** An eye looking along +z, its middle at the origin. */
export function eyeball({ r, iris, pupil, slit = 1, parts, glint = 0.2 }: Eye): Geometry {
  const positions: number[] = [];
  const colours: number[] = [];
  const glows: number[] = [];
  const index: number[] = [];
  /** a ring of points `angle` round the ball from its front (a function of the turn round it), of one part */
  const ring = (angle: (turn: number) => number, { tone, glow }: EyePart, streak = 0): void => {
    for (let k = 0; k < AROUND; k++) {
      const turn = (k / AROUND) * TURN;
      const out = angle(turn);
      positions.push(Math.sin(out) * Math.cos(turn) * r, Math.sin(out) * Math.sin(turn) * r, Math.cos(out) * r);
      const light = 1 + streak * (k % 2 ? 1 : -1);
      colours.push(tone[0] * light, tone[1] * light, tone[2] * light);
      glows.push(k / AROUND, litAt(glow * light));
    }
  };
  const inside = iris * pupil;
  /** the pupil's edge: an oval standing up, `grown` past itself */
  const edge = (turn: number, grown = 1): number => (
    (inside * grown) / Math.hypot(Math.cos(turn) / slit, Math.sin(turn))
  );
  const between = (share: number) => (turn: number): number => {
    const from = pupil > 0 ? edge(turn) : 0;
    return from + (iris - from) * share;
  };
  ring(() => 0.0001, pupil > 0 ? parts.pupil : parts.heart);
  if (pupil > 0) ring((turn) => edge(turn, 0.94), parts.pupil);
  ring(between(0.06), parts.heart);
  ring(between(0.34), pupil > 0 ? parts.heart : parts.iris, 0.12);
  ring(between(0.72), parts.iris, 0.14);
  ring(between(0.9), parts.ring);
  ring(between(1.03), parts.ring);
  ring(() => iris * 1.03 + 0.09, parts.white);
  ring(() => Math.max(iris * 1.03 + 0.14, 1.25), parts.white);
  ring(() => Math.max(iris * 1.03 + 0.2, 1.95), { tone: parts.white.tone.map((share) => share * 0.45) as Tone, glow: 0 });
  const rings = positions.length / 3 / AROUND;
  for (let i = 0; i < rings - 1; i++) {
    for (let k = 0; k < AROUND; k++) {
      const [a, b] = [i * AROUND + k, i * AROUND + ((k + 1) % AROUND)];
      index.push(a, a + AROUND, b, b, a + AROUND, b + AROUND);
    }
  }
  const normals = positions.map((value) => value / r);
  if (glint > 0) {
    const first = positions.length / 3;
    const [up, side] = [iris * 0.42, iris * 0.36];
    for (let k = 0; k <= 8; k++) {
      const turn = (k / 8) * TURN;
      const reach = k === 8 ? 0 : iris * glint;
      const [x, y] = [side + Math.cos(turn) * reach, up + Math.sin(turn) * reach];
      const z = Math.sqrt(Math.max(0, 1 - Math.sin(x) ** 2 - Math.sin(y) ** 2));
      positions.push(Math.sin(x) * r * 1.02, Math.sin(y) * r * 1.02, z * r * 1.02);
      normals.push(Math.sin(x), Math.sin(y), z);
      colours.push(1.6, 1.6, 1.5);
      glows.push(0, litAt(0.5));
      if (k < 8) index.push(first + 8, first + k, first + ((k + 1) % 8));
    }
  }
  const geometry = new Geometry();
  geometry.setAttribute('position', floats(positions, 3));
  geometry.setAttribute('normal', floats(normals, 3));
  geometry.setAttribute('color', floats(colours, 3));
  geometry.setAttribute('uv', floats(glows, 2));
  geometry.setIndex(new Attribute(Uint32Array.from(index), 1));
  return geometry;
}

let ramp: CanvasTexture | null = null;

/** The emissive map of what says in its uv's v how strongly it glows: black at its foot, white at its top. */
export function glowRamp(): CanvasTexture {
  if (ramp) return ramp;
  const high = 64;
  const canvas = canvasOf(4, high);
  const g = canvas.getContext('2d')!;
  for (let y = 0; y < high; y++) {
    const level = Math.round(255 * (1 - y / (high - 1)));
    g.fillStyle = `rgb(${level},${level},${level})`;
    g.fillRect(0, y, 4, 1);
  }
  return (ramp = toTexture(canvas, false, 1));
}

/** An eye's five parts out of its iris's colour: the pupil near black, a bright heart, a dark ring, a dim white. */
export function eyeParts(iris: Tone, glow: number, white: Tone = [0.42, 0.36, 0.3]): Eye['parts'] {
  const lit = (share: number): Tone => iris.map((value) => value * share) as Tone;
  return {
    pupil: { tone: [0.008, 0.006, 0.006], glow: 0 },
    heart: { tone: lit(1.35), glow },
    iris: { tone: lit(0.85), glow: glow * 0.6 },
    ring: { tone: lit(0.12), glow: glow * 0.06 },
    white: { tone: white, glow: 0 },
  };
}

/** The parts of a light with no pupil: hot in its middle, its colour round that, dying out at its edge. */
export function emberParts(hot: Tone, colour: Tone): Eye['parts'] {
  const dim = colour.map((value) => value * 0.25) as Tone;
  return {
    pupil: { tone: hot, glow: 1 }, heart: { tone: hot, glow: 1 }, iris: { tone: colour, glow: 0.62 },
    ring: { tone: dim, glow: 0.22 }, white: { tone: dim.map((value) => value * 0.4) as Tone, glow: 0.08 },
  };
}
