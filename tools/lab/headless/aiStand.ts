// `lab aifights --mortal`: an AI hero whose Health is really lost, against a few foes, till he falls or the time is up.
// The ranked fights hold his Health at its most (../page/aiHeroFight.ts), so what he does once low is never seen there:
// whether he gets away from the foes, drinks, and comes back.
import { AI_LEVELS, type AiLevel, type AiLevelId } from '../../../src/data/aiHeroes';
import type { Enemy } from '../../../src/entities/enemy';
import { HeroBrain } from '../../../src/entities/heroBrain';
import type { Player } from '../../../src/entities/player';
import { mulberry } from '../../../src/util';
import { ringOfFoes, type FightStage, type Round } from '../page/aiHeroFight';

/** A stage whose hero can lose his Health. */
export interface MortalStage extends FightStage {
  /** his Health held at its most (as each fight begins), or lost as it's struck off him */
  holdHealth: (held: boolean) => void;
}

/** The foes he stands against: the ranked ring, but weaker (of wave 12 they brought none of them low, of wave 30 they
 *  fell him before he can do a thing), and how long at most. */
export const STAND = { foes: 8, wave: 20, far: 12, seconds: 60 };
/** The brain a level's own is held to: his level's, but one who never minds his Health. */
export const TO_THE_DEATH = { heals: 0 };
const FRAME_SECONDS = 1 / 60;

/** What one stand made. */
export interface Stood {
  level: AiLevelId;
  /** how long he lived (s), and whether he outlived the stand (the time up, or every foe felled) */
  lived: number;
  won: boolean;
  felled: number;
  dealt: number;
  draughts: number;
  /** the times he fell under his level's share of Health */
  low: number;
  /** the frames he was low, the nearest foe's distance summed over them, and those with a foe upon him (m) */
  lowFrames: number;
  lowRoom: number;
  lowBeset: number;
}

/** a foe within this of him is upon him (m) */
const UPON = 2.5;

const nearest = (hero: Player, foes: Enemy[]): number => foes.reduce((least, foe) =>
  (foe.alive ? Math.min(least, Math.hypot(foe.pos.x - hero.pos.x, foe.pos.z - hero.pos.z)) : least), Infinity);

const lostBy = (foes: Enemy[]): number =>
  foes.reduce((sum, foe) => sum + (foe.alive ? foe.maxLife - foe.life : foe.maxLife), 0);

/** One stand at `at`: the hero set up afresh and driven by `brain`, his Health his own to lose once the foes are up. */
export async function stand(
  stage: MortalStage,
  at: [number, number],
  level: AiLevelId,
  brainLevel: AiLevel,
  round: Round,
): Promise<Stood> {
  stage.holdHealth(true);
  const hero = await stage.begin();
  const brain = new HeroBrain(hero, brainLevel, mulberry(round.seed));
  const stood: Stood = {
    level, lived: 0, won: false, felled: 0, dealt: 0, draughts: 0, low: 0, lowFrames: 0, lowRoom: 0, lowBeset: 0,
  };
  hero.driveBy({
    keys: brain.keys,
    tell: (action) => {
      if (action.t === 'fire' && action.s === 'potion') stood.draughts++;
    },
  });
  hero.energy = hero.stats.maxEnergy;
  const foes = await ringOfFoes(stage, hero, at, round.turn, null, STAND);
  stage.seed(round.seed);
  stage.holdHealth(false);
  // (what is low is the level's own, whatever brain plays it, so a canary's is read by the same line)
  const lowAt = AI_LEVELS[level].heals;
  let wasLow = false;
  const over = (): boolean => !hero.active || foes.every((foe) => !foe.alive);
  while (stood.lived < STAND.seconds && !over()) {
    await stage.step(1, () => brain.frame(FRAME_SECONDS), () => undefined);
    stood.lived += FRAME_SECONDS;
    const low = hero.active && hero.life / hero.stats.maxLife < lowAt;
    if (low && !wasLow) stood.low++;
    wasLow = low;
    const room = nearest(hero, foes);
    if (!low || !Number.isFinite(room)) continue;
    stood.lowFrames++;
    stood.lowRoom += room;
    if (room < UPON) stood.lowBeset++;
  }
  stood.won = hero.active;
  stood.felled = foes.filter((foe) => !foe.alive).length;
  stood.dealt = lostBy(foes);
  brain.letAll();
  hero.bot = null;
  stage.holdHealth(true);
  return stood;
}

/** Many stands as one line of numbers. */
interface Stands { won: number; lived: number; low: number; draughts: number; room: number; beset: number }

function standsOf(stands: Stood[]): Stands {
  const sum = (part: (stood: Stood) => number): number => stands.reduce((total, stood) => total + part(stood), 0);
  const frames = Math.max(1, sum((stood) => stood.lowFrames));
  return {
    won: sum((stood) => Number(stood.won)),
    lived: sum((stood) => stood.lived) / stands.length,
    low: sum((stood) => stood.low),
    draughts: sum((stood) => stood.draughts),
    room: sum((stood) => stood.lowRoom) / frames,
    beset: sum((stood) => stood.lowBeset) / frames,
  };
}

const standsSaid = (stands: Stood[]): string => {
  const { won, lived, low, draughts, room, beset } = standsOf(stands);
  return `outlived ${won} of ${stands.length}, ${lived.toFixed(1)} s each; low ${low} times, ${draughts} draughts, `
    + `the nearest foe ${room.toFixed(1)} m off then and on him ${Math.round(beset * 100)}% of it`;
};

/** A hero's stands at each level, by his own brain and by one who fights to the death, said and judged: over his levels
 *  together his own must outlive more stands, have the foes on him less while low, and drink. */
export function standsRead(
  hero: string,
  levels: { level: AiLevelId; own: Stood[]; other: Stood[] }[],
): { lines: string[]; problems: string[] } {
  const lines = [hero];
  for (const { level, own, other } of levels) {
    lines.push(`  ${level}: ${standsSaid(own)}`, `    to the death: ${standsSaid(other)}`);
  }
  const mine = standsOf(levels.flatMap(({ own }) => own));
  const others = standsOf(levels.flatMap(({ other }) => other));
  const problems: string[] = [];
  if (!mine.low) problems.push(`${hero}: never low, so nothing was read`);
  if (!mine.draughts) problems.push(`${hero}: drank nothing in ${mine.low} times low`);
  if (mine.won <= others.won) {
    problems.push(`${hero}: fights to the death (outlived ${mine.won} stands, ${others.won} minding nothing)`);
  }
  if (mine.beset >= others.beset) {
    problems.push(`${hero}: doesn't get away when low (a foe on him ${Math.round(mine.beset * 100)}% of it)`);
  }
  return { lines, problems };
}
