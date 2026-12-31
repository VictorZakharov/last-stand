// What drives a hero's keys: the page's input for the player's own hero, or a brain's for an AI hero (Versus,
// game/aiHeroes.ts). `Player.handleInput` reads every key, the aim and the stick through it, so an AI hero walks,
// aims and casts by the same code a player's hero does, his costs, cooldowns and rules alike.
import { Vec3 } from '../engine/api';
import { aimedShot, input, isDown, wasPressed } from '../core/input';
import { groundHeight } from '../world/ground';
import type { Enemy } from './enemy';
import type { SkillKey } from '../types';

/** A hero's keys, its aim and its stick. */
export interface HeroKeys {
  /** whether key `k` is held */
  down(k: string): boolean;
  /** whether key `k` went down since the last frame */
  pressed(k: string): boolean;
  /** where the aim meets the ground */
  readonly ground: Vec3;
  /** the foe whose body the aim is on, and where on it */
  readonly foe: Enemy | null;
  readonly foePoint: Vec3;
  /** where a drawn shot is aimed: the first thing under the aim an arrow meets (core/input.ts `aimedShot`) */
  readonly shot: Vec3;
  /** movement (-1..1 each way), screen-relative where `world` is false */
  readonly stick: { x: number; y: number };
  /** whether the stick and the keys are the world's ways (an AI hero's), not the camera's (the player's) */
  readonly world: boolean;
  /** whether the aim is a finger's (touch), which a bow's contact with a close foe never follows */
  readonly touch: boolean;
  /** whether `key` casts nothing because the pointer is over the page's UI */
  overUI(key: SkillKey): boolean;
}

// Buttons take precedence over the analog stick unless opposite directions
// cancel. Only the page reads physical movement keys. A brain supplies axes directly.
const move = { x: 0, y: 0 };

/** The player's own hero's keys: the page's input. */
export const PAGE_KEYS: HeroKeys = {
  down: isDown,
  pressed: wasPressed,
  get ground() { return input.ground; },
  get foe() { return input.foe; },
  get foePoint() { return input.foePoint; },
  get shot() { return aimedShot(); },
  get stick() {
    let x = 0, y = 0;
    if (isDown('w') || isDown('arrowup')) y--;
    if (isDown('s') || isDown('arrowdown')) y++;
    if (isDown('a') || isDown('arrowleft')) x--;
    if (isDown('d') || isDown('arrowright')) x++;
    if (!x && !y) return input.stick;
    move.x = x;
    move.y = y;
    return move;
  },
  world: false,
  get touch() { return input.touchMode; },
  overUI(key) {
    if (input.touchMode) return false;
    return (key === 'mouse0' && input.mouse.overUI) || (key === 'mouse2' && input.mouse.overUIRight);
  },
};

/** Keys a brain holds and presses, a frame at a time: what it holds stays down till it lets go, a press lasts a
 *  frame (`frameDone`, after the hero's update). Its stick is the world's way it walks. */
export class BrainKeys implements HeroKeys {
  private readonly held = new Set<string>();
  private readonly tapped = new Set<string>();
  readonly ground = new Vec3();
  foe: Enemy | null = null;
  readonly foePoint = new Vec3();
  get shot(): Vec3 { return this.foe ? this.foePoint : this.ground; }
  readonly stick = { x: 0, y: 0, z: 0 };
  readonly world = true;
  readonly touch = false;

  down(k: string): boolean { return this.held.has(k); }
  pressed(k: string): boolean { return this.tapped.has(k); }
  overUI(): boolean { return false; }

  /** Holds key `k` down from now (a press this frame if it wasn't). */
  hold(k: string): void {
    if (!this.held.has(k)) this.tapped.add(k);
    this.held.add(k);
  }
  /** Lets key `k` go. */
  letGo(k: string): void { this.held.delete(k); }
  /** Lets every key go. */
  letAllGo(): void { this.held.clear(); }
  /** Walks the world's way (`x`, `z`, its length the share of his pace, at most 1). */
  walk(x: number, z: number): void {
    this.stick.x = x;
    this.stick.y = this.stick.z = z;
  }
  /** Aims at `point` on the ground, at foe `foe`'s body if it's given. */
  aimAt(point: { x: number; z: number }, foe: Enemy | null): void {
    this.ground.set(point.x, 0, point.z);
    this.foe = foe;
    if (foe) this.pointAt(foe.pos.x, foe.worldY + foe.height * 0.6, foe.pos.z);
  }
  /** Aims an arrow at `foe` through `point`, its height over the foe's feet: ahead of him, at his head, or past him. */
  aimThrough(point: { x: number; y: number; z: number }, foe: Enemy): void {
    this.ground.set(point.x, 0, point.z);
    this.foe = foe;
    this.pointAt(point.x, foe.worldY + point.y, point.z);
  }
  /** The point on the foe, its height over the floor under it as `input.foePoint`'s is (`launchPitch` adds the floor: given
   *  the world's, every arrow at a foe on the dais went over its head). */
  private pointAt(x: number, y: number, z: number): void {
    this.foePoint.set(x, y - groundHeight(x, z), z);
  }
  /** The frame's presses spent: called after the hero's update. */
  frameDone(): void { this.tapped.clear(); }
}
