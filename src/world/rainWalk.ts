// A roof stops drops. Walls determine how much of the street the listener can hear.
import { Color } from '../engine/api/index.ts';
import type { RainField } from '../engine/looks/rain';
import type { LegIK } from '../entities/models/ik';
import type { Player } from '../entities/player';
import { footstep, type BootSound } from '../core/sounds/footsteps';
import { HALL, inHall } from '../data/village';
import { particles } from '../fx/particles';
import { clamp, smooth } from '../util';
import type { RainSurfaces } from './rainSurfaces';

const DROP = new Color(0xb0bdc6), SHADE = new Color(0x465663);
const SPACING = 0.5;
const WAVE = 0.56;

/** A tent kernel on a fixed lattice. Moving by one cell trades the outer samples at zero
 *  weight, so an eave cannot switch a whole row on at once. */
function overhead(surface: RainSurfaces, x: number, z: number) {
  const u = x / SPACING, v = z / SPACING;
  let covered = 0;
  for (let i = Math.floor(u) - 2; i <= Math.floor(u) + 3; i++) {
    const weight = 3 - Math.abs(u - i);
    for (let j = Math.floor(v) - 2; j <= Math.floor(v) + 3; j++) {
      if (surface.covered(i * SPACING, j * SPACING)) covered += weight * (3 - Math.abs(v - j));
    }
  }
  return covered / 81;
}

function splash(x: number, y: number, z: number, power: number) {
  // Non-additive beads falling back to the stone, even under a bright lamp.
  const count = 5 + Math.round(18 * power);
  for (let i = 0; i < count; i++) {
    const angle = (i + Math.random()) * Math.PI * 2 / count, dx = Math.sin(angle), dz = Math.cos(angle);
    const across = (0.84 + Math.random() * 1.12) * power;
    const vy = (0.95 + 1.23 * Math.random()) * Math.sqrt(power);
    particles.smoke.spawn({
      x: x + dx * 0.086, y: y + 0.027, z: z + dz * 0.086,
      vx: dx * across, vy, vz: dz * across, ground: y, gravity: 9.8, life: 2 * vy / 9.8,
      size: 0.054 + Math.random() * 0.043, sizeEnd: 0.02, color: DROP, colorEnd: SHADE, alpha: 0.81,
    });
  }
}

export class RainWalk {
  cover = 0;
  inside = 0;
  lastStep?: BootSound;
  private down = 3;
  private legs?: LegIK;
  private x = 0;
  private z = 0;
  private nextWave = 0;

  constructor(private field: RainField, private surface: RainSurfaces) {}

  advance(dt: number) {
    const waves = this.field.waves;
    for (let i = 0; i < waves.length; i += 4) if (waves[i + 3] > 0) {
      waves[i + 2] += dt;
      if (waves[i + 2] >= WAVE) waves[i + 3] = 0;
    }
  }

  follow(hero: Player | undefined, raining: boolean) {
    if (!hero) {
      this.legs = undefined;
      this.inside = this.cover = 1;
      return;
    }
    const { x, z } = hero.pos;
    this.inside = inHall(x, z) ? smooth(clamp((HALL.inFront - z) / 4.6, 0, 1)) : 0;
    this.cover = raining ? overhead(this.surface, x, z) : 0;

    // Use the final planted foot, including its actual stair height. A new rig, a teleport
    // or a turn on the spot must not play the two already planted feet.
    const legs = hero.model.joints?.root.userData.legs as LegIK | undefined;
    const speed = hero.vel.length();
    const walking = legs && legs === this.legs && legs.active && hero.active && !hero.dash
      && speed > 0.18 && Math.hypot(x - this.x, z - this.z) < 1.5;
    this.x = x;
    this.z = z;
    this.legs = legs;
    const feet = legs?.contacts;
    if (!feet) return;
    for (let i = 0; i < 2; i++) {
      const bit = 1 << i;
      if (feet[i].state !== 'plant') { this.down &= ~bit; continue; }
      if (walking && !(this.down & bit)) {
        const p = feet[i].P;
        this.land(p.x, p.y, p.z, i ? 1 : -1, Math.min(1, speed / 5));
      }
      this.down |= bit;
    }
  }

  private land(x: number, y: number, z: number, side: number, force: number) {
    const field = this.field;
    const wet = field.wet && !this.surface.covered(x, z) ? field.wet : 0;
    const film = wet ? (2 * field.poolAt(x, z) + field.poolAt(x - 0.09, z) + field.poolAt(x + 0.09, z)
      + field.poolAt(x, z - 0.09) + field.poolAt(x, z + 0.09)) / 6 : 0;
    const pool = smooth(clamp((film - 0.17) / 0.7, 0, 1));
    this.lastStep = { side, force, wet, pool };
    footstep(this.lastStep);
    if (pool <= 0) return;
    const power = (0.58 + 0.42 * force) * Math.sqrt(pool);
    splash(x, y, z, power);
    field.waves.set([x, z, 0, power], this.nextWave);
    this.nextWave = 4 - this.nextWave;
  }
}
