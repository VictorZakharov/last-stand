// Shape in the equipped node's local coordinates. Only the marked
// parts can score a cut. A thick part can meet the body independently.
export interface CutBody { x: number; y: number; z: number; height: number; r: number }
export interface Point { x: number; y: number; z: number }
export type Part = { a: Point; b: Point; radius: number; kind: 'slice' | 'impact' | 'solid' };
const xy = (x: number, y: number) => ({ x, y, z: 0 });
const part = (a: Point, b: Point, radius: number, kind: Part['kind']): Part => ({ a, b, radius, kind });

export const axeCurve = [xy(0.17, 0.128), xy(0.24, 0.065), xy(0.236, -0.095), xy(0.132, -0.208)];
export const axeHead = { at: 0.61, scale: 1 };
export const greatHead = { at: 0.9, scale: 1.35 };
export const maulHead = { at: 0.99, half: 0.15, face: 0.054 };

function axeParts({ at, scale }: typeof axeHead, double: boolean): Part[] {
  const parts = [
    part(xy(0, 0.12), xy(0, at), 0.027, 'solid'),
    part(xy(double ? -0.12 * scale : -0.072, at), xy(0.12 * scale, at), 0.066 * scale, 'impact'),
  ];
  if (double) parts.push(part(xy(0, at), xy(0, 1.225), 0.018, 'impact'));
  for (const sign of double ? [1, -1] : [1]) {
    const point = (t: number) => {
      const s = 1 - t, k = [s ** 3, 3 * s * s * t, 3 * s * t * t, t ** 3];
      const coord = (axis: 'x' | 'y') => axeCurve.reduce((v, p, i) => v + k[i] * p[axis], 0) * scale;
      return xy(sign * coord('x'), at + coord('y'));
    };
    let a = point(0);
    for (let i = 1; i <= 4; i++) {
      const b = point(i / 4);
      parts.push(part(a, b, 0.008, 'slice'));
      a = b;
    }
  }
  return parts;
}

const { at, half } = maulHead;
const profiles: Record<string, Part[]> = {
  Axe: axeParts(axeHead, false),
  Greataxe: axeParts(greatHead, true),
  Greatsword: [part(xy(0, 0.18), xy(0, 1.62), 0.031, 'slice')],
  Mace: [part(xy(0, 0.59), xy(0, 0.67), 0.09, 'impact')],
  Maul: [part(xy(0, 0.12), xy(0, at), 0.028, 'solid'),
    part(xy(-half, at), xy(half, at), 0.108, 'impact')],
  Sword: [part(xy(0, 0.13), xy(0, 1.12), 0.022, 'slice')],
};
export const partsOf = (name: string): readonly Part[] => profiles[name] ?? [];

/** Closest position on a segment to an upright capsule, including
 *  either rounded end. The returned fraction follows the model. */
export function closest(a: Point, b: Point, body: CutBody): number {
  const x = a.x - body.x, y = a.y - body.y, z = a.z - body.z;
  const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z;
  const dot = x * dx + z * dz, d2 = dx * dx + dz * dz;
  const unit = (u: number) => Math.max(0, Math.min(1, u));
  const t = unit(-dot / Math.max(1e-10, d2));
  const cap = Math.min(body.height / 2, body.r), h = y + dy * t;
  const end = Math.max(cap, Math.min(body.height - cap, h));
  return end === h ? t : unit(((end - y) * dy - dot) / Math.max(1e-10, d2 + dy * dy));
}

export function level(body: CutBody, y: number): number {
  const cap = Math.min(body.height / 2, body.r);
  return Math.max(body.y + cap, Math.min(body.y + body.height - cap, y));
}
