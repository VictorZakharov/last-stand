// Lunaveil's gusts, swoops and poison dust as `lab foelook --shots film --front` plays them: the hero steps out of a
// marked fan or lane each time, and out of the dust after a tick of it. What must hold of each is read every frame.
import type { Enemy } from '../../../src/entities/enemy';
import { DUST, GUST, SWOOP } from '../../../src/data/foes/lunaveil';
import { dustRadius } from '../../../src/entities/lunaPowder';
import { RUN } from '../../../src/entities/lunaWind';
import { G } from '../../../src/state';
import { lineClear } from '../../../src/world/navigation';

/** how long he takes to see a mark, and how long into the dust he stands for its first tick (s) */
const REACTS = 0.3;
const TASTES = 0.12;
/** how far he steps to the side, how far past the dust's edge he goes, and how far she must fly in a swoop (m) */
const STEP = 3.6;
const CLEAR = 0.8;
const FLIES = 6;

type Way = [number, number];

/** One of her wing attacks watched frame by frame, and the hero walked through it. */
export class WingWatch {
  private beat = -1;
  private way: Way = [0, 0];
  private walked = 0;
  private flew = 0;
  private hits = 0;
  private outsideHits = 0;
  private escaped = false;
  private seen = false;
  private readonly foe: Enemy;
  private readonly foeLast = { x: 0, z: 0 };

  constructor(foe: Enemy) {
    this.foe = foe;
  }

  /** Read afresh, for the attack about to begin. */
  begin(): void {
    this.beat = -1;
    this.flew = this.hits = this.outsideHits = 0;
    this.escaped = this.seen = false;
    this.foeLast.x = this.foe.pos.x;
    this.foeLast.z = this.foe.pos.z;
  }

  /** Where he walks in this frame of it, or null where none of these is on. */
  stick(): Way | null {
    const { action } = this.foe;
    if (action?.name === 'gust') return this.aside(action.t, GUST.every, GUST.warn);
    if (action?.name === 'swoop') return this.aside(action.t, RUN, SWOOP.warn);
    if (action?.name === 'dust') return this.outOfDust(action.t);
    return null;
  }

  /** A step square to her mark, afresh for each: it comes every `every` s and strikes `warn` s after. */
  private aside(time: number, every: number, warn: number): Way {
    const beat = Math.floor(time / every);
    const since = time - beat * every;
    if (beat !== this.beat) {
      this.beat = beat;
      this.walked = 0;
      this.way = this.sideways();
    }
    if (since < REACTS || since > warn + 0.25 || this.walked > STEP) return [0, 0];
    this.walked += G.player.vel.length() / 60;
    return this.way;
  }

  /** The side of her line to him that he has room to step to, the one towards the arena's middle first. */
  private sideways(): Way {
    const { pos, radius } = G.player;
    const x = pos.x - this.foe.pos.x, z = pos.z - this.foe.pos.z;
    const far = Math.hypot(x, z) || 1;
    const inward = Math.sign(-pos.x * z / far + pos.z * x / far) || 1;
    for (const side of [inward, -inward]) {
      const way: Way = [side * z / far, -side * x / far];
      if (lineClear(pos.x, pos.z, pos.x + way[0] * STEP, pos.z + way[1] * STEP, radius)) return way;
    }
    return [0, 0];
  }

  private cloud(): { x: number; z: number } | null {
    return G.scene.children.find((child) => child.name === 'lunaveilDust')?.position ?? null;
  }

  private outOfDust(time: number): Way {
    const cloud = this.cloud();
    if (!cloud || time < DUST.gather + DUST.flight + TASTES) return [0, 0];
    if (this.beat < 0) {
      this.beat = 0;
      this.way = this.sideways();
    }
    const { pos, radius } = G.player;
    const off = Math.hypot(pos.x - cloud.x, pos.z - cloud.z);
    return off > dustRadius(this.foe.bossPhase) + radius + CLEAR ? [0, 0] : this.way;
  }

  /** After each frame, with the life he lost in it. */
  look(lost: number): void {
    const { foe, foeLast } = this;
    this.flew += Math.hypot(foe.pos.x - foeLast.x, foe.pos.z - foeLast.z);
    foeLast.x = foe.pos.x;
    foeLast.z = foe.pos.z;
    if (foe.action?.name !== 'dust') return;
    const cloud = this.cloud();
    if (!cloud) return;
    this.seen = true;
    const { pos, radius } = G.player;
    const outside = Math.hypot(pos.x - cloud.x, pos.z - cloud.z) > dustRadius(foe.bossPhase) + radius;
    if (outside && this.hits) this.escaped = true;
    if (lost > 0) this.hits++;
    if (lost > 0 && outside) this.outsideHits++;
  }

  /** What was wrong with attack `name`, `lost` of his life with it. */
  faults(name: string, lost: number): string[] {
    const found = name === 'dust' ? [
      !this.seen && 'her dust was never seen',
      (!this.hits || this.hits >= DUST.pulses) && `${this.hits} ticks of dust struck him`,
      !this.escaped && 'he never got out of her dust',
      this.outsideHits > 0 && 'dust poisoned him outside its circle',
    ] : [
      lost > 0 && `struck by a ${name} he stepped out of`,
      name === 'swoop' && this.flew < FLIES && `she flew only ${this.flew.toFixed(1)} m of a swoop`,
    ];
    return found.filter((fault) => fault !== false);
  }
}
