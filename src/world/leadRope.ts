// The donkey's lead: a rope from the ring under its chin to the hand that has it, or tied to its saddle's ring while
// nobody does, hung slack between the two. Rewritten each frame it's seen, in the village's frame.
import { Attribute, DynamicDrawUsage, Geometry, type Material, Mesh, Vec3 } from '../engine/api/index.ts';
import type { Donkey } from '../entities/models/donkey';
import { damp } from '../util';

/** how long it is (m), how thick, its lengths and its sides */
const ROPE = { long: 1.05, r: 0.0085, lengths: 16, sides: 6 };

export class LeadRope {
  readonly mesh: Mesh;
  /** who has it: where their fist is (the village's frame), or null: tied to the saddle */
  hand: Vec3 | null = null;
  private held = 0;
  private readonly tied = new Vec3();
  private readonly ring = new Vec3();
  private readonly end = new Vec3();
  private readonly last = new Vec3();
  private readonly points = Array.from({ length: ROPE.lengths + 1 }, () => new Vec3());
  private readonly at: Attribute;
  private readonly out: Attribute;

  constructor(readonly material: Material) {
    const { lengths, sides } = ROPE, geometry = new Geometry(), count = (lengths + 1) * (sides + 1), uv = new Float32Array(count * 2), index: number[] = [];
    this.at = new Attribute(new Float32Array(count * 3), 3);
    this.out = new Attribute(new Float32Array(count * 3), 3);
    for (const a of [this.at, this.out]) a.setUsage(DynamicDrawUsage);
    for (let i = 0; i <= lengths; i++) for (let k = 0; k <= sides; k++) {
      uv.set([k / sides, (i / lengths) * 24], (i * (sides + 1) + k) * 2);
      if (i === lengths || k === sides) continue;
      const a = i * (sides + 1) + k, b = a + sides + 1;
      index.push(a, b, a + 1, a + 1, b, b + 1);
    }
    geometry.setAttribute('position', this.at);
    geometry.setAttribute('normal', this.out);
    geometry.setAttribute('uv', new Attribute(uv, 2));
    geometry.setIndex(index);
    this.mesh = new Mesh(geometry, material);
    this.mesh.name = 'donkey lead';
    this.mesh.castShadow = true;
    this.mesh.frustumCulled = false;
    this.mesh.userData.noMerge = true;
  }

  /** Where it's tied to the saddle now (the village's frame). */
  knot(donkey: Donkey, out: Vec3): Vec3 { return donkey.bone('body').localToWorld(out.copy(donkey.hook)); }

  /** Hung for the frame, once the donkey and the hand are where they are. */
  step(dt: number, donkey: Donkey): void {
    const { points, ring, tied, end, last } = this, side = new Vec3(1, 0, 0).transformDirection(donkey.root.matrixWorld);
    donkey.bone('head').localToWorld(ring.copy(donkey.lead));
    this.knot(donkey, tied);
    this.held = damp(this.held, this.hand ? 1 : 0, 9, dt);
    if (this.hand) last.copy(this.hand);
    end.lerpVectors(tied, last, this.held);
    const far = ring.distanceTo(end), slack = Math.sqrt(Math.max(0.0004, ROPE.long * ROPE.long - far * far) * 0.375) * (0.35 + 0.4 * this.held);
    // (tied, it lies out round its neck and shoulder, never through them)
    const bow = 0.2 * (1 - this.held);
    points.forEach((p, i) => {
      const t = i / ROPE.lengths, hang = 4 * t * (1 - t);
      p.lerpVectors(ring, end, t).addScaledVector(side, bow * hang ** 0.7);
      p.y -= slack * hang;
    });
    this.lay();
  }

  private lay(): void {
    const { points, at, out } = this, { sides, r } = ROPE, along = new Vec3(), a = new Vec3(), b = new Vec3(), up = new Vec3(0, 1, 0.01).normalize();
    points.forEach((p, i) => {
      along.subVectors(points[Math.min(points.length - 1, i + 1)], points[Math.max(0, i - 1)]).normalize();
      a.crossVectors(along, up).normalize();
      b.crossVectors(along, a);
      for (let k = 0; k <= sides; k++) {
        const w = (k / sides) * Math.PI * 2, c = Math.cos(w), s = Math.sin(w), n = i * (sides + 1) + k;
        const x = a.x * c + b.x * s, y = a.y * c + b.y * s, z = a.z * c + b.z * s;
        at.setXYZ(n, p.x + x * r, p.y + y * r, p.z + z * r);
        out.setXYZ(n, x, y, z);
      }
    });
    at.needsUpdate = out.needsUpdate = true;
  }
}
