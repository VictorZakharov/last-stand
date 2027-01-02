import { Vec3 } from '../engine/api';
import { SET_OUT, WAGON_LINES, wagonLine } from '../data/wagonSpeech';
import { PARKED, roadX } from '../data/wagon';
import { wagonVoice } from '../audio/wagon';
import { wagonCaption } from '../ui/wagon';
import type { EscortThanks } from '../world/castle/bayQueue';
import type { WagonStage } from '../world/castle/wagonStage';
import { odoGreeting } from '../world/odoWalkHome';
import { clamp, smooth } from '../util';
import { town } from './highroad';
import type { SceneCamera } from './sceneCamera';

export { PARKED };
const axle = roadX(PARKED);
const first = odoGreeting(0);
const waiting = { x: axle + first.x, z: PARKED + first.z };
const farewell = WAGON_LINES.find(line => line.take === 'leave2')!.end;
const ease = (s: number, a: number, b: number) => smooth(clamp((s - a) / (b - a), 0, 1));

// Stand on the first mark before the player or the camera reaches the arch.
export function waitByCart(stage: WagonStage, hero: Vec3, dt: number, fresh = false) {
  const { x, z } = waiting;
  const look = Math.atan2(hero.x - town.x - x, hero.z - town.z - z);
  stage.greeter(x, z, first.yaw, dt, -1, undefined, 0, look - first.yaw);
  stage.drive(PARKED, dt, 0, waiting, fresh);
}

/** The three people stand in a triangle clear of the shafts. All blocking
 * is relative to the parked cart. The camera and the player use town space. */
export class WagonOpening {
  time = -1;
  private approach = 0;
  get revealed() { return this.approach >= 1.95; }
  readonly cue: EscortThanks = { opening: true, elapsed: 0, hero: { x: 0, z: 0 } };
  private eye = new Vec3();
  private aim = new Vec3();

  meet(stage: WagonStage, camera: SceneCamera, hero: Vec3, dt: number) {
    const s = this.time, line = wagonLine(s);
    if (s < 0) {
      waitByCart(stage, hero, dt);
      // Let the player's walk continue under the fade. Cut at full black,
      // then reveal the party before Odo speaks, even on a short approach.
      const cut = 0.5;
      this.approach += dt;
      if (this.approach < cut) {
        camera.shade(ease(this.approach, 0, cut));
        return;
      }
      const x = axle + town.x, z = PARKED + town.z;
      camera.follow(9, this.eye.set(x - 2.08, 3.42, z - 5.04),
        this.aim.set((x + hero.x) / 2 + 0.58, 0.84, (z + hero.z) / 2 - 0.9), 60, dt,
        1 - ease(this.approach, cut, 1.95));
      return;
    }
    const seconds = line ? s - line.at : 0;
    wagonCaption(line?.text, line?.voice);
    wagonVoice(line?.take, seconds);
    const step = odoGreeting(s);
    const x = axle + step.x, z = PARKED + step.z;
    const hx = hero.x - town.x, hz = hero.z - town.z;
    const host = s > 3 && s < 6.28 || s > 17.2 && s < 19.1;
    const yaw = step.yaw;
    const look = Math.atan2((host ? axle + 1.41 : hx) - x, (host ? PARKED - 1.76 : hz) - z);
    if (s >= farewell + 0.09) stage.greeter.leave(town);
    else stage.greeter(x, z, yaw, dt, s, line?.voice === 'Odo' ? line.take : undefined, seconds, look - yaw);
    this.cue.elapsed = s;
    this.cue.toLead = line?.take === 'easy';
    this.cue.hero.x = host ? x : hx;
    this.cue.hero.z = host ? z : hz;
    stage.conversation(this.cue);
    if (s >= SET_OUT) return;
    const shot = (id: number, ex: number, ey: number, ez: number, ax: number, ay: number, az: number, lens: number) => {
      const px = axle + town.x, pz = PARKED + town.z;
      camera.follow(id, this.eye.set(px + ex, ey, pz + ez), this.aim.set(px + ax, ay, pz + az), lens, dt);
    };
    if (s < 1.6) shot(10, -2.6, 3.89, -5.82, 0.51, 0.64, -2.46, 54);
    else if (s < 3.58) shot(11, 2.11, 1.66, -2.56, -0.04, 1.47, -2.91, 40);
    else if (s < 7.43) shot(12, 0.4 + 0.42 * ease(s, 3.58, 6.95), 1.65, -4.11, 1.4, 1.48, -1.76, 37);
    else if (s < 10.24) shot(13, 4.48, 2.59, -0.94, 0, 0.86, -1.08, 48);
    else if (s < 13.32) shot(14, 1.2, 1.79, -5.31, 0.76, 1.38, -2.21, 46);
    else if (s < 15.86) shot(15, 1.59, 1.61, -3.54, 1.4, 1.51, -1.76, 37);
    else if (s < 17.24) camera.follow(18, this.eye.set(hero.x - 1.29, 1.59, hero.z + 0.94),
      this.aim.set(hero.x, 1.48, hero.z), 38, dt);
    else shot(16, 2.26, 1.76, -2.18, 0.04, 1.44, -2.91, 42);
  }
}
