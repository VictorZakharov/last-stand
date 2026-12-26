import { Vec3 } from '../engine/api/index.ts';
import { nearestLink, type Link } from '../entities/models/cleaveBody.ts';
import { STROKE_HZ, type SwordStroke } from './swordStroke.ts';
import type { Strike } from './cleaveSlice';

interface Pose {
  time: number;
  from: Vec3;
  to: Vec3;
  a: Vec3;
  b: Vec3;
  links: Link[];
}

function closest(p: Pose) {
  const edge = new Vec3(), body = new Vec3(), point = new Vec3(), normal = new Vec3();
  let gap = Infinity, index = 0, along = 0;
  for (const [i, link] of p.links.entries()) {
    nearestLink(p.a, p.b, link, edge, body);
    const d = edge.distanceTo(body) - link.r - 0.022;
    if (d >= gap) continue;
    gap = d;
    index = i;
    along = body.distanceTo(link.a) / Math.max(1e-6, link.a.distanceTo(link.b));
    point.copy(edge);
    normal.subVectors(edge, body).normalize();
  }
  return { gap, point, normal, index, along };
}

const fixed = 1 / STROKE_HZ;
const tangent = (v: Vec3, n: Vec3) => v.addScaledVector(n, -v.dot(n));
const mix = (a: Vec3, b: Vec3, t: number) => a.clone().lerp(b, t);

// Give the part that actually touched the smaller of its own travel
// and the travel requested by the cast. A solver pushing the prop out,
// or a shoulder moving under a still edge, cannot extend the draw.
export class SwordContact {
  private last?: Pose;
  private tick?: Pose;
  private across = new Vec3();
  private along = 0;
  /** How far the swing itself drove a chop's edge into the surface (m). */
  private drive = 0;
  private reached = false;
  private lastTouch = -Infinity;
  seconds = 0;

  private reset() {
    this.across.set(0, 0, 0);
    this.along = this.seconds = this.drive = 0;
    this.reached = false;
    this.lastTouch = -Infinity;
  }

  advance(stroke: SwordStroke, frame: Omit<Pose, 'from' | 'to'>, active: boolean): Strike | undefined {
    const p = { ...frame, from: stroke.from.clone(), to: stroke.to.clone() };
    const prev = this.last;
    this.last = p;
    if (!active || !prev || p.time <= prev.time || p.time - prev.time > 0.065 || p.links.length !== prev.links.length) {
      this.reset();
      this.tick = undefined;
      return;
    }
    // A paid hit needs a visible contact at one of the two rendered poses.
    // Requiring the *last* pose to touch as well discards the end of a
    // fast pass even when the crossing itself happened on the surface.
    // A chop swings on into the body, so being in it is contact too.
    const off = (pose: Pose) => stroke.chops ? closest(pose).gap : Math.abs(closest(pose).gap);
    const visible = Math.min(off(prev), off(p)) <= 0.065;
    const start = Math.ceil(Math.max(prev.time, stroke.wind * stroke.start) * STROKE_HZ - 1e-7);
    const end = Math.floor(Math.min(p.time, stroke.wind + 0.42 * stroke.out) * STROKE_HZ + 1e-7);
    for (let i = start; i <= end; i++) {
      const time = i * fixed;
      const old = this.tick;
      if (old && time <= old.time) continue;
      const u = Math.max(0, Math.min(1, (time - prev.time) / (p.time - prev.time)));
      const now = this.tick = {
        time, from: mix(prev.from, p.from, u), to: mix(prev.to, p.to, u),
        a: mix(prev.a, p.a, u), b: mix(prev.b, p.b, u),
        links: p.links.map(({ name, a, b, r }, j) => ({
          name, r, a: mix(prev.links[j].a, a, u), b: mix(prev.links[j].b, b, u),
        })),
      };
      const { gap, point, normal, index, along } = closest(now);
      // The nearest volume can change from forearm to torso between
      // pictures. Carry the motion over that seam for at most one
      // 60 Hz frame. Air time and overlap never earn any travel.
      if (!old || time - this.lastTouch > 1 / 60 + 1e-6) this.reset();
      if (!old || gap > 0.064 || (gap < -0.025 && !stroke.chops)) continue;
      this.lastTouch = time;
      // The wider band bridges samples on a rounded silhouette. A
      // pass that only entered that band is still a miss.
      if (gap <= 0.022) this.reached = true;
      const axis = now.b.clone().sub(now.a);
      const fraction = point.distanceTo(now.a) / Math.max(0.001, axis.length());
      axis.normalize();
      const moved = tangent(point.clone().sub(mix(old.a, old.b, fraction)), normal);
      const intent = (pose: Pose) => mix(pose.from, pose.to, fraction);
      const requested = tangent(intent(now).sub(intent(old)), normal);
      const surface = (pose: Pose) => mix(pose.links[index].a, pose.links[index].b, along);
      const relative = moved.clone().sub(tangent(surface(now).sub(surface(old)), normal));
      const way = moved.clone().normalize();
      const travel = Math.max(0, Math.min(moved.length(), way.dot(requested), way.dot(relative)));
      const draw = axis.dot(moved), sign = Math.sign(draw);
      this.across.addScaledVector(way, travel);
      // Carry the net displacement in the same interval as the
      // surface track. A change of normal at a joint can reverse one
      // sample. Subtract it instead of starting a second draw there.
      this.along += sign * Math.max(0, Math.min(Math.abs(draw), sign * axis.dot(requested), sign * axis.dot(relative), travel));
      // The swing's own path, measured from the hero: neither his step nor
      // the bodies pushed apart can drive the edge. A foe backing off takes from it.
      const pushed = intent(now).sub(intent(old)).dot(normal), yielded = surface(now).sub(surface(old)).dot(normal);
      this.drive += Math.max(0, Math.min(-pushed, yielded - pushed));
      this.seconds += fixed;
      const slice = this.across.length();
      // Contact can travel across a small surface in less than three frames.
      // Require the actual signed draw and continuous surface travel at any speed.
      // A chop drives its edge in with little draw. Asked for the draw of a
      // slice, it hurt 5 frames after the blade was seen in the body.
      const bites = stroke.chops ? slice + this.drive >= 0.12 : slice >= 0.22 && Math.abs(this.along) >= 0.06;
      if (!this.reached || !bites || !visible) continue;
      return { fraction: u, point: point.addScaledVector(normal, -gap - 0.022), direction: this.across.clone(),
        impact: 0, slice, draw: Math.abs(this.along), duration: this.seconds };
    }
  }
}
