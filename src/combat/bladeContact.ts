// Dual Cleave. Test each moving body against the part of the weapon that
// can strike. The sweep of the grip and movement of the root alone don't count.
import { Vec3 } from '../engine/api/index.ts';
import type { Enemy } from '../entities/enemy';
import type { Blade } from '../types';
import { clamp } from '../util';

interface Edge { base: Vec3; tip: Vec3 }
interface Body { x: number; y: number; z: number; height: number; radius: number }

export interface Touch {
  hand: number;
  point: Vec3;
  direction: Vec3;
  fraction: number;
}

export interface Contact extends Touch { foe: Enemy }

function edgeOf(blade: Blade): Edge {
  const tip = blade.to.getWorldPosition(new Vec3());
  const base = blade.from.getWorldPosition(new Vec3());
  // A sword's ribbon starts above the guard. The inner edge still cuts.
  if (blade.to.position.y > 1) base.lerp(tip, -0.4);
  return { base, tip };
}

function bodyOf(e: Enemy): Body {
  const y = e.worldY;
  return { x: e.pos.x, y, z: e.pos.z, height: (e.duckedTop ?? y + e.height) - y, radius: e.radius };
}

/** Sweep in the moving body's frame. At each subdivision project onto its
 *  upright axis, then onto the round cap if the nearest point ran past it.
 *  At most 4 cm between samples, even if both ends crossed in one frame. */
export function firstTouch(a: Edge, b: Edge, before: Body, now: Body, hand: number, width: number): Touch | undefined {
  const travel = new Vec3(now.x - before.x, now.y - before.y, now.z - before.z);
  const steps = Math.ceil((travel.length() + Math.max(a.base.distanceTo(b.base), a.tip.distanceTo(b.tip))) / 0.04);
  const radius = now.radius + width;
  const p = new Vec3(), axis = new Vec3();
  for (let i = 0; i <= steps; i++) {
    const t = steps ? i / steps : 1;
    const h = before.height + (now.height - before.height) * t;
    const cap = Math.min(h * 0.5, now.radius);
    p.copy(a.base).lerp(b.base, t);
    axis.copy(a.tip).lerp(b.tip, t).sub(p);
    const x = p.x - before.x - travel.x * t, y = p.y - before.y - travel.y * t;
    const z = p.z - before.z - travel.z * t;
    const dot = x * axis.x + z * axis.z;
    let u = clamp(-dot / Math.max(1e-9, axis.x ** 2 + axis.z ** 2), 0, 1);
    const at = y + axis.y * u;
    const end = clamp(at, cap, h - cap);
    if (end !== at) u = clamp(((end - y) * axis.y - dot) / Math.max(1e-9, axis.lengthSq()), 0, 1);
    const level = y + u * axis.y;
    const d2 = (x + u * axis.x) ** 2 + (z + u * axis.z) ** 2 + (level - clamp(level, cap, h - cap)) ** 2;
    if (d2 > radius * radius) continue;
    const direction = b.base.clone().lerp(b.tip, u).sub(a.base.clone().lerp(a.tip, u)).sub(travel);
    return { fraction: t, hand, point: p.addScaledVector(axis, u), direction: direction.normalize() };
  }
}

/** One list per cast, including a crossing cut. A second edge, a longer
 *  frame or a foe moving back into the cut must never pay twice. */
export class BladePass {
  private edges: Edge[] = [];
  private bodies = new Map<Enemy, Body>();
  private struck = new Set<Enemy>();
  private beat = 0;
  readonly contacts: Contact[] = [];

  advance(blades: readonly Blade[], beat: number, foes: Enemy[], active: number[], allowed: (e: Enemy) => boolean): void {
    const edges = blades.map(edgeOf);
    this.contacts.length = 0;
    for (const foe of foes) {
      if (!foe.alive || foe.spawning || foe.buried || this.struck.has(foe)) continue;
      const body = bodyOf(foe), old = this.bodies.get(foe) ?? body;
      this.bodies.set(foe, body);
      if (!active.length || !allowed(foe)) continue;
      let first: Touch | undefined;
      for (const hand of active) {
        const edge = edges[hand], last = this.edges[hand];
        if (!edge || !last) continue;
        // Clip the interval at both ends of the live part of the arc.
        const at = (k: number) => clamp((k - this.beat) / Math.max(1e-6, beat - this.beat), 0, 1);
        const lo = at(0.72), hi = at(1.42);
        if (hi <= lo) continue;
        const section = (t: number) => ({
          base: last.base.clone().lerp(edge.base, t), tip: last.tip.clone().lerp(edge.tip, t),
        });
        const centre = (t: number) => ({ ...body, x: old.x + t * (body.x - old.x),
          y: old.y + t * (body.y - old.y), z: old.z + t * (body.z - old.z) });
        const touch = firstTouch(section(lo), section(hi), centre(lo), centre(hi), hand,
          blades[hand].to.position.y > 1 ? 0.09 : 0.16);
        // firstTouch reports a fraction of the clipped interval. The
        // momentum sample needs its position in the complete frame.
        if (touch) touch.fraction = lo + (hi - lo) * touch.fraction;
        if (touch && (!first || touch.fraction < first.fraction)) first = touch;
      }
      if (first) {
        this.contacts.push({ ...first, foe });
        this.struck.add(foe);
      }
    }
    this.contacts.sort((a, b) => a.fraction - b.fraction);
    this.edges = edges;
    this.beat = beat;
  }
}
