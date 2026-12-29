// How far past the spot he's sent to a hero goes before he stands on it, and the two faults planted that a walk's stop
// is checked by. Read some frames after he came near alone, the Warrior a metre past and on his way back passed for one
// who had stopped 0.7 m off, and the Ranger's 0.4 m went unseen.
import { G } from '../../../src/state';
import { Player } from '../../../src/entities/player';
import type { Vec3 } from '../../../src/engine/api/index.ts';

/** how near the spot he is as the way he comes to it is read (m) */
const NEARS = 0.6;

/** A hero's walk to `spot` watched: `read` each frame, then `most`, the furthest past it he went (m). */
export class PastSpot {
  most = 0;
  /** the way he came to it (a unit along the ground), once he's near */
  private way: { x: number; z: number } | null = null;

  constructor(private readonly spot: Vec3) {}

  read(): void {
    const { pos } = G.player;
    const x = pos.x - this.spot.x;
    const z = pos.z - this.spot.z;
    const off = Math.hypot(x, z);
    if (!this.way) {
      if (off > NEARS || off < 1e-3) return;
      this.way = { x: -x / off, z: -z / off };
    }
    this.most = Math.max(this.most, x * this.way.x + z * this.way.z);
  }
}

/** The walk's methods a fault is planted in; a commit from before them, which an A/B runs this on, has neither. */
interface Walks {
  wayPace?: (near: number, speed: number) => number;
  walkAfter?: (to: Vec3) => void;
}

/** `name` of every hero's walk replaced by `planted` until the returned call. */
function plant<Name extends keyof Walks>(name: Name, planted: NonNullable<Walks[Name]>): () => void {
  const walks = Player.prototype as unknown as Walks;
  const real = walks[name];
  if (!real) throw new Error(`lab: walkPast: the hero has no ${name} to plant a fault in`);
  walks[name] = planted;
  return () => {
    walks[name] = real;
  };
}

/** The walk slowed over its last metre alone, whatever his speed and weight, as it was. */
export const slowsLate = (): (() => void) => plant('wayPace', (near, speed) => speed * Math.min(1, near));

/** A spot that moves on ahead of him braked for as one that stands. */
export const brakesForAll = (): (() => void) => plant('walkAfter', function walkAfter(this: Player, to: Vec3) {
  this.walkTo = to;
});
