// A cut in the frame of the moving chest. The pelvis leads the shoulders,
// the grip passes the sternum next and the edge arrives last.
import { type Node, Vec3 } from '../../engine/api/index.ts';
import { STRIKES_WITH } from './weapons';
import type { CleaveBeat, Style } from '../../combat/cleaveMotion';
import { finishOf } from '../../combat/cleaveMotion';
import { clamp, lerp, smooth } from '../../util';
import type { Joints } from './rig';
import { curve, type Keys } from './motion';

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

/** An upper grip's position and direction in chest space. The other fist
 *  on a long handle is fitted to it after the trunk and legs settle. */
export class CutGrip {
  at = new Vec3();
  dir = new Vec3();
  flat = new Vec3();
  pole = new Vec3();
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

/** A high cut carries the second blade back by the hip. It comes up under
 *  the first on the return. The finisher crosses their tips at two depths
 *  and opens the hands again. Both blades have a path throughout. */
function paired(grip: CutGrip, arm: number, frame: CleaveBeat, weapon?: string): void {
  const { move } = frame;
  const beat = handBeat(frame.beat, weapon);
  const lead = arm === -move.side;
  const cross = move.cut === 'overhead', wheel = move.cut === 'wheel' || move.cut === 'reverse';
  const rise = move.cut === 'rise' || move.cut === 'retreat';
  const pass = ease(beat, 0.48, 1.47), open = ease(beat, 1.28, 2);
  if (cross) {
    const slice = ease(beat, lead ? 0.52 : 0.66, lead ? 1.35 : 1.49);
    const reach = Math.sin(Math.PI * slice);
    grip.set(arm * (0.41 - 0.32 * slice + 0.24 * open), 0.37 - 0.58 * slice + (lead ? 0.08 : -0.08),
      0.31 + (lead ? 0.27 : 0.14) * reach, arm * (0.62 - 1.52 * slice + 0.94 * open),
      0.92 - 1.32 * slice + 0.49 * open, -arm * 0.72, arm);
  } else if (lead) {
    const slope = (rise ? -1 : 1) * (weapon === 'Axe' ? 1.32 : wheel ? 0.43 : 1);
    grip.set(arm * (0.51 - 0.6 * pass + 0.21 * open), slope * (0.27 - 0.47 * pass) - 0.07,
      0.31 + 0.26 * Math.sin(Math.PI * pass), arm * (1.3 - 2.42 * pass + 0.46 * open),
      0.32 + slope * (0.63 - 1.12 * pass), -arm * slope * 0.54, arm);
  } else {
    // Sweep in the opposite plane a fraction of a beat behind the lead.
    const follow = ease(beat, 0.84, 1.84);
    grip.set(arm * (0.23 + 0.26 * pass), -0.26 + 0.44 * follow, 0.28 + 0.16 * (1 - pass),
      arm * (-0.64 + 1.85 * follow), -0.24 + (wheel ? 0.95 : 0.7) * follow, arm * 0.47, arm);
  }
}

/** Time at the grip. Let an axe accelerate into the cut and carry on.
 *  A mace checks at contact before the elbow draws it back. */
function handBeat(t: number, weapon?: string): number {
  if (weapon === 'Axe') return t - 0.09 * Math.sin(Math.PI * t);
  if (weapon === 'Mace' && t > 1) return 1 + (t - 1) ** 1.6;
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
  [2.68,  0.11, -0.12, 0.38,  0.9,   0.04,  0.38,  0.13, 0.11],
  [3,     0.02, -0.07, 0.52,  0.39,  0.22,  0.07,  0.16, 0.105],
  [3.5,  -0.18,  0.01, 0.38, -0.86,  0.38, -0.41,  0.1,  0.08],
  ...raise.map(([t, ...pose]) => [4 + t, ...pose]),
  [5.28, -0.05, -0.06, 0.47, -0.18,  0.05, -0.1,   0.29, 0.125],
  [5.6,  -0.13, -0.02, 0.41, -0.66,  0.31, -0.34,  0.14, 0.095],
  ...raise.slice(0, 2).map(([t, ...pose]) => [6 + t, ...pose]),
];
const maulPaths: Keys[] = paths.map((_, i) => orbit.map(row => [row[0], row[i + 1]] as const));

function overheadLoop(j: Joints, frame: CleaveBeat, speed: number, grip: CutGrip): void {
  const { move, beat, landed } = frame;
  const down = move.cut === 'overhead', sign = down ? move.side : -move.side;
  const maul = move.style === 'maul', axe = move.style === 'greataxe';
  const one = move.style === 'shield' || move.style === 'single';
  const t = (down ? maul && move.from ? 4 : 0 : 2) + beat;
  // The finisher comes out on the opening shoulder. Carry its rebound
  // back up into the next opener, even when LMB stays down for another set.
  const back = down && move.from ? ease(beat, 1, 1.95) : 0;
  const at = (i: number, lead = 0) => {
    if (maul) return curve(maulPaths[i], t + lead);
    const p = curve(paths[i], t + lead);
    return back ? lerp(p, curve(paths[i], t + 2 + lead), back) : p;
  };
  // Absorb a hit at the hands. The head bounces clear before the hips pull
  // it around the target. On a miss carry the full drop through the low arc.
  const rebound = maul && landed && down ? 0.32 * ease(beat, 1, 1.23) * (1 - ease(beat, 1.23, 1.88)) : 0;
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
  j.neck.rotation.y += clamp(frame.next, -1, 1) * ease(beat, 1, 1.5) * 0.28;
  j.neck.rotation.x -= bend * 0.62;
  j.body.position.x += sign * at(5, 0.08) * 0.15 * brace;
  j.body.position.y -= (at(7) - 0.075 * lift) * brace;
  j.body.position.z += bend * 0.42 * brace;
  grip.set(sign * at(0) - (one ? 0.12 : 0), at(1) + rebound * 0.1 - 0.12 * slice + 0.05 * lift,
    at(2), sign * at(3), at(4) + rebound * 0.76 - slice * (axe ? 0.66 : 0.38), sign * 0.3);
  if (one) {
    const shield = move.style === 'shield';
    j.shoulderL.rotation.x = shield ? -0.75 : -0.45 + 0.66 * Math.sin(Math.PI * beat);
    j.shoulderL.rotation.z = shield ? 0.32 : 0.57;
    j.elbowL.rotation.x = shield ? -1.05 : -0.8;
  }
}

/** Pose from the previous release through the loaded step, impact and exit.
 *  A distant foe gets a low push, a taller travelling step and a leading
 *  shoulder on landing. A reversal tucks the edge in until the hips open. */
export function cleavePose(j: Joints, frame: CleaveBeat, speed: number, phase: number, right: CutGrip, left: CutGrip, weapon?: string, off?: string): void {
  const { move, drive, enter, next } = frame;
  // On the intervening running steps, counter the hips with the shoulder
  // carrying the blade. Let the attack take over on the final stride.
  const stride = speed * enter * (1 - drive);
  j.chest.rotation.y += 0.17 * stride * Math.sin(phase);
  j.chest.rotation.x += 0.1 * stride * Math.cos(phase);
  if (move.style === 'maul' || (move.cut === 'overhead' && move.style !== 'dual')) {
    return overheadLoop(j, frame, speed, right);
  }
  const beat = move.style === 'dual' ? frame.beat : handBeat(frame.beat, weapon);
  const { cut, side, from } = move, spec = style[move.style];
  const pairedBlades = move.style === 'dual', heavy = move.style === 'greataxe' || move.style === 'greatsword';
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
  const look = clamp(next, -1, 1) * ease(beat, 1.06, 1.52);
  j.hips.rotation.y += hips;
  j.spine.rotation.y += chest * 0.36;
  j.chest.rotation.y += chest * 0.64;
  j.neck.rotation.y += -0.73 * (hips + chest) + look * 0.28;
  const brace = 1 - 0.63 * speed;
  const bend = (0.12 + (travel ? 0.15 : 0.06)) * through * low + 0.13 * (1 - drive) * enter;
  j.spine.rotation.x += bend;
  j.neck.rotation.x -= bend * 0.6;
  const slope = pairedBlades ? spec.plane : weapon === 'Axe' ? 0.4 : weapon === 'Mace' ? 0.12 : spec.plane;
  const plane = wide && !reverse ? 0.04 : rising ? -Math.abs(slope) : slope;
  j.chest.rotation.z += side * plane * through;
  j.spine.rotation.z -= (cut === 'cross' ? 0.19 : 0.085) * side * through;
  j.body.position.x += side * (catchStep * 2 - 1) * through * (wide ? 0.13 : 0.09) * brace;
  j.body.position.y -= spec.dip * (through + (wide ? 0.29 : 0) * wind * (1 - release)) * brace;
  j.body.position.z += low * (0.21 * catchStep - 0.066) * through * brace;
  if (cut === 'bound') j.body.position.y += 0.052 * Math.sin(drive * Math.PI) * speed;
  if (pairedBlades) {
    paired(right, -1, frame, weapon);
    paired(left, 1, frame, off);
    return;
  }
  const edge = coil(0);
  const reach = Math.sin(Math.PI * ease(beat, 0.53, 1.51));
  // Keep the long axe haft clear of the breastplate as the lower hand
  // changes sides. Tucking the upper fist in made the other let go.
  const guard = move.style === 'greataxe' ? 0.405 : heavy && !rising ? 0.32 : 0.37;
  const out = lerp(guard, spec.reach - (weapon === 'Mace' ? 0.09 : 0), reach);
  const round = edge * (heavy ? 0.8 : 1);
  const drop = finishOf(move).high ? 1 : -1;
  const initial = from ? (from.high ? 0.14 : heavy ? -0.085 : -0.18) : 0;
  const gather = rising ? (heavy ? -0.065 : -0.22) : move.style === 'greatsword' ? 0.04 : weapon === 'Axe' ? 0.32 : 0.22;
  const height = lerp(lerp(initial, gather, enter), 0.18 * drop, catchStep) - 0.09 * reach;
  const pitch = 0.43 + height * 1.4 + (travel ? 0.26 * wind * (1 - catchStep) : 0);
  right.set(Math.sin(round) * out - (heavy ? 0 : 0.09), height, Math.cos(round) * out,
    edge * (heavy ? 1.14 : 1.35), pitch, -plane * side);
  if (!heavy) {
    // A shield catches the recovery in front. A free hand counterbalances behind.
    const shield = move.style === 'shield';
    j.shoulderL.rotation.x = shield ? -0.86 + 0.25 * catchStep : -0.64 + 1.12 * through * side;
    j.shoulderL.rotation.z = shield ? 0.28 : 0.58;
    j.elbowL.rotation.x = shield ? -1.05 : -0.8;
  }
}
