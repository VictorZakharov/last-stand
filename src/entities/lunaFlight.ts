// What her gusts, swoops and poison dust look like on every game. The wind is seen by what it carries: dust off the
// floor, leaves and her own scales. Nothing here hurts: the fight (bosses/lunaveil.ts) judges each by the same numbers.
import { additive } from '../core/effectGlow';
import { addShake } from '../core/renderer';
import { DUST, GUST, SWOOP } from '../data/foes/lunaveil';
import { floats, Geometry, Mesh, type UnlitMaterial, Vec3 } from '../engine/api/index.ts';
import { addEffect, groundFlash } from '../fx/effects';
import { col, particles } from '../fx/particles';
import { G } from '../state';
import { TAU } from '../util';
import { groundHeight } from '../world/ground';
import type { Enemy } from './enemy';
import { dustPatch, lunaSilk } from './lunaSilk';
import { DUST_TIME } from './lunaPowder';
import { flown } from './lunaWind';

const PEARL = 0xf4f0ff, TEAL = 0x7ff2e2, VIOLET = 0xb49bff;
/** what the wind lifts off the Thornwood's floor: its dust and its leaves */
const EARTH = 0x8a8294, LEAF = [0x6a4a24, 0x4d5a2a, 0x7a5a30] as const;
/** her wings' height as she hovers (m) */
const WINGS = 2.3;

const spread = (most: number): number => (Math.random() * 2 - 1) * most;
const clamp01 = (k: number): number => Math.max(0, Math.min(1, k));

/** Silk of its own colours, shown at `opacity`. */
function silk(opacity: number): UnlitMaterial {
  const material = additive(0xffffff, 1, opacity);
  material.vertexColors = true;
  return material;
}

/** A puff of dust carried along at (`vx`, `vz`), swelling and settling. */
function blown(x: number, y: number, z: number, vx: number, vz: number, color: number, size: number, alpha: number, life: number): void {
  particles.smoke.spawn({
    x, y, z, vx, vy: 0.5 + Math.random() * 0.6, vz, life: life * (0.7 + 0.6 * Math.random()), color: col(color),
    size, sizeEnd: size * 2.4, alpha, drag: 1.6,
  });
}

/** One of her scales carried along so. */
function scale(x: number, y: number, z: number, vx: number, vz: number, color: number, life = 0.8): void {
  particles.glow.spawn({
    x, y, z, vx, vy: 0.4 + spread(0.7), vz, life: life * (0.7 + 0.6 * Math.random()), color: col(color, 1.4),
    colorEnd: col(VIOLET, 0.25), size: 0.12 + 0.1 * Math.random(), sizeEnd: 0, gravity: 1.2, drag: 1.4,
  });
}

/** the fan's rows along it and its columns across */
const ROWS = 24, COLUMNS = 14;

/** The fan laid on the floor from (x, z) along `aim`, over its steps: row by row outward, then its bright edge. */
function fanOnFloor(x: number, z: number, aim: number): { geometry: Geometry; filled: number } {
  const points: number[] = [], colors: number[] = [], faces: number[] = [];
  const put = (across: number, out: number, up: number, light: number): void => {
    const px = x + Math.sin(aim + across) * out, pz = z + Math.cos(aim + across) * out;
    points.push(px, groundHeight(px, pz) + up, pz);
    colors.push(0.3 * light, 0.86 * light, 0.84 * light);
  };
  for (let row = 0; row <= ROWS; row++) {
    for (let k = 0; k <= COLUMNS; k++) {
      put((2 * k / COLUMNS - 1) * GUST.half, 0.8 + (GUST.reach - 0.8) * row / ROWS, 0.08, 0.1 + 0.08 * row / ROWS);
      const at = row * (COLUMNS + 1) + k;
      if (row && k) faces.push(at - COLUMNS - 2, at - COLUMNS - 1, at - 1, at - 1, at - COLUMNS - 1, at);
    }
  }
  const filled = faces.length, edge = 0.07;
  const line = (steps: number, at: (t: number) => [number, number], in_: (t: number) => [number, number]): void => {
    for (let i = 0; i <= steps; i++) {
      const k = points.length / 3;
      put(...at(i / steps), 0.1, 0.95);
      put(...in_(i / steps), 0.1, 0.3);
      if (i) faces.push(k - 2, k - 1, k, k, k - 1, k + 1);
    }
  };
  for (const side of [-1, 1]) {
    const out = (t: number): number => 0.8 + (GUST.reach - 0.8) * t;
    line(ROWS, t => [side * GUST.half, out(t)], t => [side * (GUST.half - edge / out(t)), out(t)]);
  }
  line(ROWS, t => [(2 * t - 1) * GUST.half, GUST.reach], t => [(2 * t - 1) * GUST.half, GUST.reach - edge]);
  const geometry = new Geometry();
  geometry.setAttribute('position', floats(points, 3));
  geometry.setAttribute('color', floats(colors, 3));
  geometry.setIndex(faces);
  return { geometry, filled };
}

/** Her wings reared: the fan her gust will sweep, filling from her outward, and the air drawn in to her. */
export function lunaFan(moth: Enemy | undefined, x: number, z: number, aim: number): { cancel(): void } {
  const { geometry, filled } = fanOnFloor(x, z, aim);
  const edge = silk(1), fill = silk(1);
  // (one laid sheet drawn twice: its edge whole, its floor as far as it has filled)
  const inner = geometry.clone();
  geometry.setDrawRange(filled, geometry.index!.count - filled);
  inner.setDrawRange(0, 0);
  const meshes = [new Mesh(geometry, edge), new Mesh(inner, fill)];
  meshes.forEach(mesh => { mesh.name = 'lunaveilFan'; G.scene.add(mesh); });
  let time = 0, due = 0, off = false;
  return addEffect({
    cancel() { off = true; },
    update(dt: number) {
      if (moth?.frozen) return !off;
      time += dt;
      const k = clamp01(time / GUST.warn);
      edge.opacity = Math.min(1, time * 6) * (0.75 + 0.25 * k);
      inner.setDrawRange(0, Math.floor(k * ROWS) * COLUMNS * 6);
      for (due += dt * 34; due >= 1; due--) {
        const a = aim + spread(GUST.half), out = 1.5 + 4 * Math.random();
        scale(x + Math.sin(a) * out, 0.5 + 2 * Math.random(), z + Math.cos(a) * out, -Math.sin(a) * 4, -Math.cos(a) * 4, TEAL, 0.5);
      }
      return !off && k < 1;
    },
    dispose() {
      meshes.forEach(mesh => G.scene.remove(mesh));
      geometry.dispose();
      inner.dispose();
      edge.dispose();
      fill.dispose();
    },
  });
}

/** The wind let go: crests rolling out over the fan with the floor's dust, leaves and her scales in them. */
export function lunaGale(x: number, z: number, aim: number): void {
  const geometry = lunaSilk('gale'), material = silk(1);
  const crests = [0, 1.1, 2.3].map(behind => {
    const mesh = new Mesh(geometry, material);
    mesh.name = 'lunaveilGale';
    mesh.position.set(x, groundHeight(x, z) + 0.05, z);
    mesh.rotation.y = aim;
    mesh.scale.setScalar(0.01);
    G.scene.add(mesh);
    return { mesh, behind };
  });
  const lasts = GUST.reach / GUST.speed + 0.28;
  let time = 0, dust = 0, motes = 0, leaves = 0;
  addShake(0.12);
  addEffect({
    update(dt) {
      time += dt;
      const front = time * GUST.speed, left = clamp01((lasts - time) / 0.4);
      for (const { mesh, behind } of crests) {
        const out = Math.max(0.01, Math.min(front, GUST.reach + 1.2) - behind);
        mesh.scale.set(out, out > 0.1 ? 2.6 - 0.4 * behind : 0.01, out);
      }
      material.opacity = left * Math.min(1, time * 8);
      if (front > GUST.reach + 0.6) return time < lasts;
      const on = (back: number, high: number, blow: (px: number, py: number, pz: number, vx: number, vz: number) => void): void => {
        const a = aim + spread(GUST.half), out = Math.max(0.6, front - back * Math.random());
        const px = x + Math.sin(a) * out, pz = z + Math.cos(a) * out, speed = GUST.speed * (0.55 + 0.35 * Math.random());
        blow(px, groundHeight(px, pz) + 0.15 + high * Math.random(), pz, Math.sin(a) * speed, Math.cos(a) * speed);
      };
      for (dust += dt * 170; dust >= 1; dust--) on(1.8, 1.3, (px, py, pz, vx, vz) => blown(px, py, pz, vx, vz, EARTH, 0.8, 0.4, 1));
      for (motes += dt * 120; motes >= 1; motes--) {
        on(2, 2.2, (px, py, pz, vx, vz) => scale(px, py, pz, vx, vz, Math.random() < 0.5 ? TEAL : PEARL));
      }
      for (leaves += dt * 80; leaves >= 1; leaves--) {
        on(1.5, 1.1, (px, py, pz, vx, vz) => particles.smoke.spawn({
          x: px, y: py, z: pz, vx, vy: 2 + 2.5 * Math.random(), vz, life: 1.2 + 0.5 * Math.random(),
          color: col(LEAF[Math.floor(Math.random() * LEAF.length)]), size: 0.15 + 0.1 * Math.random(), sizeEnd: 0.12,
          alpha: 0.95, gravity: 5, drag: 0.9,
        }));
      }
      return time < lasts;
    },
    dispose() {
      crests.forEach(({ mesh }) => G.scene.remove(mesh));
      geometry.dispose();
      material.dispose();
    },
  });
}

/** She flies her lane: the floor's dust thrown out to both sides under her wings, two ribbons off their tips. */
export function lunaWake(x: number, z: number, aim: number, length: number): void {
  const geometry = lunaSilk('wake'), material = silk(0.9), mesh = new Mesh(geometry, material);
  mesh.name = 'lunaveilWake';
  mesh.position.set(x, groundHeight(x, z), z);
  mesh.rotation.y = aim;
  mesh.scale.set(1, 1, 0.01);
  G.scene.add(mesh);
  const dx = Math.sin(aim), dz = Math.cos(aim), fades = 0.45;
  let time = 0, laid = 0;
  addShake(0.15);
  addEffect({
    update(dt) {
      time += dt;
      const far = flown(time) * length;
      mesh.scale.z = Math.max(0.01, far);
      material.opacity = 0.9 * clamp01(1 - (time - SWOOP.fly) / fades);
      for (; laid < far; laid += 0.4) {
        for (const side of [-1, 1]) {
          const out = side * (0.5 + 0.8 * Math.random()), px = x + dx * laid + dz * out, pz = z + dz * laid - dx * out;
          const y = groundHeight(px, pz);
          blown(px, y + 0.2, pz, side * dz * 4 + dx * 3, -side * dx * 4 + dz * 3, EARTH, 0.8, 0.34, 1);
          scale(px + dz * side, y + WINGS - 0.6 + spread(0.4), pz - dx * side, dx * 2.5, dz * 2.5, PEARL, 1.2);
          scale(px + dz * side * 1.2, y + WINGS - 0.3 + spread(0.4), pz - dx * side * 1.2, dx * 2, dz * 2, VIOLET, 1.4);
        }
      }
      return time < SWOOP.fly + fades;
    },
    dispose() {
      G.scene.remove(mesh);
      geometry.dispose();
      material.dispose();
    },
  });
}

/** Poison dust off her wings at (ox, oz): it rolls through the air to (x, z), then hangs there sifting down. */
export function lunaCloud(moth: Enemy | undefined, ox: number, oz: number, x: number, z: number, radius: number): void {
  const geometry = dustPatch(), material = silk(0), patch = new Mesh(geometry, material);
  patch.name = 'lunaveilDust';
  patch.position.set(x, groundHeight(x, z) + 0.09, z);
  patch.scale.setScalar(radius);
  G.scene.add(patch);
  const lasts = DUST_TIME - DUST.gather, settles = lasts - DUST.recover;
  const dx = x - ox, dz = z - oz, far = Math.hypot(dx, dz) || 1, ux = dx / far, uz = dz / far;
  let time = 0, puffs = 0, grains = 0;
  // the first of it, clapped off both wings at once
  for (let i = 0; i < 28; i++) {
    const side = (i % 2 ? 1 : -1) * (0.6 + 1.8 * Math.random());
    blown(ox + uz * side + ux, WINGS + spread(0.7), oz - ux * side + uz, ux * 4 + spread(1), uz * 4 + spread(1), DUST.colour, 0.8, 0.5, 1.1);
  }
  addEffect({
    update(dt) {
      if (moth && (!moth.alive || moth.dazed > 0)) return false;
      if (moth?.frozen) return true;
      time += dt;
      const k = clamp01(time / DUST.flight), over = k * k * (3 - 2 * k), left = clamp01((lasts - time) / DUST.recover);
      material.opacity = (0.35 + 0.65 * k) * left;
      if (time > settles) return time < lasts;
      // its middle, coming down from her wings' height as it opens out
      const cx = ox + dx * over, cz = oz + dz * over, high = WINGS * (1 - 0.72 * over), wide = 0.7 + (radius - 0.7) * over;
      for (puffs += dt * 62; puffs >= 1; puffs--) {
        const a = Math.random() * TAU, r = wide * 0.86 * Math.sqrt(Math.random());
        blown(cx + Math.cos(a) * r, groundHeight(cx, cz) + high * (0.4 + 0.8 * Math.random()), cz + Math.sin(a) * r,
          ux * 3 * (1 - over) - Math.sin(a) * 0.7, uz * 3 * (1 - over) + Math.cos(a) * 0.7, DUST.colour, 0.85, 0.32, 1);
      }
      for (grains += dt * 90; grains >= 1; grains--) {
        const a = Math.random() * TAU, r = wide * Math.sqrt(Math.random());
        particles.glow.spawn({
          x: cx + Math.cos(a) * r, y: groundHeight(cx, cz) + high + 0.9 * Math.random(), z: cz + Math.sin(a) * r,
          vx: ux * 3 * (1 - over), vy: -0.5, vz: uz * 3 * (1 - over), life: 0.7 + 0.5 * Math.random(),
          color: col(DUST.colour, 1.5), colorEnd: col(0x5f7a20, 0.5), size: 0.11, sizeEnd: 0.03, gravity: 0.8, drag: 0.6,
        });
      }
      return true;
    },
    dispose() {
      G.scene.remove(patch);
      geometry.dispose();
      material.dispose();
    },
  });
  groundFlash(new Vec3(ox, groundHeight(ox, oz) + 0.1, oz), { color: DUST.colour, intensity: 0.5, radius: 2, life: 0.5 });
}
