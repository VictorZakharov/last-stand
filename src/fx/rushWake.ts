// The wake of a dash (Bloodrush): blood-red ribbons torn off him as he goes, hanging along the way he came. A trail on the ground
// alone was never seen: the camera chases him, so what he leaves behind slides off the foot of the screen, and a soft light there
// was a red blob. The ribbons begin at his body, where the eye is.
import { Vec3, type Node } from '../engine/api/index.ts';
import { tunable } from '../core/tuning';
import { G } from '../state';
import { TAU } from '../util';
import type { Player } from '../entities/player';
import type { Joints } from '../entities/models/rig';
import { crimsonGlow } from './crimsonArrow';
import { addEffect } from './effects';
import { lightStrip } from './lightStrip';

/** how wide a ribbon is (m), how long it hangs once he has stopped (s), how bright, and how far it ripples to each side (m) over
 *  how long a wave (m): dead straight they were beams of light */
const WAKE = tunable('rushWake', { wide: 0.2, hangs: 0.45, light: 0.6, ripples: 0.09, wave: 3.2 });
/** how many frames' places each runs through, the points its curve is drawn by between two of them, and how many places to each side
 *  a place is evened over: he goes half a metre a frame, his arms and knees swinging, and joined as they were they were lightning */
const FRAMES = 20, FINE = 4, EVENED = 2;
const POINTS = (FRAMES - 1) * FINE + 1;
/** what each is torn off, and its share of the width. (At a standing man's heights they hung beside him: he runs bent low.) */
const FROM: readonly (readonly [joint: keyof Joints, share: number])[] = [
  ['shoulderL', 1], ['shoulderR', 1], ['handL', 0.7], ['handR', 0.7], ['kneeL', 0.5], ['kneeR', 0.5],
];

/** The ribbons behind `player` as he goes along `dir`, for as long as `runs` says so, then going out over `hangs` s. */
export function rushWake(player: Player, dir: Vec3, runs: () => boolean, hangs = WAKE.hangs): void {
  const joints = player.model.joints;
  if (!joints) return;
  const begun = player.pos.clone();
  const place = (which: number, to: Vec3): Vec3 => (joints[FROM[which][0]] as Node).getWorldPosition(to);
  const paths = FROM.map((_, which) => Array.from({ length: FRAMES }, () => place(which, new Vec3())));
  const even = Array.from({ length: FRAMES }, () => new Vec3()), curve = Array.from({ length: POINTS }, () => new Vec3());
  /** how many places he has been in since: the rest lie heaped where he began, and drawn they were a star there */
  let been = 1;
  /** `path` as one curve through its places evened, rippling along the way he went. */
  const curved = (path: Vec3[], which: number): Vec3[] => {
    for (const [i, to] of even.entries()) {
      // (fewer near its ends: its first place is his own body)
      const over = Math.max(0, Math.min(EVENED, i, been - 1 - i));
      to.set(0, 0, 0);
      for (let k = i - over; k <= i + over; k++) to.addScaledVector(path[k], 1 / (2 * over + 1));
    }
    for (const [i, to] of curve.entries()) {
      const on = i / (POINTS - 1) * (been - 1), at = Math.min(been - 2, Math.floor(on)), t = on - at;
      const [a, b, c, d] = [even[Math.max(0, at - 1)], even[at], even[at + 1], even[Math.min(been - 1, at + 2)]];
      // (Catmull-Rom's shares)
      to.set(0, 0, 0).addScaledVector(a, t * (t * (2 - t) - 1) / 2).addScaledVector(b, (t * t * (3 * t - 5) + 2) / 2)
        .addScaledVector(c, t * (t * (4 - 3 * t) + 1) / 2).addScaledVector(d, t * t * (t - 1) / 2);
      const along = (to.x - begun.x) * dir.x + (to.z - begun.z) * dir.z, turn = along / WAKE.wave * TAU + which * 2.1;
      const loose = WAKE.ripples * Math.min(1, on / 3), aside = Math.sin(turn) * loose;
      to.set(to.x + dir.z * aside, to.y + Math.cos(turn * 0.8) * loose, to.z - dir.x * aside);
    }
    return curve;
  };
  const strip = lightStrip('rush wake', POINTS, FROM.length, true, crimsonGlow());
  G.scene.add(strip.mesh);
  let over = 0;
  addEffect({
    update(dt: number) {
      if (over === 0 && runs()) {
        for (const [which, path] of paths.entries()) path.unshift(place(which, path.pop()!));
        been = Math.min(FRAMES, been + 1);
      } else over += dt;
      const left = Math.max(0, 1 - over / hangs);
      // (behind his own eyes there is nothing of it to see)
      strip.mesh.visible = !player.eyes && been > 1;
      strip.mat.opacity = left * WAKE.light;
      if (been > 1) for (const [which, path] of paths.entries()) strip.lay(curved(path, which), which, WAKE.wide * FROM[which][1] * (0.4 + 0.6 * left), 0);
      return left > 0;
    },
    dispose: strip.dispose,
  }).update(0);
}

/** One of them, for the loading screen's warm-up. */
export function rushWakeSample() {
  const strip = lightStrip('rush wake', POINTS, 1, true, crimsonGlow());
  strip.mesh.visible = true;
  return strip.mesh;
}
