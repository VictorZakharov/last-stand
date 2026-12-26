// The foes a Power Strike is filmed and judged on: three husks about the hero and a Brute behind them, stood up again
// before each strike. Each strike must become a Power Strike and put every husk it reaches on the ground, and each must
// be on its feet again after it; the Brute, too big for it, must stay on his.
import type { Enemy } from '../../../src/entities/enemy';
import type { Player } from '../../../src/entities/player';
import type { Vec3 } from '../../../src/engine/api/index.ts';
import type { Strike } from '../../../src/combat/heldStrikes';
import { POWER_STRIKE } from '../../../src/data/powerStrike';
import type { Lab } from './lab';

/** where each stands, ahead of the hero and to his left (m): in a row across for most, in a line for a thrust */
const ACROSS = [[1.8, 0], [1.6, 0.9], [1.6, -0.9]] as const;
const IN_LINE = [[1.8, 0], [3.4, 0.15], [5, -0.15]] as const;
const BRUTE_AT = [5.2, 2.6] as const;
/** how long before each press they're stood up again (60ths of a second) */
const READIED = 24;

/** What one strike did. */
interface Struck {
  peaked: boolean;
  downed: Set<Enemy>;
  rose: Set<Enemy>;
}

export class PowerPack {
  private readonly husks: Enemy[];
  private readonly brute: Enemy;
  private readonly struck: Struck[];
  private stood: [Enemy, Vec3][] = [];
  private bruteFell = false;

  constructor(lab: Lab, private readonly hero: Player, first: Enemy, private readonly ways: { forward: Vec3; left: Vec3 },
    private readonly presses: readonly { strike: Strike; at: number }[]) {
    const facing = Math.atan2(-ways.forward.x, -ways.forward.z);
    const spot = ([ahead, aside]: readonly [number, number]) => this.spot(ahead, aside);
    this.husks = [first, ...ACROSS.slice(1).map((at) => lab.spawnFoe('husk', spot(at), { facing }))];
    this.brute = lab.spawnFoe('brute', spot(BRUTE_AT), { facing });
    this.struck = presses.map(() => ({ peaked: false, downed: new Set(), rose: new Set() }));
    for (const foe of [...this.husks, this.brute]) foe.life = 1e6;
  }

  private spot(ahead: number, aside: number): Vec3 {
    return this.hero.pos.clone().addScaledVector(this.ways.forward, ahead).addScaledVector(this.ways.left, aside);
  }

  /** The pack readied before each press, and what the strike before it does watched. */
  step(tick: number): void {
    const next = this.presses.findIndex(({ at }) => tick === at - READIED);
    if (next >= 0) this.standUp(this.presses[next].strike);
    for (const foe of [...this.husks, this.brute]) foe.cd = 20;
    const now = this.presses.findLastIndex(({ at }) => tick >= at);
    if (now < 0) return;
    const struck = this.struck[now];
    if (!this.hero.casting?.fired && !this.husks.some((foe) => foe.felled)) this.hold();
    struck.peaked ||= !!this.hero.casting?.motion?.peak;
    for (const foe of this.husks) {
      if (foe.felled) struck.downed.add(foe);
      else if (struck.downed.has(foe)) struck.rose.add(foe);
    }
    this.bruteFell ||= !!this.brute.felled;
  }

  private standUp(strike: Strike): void {
    const places = strike === 'poke' ? IN_LINE : ACROSS;
    this.husks.forEach((foe, k) => {
      foe.pos.copy(this.spot(places[k][0], places[k][1]));
      foe.knock.set(0, 0, 0);
      foe.facing = Math.atan2(this.hero.pos.x - foe.pos.x, this.hero.pos.z - foe.pos.z);
    });
    this.brute.pos.copy(this.spot(...BRUTE_AT));
    this.stood = [...this.husks, this.brute].map((foe) => [foe, foe.pos.clone()]);
    this.hero.energy = this.hero.stats.maxEnergy;
    this.hero.cooldowns.delete(POWER_STRIKE);
  }

  /** They wait where they were stood till the strike lands: free, they walked into him as he held it. */
  private hold(): void {
    for (const [foe, at] of this.stood) {
      foe.pos.copy(at);
      foe.vel.set(0, 0, 0);
    }
  }

  report(): string {
    const said = this.struck.map(({ peaked, downed, rose }, k) => `${this.presses[k].strike}: `
      + `${peaked ? 'a Power Strike' : 'NO Power Strike'}, ${downed.size} of 3 husks down, ${rose.size} up again`);
    return `Power Strikes on three husks and a Brute: ${said.join('; ')}`;
  }

  problems(): string[] {
    const faults = this.struck.flatMap(({ peaked, downed, rose }, k) => {
      const { strike } = this.presses[k];
      const found: string[] = [];
      if (!peaked) found.push(`the ${strike} held never became a Power Strike`);
      if (downed.size < 3) found.push(`the ${strike} put ${downed.size} of 3 husks on the ground`);
      if (rose.size < downed.size) found.push(`${downed.size - rose.size} husks never got up from the ${strike}`);
      return found;
    });
    return this.bruteFell ? [...faults, 'the Brute was knocked flat'] : faults;
  }
}
