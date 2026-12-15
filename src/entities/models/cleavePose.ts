// A cut in the frame of the moving chest. The pelvis leads the shoulders,
// the grip passes the sternum next and the edge arrives last.
import { type Node, Vec3 } from '../../engine/api/index.ts';
import { STRIKES_WITH } from './weapons';
import type { CleaveBeat, CleavePivot, Style } from '../../combat/cleaveMotion';
import { finishOf, swordChain, PAIR_PREVIEW } from '../../combat/cleaveMotion';
import { clamp, lerp, smooth } from '../../util';
import type { Joints } from './rig';
import type { LegIK } from './ik';
import { curve, type Keys } from './motion';
import { macePose } from './macePose';
import { swordPose } from './swordPose';
import { PairedDynamics } from './pairedDynamics';

const ease = (t: number, a: number, b: number) => smooth(clamp((t - a) / (b - a), 0, 1));

/** Different centres of balance. The shield stays in front, a longsword
 *  reaches out level, the axe cuts on a slope and the maul pulls up low. */
const style: Record<Style, { coil: number; dip: number; reach: number; plane: number; delay: number }> = {
  dual:       { coil: 0.52, dip: 0.065, reach: 0.55, plane: 0.42, delay: 0.08 },
  greatsword: { coil: 0.76, dip: 0.078, reach: 0.49, plane: 0.08, delay: 0.12 },
  greataxe:   { coil: 0.82, dip: 0.112, reach: 0.46, plane: 0.36, delay: 0.18 },
  maul:       { coil: 0.67, dip: 0.127, reach: 0.43, plane: -0.33, delay: 0.22 },
  shield:     { coil: 0.41, dip: 0.082, reach: 0.52, plane: 0.19, delay: 0.08 },
  single:     { coil: 0.64, dip: 0.064, reach: 0.58, plane: 0.25, delay: 0.10 },
};

const up = new Vec3(0, 1, 0);
const across = new Vec3(1, 0, 0);

/** An upper grip's position and direction in chest space. The other fist
 *  on a long handle is fitted to it after the trunk and legs settle. */
export class CutGrip {
  at = new Vec3();
  dir = new Vec3();
  flat = new Vec3();
  pole = new Vec3();
  /** Pass one hand under the other while the feet trade places. When
   *  continuing the last arc the inside hand rises. On a reversal it
   *  scoops low and the other elbow draws back over it. */
  turn({ phase, side, carry, weight }: CleavePivot, arm: number, style: Style, base?: string): void {
    const t = phase * 2 - 1;
    if (style !== 'dual') {
      // Keep the old path through rebound, especially as the maul
      // rolls past vertical. Move both grips together on a long haft.
      const long = style === 'greatsword' || style === 'greataxe' || style === 'maul';
      const heavy = style === 'maul' || base === 'Mace';
      const high = style === 'greatsword' || (!long && !heavy && carry);
      const close = style === 'shield';
      const lag = side * weight * ((heavy ? 0.47 : close ? 0.21 : 0.35) - 0.42 * t);
      const pitch = weight * (high ? 0.31 - 0.26 * t : heavy ? 0.24 * t : -0.22 + 0.37 * t);
      this.at.x += (long ? -0.28 : -0.42) * lag;
      this.at.y += weight * (high ? 0.14 : heavy ? -0.08 : -0.12) + 0.11 * weight * t;
      this.at.z += weight * (long ? 0.06 : close ? -0.11 : -0.04);
      if (style === 'greataxe') {
        // Draw the long grip past the belt before lifting it into the run.
        this.at.y -= weight * (0.13 - 0.14 * t);
        this.at.z += 0.055 * weight;
      } else if (base === 'Mace' && !long && side < 0) {
        // Pull the elbow up and back on the short side. Dropping it
        // here cancelled the rise coming out of the previous contact.
        this.at.y += 0.26 * weight;
        this.at.z -= 0.105 * weight;
      }
      this.dir.applyAxisAngle(up, -lag);
      this.flat.applyAxisAngle(up, -lag);
      this.dir.applyAxisAngle(across, -pitch);
      this.flat.applyAxisAngle(across, -pitch);
      return;
    }
    const inside = arm === side;
    const high = inside === carry;
    const x = arm * (inside ? 0.22 + t * 0.17 : 0.48 - t * 0.09);
    const y = high ? 0.25 + 0.14 * t : -0.28 - 0.09 * t;
    const z = inside ? 0.41 - t * 0.09 : 0.23 + t * 0.19;
    const yaw = side * ((inside ? 0.15 : -1.31) + 0.61 * t);
    const pitch = high ? 1.02 - 0.41 * t : -0.28 + 0.49 * t;
    this.at.set(lerp(this.at.x, x, weight), lerp(this.at.y, y, weight), lerp(this.at.z, z, weight));
    const a = lerp(Math.atan2(this.dir.x, this.dir.z), yaw, weight);
    const b = lerp(Math.asin(clamp(this.dir.y, -1, 1)), pitch, weight);
    this.dir.set(Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b));
  }
  /** A turn brings the inside fist close while the outside hand
   *  trails the chest. Unwind before contact, including a late redirect. */
  gather(spin: number, beat: number, two: boolean): void {
    const load = spin * smooth(clamp((Math.abs(beat - 1) - 0.2) / 0.56, 0, 1));
    if (Math.abs(load) < 0.001) return;
    const inside = this.pole.x * load > 0;
    const amount = Math.abs(load), swing = two ? 0.16 : inside ? 0.22 : 0.38;
    this.at.applyAxisAngle(up, -load * swing * 0.65);
    this.at.z -= amount * (two ? 0.045 : inside ? 0.12 : 0.05);
    this.at.y += amount * (two ? 0.035 : inside ? 0.09 : -0.08);
    this.dir.applyAxisAngle(up, -load * swing);
    this.flat.applyAxisAngle(up, -load * swing);
  }
  set(x: number, y: number, z: number, yaw: number, pitch: number, bank: number, arm = -1): void {
    this.at.set(x, y, z);
    this.dir.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
    this.flat.set(Math.sin(bank), Math.cos(bank), 0);
    this.pole.set(arm * 0.65, -1, -0.2);
  }
}

/** The keyed plane is in chest space. After the shoulders and wrists have
 *  been fitted, turn the handle in the palm to follow the resulting arc.
 *  Keep this separate from the arm solve so the point and second grip
 *  stay put. Each hand carries its own roll through a linked attack. */
export class CutRoll {
  private readonly last = new Vec3();
  private readonly point = new Vec3();
  private readonly axis = new Vec3();
  private ready = false;
  private roll = 0;

  reset(): void {
    this.ready = false;
    this.roll = 0;
  }

  follow(root: Node, mesh: Node, length: number, mount: number, frame: CleaveBeat, dt: number): void {
    const { beat, move } = frame;
    const side = STRIKES_WITH[mesh.name];
    if (side === 'round') return;
    const grip = mesh.parent!;
    grip.updateWorldMatrix(true, false);
    const world = grip.matrixWorld;
    const p = this.point.set(0, length, 0).applyMatrix4(world).sub(this.axis.setFromMatrixPosition(root.matrixWorld));
    if (dt > 0) {
      const v = this.last.subVectors(p, this.last);
      let change = -this.roll;
      // Turn a single bit over during the gather. Following the velocity
      // of the backswing here would leave the poll leading the return.
      if (side === 'bit' && beat < 0.76) {
        const gather = move.style === 'dual' ? 1.3 : move.cut === 'overhead' ? 1.1 : move.side < 0 ? Math.PI : 0;
        change = gather - this.roll;
      } else if (this.ready && beat > 0.34 && beat < 1.28) {
        // Work in both transformed axes so a mirrored left grip keeps
        // the correct sign. Either edge can lead except on a single bit.
        const x = v.dot(this.axis.set(1, 0, 0).transformDirection(world));
        const z = v.dot(this.axis.set(0, 0, 1).transformDirection(world));
        const period = side === 'bit' ? 2 * Math.PI : Math.PI;
        change = Math.atan2(-z, x) - mount - this.roll;
        change -= period * Math.round(change / period);
        if (x * x + z * z < (1.5 * dt) ** 2) change = 0;
      }
      const rate = beat < 1.28 ? 26 : 14;
      this.roll += clamp(change, -rate * dt, rate * dt);
      this.last.copy(p);
      this.ready = true;
    }
    mesh.rotation.y = mount + this.roll;
  }
}

// One six-beat phrase. Neither a hand nor the torso stops at a cast
// boundary. Start the return under the descending shoulder of the
// opener. Keep the low leg loaded until the other shoulder comes through.
// time, rib turn, bank, bend, sink, then x/y/z, yaw and pitch for each fist.
const weave = [
  [0.46, -0.40,  0.03, 0.07, 0.10,  -0.44,  0.12, 0.33, -0.64,  0.55,   0.23, -0.21, 0.43, -0.43, -0.11],
  [0.63, -0.36,  0.07, 0.10, 0.12,  -0.46,  0.24, 0.35, -0.79,  0.77,   0.31, -0.22, 0.33,  0.09, -0.24],
  [1,     0.07,  0.24, 0.24, 0.12,  -0.18,  0.01, 0.57,  0.01,  0.36,   0.47, -0.15, 0.19,  0.86, -0.05],
  [1.42,  0.55,  0.23, 0.28, 0.15,  0.04, -0.25, 0.43,  0.96, -0.18,   0.54, -0.13, 0.17,  1.36,  0.12],
  [1.72,  0.60,  0.15, 0.24, 0.16,  -0.06, -0.26, 0.36,  0.59, -0.24,   0.55, -0.17, 0.21,  1.44,  0.05],
  [2.42,  0.51,  0.05, 0.16, 0.19,  -0.25, -0.20, 0.33,  0.10, -0.08,   0.46, -0.34, 0.28,  1.04, -0.32],
  [2.68,  0.34,  0.04, 0.17, 0.16,  -0.34, -0.15, 0.32, -0.15,  0.04,   0.41, -0.28, 0.41,  0.69, -0.22],
  [3,    -0.07,  0.16, 0.21, 0.10,  -0.51,  0.03, 0.23, -1.13,  0.55,   0.16, -0.06, 0.57, -0.02,  0.32],
  [3.45, -0.46,  0.12, 0.13, 0.06,  -0.49,  0.19, 0.29, -1.24,  0.92,   0.01,  0.13, 0.51, -0.81,  0.79],
  [3.70, -0.57,  0.03, 0.06, 0.05,  -0.45,  0.26, 0.33, -1.09,  1.09,   0.01,  0.22, 0.43, -0.67,  1.08],
  [4.42, -0.40, -0.09,-0.06, 0.03,  -0.39,  0.38, 0.34, -0.67,  1.13,   0.35,  0.30, 0.33,  0.49,  1.16],
  [4.69, -0.28, -0.02, 0.02, 0.06,  -0.35,  0.36, 0.42, -0.52,  0.96,   0.43,  0.26, 0.34,  0.68,  0.89],
  [5,     0.04,  0.09, 0.23, 0.15,  -0.14,  0.13, 0.58,  0.05,  0.35,   0.24,  0.07, 0.48,  0.22,  0.47],
  [5.28,  0.12,  0.14, 0.32, 0.22,   0.01, -0.12, 0.49,  0.50, -0.12,   0.09, -0.29, 0.33, -0.74, -0.24],
  [5.56,  0.01,  0.12, 0.26, 0.17,  -0.11, -0.14, 0.39,  0.24, -0.08,   0.11, -0.34, 0.30, -0.86, -0.39],
  [5.94, -0.15,  0.06, 0.15, 0.10,  -0.23, -0.06, 0.35, -0.14,  0.15,   0.18, -0.30, 0.35, -0.72, -0.29],
];
// Repeat the neighbouring keys as well so the tangent matches where
// the crossing release hands off to the next opener.
const cyclic = (keys: Keys): Keys => [
  ...keys.slice(-2).map(([t, v]) => [t - 6, v] as const), ...keys,
  ...keys.slice(0, 2).map(([t, v]) => [t + 6, v] as const),
];
const tracks = weave[0].slice(1).map((_, i) => cyclic(weave.map(row => [row[0], row[i + 1]])));

// The low hand draws in as the first shoulder opens. It is ready to
// rise by the time the other edge clears. In turn that elbow folds
// straight up the outside of the return, ready to lead the crossing
// finish. No detour back down to the hip between the two.
const circles = [
  [0.24, -0.42,  0.01, 0.09, 0.10,  -0.47, 0.23, 0.27, -1.04, 0.91,   0.35,-0.28, 0.36, 0.43,-0.38],
  [0.52, -0.45,  0.05, 0.09, 0.14,  -0.52, 0.29, 0.30, -1.13, 0.87,   0.40,-0.31, 0.30, 0.98,-0.44],
  [1,     0.08,  0.24, 0.24, 0.14,  -0.16, 0.01, 0.61,  0.06, 0.28,   0.48,-0.27, 0.17, 1.85,-0.19],
  [1.48,  0.67,  0.26, 0.32, 0.19,   0.07,-0.28, 0.40,  1.06,-0.44,   0.49,-0.21, 0.13, 2.09, 0.19],
  [1.83,  0.62,  0.18, 0.26, 0.21,  -0.10,-0.33, 0.32,  0.62,-0.41,   0.46,-0.24, 0.19, 1.80,-0.05],
  [2.36,  0.35,  0.03, 0.14, 0.17,  -0.28,-0.23, 0.26, -0.23,-0.12,   0.46,-0.27, 0.34, 1.29,-0.23],
  [2.67,  0.23,  0.07, 0.17, 0.13,  -0.39,-0.16, 0.26, -0.93,-0.13,   0.37,-0.23, 0.43, 0.90,-0.17],
  [3,    -0.11,  0.15, 0.20, 0.09,  -0.47,-0.11, 0.17, -1.57,-0.25,   0.14,-0.04, 0.61,-0.07, 0.29],
  [3.51, -0.59,  0.07, 0.06, 0.04,  -0.53,-0.09, 0.16, -1.80,-0.24,  -0.06, 0.21, 0.45,-1.02, 0.99],
  [3.95, -0.51, -0.06,-0.04, 0.03,  -0.51,-0.02, 0.26, -1.53, 0.05,   0.16, 0.37, 0.33,-0.18, 1.27],
  [4.45, -0.28, -0.11,-0.07, 0.04,  -0.49, 0.18, 0.34, -1.08, 0.72,   0.49, 0.31, 0.26, 1.03, 0.91],
  [5,     0.09,  0.10, 0.25, 0.17,  -0.10, 0.06, 0.62,  0.16, 0.23,   0.20, 0.04, 0.49, 0.16, 0.32],
  [5.38,  0.20,  0.19, 0.37, 0.25,   0.04,-0.19, 0.45,  0.94,-0.34,   0.05,-0.23, 0.38,-0.87,-0.38],
  [5.78, -0.08,  0.12, 0.21, 0.17,  -0.21, 0.02, 0.32, -0.14, 0.27,   0.22,-0.34, 0.35,-0.63,-0.52],
];
const flow = circles[0].slice(1).map((_, i) => cyclic(circles.map(row => [row[0], row[i + 1]])));

// The belt changes direction while the chest is still winding up.
// Fore/aft travel is independent of spine bend. Tying the two together
// made the hips retreat as he rose, cancelling the second shoulder.
const belt = cyclic([
  [0.40, -0.14], [0.66, -0.04], [1, 0.17], [1.57, 0.24],
  [2.17, 0.18], [2.65, -0.03], [3, -0.17], [3.55, -0.23],
  [4.18, -0.15], [4.61, -0.06], [5, 0.12], [5.55, 0.02],
]);
const depth = cyclic([
  [0.26, -0.03], [0.66, 0.07], [1.12, 0.16],
  [2.26, 0.02], [2.76, 0.10], [3.14, 0.16],
  [4.38, 0], [4.82, 0.10], [5.21, 0.16],
]);

// A sweep or a reversal has two passes on different planes. The high
// hand clears the shoulder first. The low hand unfolds underneath it
// as he transfers his weight to the outside leg. Same columns as weave.
const fan = [
  [0.24, -0.35, -0.18, 0.02, 0.06, -0.42, 0.27, 0.31, -0.88, 1.08,   0.23,-0.20,0.32,-0.54,-0.28],
  [0.56, -0.78, -0.27, 0.05, 0.11, -0.48, 0.34, 0.22, -1.53, 0.75,   0.17,-0.26,0.38,-0.87,-0.32],
  [0.79, -0.51, -0.16, 0.14, 0.14, -0.47, 0.25, 0.42, -1.01, 0.42,   0.09,-0.29,0.39,-1.02,-0.24],
  [1,     0.06,  0.08, 0.23, 0.15, -0.15, 0.17, 0.60,  0.05, 0.31,   0.04,-0.32,0.43,-0.90,-0.10],
  [1.25,  0.53,  0.24, 0.26, 0.14,  0.08, 0.22, 0.42,  0.99, 0.34,   0.16,-0.24,0.57,-0.80, 0.05],
  [1.51,  0.78,  0.19, 0.17, 0.09,  0.04, 0.29, 0.32,  1.09, 0.80,   0.43,-0.11,0.42, 0.38, 0.36],
  [1.76,  0.53,  0.06, 0.11, 0.06, -0.12, 0.12, 0.37,  0.45, 0.61,   0.54, 0.03,0.23, 1.09, 0.51],
];
const sweep: Keys[] = tracks.map((_, i) => fan.map(row => [row[0], row[i + 1]] as const));

// The free arm on a side switch opens behind the ribs, then rolls
// forward below the leading arm after its high pass.
// Same time keys as fan. The back turn has a separate pass below.
const under = [
  [0.43, -0.26, 0.25,  0.88, -0.43],
  [0.51, -0.22, 0.17,  1.61, -0.18],
  [0.55, -0.18, 0.14,  1.84, -0.04],
  [0.55, -0.22, 0.10,  1.95, -0.11],
  [0.48, -0.29, 0.15,  1.84, -0.47],
  [0.41, -0.34, 0.18,  1.41, -0.63],
  [0.34, -0.31, 0.28,  0.75, -0.46],
];
const underPass: Keys[] = under[0].map((_, n) => under.map((row, i) => [fan[i][0], row[n]] as const));

// A close about-face is a single low pass. The leading shoulder spots
// the turn, the far arm trails almost horizontally, then rises as the
// knees extend. No key at the end of the old cast. Same columns as fan.
const lowTurn = [
  [0,     0.43,  0.10, 0.08, 0.06,  -0.13, 0.19, 0.43,  0.47, 0.91,   0.46, 0.16, 0.26,  1.06, 0.85],
  [0.25,  0.23, -0.13, 0.22, 0.13,  -0.31, 0.11, 0.40, -0.46, 0.65,   0.51, 0.14, 0.24,  1.27, 0.50],
  [0.48, -0.16, -0.35, 0.47, 0.28,  -0.59,-0.14, 0.16, -1.62, 0.16,   0.44, 0.07, 0.39,  0.92, 0.38],
  [0.64, -0.48, -0.34, 0.45, 0.30,  -0.61,-0.29, 0.13, -1.75,-0.06,   0.33, 0.15, 0.42,  0.53, 0.66],
  [0.80, -0.42, -0.19, 0.34, 0.24,  -0.50,-0.32, 0.30, -1.30,-0.18,   0.36, 0.23, 0.33,  0.59, 0.87],
  [1,     0.09,  0.14, 0.17, 0.12,  -0.14,-0.03, 0.62,  0.06, 0.29,   0.58, 0.13, 0.09,  1.42, 0.53],
  [1.26,  0.48,  0.21, 0.13, 0.09,   0.03, 0.22, 0.46,  0.89, 0.68,   0.50,-0.05, 0.22,  1.24, 0.21],
  [1.58,  0.45,  0.16, 0.14, 0.09,  -0.04, 0.28, 0.37,  0.91, 0.99,   0.42,-0.12, 0.31,  0.73, 0.23],
];
const low: Keys[] = tracks.map((_, i) => lowTurn.map(row => [row[0], row[i + 1]] as const));

// Turning back into a crowd, close the elbows and look over the raised
// forearm. The cut rolls down across the new line. The spare hand passes
// below it, already out on the side that has to open the next exchange.
const closeTurn = [
  [0,     0.43,  0.10, 0.08, 0.06,  -0.13, 0.19, 0.43,  0.47, 0.91,   0.46, 0.16, 0.26,  1.06, 0.85],
  [0.24,  0.30,  0.12, 0.08, 0.07,  -0.13, 0.28, 0.42,  0.43, 1.14,   0.32,-0.03, 0.29,  0.47, 0.29],
  [0.48, -0.06,  0.17, 0.06, 0.10,  -0.20, 0.36, 0.33, -0.29, 1.42,   0.12,-0.19, 0.42, -0.54,-0.24],
  [0.70, -0.50,  0.14, 0.06, 0.13,  -0.37, 0.30, 0.32, -1.08, 0.98,   0.08,-0.27, 0.42, -0.88,-0.36],
  [0.86, -0.33,  0.06, 0.19, 0.15,  -0.43, 0.14, 0.44, -0.78, 0.64,   0.14,-0.29, 0.41, -0.58,-0.29],
  [1,     0.06, -0.03, 0.28, 0.17,  -0.14,-0.04, 0.59,  0.06, 0.25,   0.45,-0.29, 0.14,  1.61,-0.48],
  [1.24,  0.44, -0.10, 0.29, 0.15,   0.03,-0.23, 0.44,  0.85,-0.15,   0.52,-0.12, 0.14,  1.91, 0.42],
  [1.56,  0.51, -0.04, 0.20, 0.12,  -0.06,-0.25, 0.35,  0.83,-0.24,   0.48, 0.17, 0.17,  1.64, 0.65],
];
const close: Keys[] = tracks.map((_, i) => closeTurn.map(row => [row[0], row[i + 1]] as const));

// A redirect can repeat a hand or replace the crossing finish with a
// sweep. Start in the actual outgoing guard in that case, on either side.
export class PairedCut {
  /** Lab-only A/B on this hero. No global switch between sessions. */
  legacy = false;
  dynamics?: PairedDynamics;
  private readonly anchor = new Vec3();

  /** Relax the upper arms alongside the ribs. Keep the forward elbow
   *  bent and the rear hand just behind the hip. On the move the
   *  shoulders counter the stride and the points clear the knees. */
  guard(j: Joints, right: CutGrip, left: CutGrip, time: number, move: number, swingR: number, swingL: number, weight: number, axes = false) {
    const stand = (1 - ease(move, 0.03, 0.64)) * weight;
    const breath = Math.sin(1.8 * time) * 0.014 * stand;
    j.body.position.y -= 0.044 * stand;
    j.spine.rotation.x += 0.055 * stand;
    j.spine.rotation.y -= 0.10 * stand;
    j.chest.rotation.y -= 0.21 * stand;
    j.neck.rotation.y += 0.31 * stand;
    j.neck.rotation.x -= 0.055 * stand;
    if (axes) {
      // Stagger the hands and let the heads hang below the wrists.
      right.set(-0.42, -0.36 + breath - 0.08 * swingR, 0.18 - 0.21 * swingR,
        -1.48, -0.83 - 0.11 * swingR, 0.5);
      left.set(0.39, -0.22 + breath - 0.11 * swingL, 0.35 - 0.22 * swingL,
        0.81, -0.44 - 0.18 * swingL, -0.54, 1);
      return;
    }
    right.set(-0.4 - 0.035 * stand, -0.27 - 0.115 * stand + breath - 0.1 * swingR, 0.27 - 0.18 * stand - 0.24 * swingR,
      -0.89 - 1.02 * stand, 0.02 - 0.59 * stand - 0.13 * swingR, 0.54);
    left.set(0.39, -0.13 - 0.16 * stand + breath - 0.15 * swingL, 0.33 + 0.01 * stand - 0.26 * swingL,
      0.72 + 0.15 * stand, 0.57 - 1.21 * stand - 0.19 * swingL + breath, -0.54, 1);
    this.dynamics?.settle(right, left);
  }

  /** Aim past the current sample by the motor response time. Read the
   *  actual approach and pivot clocks. A bridge already has beat two. */
  plan(frame: CleaveBeat, speed: number): CleaveBeat {
    const { timing, sweep, beat } = frame;
    if (!timing) return frame;
    // Open early on a short step. On a longer run the arm is already
    // loaded. Give the last stride time to land before passing the foe.
    const approach = 1 - ease(timing.lead, 0.15, 0.33);
    const stride = sweep ? 0 : speed * approach * (1 - ease(beat, 1, 1.65));
    const until = timing.until - PAIR_PREVIEW - 0.019 * stride;
    // Beyond the release sample the next gather at its own slower rate.
    const t = until < -timing.out ? 2 - (until + timing.out) / Math.max(0.13, timing.wind)
      : 1 - until / Math.max(0.001, until > 0 ? timing.wind : timing.out);
    return {
      ...frame, beat: Math.max(beat, Math.min(2.28, t)), contactBeat: undefined, resistance: undefined,
      sweep: sweep && { ...sweep, t: timing.pass ?? Math.min(0.48, sweep.t + PAIR_PREVIEW / 0.4) },
    };
  }

  /** The whole upper body has one state through contact, turns and
   *  handoffs. Keep the locomotion pose as the moving base of the rig. */
  drive(j: Joints, frame: CleaveBeat, right: CutGrip, left: CutGrip, dt: number, legs: LegIK,
    hurt: number | undefined, support: number, load: number) {
    const d = this.dynamics ??= new PairedDynamics();
    let plants = 0;
    this.anchor.set(0, 0, 0);
    for (const foot of legs.feet) {
      if (foot.state !== 'plant') continue;
      this.anchor.add(foot.P);
      plants++;
    }
    // Integrate in the moving base frame before solving the arm lengths.
    const body = j.body.position, hip = j.hips.rotation, spine = j.spine.rotation, chest = j.chest.rotation;
    // Move the stance *through* the motors. Applying the pivot offset
    // after integration let a turn move the head twice in one frame.
    if (load > 0.01) {
      body.x = lerp(body.x, support * 0.06, load);
      body.z *= 1 - load;
      body.y -= 0.085 * load;
      spine.x += 0.12 * load;
    }
    if (frame.pivot) {
      const { side, phase, weight, angle, carry } = frame.pivot;
      const twist = side * weight * (phase - 0.5);
      // A planted turn may hand the cut to the opposite shoulder.
      // Load that hip before the plant unwinds, leaving the step and
      // the gaze travelling with the original turn.
      const counter = frame.sweep && frame.sweep.side !== side;
      hip.y -= 0.95 * twist;
      if (counter) hip.y += 0.34 * side * weight;
      chest.y += 1.65 * twist;
      body.x = lerp(body.x, 0.05 * support + 0.135 * side * Math.cos(angle), weight);
      body.z = lerp(body.z, 0.135 * Math.sin(angle), weight);
      if (!frame.sweep) {
        // The next step can land farther out on a full reversal. Keep
        // the loaded hip above the actual ankle through the crossover.
        if (plants) {
          const stance = j.root.worldToLocal(this.anchor.multiplyScalar(1 / plants));
          body.x = lerp(body.x, clamp(stance.x, -0.19, 0.19), weight * 0.45);
          body.z = lerp(body.z, clamp(stance.z, -0.16, 0.16), weight * 0.3);
        }
        body.y -= (carry ? 0.047 : 0.09) * weight;
      }
      chest.z -= side * weight * 0.09;
    }
    // Through a reversal let the planted leg start the rise before
    // the hand arrives. A shorter turn drives forward instead.
    const pass = frame.sweep;
    if (pass && frame.move.cut === 'reverse') {
      const sink = ease(pass.t, 0.24, 0.52) * (1 - ease(pass.t, 0.55, 0.91));
      const push = ease(pass.t, 0.52, 0.85) * (1 - ease(pass.t, 1.12, 1.52));
      if (pass.tight) body.z += 0.065 * (push - sink);
      else body.y += 0.04 * push - 0.044 * sink;
      hip.y += pass.side * (0.13 * push - 0.09 * sink);
    }
    d.x.goal = body.x;
    d.y.goal = body.y;
    d.z.goal = body.z;
    // Let the shoulders lead the planted pelvis around the corner.
    const plant = frame.pivot;
    d.hip.goal = hip.y - (plant ? plant.side * load * (0.07 + 0.12 * plant.weight) : 0);
    d.ribs.goal = hip.y + spine.y + chest.y;
    d.bend.goal = spine.x;
    d.bank.goal = chest.z;
    d.hands[0].aim(right, d.ribs.goal);
    d.hands[1].aim(left, d.ribs.goal);
    const { beat, move, sweep } = frame;
    const t = sweep?.t ?? beat;
    // The returning hand is already coming round the ribs. Build to
    // full effort later on the rise so the peak stays near contact.
    const effort = move.cut === 'rise' ? ease(t, 0.23, 0.77) : ease(t, 0.15, 0.64);
    const attack = effort * (1 - ease(t, 1.01, 1.41));
    // The waiting arm has to get outside the descending one before it
    // can return. Give it some drive during the opening shoulder turn.
    const gather = !sweep && this.start === 0 && !frame.releasing
      ? 0.44 * ease(t, 0.14, 0.78) * (1 - ease(t, 1.12, 1.85)) : 0;
    d.effort[0] = move.side > 0 || move.cut === 'overhead' ? attack : gather;
    d.effort[1] = move.side < 0 || move.cut === 'overhead' ? attack : gather;
    d.advance(dt, plants, hurt);
    if (frame.response) frame.response.pair = d;
    body.set(d.x.q, d.y.q, d.z.q);
    hip.y = d.hip.q;
    const turn = clamp(d.ribs.q - d.hip.q, -0.86, 0.86);
    spine.y = turn * 0.34;
    chest.y = turn * 0.66;
    spine.x = d.bend.q;
    chest.z = d.bank.q;
    j.neck.rotation.y += 0.73 * (d.ribs.goal - hip.y - turn);
    j.neck.rotation.x += 0.6 * (d.bend.goal - spine.x);
    d.hands[0].apply(right, hip.y + turn);
    d.hands[1].apply(left, hip.y + turn);
  }

  private start = 0;
  private sign = 1;
  private from = 0;
  private mirror = 1;
  private passing = false;
  // Two successive damped stages. A discontinuity in the target feeds
  // the first stage, leaving the second to change velocity gradually.
  private readonly target = new Float64Array(21);
  private readonly carry = new Float64Array(21);
  private ready = false;
  private recovering = false;

  /** Keep a little of the preceding pose while changing guard. Follow
   *  the actual targets through the cast boundary, before arm and leg
   *  IK. Release the lag before the strike so the hit stays on time. */
  follow(j: Joints, frame: CleaveBeat, right: CutGrip, left: CutGrip, dt: number): void {
    const u = frame.sweep?.t;
    // Keep the follow-through moving into the *next* windup. Catching
    // the guard just before that boundary compressed it to one frame.
    if (u !== undefined) this.recovering = u > 1;
    else if (frame.beat >= 0.68) this.recovering = false;
    let lag = 0;
    if (this.ready && this.recovering) {
      lag = 0.031 * (u === undefined ? 1 - ease(frame.beat, 0, 0.68) : ease(u, 1, 1.23));
    } else if (this.ready && u !== undefined) {
      lag = 0.027 * (1 - ease(u, 0.44, 0.91)) * ease(u, 0, 0.15);
    }
    if (this.ready && frame.releasing) {
      // Keep the end of the recoil moving into the guard fade. Do
      // not borrow time from the contact window or a queued attack.
      lag = Math.max(lag, 0.039 * ease(frame.beat, 1.12, 1.92));
    }
    const k = lag > 0 ? Math.exp(-dt / lag) : 0;
    const { target, carry } = this;
    let i = 0;
    const follow = (v: number) => {
      target[i] = lerp(v, target[i], k);
      const value = lerp(target[i], carry[i], k);
      carry[i++] = value;
      return value;
    };
    const vector = (v: Vec3) => v.set(follow(v.x), follow(v.y), follow(v.z));
    vector(j.body.position);
    j.hips.rotation.y = follow(j.hips.rotation.y);
    j.spine.rotation.x = follow(j.spine.rotation.x);
    j.spine.rotation.y = follow(j.spine.rotation.y);
    j.chest.rotation.y = follow(j.chest.rotation.y);
    j.chest.rotation.z = follow(j.chest.rotation.z);
    j.neck.rotation.y = follow(j.neck.rotation.y);
    vector(right.at);
    vector(right.dir).normalize();
    vector(left.at);
    vector(left.dir).normalize();
    this.ready = true;
  }

  begin(frame: CleaveBeat, linked: boolean): void {
    if (!linked) this.ready = this.recovering = false;
    const { move } = frame;
    const start = move.cut === 'overhead' ? 4 : move.from && !move.from.high ? 2 : 0;
    const sign = start === 2 ? -move.side : move.side;
    this.from = linked ? (this.start + 2) % 6 : start;
    this.mirror = linked ? sign * this.sign : 1;
    this.passing = linked && this.start === 4 && start === 0 && this.mirror < 0;
    this.start = start;
    this.sign = sign;
  }

  pose(j: Joints, frame: CleaveBeat, speed: number, phase: number, right: CutGrip, left: CutGrip, weapon?: string, off?: string): void {
    const { start, sign, mirror, from } = this;
    const swords = weapon === 'Sword' && off === 'Sword' && !this.legacy;
    const cycle = swords ? flow : tracks;
    const { move } = frame;
    const wide = move.cut === 'wheel' || move.cut === 'reverse';
    // On a long approach there is time to circle out before the last
    // stride. Spread the wide pass over the entire step. The old fan
    // asked the motors for almost the whole turn in its final 30 ms.
    const running = swords && wide && !frame.sweep;
    const closeWheel = running && move.cut === 'wheel' && (frame.timing?.lead ?? 0) < 0.12;
    const beat = running && frame.beat < 1 ? 0.49 + 0.51 * frame.beat : frame.beat;
    const cross = start === 4;
    // Draw up on the approach. A fist held forward until the last
    // stride put the tip on the foe's silhouette before the cut began.
    // Linked blows already have their own preparation in the release.
    const high = !move.from && !wide && !cross && !(swords && this.passing) ? frame.enter * (1 - ease(beat, 0.38, 1)) : 0;
    const counter = ease(beat, 0.54, 1.06) * (1 - ease(beat, 1.06, 1.56));
    const turning = wide ? (running ? Math.max(frame.enter, ease(frame.beat, 0, 0.45)) : ease(beat, 0, 0.58)) * (1 - ease(beat, 1.38, 2)) : 0;
    const arc = turning * move.side;
    const travel = speed * frame.enter * (1 - frame.drive);
    const weight = from === start && (mirror === 1 || (swords && this.passing)) ? 1 : ease(beat, 0, 0.76);
    // After a crossing hit, bring the arm that didn't connect round
    // first. Carry the new handedness through the end of this cast.
    const swapHands = swords && cross && frame.landed && this.dynamics?.lastSide === (sign > 0 ? 0 : 1)
      ? ease(beat, 1.35, 2.03) : 0;
    const at = (i: number, t: number, swap = i, flip = 1) => {
      const target = curve(cycle[i], start + t);
      return weight === 1 ? target : lerp(flip * curve(cycle[swap], from + t), target, weight);
    };
    const pass = frame.sweep, u = pass?.t ?? 0, way = pass?.side ?? 1;
    const path = pass?.tight ? close : low;
    const blend = ease(u, 0, 0.38) * (1 - ease(u, 1.04, 1.7));
    const transfer = (keys: Keys, flip = 1) => {
      const target = curve(keys, start + beat);
      return weight === 1 ? target : lerp(flip * curve(keys, from + beat), target, weight);
    };
    const brace = 1 - speed * 0.65;
    const approach = swords && !pass ? ease(frame.timing?.lead ?? 0, 0, 0.20) : 0;
    const runningBase = approach * speed * (1 - frame.drive);
    const hip = lerp(lerp(sign * transfer(belt, mirror), move.side * curve(sweep[0], beat + 0.22) * 0.34, turning),
      way * curve(path[0], u + 0.12) * 0.4, blend) * (1 - speed * 0.45) * (1 - runningBase);
    const shoulder = lerp((1 - turning) * sign * at(0, beat, 0, mirror) * 0.85
      + arc * curve(sweep[0], beat) * 0.73, way * curve(path[0], u) * 0.81, blend);
    const bank = lerp((1 - turning) * sign * at(1, beat, 1, mirror) * 1.2 + arc * curve(sweep[1], beat),
      way * curve(path[1], u), blend);
    const bend = lerp(lerp(at(2, beat), curve(sweep[2], beat), turning), curve(path[2], u), blend);
    j.hips.rotation.y += hip;
    j.spine.rotation.y += shoulder * 0.34;
    j.chest.rotation.y += shoulder * 0.66 - sign * high * 0.14;
    // At close quarters there is no running stride to bring the chest
    // over the new foot. Roll into the pass and come back up on release.
    const roll = closeWheel ? 0.13 * ease(beat, 0.63, 0.96) * (1 - ease(beat, 1.11, 1.58)) : 0;
    j.spine.rotation.x += bend + roll;
    j.chest.rotation.z += bank;
    j.neck.rotation.y -= 0.73 * (hip + shoulder - sign * high * 0.14);
    j.neck.rotation.x -= (bend + roll) * 0.6;
    // Cross the stance before the hand. Through a pivot the leg solver
    // takes the weight over the support foot, then yields to the new step.
    const reach = lerp(transfer(depth) * (swords ? 1.15 : 1), curve(sweep[2], beat) * 0.62, turning);
    const step = ease(u, 0.59, 1.04) * (1 - ease(u, 1.06, 1.65));
    // With no approach stride the turn can arrive before the pelvis
    // transfers. Settle back into the plant, then roll over that foot.
    if (closeWheel) j.body.position.z -= 0.052 * ease(frame.beat, 0, 0.26) * (1 - ease(frame.beat, 0.27, 0.88));
    j.body.position.x += (0.40 * hip + 0.09 * shoulder) * brace * (1 - runningBase);
    j.body.position.y -= lerp(lerp(at(3, beat), curve(sweep[3], beat), turning) * brace, curve(path[3], u), blend);
    // With both feet chasing a moving target, let the running gait
    // supply the bounce. The stance takes the load on the last stride.
    j.body.position.y += 0.11 * brace * runningBase;
    j.body.position.z += lerp(reach * brace * (1 - runningBase), 0.05 + 0.09 * step, blend);
    const hand = (grip: CutGrip, arm: number, base?: string) => {
      const i = arm === sign ? 9 : 4, old = mirror === 1 ? i : 13 - i;
      const lead = arm === -move.side;
      // One blade catches while the other sweeps past. Restore the full
      // phrase before the handoff, including on a redirect or a miss.
      const caught = frame.contactBeat ?? beat;
      const check = (cross ? 0.62 : 0.42) * (1 - ease(beat, 1.03, 1.52));
      const clock = lead ? lerp(beat, caught, check) : beat;
      const t = handBeat(clock, base);
      const slot = arm === -move.side ? 4 : 9;
      const part = (n: number, lateral = false) => {
        let p = at(i + n, t, old + n, lateral ? mirror : 1) * (lateral ? sign : 1);
        if (swapHands) p = lerp(p, curve(cycle[13 - i + n], start + t) * (lateral ? -sign : 1), swapHands);
        const plane = running && lead && n === 3 && t < 1 ? 0.75 : 1;
        const fanKeys = running && !lead ? underPass[n] : sweep[slot + n];
        const normal = turning ? lerp(p, curve(fanKeys, t) * (lateral ? move.side : 1) * plane, turning) : p;
        if (!blend) return normal;
        const index = arm === -way ? 4 : 9;
        return lerp(normal, curve(path[index + n], u + (clock - beat) * 0.6) * (lateral ? way : 1), blend);
      };
      // On a run the hands trade height with the stride. They open
      // apart before the crossing finish, one elbow leading the other.
      const swing = travel * arm * Math.sin(phase) * (1 - blend);
      const open = cross && !swords ? ease(beat, 0, 0.51) * (1 - ease(beat, 0.51, 1)) : 0;
      // Alternate a high outside guard with a trailing low blade. The
      // return's spare hand scoops up into the next overhead windup.
      const wheel = !swords && !lead && !wide && !cross ? counter * (start === 2 ? 0.38 : -1) * (1 - blend) : 0;
      const lift = !lead && wide ? 0.16 * Math.sin(Math.PI * beat) * counter * (1 - blend) : 0;
      // On a quarter turn the old opponent is still beside him. Carry
      // the outside hand through that lane before it crosses the new one.
      const around = !lead || move.cut !== 'wheel' ? 0
        : closeWheel ? ease(beat, 0.51, 0.74) * (1 - ease(beat, 0.89, 1.07))
        : running ? 0 : ease(beat, 0.46, 0.73) * (1 - ease(beat, 0.76, 1));
      const draw = lead ? high : 0;
      // Bring the arm down on the final stride after a long reversal.
      // The short turn's high pass went over a standing foe at a run.
      const lowPass = lead && running && move.cut === 'reverse' ? approach * turning : 0;
      // On release take the unused arm down first. The live edge still
      // owns the contact window and completes its arc past the body.
      const lower = swords && frame.releasing ? ease(beat, lead && !cross ? 1.36 : 1.04, 2.04) : 0;
      grip.set(part(0, true) + arm * 0.1 * around + arm * (0.15 * open + 0.07 * Math.abs(wheel)),
        part(1) - 0.22 * lowPass - 0.22 * around + 0.11 * swing + 0.19 * wheel + lift + 0.24 * draw,
        part(2) - open * 0.13 + 0.08 * swing - 0.14 * draw,
        part(3, true) + arm * (0.32 * draw + (closeWheel ? 0.93 : 0.24) * around + open * 0.62 + 0.49 * Math.abs(wheel)),
        part(4) - 0.33 * lowPass + 0.54 * draw - 0.52 * around - 0.26 * swing - open * (arm === sign ? 0.68 : 0.04) + 0.74 * wheel + lift,
        -arm * 0.54, arm);
      if (lower) {
        grip.at.x = lerp(grip.at.x, arm * 0.42, lower);
        grip.at.y = lerp(grip.at.y, -0.29, lower);
        grip.at.z = lerp(grip.at.z, 0.26, lower);
        const yaw = lerp(Math.atan2(grip.dir.x, grip.dir.z), arm * 1.58, lower);
        const pitch = lerp(Math.asin(grip.dir.y), cross && !lead ? 0.38 : -0.51, lower);
        grip.dir.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
      }
    };
    hand(right, -1, weapon);
    hand(left, 1, off);
    // In a crowded reversal the returning hand takes the high route
    // once the live edge has crossed. Keep its tip out of the low arc.
    if (swords && pass?.tight) {
      const rise = ease(u, 0.64, 0.99) * (1 - ease(u, 1.24, 1.72));
      const spare = way > 0 ? left : right;
      spare.at.y += 0.27 * rise;
      spare.dir.y += 1.16 * rise;
      spare.dir.normalize();
    }
  }
}

/** Let heavier heads lag the hand and catch up through contact. */
function handBeat(t: number, weapon?: string): number {
  if (weapon === 'Axe') return t - 0.09 * Math.sin(Math.PI * t);
  if (weapon === 'Mace') return t - 0.11 * Math.sin(Math.PI * t);
  return t;
}

// The Maul draws a loop. The head comes over one shoulder, dives past the
// opposite knee, then climbs back across the chest into the next overhead.
// The keys straddle the cast boundaries at 2 and 4 so the head is already
// travelling into the next cut. The hips lead the hands around each corner.
// Each row gives time, fist x/y/z, haft yaw/pitch, torso yaw/bend and sink.
const loop = [
  [-0.5, -0.22,  0.02, 0.36, -1.05,  0.46, -0.52,  0.06, 0.04],
  [0,    -0.23,  0.19, 0.33, -1.22,  0.94, -0.58, -0.04, 0.02],
  [0.36, -0.19,  0.34, 0.32, -0.94,  1.56, -0.46, -0.11, 0],
  [0.61, -0.11,  0.43, 0.34, -0.34,  1.82, -0.25, -0.09, 0.01],
  [0.84, -0.05,  0.32, 0.46, -0.08,  1.27, -0.04,  0.07, 0.05],
  [1,    -0.02,  0.09, 0.53,  0,     0.55,  0.04,  0.22, 0.10],
  [1.26,  0.03, -0.10, 0.47,  0.26, -0.06,  0.24,  0.32, 0.135],
  [1.56,  0.09, -0.19, 0.38,  0.55, -0.26,  0.47,  0.27, 0.125],
  [2,     0.15, -0.13, 0.34,  0.96, -0.11,  0.64,  0.15, 0.095],
  [2.36,  0.16, -0.06, 0.32,  1.13,  0.09,  0.6,   0.08, 0.075],
  [2.68,  0.11, -0.12, 0.38,  0.9,   0.04,  0.38,  0.13, 0.11],
  [3,     0.02, -0.07, 0.52,  0.39,  0.22,  0.07,  0.16, 0.105],
  [3.5,  -0.22,  0.02, 0.36, -1.05,  0.46, -0.52,  0.06, 0.04],
  [4,    -0.23,  0.19, 0.33, -1.22,  0.94, -0.58, -0.04, 0.02],
  [4.36, -0.19,  0.34, 0.32, -0.94,  1.56, -0.46, -0.11, 0],
];
const paths: Keys[] = loop[0].slice(1).map((_, i) => loop.map(row => [row[0], row[i + 1]] as const));

// A continuous Maul orbit. Stay low around the outside knee until the
// return, then rise once on the way over the shoulder. The finisher rolls
// straight back onto the starting shoulder instead of blending two arcs
// moving in opposite directions across the chest.
const raise = [
  [0,    -0.18,  0.14, 0.34, -0.96,  0.96, -0.49, -0.03, 0.035],
  [0.35, -0.13,  0.34, 0.32, -0.62,  1.41, -0.31, -0.09, 0.012],
  [0.61, -0.04,  0.43, 0.35, -0.08,  1.76, -0.12, -0.1,  0],
  [0.84, -0.02,  0.32, 0.46,  0.04,  1.27,  0,     0.07, 0.05],
  [1,    -0.02,  0.09, 0.53,  0.04,  0.55,  0.07,  0.22, 0.10],
];
const orbit = [
  [-0.5, -0.18,  0.01, 0.38, -0.86,  0.38, -0.41,  0.1,  0.08],
  ...raise,
  [1.3,   0.03, -0.13, 0.47,  0.27, -0.09,  0.24,  0.32, 0.135],
  [1.56,  0.09, -0.19, 0.38,  0.55, -0.26,  0.47,  0.27, 0.125],
  [2,     0.15, -0.13, 0.34,  0.96, -0.11,  0.64,  0.15, 0.095],
  [2.36,  0.16, -0.06, 0.32,  1.13,  0.09,  0.6,   0.08, 0.075],
  // Keep the head outside the turn until the shoulders open. With
  // a long pivot the old return eased into the lane before contact.
  [2.69,  0.15, -0.13, 0.33,  1.23, -0.09,  0.57,  0.15, 0.12],
  [2.86,  0.11, -0.15, 0.41,  0.99, -0.06,  0.43,  0.17, 0.12],
  [3,     0.01, -0.07, 0.52,  0.17,  0.22,  0.04,  0.16, 0.105],
  [3.5,  -0.18,  0.01, 0.38, -0.86,  0.38, -0.41,  0.1,  0.08],
  ...raise.map(([t, ...pose]) => [4 + t, ...pose]),
  [5.28, -0.05, -0.06, 0.47, -0.18,  0.05, -0.1,   0.29, 0.125],
  [5.6,  -0.13, -0.02, 0.41, -0.66,  0.31, -0.34,  0.14, 0.095],
  ...raise.slice(0, 2).map(([t, ...pose]) => [6 + t, ...pose]),
];
const maulPaths: Keys[] = paths.map((_, i) => orbit.map(row => [row[0], row[i + 1]] as const));

// On a solid target the head checks against the crown. The first blow
// comes out along the near shoulder. The return checks on that flank and
// climbs over the foe into the finish. The hands yield before the body.
const impact = [
  ...raise.slice(0, 3),
  [0.84, -0.02, 0.36, 0.41,  0.02, 1.52,  0,    0.01, 0.03],
  [1,    -0.02, 0.24, 0.48,  0.05, 1.07,  0.06, 0.12, 0.07],
  [1.09, -0.01, 0.22, 0.47,  0.10, 1.05,  0.10, 0.15, 0.09],
];
const checked = [
  ...impact,
  [1.31,  0.04, 0.26, 0.38,  0.46, 1.30,  0.28, 0.13, 0.08],
  [1.56,  0.13, 0.14, 0.33,  0.98, 0.97,  0.52, 0.11, 0.08],
  [1.82,  0.17,-0.04, 0.32,  1.10, 0.36,  0.63, 0.14, 0.09],
  ...orbit.filter(([t]) => t === 2 || t === 2.36),
  [2.69,  0.19,-0.17, 0.26,  1.76,-0.41,  0.83, 0.18, 0.14],
  [2.86,  0.16,-0.18, 0.32,  1.57,-0.29,  0.61, 0.17, 0.12],
  [3,     0.07,-0.06, 0.45,  1.04, 0.28,  0.30, 0.14, 0.10],
  [3.14,  0.09, 0.02, 0.37,  1.21, 0.54,  0.29, 0.11, 0.09],
  [3.42,  0.03, 0.32, 0.31,  1.11, 1.43,  0.15, 0.04, 0.04],
  [3.74, -0.13, 0.32, 0.28, -0.84, 1.53, -0.40,-0.04, 0.02],
  ...impact.map(([t, ...pose]) => [4 + t, ...pose]),
  [5.31, -0.06, 0.29, 0.39, -0.41, 1.37, -0.09, 0.09, 0.07],
  [5.65, -0.15, 0.25, 0.32, -0.87, 1.33, -0.37, 0.01, 0.04],
  ...raise.slice(0, 2).map(([t, ...pose]) => [6 + t, ...pose]),
];
const checkedPaths: Keys[] = paths.map((_, i) => checked.map(row => [row[0], row[i + 1]] as const));

function overheadLoop(j: Joints, frame: CleaveBeat, speed: number, grip: CutGrip): void {
  const { move, beat, landed } = frame;
  const down = move.cut === 'overhead', sign = down ? move.side : -move.side;
  const maul = move.style === 'maul', axe = move.style === 'greataxe';
  const one = move.style === 'shield' || move.style === 'single';
  // The two return arcs go around opposite sides of the shoulder.
  // Carry a short target's return up the near side instead of blending
  // halfway across the chest and then rolling the wrists back again.
  const surface = frame.contact ?? 0;
  const arc = down ? surface : surface * ease(surface, 0.31, 0.85);
  const check = arc * ease(beat, 0.46, 0.84) * (1 - ease(beat, 1.65, 2));
  const crown = down ? check * (frame.close ?? 0) * ease(beat, 0.73, 1) * (1 - ease(beat, 1.15, 1.56)) : 0;
  const flank = down ? 0 : check * (frame.close ?? 0) * ease(beat, 0.7, 0.98) * (1 - ease(beat, 1.1, 1.44));
  const t = (down ? maul && move.from ? 4 : 0 : 2) + beat;
  // The finisher comes out on the opening shoulder. Carry its rebound
  // back up into the next opener, even when LMB stays down for another set.
  const back = down && move.from ? ease(beat, 1, 1.95) : 0;
  const at = (i: number, lead = 0) => {
    if (maul) return lerp(curve(maulPaths[i], t + lead), curve(checkedPaths[i], t + lead), check);
    const p = curve(paths[i], t + lead);
    return back ? lerp(p, curve(paths[i], t + 2 + lead), back) : p;
  };
  // Absorb a hit at the hands. The head bounces clear before the hips pull
  // it around the target. On a miss carry the full drop through the low arc.
  const rebound = maul && landed && down ? (1 - check) * 0.62 * ease(beat, 1, 1.23) * (1 - ease(beat, 1.23, 1.88)) : 0;
  const recoil = maul && landed && down ? check * (frame.resistance ?? 0) : 0;
  const slice = maul ? 0 : ease(beat, 0.92, 1.36) * (1 - ease(beat, 1.36, 1.98));
  const lift = axe ? Math.sin(Math.PI * clamp(beat, 0, 1)) : 0;
  const hip = sign * at(5, 0.12) * 0.32 * (1 - speed * 0.62);
  const shoulders = sign * at(5, 0.045) * 0.68;
  const bend = at(6) - 0.06 * rebound + 0.16 * slice, brace = 1 - speed * 0.65;
  j.hips.rotation.y += hip;
  j.spine.rotation.y += shoulders * 0.34;
  j.chest.rotation.y += shoulders * 0.66;
  j.spine.rotation.x += bend;
  j.chest.rotation.z -= sign * at(0) * 0.59;
  j.neck.rotation.y -= (hip + shoulders) * 0.73;
  j.neck.rotation.x -= bend * 0.62;
  j.body.position.x += sign * at(5, 0.08) * 0.15 * brace;
  j.body.position.y -= (at(7) - 0.075 * lift) * brace;
  j.body.position.z += bend * 0.42 * brace;
  grip.set(sign * at(0) - (one ? 0.12 : 0), at(1) + rebound * 0.1 - 0.12 * slice + 0.05 * lift + 0.09 * crown + 0.09 * recoil,
    at(2) - 0.08 * recoil, sign * (at(3) + 0.18 * flank),
    at(4) + rebound * 0.76 + 0.24 * crown + 0.23 * recoil - slice * (axe ? 0.66 : 0.38), sign * 0.3);
  if (one) {
    const shield = move.style === 'shield';
    j.shoulderL.rotation.x = shield ? -0.75 : -0.45 + 0.66 * Math.sin(Math.PI * beat);
    j.shoulderL.rotation.z = shield ? 0.32 : 0.57;
    j.elbowL.rotation.x = shield ? -1.05 : -0.8;
  }
}

/** Axe keys layer over the selected footwork. A short high gather,
 *  a delayed head, then a low loop back in. Mirror the vertical path
 *  for a rising return. A mixed pair keeps the other hand's own path. */
function axePhrase(j: Joints, frame: CleaveBeat, grip: CutGrip, arm: number, heavy: boolean, body: boolean) {
  const t = frame.beat, { cut } = frame.move;
  const upstroke = cut === 'rise' || cut === 'retreat' || cut === 'reverse';
  const sign = upstroke ? -1 : 1;
  const load = ease(t, 0.04, 0.58) * (1 - ease(t, 0.64, 1.17));
  const fall = ease(t, 0.88, 1.26) * (1 - ease(t, 1.33, 1.92));
  const loop = ease(t, 1.03, 1.43) * (1 - ease(t, 1.43, 2));
  const arc = sign * (load - fall);
  if (body) {
    const weight = heavy ? 0.66 : 0.78;
    j.chest.rotation.z -= arm * arc * 0.16 * weight;
    j.spine.rotation.x += weight * (0.105 * fall - 0.065 * load);
    j.neck.rotation.x -= weight * (0.06 * fall - 0.04 * load);
    const dip = weight * (0.044 * load - 0.064 * fall);
    if (frame.sweep && !frame.sweep.tight && upstroke) {
      // The low turning pass loads below the new shoulder. Come
      // back up over the planted foot as the hand changes sides.
      const rise = ease(frame.sweep.t, 0.74, 1.06) * (1 - ease(frame.sweep.t, 1.1, 1.52));
      j.body.position.y += lerp(dip, 0.13 * rise - 0.056 * load, ease(frame.sweep.t, 0, 0.4));
    } else j.body.position.y += dip;
  }
  const bend = heavy ? 0.47 : 1;
  grip.at.y += 0.17 * bend * arc;
  grip.at.z -= bend * (0.11 * load + (heavy ? 0 : 0.08 * loop));
  grip.at.x += arm * bend * (0.066 * load + 0.095 * loop);
  // Change the elevation in the hand's own plane, including across
  // the vertical on the finisher. Preserve the authored horizontal arc.
  const yaw = Math.atan2(grip.dir.x, grip.dir.z);
  const tilt = Math.asin(clamp(grip.dir.y, -1, 1)) + sign * bend * (0.37 * load - 0.24 * fall + 0.2 * loop);
  grip.dir.set(Math.sin(yaw) * Math.cos(tilt), Math.sin(tilt), Math.cos(yaw) * Math.cos(tilt));
}

/** Pose from the previous release through the loaded step, impact and exit.
 *  A distant foe gets a low push, a taller travelling step and a leading
 *  shoulder on landing. A reversal tucks the edge in until the hips open. */
export function cleavePose(j: Joints, frame: CleaveBeat, speed: number, phase: number, right: CutGrip, left: CutGrip, pair: PairedCut, weapon?: string, off?: string): void {
  const { move, drive, enter } = frame;
  // On the intervening running steps, counter the hips with the shoulder
  // carrying the blade. Let the attack take over on the final stride.
  const stride = speed * enter * (1 - drive);
  j.chest.rotation.y += 0.17 * stride * Math.sin(phase);
  j.chest.rotation.x += 0.1 * stride * Math.cos(phase);
  const resisted = frame.resistance ?? 0;
  j.body.position.y -= 0.04 * resisted;
  if (move.cut !== 'overhead') {
    j.chest.rotation.x += 0.074 * resisted;
    j.chest.rotation.y += 0.085 * move.side * resisted;
  } else j.body.position.z -= 0.04 * resisted;
  j.neck.rotation.x -= 0.058 * resisted;
  if (move.style === 'dual') {
    pair.pose(j, frame, speed, phase, right, left, weapon, off);
    const both = move.cut === 'overhead';
    const main = weapon === 'Axe' && (both || move.side > 0);
    if (main) axePhrase(j, frame, right, -1, false, true);
    if (off === 'Axe' && (both || move.side < 0)) axePhrase(j, frame, left, 1, false, !main);
    return;
  }
  if (weapon === 'Mace') return macePose(j, frame, speed, right);
  if (weapon === 'Sword' && swordChain(move)) {
    return swordPose(j, frame, speed, right);
  }
  if (move.style === 'maul' || move.cut === 'overhead') {
    overheadLoop(j, frame, speed, right);
    if (weapon === 'Greataxe' || weapon === 'Axe') axePhrase(j, frame, right, -1, weapon === 'Greataxe', true);
    return;
  }
  const beat = handBeat(frame.beat, weapon);
  const { cut, side, from } = move, spec = style[move.style];
  const heavy = move.style === 'greataxe' || move.style === 'greatsword';
  const reverse = cut === 'reverse', wide = cut === 'wheel' || reverse;
  const travel = cut === 'bound' || cut === 'advance';
  const rising = cut === 'rise' || cut === 'retreat' || reverse;
  const low = cut === 'retreat' ? -1 : 1;
  const wind = ease(beat, 0, 0.48), catchStep = ease(beat, 0.52, 1.08);
  const release = ease(beat, 1.23, 2), through = Math.sin(Math.PI * clamp(beat / 2, 0, 1));
  const carry = from ? from.side * 0.78 : -side * 0.25;
  const bank = wide ? 1.13 : cut === 'cross' ? 1.04 : 0.91;
  const coil = (ahead: number) => {
    const path = ease(beat + ahead, 0.51 + spec.delay, 1.6 - spec.delay);
    return lerp(carry, side * (2 * path - 1) * (0.52 + 0.48 * wind) * bank, enter);
  };
  const hips = coil(0.16) * spec.coil * 0.3 * (1 - speed * 0.58);
  const chest = coil(0.065) * spec.coil * 0.7;
  j.hips.rotation.y += hips;
  j.spine.rotation.y += chest * 0.36;
  j.chest.rotation.y += chest * 0.64;
  j.neck.rotation.y -= 0.73 * (hips + chest);
  const brace = 1 - 0.63 * speed;
  const bend = (0.12 + (travel ? 0.15 : 0.06)) * through * low + 0.13 * (1 - drive) * enter;
  j.spine.rotation.x += bend;
  j.neck.rotation.x -= bend * 0.6;
  const slope = weapon === 'Axe' ? 0.4 : spec.plane;
  const plane = wide && !reverse ? 0.04 : rising ? -Math.abs(slope) : slope;
  j.chest.rotation.z += side * plane * through;
  j.spine.rotation.z -= (cut === 'cross' ? 0.19 : 0.085) * side * through;
  j.body.position.x += side * (catchStep * 2 - 1) * through * (wide ? 0.13 : 0.09) * brace;
  j.body.position.y -= spec.dip * (through + (wide ? 0.29 : 0) * wind * (1 - release)) * brace;
  j.body.position.z += low * (0.21 * catchStep - 0.066) * through * brace;
  if (cut === 'bound') j.body.position.y += 0.052 * Math.sin(drive * Math.PI) * speed;
  const edge = coil(0);
  const reach = Math.sin(Math.PI * ease(beat, 0.53, 1.51));
  // Keep the long axe haft clear of the breastplate as the lower hand
  // changes sides. Tucking the upper fist in made the other let go.
  if (move.style === 'greataxe') {
    // Pull the chest back over the stance through the middle.
    // This gives both hands space while the head clears the front.
    const tuck = (wide ? 0.28 : 1) * reach;
    j.spine.rotation.x -= 0.16 * tuck;
    j.neck.rotation.x += 0.09 * tuck;
    j.body.position.z -= 0.11 * tuck;
  }
  const guard = move.style === 'greataxe' ? 0.435 : heavy && !rising ? 0.32 : 0.37;
  const out = lerp(guard, spec.reach, reach);
  const round = edge * (heavy ? 0.8 : 1);
  const drop = finishOf(move).high ? 1 : -1;
  const initial = from ? (from.high ? 0.14 : heavy ? -0.085 : -0.18) : 0;
  const gather = rising ? (heavy ? -0.065 : -0.22) : move.style === 'greatsword' ? 0.04 : weapon === 'Axe' ? 0.32 : 0.22;
  const height = lerp(lerp(initial, gather, enter), 0.18 * drop, catchStep) - 0.09 * reach;
  const pitch = 0.43 + (weapon === 'Greataxe' ? (reverse ? -0.21 : rising ? 0 : 0.12) * reach : 0) + height * 1.4 + (travel ? 0.26 * wind * (1 - catchStep) : 0);
  right.set(Math.sin(round) * out - (heavy ? 0 : 0.09), height, Math.cos(round) * out,
    edge * (heavy ? 1.14 : 1.35), pitch, -plane * side);
  if (weapon === 'Greataxe' || weapon === 'Axe') axePhrase(j, frame, right, -1, heavy, true);
  if (!heavy) {
    // A shield catches the recovery in front. A free hand counterbalances behind.
    const shield = move.style === 'shield';
    j.shoulderL.rotation.x = shield ? -0.86 + 0.25 * catchStep : -0.64 + 1.12 * through * side;
    j.shoulderL.rotation.z = shield ? 0.28 : 0.58;
    j.elbowL.rotation.x = shield ? -1.05 : -0.8;
  }
}
