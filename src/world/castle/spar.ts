// Ten paired drills on the ward's sand. Work in seconds so short frames and long frames see the same contact.
import { SPAR } from '../../data/castle';
import { duty } from '../../data/castleHours';
import { Quat, Vec3 } from '../../engine/api/index.ts';
import { reachArm } from '../../entities/models/rig';
import { hourNow } from '../../game/clock';
import { G } from '../../state';
import { clamp } from '../../util';
import type { practiceArms } from './acts';
import type { Body, Doing } from './folk';
import { wardTalk } from './wardTalk';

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
const ROUND = CYCLE + 8;
function ease(u: number): number {
  const x = clamp(u, 0, 1);
  return x * x * (3 - 2 * x);
}

// Circling steps are signed. Change the lead on the two counters and stand the ground for the thrust.
const STEPS = [0.21, 0.27, -0.14, -0.25, -0.2, 0.29, 0.17, 0.22, 0, -0.27];
const ANGLES = [0];
for (const step of STEPS) ANGLES.push(ANGLES[ANGLES.length - 1] + step);

// Sword hand at full draw and on the rebound, covering hand before the block, shoulder
// roll into the cut and through the block. Each pair comes back to the same neutral guard.
const FORMS = [
  [[-0.23, 1.73, 0.12], [-0.24, 1.06, 0.46], [0.18, 1.51, 0.27], -0.06, 0.09],
  [[-0.53, 1.22, 0.19], [0.07, 1.18, 0.45], [0.35, 1.04, 0.34], 0.12, -0.09],
  [[-0.42, 0.96, 0.32], [-0.09, 1.43, 0.31], [0.11, 0.99, 0.33], 0.18, -0.16],
  [[-0.06, 1.79, 0.09], [-0.33, 1.23, 0.3], [0.07, 1.6, 0.32], -0.1, 0.15],
  [[-0.52, 1.13, 0.17], [-0.38, 1.04, 0.36], [0.37, 1.36, 0.32], 0.11, -0.13],
  [[0.04, 1.48, 0.29], [-0.48, 1.31, 0.29], [0.39, 1.51, 0.21], -0.18, 0.06],
  [[-0.32, 1.67, 0.24], [-0.02, 1.14, 0.32], [0.23, 0.99, 0.44], 0.04, -0.13],
  [[0.01, 1.03, 0.29], [-0.53, 1.22, 0.25], [0.04, 1.3, 0.37], -0.15, 0.17],
  [[-0.18, 1.14, 0.13], [-0.2, 1.15, 0.16], [0.28, 1.23, 0.41], 0.03, -0.04],
  [[-0.54, 0.98, 0.12], [-0.08, 1.63, 0.28], [0.36, 1.09, 0.32], 0.16, -0.18],
] as const;
const windUp = new Vec3(), follow = new Vec3(), cover = new Vec3();
const up = new Vec3(0, 1, 0), target = new Vec3(), kneeDirection = new Vec3(), toe = new Quat();

/** Place each boot in the sand independently. Start the lead foot before the thrust, then
 *  bring the rear foot round only once the lead foot has landed. Targets are in the hips' frame. */
function plant(body: Body, lead: boolean, attacks: boolean, u: number, forward: number, circle: number, arc: number): void {
  const { j } = body;
  const sign = lead ? 1 : -1;
  const thigh = lead ? j.thighL : j.thighR, knee = lead ? j.kneeL : j.kneeR, ankle = lead ? j.ankleL : j.ankleR;
  const step = lead === attacks ? ease((u - (attacks ? 0.18 : 0.42)) / 0.21) : 0;
  const around = ease((u - (lead ? 0.59 : 0.795)) / 0.205);
  const yaw = arc * (around - circle);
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

/** Drill a pair through all ten exchanges before offering either recruit a conversation. */
export class Sparring {
  private readonly chats: ReturnType<typeof wardTalk>[];
  private delay = 0;
  private offered = false;
  private readonly doing: Doing[] = [0, 1].map(() => ({
    speed: 0, goal: null, lean: 0, turn: 0, left: new Vec3(), right: new Vec3(), look: new Vec3(),
  }));
  constructor(private readonly bodies: readonly Body[],
    private readonly weapons: readonly ReturnType<typeof practiceArms>[]) {
    this.chats = bodies.map((body, post) => wardTalk(body, 'recruit', {
      room: 'castle', role: 'recruit', post, caption: post ? 'Rafe · Red plume' : 'Kit · Blue plume',
    }));
  }

  private takeBreak(dt: number, phase: number, way: number) {
    // E on the last offered frame reaches the actor on the following frame.
    // Read that cue before withdrawing both prompts for the next wind-up.
    const closing = phase >= ROUND - 0.8;
    const ready = phase >= CYCLE + 0.6 && (!closing || this.offered);
    if (!ready) {
      if (this.offered) for (const chat of this.chats) chat.step(dt, false);
      this.offered = false;
      return;
    }
    // Approach from the side. Neither address the back of a helmet nor
    // speak through the nearer recruit. Wait if someone is between them.
    const hero = G.arena?.room === 'castle' ? G.player?.pos : null;
    const dx = hero ? hero.x - SPAR.at[0] : 0, dz = hero ? hero.z - SPAR.at[1] : 0;
    const distance = Math.hypot(dx, dz);
    const along = dx * Math.sin(way) + dz * Math.cos(way);
    const across = dx * Math.cos(way) - dz * Math.sin(way);
    const blocked = Math.abs(along) > SPAR.apart / 2 && Math.abs(across) < 0.7;
    let hold = !!hero && distance < 1.5;
    for (let k = 0; k < 2; k++) {
      const behind = (k ? -along : along) > SPAR.apart / 2;
      if (this.chats[k].step(dt, distance > 3.7 || (!behind && !blocked))) hold = true;
    }
    // Hold the drill clock in neutral, leaving time to face one another
    // again before the first cut. Breath and gaze keep using real time.
    this.offered = hold || !closing;
    if (hold) this.delay += phase - (ROUND - 1.75);
    else if (closing) for (const chat of this.chats) chat.step(0, false);
  }

  update(dt: number, t: number): void {
    const drilling = duty('recruit', hourNow()) === 'work';
    for (const { root } of this.bodies) {
      root.visible = drilling;
      if (!drilling) root.userData.task = '';
    }
    if (!drilling) this.delay = 0;
    const clock = t - this.delay, phase = clock % ROUND;
    const resting = phase >= CYCLE;
    const lap = Math.floor(clock / ROUND) + (resting ? 1 : 0);
    const start = lap * ANGLES[BEATS.length];
    this.takeBreak(dt, drilling ? phase : 0, start);
    if (!drilling) return;
    let beat = 0, time = resting ? 0 : phase;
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
    const arc = STEPS[beat];
    const circle = start + ANGLES[beat] + around * arc;
    const [draw, recoil, parry, leanIn, leanOut] = FORMS[beat];
    windUp.set(draw[0], draw[1], draw[2]);
    follow.set(recoil[0], recoil[1], recoil[2]);
    cover.set(parry[0], parry[1], parry[2]);
    const early = ease(u / 0.17) * (1 - ease((u - 0.18) / 0.2));
    const release = ease((u - 0.58) / 0.13) * (1 - ease((u - 0.74) / 0.25));
    const roll = loaded + 0.42 * cut - 0.54 * release;
    for (let k = 0; k < 2; k++) {
      const body = this.bodies[k], doing = this.doing[k];
      body.root.userData.task = resting ? 'Catch breath' : k === 0 ? blue : red;
      body.root.userData.phase = u;
      const attacks = k === attacker;
      doing.roll = attacks ? leanIn * roll : leanOut * (fend + 0.45 * early);
      doing.nod = attacks ? 0.09 * loaded - 0.086 * cut : -0.125 * shock;
      doing.glance = (attacks ? side : -side) * (0.091 * early - 0.062 * release);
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
        doing.right!.lerp(windUp, loaded);
        doing.right!.x += 0.155 * cut;
        doing.right!.y += (high ? 0.23 : -0.04) * cut + 0.085 * shock + 0.32 * bait;
        doing.right!.z += 0.21 * cut + 0.14 * Math.abs(bait) - 0.085 * shock;
        doing.right!.lerp(follow, release * 0.8);
        doing.left!.y += loaded * (0.15 - leanIn) + 0.18 * release;
        doing.left!.x += 0.13 * cut + leanIn * loaded;
        doing.left!.z -= 0.15 * cut;
      } else {
        doing.left!.set(0.24 - 0.105 * fend, 1.14 + (high ? 0.2 : -0.039) * fend + 0.14 * bait, 0.31 + 0.116 * fend - 0.074 * shock);
        doing.left!.lerp(cover, early);
        doing.left!.x += leanOut * 0.78 * release;
        doing.right!.y += (high ? -0.09 : 0.15) * fend + (0.15 - leanOut) * release;
        doing.right!.x -= 0.11 * fend;
        doing.right!.z -= 0.09 * fend;
      }
      doing.look!.set(SPAR.at[0] - Math.sin(way) * out, 1.45, SPAR.at[1] - Math.cos(way) * out);
      this.chats[k].pose(dt, t + k * 1.3, doing, false);
      plant(body, true, attacks, u, forward, around, arc);
      plant(body, false, attacks, u, forward, around, arc);
      this.weapons[k].block(attacks ? 0.09 : 0.09 - 0.13 * fend - 0.21 * shock + leanOut * early);
    }
    this.weapons[attacker].strike(dt, this.weapons[1 - attacker].shield, loaded, cut, side, shock, beat === 8 ? 1 : beat === 9 ? -1 : 0, release);
    this.weapons[1 - attacker].strike(dt, this.weapons[attacker].shield, 0.24 * fend, 0, side, 0);
  }
}
