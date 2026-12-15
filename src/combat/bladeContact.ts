// Cleave uses the equipped prop after animation, including the local
// rotation of each axe head. The trail endpoints are only for effects.
import { Vec3 } from '../engine/api/index.ts';
import type { Enemy } from '../entities/enemy';
import type { Blade } from '../types';
import { clamp } from '../util';
import { partsOf, type CutBody } from './cleaveProfile';
import { SurfacePass, type Strike } from './cleaveSlice';

export interface Contact extends Strike {
  name: string;
  hand: number;
  point: Vec3;
  direction: Vec3;
  foe: Enemy;
}

function edgeOf(blade: Blade) {
  const mesh = blade.to.parent?.children.find(c => c.visible && partsOf(c.name).length);
  if (!mesh) return;
  mesh.updateWorldMatrix(true, false);
  return { name: mesh.name, parts: partsOf(mesh.name).map(part => ({
    ...part, a: new Vec3().set(part.a.x, part.a.y, part.a.z).applyMatrix4(mesh.matrixWorld),
    b: new Vec3().set(part.b.x, part.b.y, part.b.z).applyMatrix4(mesh.matrixWorld),
  })) };
}

interface Target {
  body: CutBody;
  paths: SurfacePass[];
}

/** One list per cast, including a crossing cut. A second edge, a longer
 *  frame or a foe moving back into the cut must never pay twice. */
export class BladePass {
  private edges: ReturnType<typeof edgeOf>[] = [];
  private bodies = new Map<Enemy, Target>();
  private struck = new Set<Enemy>();
  private beat = 0;
  readonly contacts: Contact[] = [];

  advance(blades: readonly Blade[], beat: number, foes: Enemy[], active: number[], allowed: (e: Enemy) => boolean): void {
    const edges = blades.map(edgeOf);
    this.contacts.length = 0;
    const at = (k: number) => clamp((k - this.beat) / Math.max(1e-6, beat - this.beat), 0, 1);
    const lo = at(0.72), hi = at(1.42);
    for (const foe of foes) {
      if (!foe.alive || foe.spawning || foe.buried || foe.ally || this.struck.has(foe)) continue;
      const y = foe.worldY;
      const body = { x: foe.pos.x, y, z: foe.pos.z, height: (foe.duckedTop ?? y + foe.height) - y, r: foe.radius };
      const target = this.bodies.get(foe) ?? { body, paths: [] };
      const old = target.body;
      target.body = body;
      this.bodies.set(foe, target);
      if (hi <= lo || !active.length || !allowed(foe)) {
        target.paths.length = 0;
        continue;
      }
      let first: Contact | undefined;
      for (const hand of active) {
        const edge = edges[hand], last = this.edges[hand];
        if (!edge || !last || edge.name !== last.name) continue;
        const path = target.paths[hand] ??= new SurfacePass();
        const hit = path.trace(edge.name, last.parts, edge.parts, old, body, lo, hi);
        if (hit && (!first || hit.fraction < first.fraction)) {
          first = { ...hit, name: edge.name, foe, hand, point: new Vec3().set(hit.point.x, hit.point.y, hit.point.z),
            direction: new Vec3().set(hit.direction.x, hit.direction.y, hit.direction.z).normalize() };
        }
      }
      if (first) {
        this.contacts.push(first);
        this.struck.add(foe);
      }
    }
    this.contacts.sort((a, b) => a.fraction - b.fraction);
    this.edges = edges;
    this.beat = beat;
  }
}
