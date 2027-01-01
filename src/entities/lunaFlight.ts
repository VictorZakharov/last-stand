// What her stare, her ring of dust and her cocoon look like on every game. Nothing here hurts: the fight
// (bosses/lunaveil.ts) judges each by the same clocks (lunaEyes.ts, lunaRing.ts, lunaCocoon.ts).
import { additive } from '../core/effectGlow';
import { addShake } from '../core/renderer';
import { COCOON, EYES, RING } from '../data/foes/lunaveil';
import { Mesh, type UnlitMaterial, Vec3 } from '../engine/api/index.ts';
import { addEffect, groundFlash, shockwave } from '../fx/effects';
import { flashFree } from '../fx/lights';
import { burst, col, particles, smokePuff } from '../fx/particles';
import { G } from '../state';
import type { XZ } from '../types';
import { TAU } from '../util';
import { groundHeight } from '../world/ground';
import type { Enemy } from './enemy';
import { COCOON_AT, stirring, wound } from './lunaCocoon';
import { flownTo, type Ring, RING_AT, ringAt, ROUND } from './lunaRing';
import { BAND, dustBand, lunaSilk } from './lunaSilk';

const PEARL = 0xf4f0ff, TEAL = 0x7ff2e2, VIOLET = 0xb49bff;
/** her wings' height as she hovers, and where the eyes on them are as she rears: up, out to each side, before her (m) */
const WINGS = 2.3, EYE = { up: 3.3, out: 1.45, ahead: 0.2 };
/** what a guest waits for the host's report of a cast it was told of (s) */
const WAIT = 0.6;

const spread = (most: number): number => (Math.random() * 2 - 1) * most;
const clamp01 = (k: number): number => Math.max(0, Math.min(1, k));
const onFloor = (x: number, z: number, up = 0): Vec3 => new Vec3(x, groundHeight(x, z) + up, z);
const AHEAD = new Vec3(0, 0, 1), way = new Vec3();

/** Silk of its own colours, shown at `opacity`. */
function silk(opacity: number): UnlitMaterial {
  const material = additive(0xffffff, 1, opacity);
  material.vertexColors = true;
  return material;
}

/** A thread's mesh laid from `from` to `to`, `wide` m at its root. */
function stretch(thread: Mesh, from: Vec3, to: Vec3, wide: number): void {
  way.copy(to).sub(from);
  const long = Math.max(0.01, way.length());
  thread.position.copy(from);
  thread.quaternion.setFromUnitVectors(AHEAD, way.divideScalar(long));
  thread.scale.set(wide, wide, long);
}

/** The eye on her wing of side `s`, in the world, as she rears at (x, z) turned along `aim`. */
const eyeAt = (x: number, z: number, aim: number, s: number): Vec3 =>
  new Vec3(x + Math.cos(aim) * s * EYE.out + Math.sin(aim) * EYE.ahead, groundHeight(x, z) + EYE.up,
    z - Math.sin(aim) * s * EYE.out + Math.cos(aim) * EYE.ahead);

/** Her eyes opening: light gathers into them, and a thread runs from each to every hero they would take as he looks
 *  now. He turns away and his threads are gone. */
export function lunaGaze(moth: Enemy | undefined, x: number, z: number, aim: number,
  takes: (pos: XZ, facing: number) => boolean): { cancel(): void } {
  const geometry = lunaSilk('thread'), eyes = [-1, 1].map(s => eyeAt(x, z, aim, s)), chest = new Vec3();
  const held = G.players.map(hero => {
    const material = silk(0), threads = eyes.map(() => new Mesh(geometry, material));
    for (const thread of threads) {
      thread.name = 'lunaveilGaze';
      thread.visible = false;
      G.scene.add(thread);
    }
    return { hero, material, threads, seen: 0 };
  });
  let time = 0, due = 0, off = false;
  flashFree({ color: EYES.colour, intensity: 10, distance: 9, life: 0.4, hold: EYES.warn, pos: onFloor(x + Math.sin(aim), z + Math.cos(aim)), y: 2.6 });
  return addEffect({
    cancel() { off = true; },
    update(dt: number) {
      if (moth?.frozen) return !off;
      time += dt;
      const k = clamp01(time / EYES.warn);
      for (const one of held) {
        const { hero, material, threads } = one;
        one.seen = clamp01(one.seen + (hero.active && takes(hero.pos, hero.facing) ? 6 : -9) * dt);
        material.opacity = one.seen * (0.25 + 0.75 * k);
        chest.copy(onFloor(hero.pos.x, hero.pos.z, 1.25));
        threads.forEach((thread, i) => {
          thread.visible = one.seen > 0;
          stretch(thread, eyes[i], chest, 0.1 + 0.14 * k);
        });
      }
      for (due += dt * (40 + 70 * k); due >= 1; due--) {
        const eye = eyes[Math.random() < 0.5 ? 0 : 1], a = Math.random() * TAU, r = 0.7 + 0.7 * Math.random();
        const ox = Math.cos(a) * r * Math.cos(aim), oy = Math.sin(a) * r, oz = -Math.cos(a) * r * Math.sin(aim);
        particles.glow.spawn({
          x: eye.x + ox, y: eye.y + oy, z: eye.z + oz, vx: -ox * 2.4, vy: -oy * 2.4, vz: -oz * 2.4, life: 0.4,
          color: col(EYES.colour, 1.5), colorEnd: col(0xfff1cf, 1.2), size: 0.09, sizeEnd: 0.03, gravity: 0, drag: 0,
        });
      }
      return !off && k < 1;
    },
    dispose() {
      for (const { material, threads } of held) {
        threads.forEach(thread => G.scene.remove(thread));
        material.dispose();
      }
      geometry.dispose();
    },
  });
}

/** The flash of them: light thrown out over the half of the floor before her. */
export function lunaFlash(x: number, z: number, aim: number): void {
  flashFree({ color: EYES.colour, intensity: 34, distance: 20, life: 0.7, pos: onFloor(x + Math.sin(aim), z + Math.cos(aim)), y: 2.8 });
  addShake(0.2);
  for (const s of [-1, 1]) {
    const eye = eyeAt(x, z, aim, s);
    for (let i = 0; i < 26; i++) {
      const a = aim + spread(EYES.front), fast = 7 + 9 * Math.random();
      particles.glow.spawn({
        x: eye.x, y: eye.y, z: eye.z, vx: Math.sin(a) * fast, vy: spread(2.5) - 1, vz: Math.cos(a) * fast,
        life: 0.5 + 0.4 * Math.random(), color: col(0xfff1cf, 1.8), colorEnd: col(EYES.colour, 0.4),
        size: 0.22, sizeEnd: 0.03, gravity: 0, drag: 1.4,
      });
    }
  }
}

/** Her ring: where it will lie shown faint, its gap dark, then the dust shed round it behind her, beaten in and shut. */
export function lunaDance(moth: Enemy | undefined, ring: Ring): { cancel(): void } {
  const geometry = dustBand(), shed = geometry.clone();
  const faint = silk(0), bright = silk(0.95), meshes = [new Mesh(geometry, faint), new Mesh(shed, bright)];
  shed.setDrawRange(0, 0);
  meshes.forEach((mesh, i) => {
    mesh.name = i ? 'lunaveilRing' : 'lunaveilRingMark';
    mesh.position.copy(onFloor(ring.x, ring.z, 0.09 + 0.01 * i));
    G.scene.add(mesh);
  });
  const fades = 0.5;
  let time = 0, puffs = 0, grains = 0, wake = 0, off = false, shut = false;
  return addEffect({
    cancel() { off = true; },
    update(dt: number) {
      if (off) return false;
      if (moth?.frozen) return true;
      time += dt;
      const { laid, radius, gap } = ringAt(ring, time), left = clamp01(1 - (time - RING_AT.shut) / fades);
      for (const mesh of meshes) {
        mesh.scale.set(radius, 1, radius);
        mesh.rotation.y = gap;
      }
      faint.opacity = 0.34 * clamp01(time / 0.25) * (1 - laid);
      bright.opacity = 0.95 * left;
      shed.setDrawRange(0, Math.round(laid * BAND.steps) * BAND.each);
      if (time >= RING_AT.shut) {
        if (!shut) clap(ring);
        shut = true;
        return left > 0;
      }
      if (time < RING_AT.sheds) return true;
      const closing = laid >= 1, inward = closing ? RING.radius * (1 - RING.least) / RING.close : 0;
      // the dust standing on the ring, thick and low, drifting the way it's beaten
      const on = (): [number, number, number] => {
        const a = gap + RING.gap + ROUND * laid * Math.random();
        const r = radius * (1 - RING.thick * (0.15 + 0.7 * Math.random()));
        return [ring.x + Math.sin(a) * r, ring.z + Math.cos(a) * r, a];
      };
      for (puffs += dt * 105 * laid; puffs >= 1; puffs--) {
        const [x, z, a] = on();
        particles.smoke.spawn({
          x, y: groundHeight(x, z) + 0.2 + 0.9 * Math.random(), z, vx: -Math.sin(a) * inward, vy: 0.35, vz: -Math.cos(a) * inward,
          life: 0.7 + 0.5 * Math.random(), color: col(RING.colour), size: 0.6, sizeEnd: 1.3, alpha: 0.34, drag: 0.4,
        });
      }
      for (grains += dt * 130 * laid; grains >= 1; grains--) {
        const [x, z, a] = on();
        particles.glow.spawn({
          x, y: groundHeight(x, z) + 0.2 + 1.4 * Math.random(), z, vx: -Math.sin(a) * inward, vy: 0.2 + spread(0.5),
          vz: -Math.cos(a) * inward, life: 0.6 + 0.5 * Math.random(), color: col(RING.colour, 1.5),
          colorEnd: col(0x5f7a20, 0.5), size: 0.11, sizeEnd: 0.03, gravity: 0.4, drag: 0.3,
        });
      }
      // what falls off her wings as she goes round
      if (!closing) for (wake += dt * 190; wake >= 1; wake--) {
        const at = flownTo(ring, time), out = spread(1.5);
        particles.glow.spawn({
          x: at.x + Math.sin(at.angle) * out, y: groundHeight(at.x, at.z) + WINGS + spread(0.5), z: at.z + Math.cos(at.angle) * out,
          vx: spread(0.6), vy: -2.2, vz: spread(0.6), life: 0.8, color: col(Math.random() < 0.6 ? RING.colour : TEAL, 1.6),
          colorEnd: col(0x5f7a20, 0.4), size: 0.16, sizeEnd: 0.04, gravity: 2, drag: 0.8,
        });
      }
      return true;
    },
    dispose() {
      meshes.forEach(mesh => G.scene.remove(mesh));
      geometry.dispose();
      shed.dispose();
      faint.dispose();
      bright.dispose();
    },
  });
}

/** The ring shut on its middle: its dust thrown up in one cloud. */
function clap({ x, z }: Ring): void {
  const at = onFloor(x, z, 0.15);
  addShake(0.2);
  groundFlash(at, { color: RING.colour, intensity: 0.8, radius: RING.grip * 1.5, life: 0.5 });
  smokePuff(at, { count: 8, color: RING.colour, alpha: 0.42, size: 1.1, sizeEnd: 2.8, speed: 1.6, life: 1.2 });
  burst(at, { count: 44, color: RING.colour, colorEnd: 0x5f7a20, intensity: 1.6, speed: 3, up: 5, life: 1, size: 0.2, gravity: 4, drag: 1 });
}

/** the lines her cocoon is moored by, how far out they're made fast and how high they leave it (m) */
const LINES = { count: 7, out: 2.6, high: 1.9 };

/** Her cocoon spun: silk drawn in round her, lines made fast to the floor about her, and a light in it that grows as
 *  she changes. The cocoon itself is her model's (models/lunaveil.ts). */
export function lunaThreads(moth: Enemy | undefined): void {
  if (!moth) return;
  const geometry = lunaSilk('thread'), material = silk(0), { x, z } = moth.pos;
  const lines = Array.from({ length: LINES.count }, (_, i) => {
    const a = (i + 0.35 * Math.sin(i * 5)) / LINES.count * TAU, out = LINES.out + 0.7 * Math.sin(i * 7);
    const line = new Mesh(geometry, material), foot = onFloor(x + Math.sin(a) * out, z + Math.cos(a) * out, 0.05);
    line.name = 'lunaveilThread';
    stretch(line, foot, onFloor(x + Math.sin(a) * 0.6, z + Math.cos(a) * 0.6, LINES.high + 0.4 * Math.sin(i * 3)), 0.09);
    G.scene.add(line);
    return line;
  });
  let waited = 0, seen = false, silkDue = 0, shaken = 0;
  addEffect({
    update(dt) {
      if (!moth.alive) return false;
      const time = moth.action?.name === 'cocoon' ? moth.action.t : -1;
      if (time < 0) return !seen && (waited += dt) < WAIT;
      seen = true;
      if (time >= COCOON_AT.bursts) return false;
      const k = wound(time), stir = stirring(time);
      material.opacity = k * (0.5 + 0.4 * stir);
      for (silkDue += dt * (time < COCOON.wrap ? 150 : 8 + 60 * stir); silkDue >= 1; silkDue--) {
        const a = Math.random() * TAU, r = time < COCOON.wrap ? 2.6 : 1.3, y = 0.3 + 2.6 * Math.random();
        const pull = time < COCOON.wrap ? 3.2 : -0.8, round = time < COCOON.wrap ? 5 : 0;
        particles.glow.spawn({
          x: x + Math.sin(a) * r, y: groundHeight(x, z) + y, z: z + Math.cos(a) * r,
          vx: -Math.sin(a) * pull + Math.cos(a) * round, vy: spread(0.5), vz: -Math.cos(a) * pull - Math.sin(a) * round,
          life: 0.55, color: col(PEARL, 1.3), colorEnd: col(VIOLET, 0.4), size: 0.13, sizeEnd: 0.02, gravity: 0, drag: 0.5,
        });
      }
      // (a slow swell of light within, a little under one a second)
      if ((shaken -= dt) <= 0 && time > COCOON.wrap) {
        shaken = 1.15;
        flashFree({ color: COCOON.colour, intensity: 6 + 12 * stir, distance: 8, life: 1.05, pos: onFloor(x, z), y: 1.6 });
      }
      return true;
    },
    dispose() {
      lines.forEach(line => G.scene.remove(line));
      geometry.dispose();
      material.dispose();
    },
  });
}

/** The cocoon gone: torn by the heroes it falls apart in rags, burst by her it is thrown off in every direction. */
export function lunaTorn(x: number, z: number, burstOut: boolean): void {
  const at = onFloor(x, z, 1.4), floor = onFloor(x, z, 0.12), fast = burstOut ? 9 : 3.5;
  smokePuff(at, { count: burstOut ? 12 : 7, color: COCOON.colour, alpha: 0.4, size: 0.9, sizeEnd: 2.6, speed: fast * 0.5, life: 1 });
  for (let i = 0; i < 46; i++) {
    const a = Math.random() * TAU, speed = fast * (0.4 + 0.8 * Math.random());
    particles.smoke.spawn({
      x: x + Math.sin(a) * 0.8, y: groundHeight(x, z) + 0.4 + 2.2 * Math.random(), z: z + Math.cos(a) * 0.8,
      vx: Math.sin(a) * speed, vy: 1 + 2.5 * Math.random(), vz: Math.cos(a) * speed, life: 1.1 + 0.6 * Math.random(),
      color: col(0xf6ecd6), size: 0.24, sizeEnd: 0.12, alpha: 0.95, gravity: 5, drag: 1.3,
    });
  }
  burst(at, { count: 40, color: PEARL, colorEnd: VIOLET, intensity: 1.8, speed: fast, up: 2, life: 1, size: 0.22, gravity: 2, drag: 1.5 });
  addShake(burstOut ? 0.55 : 0.25);
  if (!burstOut) return;
  groundFlash(floor, { color: COCOON.colour, intensity: 1.3, radius: COCOON.radius, life: 0.5 });
  shockwave(floor, { color: PEARL, intensity: 1.5, from: 0.8, to: COCOON.radius, life: 0.5 });
}
