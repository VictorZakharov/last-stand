// A cutscene's camera between and along its shots (round 28, Kenneth: every Trials cutscene "smooth throughout",
// "positions and look targets on smooth curves... damped look target", "no snap on a cut within a scene: hard cuts
// only through a fade", the glide in from the player's view and out to it "continuous, no pop"). A scene says where
// each shot wants the camera every frame (`follow`); the camera follows that on two critically damped springs, one
// after the other, so its speed and its acceleration both change smoothly however the wanted place moves (one
// spring's acceleration jumps with every jump of what it follows). A cut to a shot near the last is glided across;
// one further off is taken through a short dip to black, the camera put on the new shot at the dark. It begins where
// the player's own view is, the first shot glided onto more slowly. `lab trialcam` reads every frame of each.
import { Vec3 } from '../engine/api';
import { G } from '../state';
import { darkenFrame, stageCamera, type Shot } from '../core/renderer';

/** `lab trialcam --canary`'s: the cuts snapped as they were before round 28 */
export const SCENE_CAMERA = { snap: false };

/** How the camera follows (each spring's rate, 1/s: its place's, its look's, its lens's; slower as it glides onto
 *  the first shot from the player's own view, eased up to these over `inFor` s, or over `inForFar` when glided
 *  onto however far: over 2.4 s the way down's glide reached 10.7 m/s), a cut's dip (s down to black and back up),
 *  and how near a shot must be to the last to be glided across (m, and the way it looks, degrees; the first
 *  shot from the player's view further, `into`). */
export const FOLLOW = {
  place: 4.5, look: 5, lens: 4, inPlace: 1.25, inLook: 1.8, inFor: 2.4, inForFar: 4.5,
  dip: { down: 0.16, up: 0.34 }, across: { m: 1.8, deg: 20 }, into: { m: 6, deg: 60 },
};

/** A point followed on two critically damped springs, one after the other (each stepped exactly over its frame). */
class Follower {
  readonly at = new Vec3();
  private readonly mid = new Vec3();
  private readonly midSpeed = new Vec3();
  private readonly speed = new Vec3();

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

/** A dip through black under way: how long it has run (s), whether the camera is on the new shot yet. */
interface Dip { t: number; cut: boolean }

/** One scene's camera. */
export class SceneCamera {
  /** the shot handed to the views (`stageCamera`), set by the springs every frame */
  readonly staged: Shot = { pos: new Vec3(), look: new Vec3(), fov: 50, glide: Infinity };
  private readonly place = new Follower();
  private readonly look = new Follower();
  private lens = 50;
  private lensSpeed = 0;
  private shot = -1;
  private began = 0;
  private dip: Dip | null = null;
  private readonly held = { pos: new Vec3(), look: new Vec3(), fov: 50 };
  private darkened = false;
  private shown = -1;
  private glideIn = false;
  private inFor = FOLLOW.inFor;

  /** The shot the camera shows (a dip's old one till its black): what a harness judges the frame by. */
  get showing(): number {
    return this.shown;
  }

  /** Begun where the player's own view is, the camera the scene's from now (`glide`: onto its first shot by a glide
   *  however far, never a dip: the way to the Trial, where the black is the way's own). */
  begin(glide = false): void {
    this.glideIn = glide;
    this.inFor = glide ? FOLLOW.inForFar : FOLLOW.inFor;
    this.shown = -1;
    const cam = G.camera;
    const ahead = new Vec3(0, 0, -1).applyQuaternion(cam.quaternion).multiplyScalar(8).add(cam.position);
    this.place.set(cam.position);
    this.look.set(ahead);
    this.lens = cam.fov;
    this.lensSpeed = 0;
    this.shot = -1;
    this.began = G.time;
    this.dip = null;
    this.copyOut();
    stageCamera(this.staged, true);
  }

  /** A frame of shot `k`, which wants the camera at `pos` looking at `look` through `fov`. `under` is how dark the
   *  scene itself wants the frame (a fade of its own), which a dip darkens further. */
  follow(k: number, pos: Vec3, look: Vec3, fov: number, dt: number, under = 0): void {
    if (k !== this.shot) this.cutTo(k, pos, look);
    let dark = 0;
    if (this.dip) dark = this.dipped(pos, look, fov, dt);
    if (!this.dip || this.dip.cut) {
      this.held.pos.copy(pos);
      this.held.look.copy(look);
      this.held.fov = fov;
    }
    const settled = smooth((G.time - this.began) / this.inFor);
    this.place.step(this.held.pos, FOLLOW.inPlace + (FOLLOW.place - FOLLOW.inPlace) * settled, dt);
    this.look.step(this.held.look, FOLLOW.inLook + (FOLLOW.look - FOLLOW.inLook) * settled, dt);
    this.lensStep(this.held.fov, dt);
    this.copyOut();
    stageCamera(this.staged);
    const shade = Math.max(under, dark);
    if (shade > 0 || this.darkened) darkenFrame(shade);
    this.darkened = shade > 0;
  }

  /** Shot `k` put on at once, no spring and no dip: a harness's held clock (`holdWake`), which jumps between
   *  moments of the scene as no play does. */
  put(k: number, pos: Vec3, look: Vec3, fov: number, under = 0): void {
    this.shot = k;
    this.shown = k;
    this.dip = null;
    this.place.set(pos);
    this.look.set(look);
    this.lens = fov;
    this.lensSpeed = 0;
    this.held.pos.copy(pos);
    this.held.look.copy(look);
    this.held.fov = fov;
    this.copyOut();
    stageCamera(this.staged);
    // (a dip's dark let go: a harness held the clock mid-dip, and the chamber's held shots stood near black)
    if (under > 0 || this.darkened) darkenFrame(under);
    this.darkened = under > 0;
  }

  /** The scene's end: the views given back by a glide over at least `back` s. */
  end(back: number): void {
    if (this.darkened) darkenFrame(0);
    this.darkened = false;
    this.dip = null;
    stageCamera(null, false, back, true);
  }

  /** A new shot: snapped to (the canary's), glided across when it's near, else a dip begun. */
  private cutTo(k: number, pos: Vec3, look: Vec3): void {
    const first = this.shot < 0;
    this.shot = k;
    if (SCENE_CAMERA.snap) {
      this.shown = k;
      this.place.set(pos);
      this.look.set(look);
      return;
    }
    if (first && this.glideIn) {
      this.shown = k;
      return;
    }
    const was = this.look.at.clone().sub(this.place.at).normalize();
    const will = look.clone().sub(pos).normalize();
    const turn = Math.acos(Math.min(1, Math.max(-1, was.dot(will)))) * 180 / Math.PI;
    const across = first ? FOLLOW.into : FOLLOW.across;
    if (this.place.at.distanceTo(pos) <= across.m && turn <= across.deg) {
      this.shown = k;
      return;
    }
    this.dip = { t: 0, cut: false };
  }

  /** A frame of the dip: the old shot held while it darkens, the new one taken at the dark. Its darkness. */
  private dipped(pos: Vec3, look: Vec3, fov: number, dt: number): number {
    const dip = this.dip!;
    dip.t += dt;
    const { down, up } = FOLLOW.dip;
    if (!dip.cut && dip.t >= down) {
      dip.cut = true;
      this.shown = this.shot;
      this.place.set(pos);
      this.look.set(look);
      this.lens = fov;
      this.lensSpeed = 0;
    }
    if (dip.t >= down + up) this.dip = null;
    return dip.t < down ? smooth(dip.t / down) : 1 - smooth((dip.t - down) / up);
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
