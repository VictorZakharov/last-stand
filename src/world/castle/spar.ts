// Ten paired drills on the ward's sand. Work in seconds so short frames and long frames see the same contact.
import { Quat, Vec3 } from '../../engine/api/index.ts';
import { reachArm } from '../../entities/models/rig';
import { SPAR } from '../../data/castle';
import { duty } from '../../data/castleHours';
import { hourNow } from '../../game/clock';
import { clamp } from '../../util';
import type { practiceArms } from './acts';
import type { Body, Doing } from './folk';

// Seconds, high line, wind-up across the body, false lead, blue assignment, red assignment.
// Partners alternate the lead. Both hands return to guard before the next exchange.
const DRILLS = [
  [1.92, true, 0.3, 0, 'Open with a high cut', 'Catch the descending edge'],
  [1.56, false, 1, 0, 'Cover the forward hip', 'Return across the belt'],
  [1.78, false, 1, 0, 'Riposte under the guard', 'Drop the buckler to the flank'],
  [2.28, true, 0.3, 0, 'Brace under the overhead', 'Drive down from high guard'],
  [2.06, false, 0.78, 1, 'Show high then cut low', 'Read the high feint'],
  [1.64, true, -0.43, 0, 'Intercept the reverse cut', 'Backhand over the rim'],
  [2.21, true, 0.54, -1, 'Draw low then strike high', 'Recover to defend the face'],
  [1.81, false, -0.32, 0, 'Turn the shield inward', 'Sweep from the inside'],
  [1.5, false, 0.14, 0, 'Step in with a short thrust', 'Close the centre line'],
  [2.32, true, 0.82, -1, 'Lift through the final bind', 'Finish with a rising diagonal'],
] as const;
const BEATS = DRILLS.map(([secs]): number => secs);
const CYCLE = BEATS.reduce((sum, time) => sum + time, 0);
function ease(u: number): number {
  const x = clamp(u, 0, 1);
  return x * x * (3 - 2 * x);
}

const STEP_AROUND = 0.28;
const up = new Vec3(0, 1, 0), target = new Vec3(), kneeDirection = new Vec3(), toe = new Quat();

/** Place each boot in the sand independently. Start the lead foot before the thrust, then
 *  bring the rear foot round only once the lead foot has landed. Targets are in the hips' frame. */
function plant(body: Body, lead: boolean, attacks: boolean, u: number, forward: number, circle: number): void {
  const { j } = body;
  const sign = lead ? 1 : -1;
  const thigh = lead ? j.thighL : j.thighR, knee = lead ? j.kneeL : j.kneeR, ankle = lead ? j.ankleL : j.ankleR;
  const step = lead === attacks ? ease((u - (attacks ? 0.18 : 0.42)) / 0.21) : 0;
  const around = ease((u - (lead ? 0.59 : 0.795)) / 0.205);
  const yaw = STEP_AROUND * (around - circle);
  const stride = (attacks ? 0.325 : -0.135) * step * (1 - around);
  const lift = 0.067 * Math.sin(Math.PI * step) + 0.052 * Math.sin(Math.PI * around);
  const scale = j.root.scale.x;
  // Rotate the planted spots about the sand's centre as the body turns between them.
  const x = sign * 0.163, z = sign * 0.134 + (stride - SPAR.apart / 2) / scale;
  target.set(x * Math.cos(yaw) + z * Math.sin(yaw), 0.034 + lift - j.P.hipY - j.body.position.y,
    z * Math.cos(yaw) - x * Math.sin(yaw) + (SPAR.apart / 2 - forward) / scale);
  const open = yaw + (lead ? 0.11 : -0.56);
  reachArm(thigh, knee, j.P.thighL, j.P.shinL, target, kneeDirection.set(Math.sin(open), 0, Math.cos(open)), -1);
  ankle.quaternion.copy(thigh.quaternion).multiply(knee.quaternion).invert().multiply(toe.setFromAxisAngle(up, open));
}

export class Sparring {
  private readonly doing: Doing[] = [0, 1].map(() => ({
    speed: 0, goal: null, lean: 0, turn: 0, left: new Vec3(), right: new Vec3(), look: new Vec3(),
  }));
  constructor(private readonly bodies: readonly Body[], private readonly weapons: readonly ReturnType<typeof practiceArms>[]) {}

  update(dt: number, t: number): void {
    const drilling = duty('recruit', hourNow()) === 'work';
    for (const { root } of this.bodies) {
      root.visible = drilling;
      if (!drilling) root.userData.task = '';
    }
    if (!drilling) return;
    let beat = 0, time = t % CYCLE;
    while (beat < BEATS.length - 1 && time >= BEATS[beat]) time -= BEATS[beat++];
    const u = time / BEATS[beat];
    const attacker = beat % 2;
    const [, high, side, feint, blue, red] = DRILLS[beat];
    const bait = feint * ease(u / 0.135) * (1 - ease((u - 0.135) / 0.175));
    const wind = ease(u / 0.31);
    const strike = ease((u - 0.315) / 0.145);
    const recover = ease((u - 0.57) / 0.39);
    const loaded = wind * (1 - strike);
    const cut = strike * (1 - recover);
    const shock = ease((u - 0.47) / 0.063) * (1 - ease((u - 0.54) / 0.19));
    const fend = ease((u - 0.15) / 0.25) * (1 - recover);
    // A step around one another during recovery. Stand firm through the blow.
    const around = ease((u - 0.63) / 0.37);
    const circle = (Math.floor(t / CYCLE) * BEATS.length + beat + around) * STEP_AROUND;
    for (let k = 0; k < 2; k++) {
      const body = this.bodies[k], doing = this.doing[k];
      body.root.userData.task = k === 0 ? blue : red;
      const attacks = k === attacker;
      const forward = attacks ? 0.29 * ease((u - 0.26) / 0.195) * (1 - recover) - 0.065 * loaded
        : -0.095 * ease((u - 0.47) / 0.13) * (1 - recover);
      const way = circle + k * Math.PI, out = SPAR.apart / 2 - forward;
      const x = SPAR.at[0] + Math.sin(way) * out, z = SPAR.at[1] + Math.cos(way) * out;
      doing.sink = 0.058 + (attacks ? 0.089 * cut + 0.028 * loaded : 0.039 * fend + 0.028 * shock);
      body.root.position.set(x, 0, z);
      body.root.rotation.y = way + Math.PI;
      doing.lean = 0.095 + (attacks ? 0.19 * cut - 0.1 * loaded : 0.11 * fend - 0.19 * shock);
      doing.turn = attacks ? 0.44 * cut - (side < 0 ? 0.14 : 0.49) * loaded : -0.28 * fend + 0.18 * shock;
      doing.right!.set(-0.28, 1.11, 0.29);
      doing.left!.set(0.24, 1.14, 0.31);
      if (attacks) {
        doing.right!.x += 0.155 * cut - 0.18 * side * loaded;
        doing.right!.y += (high ? 0.6 : 0.24) * loaded + (high ? 0.23 : -0.04) * cut + 0.085 * shock + 0.32 * bait;
        doing.right!.z += 0.21 * cut - (beat === 8 ? 0.04 : 0.22) * loaded + 0.14 * Math.abs(bait) - 0.085 * shock;
        doing.left!.x += 0.13 * cut;
        doing.left!.z -= 0.15 * cut;
      } else {
        doing.left!.set(0.24 - 0.105 * fend, 1.14 + (high ? 0.2 : -0.039) * fend + 0.14 * bait, 0.31 + 0.116 * fend - 0.074 * shock);
        doing.right!.x -= 0.11 * fend;
        doing.right!.z -= 0.09 * fend;
      }
      doing.look!.set(SPAR.at[0] - Math.sin(way) * out, 1.45, SPAR.at[1] - Math.cos(way) * out);
      body.pose(dt, t + k * 1.3, doing, false);
      plant(body, true, attacks, u, forward, around);
      plant(body, false, attacks, u, forward, around);
      this.weapons[k].block(attacks ? 0.09 : 0.09 - 0.13 * fend - 0.21 * shock);
    }
    this.weapons[attacker].strike(this.weapons[1 - attacker].shield, loaded, cut, side, shock);
    this.weapons[1 - attacker].strike(this.weapons[attacker].shield, 0.24 * fend, 0, side, 0);
  }
}
