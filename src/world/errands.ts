// Somebody of the village going about a stretch of work, written as it's told: a generator a frame a step
// (`Errands`), his walk from mark to mark, his hands on what he's told to hold, his eyes on what he's told to look at.
// The smith's round (smithLife.ts) and Odo's fetching of his swords (odoErrand.ts) are made of it. All its places are
// in one frame, his root's parent's (`ground`).
import { type Node, Quat, Vec3 } from '../engine/api/index.ts';
import type { HandOn, WorkBody, WorkPose } from '../entities/models/folkWork';
import type { Joints } from '../entities/models/rig';
import { clamp, smooth } from '../util';
import { laid, type Tool } from './smithTools';

const V = (x: number, y: number, z: number): Vec3 => new Vec3(x, y, z);
/** a mark on the floor he works from: where, and the way he faces (rad: 0 along his ground's +z) */
export interface Mark { x: number; z: number; yaw: number }
export type Work = Generator<void, void, number>;
/** a hand's hold on a tool: `along` up its handle, `r` thick there */
export interface Grip { tool: Tool; along: number; r: number; elbow?: number; /** how far up and down it his hand may slide to where his arm reaches */ slide?: [number, number]; /** by the bar across its end, not along it */ across?: boolean }
/** how far from his shoulder his hand works well (m) */
const REACH = 0.565;
/** his walk (m/s), how fast he gets to it (m/s²) and how fast he turns (rad/s) */
const WALK = 1.05, GETS_GOING = 2.6, TURNS = 3.4;

/** Who does it: a body moved as folkWork.ts moves one. */
export interface Doer extends WorkBody { root: Node; readonly joints: Joints }

export class Errands {
  /** what he may take in his hands: each is brought the last of the way into the fist that has it (`follow`) */
  tools: Tool[] = [];
  /** a hero in his way (his ground's frame): he waits for them to step aside, or null */
  blocked: Vec3 | null = null;
  /** how fast he walks (m/s) */
  pace = WALK;
  readonly at: Mark;
  readonly velocity = { x: 0, z: 0 };
  readonly body = { lean: 0.1, twist: 0, tip: 0, sink: 0.02, brisk: 1 };
  look: Vec3 | null = null;
  /** his head dipped besides (rad) */
  nod = 0;
  left: Grip | HandOn | null = null;
  right: Grip | HandOn | null = null;
  dt = 0;
  protected readonly frame = new Quat();
  protected readonly gaze = V(0, 0, 0);
  protected readonly gap = V(0, 0, 0);
  protected readonly way = V(0, 0, 0);
  private readonly slid: [number, number] = [0, 0];
  private readonly holds: [HandOn, HandOn] = [0, 1].map(() => ({ at: V(0, 0, 0), dir: V(0, 1, 0), r: 0.015 })) as [HandOn, HandOn];
  private readonly flats: [Vec3, Vec3] = [V(0, 0, 0), V(0, 0, 0)];
  private readonly fists: [Vec3, Vec3] = [V(0, 0, 0), V(0, 0, 0)];
  private readonly slip = new Map<Tool, { by: number; share: number; off: Vec3 }>();
  readonly q = new Quat();
  private readonly posed: WorkPose = { speed: 0, goal: { x: 0, z: 0 }, lean: 0, twist: 0, tip: 0, sink: 0, look: null, left: null, right: null };

  constructor(protected readonly doer: Doer, protected readonly ground: Node, at: Mark) {
    this.at = { ...at };
  }

  /** how high the ground is under him (m, his ground's frame) */
  floor(): number { return 0; }

  stand(): void {
    this.doer.root.position.set(this.at.x, this.floor(), this.at.z);
    this.doer.root.rotation.y = this.at.yaw;
  }

  /** A frame nobody sees: he's only where he is, and stood afresh the next one that's seen. */
  unseen(): void { this.stand(); this.hidden = true; }
  private hidden = false;

  /** His body brought to where his errand has it this frame, come from (`fromX`, `fromZ`). */
  show(fromX: number, fromZ: number): void {
    const { dt, posed, ground } = this;
    this.stand();
    if (this.hidden) { this.doer.placed(); this.hidden = false; }
    this.velocity.x = dt > 0 ? (this.at.x - fromX) / dt : 0;
    this.velocity.z = dt > 0 ? (this.at.z - fromZ) / dt : 0;
    posed.goal.x = this.velocity.x;
    posed.goal.z = this.velocity.z;
    posed.speed = Math.hypot(this.velocity.x, this.velocity.z);
    Object.assign(posed, this.body);
    ground.updateMatrixWorld(true);
    ground.getWorldQuaternion(this.frame);
    posed.look = this.lookNow();
    posed.nod = this.nod;
    posed.left = this.holdOf(0, this.left);
    posed.right = this.holdOf(1, this.right);
    this.doer.pose(dt, posed);
  }

  /** What he holds moved the last of the way into the fist that holds it: a grip his wrist can't quite give is given by
   *  the tool, a hair, never by his hand hung beside it. */
  follow(dt: number): void {
    const { fists, slip, gap, way } = this;
    if (!this.tools.length) return;
    this.doer.fists(fists);
    for (const tool of this.tools) {
      const i = this.right && 'tool' in this.right && this.right.tool === tool ? 1 : this.left && 'tool' in this.left && this.left.tool === tool ? 0 : -1;
      const held = slip.get(tool) ?? { by: -1, share: 0, off: V(0, 0, 0) };
      slip.set(tool, held);
      if (i >= 0) {
        if (held.by !== i) held.share = -1.2;
        held.share = Math.min(1, held.share + dt / 0.3);
        const grip = (i ? this.right : this.left) as Grip;
        tool.way(way);
        this.ground.worldToLocal(gap.copy(fists[i ? 1 : 0])).sub(tool.point(grip.along, this.gaze));
        gap.addScaledVector(way, -gap.dot(way));
        gap.multiplyScalar(tool.still ? 0 : Math.min(1, 0.06 / Math.max(1e-6, gap.length())));
        if (held.share > 0) held.off.lerp(gap, smooth(held.share) * (1 - Math.exp(-14 * dt))); else held.off.multiplyScalar(Math.exp(-9 * dt));
      } else held.off.multiplyScalar(Math.exp(-9 * dt));
      held.by = i;
      tool.node.position.copy(tool.at).add(held.off);
    }
  }

  /** What he looks at, in the world. */
  lookNow(): Vec3 | null {
    return this.look ? this.ground.localToWorld(this.gaze.copy(this.look)) : null;
  }

  protected holdOf(i: 0 | 1, grip: Grip | HandOn | null): HandOn | null {
    if (!grip) return null;
    const out = this.holds[i];
    if ('tool' in grip) {
      grip.tool.point(this.reached(i, grip), out.at);
      if (grip.across) grip.tool.side(out.dir); else grip.tool.way(out.dir);
    } else {
      out.at.copy(grip.at);
      out.dir.copy(grip.dir);
    }
    out.key = 'tool' in grip ? `${grip.tool.node.name} ${grip.along}` : grip.key ?? 'at';
    out.r = grip.r;
    out.elbow = grip.elbow;
    out.open = 'tool' in grip ? false : grip.open;
    out.flat = 'tool' in grip || !grip.flat ? undefined : this.flats[i].copy(grip.flat).applyQuaternion(this.frame).normalize();
    out.curl = 'tool' in grip ? undefined : grip.curl;
    out.loose = 'tool' in grip ? undefined : grip.loose;
    out.clasp = 'tool' in grip ? undefined : grip.clasp;
    this.ground.localToWorld(out.at);
    out.dir.applyQuaternion(this.frame).normalize();
    return out;
  }

  /** How far up `grip`'s tool his hand is: where it's told, or slid along it toward where his arm reaches it. */
  protected reached(i: 0 | 1, grip: Grip): number {
    if (!grip.slide) return (this.slid[i] = grip.along);
    const { shoulderL, shoulderR } = this.doer.joints, { gaze, way, gap } = this;
    this.ground.worldToLocal((i ? shoulderR : shoulderL).getWorldPosition(gaze));
    grip.tool.way(way);
    // (the stretch of it within his reach is `half` either side of its nearest to his shoulder)
    const near = gap.subVectors(gaze, grip.tool.at).dot(way), off = gap.addScaledVector(way, -near).length();
    const half = Math.sqrt(Math.max(0, REACH * REACH - off * off));
    const to = clamp(clamp(grip.along, near - half, near + half), ...grip.slide);
    if (this.slid[i] === 0 || Math.abs(this.slid[i] - to) > 0.5) this.slid[i] = to;
    return (this.slid[i] += (to - this.slid[i]) * (1 - Math.exp(-10 * this.dt)));
  }

  /** A point of his own frame (x to his left, y up, z ahead) in the forge's. */
  mine(x: number, y: number, z: number, out = V(0, 0, 0)): Vec3 {
    const c = Math.cos(this.at.yaw), s = Math.sin(this.at.yaw);
    return out.set(this.at.x + x * c + z * s, y, this.at.z - x * s + z * c);
  }

  /** A way of his own frame's in the forge's. */
  mineWay(x: number, y: number, z: number): Vec3 {
    const c = Math.cos(this.at.yaw), s = Math.sin(this.at.yaw);
    return V(x * c + z * s, y, -x * s + z * c);
  }

  /** `secs` of an errand: `each` called every frame with its share done (0 to 1) and the time in it. */
  * act(secs: number, each: (share: number, t: number) => void): Work {
    for (let t = 0; ;) {
      t += yield;
      each(Math.min(1, t / secs), Math.min(t, secs));
      if (t >= secs) return;
    }
  }

  /** `tool` left lying where `at` says. */
  rest(tool: Tool, { at, up, face }: { at: Vec3; up: Vec3; face: Vec3 }): void {
    tool.still = true;
    tool.to(at, laid(up, face, this.q), this.dt);
  }

  /** `tool` carried before him: at (x, y, z) of his own frame, laid `up` and `face` of it. */
  carry(tool: Tool, x: number, y: number, z: number, up: Vec3, face: Vec3): void {
    tool.still = false;
    tool.to(this.mine(x, y, z), laid(this.mineWay(up.x, up.y, up.z), this.mineWay(face.x, face.y, face.z), this.q), this.dt);
  }

  /** What he carries as he goes about, each frame. */
  bring: (() => void) | null = null;

  /** Walked to `to` by way of `by`, his turn led by his way and brought round to the mark's as he comes to it. */
  * walk(to: Mark, ...by: readonly (readonly [number, number])[]): Work {
    const points = [[this.at.x, this.at.z] as const, ...by, [to.x, to.z] as const];
    const lengths = points.slice(1).map(([x, z], i) => Math.hypot(x - points[i][0], z - points[i][1]));
    const whole = lengths.reduce((a, b) => a + b, 0), short = whole < 0.75;
    let gone = 0, speed = 0, turning = 0;
    this.body.brisk = 0.6;
    for (;;) {
      const dt = yield;
      const left = whole - gone, most = Math.min(this.pace, Math.sqrt(2 * GETS_GOING * Math.max(0, left)) + 0.02);
      // (off once he's near enough facing his way: turned round on the spot first where it's behind him)
      const ahead = this.along(points, lengths, Math.min(whole, gone + 0.3));
      const way = short || left < 0.42 ? to.yaw : Math.atan2(ahead[0] - this.at.x, ahead[1] - this.at.z);
      const off = Math.atan2(Math.sin(way - this.at.yaw), Math.cos(way - this.at.yaw));
      const wanted = clamp(off * 5, -TURNS, TURNS);
      turning += clamp(wanted - turning, -14 * dt, 14 * dt);
      this.at.yaw += turning * dt;
      // (somebody stood where he's going: he waits for them)
      const stopped = this.blocked && (this.blocked.x - this.at.x) * (ahead[0] - this.at.x) + (this.blocked.z - this.at.z) * (ahead[1] - this.at.z) > 0.08;
      const faces = stopped ? 0 : short ? 1 : clamp(1.6 - Math.abs(off), 0.12, 1);
      speed += clamp(most * faces - speed, -4 * dt, GETS_GOING * dt);
      gone = Math.min(whole, gone + speed * dt);
      const [x, z] = this.along(points, lengths, gone);
      this.at.x = x;
      this.at.z = z;
      this.settle(0.07, 0, 0.012);
      this.bring?.();
      if (whole - gone < 0.004 && Math.abs(off) < 0.03) break;
    }
    this.at.x = to.x;
    this.at.z = to.z;
  }

  protected along(points: readonly (readonly [number, number])[], lengths: readonly number[], far: number): [number, number] {
    let i = 0;
    while (i < lengths.length - 1 && far > lengths[i]) far -= lengths[i++];
    const t = lengths[i] > 1e-6 ? clamp(far / lengths[i], 0, 1) : 1, [ax, az] = points[i], [bx, bz] = points[i + 1];
    return [ax + (bx - ax) * t, az + (bz - az) * t];
  }

  settle(lean: number, twist = 0, sink = 0.02, tip = 0): void {
    Object.assign(this.body, { lean, twist, sink, tip });
  }
}
