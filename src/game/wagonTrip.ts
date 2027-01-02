import { EAST_SILL, GATE_WALK, leavingZ, RAIDS, roadSlope, roadX, WAGON_END, WAGON_START } from '../data/wagon.ts';

export type TripPhase = 'departure' | 'escort' | 'ambush' | 'arrival' | 'lost' | 'delivered';
type Position = { x: number; z: number };
// The route and bridge run north, towards decreasing Z. Only lag behind
// the axle counts. A scout ahead or out on the flank never stops the team.
export function waitForEscort(axleZ: number, heroZ: number, waiting: boolean) {
  return heroZ - axleZ > (waiting ? 7 : 12);
}

export const WAGON_HEALTH = 100;
// The same point in ward coordinates is BANK. Leave the 25 cm before
// the reverse threshold clear, even when the hero takes a small step.
export const atHandover = (z: number) => z <= WAGON_END;

/** The hero can scout ahead, turn back, or leave the road entirely. The
 * vehicle waits for company, never for a kill count or a scripted battle. */
export class WagonTrip {
  phase: TripPhase;
  z = WAGON_START;
  health = WAGON_HEALTH;
  cleared = 0;
  encountered = 0;
  raidIndex = -1;
  private passed = 0;
  time = 0;
  clock = 0;
  speed = 0;
  waiting = false;
  private crossing?: Position;
  get x() { return roadX(this.z); }

  readonly escort: boolean;
  readonly returning: boolean;
  constructor(escort = true, returning = false) {
    this.returning = returning;
    this.escort = escort;
    if (returning) this.z = WAGON_END;
    this.phase = escort ? 'departure' : 'escort';
  }

  private enter(phase: TripPhase) {
    this.phase = phase;
    this.time = 0;
  }

  strike() {
    if (this.escort && this.phase === 'ambush') this.health = Math.max(0, this.health - 8);
  }

  /** The road and the village are separate collision spaces. When the
   * player steps back through the arch, keep the cart in sight and let
   * it coast to the ordinary waiting distance. Walking to the north end
   * of town must never count as scouting ahead out on the road. */
  byVillage(dt: number, depth: number) {
    if (!this.escort || this.phase !== 'escort' && this.phase !== 'ambush') return;
    this.clock += dt;
    this.advanceTeam(dt, EAST_SILL + Math.max(0, depth));
  }

  private advanceTeam(dt: number, heroZ: number) {
    this.waiting = waitForEscort(this.z, heroZ, this.waiting);
    const pace = this.waiting ? 0 : 1.272 + 0.388 * Math.min(1, (this.z - WAGON_END) / 5);
    this.speed += Math.min(1.8 * dt, Math.max(-3.2 * dt, pace - this.speed));
    this.z = Math.max(WAGON_END, this.z - this.speed * dt / Math.hypot(1, roadSlope(this.z)));
  }

  step(dt: number, hero: Position, alive: boolean, enemies: number, skip = false, handover = atHandover(hero.z)) {
    this.time += dt;
    this.clock += dt;
    if (this.phase === 'lost' || this.phase === 'delivered') return;
    // The player is still on the road and vulnerable until enterWard.
    if (!alive || this.health === 0) {
      this.crossing = undefined;
      return this.enter('lost');
    }
    if (this.phase === 'arrival') {
      // Walking away before the team reaches the sill cancels the
      // approach. Keep the same cargo and cleared ambushes.
      if (!this.crossing || Math.hypot(hero.x - this.crossing.x, hero.z - this.crossing.z) <= 2) return;
      this.crossing = undefined;
      this.enter('escort');
      return;
    }
    if (this.phase === 'departure') {
      if (this.time >= GATE_WALK || skip) {
        this.z = skip ? WAGON_START : leavingZ(this.time);
        this.speed = skip ? 0 : 1.225;
        this.enter('escort');
      }
      return;
    }
    if (this.escort) this.advanceTeam(dt, hero.z);
    else this.z = hero.z;

    if (!enemies && this.phase === 'ambush') {
      this.cleared = this.encountered;
      this.enter('escort');
    }
    while (this.passed < RAIDS.length) {
      const index = this.returning ? RAIDS.length - 1 - this.passed : this.passed;
      const next = RAIDS[index];
      const beyond = this.returning ? hero.z - next.z : next.z - Math.min(hero.z, this.z);
      if (beyond < 0) break;
      // Ordinary highwaymen watch the road. Keep to the woods to pass
      // them unseen. Never stage a missed band 24 m ahead at the gates.
      if (!this.escort) {
        if (beyond > (this.returning ? 1 : 4)) {
          this.passed++;
          continue;
        }
        if (Math.abs(hero.x - this.x) > 4.5) break;
      }
      this.raidIndex = index;
      this.passed++;
      this.encountered++;
      this.enter('ambush');
      break;
    }
    // The 3 m approach offers directions, not sanctuary. If a band is
    // still attacking, stay in that fight until enterWard can take over.
    if (this.phase === 'ambush' && !handover) return;
    const together = Math.max(this.z, hero.z);
    if (this.z <= WAGON_END && together <= WAGON_END + 3 && Math.abs(hero.x - this.x) < 4.2 &&
        !this.waiting) {
      this.crossing = { x: hero.x, z: hero.z };
      this.enter('arrival');
    }
  }
}
