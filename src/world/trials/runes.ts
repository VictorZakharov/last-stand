// The old builders' runes, carved into the portal's stones (Kenneth's round 17: "Fix simbols, look unfinished (around
// tunnel entry)"; they were loose bars of light, laid on the face across its joints). Ten runes, each drawn as a
// carver would cut it, a stem with branches, a bowl, a fork or an eye; each stroke a V cut into the face (its two
// walls shaded as a groove's, facing in and out of the stone's face, darker than the face round it) with a thread of
// the chamber's cold light laid along its floor. Every rune is centred on one stone, never across a joint.
import { floats, Geometry } from '../../engine/api/index.ts';

/** A rune's strokes: polylines in a cell from -0.5 to 0.5 each way (x across as the viewer sees it, y up). */
type Rune = readonly (readonly (readonly [number, number])[])[];

/** The ten runes, original to this game. */
export const RUNE_SHAPES: readonly Rune[] = [
  // (a stem with two branches rising to the right)
  [[[0, -0.5], [0, 0.5]], [[0, 0.1], [0.3, 0.4]], [[0, -0.2], [0.3, 0.1]]],
  // (a stem through a diamond)
  [[[0, -0.5], [0, 0.5]], [[0, 0.32], [0.22, 0.06], [0, -0.2], [-0.22, 0.06], [0, 0.32]]],
  // (two stems, a stroke falling between them)
  [[[-0.22, -0.5], [-0.22, 0.5]], [[0.22, -0.5], [0.22, 0.5]], [[-0.22, 0.32], [0.22, -0.12]]],
  // (a stem headed by a chevron)
  [[[0, -0.5], [0, 0.48]], [[-0.26, 0.18], [0, 0.48], [0.26, 0.18]]],
  // (a crook, a spur off its foot)
  [[[0, -0.5], [0, 0.28], [0.26, 0.5]], [[0, -0.05], [-0.26, -0.28]]],
  // (a bar over a cup)
  [[[-0.32, 0.42], [0.32, 0.42]], [[-0.24, 0.16], [-0.12, -0.36], [0.12, -0.36], [0.24, 0.16]]],
  // (a fork over a bar)
  [[[0, -0.42], [0, 0.02]], [[0, 0.02], [-0.26, 0.48]], [[0, 0.02], [0.26, 0.48]], [[-0.2, -0.24], [0.2, -0.24]]],
  // (an eye on a stem)
  [[[-0.3, 0.04], [0, 0.28], [0.3, 0.04], [0, -0.2], [-0.3, 0.04]], [[0, -0.5], [0, -0.2]], [[0, 0.28], [0, 0.5]]],
  // (a stem crossed, a mark beside its head)
  [[[0, -0.5], [0, 0.5]], [[-0.26, -0.02], [0.26, -0.02]], [[0.2, 0.32], [0.3, 0.42]]],
  // (a zigzag down to a base)
  [[[-0.16, 0.5], [0.16, 0.2], [-0.16, -0.1], [0.16, -0.38]], [[-0.3, -0.5], [0.3, -0.5]]],
];

/** a stroke's half width, as a share of the rune's size; how deep its V's floor reads (its walls' tilt) */
const CUT = { half: 0.055, tilt: 0.75 } as const;
/** the cut's grey: how dark its walls are, the wall facing up (catching light) lighter than the one facing down */
const SHADE = { up: 0.34, down: 0.16 } as const;
/** the thread of light along a stroke's floor: its half width as a share of the stroke's */
const THREAD = 0.3;

/** A rune's cut (for the stones' mesh: position, normal, colour, uv) and its thread of light (for the glow's mesh). */
export interface CarvedRune { cut: Geometry; glow: Geometry }

/** A geometry of triangles from `pos` (and `normal`, `color` where given). */
function made(pos: number[], normal?: number[], color?: number[]): Geometry {
  const g = new Geometry();
  g.setAttribute('position', floats(new Float32Array(pos), 3));
  if (normal) g.setAttribute('normal', floats(new Float32Array(normal), 3));
  if (color) g.setAttribute('color', floats(new Float32Array(color), 3));
  g.setAttribute('uv', floats(new Float32Array((pos.length / 3) * 2), 2));
  return g;
}

/**
 * Rune `kind` carved `size` m tall into a face facing -z, its middle at (x, y, z) a hair proud of the face, turned
 * `turn` in it (rad, anticlockwise as the viewer sees it), lit as a groove: `tint` the stone's grey round it.
 */
export function carvedRune(kind: number, size: number, x: number, y: number, z: number, turn = 0, tint = 1): CarvedRune {
  const rune = RUNE_SHAPES[kind % RUNE_SHAPES.length];
  const c = Math.cos(turn), s = Math.sin(turn), half = size * CUT.half;
  // (the viewer looks along +z, so his right is -x)
  const place = (u: number, v: number): [number, number] => [x - (c * u - s * v) * size, y + (s * u + c * v) * size];
  const pos: number[] = [], normal: number[] = [], color: number[] = [], glow: number[] = [];
  const quad = (a: number[], b: number[], cc: number[], d: number[], n: number[] | null, grey: number): void => {
    // (wound to face -z, the face's way)
    for (const p of [a, b, cc, a, cc, d]) {
      pos.push(p[0], p[1], z);
      if (n) normal.push(n[0], n[1], n[2]);
      if (n) color.push(grey * tint, grey * tint, grey * tint * 1.04);
    }
  };
  for (const stroke of rune) {
    for (let k = 0; k + 1 < stroke.length; k++) {
      const [ax, ay] = place(...stroke[k]), [bx, by] = place(...stroke[k + 1]);
      const long = Math.hypot(bx - ax, by - ay) || 1, dx = (bx - ax) / long, dy = (by - ay) / long;
      // (the stroke's ends run a half width past its points, so its joins close)
      const sx = ax - dx * half, sy = ay - dy * half, ex = bx + dx * half, ey = by + dy * half;
      // (n: across the stroke, in the face; each wall faces into the cut and out of the face)
      const nx = -dy, ny = dx, out = Math.SQRT1_2 * CUT.tilt;
      const lip = (side: number, wide: number): number[][] => [
        [sx + nx * side * wide, sy + ny * side * wide], [ex + nx * side * wide, ey + ny * side * wide]];
      for (const side of [1, -1]) {
        const [l0, l1] = lip(side, half), wallN = [-nx * side * out, -ny * side * out, -Math.sqrt(1 - out * out)];
        // (the wall facing up catches the light, the one facing down is in its shadow)
        const grey = wallN[1] > 0 ? SHADE.up : SHADE.down;
        const quadAt = side > 0 ? [l0, l1, [ex, ey], [sx, sy]] : [[sx, sy], [ex, ey], l1, l0];
        quad(quadAt[0], quadAt[1], quadAt[2], quadAt[3], wallN, grey);
      }
      const [t0, t1] = lip(1, half * THREAD), [b0, b1] = lip(-1, half * THREAD);
      for (const p of [t0, t1, b1, t0, b1, b0]) glow.push(p[0], p[1], z - 0.001);
    }
  }
  return { cut: windToward(made(pos, normal, color)), glow: windToward(made(glow)) };
}

/** `g`'s triangles wound to face -z (their geometric normal toward the viewer before the face). */
function windToward(g: Geometry): Geometry {
  const p = g.attributes.position;
  for (let i = 0; i + 2 < p.count; i += 3) {
    const ax = p.getX(i), ay = p.getY(i);
    const cross = (p.getX(i + 1) - ax) * (p.getY(i + 2) - ay) - (p.getY(i + 1) - ay) * (p.getX(i + 2) - ax);
    // (seen from -z looking along +z, a triangle wound anticlockwise in x, y faces +z: swap it)
    if (cross > 0) swapVertices(g, i + 1, i + 2);
  }
  return g;
}

/** Vertices `a` and `b` of `g` swapped in every attribute. */
function swapVertices(g: Geometry, a: number, b: number): void {
  for (const attribute of Object.values(g.attributes)) {
    const size = attribute.itemSize, array = attribute.array as Float32Array;
    for (let k = 0; k < size; k++) {
      const kept = array[a * size + k];
      array[a * size + k] = array[b * size + k];
      array[b * size + k] = kept;
    }
  }
}
