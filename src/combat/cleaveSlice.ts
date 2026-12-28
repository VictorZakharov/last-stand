import { closest, level, type CutBody, type Part, type Point } from './cleaveProfile.ts';

const mix = (a: number, b: number, f: number) => a + (b - a) * f;
const between = (a: Point, b: Point, f: number) => ({
  x: mix(a.x, b.x, f), y: mix(a.y, b.y, f), z: mix(a.z, b.z, f),
});
const difference = (a: Point, b: Point) => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
const length = (v: Point) => Math.hypot(v.x, v.y, v.z);

export interface Strike {
  point: Point;
  direction: Point;
  fraction: number;
  slice: number;
  /** Net motion along the single sword's edge while on the target. */
  draw?: number;
  duration?: number;
  impact: number;
}

type Sample = { gap: number; point: Point; motion: Point; normal: Point };
function nearest(a: Part, b: Part, f: number, body: CutBody, travel: Point): Sample {
  const p = between(a.a, b.a, f), q = between(a.b, b.b, f);
  const u = closest(p, q, body), point = between(p, q, u);
  const n = { x: point.x - body.x, y: point.y - level(body, point.y), z: point.z - body.z };
  const d = Math.max(1e-8, length(n));
  const normal = { x: n.x / d, y: n.y / d, z: n.z / d };
  // Follow the same material point through the frame. A change of
  // nearest segment or a moving target must not invent extra travel.
  const motion = difference(difference(between(b.a, b.b, u), between(a.a, a.b, u)), travel);
  const gap = d - body.r - a.radius;
  return { gap, normal, motion, point: {
    x: point.x - normal.x * (gap + a.radius), y: point.y - normal.y * (gap + a.radius),
    z: point.z - normal.z * (gap + a.radius),
  } };
}

/** One contiguous patch per hand and enemy. Accumulate signed travel
 *  across the surface. Reversals cancel, breaks start over. An axe can
 *  qualify in both channels but the caller pays a single damage event. */
export class SurfacePass {
  private across = { x: 0, y: 0, z: 0 };
  private closing = 0;
  private graze?: Strike;
  private along = 0;

  private readonly single: boolean;
  /** Its edge is driven in, with little draw along the blade. */
  private readonly chops: boolean;
  constructor(single = false, chops = false) { this.single = single; this.chops = chops; }

  trace(name: string, before: readonly Part[], after: readonly Part[], old: CutBody, now: CutBody, lo = 0, hi = 1): Strike | undefined {
    const sword = name === 'Sword' || name === 'Greatsword';
    const axe = name === 'Axe' || name === 'Greataxe';
    const travel = difference(now, old);
    let distance = 0;
    for (let i = 0; i < after.length; i++) {
      distance = Math.max(distance, length(difference(after[i].a, before[i].a)), length(difference(after[i].b, before[i].b)));
    }
    if (hi <= lo) return;
    const steps = Math.max(1, Math.ceil((distance + length(travel)) * (hi - lo) / 0.015));
    const dt = (hi - lo) / steps;
    const faceGap = axe ? 0.014 : name === 'Maul' ? 0.035 : 0.023;
    if (this.graze) this.graze.fraction = lo;
    for (let i = 0; i < steps; i++) {
      const f = lo + (i + 0.5) * dt;
      const body = { ...between(old, now, f), height: mix(old.height, now.height, f), r: now.r };
      let edge: Sample | undefined, head: Sample | undefined;
      for (let j = 0; j < after.length; j++) {
        const part = after[j];
        if (part.kind === 'solid') continue;
        const s = nearest(before[j], part, f, body, travel);
        if (part.kind === 'slice') {
          if (!edge || s.gap < edge.gap) edge = s;
        } else if (!head || s.gap < head.gap) head = s;
      }
      // Both faces of a Greataxe use the drawn curve. Contact with
      // the back of a small axe or the haft cannot build slice travel.
      const cut = edge && edge.gap <= (axe ? 0.04 : 0.064) && (!head || edge.gap <= head.gap + 0.003) ? edge : undefined;
      const hit = head && head.gap <= 0.11 ? head : undefined;
      const contact = cut ?? hit;
      if (!contact) {
        if (this.graze) return this.graze;
        this.along = this.closing = this.across.x = this.across.y = this.across.z = 0;
        continue;
      }
      const { motion, normal, point } = contact;
      const speed = normal.x * motion.x + normal.y * motion.y + normal.z * motion.z;
      if (head) this.closing = Math.max(0, this.closing - speed * dt);
      const v = this.across;
      if (cut) {
        v.x += (motion.x - normal.x * speed) * dt;
        v.y += (motion.y - normal.y * speed) * dt;
        v.z += (motion.z - normal.z * speed) * dt;
      } else v.x = v.y = v.z = 0;
      const slice = length(v);
      const impact = this.closing;
      if (sword) {
        if (this.single) {
          // A rigid sideways tap can travel quickly along the surface.
          // Measure the draw along the edge within the same patch.
          // Remove the normal so moving into or away from the target
          // cannot buy a cut. Opposing moves cancel one another.
          const axis = between(difference(before[0].b, before[0].a), difference(after[0].b, after[0].a), f);
          const x = motion.x - normal.x * speed, y = motion.y - normal.y * speed, z = motion.z - normal.z * speed;
          this.along += dt * (x * axis.x + y * axis.y + z * axis.z) / Math.max(1e-6, length(axis));
          const draw = Math.abs(this.along);
          if (this.chops ? slice >= 0.12 : slice >= 0.22 && draw >= 0.06) {
            // A frame can straddle both sides of a limb. The pose on
            // screen must still be near the surface when it reacts.
            const end = nearest(before[0], after[0], 1, now, travel);
            if (Math.abs(end.gap) <= 0.055) return { fraction: f, point, direction: { ...v }, impact: 0, slice, draw };
          }
          continue;
        }
        // Give a longer visible pass the full budget. A shorter cut
        // can only resolve when the edge leaves the patch.
        this.graze = slice >= 0.06 ? { fraction: f, point, direction: { ...v }, impact: 0, slice } : undefined;
        if (slice >= 0.12) return this.graze;
      } else {
        const bit = slice >= 0.045;
        const face = impact >= 0.025 && contact.gap <= faceGap;
        if (bit || (face && (!cut || impact >= 0.095))) {
          return { fraction: f, point, direction: bit ? v : motion, impact, slice: bit ? slice : 0 };
        }
      }
    }
  }
}

/** One bounded budget per hit. The two channels never stack two
 *  complete attacks. The speed term is measured in the root frame. */
export function contactScale(name: string, s: Pick<Strike, 'slice' | 'impact'>, momentum: number) {
  const axe = name === 'Axe' || name === 'Greataxe';
  const cut = Math.min(1, s.slice / (axe ? 0.045 : 0.12));
  const hit = Math.min(1, s.impact / 0.025);
  if (axe) return momentum * Math.min(1.08, hit * 0.84 + cut * 0.66);
  if (name === 'Maul' || name === 'Mace') return momentum * hit;
  return cut ? 0.78 + (momentum - 0.78) * cut : 0;
}
