// `rig.ts`'s pose helpers as pose script (`script.ts`), line for line, so a foe's script poses as its hand-written
// `animate` did: `resetPose`, `idle`, `deathFall`, and `walkCycle` as a walking foe calls it (its legs' IK on, no run).
// Each returns the script's text; its locals are named for it (`idle_`, `walk_`, `fall_`) so a foe's own don't meet them.
import type { Joints } from '../rig';
import { fallScript } from '../fallPose';
import {
  IK_ON, RUN_ARM, RUN_ARM_BACK, RUN_BOB, RUN_ELBOW, RUN_ELBOW_SWING, RUN_HAND_LAG, RUN_HAND_LOOSE, RUN_THIGHS, TRUNK,
} from '../rig';

/** the joints `resetPose` sets to rest, where the rig has them */
const RESET = [
  'body', 'hips', 'spine', 'chest', 'neck', 'head', 'thighL', 'thighR', 'kneeL', 'kneeR', 'ankleL', 'ankleR',
  'shoulderL', 'shoulderR', 'elbowL', 'elbowR', 'handL', 'handR',
] as const;

/** A number as script: exactly the number (JavaScript's own shortest form reads back to it). */
export const num = (value: number): string => String(value);

/** `resetPose(j)`: every joint's angles to 0, the body's place to 0, each shoulder to its rest. */
export function resetPose(j: Joints): string {
  const lines: string[] = [];
  const joints = j as unknown as Record<string, unknown>;
  for (const name of RESET) if (joints[name]) lines.push(`${name}.turn = (0, 0, 0)`);
  lines.push('body.place = (0, 0, 0)');
  for (const name of ['shoulderL', 'shoulderR'] as const) {
    const rest = j[name].userData.rest as { x: number; y: number; z: number } | undefined;
    if (rest) lines.push(`${name}.place = (${num(rest.x)}, ${num(rest.y)}, ${num(rest.z)})`);
  }
  return lines.join('\n');
}

/** `idle(j, t, amt)`, `t` and `amt` script expressions. */
export function idle(t: string, amt: string): string {
  return `
    let idle_t = ${t}
    let idle_amt = ${amt}
    let idle_b = sin(idle_t * 1.8)
    chest.rx += idle_b * 0.025 * idle_amt
    neck.rx += -idle_b * 0.02 * idle_amt
    shoulderL.rz += (0.08 + idle_b * 0.02) * idle_amt
    shoulderR.rz += -(0.08 + idle_b * 0.02) * idle_amt
    elbowL.rx += -0.15 * idle_amt
    elbowR.rx += -0.15 * idle_amt
    body.py += idle_b * 0.006 * idle_amt`;
}

/** `deathFall(j, k, dirSign)`, `k` a script expression. */
export function deathFall(k: string, dirSign = -1): string {
  return `
    let fall_k = ${k}
    let fall_e = 1 - (1 - min(1, fall_k * 1.6)) ** 3
    body.rx = ${num(dirSign)} * fall_e * 1.45
    body.py -= fall_e * 0.1
    kneeL.rx += fall_e * 0.6
    kneeR.rx += fall_e * 0.3
    shoulderL.rz += fall_e * 0.9
    shoulderR.rz -= fall_e * 0.9`;
}

/** A walking foe's last lines: fallen, `deathFall` and its legs let go; else its legs' IK takes them over. */
export function fallOrLegs(j: Joints, dirSign = -1): string {
  return `
    if (dead >= 0) {
      ${deathFall('dead', dirSign)}
      legsReset()
    } else if (felled >= 0) {
      ${fallScript(j)}
      legsReset()
    } else {
      legsUpdate(dt, phase, dead)
    }`;
}

/** A foe's walk: `walkCycle`'s options it passes. */
export interface FoeWalk {
  stride?: number;
  knee?: number;
  arm?: number;
  bob?: number;
}

/**
 * `walkCycle(j, phase, amt, o)` as a walking foe calls it: its legs' IK on (where `?ik=0` turns it off, a foe has no
 * program: `IK_ON` false, `poseProgramOn` says), the run's share 0 (no foe passes `run`) and every other option at its
 * default. Each line is the walk cycle's, with its run's terms kept, so it rounds as it does.
 */
export function walkCycle(cyclePhase: string, amt: string, o: FoeWalk = {}): string {
  const stride = num(o.stride ?? 0.55);
  const knee = num(o.knee ?? 1.0);
  const arm = num(o.arm ?? 0.45);
  const bob = num(o.bob ?? 0.06);
  const { pelvisWalk, pelvisRun, shouldersWalk, shouldersRun, drop, dropHeld, swayWalk, swayRun } = TRUNK;
  return `
    let walk_cycle = ${cyclePhase}
    let walk_amt = ${amt}
    let walk_phase = bodyPhase(walk_cycle)
    let walk_phaseL = bodyPhase(walk_cycle, 0)
    let walk_phaseR = bodyPhase(walk_cycle, 1)
    let walk_s = sin(walk_phase) * 1
    let walk_c = cos(walk_phase)
    let walk_sL = sin(walk_phaseL) * 1
    let walk_cL = cos(walk_phaseL)
    let walk_sR = sin(walk_phaseR) * 1
    let walk_cR = cos(walk_phaseR)
    let walk_run = 0
    let walk_thighL = thighForward(0)
    let walk_thighR = thighForward(1)
    let walk_thighs = ${stride} + (${num(RUN_THIGHS)} - ${stride}) * walk_run
    let walk_apart = max(-1, min(1, ((walk_thighL - walk_thighR) / 2) / walk_thighs))
    let walk_armSL = walk_apart
    let walk_armSR = walk_apart
    thighL.rx += -walk_sL * ${stride} * walk_amt
    thighR.rx += walk_sR * ${stride} * walk_amt
    kneeL.rx += (max(0, walk_cL * 1) * ${knee} + 0.08) * walk_amt
    kneeR.rx += (max(0, -walk_cR * 1) * ${knee} + 0.08) * walk_amt
    ankleL.rx += -thighL.rx * 0.3 - kneeL.rx * 0.4
    ankleR.rx += -thighR.rx * 0.3 - kneeR.rx * 0.4
    let walk_pumpL = 1 * walk_run
    let walk_pumpR = 1 * walk_run
    let walk_swingL = ${arm} * (1 - walk_pumpL) + ${num(RUN_ARM)} * walk_pumpL
    let walk_swingR = ${arm} * (1 - walk_pumpR) + ${num(RUN_ARM)} * walk_pumpR
    shoulderL.rx += (walk_armSL * walk_swingL + ${num(RUN_ARM_BACK)} * walk_pumpL) * walk_amt
    shoulderR.rx += (-walk_armSR * walk_swingR + ${num(RUN_ARM_BACK)} * walk_pumpR) * walk_amt
    shoulderL.rz += 0.08 * walk_armSL * walk_pumpL * walk_amt
    shoulderR.rz += 0.08 * walk_armSR * walk_pumpR * walk_amt
    let walk_elbowL = 0.25 + max(0, -walk_armSL) * 0.4 * 1
    let walk_elbowR = 0.25 + max(0, walk_armSR) * 0.4 * 1
    let walk_lateL = walk_armSL
    let walk_lateR = walk_armSR
    let walk_runElbowL = ${num(RUN_ELBOW)} - ${num(RUN_ELBOW_SWING)} * walk_lateL
    let walk_runElbowR = ${num(RUN_ELBOW)} + ${num(RUN_ELBOW_SWING)} * walk_lateR
    elbowL.rx += -(walk_elbowL + (walk_runElbowL - walk_elbowL) * walk_pumpL) * walk_amt
    elbowR.rx += -(walk_elbowR + (walk_runElbowR - walk_elbowR) * walk_pumpR) * walk_amt
    let walk_forearm = (${num(RUN_ARM)} + ${num(RUN_ELBOW_SWING)}) * ${num(RUN_HAND_LOOSE)} * walk_amt
    let walk_flopL = (sin(walk_phaseL - ${num(RUN_HAND_LAG)}) - sin(walk_phaseL)) * 1
    let walk_flopR = (sin(walk_phaseR - ${num(RUN_HAND_LAG)}) - sin(walk_phaseR)) * 1
    handL.rx += walk_flopL * walk_forearm * walk_pumpL * 1
    handR.rx += -walk_flopR * walk_forearm * walk_pumpR * 1
    let walk_bobWalk = abs(walk_c) - 0.6
    let walk_bobRun = -0.5 * ${num(RUN_BOB)} * cos(2 * walk_phase)
    body.py += (walk_bobWalk + (walk_bobRun - walk_bobWalk) * walk_run) * ${bob} * walk_amt
    let walk_runs = walk_run
    let walk_sway = -walk_c * (${num(swayWalk)} + (${num(swayRun)} - ${num(swayWalk)}) * walk_runs) * walk_amt
    let walk_hipsTurn = hipsTurn()
    body.px += walk_sway * cos(walk_hipsTurn)
    body.pz += -walk_sway * sin(walk_hipsTurn)
    let walk_pelvis = ${num(pelvisWalk)} + (${num(pelvisRun)} - ${num(pelvisWalk)}) * walk_runs
    let walk_shoulders = ${num(shouldersWalk)} + (${num(shouldersRun)} - ${num(shouldersWalk)}) * walk_runs
    let walk_turn = -walk_s * walk_pelvis * walk_amt
    hips.ry += walk_turn
    chest.ry += walk_s * (walk_pelvis + walk_shoulders) * walk_amt
    hips.rz += -walk_c * ${num(drop)} * walk_amt
    spine.rz += walk_c * ${num(drop)} * ${num(dropHeld)} * walk_amt
    let walk_halfHips = abs(thighL.px)
    let walk_stanceX = -walk_c * walk_halfHips
    body.px += walk_stanceX * walk_turn * sin(walk_hipsTurn)
    body.pz += walk_stanceX * walk_turn * cos(walk_hipsTurn)
    body.py -= walk_halfHips * ${num(drop)} * abs(walk_c) * walk_amt`;
}

/**
 * `LookAt.update(dt, from, facing, target)` as a foe's `lookAtTarget` calls it (no glance, its weight 1): the chest,
 * neck and head eased onto the target, its eyes' height read as the look is first made (after the first pose).
 */
export function lookAt(): string {
  return `
    if (dt > 0) {
      if (look_made == 0) {
        keep look_eyeH = body.py + hips.py + spine.py + chest.py + neck.py + head.py
        keep look_made = 1
      }
      let look_ty = 0
      let look_tp = 0
      if (aim > 0) {
        let look_dx = aimX - fromX
        let look_dz = aimZ - fromZ
        let look_d = hypot(look_dx, look_dz)
        if (look_d > 0.5 && look_d < 20) {
          let look_a = atan2(look_dx, look_dz) - facing
          let look_a = atan2(sin(look_a), cos(look_a))
          // behind the shoulders it looks ahead again rather than wringing the neck
          if (abs(look_a) < 1.9) {
            let look_s = min(1, max(0, (abs(look_a) - 1.2) / 0.7))
            let look_ty = max(-1.15, min(1.15, look_a)) * (1 - look_s * look_s * (3 - 2 * look_s))
            let look_tp = max(-0.45, min(0.45, atan2(fromY + look_eyeH * rootScale - aimY, look_d)))
          }
        }
      }
      keep look_yaw = look_yaw + (look_ty * 1 - look_yaw) * (1 - exp(-7 * dt))
      keep look_pitch = look_pitch + (look_tp * 1 - look_pitch) * (1 - exp(-7 * dt))
      // (the turn starts low: the chest takes a share, the neck and head the rest)
      chest.ry += look_yaw * 0.2
      neck.ry += look_yaw * 0.3
      head.ry += look_yaw * 0.5
      neck.rx += look_pitch * 0.4
      head.rx += look_pitch * 0.6
    }`;
}

/** Whether a foe's pose may be a program: the leg IK on (`?ik=0` keeps the hand-written walk's own legs). */
export const poseProgramOn = IK_ON;
