// Compare articulated motion in the character's own frame. Ignore different stations, facing,
// duration and starting poses so a relabelled animation does not count as a different job.
import { Vec3, type Node, type SkinnedMesh } from '../../src/engine/api/index.ts';

type Track = Map<number, Vec3[]>;
const STEPS = 10;

// The two mail sections must be distinct even before simplification. A joined sleeve
// lost its elbow rings at 480x300 and left a sheet of metal spanning the bent arm.
function checkMail(node: Node, elbow: Node): void {
  const metal = node.getObjectByName('castle metal') as SkinnedMesh;
  const { index, attributes: { skinIndex, skinWeight } } = metal.geometry;
  const part = (i: number) => {
    const bone = metal.skeleton.bones[skinWeight.getX(i) > 0.5 ? skinIndex.getX(i) : skinIndex.getY(i)];
    return bone === elbow ? 1 : bone === elbow.parent ? 2 : 0;
  };
  let seen = 0;
  const triangles = index!.array;
  for (let i = 0; i < triangles.length; i += 3) {
    const mask = part(triangles[i]) | part(triangles[i + 1]) | part(triangles[i + 2]);
    if (mask === 3) throw new Error('Metal bridging the guard elbow');
    seen |= mask;
  }
  if (seen !== 3) throw new Error('Missing upper or lower arm armour');
}

function difference(a: Track, b?: Track): number {
  const v = new Vec3(), w = new Vec3();
  let peak = 0;
  for (let i = 1; i < STEPS; i++) {
    const points = a.get(i)!;
    for (let j = 0; j < points.length; j++) {
      v.subVectors(points[j], a.get(0)![j]);
      if (b) v.sub(w.subVectors(b.get(i)![j], b.get(0)![j]));
      peak = Math.max(peak, v.length());
    }
  }
  return peak;
}

/** Compare signals in body space and measure arm clearance. */
export class Gestures {
  private readonly tracks = new Map<string, Track>();
  private readonly joints = new Map<Node, Node[]>();
  private readonly signals = new Map<Node, Node>();
  private readonly direction = new Vec3();
  private bend = 0;
  private worst = '';
  private readonly forearm = new Vec3();
  private readonly elbow = new Vec3();
  private inside = Infinity;
  private folded = 0;
  private closestPlate = '';
  private tightest = '';

  sample(node: Node, task: string): void {
    const u = node.userData.phase;
    if (!Number.isFinite(u) || u < 0 || u > 1) throw new Error('Invalid task phase ' + task);
    if (node.name === 'castle guard') {
      let hand = this.signals.get(node);
      if (!hand) {
        hand = node.getObjectByName('signal hand')!;
        checkMail(node, hand.parent!.parent!);
        this.signals.set(node, hand);
      }
      const finger = this.direction.set(0, -1, 0).applyQuaternion(hand.quaternion)
        .applyQuaternion(hand.parent!.quaternion);
      const bend = Math.acos(Math.min(1, Math.max(-1, -finger.y))) * 180 / Math.PI;
      if (!Number.isFinite(bend)) throw new Error('Invalid wrist in ' + task);
      if (bend > this.bend) {
        this.bend = bend;
        this.worst = task + ' at ' + u.toFixed(2);
      }
      // Read the actual forearm in chest space, including the frames between the ten sampled poses.
      const wrist = hand.parent!, elbow = wrist.parent!, shoulder = elbow.parent!;
      this.elbow.copy(elbow.position).applyQuaternion(shoulder.quaternion).add(shoulder.position);
      const angle = Math.abs(elbow.rotation.x) * 180 / Math.PI;
      if (angle > this.folded) {
        this.folded = angle;
        this.tightest = task + ' at ' + u.toFixed(2);
      }
      for (let i = 0; i <= 6; i++) {
        const { x, y, z } = this.forearm.copy(wrist.position).multiplyScalar(0.2 + i * 0.12)
          .applyQuaternion(elbow.quaternion).applyQuaternion(shoulder.quaternion).add(this.elbow);
        // The plate is 23 cm across from centre and 18 cm deep. Allow 7 cm for the rolled arm guard.
        if (y < -0.13 || y > 0.16) continue;
        const gap = (Math.hypot(x / 0.30, z / 0.25) - 1) * 0.25;
        if (gap < this.inside) {
          this.inside = gap;
          this.closestPlate = task + ' at ' + u.toFixed(2);
        }
      }
    }
    const k = Math.min(STEPS - 1, Math.floor(u * STEPS));
    let track = this.tracks.get(task);
    if (!track) this.tracks.set(task, track = new Map());
    if (track.has(k)) return;
    let joints = this.joints.get(node);
    if (!joints) {
      joints = ['left wrist', 'right wrist', 'head pivot'].map(name => node.getObjectByName(name)!);
      this.joints.set(node, joints);
    }
    // Only a raised signal arm must be bent. Joss leaves his free hand at his side during a belt check.
    if (k > 1 && k < 9 && (node.name === 'castle guard' ||
        (node.name === 'castle gateSergeant' && node.userData.action !== 'inspect'))) {
      const shoulder = node.getObjectByName('left shoulder')!;
      const reach = shoulder.getWorldPosition(new Vec3()).distanceTo(joints[0].getWorldPosition(new Vec3()));
      if (reach > 0.472) throw new Error(task + ' extends the left arm ' + reach.toFixed(3) + ' m');
    }
    track.set(k, joints.map((joint, i) => node.worldToLocal(joint.localToWorld(new Vec3(0, 0, i === 2 ? 0.3 : 0)))));
  }

  check(faults: string[], measured: string[]): void {
    measured.push('Maximum signal wrist bend ' + this.bend.toFixed(1) + ' degrees, ' + this.worst);
    if (!this.worst || this.bend > 75) faults.push('Check signal wrist ' + this.worst);
    measured.push('Maximum elbow bend ' + this.folded.toFixed(1) + ' degrees, ' + this.tightest);
    measured.push('Forearm clearance ' + this.inside.toFixed(3) + ' m, ' + this.closestPlate);
    if (!this.tightest || this.folded > 127) faults.push('Folded signal arm ' + this.tightest);
    if (!this.closestPlate || this.inside < -0.005) faults.push('Arm through plate ' + this.closestPlate);
    let closest = Infinity;
    const complete: [string, Track][] = [];
    for (const [name, track] of this.tracks) {
      if (track.size !== STEPS) {
        faults.push(name + ' only reached ' + track.size + ' of ' + STEPS + ' phases');
        continue;
      }
      if (!(difference(track) > 0.035)) faults.push('Still during ' + name);
      for (const [other, earlier] of complete) {
        const gap = difference(track, earlier);
        if (!(gap > 0.025)) faults.push(name + ' repeats ' + other);
        closest = Math.min(closest, gap);
      }
      complete.push([name, track]);
    }
    measured.push(complete.length + ' complete motions, smallest peak difference ' + closest.toFixed(3) + ' m');
  }
}
