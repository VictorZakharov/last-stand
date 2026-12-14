// A cut in the frame of the moving chest. The pelvis leads the shoulders,
// the grip passes the sternum next and the edge arrives last.
import { Vec3 } from '../../engine/api/index.ts';
import type { CleaveBeat, Style } from '../../combat/cleaveMotion';
import { finishOf } from '../../combat/cleaveMotion';
import { clamp, lerp, smooth } from '../../util';
import type { Joints } from './rig';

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

/** Pose from the previous release through the loaded step, impact and exit.
 *  A distant foe gets a low push, a taller travelling step and a leading
 *  shoulder on landing. A reversal tucks the edge in until the hips open. */
export function cleavePose(j: Joints, frame: CleaveBeat, speed: number, right: CutGrip, left: CutGrip, weapon?: string, off?: string): void {
  const { move, drive, enter, next } = frame;
  const beat = move.style === 'dual' ? frame.beat : handBeat(frame.beat, weapon);
  const { cut, side, from } = move, spec = style[move.style];
  const pairedBlades = move.style === 'dual', heavy = move.style === 'greataxe' || move.style === 'maul' || move.style === 'greatsword';
  const reverse = cut === 'reverse', wide = cut === 'wheel' || reverse;
  const travel = cut === 'bound' || cut === 'advance';
  const rising = cut === 'rise' || cut === 'retreat' || reverse;
  const low = cut === 'retreat' ? -1 : 1;
  const wind = ease(beat, 0, 0.48), catchStep = ease(beat, 0.52, 1.08);
  const release = ease(beat, 1.23, 2), through = Math.sin(Math.PI * clamp(beat / 2, 0, 1));
  const carry = from ? from.side * 0.78 : -side * 0.25;
  const bank = wide ? 1.13 : cut === 'cross' ? 1.04 : 0.91;
  const coil = (ahead: number) => {
    const path = ease(beat + ahead, 0.46 + spec.delay, 1.44 - spec.delay);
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
  const out = lerp(heavy ? 0.32 : 0.37, spec.reach - (weapon === 'Mace' ? 0.09 : 0), reach);
  const round = edge * (heavy ? 0.8 : 1);
  const drop = finishOf(move).high ? 1 : -1;
  const initial = from ? (from.high ? 0.14 : -0.18) : 0;
  const gather = rising ? -0.22 : move.style === 'greatsword' ? 0.04 : weapon === 'Axe' ? 0.32 : 0.22;
  const height = lerp(lerp(initial, gather, enter), 0.18 * drop, catchStep) - 0.09 * reach;
  const pitch = 0.43 + height * 1.4 + (travel ? 0.26 * wind * (1 - catchStep) : 0);
  right.set(Math.sin(round) * out - (heavy ? 0 : 0.09), height, Math.cos(round) * out,
    edge * (heavy ? 1.53 : 1.35), pitch, -plane * side);
  if (!heavy) {
    // A shield catches the recovery in front. A free hand counterbalances behind.
    const shield = move.style === 'shield';
    j.shoulderL.rotation.x = shield ? -0.86 + 0.25 * catchStep : -0.64 + 1.12 * through * side;
    j.shoulderL.rotation.z = shield ? 0.28 : 0.58;
    j.elbowL.rotation.x = shield ? -1.05 : -0.8;
  }
}
