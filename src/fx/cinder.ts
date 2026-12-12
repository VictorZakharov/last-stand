// The fire staff's orb and its burst (Cinderburst, #402; from play: "now fire staff is not fancy, it needs to match
// lightning in effect quality").
// - The orb: a white-hot core inside a turning shell of flame and a tapering wake, shedding embers
//   that fall behind it and a wake of dark fire under its bright trail.
// - The burst: a pop of white-hot light at the strike and billows of flame rolling out of it, flames racing out
//   over the floor, embers thrown high and falling, the floor cracked and glowing, and fire left burning over the
//   blast's whole area for a second or so, dying from its edge in. It stays long enough to be seen, and eases out:
//   nothing of it blinks.
// Additive meshes of the kit's plain glow material (the same program as a shockwave's) and the particle pools:
// nothing new to compile.
import { streams, trailBehind } from './mageStreams';
import { G } from '../state';
import { Mesh, Vec3 } from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import { additive } from '../core/materials';
import { addEffect, shockwave, crackDecal } from './effects';
import { scorchMark } from './marks';
import { particles, col, smokePuff, debris } from './particles';
import { rand } from '../util';
import type { Effect } from '../types';

const ball = shapes.icosahedron(1, 1);
const WHITE_HOT = 0xfff0c0;

/** The orb in flight: its mesh (the projectile's own, sized here), what turns it each frame, and its end. */
export interface CinderOrb {
  mesh: Mesh;
  tick(pos: Vec3, vel: Vec3, dt: number): void;
  dispose(): void;
}

/** the orb's core's radius (m), and its shells' as multiples of it */
const ORB = { core: 0.155, inner: 1.16, outer: 1 };

export function cinderOrb(color: number, colorEnd: number): CinderOrb {
  const coreMat = additive(WHITE_HOT, 2.35);
  coreMat.depthWrite = false;
  const mesh = new Mesh(ball, coreMat);
  mesh.scale.setScalar(ORB.core);
  const inner = streams('corona', 0.91), outer = streams('flame', 0.88);
  inner.name = 'Cinder core';
  mesh.add(inner, outer);
  const ember = col(color, 3), emberEnd = col(colorEnd, 0.6), wake = col(colorEnd, 1.4), wakeEnd = col(0x501000, 0.3);
  let t = rand(0, 10);
  return {
    mesh,
    tick(pos, vel, dt) {
      t += dt;
      trailBehind(outer, vel);
      inner.quaternion.copy(outer.quaternion);
      inner.rotateY(-t * 7.8);
      outer.rotateY(t * 4.6);
      inner.scale.setScalar(ORB.inner * (1 + 0.12 * Math.sin(t * 17)));
      outer.scale.setScalar(ORB.outer * (1 + 0.16 * Math.sin(t * 11 + 1.3)));
      // embers shed behind it, falling away; and a wake of darker fire, slower to die than its trail
      const want = 70 * dt, n = Math.floor(want) + (Math.random() < want % 1 ? 1 : 0);
      for (let i = 0; i < n; i++) {
        particles.glow.spawn({
          x: pos.x + rand(-0.23, 0.23), y: pos.y + rand(-0.23, 0.23), z: pos.z + rand(-0.23, 0.23),
          vx: -vel.x * 0.28 + rand(-1.2, 1.2), vy: rand(0.2, 1.8), vz: -vel.z * 0.28 + rand(-1.2, 1.2),
          life: rand(0.35, 0.8), size: rand(0.05, 0.11), sizeEnd: 0.01, color: ember, colorEnd: emberEnd, drag: 1.2, gravity: 5,
        });
      }
      const wakes = 26 * dt, m = Math.floor(wakes) + (Math.random() < wakes % 1 ? 1 : 0);
      for (let i = 0; i < m; i++) {
        particles.glow.spawn({
          x: pos.x, y: pos.y, z: pos.z, vx: rand(-0.3, 0.3), vy: rand(0.2, 0.7), vz: rand(-0.3, 0.3),
          life: rand(0.5, 0.9), size: rand(0.18, 0.32), sizeEnd: 0.05, color: wake, colorEnd: wakeEnd, drag: 2, gravity: -0.6,
        });
      }
    },
    dispose() {
      coreMat.dispose(); inner.material.dispose(); outer.material.dispose();
    },
  };
}

/** how long the fire the burst leaves on the floor burns (s) */
const BLAST = { burns: 1.3 };

/** The orb bursting at `at`, over `radius`. */
export function cinderBlast(at: Vec3, radius: number, color: number, colorEnd: number): Effect {
  const floor = new Vec3(at.x, 0, at.z);
  // The pressure front races over the floor. The second, hotter plume
  // stays over the strike and pulls clear of the ground as the blast cools.
  const front = streams('flare', 0), plume = streams('flare', 0);
  const turn = rand(0, Math.PI * 2);
  front.position.copy(floor);
  plume.position.copy(at);
  G.scene.add(front, plume);
  let age = 0;
  addEffect({
    update(dt) {
      age += dt;
      const u = Math.min(1, age / 0.56), v = Math.min(1, age / 0.86);
      const rush = 1 - (1 - u) ** 5, rise = 1 - (1 - v) ** 3;
      front.rotation.y = turn + u * 0.32;
      front.scale.set(radius * rush, radius * (0.15 + 0.52 * u), radius * rush);
      front.position.y = 0.04 + u * u * 0.28;
      front.material.opacity = 0.97 * rush * (1 - u * u);
      front.visible = u < 1;
      plume.rotation.y = turn + 1.7 - v * 0.57;
      plume.scale.set(radius * rise * 0.69, radius * (0.24 + 0.77 * rise), radius * rise * 0.69);
      plume.position.y = at.y * 0.25 + 0.74 * v * v;
      plume.material.opacity = 1.12 * Math.min(1, v * 9) * (1 - v) ** 1.6;
      return v < 1;
    },
    dispose() {
      G.scene.remove(front, plume);
      front.material.dispose();
      plume.material.dispose();
    },
  });
  // the flash: a pop of white-hot light at the strike, gone in a moment (a sphere swelling out of it read as a pale
  // bubble over the blast, as the shell of flame after it read as a dome: nothing here has a hard edge)
  const pop = col(WHITE_HOT, 2.4), popEnd = col(color, 0.8);
  for (let i = 0; i < 9; i++) {
    particles.glow.spawn({
      x: at.x + rand(-0.15, 0.15), y: at.y + rand(0, 0.3), z: at.z + rand(-0.15, 0.15),
      vx: rand(-1.5, 1.5), vy: rand(0, 2), vz: rand(-1.5, 1.5),
      life: rand(0.12, 0.2), size: rand(0.7, 1.1), sizeEnd: 0.25, color: pop, colorEnd: popEnd, drag: 4, gravity: 0,
    });
  }
  // the ball of flame after the flash: billows rolling out and up from the strike (a shell of flame as a mesh, its
  // few flat faces read as a yellow glass dome over the blast, through the eyes above all)
  const billow = col(color, 1.25), billowEnd = col(colorEnd, 0.35);
  for (let i = 0; i < 34; i++) {
    const a = Math.random() * Math.PI * 2, up = rand(0.04, 1), out = Math.sqrt(1 - Math.min(1, up * up)) * radius * rand(1.2, 2.6);
    particles.glow.spawn({
      x: at.x, y: at.y + 0.1, z: at.z, vx: Math.cos(a) * out, vy: up * radius * 1.6 + 0.6, vz: Math.sin(a) * out,
      life: rand(0.35, 0.6), size: rand(0.32, 0.56), sizeEnd: 0.14, color: billow, colorEnd: billowEnd, drag: 3.5, gravity: -1,
    });
  }
  // the pressure wave over the floor, the cracks and the scorch under them
  shockwave(floor, { color, intensity: 0.94, from: 0.3, to: radius, life: 0.29, thickness: 0.16 });
  crackDecal(floor, { size: radius * 1.5, color: colorEnd, intensity: 2.2, life: 2.6 });
  scorchMark(floor, { size: radius * 2.2, life: 7, opacity: 0.75 });
  debris(floor, { count: 8, speed: 5, size: 0.12 });
  smokePuff(at, { count: 6, color: 0x241812, alpha: 0.4, size: 1, sizeEnd: 3, life: 1.8, rise: 1.4 });
  // embers thrown up and out, falling back
  const ember = col(color, 3), emberEnd = col(colorEnd, 0.5);
  for (let i = 0; i < 46; i++) {
    const a = Math.random() * Math.PI * 2, out = rand(2, 7);
    particles.glow.spawn({
      x: at.x, y: at.y + 0.1, z: at.z, vx: Math.cos(a) * out, vy: rand(3, 8), vz: Math.sin(a) * out,
      life: rand(0.6, 1.2), size: rand(0.06, 0.13), sizeEnd: 0.01, color: ember, colorEnd: emberEnd, drag: 0.8, gravity: 11,
    });
  }
  const lick = col(color, 1.7), lickEnd = col(colorEnd, 0.4);
  let t = 0;
  return addEffect({
    update(dt: number) {
      t += dt;
      // fire left on the floor over the blast's area, dying from its edge in
      const left = Math.max(0, 1 - t / BLAST.burns);
      const want = 110 * left * left * dt * Math.min(2, radius / 2.5), n = Math.floor(want) + (Math.random() < want % 1 ? 1 : 0);
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2, r = radius * 0.85 * Math.sqrt(Math.random()) * (0.35 + 0.65 * left);
        particles.glow.spawn({
          x: at.x + Math.cos(a) * r, y: rand(0.05, 0.3), z: at.z + Math.sin(a) * r,
          vx: rand(-0.3, 0.3), vy: rand(1.4, 3.2), vz: rand(-0.3, 0.3),
          life: rand(0.3, 0.6), size: rand(0.2, 0.42), sizeEnd: 0.03, color: lick, colorEnd: lickEnd, drag: 1, gravity: -1.5,
        });
      }
      return t < BLAST.burns;
    },
  });
}
