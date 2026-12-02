// `lab insights`'s sweep of every place a book is taken from (#964): each table's book and each shelf spot's furthest
// book taken up with the hero stood at its reading place, his hands read on the book frame by frame through the take
// (`BookWatch`: each hand holding it off its rest at its aim on it). A study draws four books at random, and the worst
// places (a table's book, a shelf book at the far end of its spot) went unread run after run; from Kenneth's clip, a
// table's book rose off it flat on his open palm, his arm stretched out short of it.
import { Vec3 } from './sceneApi.ts';
import type { Lab, Pictured } from './lab';
import { BookWatch } from './insightsBooks';
import { G } from '../../../src/state';
import type { EnemyId } from '../../../src/data/enemies';
import { study } from '../../../src/world/studyBooks';
import { beginStudy, leaveStudy, studying } from '../../../src/game/study';
import {
  heroSlots, heroSpots, reachableSpots, sourcePlant, standWorld, tableReachable, type Source,
} from '../../../src/game/studyBooks';

/** how far a hand holding the book may be from its aim on it (m: `insightsBooks.ts`'s) */
const ON_BOOK = 0.04;
/** the most frames a take is followed for, and the frame the worst place's take is pictured at (as the book leaves) */
const TAKE_MOST = 300;
const PICTURE_AT = 48;
/** the most frames Hollis is waited for to sit back down at his table */
const HOLLIS_SEATED = 6000;

/** The book at each table with a way to it, and each shelf spot's book furthest from where he stands for it. */
function everyPlace(): Source[] {
  const places: Source[] = study.spots.flatMap((_, id) => (tableReachable(id) ? [{ kind: 'table' as const, id }] : []));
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
  const hollis = G.arena.rooms.library.folk?.()?.root.getWorldPosition(new Vec3());
  const stand = standWorld(src);
  const byHollis = hollis ? `, Hollis ${Math.hypot(hollis.x - stand.x, hollis.z - stand.z).toFixed(2)} m off` : '';
  if (src.kind !== 'shelf') return `a table${byHollis}`;
  const slot = heroSlots()[src.id];
  return `${slot.at.y.toFixed(2)} m up, ${Math.hypot(slot.at.x - slot.stand.x, slot.at.z - slot.stand.y).toFixed(2)} m `
    + `from where he stands${byHollis}`;
}

/** `src`'s book taken up with him stood at its reading place: how far a hand holding it was off its aim at most (m),
 *  and the frames it was held by a hand still reaching. */
async function takeAt(lab: Lab, foe: EnemyId, src: Source,
  picture?: Pictured[]): Promise<{ off: number; short: number; at: string } | null> {
  sourcePlant.first = src;
  if (!beginStudy(foe)) return null;
  const at = standWorld(src);
  G.player.walkTo = null;
  G.player.place(new Vec3(at.x, G.player.pos.y, at.z), G.player.facing);
  const watch = new BookWatch();
  for (let frame = 0; frame < TAKE_MOST && studying()?.phase !== 'read'; frame++) {
    await lab.step(1);
    watch.sample(studying());
    if (picture && frame === PICTURE_AT) {
      const k = G.player.slot % 4, book = study.closed[k].getWorldPosition(new Vec3());
      const said = `the worst place's take, ${(PICTURE_AT / 60).toFixed(2)} s in: ${src.kind} ${src.id}`;
      picture.push(lab.picture('insights-reach-worst', ['left', 'right', 'back'], [said], { at: book, distance: 1.8 }));
    }
  }
  leaveStudy();
  await lab.step(2);
  return { off: watch.offBook, short: watch.heldShort, at: watch.offBookAt };
}

/** Every table's and shelf spot's book taken up, his hands on it as it moves. */
export async function takesEverywhere(lab: Lab, foe: EnemyId, lines: string[],
  problems: string[]): Promise<Pictured[]> {
  // (Hollis at his table and held there: the game sends no hero where he is, and stood beside him a hero was pushed
  // off his reading place, out of his arm's reach)
  const rounds = G.arena.rooms.library.rounds?.();
  if (rounds) {
    await lab.until(() => rounds.doing === 'reading at his table', HOLLIS_SEATED, 'Hollis never sat back down');
    rounds.hold = true;
  }
  try {
    return await sweep(lab, foe, lines, problems);
  } finally {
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
    if (took.off > worst) {
      worst = took.off;
      worstAt = name;
      worstSrc = src;
    }
    if (took.off > ON_BOOK || took.short > 0) {
      short.push(`${name} ${(took.off * 100).toFixed(1)} cm (${whereSaid(src)}; ${took.at})`);
    }
  }
  lines.push(`a book taken at each of ${places.length} places (every table, each shelf spot's furthest): its hands `
    + `${(worst * 100).toFixed(1)} cm off their aims on it at most (${worstAt || 'none'})`);
  if (short.length) problems.push(`the book moved without his hand on it at ${short.join(', ')}`);
  // (the worst place's take again, pictured as the book leaves its rest)
  const pictured: Pictured[] = [];
  if (worstSrc) await takeAt(lab, foe, worstSrc, pictured);
  return pictured;
}
