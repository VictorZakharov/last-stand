// Judge the drawn props after both actors have animated. This deliberately
// doesn't read the contacts or the collision volumes from the start of tick.
import type { Enemy } from '../../../src/entities/enemy';
import { silhouette, type Link } from '../../../src/entities/models/cleaveBody';
import { partsOf } from '../../../src/combat/cleaveProfile';
import { syncCrowdUnder } from '../../../src/engine/crowd';
import { Vec3 } from './sceneApi';
import type { Lab } from './lab';

const point = new Vec3(), ab = new Vec3(), ap = new Vec3();
function gap(a: Vec3, b: Vec3, radius: number, link: Link) {
  // Sample the shorter body segments every 2 cm independently of the
  // rig's continuous segment fit. Include both ends and the prop radius.
  const n = Math.max(1, Math.ceil(link.a.distanceTo(link.b) / 0.02));
  if (!Number.isFinite(n) || n > 150) throw new Error('invalid posed segment ' + link.name + ' ' + n);
  ab.subVectors(b, a);
  const scale = 1 / Math.max(1e-9, ab.lengthSq());
  let best = Infinity;
  for (let i = 0; i <= n; i++) {
    point.copy(link.a).lerp(link.b, i / n);
    ap.subVectors(point, a);
    const t = Math.min(1, Math.max(0, ab.dot(ap) * scale));
    best = Math.min(best, ap.addScaledVector(ab, -t).lengthSq());
  }
  return Math.sqrt(best) - radius - link.r;
}

function prop(lab: Lab) {
  return (lab.model.swung ?? []).map(({ to }, hand) => {
    const mesh = to.parent!.children.find(c => c.visible && partsOf(c.name).length)!;
    mesh.updateWorldMatrix(true, false);
    const parts = partsOf(mesh.name).map(p => ({
      a: new Vec3(p.a.x, p.a.y, p.a.z).applyMatrix4(mesh.matrixWorld),
      b: new Vec3(p.b.x, p.b.y, p.b.z).applyMatrix4(mesh.matrixWorld), r: p.radius,
    }));
    const j = lab.joints;
    const wrist = hand ? j.handL : j.handR;
    return { parts, wrist: j.chest.worldToLocal(wrist.getWorldPosition(new Vec3())),
      tip: j.chest.worldToLocal(to.getWorldPosition(new Vec3())) };
  });
}

export class AnatomyReview {
  private last: ReturnType<typeof prop> = [];
  private bodies: Link[][] = [];
  private worst = [0, 0, 0, 0];
  private events = ['', '', '', ''];
  private count = [0, 0, 0, 0];
  private speeds = [0, 0];
  private peaks = ['', ''];
  private samples = 0;

  // Independently check a payment against the actual pose before
  // recoil. Sample the drawn head, excluding the handle.
  impactGap(lab: Lab, foe: number) {
    const head = prop(lab)[0].parts.at(-1)!;
    return Math.min(...(this.bodies[foe + 1] ?? []).map(link => gap(head.a, head.b, head.r, link)));
  }

  sample(lab: Lab, foes: Enemy[], frame: number, factor: number) {
    const j = lab.joints;
    for (const bone of [j.shoulderR, j.elbowR, j.handR, j.shoulderL, j.elbowL, j.handL]) {
      const q = bone.quaternion, length = q.dot(q);
      if (!(Math.abs(length - 1) < 0.001)) throw new Error('invalid rotation ' + length + ' at ' + frame + 'f');
    }
    const hands = prop(lab);
    const bodies = [silhouette(lab.joints), ...foes.map(f => {
      if (!f.alive || f.spawning || !f.hasRig || !f.model.joints) return [];
      syncCrowdUnder(f.model.root);
      return silhouette(f.model.joints);
    })];
    for (const [h, hand] of hands.entries()) {
      const prev = this.last[h], side = h ? 'L' : 'R';
      const name = frame + 'f ' + side + ' ' + lab.player.casting?.motion?.cut;
      this.samples++;
      if (prev) {
        const speeds = [hand.wrist.distanceTo(prev.wrist), hand.tip.distanceTo(prev.tip)];
        speeds.forEach((dist, k) => {
          const speed = dist * factor * 60;
          if (speed > this.speeds[k]) { this.speeds[k] = speed; this.peaks[k] = name; }
        });
      }
      const seen = new Set<number>();
      for (const [n, body] of bodies.entries()) for (const [l, link] of body.entries()) {
        if (!n && (link.name === 'upper' + side || link.name === 'fore' + side)) continue;
        const prior = this.bodies[n]?.[l];
        for (const [k, edge] of hand.parts.entries()) {
          const old = prev?.parts[k];
          if (edge.a.distanceToSquared(link.a) > 9) continue;
          const test = (d: number, slot: number) => {
            if (d < -0.005) seen.add(slot);
            if (d < this.worst[slot]) {
              this.worst[slot] = d;
              this.events[slot] = name + ' #' + n + ' ' + link.name;
            }
          };
          const slot = n ? 1 : 0;
          test(gap(edge.a, edge.b, edge.r, link), slot);
          if (!old || !prior) continue;
          for (let i = 1; i < 4 / factor; i++) {
            const u = i * factor / 4;
            test(gap(old.a.clone().lerp(edge.a, u), old.b.clone().lerp(edge.b, u), edge.r, {
              ...link, a: prior.a.clone().lerp(link.a, u), b: prior.b.clone().lerp(link.b, u),
            }), slot + 2);
          }
        }
      }
      for (const k of seen) this.count[k]++;
    }
    this.last = hands;
    this.bodies = bodies;
  }

  report(lines: string[], problems: string[], canary: boolean, single = false) {
    const p = (k: number) => this.count[k] + ' (' + Math.round(-1000 * this.worst[k]) + 'mm ' + this.events[k] + ')';
    lines.push('Anatomy ' + this.samples + ' poses, self ' + p(0) + ', foe ' + p(1)
      + ', between poses self ' + p(2) + ', foe ' + p(3));
    lines.push('Reach speed in chest frame (m/s) ' + this.speeds.map((v, k) => v.toFixed(1) + ' ' + this.peaks[k]).join(', '));
    if (!this.samples || !this.speeds[1]) problems.push('missing armed poses');
    // Allow a half budget over the arm motor for contact corrections.
    // A trapped wrist jumped 80 cm in one frame despite clear end poses.
    const snap = (wrist: number, tip: number) => wrist > 12 * 1.5 || tip > 33 * 1.5;
    if (single && snap(this.speeds[0], this.speeds[1])) problems.push('single Sword jumped during contact');
    if (single && canary && (!snap(48, 0) || !snap(0, 161))) problems.push('missed a one-frame jump');
    if (canary) {
      const a = new Vec3(0, 0, 0), b = new Vec3(0, 1, 0);
      const d = gap(new Vec3(-1, 0.5, 0), new Vec3(1, 0.5, 0), 0.02, { name: 'arm', a, b, r: 0.08 });
      if (d > -0.099) problems.push('missed prop inside arm');
    }
  }
}
