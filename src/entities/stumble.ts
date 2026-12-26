// A foe thrown off its balance by a heavy blow (the Maul's): it goes the way the blow went in a few steps, each shorter than
// the last, leaning that way until its feet are under it again. A small one goes metres, a big one is moved a little on its
// feet. How far is told with the blow (combat/damage.ts `throwOffBalance`), so every co-op game walks it the same.

export interface Way { x: number; z: number }

/** `far`: how far a man-sized foe goes from a tap and from a blow held to its full strength (m). A step is some `step` m and
 *  `beat` s. `stands` s more pass before it has its wits back, up to `reels` more by the blow's strength. `bulk`: how fast
 *  bulk takes from the way it goes. `leans`: how far over it is as it's thrown (rad) */
export const STUMBLE = { far: [1.25, 2.6], step: 0.55, beat: 0.23, least: 0.42, stands: 0.12, reels: 0.75, bulk: 1.5, leans: [0.2, 0.42] } as const;

const share = (from: readonly [number, number], k: number): number => from[0] + (from[1] - from[0]) * Math.min(1, Math.max(0, k));

/** How far (m) a foe of bulk `heft` (`EnemyDef.heft`) and `radius` is sent by a blow of `strength` (0 a tap, 1 held whole). */
export function stumbleOf(heft: number, radius: number, strength: number): number {
  const small = Math.min(1.25, Math.max(0.7, 0.5 / radius));
  return share(STUMBLE.far, strength) * small / Math.max(1, heft) ** STUMBLE.bulk;
}

/** How long it takes over it (s): by its steps. */
export const stumbleTime = (metres: number): number => Math.max(STUMBLE.least, STUMBLE.beat * (1 + metres / STUMBLE.step));

/** How long the blow leaves it stunned (s): its steps, then what the strength of the blow is worth. */
export const stumbleStun = (metres: number, strength: number): number =>
  stumbleTime(metres) + STUMBLE.stands + STUMBLE.reels * Math.min(1, Math.max(0, strength));

export class Stumble {
  private age = 0;
  readonly way: Way;
  private readonly metres: number;
  private readonly lasts: number;
  private readonly leansBy: number;

  constructor(way: Way, metres: number) {
    this.way = way;
    this.metres = metres;
    this.lasts = stumbleTime(metres);
    this.leansBy = share(STUMBLE.leans, (metres - STUMBLE.far[0]) / (STUMBLE.far[1] - STUMBLE.far[0]));
  }

  get over(): boolean { return this.age >= this.lasts; }

  /** Its speed along its way now (m/s): off at once and slower with each step; over its time it comes to its metres. */
  get speed(): number { return this.over ? 0 : 2 * this.metres / this.lasts * (1 - this.age / this.lasts); }

  /** How far it leans over along its way (rad): thrown over it, then caught, a little past upright as it stops. */
  get lean(): number {
    const u = this.age / this.lasts;
    if (u >= 1) return 0;
    const thrown = Math.min(1, u / 0.18);
    return this.leansBy * thrown * thrown * (3 - 2 * thrown) * Math.cos(u * Math.PI * 0.72) * (1 - u);
  }

  step(dt: number): void { this.age += dt; }
}
