// What Moonfall looks like on every game, and the dust Lunaveil sheds. The host's action is the only clock: each frame
// reads it, so a frozen moth's shadow waits and a broken-off flight takes its shadow with it. Nothing here hurts.
import { additive } from '../core/effectGlow';
import { addShake } from '../core/renderer';
import { FLOCK, MOONFALL } from '../data/foes/lunaveil';
import { Mesh, Vec3 } from '../engine/api/index.ts';
import { addEffect, crackDecal, groundFlash, lightPillar, shockwave } from '../fx/effects';
import { flashFree } from '../fx/lights';
import { scorchMark } from '../fx/marks';
import { burst, col, debris, particles, smokePuff } from '../fx/particles';
import { G } from '../state';
import { groundHeight } from '../world/ground';
import type { Enemy } from './enemy';
import { lunaSilk } from './lunaSilk';
import { FALL_AT, fallPose } from './lunaSky';

const PEARL = 0xf4f0ff, TEAL = 0x7ff2e2, VIOLET = 0xb49bff;
/** her body's height as she hovers (m), and what a guest waits for the host's report of a cast it was told of (s) */
const HOVER = 2.1, WAIT = 0.6;
/** motes a second: off her wings as she hovers, as she climbs, and down through the moonlight on her shadow */
const MOTES = { hover: 11, climb: 70, fall: 60 };

const spread = (most: number): number => (Math.random() * 2 - 1) * most;
const ease = (k: number): number => k * k * (3 - 2 * k);
const clamp01 = (k: number): number => Math.max(0, Math.min(1, k));
const onFloor = (x: number, z: number, up = 0): Vec3 => new Vec3(x, groundHeight(x, z) + up, z);

/** One of her scales, drifting down from (x, y, z). */
function scale(x: number, y: number, z: number, color: number, life = 1.5): void {
  particles.glow.spawn({
    x, y, z, vx: spread(0.7), vy: -0.4 - Math.random() * 0.5, vz: spread(0.7), life: life * (0.7 + 0.6 * Math.random()),
    color: col(color, 1.5), colorEnd: col(VIOLET, 0.3), size: 0.17 + 0.12 * Math.random(), sizeEnd: 0, gravity: 0.5, drag: 0.8,
  });
}

/** What her wings shed as she hovers, each frame. */
export function lunaDust(e: Enemy, dt: number): void {
  if (e.buried || e.frozen > 0) return;
  let due = (e.brain.lunaDust ?? 0) + dt * MOTES.hover * (e.bossPhase ? 1.8 : 1);
  for (; due >= 1; due--) {
    const side = (Math.random() < 0.5 ? -1 : 1) * (0.9 + 1.7 * Math.random()), a = e.facing;
    scale(e.pos.x + Math.cos(a) * side - Math.sin(a) * 0.6, groundHeight(e.pos.x, e.pos.z) + HOVER + spread(0.7),
      e.pos.z - Math.sin(a) * side - Math.cos(a) * 0.6, e.bossPhase ? PEARL : TEAL);
  }
  e.brain.lunaDust = due;
}

/** Her whole flight, from her crouch to her crater: the earth blown flat as she springs, her moonlit shadow hunting. */
export function lunaSkyfall(moth: Enemy | undefined): void {
  if (!moth) return;
  const geometry = lunaSilk('moth'), material = additive(0xffffff, 1);
  material.vertexColors = true;
  const shadow = new Mesh(geometry, material);
  shadow.name = 'lunaveilShadow';
  shadow.scale.setScalar(0);
  G.scene.add(shadow);
  let waited = 0, seen = false, sprung = false, motes = 0, drift = 0;
  addEffect({
    update(dt) {
      if (!moth.alive) return false;
      const time = moth.action?.name === 'moonfall' ? moth.action.t : -1;
      if (time < 0) return !seen && (waited += dt) < WAIT;
      seen = true;
      if (time >= FALL_AT.lands) return false;
      const { x, z } = moth.pos, { high } = fallPose(time);
      if (time >= FALL_AT.leaves && !sprung) {
        sprung = true;
        spring(x, z);
      }
      if (time >= FALL_AT.leaves && time < FALL_AT.top) {
        for (motes += dt * MOTES.climb; motes >= 1; motes--) {
          scale(x + spread(2), groundHeight(x, z) + HOVER + high + spread(0.8), z + spread(2), Math.random() < 0.5 ? TEAL : PEARL, 2);
        }
      }
      // the shadow comes up out of nothing as she passes from sight, then sharpens and shrinks onto the spot
      const shown = ease(clamp01((time - FALL_AT.gone) / 0.7));
      const locked = clamp01((time - FALL_AT.marked) / MOONFALL.lock);
      const span = MOONFALL.radius * (1.08 - 0.22 * ease(locked)) * (0.7 + 0.3 * shown);
      shadow.position.copy(onFloor(x, z, 0.1));
      shadow.rotation.y = moth.facing;
      // (a slow beat of her wings, seen from far below)
      shadow.scale.set(span * (locked ? 1 : 0.86 + 0.14 * Math.cos(time * 5)), 1, span);
      material.opacity = shown * (0.5 + 0.5 * ease(locked));
      if (shown > 0) {
        for (drift += dt * MOTES.fall * (1 + locked); drift >= 1; drift--) {
          const a = Math.random() * Math.PI * 2, r = MOONFALL.radius * Math.sqrt(Math.random());
          particles.glow.spawn({
            x: x + Math.cos(a) * r, y: groundHeight(x, z) + 3 + 4 * Math.random(), z: z + Math.sin(a) * r,
            vx: 0, vy: -4 - 5 * locked, vz: 0, life: 0.8, color: col(PEARL, 1.4), colorEnd: col(MOONFALL.colour, 0.4),
            size: 0.24, sizeEnd: 0.05, gravity: 0, drag: 0,
          });
        }
      }
      return true;
    },
    dispose() {
      G.scene.remove(shadow);
      geometry.dispose();
      material.dispose();
    },
  });
}

/** She springs: the air she throws down rolls out over the floor. */
function spring(x: number, z: number): void {
  const at = onFloor(x, z, 0.15);
  shockwave(at, { color: TEAL, intensity: 0.9, from: 0.6, to: 6, life: 0.7 });
  for (let i = 0; i < 9; i++) {
    const a = i / 9 * Math.PI * 2;
    smokePuff(onFloor(x + Math.cos(a) * 1.8, z + Math.sin(a) * 1.8, 0.2),
      { count: 1, color: 0x4a4658, alpha: 0.4, size: 1, sizeEnd: 3, speed: 2.4, life: 1.1 });
  }
  burst(at, { count: 26, color: PEARL, colorEnd: TEAL, intensity: 1.5, speed: 6, up: 1.2, life: 0.9, size: 0.26, gravity: 1, drag: 2.5 });
}

/** The spot she has chosen: a shaft of moonlight standing on it till she comes down it. */
export function lunaLock(x: number, z: number): void {
  const at = onFloor(x, z);
  lightPillar(at, { color: MOONFALL.colour, intensity: 0.3, radius: 0.4, height: 16, life: MOONFALL.lock, sink: 0 });
  flashFree({ color: MOONFALL.colour, intensity: 9, distance: 9, life: MOONFALL.lock * 0.4, hold: MOONFALL.lock * 0.6, pos: at, y: 2.5 });
}

/** She strikes: the ground broken round her, moonlight driven out along it, her scales thrown high. */
export function lunaCrash(x: number, z: number): void {
  const at = onFloor(x, z, 0.1), { radius, colour } = MOONFALL;
  addShake(0.6);
  groundFlash(at, { color: colour, intensity: 1.7, radius: radius * 1.25, life: 0.5 });
  shockwave(at, { color: PEARL, intensity: 1.6, from: 0.5, to: radius * 2, life: 0.65 });
  shockwave(at, { color: VIOLET, intensity: 0.8, from: 0.3, to: radius * 2.7, life: 1 });
  flashFree({ color: colour, intensity: 26, distance: 14, life: 0.7, pos: at, y: 1.6 });
  scorchMark({ x, z }, { size: radius * 2.4, life: MOONFALL.stuck + 5, opacity: 0.65 });
  crackDecal({ x, z }, { size: radius * 1.9, color: colour, intensity: 1.3, life: MOONFALL.stuck });
  debris(at, { count: 22, color: 0x2c2a30, speed: 7, size: 0.2, life: 1.2 });
  smokePuff(at, { count: 9, color: 0x3a3648, alpha: 0.5, size: 1.6, sizeEnd: 4.2, speed: 3.4, life: 1.5 });
  burst(at, { count: 46, color: PEARL, colorEnd: VIOLET, intensity: 2, speed: 6, up: 9, life: 1.3, size: 0.3, gravity: 5, drag: 1.2 });
}

/** An echo or a crescent has struck: the leaves burnt and a crack left where it fell. */
export function lunaScar(pos: Vec3, radius: number, color: number): void {
  scorchMark(pos, { size: radius * 1.7, life: 3.2, opacity: 0.4 });
  crackDecal(pos, { size: radius * 1.1, color, intensity: 0.7, life: 1.5 });
}

/** Each wing-echo as it bursts: a ring of moonlight thrown up in petals. */
export function lunaBloom(pos: Vec3, radius: number, color: number): void {
  const at = onFloor(pos.x, pos.z, 0.15);
  lunaScar(pos, radius, color);
  for (let i = 0; i < 26; i++) {
    const a = i / 26 * Math.PI * 2, r = radius * (0.72 + 0.2 * Math.abs(Math.sin(2 * a)));
    particles.glow.spawn({
      x: at.x + Math.cos(a) * r, y: at.y, z: at.z + Math.sin(a) * r, vx: Math.cos(a) * 1.4, vy: 3 + 2.5 * Math.abs(Math.sin(2 * a)),
      vz: Math.sin(a) * 1.4, life: 0.75, color: col(i % 2 ? PEARL : color, 1.8), colorEnd: col(color, 0.3), size: 0.17, sizeEnd: 0.02,
      gravity: 6, drag: 0.8,
    });
  }
}

/** She comes, or wakes at half her life: a slow wave of light out of her, and her wings shaken clear of their dust. */
export function lunaAwaken(moth: Enemy, second: boolean): void {
  const { x, z } = moth.pos, at = onFloor(x, z, HOVER), color = second ? PEARL : TEAL;
  shockwave(onFloor(x, z, 0.1), { color: second ? VIOLET : TEAL, intensity: second ? 1.5 : 0.9, from: 0.8, to: second ? 11 : 7, life: 1.3 });
  flashFree({ color: second ? MOONFALL.colour : TEAL, intensity: second ? 24 : 14, distance: 14, life: 1.2, hold: 0.2, pos: at, y: 1 });
  burst(at, { count: second ? 90 : 44, color, colorEnd: VIOLET, intensity: 1.7, speed: 6, up: 1.5, life: 1.7, size: 0.27, gravity: 0.7, drag: 1.7, spread: 1.4 });
  if (second) {
    lightPillar(onFloor(x, z), { color: MOONFALL.colour, intensity: 0.4, radius: 0.7, height: 15, life: 1.5, sink: 0 });
    addShake(0.3);
  }
}

/** She falls: what she was made of goes up as small lights, a few at a time, and is gone among the trees. */
export function lunaRelease(moth: Enemy): void {
  const { x, z } = moth.pos;
  let time = 0, due = 0;
  addEffect({
    update(dt) {
      time += dt;
      for (due += dt * 46 * (1 - time / 2.6); due >= 1; due--) {
        const a = Math.random() * Math.PI * 2, r = 1.7 * Math.sqrt(Math.random()), turn = a + 1.2;
        particles.glow.spawn({
          x: x + Math.cos(a) * r, y: groundHeight(x, z) + 0.3 + Math.random(), z: z + Math.sin(a) * r,
          vx: Math.cos(turn) * 1.3, vy: 2.2 + 2 * Math.random(), vz: Math.sin(turn) * 1.3, life: 2 + Math.random(),
          color: col([PEARL, TEAL, FLOCK.colour][due % 3 | 0] ?? PEARL, 1.7), colorEnd: col(VIOLET, 0.4),
          size: 0.2, sizeEnd: 0.03, gravity: -0.5, drag: 0.6,
        });
      }
      return time < 2.6;
    },
  });
  shockwave(onFloor(x, z, 0.1), { color: PEARL, intensity: 1.1, from: 0.4, to: 8, life: 1.4 });
}
