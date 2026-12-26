// Where an animal's feet are as it goes about: each stays where it was set down on the ground, whatever the body over it
// does (goes on, turns, stops), until it's that foot's turn, and is then carried to where the body will be when it next
// bears it. So it steps round as it turns, and steps up square as it stops. From Kenneth, of legs swung to a clock under a
// body that turned on them: "Dog needs work on smoother animations, and same for cat, seems too robotic".
import type { Node } from '../../engine/api/index.ts';

/** How it's going: how fast on (m/s) and round (rad/s). */
export interface Going { speed: number; turn: number; slide?: { vx: number; vz: number } }

/** A foot now: how far from where it stands at rest (its own frame's units), how far through its time down or its step
 *  (0 to 1; `swing` 0 while it's down), how much of a stride it is (0 to 1), and how high it's carried (0 to 1). */
export interface Foot { name: string; x: number; z: number; gone: number; swing: number; full: number; high: number }

interface Tread extends Foot { at: number; trots: number; lead: number; restX: number; restZ: number; heldX: number; heldZ: number; fromX: number; fromZ: number; up: boolean; waits: boolean; u: number; lifts: number; aside: number }

/** Its walk: rounds a second at its own pace, that pace (m/s) and how long a round is there (m), the share of a round a
 *  foot is down, and how far out its feet are from its middle (m). */
export interface Walk {
  pace: number; speed: number; stride: number; planted: number; out: number;
  /** the trot it breaks into as it hurries: from what speed to what speed it comes on, and its own numbers there */
  trot?: { from: number; pace: number; speed: number; stride: number; planted: number };
}

const wrap = (u: number): number => u - Math.floor(u);

export class Footfalls {
  /** how far through its round it is (0 to 1) */
  round = 0;
  /** all its feet square under it, and nowhere to go */
  resting = true;
  /** how many times each foot has been picked up (a harness's) */
  steps = 0;
  /** how much of a trot it goes at (0 a walk to 1) */
  trot = 0;
  /** how quick its steps are for the ground it covers (1 its own): quicker, they're shorter. Its walk wanders by it, no
   *  two going in step (from Kenneth, of the goats: "too robotic for their walking animation") */
  tempo = 1;
  readonly feet: Tread[];
  private placed = false;
  /** how much quicker than its own its round goes, to catch up a foot left behind */
  private hurry = 1;

  /** `at` where in a round each comes down (`trots` at a trot), and how far ahead of where it stands its steps are
   *  centred (`lead`, its frame's units). */
  constructor(feet: readonly { name: string; at: number; x: number; z: number; trots?: number; lead?: number }[], private readonly walk: Walk) {
    this.feet = feet.map(({ name, at, x, z, trots = at, lead = 0 }) => ({ name, at, trots, lead, restX: x, restZ: z, x: 0, z: 0, gone: 0.5, swing: 0, full: 0, high: 0, heldX: 0, heldZ: 0, fromX: 0, fromZ: 0, up: false, waits: true, u: 0, lifts: 1, aside: 0 }));
  }

  /** Off the ground, all its feet at once: they're set down under it wherever it next stands. */
  lift(): void { this.placed = false; }

  /** Its walk as it goes now: some way from its walk to its trot. */
  private gait(): Walk {
    const { walk, trot: k } = this, { trot } = walk;
    if (!trot || !k) return walk;
    const mix = (key: 'pace' | 'planted' | 'speed' | 'stride'): number => walk[key] + (trot[key] - walk[key]) * k;
    return { pace: mix('pace'), speed: mix('speed'), stride: mix('stride'), planted: mix('planted'), out: walk.out };
  }

  /** The rounds a second it takes going so: quicker as it hurries, its steps longer too, up to what its legs reach, and
   *  turning, never so far that its legs cross. */
  rate({ speed, turn }: Going): number {
    const { pace, speed: own, stride, out, planted } = this.gait(), brisk = Math.sqrt((speed + Math.abs(turn) * out) / own);
    return Math.max(pace * this.tempo * Math.max(0.62, brisk), speed / (stride * 1.3), Math.abs(turn) * planted / 0.5);
  }

  /** `dt` on, the body at `root`. */
  step(dt: number, root: Node, going: Going): void {
    const hurries = this.walk.trot;
    if (hurries) {
      // (no quicker than its pairs of legs can come together: a foot's turn never runs back)
      const k = Math.max(0, Math.min(1, (going.speed - hurries.from) / (hurries.speed * 0.85 - hurries.from)));
      this.trot += Math.max(-dt * 2.6, Math.min(dt * 2.6, k * k * (3 - 2 * k) - this.trot));
    }
    const gait = this.gait(), { planted } = gait, { x, z } = root.position, facing = root.rotation.y, size = root.scale.x, c = Math.cos(facing), s = Math.sin(facing);
    const world = (lx: number, lz: number, turned = 0, ahead = 0): [number, number] => {
      const a = facing + turned, cc = Math.cos(a), ss = Math.sin(a), mid = facing + turned / 2;
      return [x + Math.sin(mid) * ahead + (lx * cc + lz * ss) * size, z + Math.cos(mid) * ahead + (lz * cc - lx * ss) * size];
    };
    const { stride } = gait, near = stride * 0.05, turnOf = (f: Tread): number => wrap(this.round + f.at + (f.trots - f.at) * this.trot);
    const off = (f: Tread): number => { const [wx, wz] = world(f.restX, f.restZ); return Math.hypot(f.heldX - wx, f.heldZ - wz); };
    // (put somewhere else at once: its feet with it)
    if (!this.placed || this.feet.some((f) => off(f) > stride * 1.6)) {
      this.placed = this.resting = true;
      for (const f of this.feet) { [f.heldX, f.heldZ] = world(f.restX, f.restZ); f.up = false; f.waits = true; f.swing = f.high = f.full = 0; }
    }
    const goes = going.speed > 0.03 || Math.abs(going.turn) > 0.12;
    if (this.resting && (goes || this.feet.some((f) => off(f) > near))) {
      // (off with the foot furthest from where it's going)
      const ahead = this.feet.reduce((a, b) => (off(b) > off(a) + 1e-4 ? b : a));
      this.resting = false;
      this.round = wrap(planted - ahead.at - 1e-4);
      // (one that would be in the air by now stays down till its next turn)
      for (const f of this.feet) { f.u = turnOf(f); f.waits = f.u >= planted; f.full = 0; }
      ahead.waits = false;
      ahead.full = 0;
    }
    // (one left behind, as it sets off or is turned about: the round hurries on to it)
    const left = this.resting ? 0 : Math.max(...this.feet.map((f) => (f.up ? 0 : off(f)))) / (stride * planted * 0.56);
    // (hurried and let off over a few frames: at once, where a foot in the air was bound leapt ahead of it)
    const own = this.rate(going), most = dt * 9;
    this.hurry += Math.max(-most, Math.min(most, Math.min(2.2, Math.max(1, left) ** 3) - this.hurry));
    const rate = own * this.hurry;
    if (!this.resting) this.round = wrap(this.round + rate * dt);
    let square = !goes;
    for (const f of this.feet) {
      const u = this.resting ? f.u : turnOf(f);
      if (u < f.u - 0.5) { if (f.waits) f.full = 0; f.waits = false; if (f.up) { f.up = false; f.swing = 0; f.high = 0; } }
      f.u = u;
      if (!f.waits && !f.up && u >= planted && !this.resting) {
        if (!goes && off(f) < near) f.waits = true;
        else {
          f.up = true;
          this.steps++;
          f.fromX = f.heldX;
          f.fromZ = f.heldZ;
          // (no two steps alike: one carried higher than the last, or set down a little wide)
          const chance = Math.sin(this.steps * 12.9898 + f.at * 7) * 43758.5453, share = chance - Math.floor(chance);
          f.lifts = 0.82 + share * 0.36;
          f.aside = (share - 0.5) * 0.07 * stride * f.full;
        }
      }
      if (f.up) {
        const k = Math.max(0, (u - planted) / (1 - planted)), ease = k * k * (3 - 2 * k), until = (1 - u) / rate + planted / 2 / own;
        // Stepping out of a hero's way, it faces where it was looking and plants along its actual motion.
        const [tx, tz] = world(f.restX + (goes ? f.aside : 0), f.restZ + (going.slide ? 0 : f.lead * f.full), Math.max(-0.7, Math.min(0.7, going.turn * until)), going.slide ? 0 : going.speed * until);
        const dx = (going.slide?.vx ?? 0) * until, dz = (going.slide?.vz ?? 0) * until;
        f.heldX = f.fromX + (tx + dx - f.fromX) * ease;
        f.heldZ = f.fromZ + (tz + dz - f.fromZ) * ease;
        f.swing = Math.max(1e-3, k);
        f.high = f.lifts * Math.sin(Math.PI * k ** 0.85) ** 1.5 * Math.min(1, 0.4 + Math.hypot(tx - f.fromX, tz - f.fromZ) / (stride * 0.8));
        square = false;
      } else {
        f.gone = f.waits ? f.gone + (0.5 - f.gone) * Math.min(1, dt * 9) : Math.min(1, u / planted);
        if (off(f) > near) square = false;
      }
      const wants = f.waits ? 0 : Math.min(1, going.speed / (this.walk.speed * 0.7));
      f.full += Math.max(-dt * 5, Math.min(dt * 5, wants - f.full));
      const dx = (f.heldX - x) / size, dz = (f.heldZ - z) / size;
      f.x = dx * c - dz * s - f.restX;
      f.z = dx * s + dz * c - f.restZ;
    }
    if (square) this.resting = true;
  }
}
