// `lab insights`'s runs of one part alone (#964), each a study of its own on a shelf's book: `--film` (and
// `--hollis`, `--beside`), `--eyes`, `--gap`, `--hands`, `--shake`, `--look`, `--read`, `--reach` and `--pose`. The
// whole run is insights.ts.
import { Vec3 } from './sceneApi.ts';
import type { Lab, Pictured, Report } from './lab';
import { G } from '../../../src/state';
import { INSIGHT_DEFS } from '../../../src/data/insights';
import { leaveStudy, studying, studyPlant } from '../../../src/game/study';
import { readerOf, standWorld } from '../../../src/game/studyBooks';
import { goTo } from '../../../src/game/village';
import { study } from '../../../src/world/studyBooks';
import { roundsPlant } from '../../../src/world/scholarRounds';
import { toVillage } from './village';
import { judgeHold, spread } from './insightsBooks';
import { filmHollis, filmStudy } from './insightsFilm';
import { besideHollis } from './insightsBeside';
import { orbitedAtTake, throughTheEyes } from './insightsEyes';
import { throughTheGap } from './insightsGap';
import { handsOnBook } from './insightsHands';
import { lookRoundWhileReading } from './insightsLook';
import { takesEverywhere } from './insightsReach';
import { readKeyAndPutBack } from './insightsReadKey';
import { shakeThroughEyes } from './insightsShake';
import {
  beginWithShelfBook, closedSaid, FOE, intoLibrary, readAtBook, SETTLE, spotsSaid, WALK_MOST, whereHe,
} from './insightsWalk';

/** how long each book is read in the film (s): Hollis's shortest read (`BEAT.read`), long enough to see him read, and
 *  short enough for a strip of three views a picture (at 12 s the page ran out of memory and reloaded) */
const FILM_READ = 6;

/** `--film`: a study of a shelf's book filmed close every 0.25 s; with `--hollis`, Hollis's browse instead, filmed
 *  alike (a run of its own: filmed after a hero's study, the page reloaded itself some two minutes into the command,
 *  not yet looked into). */
export async function filmAlone(lab: Lab, hollis: boolean, beside = false): Promise<Report> {
  const problems: string[] = [], moments: Pictured[] = [];
  await lab.setup({});
  await toVillage(lab);
  G.profile.insights = { met: [FOE], known: {} };
  await intoLibrary(lab, problems);
  const read = INSIGHT_DEFS[FOE]!.read;
  INSIGHT_DEFS[FOE]!.read = FILM_READ * INSIGHT_DEFS[FOE]!.books;
  const lines: string[] = [];
  // (Hollis and the hero turn from the case the same way, for the two films side by side)
  roundsPlant.turnSide = 1;
  try {
    if (beside) {
      moments.push(...(await besideHollis(lab, lines, problems, () => !!beginWithShelfBook())));
      leaveStudy();
    } else if (hollis) {
      moments.push(...(await filmHollis(lab, lines)));
    } else {
      if (!beginWithShelfBook()) return { text: '', problems: ["no study began with a shelf's book"], moments };
      moments.push(...(await filmStudy(lab, G.player.cls.id)));
      leaveStudy();
    }
  } finally {
    INSIGHT_DEFS[FOE]!.read = read;
    roundsPlant.turnSide = null;
  }
  return { text: [...lines, `${moments.length} pictures`].join('\n'), problems, moments };
}

/** `--eyes`: a shelf book's take watched through the eyes, then over the shoulder with the camera turned by the
 *  mouse (`insightsEyes.ts`), each its own study. `canary` plants the two faults those catch, and no other. */
export async function eyesAlone(lab: Lab, canary: boolean): Promise<Report> {
  const lines: string[] = [], problems: string[] = [], moments: Pictured[] = [];
  await lab.setup({});
  await toVillage(lab);
  G.profile.insights = { met: [FOE], known: {} };
  await intoLibrary(lab, problems);
  const read = INSIGHT_DEFS[FOE]!.read;
  INSIGHT_DEFS[FOE]!.read = FILM_READ * INSIGHT_DEFS[FOE]!.books;
  const begin = (): boolean => !!beginWithShelfBook();
  try {
    moments.push(...(await throughTheEyes(lab, lines, problems, begin, canary)));
    leaveStudy();
    await lab.step(SETTLE);
    moments.push(...(await orbitedAtTake(lab, lines, problems, begin, canary)));
    leaveStudy();
  } finally {
    INSIGHT_DEFS[FOE]!.read = read;
  }
  return { text: [...lines, `${moments.length} pictures`].join('\n'), problems, moments };
}

/** `--gap`: the way between Brother Hollis's table and the ladder walked by a click and by a key (`insightsGap.ts`).
 *  `canary` plants the fault that catches, and no other. */
export async function gapAlone(lab: Lab, canary: boolean): Promise<Report> {
  const lines: string[] = [], problems: string[] = [];
  await lab.setup({});
  await toVillage(lab);
  await intoLibrary(lab, problems);
  const moments = await throughTheGap(lab, lines, problems, canary);
  return { text: [...lines, `${moments.length} pictures`].join('\n'), problems, moments };
}

/** `--reach`: a book of every spot at the shelves taken and put back, a hand on it whenever it moves
 *  (`insightsReach.ts`). `canary` has the hero stand still through his half steps. */
export async function reachAlone(lab: Lab, canary: boolean): Promise<Report> {
  const lines: string[] = [], problems: string[] = [];
  await lab.setup({});
  await toVillage(lab);
  G.profile.insights = { met: [FOE], known: {} };
  await intoLibrary(lab, problems);
  spread(lines, problems);
  studyPlant.standsStill = canary;
  const moments = await takesEverywhere(lab, FOE, lines, problems);
  return { text: [...lines, `${moments.length} pictures`].join('\n'), problems, moments };
}

/** how long the study is read in `--read` (s): its bar seen to rise, and a book soon read through */
const KEY_READ = 12;

/** `--read`: a book read by E, put back by E and read by the tracker's button (`insightsReadKey.ts`). */
export async function readAlone(lab: Lab): Promise<Report> {
  const lines: string[] = [], problems: string[] = [];
  await lab.setup({});
  await toVillage(lab);
  G.profile.insights = { met: [FOE], known: {} };
  await intoLibrary(lab, problems);
  const read = INSIGHT_DEFS[FOE]!.read;
  INSIGHT_DEFS[FOE]!.read = KEY_READ;
  try {
    const moments = await readKeyAndPutBack(lab, lines, problems);
    return { text: [...lines, `${moments.length} pictures`].join('\n'), problems, moments };
  } finally {
    INSIGHT_DEFS[FOE]!.read = read;
  }
}

/** how long each book is read in `--hands` (s): long enough for its reads, its canary and its pictures in the read */
const HANDS_READ = 40;

/** `--hands`: the hands on the open book, the hero's as he reads a shelf's book and Hollis's reading standing
 *  (`insightsHands.ts`). `canary` plants the fault that catches, and no other. */
export async function handsAlone(lab: Lab, canary: boolean): Promise<Report> {
  const lines: string[] = [], problems: string[] = [];
  await lab.setup({});
  await toVillage(lab);
  G.profile.insights = { met: [FOE], known: {} };
  await intoLibrary(lab, problems);
  const read = INSIGHT_DEFS[FOE]!.read;
  INSIGHT_DEFS[FOE]!.read = HANDS_READ * INSIGHT_DEFS[FOE]!.books;
  try {
    const moments = await handsOnBook(lab, () => !!beginWithShelfBook(), lines, problems, canary);
    return { text: [...lines, `${moments.length} pictures`].join('\n'), problems, moments };
  } finally {
    INSIGHT_DEFS[FOE]!.read = read;
  }
}

/** how long each book is read in `--shake` (s): a read long enough to hold its page turns, short enough to run fast */
const SHAKE_READ = 8;

/** `--shake`: the view through the eyes read for shake through a shelf book's take, read and put back
 *  (`insightsShake.ts`). `canary` plants the fault that catches, and no other. */
export async function shakeAlone(lab: Lab, canary: boolean): Promise<Report> {
  const lines: string[] = [], problems: string[] = [];
  await lab.setup({});
  await toVillage(lab);
  G.profile.insights = { met: [FOE], known: {} };
  await intoLibrary(lab, problems);
  const read = INSIGHT_DEFS[FOE]!.read;
  INSIGHT_DEFS[FOE]!.read = SHAKE_READ * INSIGHT_DEFS[FOE]!.books;
  try {
    const moments = await shakeThroughEyes(lab, () => !!beginWithShelfBook(), lines, problems, canary);
    return { text: [...lines, `${moments.length} pictures`].join('\n'), problems, moments };
  } finally {
    INSIGHT_DEFS[FOE]!.read = read;
  }
}

/** `--look`: the mouse thrown every way through the eyes as a shelf book is read (`insightsLook.ts`), read at
 *  `SHAKE_READ`. `canary` plants the fault that catches, and no other. */
export async function lookAlone(lab: Lab, canary: boolean): Promise<Report> {
  const lines: string[] = [], problems: string[] = [];
  await lab.setup({});
  await toVillage(lab);
  G.profile.insights = { met: [FOE], known: {} };
  await intoLibrary(lab, problems);
  const read = INSIGHT_DEFS[FOE]!.read;
  INSIGHT_DEFS[FOE]!.read = SHAKE_READ * INSIGHT_DEFS[FOE]!.books;
  try {
    const moments = await lookRoundWhileReading(lab, () => !!beginWithShelfBook(), lines, problems, canary);
    return { text: [...lines, `${moments.length} pictures`].join('\n'), problems, moments };
  } finally {
    INSIGHT_DEFS[FOE]!.read = read;
  }
}

/** His take and read of a shelf's book alone: the study begun at the scroll shelf, a shelf's book walked to, taken at
 *  a hand's height and read beside its shelf, pictured close and as the player sees it, the hold read. */
export async function poseAlone(lab: Lab): Promise<Report> {
  const lines: string[] = [], problems: string[] = [], moments: Pictured[] = [];
  await lab.setup({});
  await toVillage(lab);
  G.profile.insights = { met: [FOE], known: {} };
  await intoLibrary(lab, problems);
  const s = beginWithShelfBook();
  if (!s) return { text: '', problems: [`no study began with a shelf's book: ${spotsSaid()}`], moments };
  const at = standWorld(s.src);
  goTo(at.x, at.z);
  try {
    await lab.until(() => {
      readAtBook();
      return studying()?.phase === 'take';
    }, WALK_MOST, 'never reached the shelf');
  } catch {
    return { text: '', problems: [`never reached the shelf: ${whereHe(at)}`], moments };
  }
  // (each framed on the book, from his sides and behind: he faces the case, and a camera before him stands in it;
  // taken as Hollis takes one, so pictured as he looks it over, shut in his hand)
  const k = G.player.slot % 4;
  const doing = () => readerOf(G.player)?.rounds.doing;
  await lab.until(() => doing() === 'looking a book over', 1500, 'never looked the book over');
  const taking = study.closed[k].getWorldPosition(new Vec3());
  closedSaid(k, lines, problems);
  moments.push(lab.picture('insights-take', ['left', 'right'],
    ['looking the book over, shut in his hand, as Hollis does'], { at: taking, distance: 1.4 }));
  await lab.until(() => studying()?.phase === 'read', 1500, 'never came to read');
  await lab.step(60);
  judgeHold(studying()!, lines, problems);
  const reading = study.open[k].getWorldPosition(new Vec3());
  moments.push(lab.picture('insights-pose', ['left', 'right'],
    ['reading it beside its shelf'], { at: reading, distance: 1.2 }));
  // (his head and the book together from his side, for his neck's bow: from Kenneth's play, he looked down too far)
  const head = G.player.model.joints!.head.getWorldPosition(new Vec3());
  moments.push(lab.picture('insights-pose-neck', ['right'],
    ['his neck as he reads, from his side'], { at: head.clone().lerp(reading, 0.5), distance: 1.6 }));
  moments.push(await lab.screen('insights-pose-screen', ['reading, as the player sees it']));
  leaveStudy();
  return { text: lines.join('\n'), problems, moments };
}
