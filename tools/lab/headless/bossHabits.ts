// `lab bosshabits`: how a boss meets a player's habits. A hero walked by a habit, never casting, against one boss with
// no helpers: how many of its slams and bolts land on him a minute. A habit that ignores what comes should be caught,
// and one that answers what it's shown should not, or a blow can't be dodged.
import { DANGERS, insideOf } from '../../../src/combat/dangers';
import { setLogSink } from '../../../src/combat/damage';
import { ARENA } from '../../../src/data/balance';
import { BOSS_AI, ENEMIES } from '../../../src/data/enemies';
import { checkPhase } from '../../../src/entities/bossKit';
import { steerClear } from '../../../src/world/navigation';
import { G } from '../../../src/state';
import { fanAt, heroIn, readHero } from '../../../src/entities/bossReads';
import { ringsShown } from '../../../src/entities/cantor';
import { loadFoe } from '../../../src/entities/bosses';
import { BrainKeys } from '../../../src/entities/heroKeys';
import { Vec3 } from '../../../src/engine/api/index.ts';
import type { EnemyId } from '../../../src/data/enemies';
import type { Enemy } from '../../../src/entities/enemy';
import type { Player } from '../../../src/entities/player';
import type { BiomeId } from '../../../src/data/biomes';
import type { MortalStage } from './aiStand';

/** The habits: standing still far off; running round it one way; turning back all the time; walking in as it rests
 *  and off as it winds up; and two who answer what they see: `leaves` stands close and walks out of a ring, `turns`
 *  runs round it and turns back as each fan leaves its hand. */
export const HABITS = ['still', 'runs', 'weaves', 'hovers', 'leaves', 'turns'] as const;
/** Player behaviour repeated during a boss fight. */
export type Habit = typeof HABITS[number];

/** A boss, where it fights and the habit that meets it. */
export interface HabitJob {
  boss: EnemyId;
  biome: BiomeId;
  habit: Habit;
  seconds: number;
  seed: number;
  /** the phase it's met in (its first by default), and the boss that rises with it */
  phase?: number;
  twin?: EnemyId;
}

/** What landed on him, its slams and fans begun, the longest he had to walk out of a ring (m), and how
 *  far from him each led fan's aim was as its bolts reached it (m). */
export interface Met {
  slams: number;
  bolts: number;
  slamsBegun: number;
  fansBegun: number;
  deepest: number;
  missed: number[];
  /** every hit by the attack that dealt it, and every attack begun */
  landed: Record<string, number>; begun: Record<string, number>;
  /** how far he walked in all (m) */
  walked: number }

const FRAME_SECONDS = 1 / 60;
const NEVER = 1e9;
/** how far off it each habit keeps (m) */
const KEEPS: Record<Habit, number> = { still: 9, runs: 9, weaves: 9, hovers: 7, leaves: 3, turns: 9 };
/** a person's time to see a thing and answer it (s) */
const REACTS = 0.3;
/** how far off a later boss one who leaves its rings stands: within its reach, off its body (m) */
const BY_IT = 6;
/** how often one who weaves turns back (s) */
const WEAVES_EVERY = 0.9;
/** how hard he steers back onto his distance for each metre he's off it, and how far off it he may stand still (m) */
const BACK_ONTO = 0.6;
const NEAR_ENOUGH = 0.4;
/** how far inside the wall a hero who runs round it keeps the middle of his round (m) */
const MIDDLE = 5;
/** how near the wall he turns along it (m), and how far inwards then, against along it */
const NEAR_WALL = 3;
const INWARD = 0.2;
/** how far ahead he walks round a prop (m) */
const PROPS_SEEN = 2.5;
/** held up under this pace (m/s) for so long (s) he turns back, and walks off for so long (s) */
const HELD = { under: 2, after: 0.5, back: 0.35 };
/** how far inside a choir's ring he keeps (m) */
const IN_CHOIR = 1.5;
/** the ways out of a ring he looks along, how finely and how far (m) */
const OUT = { ways: 24, step: 0.2, most: 8 };
/** how far past a ring's edge he walks (m) */
const CLEAR_BY = 0.3;

/** The unit way from (x0, z0) to (x1, z1). */
function wayTo(x0: number, z0: number, x1: number, z1: number): { x: number; z: number; far: number } {
  const far = Math.hypot(x1 - x0, z1 - z0) || 1e-6;
  return { x: (x1 - x0) / far, z: (z1 - z0) / far, far };
}

/** His walk round the boss at `keeps` m, turned `side` (1, -1; 0 stands once there). */
function roundIt(hero: Player, boss: Enemy, keeps: number, side: number): { x: number; z: number } {
  const off = wayTo(boss.pos.x, boss.pos.z, hero.pos.x, hero.pos.z);
  const back = (keeps - off.far) * BACK_ONTO;
  if (!side) return Math.abs(keeps - off.far) < NEAR_ENOUGH ? { x: 0, z: 0 } : { x: off.x * back, z: off.z * back };
  return { x: off.z * side + off.x * back, z: -off.x * side + off.z * back };
}

/** His way turned along the wall once it's near him, instead of into it. */
function offWall(hero: Player, way: { x: number; z: number }): { x: number; z: number } {
  const out = wayTo(0, 0, hero.pos.x, hero.pos.z);
  const into = way.x * out.x + way.z * out.z;
  if (out.far < ARENA.radius - NEAR_WALL || into <= 0) return way;
  const side = way.x * out.z - way.z * out.x >= 0 ? 1 : -1;
  return { x: out.z * side - out.x * INWARD, z: -out.x * side - out.z * INWARD };
}

/** His way round the props in it. */
function roundProps(hero: Player, way: { x: number; z: number }): { x: number; z: number } {
  const long = Math.hypot(way.x, way.z);
  if (long < 0.05) return way;
  const out = { x: 0, z: 0 };
  steerClear(hero.pos.x, hero.pos.z, hero.radius, way.x / long, way.z / long, PROPS_SEEN, out);
  return { x: out.x * long, z: out.z * long };
}

/** The shortest way out of every ring he has seen, `REACTS` s after each showed; null while he stands in none. */
function wayOut(hero: Player, now: number): { x: number; z: number } | null {
  const seen = DANGERS.filter((danger) => now - danger.made >= REACTS && danger.until > now);
  const inOne = (x: number, z: number): boolean =>
    seen.some((danger) => insideOf(danger, x, z) > -hero.radius - CLEAR_BY);
  if (!inOne(hero.pos.x, hero.pos.z)) return null;
  const blocked = (x: number, z: number): boolean => Math.hypot(x, z) > ARENA.radius - hero.radius
    || G.arena.obstacles.some((prop) => Math.hypot(prop.x - x, prop.z - z) < prop.r + hero.radius);
  let best = { x: 0, z: 0, far: Infinity };
  for (let turn = 0; turn < OUT.ways; turn++) {
    const x = Math.sin((turn / OUT.ways) * Math.PI * 2);
    const z = Math.cos((turn / OUT.ways) * Math.PI * 2);
    let far = OUT.step;
    while (far < OUT.most && inOne(hero.pos.x + x * far, hero.pos.z + z * far)) {
      if (blocked(hero.pos.x + x * far, hero.pos.z + z * far)) far = Infinity;
      far += OUT.step;
    }
    if (far < best.far) best = { x, z, far };
  }
  return best;
}

/** His way out of a corner: held up by something for `HELD.after` s, he
 * turns back the way he came for `HELD.back` s. */
class Unstuck {
  private readonly was = new Vec3();
  private held = 0;
  private until = -1;

  /** The way he walks at `now` where he wanted `way`; true with it as he turns back. */
  way(hero: Player, way: { x: number; z: number }, now: number): { way: { x: number; z: number }; turned: boolean } {
    const gone = Math.hypot(hero.pos.x - this.was.x, hero.pos.z - this.was.z) / FRAME_SECONDS;
    this.was.copy(hero.pos);
    const wants = Math.hypot(way.x, way.z) > 0.5;
    if (now < this.until) return { way: this.back(hero), turned: false };
    this.held = wants && gone < HELD.under ? this.held + FRAME_SECONDS : Math.max(0, this.held - FRAME_SECONDS);
    if (this.held < HELD.after) return { way, turned: false };
    this.held = 0;
    this.until = now + HELD.back;
    return { way: this.back(hero), turned: true };
  }

  /** Off what holds him: straight away from the nearest prop. */
  private back(hero: Player): { x: number; z: number } {
    let near = { x: 0, z: 0, off: Infinity };
    for (const prop of G.arena.obstacles) {
      const off = Math.hypot(prop.x - hero.pos.x, prop.z - hero.pos.z) - prop.r;
      if (off < near.off) near = { x: prop.x, z: prop.z, off };
    }
    return wayTo(near.x, near.z, hero.pos.x, hero.pos.z);
  }
}

/** One habit's walk a frame, and what it keeps from frame to frame. */
class Walk {
  private side = 1;
  private readonly unstuck = new Unstuck();
  private turnAt = WEAVES_EVERY;
  private fans = 0;

  constructor(private readonly habit: Habit, private readonly first: boolean) {}

  /** `way`, round the props, and turned back where something holds him up. */
  walk(
    hero: Player,
    boss: Enemy,
    now: number,
    clock: number,
    fans: number,
    thrownAt: number
  ): { x: number; z: number } {
    const wanted = roundProps(hero, this.way(hero, boss, now, clock, fans, thrownAt));
    const { way, turned } = this.unstuck.way(hero, wanted, now);
    if (turned) this.side = -this.side;
    return way;
  }

  /** The way he'd walk at `now` (s into the fight), `fans` thrown so far, the last at `thrownAt`. */
  private way(
    hero: Player,
    boss: Enemy,
    now: number,
    clock: number,
    fans: number,
    thrownAt: number
  ): { x: number; z: number } {
    const { habit } = this;
    if (habit === 'weaves' && now >= this.turnAt) {
      this.turnAt += WEAVES_EVERY;
      this.side = -this.side;
    }
    if (habit === 'turns' && fans !== this.fans && now - thrownAt >= REACTS) {
      this.fans = fans;
      this.side = -this.side;
    }
    if (habit === 'leaves' || habit === 'turns') {
      const out = wayOut(hero, clock);
      if (out) return out;
    }
    if (habit === 'still') return { x: 0, z: 0 };
    const moves = habit === 'runs' || habit === 'weaves' || habit === 'turns';
    const winding =
      habit === 'hovers' && (!this.first || boss.action?.name === 'slam') && (boss.action?.t ?? 0) >= REACTS;
    if (winding) return offWall(hero, wayTo(boss.pos.x, boss.pos.z, hero.pos.x, hero.pos.z));
    // (inside a choir's ring, as anyone keeps: outside it the ground hurts)
    const most = ringsShown[0] ? ringsShown[0].radius - IN_CHOIR : Infinity;
    const keeps = Math.min(most, habit === 'leaves' && !this.first ? BY_IT : KEEPS[habit]);
    return offWall(hero, roundIt(hero, boss, keeps, moves ? this.side : 0));
  }
}

/** The habit's fight: what of the boss's landed on him over `seconds`. */
export async function meet(stage: MortalStage, clock: () => number, job: HabitJob): Promise<Met> {
  await loadFoe(job.boss);
  if (job.twin) await loadFoe(job.twin);
  stage.holdHealth(true);
  const hero = await stage.begin();
  const keys = new BrainKeys();
  hero.driveBy({ keys, tell: () => undefined });
  stage.seed(job.seed);
  hero.place(new Vec3(0, 0, MIDDLE + KEEPS[job.habit]), 0);
  const boss = stage.spawnFoe(job.boss, new Vec3(0, 0, MIDDLE), WAVE);
  const twin = job.twin ? stage.spawnFoe(job.twin, new Vec3(TWIN_BESIDE, 0, MIDDLE), WAVE) : null;
  await stage.until(() => !boss.spawning && !twin?.spawning, 900, `the ${job.boss} never rose`);
  if (job.phase) enterPhase(boss, job.phase);
  // (no helpers: what lands is its own)
  boss.brain.summonT = NEVER;
  const met: Met = {
    slams: 0,
    bolts: 0,
    slamsBegun: 0,
    fansBegun: 0,
    deepest: 0,
    missed: [],
    landed: {},
    begun: {},
    walked: 0,
  };
  const was = hero.pos.clone();
  const count = (sums: Record<string, number>, name: string): void => {
    sums[name] = (sums[name] ?? 0) + 1;
  };
  const aims: { x: number; z: number; at: number }[] = [];
  setLogSink((hit) => {
    if (hit.dealt) return;
    count(met.landed, hit.by?.attack ?? 'other');
    if (hit.by?.attack === 'slam') met.slams++;
    else if (hit.by?.attack === 'bolt') met.bolts++;
  });
  const first = boss.def.ai === 'boss';
  const walk = new Walk(job.habit, first);
  let now = 0;
  let last: Enemy['action'] = null;
  let lastTwin: Enemy['action'] = null;
  let answered: Enemy['action'] = null;
  let hauling = false;
  let fans = 0;
  let thrownAt = 0;
  const before = (): void => {
    const way = walk.walk(hero, boss, now, clock(), fans, thrownAt);
    const long = Math.max(1, Math.hypot(way.x, way.z));
    keys.walk(way.x / long, way.z / long);
  };
  while (now < job.seconds) {
    // (no brood: no one here clears it)
    for (const foe of G.enemies) if (foe.alive && foe !== boss && foe !== twin) foe.dispose();
    G.enemies = G.enemies.filter((foe) => foe === boss || foe === twin);
    await stage.step(1, before, () => keys.frameDone());
    now += FRAME_SECONDS;
    met.walked += Math.hypot(hero.pos.x - was.x, hero.pos.z - was.z);
    was.copy(hero.pos);
    const action = boss.action;
    if (twin?.action && twin.action !== lastTwin) count(met.begun, twin.action.name);
    lastTwin = twin?.action ?? null;
    // (the Twins' chain hauled tight, which is neither twin's action)
    const hauls = (boss.brain.snapAt ?? 0) > 0;
    if (hauls && !hauling) count(met.begun, 'chain');
    hauling = hauls;
    if (action && action !== last) count(met.begun, action.name);
    if (!first) {
      // (each blow let go is a throw he may answer)
      if (action?.events[0]?.done && action !== answered) {
        answered = action;
        fans++;
        thrownAt = now;
      }
      last = action;
      continue;
    }
    if (action && action !== last) {
      if (action.name === 'slam') {
        met.slamsBegun++;
        const ring = DANGERS.at(-1);
        if (ring) met.deepest = Math.max(met.deepest, insideOf(ring, hero.pos.x, hero.pos.z) + hero.radius);
      } else if (action.name === 'cast') met.fansBegun++;
    }
    if (action?.name === 'cast') {
      // (each of its two fans is a throw he may answer)
      const thrown = action.events.filter(({ done }) => done).length;
      const count = (met.fansBegun - 1) * 2 + thrown;
      if (count > fans) {
        fans = count;
        thrownAt = now;
        if (count % 2 === 0) {
          const to = fanAt(boss, hero);
          const flight = Math.hypot(to.x - boss.pos.x, to.z - boss.pos.z) / boss.def.projectile!.speed;
          aims.push({ x: to.x, z: to.z, at: now + flight });
        }
      }
    }
    while (aims[0] && aims[0].at <= now) {
      const aim = aims.shift()!;
      met.missed.push(Math.hypot(aim.x - hero.pos.x, aim.z - hero.pos.z));
    }
    last = action;
  }
  setLogSink(null);
  hero.bot = null;
  return met;
}

/** the wave the bosses are met at: their first */
const WAVE = 5;

/** how far beside it a boss's twin rises (m) */
const TWIN_BESIDE = 5;

/** Boss `boss` worn down into phase `phase`, as a hero's blows would. */
function enterPhase(boss: Enemy, phase: number): void {
  boss.life = boss.maxLife * (boss.def.bossKit!.phases[phase].below - 0.01);
  checkPhase(boss, 1);
}

/** The bosses met, where, and what rises with them; the later ones in their first phase and their last. */
export const habitBosses = (): Pick<HabitJob, 'boss' | 'biome' | 'phase' | 'twin'>[] => [
  { boss: 'colossus', biome: 'crypt' },
  { boss: 'thornheart', biome: 'forest' },
  { boss: 'cantor', biome: 'crypt' },
  { boss: 'cantor', biome: 'crypt', phase: 2 },
  { boss: 'twinslab', biome: 'crypt', twin: 'twinreliquary' },
  { boss: 'twinslab', biome: 'crypt', phase: 1 },
  { boss: 'stag', biome: 'forest' },
  { boss: 'stag', biome: 'forest', phase: 1 },
  { boss: 'rootmother', biome: 'forest' },
  { boss: 'rootmother', biome: 'forest', phase: 2 },
  { boss: 'deepstone', biome: 'crypt' },
  { boss: 'deepstone', biome: 'crypt', phase: 2 },
];

/** What a boss reads of a hero (`BOSS_AI.reads`), with `given` of it changed. */
export function readsSet(given: Record<string, number>): void {
  Object.assign(BOSS_AI.reads, given);
}

/** Boss `id`'s warning changed (s): the canary's slam no one can leave. */
export function warnsFor(id: EnemyId, seconds: number): void {
  (ENEMIES[id] as { windup: number }).windup = seconds;
}

/** A dedicated server's copy of a hero: placed as his reports come, its `vel` never set (src/headless/heroCopy.ts). */
const COPY = { reports: 20, steps: 30, pace: 6.4, round: 9, seconds: 6, ahead: 0.75 };

/** How far off (m) a boss reads such a copy running round it, `COPY.ahead` s on: the middle of its last seconds. */
export function copyMissed(): number {
  const boss = { brain: {}, pos: new Vec3() } as unknown as Enemy;
  const copy = { slot: 1, radius: 0.45, pos: new Vec3(), vel: new Vec3() } as unknown as Player;
  const placed = (seconds: number): { x: number; z: number } => {
    const turn = (seconds * COPY.pace) / COPY.round;
    return { x: Math.sin(turn) * COPY.round, z: Math.cos(turn) * COPY.round };
  };
  const off: number[] = [];
  for (let step = 0; step < COPY.seconds * COPY.steps; step++) {
    const now = step / COPY.steps;
    const at = placed(Math.floor(now * COPY.reports) / COPY.reports);
    copy.pos.set(at.x, 0, at.z);
    readHero(boss, copy, 1 / COPY.steps);
    if (now < COPY.seconds / 2) continue;
    const read = heroIn(boss, copy, COPY.ahead, BOSS_AI.reads.leadMost);
    const stood = placed(now + COPY.ahead);
    off.push(Math.hypot(read.x - stood.x, read.z - stood.z));
  }
  return off.sort((a, b) => a - b)[Math.floor(off.length / 2)];
}
