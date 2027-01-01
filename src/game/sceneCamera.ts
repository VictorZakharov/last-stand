// Reset the eye, aim and lens together at every edit. Springs smooth motion within each shot
// without sending the camera through the scenery on the way to the next one.
import { Vec3 } from '../engine/api';
import { G } from '../state';
import { darkenFrame, eyesInGlide, stageCamera, viewMode, type Shot } from '../core/renderer';

/** Serial of deliberate cuts for frame-by-frame camera measurements. */
export let sceneCut = 0;

export const FOLLOW = {
  place: 4.5, look: 5, lens: 4, inPlace: 1.25, inLook: 1.8, inFor: 2.4, inForFar: 4.5,
};

/** A point followed on two critically damped springs, one after the other (each stepped exactly over its frame). */
class Follower {
  readonly at = new Vec3();
  private readonly mid = new Vec3();
  private readonly midSpeed = new Vec3();
  private readonly speed = new Vec3();

  translate(dx: number, dz: number) {
    for (const v of [this.at, this.mid]) {
      v.x += dx;
      v.z += dz;
    }
  }

  /** put at `at`, still */
  set(at: Vec3): void {
    this.at.copy(at);
    this.mid.copy(at);
    this.midSpeed.set(0, 0, 0);
    this.speed.set(0, 0, 0);
  }

  /** a frame of `dt` toward `target`, each spring at `rate` */
  step(target: Vec3, rate: number, dt: number): void {
    springStep(this.mid, this.midSpeed, target, rate, dt);
    springStep(this.at, this.speed, this.mid, rate, dt);
  }
}

const _off = new Vec3();
/** A critically damped spring at `rate` stepped `dt` toward `target`: `at` and `speed` moved on in place. */
function springStep(at: Vec3, speed: Vec3, target: Vec3, rate: number, dt: number): void {
  const fade = Math.exp(-rate * dt);
  _off.copy(at).sub(target);
  // (y = (y0 + (v0 + w y0) t) e^-wt, v = (v0 - w (v0 + w y0) t) e^-wt)
  const lead = speed.clone().addScaledVector(_off, rate);
  at.copy(target).add(_off.addScaledVector(lead, dt).multiplyScalar(fade));
  speed.sub(lead.multiplyScalar(rate * dt)).multiplyScalar(fade);
}

/** smooth 0 to 1 over [0, 1] */
const smooth = (t: number): number => {
  const u = Math.min(1, Math.max(0, t));
  return u * u * (3 - 2 * u);
};

/** One scene's camera. */
export class SceneCamera {
  /** Every shot shows the whole hero, including direct cuts under black that never call begin. */
  readonly staged: Shot = { pos: new Vec3(), look: new Vec3(), fov: 50, glide: Infinity, worldArms: true };
  private readonly place = new Follower();
  private readonly look = new Follower();
  private lens = 50;
  private lensSpeed = 0;
  private shot = -1;
  private began = 0;
  private darkened = false;
  private glideIn = false;
  private inFor = FOLLOW.inFor;

  get showing(): number {
    return this.shot;
  }

  /** The continuous journey into the stone starts with a glide from the player's view. */
  begin(glide = false): void {
    this.began = G.time;
    // Cut straight to the first shot from the eyes. Gliding out would start inside the hero's head.
    if (viewMode() === 'first' || eyesInGlide()) return;
    this.glideIn = glide;
    this.inFor = glide ? FOLLOW.inForFar : FOLLOW.inFor;
    const cam = G.camera;
    const ahead = new Vec3(0, 0, -1).applyQuaternion(cam.quaternion).multiplyScalar(8).add(cam.position);
    this.place.set(cam.position);
    this.look.set(ahead);
    this.lens = cam.fov;
    this.lensSpeed = 0;
    this.shot = -1;
    this.copyOut();
    stageCamera(this.staged, true);
  }

  /** Keep the shot and both spring velocities across an outdoor origin shift. */
  translate(dx: number, dz: number) {
    this.place.translate(dx, dz);
    this.look.translate(dx, dz);
    this.copyOut();
  }

  /** Follow motion within the shot. Only a scene's own travel transition can darken the frame. */
  follow(k: number, pos: Vec3, look: Vec3, fov: number, dt: number, under = 0): void {
    if (k !== this.shot) {
      if (this.shot >= 0 || !this.glideIn) {
        this.put(k, pos, look, fov, under);
        return;
      }
      this.shot = k;
    }
    const settled = smooth((G.time - this.began) / this.inFor);
    this.place.step(pos, FOLLOW.inPlace + (FOLLOW.place - FOLLOW.inPlace) * settled, dt);
    this.look.step(look, FOLLOW.inLook + (FOLLOW.look - FOLLOW.inLook) * settled, dt);
    this.lensStep(fov, dt);
    this.publish(under);
  }

  /** Cut to shot k, also used when a harness holds a scene at a particular time. */
  put(k: number, pos: Vec3, look: Vec3, fov: number, under = 0): void {
    if (this.shot !== k) sceneCut++;
    this.shot = k;
    this.place.set(pos);
    this.look.set(look);
    this.lens = fov;
    this.lensSpeed = 0;
    this.publish(under);
  }

  private publish(under: number): void {
    this.copyOut();
    stageCamera(this.staged);
    this.shade(under);
  }

  /** The live view can fade out before we stage the first shot, including from first person. */
  shade(under: number): void {
    if (under > 0 || this.darkened) darkenFrame(under);
    this.darkened = under > 0;
  }

  /** Give the views back over at least `back` s. */
  end(back: number): void {
    if (this.darkened) darkenFrame(0);
    this.darkened = false;
    stageCamera(null, false, back, true);
  }

  /** the lens on a spring of its own */
  private lensStep(fov: number, dt: number): void {
    const rate = FOLLOW.lens, fade = Math.exp(-rate * dt), off = this.lens - fov;
    const lead = this.lensSpeed + rate * off;
    this.lens = fov + (off + lead * dt) * fade;
    this.lensSpeed = (this.lensSpeed - rate * lead * dt) * fade;
  }

  /** the springs' places into the staged shot */
  private copyOut(): void {
    this.staged.pos.copy(this.place.at);
    this.staged.look.copy(this.look.at);
    this.staged.fov = this.lens;
  }
}
