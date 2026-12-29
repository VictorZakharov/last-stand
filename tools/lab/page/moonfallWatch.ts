// Lunaveil's Moonfall as `lab foelook --shots film --front` plays it: the hero walks out from under her mark, then in
// to her side as her stars come down, or stands and is struck. What must hold of the flight is read each frame.
import type { Enemy } from '../../../src/entities/enemy';
import { MOONFALL } from '../../../src/data/foes/lunaveil';
import { FALL_AT } from '../../../src/entities/lunaSky';
import { G } from '../../../src/state';
import { lineClear } from '../../../src/world/navigation';

/** how long he takes to see the mark (s) */
const REACTS = 0.3;
/** how far past the mark's edge he walks, and how near her he comes as she lies there (m) */
const CLEAR = 0.7;
const BESIDE = 2.7;
/** how high she must be seen to climb (m) */
const ALOFT = 0.9 * MOONFALL.height;
/** the ways he may run, and how far each must be clear of props (m) */
const WAYS = 16;
const RUN = 4.5;

/** One of her flights watched frame by frame, and the hero walked through it. */
export class MoonfallWatch {
  /** whether he gets out of the way of the next one */
  dodging = true;
  private high = 0;
  private guarded = false;
  private reachedAloft = false;
  private hidden = false;
  private openAfter = false;
  private marked = false;
  private way: [number, number] | null = null;
  private readonly foe: Enemy;

  constructor(foe: Enemy) {
    this.foe = foe;
  }

  /** How far into her flight she is (s), or -1. */
  private get time(): number {
    const { action } = this.foe;
    return action?.name === 'moonfall' ? action.t : -1;
  }

  /** Where he walks in this frame of it, or null where he does as he likes. */
  stick(): [number, number] | null {
    const { time, foe } = this;
    if (time < 0) return null;
    const hero = G.player;
    const x = hero.pos.x - foe.pos.x, z = hero.pos.z - foe.pos.z;
    const far = Math.hypot(x, z);
    if (!this.dodging || time < FALL_AT.marked + REACTS) return [0, 0];
    if (time < FALL_AT.lands) {
      this.way ??= wayOut(x, z);
      return far < MOONFALL.radius + hero.radius + CLEAR ? this.way : [0, 0];
    }
    return time < FALL_AT.free && far > BESIDE ? [-x / far, -z / far] : [0, 0];
  }

  /** Reads the frame just stepped. */
  look(): void {
    const { time, foe } = this;
    if (time < 0) return;
    const body = foe.model.head!.parent!;
    const under = Math.hypot(G.player.pos.x - foe.pos.x, G.player.pos.z - foe.pos.z) < MOONFALL.radius;
    if (time >= FALL_AT.marked && time < FALL_AT.marked + REACTS) this.marked ||= under;
    this.high = Math.max(this.high, body.position.y);
    if (time > FALL_AT.gone + 0.1 && time < FALL_AT.lands - 0.1) {
      this.guarded = true;
      if (!foe.invulnerable || !foe.buried) this.reachedAloft = true;
      if (foe.aura?.visible) this.hidden = true;
    }
    if (time > FALL_AT.lands + 0.1) this.openAfter = !foe.invulnerable && !foe.buried && foe.weak > 0 || this.openAfter;
  }

  /** What was wrong with the flight just ended, `lost` of his life with it; the next is read afresh. */
  faults(lost: number): string[] {
    const { foe } = this;
    const least = this.dodging ? 0 : 1;
    const found = [
      !this.marked && 'she never marked him',
      this.high < ALOFT && `she climbed only ${this.high.toFixed(1)} m`,
      (!this.guarded || this.reachedAloft) && 'she could be struck out of reach',
      this.hidden && 'her aura stayed on the floor without her',
      !this.openAfter && 'her heart never opened in the crater',
      (foe.invulnerable || foe.buried) && 'nothing reaches her after she is up',
      this.dodging && lost > 0 && 'a hero who walked out of the mark was struck',
      lost < least && 'a hero who stood under her was not struck',
    ];
    this.high = 0;
    this.way = null;
    this.guarded = this.reachedAloft = this.hidden = this.openAfter = this.marked = false;
    return found.filter(fault => fault !== false);
  }
}

/** The way out nearest straight away from her that no prop stands in, as a player who looks about him takes: ran
 *  straight at a bush, he stood against it till she struck. */
export function wayOut(x: number, z: number, run = RUN): [number, number] {
  const { pos, radius } = G.player;
  const straight = Math.atan2(z, x);
  for (let turn = 0; turn < WAYS; turn++) {
    const side = turn % 2 ? 1 : -1;
    const angle = straight + side * Math.ceil(turn / 2) * 2 * Math.PI / WAYS;
    const way: [number, number] = [Math.cos(angle), Math.sin(angle)];
    if (lineClear(pos.x, pos.z, pos.x + way[0] * run, pos.z + way[1] * run, radius)) return way;
  }
  return [1, 0];
}
