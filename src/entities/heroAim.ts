// Where an AI hero aims (entities/heroBrain.ts): his pointer eased after his foe as a hand would, led by the foe's way
// and strayed as his level says (data/aiHeroes.ts). An arrow is aimed in the air, at the foe's body or his head, as a
// player's crosshair is; anything else at the floor by him.
import { Vec3 } from '../engine/api/index.ts';
import { headOf } from '../combat/heads';
import type { AiLevel } from '../data/aiHeroes';
import type { Enemy } from './enemy';

/** a body's height an arrow is aimed at, as a share of the foe's (`BrainKeys.aimAt`'s) */
const CHEST = 0.6;
/** an aim strays by less up and down than to the sides: a hand sweeps sideways after a foe on the floor */
const STRAY_UP = 0.4;
/** the distance `AiLevel.miss` is given at (m) */
const MISS_AT = 10;

const _head = new Vec3();

export class HeroAim {
  /** where he aims now: over the floor (`x`, `z`), and how high over the foe's feet an arrow goes (`y`) */
  readonly at = new Vec3();
  /** where his aim strays to from his foe at `MISS_AT`, rolled at each decision (m) */
  private readonly stray = new Vec3();
  /** whether his next arrow is for the head, rolled at each decision */
  private atHead = false;
  /** the foe he aims at: another is come to from where his pointer is */
  private on: Enemy | null = null;

  constructor(private readonly level: AiLevel, private readonly rand: () => number) {}

  /** A decision: how far his aim is out till the next, and what of the foe he aims an arrow at. */
  roll(): void {
    const spread = this.level.miss * (0.4 + this.rand() * 0.6);
    const turn = this.rand() * Math.PI * 2;
    this.stray.set(Math.cos(turn) * spread, (this.rand() * 2 - 1) * spread * STRAY_UP, Math.sin(turn) * spread);
    this.atHead = this.rand() < this.level.heads;
  }

  /** The aim a frame on: carried along with the foe as well as the level leads, then eased to where he means to aim,
   *  `flight` seconds ahead of the foe, `far` m off. The share of the way it eased. */
  follow(foe: Enemy, far: number, flight: number, dt: number): number {
    const { lead, track } = this.level;
    if (foe === this.on) {
      this.at.x += foe.vel.x * dt * lead;
      this.at.z += foe.vel.z * dt * lead;
    }
    this.on = foe;
    const out = far / MISS_AT;
    const mark = this.markOn(foe);
    const eased = 1 - Math.exp(-track * dt);
    this.at.x += (mark.x + foe.vel.x * lead * flight + this.stray.x * out - this.at.x) * eased;
    this.at.y += (mark.y + this.stray.y * out - this.at.y) * eased;
    this.at.z += (mark.z + foe.vel.z * lead * flight + this.stray.z * out - this.at.z) * eased;
    return eased;
  }

  /** The point of the foe he means to hit: over the floor, and how high over the foe's feet. */
  private markOn(foe: Enemy): Vec3 {
    // (a boss's head takes no headshot, combat/damage.ts: no more than a smaller mark, and one that moves)
    if (!this.atHead || foe.boss) return _head.set(foe.pos.x, foe.height * CHEST, foe.pos.z);
    headOf(foe, _head);
    _head.y -= foe.worldY;
    return _head;
  }
}
