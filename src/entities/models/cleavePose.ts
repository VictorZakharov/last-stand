// A cut in the frame of the moving chest. The pelvis leads the shoulders,
// the grip passes the sternum next and the edge arrives last.
import { type Mat4, type Node, Vec3 } from '../../engine/api/index.ts';
import { STRIKES_WITH } from './weapons';
import type { CleaveBeat, CleavePivot, Style } from '../../combat/cleaveMotion';
import { finishOf, swordChain } from '../../combat/cleaveMotion';
import { clamp, lerp, smooth } from '../../util';
import { tunable } from '../../core/tuning';
import type { Joints } from './rig';
import { curve, type Keys } from './motion';
import { macePose } from './macePose';
import { swordPose } from './swordPose';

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

/** each hand's axe of a pair, gathered for the cut out and for the one back (rad) */
const PAIR_GATHER = { right: [1, -1.9], left: [-0.6, 2.7] };

/** how fast a weapon held ready is turned in the palms to face the foe (rad/s) */
const TURNS_HELD = 11;

/** The keyed plane is in chest space. After the shoulders and wrists have
 *  been fitted, turn the handle in the palm to follow the resulting arc.
 *  Keep this separate from the arm solve so the point and second grip
 *  stay put. Each hand carries its own roll through a linked attack. */
export class CutRoll {
  private readonly last = new Vec3();
  private readonly point = new Vec3();
  private readonly axis = new Vec3();
  private readonly across = new Vec3();
  private ready = false;
  private roll = 0;

  constructor(private readonly left = false) {}

  reset(): void {
    this.ready = false;
    this.roll = 0;
  }

  /** Where a single bit is turned to before its blow (rad), near what the blow needs: from there it has four frames. A
   *  chained cut's own hand leads with the edge already. (Turned half round for its return, as the old cut needed, a
   *  one-handed axe landed 60 degrees off.) */
  private gather({ chained, move }: CleaveBeat): number {
    if (move.style === 'dual' && !(chained && !this.left)) {
      if (move.cut === 'overhead') return 1.3;
      const [out, back] = this.left ? PAIR_GATHER.left : PAIR_GATHER.right;
      return move.side < 0 ? back : out;
    }
    if (chained) return 0;
    return move.cut === 'overhead' ? 1.1 : move.side < 0 ? Math.PI : 0;
  }

  /** The roll that turns an edge or a face to whoever he faces, for a strike held ready (none where the weapon points at
   *  them). Following the hand, which hardly moves then, it stayed as the last blow had left it: a maul was held up
   *  broadside to its foe. */
  private facing(root: Node, world: Mat4, mount: number): number {
    const ahead = this.axis.set(0, 0, 1).transformDirection(root.matrixWorld);
    const x = ahead.dot(this.across.set(1, 0, 0).transformDirection(world));
    const z = ahead.dot(this.across.set(0, 0, 1).transformDirection(world));
    return Math.hypot(x, z) < 0.3 ? 0 : Math.atan2(-z, x) - mount;
  }

  follow(root: Node, mesh: Node, length: number, mount: number, frame: CleaveBeat, dt: number): void {
    const { beat } = frame;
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
      // (a pair's overhead is held up and let go with both bits to the foe: gathered as a tapped one, the left's was flat to it)
      const raised = side === 'bit' && this.left && (frame.brace?.strike ?? frame.move.strike) === 'overhead';
      if (raised && beat < 0.76) {
        change = frame.brace ? this.facing(root, world, mount) - this.roll : 0;
        change -= 2 * Math.PI * Math.round(change / (2 * Math.PI));
      } else if (side === 'bit' && beat < 0.76) {
        change = this.gather(frame) - this.roll;
        change -= 2 * Math.PI * Math.round(change / (2 * Math.PI));
      } else if (frame.brace) {
        change = this.facing(root, world, mount) - this.roll;
        change -= Math.PI * Math.round(change / Math.PI);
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
      const rate = frame.brace ? TURNS_HELD : beat < 1.28 ? 26 : 14;
      this.roll += clamp(change, -rate * dt, rate * dt);
      this.last.copy(p);
      this.ready = true;
    }
    mesh.rotation.y = mount + this.roll;
  }
}

/** Nobody to fight: his arms hanging by his sides, nearly straight, each weapon loose in its fist with its end down before
 *  his foot (m, rad: as `CutGrip.set`). Kept in the guard for good, he stood crouched with his elbows out, "too tense". */
const HANGS = tunable('warriorPairHangs', {
  right: [-0.31, -0.5, -0.12], left: [0.31, -0.49, -0.12], yaw: 0.6, pitch: -1.1, axes: -1.25, bank: 0.54,
});
/** ...and with foes about: his elbows by his ribs and both weapons stood up before him over his fists, where their weight
 *  bears down on his forearms and hangs from nothing (as `CutGrip.set`: m, rad). Held out sideways at arm's length, from the
 *  owner: "this is too much strain on arms/forearms". */
const AXES_READY = tunable('warriorAxesReady', {
  right: [-0.26, -0.27, 0.27, -0.12, 1.02, 0.5],
  left: [0.25, -0.22, 0.31, 0.16, 1.08, -0.5],
});
const SWORDS_READY = tunable('warriorSwordsReady', {
  right: [-0.27, -0.29, 0.25, -0.1, 0.8, 0.5],
  left: [0.26, -0.24, 0.3, 0.14, 0.86, -0.5],
});
const hung = new CutGrip();

/** Both grips taken `share` of the way to where he holds them ready. */
function ready(right: CutGrip, left: CutGrip, share: number, axes: boolean, breath: number): void {
  if (share <= 0) return;
  const held = axes ? AXES_READY : SWORDS_READY;
  for (const [grip, [x, y, z, yaw, pitch, bank], side] of [[right, held.right, -1], [left, held.left, 1]] as const) {
    hung.set(x, y + breath, z, yaw, pitch, bank, side);
    grip.at.lerp(hung.at, share);
    grip.dir.lerp(hung.dir, share).normalize();
    grip.flat.lerp(hung.flat, share).normalize();
    grip.pole.lerp(hung.pole, share);
  }
}

function hang(right: CutGrip, left: CutGrip, rest: number, axes: boolean, time: number): void {
  if (rest <= 0) return;
  const breath = Math.sin(1.8 * time) * 0.006;
  const pitch = axes ? HANGS.axes : HANGS.pitch;
  for (const [grip, [x, y, z], side] of [[right, HANGS.right, -1], [left, HANGS.left, 1]] as const) {
    hung.set(x, y + breath, z, side * HANGS.yaw, pitch, -side * HANGS.bank, side);
    grip.at.lerp(hung.at, rest);
    grip.dir.lerp(hung.dir, rest).normalize();
    grip.flat.lerp(hung.flat, rest).normalize();
    grip.pole.lerp(hung.pole, rest);
  }
}

/** A pair as he stands and walks with it. (Its cuts are keyed: pairChain.ts.) */
export class PairGuard {
  /** Relax the upper arms alongside the ribs. Keep the forward elbow
   *  bent and the rear hand just behind the hip. On the move the
   *  shoulders counter the stride and the points clear the knees. */
  guard(j: Joints, right: CutGrip, left: CutGrip, time: number, move: number, swingR: number, swingL: number, weight: number, axes = false, atEase = 0) {
    const still = 1 - ease(move, 0.03, 0.64);
    const rest = atEase * still;
    const stand = still * weight * (1 - rest);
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
      ready(right, left, stand, axes, breath);
      hang(right, left, rest, axes, time);
      return;
    }
    right.set(-0.4 - 0.035 * stand, -0.27 - 0.115 * stand + breath - 0.1 * swingR, 0.27 - 0.18 * stand - 0.24 * swingR,
      -0.89 - 1.02 * stand, 0.02 - 0.59 * stand - 0.13 * swingR, 0.54);
    left.set(0.39, -0.13 - 0.16 * stand + breath - 0.15 * swingL, 0.33 + 0.01 * stand - 0.26 * swingL,
      0.72 + 0.15 * stand, 0.57 - 1.21 * stand - 0.19 * swingL + breath, -0.54, 1);
    ready(right, left, stand, axes, breath);
    hang(right, left, rest, axes, time);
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
export function cleavePose(j: Joints, frame: CleaveBeat, speed: number, phase: number, right: CutGrip, left: CutGrip, weapon?: string): void {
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
  if (frame.chained) return swordPose(j, frame, speed);
  if (weapon === 'Mace') return macePose(j, frame, speed, right);
  if (weapon === 'Sword' && (frame.stroke || swordChain(move))) {
    return swordPose(j, frame, speed);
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
