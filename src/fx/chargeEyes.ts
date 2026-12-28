// Bull Rush through his own eyes: the view drops in behind his lead shoulder, pounds with his strides and is thrown forward as he
// stops, and the air and the dust off the floor rush past its edges. All that a charge does was behind him or round his body, where
// the eyes don't see: he drifted at the foes with his weapon still. The shield and the weapon move in models/warrior.ts (`chargeInView`).
import { AdditiveBlending, Attribute, DoubleSide, Geometry, Mesh, UnlitMaterial, Vec3 } from '../engine/api/index.ts';
import { tunable } from '../core/tuning';
import { kickFov, liftView, rollView, tipView } from '../core/renderer';
import { G } from '../state';
import { rand } from '../util';
import { groundHeight } from '../world/ground';
import { addEffect } from './effects';
import { flash } from './lights';
import { col, particles } from './particles';

/** The view: sunk as he braces and as he runs (m), dropped at each footfall (m), rolled to each side with the strides (rad), tipped
 *  down (rad), widened (degrees), and thrown down (m) and forward (rad) at the stop, which settles over `settles` s. */
export const CHARGE_EYES = tunable('chargeEyes', {
  brace: 0.12, low: 0.12, pounds: 0.075, roll: 0.035, tip: 0.045, fov: 15, stop: 0.2, thrown: 0.12, settles: 0.13,
  /** the air: how many streaks in how long a stretch of it (m), how near his eyes and how far out they pass (m), how wide each is (a
   *  share of how far out), how fast it goes by past his own speed (m/s) and how bright */
  streaks: 26, length: 5, near: 1.1, out: 2.4, wide: 0.06, fast: 13, light: 0.15,
});

/** His view `t` s into the charge, which braces for `brace` s and then runs `run` s in `strides` strides. */
export function chargeView(t: number, brace: number, run: number, strides: number): void {
  const { low, pounds, roll, tip, fov, stop, thrown, settles } = CHARGE_EYES;
  if (t < brace) { liftView(-CHARGE_EYES.brace * t / brace); return; }
  const ran = (t - brace) / run;
  if (ran < 1) {
    const go = Math.min(1, (t - brace) / 0.06), beat = ran * strides;
    // (down onto each foot and up off it, over to the side that bears him)
    liftView(-(low + pounds * Math.cos(beat * Math.PI * 2)) * go);
    rollView(roll * Math.sin(beat * Math.PI) * go);
    tipView(tip * go);
    kickFov(fov);
    return;
  }
  const left = Math.exp(-(t - brace - run) / settles);
  if (left > 0.03) { liftView(-stop * left); tipView(thrown * left); }
}

/** The streaks in a length of air as geometry, along +z round the way he goes: each a strip facing in at him, bright along its
 *  middle and out at its ends and its sides. One length after another is drawn as he runs, so it holds two. */
function airGeometry(): Geometry {
  const { streaks, length, near, out, wide } = CHARGE_EYES, places: number[] = [], colours: number[] = [];
  for (let i = 0; i < streaks; i++) {
    // (to his two sides, broad and faint: thin bright ones over the sky read as rain)
    const round = (i % 2 ? Math.PI : 0) + rand(-0.55, 0.55), off = rand(near, out), half = wide * off * 0.5, long = rand(1.4, 2.8), at = rand(0, length), lit = rand(0.35, 1);
    const x = Math.cos(round) * off, y = Math.sin(round) * off, tx = -Math.sin(round) * half, ty = Math.cos(round) * half;
    for (const lap of [0, length]) {
      const z = at + lap;
      // (lit at its middle alone: lit to its sides, each was a sheet of paper going by)
      const rim = [[x, y, z - long / 2], [x - tx, y - ty, z], [x, y, z + long / 2], [x + tx, y + ty, z]];
      for (const [k, corner] of rim.entries()) {
        places.push(x, y, z, ...corner, ...rim[(k + 1) % 4]);
        colours.push(lit, lit * 0.88, lit * 0.7, 0, 0, 0, 0, 0, 0);
      }
    }
  }
  return new Geometry().setAttribute('position', new Attribute(new Float32Array(places), 3))
    .setAttribute('color', new Attribute(new Float32Array(colours), 3));
}

/** The air as a mesh, unlit. */
export function airStreaks(): Mesh<Geometry, UnlitMaterial> {
  const mesh = new Mesh(airGeometry(), new UnlitMaterial({
    vertexColors: true, transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false, side: DoubleSide,
  }));
  mesh.name = 'charge air';
  mesh.frustumCulled = false;
  return mesh;
}

/** The air streaming past his eyes along `way` while `running` says so, his eyes where `at` has them. */
export function airPast(at: () => Vec3, way: Vec3, running: () => boolean): void {
  const mesh = airStreaks(), { length, fast, light } = CHARGE_EYES;
  mesh.rotation.y = Math.atan2(way.x, way.z);
  G.scene.add(mesh);
  let clock = 0, shown = 0;
  addEffect({
    update(dt: number) {
      clock += dt;
      const on = running();
      shown = Math.max(0, Math.min(1, shown + dt * (on ? 14 : -9)));
      const eyes = at(), back = (clock * fast) % length;
      mesh.position.set(eyes.x - way.x * back, eyes.y, eyes.z - way.z * back);
      mesh.material.opacity = light * shown;
      // (he braces first: gone while he did, the air never showed)
      return on || shown > 0 || clock < 0.3;
    },
    dispose() {
      G.scene.remove(mesh);
      mesh.geometry.dispose();
      mesh.material.dispose();
    },
  }).update(0);
}

/** The shield driven into them, before his eyes: sparks and dust burst from between them, `at` his feet, out to the
 *  sides and up, going on at `speed` where he runs on (m/s: left where it burst, he was past it in two frames). (Two metres on: the engine fades and dims what's near the camera, and any nearer none of it showed.) */
export function shieldCrash(at: Vec3, way: Vec3, strong = 1, speed = 0): void {
  const y = groundHeight(at.x, at.z) + 1.35, x = at.x + way.x * 2.1, z = at.z + way.z * 2.1;
  for (let i = 0; i < 60 * strong; i++) {
    const round = rand(-0.3, Math.PI + 0.3), fast = rand(2.5, 9), from = rand(0.05, 0.6), out = Math.cos(round), up = Math.sin(round), on = speed + rand(-3, 2);
    particles.glow.spawn({
      // (from anywhere across the face of it: all from its rim, they were a ring of dots)
      x: x - way.z * out * from, y: y + up * from * 0.8, z: z + way.x * out * from,
      vx: -way.z * out * fast + way.x * on, vy: up * fast * 0.8, vz: way.x * out * fast + way.z * on,
      life: rand(0.15, 0.5), size: rand(0.03, 0.08) * (speed ? 1.3 : 1), sizeEnd: 0.015, color: col(0xffd9a0, 4), colorEnd: col(0xa03a08, 0.3), gravity: 9, drag: 1.6,
    });
  }
  // (its light on what's struck, from between them: without it nothing was seen to burn)
  const lit = new Vec3(x - way.x * 0.45, y + 0.4, z - way.z * 0.45), { time } = G;
  const goes = lit.clone();
  flash({
    color: 0xffb46a, intensity: 4.6 * Math.min(1.3, strong), distance: 4.5, life: 0.16,
    follow: () => goes.copy(lit).addScaledVector(way, speed * (G.time - time)),
  });
  particles.glow.spawn({ x, y: y + 0.2, z, vx: way.x * 14, vy: 0, vz: way.z * 14, life: 0.12, size: 1.5, sizeEnd: 0.4, color: col(0xffd9a0, 2), colorEnd: col(0xa03a08, 0.4) });
  for (let i = 0; i < 9; i++) {
    const round = Math.PI * (i + rand(0, 1)) / 9, out = Math.cos(round), up = Math.sin(round);
    particles.smoke.spawn({
      x: x - way.z * out * 0.4, y: y - 0.25 + up * 0.25, z: z + way.x * out * 0.4,
      vx: -way.z * out * 3.4 + way.x * (2.4 + speed), vy: up * 1.8, vz: way.x * out * 3.4 + way.z * (2.4 + speed),
      life: rand(0.35, 0.6), size: 0.35, sizeEnd: rand(0.9, 1.4), color: col(0x8a7a68), alpha: 0.42, drag: 3,
    });
  }
}

/** The dust and grit that comes up at his eyes' edges off the floor as he goes from `at` along `way`, now to one side, now to the
 *  other. (Few: this near his eyes each covers much of the view, and a phone pays for every one laid over another. With one to each
 *  side a frame, and his wake behind him too, they covered the picture twice over and Bull Rush cost a phone half as much again.) */
export function rushPastEyes(at: Vec3, way: Vec3): void {
  const floor = groundHeight(at.x, at.z);
  const side = Math.random() < 0.5 ? -1 : 1;
  const off = side * rand(1.2, 2.4), ahead = rand(2.6, 5);
  const x = at.x - way.z * off + way.x * ahead, z = at.z + way.x * off + way.z * ahead;
  particles.smoke.spawn({
    x, y: floor + rand(0.2, 0.9), z, vx: -way.x * 3 - way.z * side * 1.2, vy: rand(1.4, 3.4), vz: -way.z * 3 + way.x * side * 1.2,
    life: rand(0.3, 0.5), size: rand(0.6, 0.9), sizeEnd: rand(1.4, 2), color: col(0x75665a), alpha: 0.36, drag: 1.5,
  });
  for (let i = 0; i < 2; i++) particles.smoke.spawn({
    x: x + rand(-0.4, 0.4), y: floor + 0.05, z: z + rand(-0.4, 0.4), vx: -way.x * 2 - way.z * side, vy: rand(4, 7), vz: -way.z * 2 + way.x * side,
    life: rand(0.5, 0.8), size: rand(0.04, 0.09), sizeEnd: 0.04, color: col(0x8a7a68), alpha: 0.95, gravity: 13, drag: 0.4,
  });
}
