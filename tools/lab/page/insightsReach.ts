// `lab insights`'s sweep of every place a book is taken from (#964; alone, `--reach`): each shelf spot's furthest book
// taken up with the hero stood at its reading place and put back, his hands read on the book frame by frame through
// both
// (`BookWatch`: the book in his hand off its shelf, his beats Hollis's). A study draws four books at random, and
// the worst places (a shelf
// book at the far end of its spot) went unread run after run; from Kenneth's clip, a book rose flat on his open palm,
// his arm stretched out short of it.
import { Vec3 } from './sceneApi.ts';
import type { Lab, Pictured } from './lab';
import { BookWatch, ON_BOOK } from './insightsBooks';
import { G } from '../../../src/state';
import type { EnemyId } from '../../../src/data/enemies';
import { INSIGHT_DEFS } from '../../../src/data/insights';
import { study } from '../../../src/world/studyBooks';
import { beginStudy, leaveStudy, studying } from '../../../src/game/study';
import { readAtBook } from './insightsWalk';
import {
  heroSlots, heroSpots, reachableSpots, sourcePlant, standWorld, type Source,
} from '../../../src/game/studyBooks';
import { builtRoom } from './roomFrame';

/** the most frames a take and its put back are followed for, how long each book is read between them (s), and the frame
 *  the worst place's take is pictured at (as the book leaves) */
const TAKE_MOST = 2400;
const READ_BRIEFLY = 1;
const PICTURE_AT = 48;
/** the most frames Hollis is waited for to sit back down at his table */
const HOLLIS_SEATED = 6000;

/** Each shelf spot's book furthest from where he stands for it. */
function everyPlace(): Source[] {
  const places: Source[] = [];
  heroSpots().forEach((spot, i) => {
    if (!reachableSpots(i)) return;
    const far = spot.slots.reduce((a, b) => {
      const [sa, sb] = [heroSlots()[a].at, heroSlots()[b].at];
      return Math.hypot(sb.x - spot.stand.x, sb.z - spot.stand.y) > Math.hypot(sa.x - spot.stand.x, sa.z - spot.stand.y)
        ? b : a;
    });
    places.push({ kind: 'shelf', id: far });
  });
  return places;
}

/** where `src`'s book is from its reading place (a shelf's: its height and how far along the floor) */
function whereSaid(src: Source): string {
  const hollis = builtRoom('library').folk?.()?.root.getWorldPosition(new Vec3());
  const stand = standWorld(src);
  const byHollis = hollis ? `, Hollis ${Math.hypot(hollis.x - stand.x, hollis.z - stand.z).toFixed(2)} m off` : '';
  const slot = heroSlots()[src.id];
  return `${slot.at.y.toFixed(2)} m up, ${Math.hypot(slot.at.x - slot.stand.x, slot.at.z - slot.stand.y).toFixed(2)} m `
    + `from where he stands${byHollis}`;
}

/** `src`'s book taken up with him stood at its reading place, and put back: how far a hand holding it was off its aim
 *  at most (m), where, and whether he put it back. */
async function takeAt(lab: Lab, foe: EnemyId, src: Source,
  picture?: Pictured[]): Promise<{ off: number; at: string; putBack: boolean } | null> {
  sourcePlant.first = src;
  if (!beginStudy(foe)) return null;
  const at = standWorld(src);
  G.player.walkTo = null;
  G.player.place(new Vec3(at.x, G.player.pos.y, at.z), G.player.facing);
  const watch = new BookWatch();
  let putting = false, putBack = false;
  for (let frame = 0; frame < TAKE_MOST && !putBack; frame++) {
    if (!putting) readAtBook();
    await lab.step(1);
    const phase = studying()?.phase;
    putBack = putting && phase !== 'put';
    putting ||= phase === 'put';
    if (!putBack) watch.sample(studying());
    if (picture && frame === PICTURE_AT) {
      const k = G.player.slot % 4, book = study.closed[k].getWorldPosition(new Vec3());
      const said = `the worst place's take, ${(PICTURE_AT / 60).toFixed(2)} s in: ${src.kind} ${src.id}`;
      picture.push(lab.picture('insights-reach-worst', ['left', 'right', 'back'], [said], { at: book, distance: 1.8 }));
    }
  }
  leaveStudy();
  await lab.step(2);
  return { off: watch.offBook, at: watch.offBookAt, putBack };
}

/** Every shelf spot's book taken up and put back, his hands on it as it moves. */
export async function takesEverywhere(lab: Lab, foe: EnemyId, lines: string[],
  problems: string[]): Promise<Pictured[]> {
  // (Hollis at his table and held there: the game sends no hero where he is, and stood beside him a hero was pushed
  // off his reading place, out of his arm's reach)
  const rounds = builtRoom('library').rounds?.();
  if (rounds) {
    await lab.until(() => rounds.doing === 'reading at his table', HOLLIS_SEATED, 'Hollis never sat back down');
    rounds.hold = true;
  }
  const insight = INSIGHT_DEFS[foe]!, read = insight.read;
  insight.read = READ_BRIEFLY * insight.books;
  try {
    return await sweep(lab, foe, lines, problems);
  } finally {
    insight.read = read;
    if (rounds) rounds.hold = false;
  }
}

/** `takesEverywhere`'s takes, Hollis held at his table. */
async function sweep(lab: Lab, foe: EnemyId, lines: string[], problems: string[]): Promise<Pictured[]> {
  const places = everyPlace();
  let worst = 0, worstAt = '', worstSrc: Source | null = null;
  const short: string[] = [];
  for (const src of places) {
    const took = await takeAt(lab, foe, src);
    const name = `${src.kind} ${src.id}`;
    if (!took) {
      problems.push(`no study began at ${name}`);
      continue;
    }
    if (!took.putBack) problems.push(`${name} was never put back (${TAKE_MOST} frames)`);
    if (took.off > worst) {
      worst = took.off;
      worstAt = name;
      worstSrc = src;
    }
    if (took.off > ON_BOOK) {
      short.push(`${name} ${(took.off * 100).toFixed(1)} cm (${whereSaid(src)}; ${took.at})`);
    }
  }
  lines.push(`a book taken and put back at each of ${
    places.length} places (each shelf spot's furthest): his right wrist `
    + `${(worst * 100).toFixed(1)} cm off its aim on it at most (${worstAt || 'none'})`);
  if (short.length) problems.push(`the book moved without his hand on it at ${short.join(', ')}`);
  // (the worst place's take again, pictured as the book leaves its rest)
  const pictured: Pictured[] = [];
  if (worstSrc) await takeAt(lab, foe, worstSrc, pictured);
  return pictured;
}
