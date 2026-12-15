import { Vec3 } from '../engine/api/index.ts';
import { nearestLink, type Link } from '../entities/models/cleaveBody.ts';
import { STROKE_HZ, type SwordStroke } from './swordStroke.ts';
import type { Strike } from './cleaveSlice';

interface Pose {
  time: number;
  yaw: number;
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
const up = new Vec3(0, 1, 0);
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
  seconds = 0;

  private reset() {
    this.across.set(0, 0, 0);
    this.along = this.seconds = 0;
  }

  advance(stroke: SwordStroke, p: Pose, active: boolean): Strike | undefined {
    const prev = this.last;
    this.last = p;
    if (!active || !prev || p.time <= prev.time || p.time - prev.time > 0.065 || p.links.length !== prev.links.length) {
      this.reset();
      this.tick = undefined;
      return;
    }
    const start = Math.ceil(prev.time * STROKE_HZ - 1e-7), end = Math.floor(p.time * STROKE_HZ + 1e-7);
    for (let i = start; i <= end; i++) {
      const time = i * fixed;
      const old = this.tick;
      if (old && time <= old.time) continue;
      const u = Math.max(0, Math.min(1, (time - prev.time) / (p.time - prev.time)));
      const now = this.tick = {
        time, yaw: p.yaw, a: mix(prev.a, p.a, u), b: mix(prev.b, p.b, u),
        links: p.links.map(({ name, a, b, r }, j) => ({
          name, r, a: mix(prev.links[j].a, a, u), b: mix(prev.links[j].b, b, u),
        })),
      };
      const { gap, point, normal, index, along } = closest(now);
      if (!old || gap > 0.064 || gap < -0.025) {
        this.reset();
        continue;
      }
      const axis = now.b.clone().sub(now.a);
      const fraction = point.distanceTo(now.a) / Math.max(0.001, axis.length());
      axis.normalize();
      const moved = tangent(point.clone().sub(mix(old.a, old.b, fraction)), normal);
      const intent = (t: number) => {
        const { x, y, z, tx, ty, tz } = stroke.at(t);
        return mix(new Vec3(x, y, z), new Vec3(tx, ty, tz), (0.13 + 0.99 * fraction) / 1.12);
      };
      const requested = tangent(intent(time).sub(intent(old.time)).applyAxisAngle(up, p.yaw), normal);
      const surface = (pose: Pose) => mix(pose.links[index].a, pose.links[index].b, along);
      const relative = moved.clone().sub(tangent(surface(now).sub(surface(old)), normal));
      const way = moved.clone().normalize();
      const travel = Math.max(0, Math.min(moved.length(), way.dot(requested), way.dot(relative)));
      const draw = axis.dot(moved), sign = Math.sign(draw);
      this.across.addScaledVector(way, travel);
      this.along += sign * Math.max(0, Math.min(Math.abs(draw), sign * axis.dot(requested), sign * axis.dot(relative), travel));
      this.seconds += fixed;
      const slice = this.across.length();
      if (this.seconds + 1e-6 < 0.042 || slice < 0.22 || Math.abs(this.along) < 0.06 || Math.abs(closest(p).gap) > 0.065) continue;
      return { fraction: u, point: point.addScaledVector(normal, -gap - 0.022), direction: this.across.clone(),
        impact: 0, slice, draw: Math.abs(this.along), duration: this.seconds };
    }
  }
}
