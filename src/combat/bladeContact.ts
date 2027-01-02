// Cleave uses the equipped prop after animation, including the local
// rotation of each axe head. The trail endpoints are only for effects.
import { Vec3 } from '../engine/api/index.ts';
import { syncCrowdUnder } from '../engine/crowd';
import { nearestLink, silhouette, type Link } from '../entities/models/cleaveBody';
import type { Enemy } from '../entities/enemy';
import type { Blade } from '../types';
import { clamp } from '../util';
import { partsOf, type CutBody } from './cleaveProfile';
import { SurfacePass, type Strike } from './cleaveSlice';
import { SwordContact } from './swordContact';
import type { SwordStroke } from './swordStroke';

export interface Contact extends Strike {
  name: string;
  hand: number;
  point: Vec3;
  direction: Vec3;
  foe: Enemy;
  posed: boolean;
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

/** The training post pivots 16 cm above the ground. Both stuffed volumes move
 *  with it, including while the next strike is coming down. */
export function dummyLinks(foe: Enemy): Link[] {
  const head = foe.model.head!, sway = head.parent!;
  const centre = head.getWorldPosition(new Vec3());
  const scale = head.getWorldScale(new Vec3()).x;
  return [
    { name: 'head', a: centre, b: centre, r: 0.19 * scale },
    { name: 'sack', a: sway.localToWorld(new Vec3(0, 0.98, 0)),
      b: sway.localToWorld(new Vec3(0, 1.15, 0)), r: 0.29 * scale },
  ];
}

/** The working edge against the moving body. A haft passing near an
 *  upright navigation circle is too early to start the hit reaction. */
export function edgeTouch(foe: Enemy, blade?: Blade) {
  if (!blade || !foe.model.joints && !(foe.def.dummy && foe.model.head?.parent)) return;
  const weapon = edgeOf(blade);
  if (!weapon) return;
  syncCrowdUnder(foe.model.root);
  const links = foe.model.joints ? silhouette(foe.model.joints) : dummyLinks(foe);
  const edge = new Vec3(), axis = new Vec3(), point = new Vec3();
  let gap = Infinity;
  for (const part of weapon.parts) {
    if (part.kind === 'solid' || weapon.name === 'Axe' && part.kind !== 'slice') continue;
    for (const link of links) {
      nearestLink(part.a, part.b, link, edge, axis);
      const distance = axis.distanceTo(edge) - link.r - part.radius;
      if (distance >= gap) continue;
      gap = distance;
      point.copy(edge);
    }
  }
  return { gap, point };
}

interface Target {
  body: CutBody;
  paths: SurfacePass[];
  links?: CutBody[];
}

// Sample the posed volumes when a heavy head is stopped by a
// leaning actor before the navigation capsule. Use the same swept
// contact, motion and payment gates for every sample.
const checkLinks = (name: string) => name === 'Mace' || name === 'Maul' || name === 'Axe' || name === 'Greataxe';
function posed(foe: Enemy): CutBody[] {
  if (!foe.hasRig || !foe.model.joints) return [];
  syncCrowdUnder(foe.model.root);
  const out: CutBody[] = [];
  for (const { a, b, r } of silhouette(foe.model.joints)) {
    const n = a === b ? 0 : 3;
    for (let i = 0; i <= n; i++) {
      const { x, y, z } = a.clone().lerp(b, n ? i / n : 0);
      out.push({ x, y: y - r, z, height: 2 * r, r });
    }
  }
  return out;
}

/** One list per cast, including a crossing cut. A second edge, a longer
 *  frame or a foe moving back into the cut must never pay twice. */
export class BladePass {
  private edges: ReturnType<typeof edgeOf>[] = [];
  private bodies = new Map<Enemy, Target>();
  private struck = new Set<Enemy>();
  private beat = 0;
  private guide?: SwordContact;
  get pressure() { return this.guide?.seconds ?? 0; }
  readonly contacts: Contact[] = [];

  private readonly single: boolean;
  private readonly chops: boolean;
  constructor(single = false, chops = false) { this.single = single; this.chops = chops; }

  advance(blades: readonly Blade[], beat: number, foes: Enemy[], active: number[], allowed: (e: Enemy) => boolean,
    stroke?: { plan: SwordStroke; foe: Enemy; time: number }): void {
    const edges = blades.map(edgeOf);
    this.contacts.length = 0;
    const at = (k: number) => clamp((k - this.beat) / Math.max(1e-6, beat - this.beat), 0, 1);
    const lo = at(0.72), hi = at(1.42);
    for (const foe of foes) {
      if (!foe.alive || foe.spawning || foe.buried || foe.ally || this.struck.has(foe)) continue;
      if (stroke?.foe === foe && foe.hasRig && foe.model.joints && edges[0]?.name === 'Sword') {
        const { a, b } = edges[0].parts[0];
        syncCrowdUnder(foe.model.root);
        const activeNow = active.includes(0) && hi > at(stroke.plan.start) && allowed(foe);
        const hit = (this.guide ??= new SwordContact()).advance(stroke.plan,
          { time: stroke.time, a, b, links: silhouette(foe.model.joints) }, activeNow);
        if (hit) {
          this.contacts.push({ ...hit, foe, name: 'Sword', hand: 0, posed: true,
            point: new Vec3(hit.point.x, hit.point.y, hit.point.z),
            direction: new Vec3(hit.direction.x, hit.direction.y, hit.direction.z).normalize() });
          this.struck.add(foe);
        }
        continue;
      }
      const y = foe.worldY;
      const body = { x: foe.pos.x, y, z: foe.pos.z, height: (foe.duckedTop ?? y + foe.height) - y, r: foe.radius };
      const target: Target = this.bodies.get(foe) ?? { body, paths: [] };
      const previous = target.links;
      if (this.single || edges.some(e => e && checkLinks(e.name))) {
        target.links = posed(foe);
      }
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
        const path = target.paths[hand] ??= new SurfacePass(this.single, this.chops);
        let posedHit = false;
        let hit = path.trace(edge.name, last.parts, edge.parts, old, body, lo, hi);
        if ((this.single || checkLinks(edge.name)) && target.links && previous) for (const [i, link] of target.links.entries()) {
          if (!previous[i]) continue;
          // A sword can contact anywhere along its span, including
          // moving arms which kept the fitted sword away from the core.
          const part = edge.parts[0].kind === 'solid' ? 1 : 0;
          const end = edge.parts[part], start = last.parts[part];
          const slot = i + 2 + hand * target.links.length;
          const margin = link.r + (this.single ? end.a.distanceTo(end.b) + 0.06 : 0.55) + end.a.distanceTo(start.a);
          if (Math.hypot(end.a.x - link.x, end.a.y - link.y - link.r, end.a.z - link.z) > margin) {
            delete target.paths[slot];
            continue;
          }
          const pass = target.paths[slot] ??= new SurfacePass(this.single, this.chops);
          const candidate = pass.trace(edge.name, last.parts, edge.parts, previous[i], link, lo, hi);
          if (candidate && (!hit || candidate.fraction < hit.fraction)) {
            hit = candidate;
            posedHit = true;
          }
        }
        if (hit && (!first || hit.fraction < first.fraction)) {
          first = { ...hit, name: edge.name, foe, hand, posed: posedHit, point: new Vec3().set(hit.point.x, hit.point.y, hit.point.z),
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

  /** The cut lands on `foe`, once a cast, where the blade is nearest it, driven the way `direction` goes. */
  land(foe: Enemy, blade: Blade | undefined, direction: Vec3, name = 'Sword', hand = 0, impact = 0): void {
    if (!blade || !foe.alive || foe.spawning || foe.buried || foe.ally || this.struck.has(foe)) return;
    const from = blade.from.getWorldPosition(new Vec3()), to = blade.to.getWorldPosition(new Vec3());
    // (in the body, not on its round nor over its bowed head: a skeleton's sparks hung in the air beside it)
    const top = foe.worldY + foe.height * 0.82, point = new Vec3();
    let near = Infinity;
    for (let i = 0; i <= 8; i++) {
      const at = from.clone().lerp(to, i / 8), y = clamp(at.y, foe.worldY + foe.height * 0.25, top);
      const away = Math.hypot(at.x - foe.pos.x, at.z - foe.pos.z), off = Math.hypot(Math.max(0, away - foe.radius), at.y - y);
      if (off >= near) continue;
      near = off;
      const k = Math.min(1, foe.radius * 0.6 / Math.max(0.01, away));
      point.set(foe.pos.x + (at.x - foe.pos.x) * k, y, foe.pos.z + (at.z - foe.pos.z) * k);
    }
    this.contacts.push({ foe, name, hand, posed: true, point, direction: direction.clone().normalize(),
      fraction: 1, slice: 0.3, draw: 0.2, duration: 1 / 60, impact });
    this.struck.add(foe);
  }
}
