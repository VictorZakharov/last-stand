// `lab aifights --cover`: a foe held still behind a prop (a pillar, a tree, a standing stone) and an AI hero before it,
// neither in the other's sight. A hero who plays well walks to where he has a clear shot; one who doesn't ask what is
// in the way shoots the prop till it breaks (from the owner: "they shoot into obstacles, until broken").
import { Projectile } from '../../../src/combat/projectiles';
import type { AiLevel, AiLevelId } from '../../../src/data/aiHeroes';
import { Vec3 } from '../../../src/engine/api/index.ts';
import { HeroBrain } from '../../../src/entities/heroBrain';
import { G } from '../../../src/state';
import type { Obstacle } from '../../../src/types';
import { mulberry } from '../../../src/util';
import { inObstacle } from '../../../src/world/collision';
import type { Round } from '../page/aiHeroFight';
import type { MortalStage } from './aiStand';

/** How far before the prop he stands and how far behind it the foe does (m past its side), how tall and how thick the
 *  least prop is that hides a foe (m), how far from the arena's middle it stands (m), and how long he has (s). */
const COVER = { before: 4, behind: 2.5, tall: 1.6, thick: 0.28, from: 5, to: 21, seconds: 12, wave: 30 };
const FRAME_SECONDS = 1 / 60;
/** the ways round a prop tried for a stand with room for both */
const WAYS = 16;
/** How soon the foe must be hurt in every stand (s), and the most shots a stand may put into props (Easy's stray far
 *  off his foe). */
const MOST = { reach: 8, wasted: 1, wastedEasy: 3 };

/** What one stand made. */
export interface Covered {
  level: AiLevelId;
  /** his shots that ended in a prop */
  wasted: number;
  /** when the foe was first hurt (s; the stand's length: never) */
  reached: number;
  /** when a shot of his first ended past the cover, struck or missed (s; the stand's length: never) */
  past: number;
  /** the props broken by the end */
  broken: number;
  dealt: number;
  /** where he stood every half second from the prop's far side (m along the line to the foe, m off it), and what he
   *  had in hand (`--detail`) */
  walked: string[];
}

interface Stand { hero: Vec3; foe: Vec3 }

/** The stands this arena has: each prop tall and thick enough with room for both, one way round it each. */
function standsHere(turn: number): Stand[] {
  const tall = (prop: Obstacle): boolean => {
    const far = Math.hypot(prop.x, prop.z);
    return prop.h >= COVER.tall && prop.r >= COVER.thick && far >= COVER.from && far <= COVER.to;
  };
  const stands: Stand[] = [];
  for (const prop of G.arena.obstacles.filter(tall)) {
    for (let way = 0; way < WAYS; way++) {
      const angle = turn + (way / WAYS) * Math.PI * 2;
      const spot = (out: number): Vec3 =>
        new Vec3(prop.x + Math.sin(angle) * out, 0, prop.z + Math.cos(angle) * out);
      const hero = spot(prop.r + COVER.before);
      const foe = spot(-prop.r - COVER.behind);
      if (inObstacle(hero, 0.6) || inObstacle(foe, 0.6)) continue;
      if (Math.max(Math.hypot(hero.x, hero.z), Math.hypot(foe.x, foe.z)) > G.arena.radius - 3) continue;
      stands.push({ hero, foe });
      break;
    }
  }
  return stands;
}

/** a shot first seen this near him left his hands; further off, it's a splinter of one that struck (m) */
const HIS_OWN = 3;

/** `hero`'s shots that end in a prop short of `foe` counted till `stop` (one that flew by it is his aim's miss). */
function countWasted(hero: Vec3, foe: Vec3): {
  count: () => number;
  past: () => number;
  ends: () => string[];
  stop: () => void;
} {
  const flight = Projectile.prototype as unknown as {
    meetsProp: (...step: number[]) => boolean;
    update: (...step: number[]) => boolean;
  };
  const { meetsProp, update } = flight;
  let ends: string[] = [];
  let ended = 0;
  flight.update = function followed(this: Projectile, ...step: number[]): boolean {
    const from = this.pos.clone();
    const flying = update.apply(this, step);
    if (!flying && !this.hostile) {
      if (own.get(this)) ended++;
      const spot = (at: Vec3): string => [at.x, at.y, at.z].map((axis) => axis.toFixed(1)).join(' ');
      ends.push(`[${spot(from)} to ${spot(this.pos)}]`);
    }
    return flying;
  };
  const own = new WeakMap<Projectile, boolean>();
  let wasted = 0;
  flight.meetsProp = function counted(this: Projectile, ...step: number[]): boolean {
    const near = Math.hypot(this.pos.x - hero.x, this.pos.z - hero.z) < HIS_OWN;
    if (!own.has(this)) own.set(this, !this.hostile && near);
    const met = meetsProp.apply(this, step);
    if (met && own.get(this) && this.pos.distanceTo(hero) < foe.distanceTo(hero)) wasted++;
    return met;
  };
  return {
    count: () => wasted,
    past: () => ended - wasted,
    ends: () => {
      const told = ends;
      ends = [];
      return told;
    },
    stop: () => {
      flight.update = update;
      flight.meetsProp = meetsProp;
    },
  };
}

/** How many of the arena's breakable props stand. */
function standing(): number {
  const props = G.arena.obstacles.map(({ prop }) => prop);
  return new Set(props.filter((prop) => prop && !prop.broken)).size;
}

/** One stand: `index` says which of the arena's. */
export async function covered(
  stage: MortalStage,
  level: AiLevelId,
  brainLevel: AiLevel,
  round: Round,
  index: number,
): Promise<Covered> {
  stage.holdHealth(true);
  const hero = await stage.begin();
  const stands = standsHere(round.turn);
  if (!stands.length) {
    const props = G.arena.obstacles.map(({ x, z, r, h }) =>
      `${Math.hypot(x, z).toFixed(0)}:${r.toFixed(2)}x${h.toFixed(1)}`);
    const said = props.join(' ');
    throw new Error(`no prop of this arena hides a foe (how far off, how thick and tall: ${said})`);
  }
  // (dealt round the arena, a prime's step apart, so the stands are of every kind of prop)
  const at = stands[(index * 7) % stands.length];
  hero.place(at.hero, Math.atan2(at.foe.x - at.hero.x, at.foe.z - at.hero.z));
  const brain = new HeroBrain(hero, brainLevel, mulberry(round.seed));
  hero.driveBy({ keys: brain.keys, tell: () => undefined });
  hero.energy = hero.stats.maxEnergy;
  const foe = stage.spawnFoe('husk', at.foe, COVER.wave);
  await stage.until(() => !foe.spawning, 240, 'the foe never rose');
  stage.seed(round.seed);
  const before = standing();
  let nextTold = 0;
  const shots = countWasted(hero.pos, at.foe);
  const { seconds } = COVER;
  const made: Covered = { level, wasted: 0, reached: seconds, past: seconds, broken: 0, dealt: 0, walked: [] };
  const place = ({ x, z }: { x: number; z: number }): string => `${x.toFixed(1)} ${z.toFixed(1)}`;
  made.walked.push(`foe at ${place(at.foe)}, up ${foe.worldY.toFixed(2)} of ${foe.height.toFixed(2)}, `
    + `he at ${place(at.hero)}`);
  const line = new Vec3().subVectors(at.foe, at.hero).normalize();
  try {
    for (let time = 0; time < COVER.seconds && foe.alive; time += FRAME_SECONDS) {
      await stage.step(1, () => {
        // (it stays behind its cover, whatever strikes it, and walks nowhere: a ranger led it by its walk, and missed)
        foe.pos.x = at.foe.x;
        foe.pos.z = at.foe.z;
        foe.vel.set(0, 0, 0);
        brain.frame(FRAME_SECONDS);
      }, () => undefined);
      if (time >= nextTold) {
        nextTold += 0.5;
        const [dx, dz] = [hero.pos.x - at.hero.x, hero.pos.z - at.hero.z];
        const [along, off] = [dx * line.x + dz * line.z, dx * line.z - dz * line.x];
        const inHand = (hero.casting ?? hero.channel)?.skill.def.impl ?? '-';
        made.walked.push(`${along.toFixed(1)},${off.toFixed(1)} ${inHand} ${shots.count()}`, ...shots.ends());
      }
      if (shots.past() > 0) made.past = Math.min(made.past, time);
      if (foe.life < foe.maxLife) made.reached = Math.min(made.reached, time);
    }
  } finally {
    shots.stop();
    brain.letAll();
    hero.bot = null;
  }
  made.wasted = shots.count();
  made.broken = before - standing();
  made.dealt = foe.alive ? foe.maxLife - foe.life : foe.maxLife;
  return made;
}

/** A hero's stands at a level, said and judged. */
export function coveredRead(who: string, stands: Covered[], detail = false): { line: string; problems: string[] } {
  const sum = (part: (stand: Covered) => number): number => stands.reduce((total, stand) => total + part(stand), 0);
  const wasted = sum((stand) => stand.wasted) / stands.length;
  // (Easy often misses: a shot of his past the cover will do)
  const late = stands.filter((stand) =>
    Math.min(stand.reached, stand.level === 'easy' ? stand.past : Infinity) > MOST.reach).length;
  const reached = sum((stand) => stand.reached) / stands.length;
  const each = stands.map((stand) => `\n    ${stand.wasted} wasted, hurt at ${stand.reached.toFixed(1)} s: `
    + stand.walked.join(' | ')).join('');
  const dealt = Math.round(sum((stand) => stand.dealt) / stands.length);
  const line = `${who}: ${wasted.toFixed(1)} shots into props a stand, ${sum((stand) => stand.broken)} props broken, `
    + `the foe first hurt after ${reached.toFixed(1)} s, dealt ${dealt}`
    + (late ? `, ${late} of ${stands.length} past ${MOST.reach} s` : '') + (detail ? each : '');
  const problems: string[] = [];
  const most = stands[0].level === 'easy' ? MOST.wastedEasy : MOST.wasted;
  if (wasted > most) problems.push(`${who}: shoots into cover (${wasted.toFixed(1)} shots a stand)`);
  if (late) problems.push(`${who}: the foe behind cover was unhurt after ${MOST.reach} s in ${late} stands`);
  return { line, problems };
}
