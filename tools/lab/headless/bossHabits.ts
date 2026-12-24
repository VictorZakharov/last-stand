// `lab bosshabits`: how a boss meets a player's habits. A hero walked by a habit, never casting, against one boss with
// no helpers: how many of its slams and bolts land on him a minute. A habit that ignores what comes should be caught,
// and one that answers what it's shown should not, or a blow can't be dodged.
import { DANGERS, insideOf, type Danger } from '../../../src/combat/dangers';
import { setLogSink } from '../../../src/combat/damage';
import { ARENA } from '../../../src/data/balance';
import { BOSS_AI, ENEMIES } from '../../../src/data/enemies';
import { fanAt, heroIn, readHero } from '../../../src/entities/bossReads';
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
export type Habit = typeof HABITS[number];

/** A boss, where it fights and the habit that meets it. */
export interface HabitJob { boss: EnemyId; biome: BiomeId; habit: Habit; seconds: number; seed: number }

/** What landed on him, its slams and fans begun, the longest he had to walk out of a ring (m), and how
 *  far from him each led fan's aim was as its bolts reached it (m). */
export interface Met { slams: number; bolts: number; slamsBegun: number; fansBegun: number; deepest: number; missed: number[] }

const FRAME_SECONDS = 1 / 60;
const NEVER = 1e9;
/** how far off it each habit keeps (m) */
const KEEPS: Record<Habit, number> = { still: 9, runs: 9, weaves: 9, hovers: 7, leaves: 3, turns: 9 };
/** a person's time to see a thing and answer it (s) */
const REACTS = 0.3;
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

/** The ring he has seen and stands in, `REACTS` s after it showed. */
function ringSeen(hero: Player, now: number): Danger | null {
  return DANGERS.find((danger) => now - danger.made >= REACTS && danger.until > now
    && insideOf(danger, hero.pos.x, hero.pos.z) > -hero.radius - CLEAR_BY) ?? null;
}

/** One habit's walk a frame, and what it keeps from frame to frame. */
class Walk {
  private side = 1;
  private turnAt = WEAVES_EVERY;
  private fans = 0;

  constructor(private readonly habit: Habit) {}

  /** The way he walks at `now` (s into the fight), `fans` thrown so far, the last at `thrownAt`. */
  way(hero: Player, boss: Enemy, now: number, clock: number, fans: number, thrownAt: number): { x: number; z: number } {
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
      const ring = ringSeen(hero, clock);
      if (ring) return offWall(hero, wayTo(ring.x0, ring.z0, hero.pos.x, hero.pos.z));
    }
    if (habit === 'still') return { x: 0, z: 0 };
    const moves = habit === 'runs' || habit === 'weaves' || habit === 'turns';
    const winding = habit === 'hovers' && boss.action?.name === 'slam' && boss.action.t >= REACTS;
    if (winding) return offWall(hero, wayTo(boss.pos.x, boss.pos.z, hero.pos.x, hero.pos.z));
    return offWall(hero, roundIt(hero, boss, KEEPS[habit], moves ? this.side : 0));
  }
}

/** The habit's fight: what of the boss's landed on him over `seconds`. */
export async function meet(stage: MortalStage, clock: () => number, job: HabitJob): Promise<Met> {
  await loadFoe(job.boss);
  stage.holdHealth(true);
  const hero = await stage.begin();
  const keys = new BrainKeys();
  hero.driveBy({ keys, tell: () => undefined });
  stage.seed(job.seed);
  hero.place(new Vec3(0, 0, MIDDLE + KEEPS[job.habit]), 0);
  const boss = stage.spawnFoe(job.boss, new Vec3(0, 0, MIDDLE), WAVE);
  await stage.until(() => !boss.spawning, 600, `the ${job.boss} never rose`);
  // (no helpers: what lands is its own)
  boss.brain.summonT = NEVER;
  const met: Met = { slams: 0, bolts: 0, slamsBegun: 0, fansBegun: 0, deepest: 0, missed: [] };
  const aims: { x: number; z: number; at: number }[] = [];
  setLogSink((hit) => {
    if (hit.dealt) return;
    if (hit.by?.attack === 'slam') met.slams++;
    else if (hit.by?.attack === 'bolt') met.bolts++;
  });
  const walk = new Walk(job.habit);
  let now = 0;
  let last: Enemy['action'] = null;
  let fans = 0;
  let thrownAt = 0;
  const before = (): void => {
    const way = walk.way(hero, boss, now, clock(), fans, thrownAt);
    const long = Math.max(1, Math.hypot(way.x, way.z));
    keys.walk(way.x / long, way.z / long);
  };
  while (now < job.seconds) {
    await stage.step(1, before, () => keys.frameDone());
    now += FRAME_SECONDS;
    const action = boss.action;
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

/** The bosses that fight as `ai: 'boss'`, and where. */
export const habitBosses = (): { boss: EnemyId; biome: BiomeId }[] => [
  { boss: 'colossus', biome: 'crypt' },
  { boss: 'thornheart', biome: 'forest' },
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
