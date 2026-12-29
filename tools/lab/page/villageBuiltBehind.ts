// `lab village`'s heroes built behind the lobby (from play: "keep loading the game in the background, as long as it
// does not slow down the player"): the hall's heroes and the spares let go, then built again behind the live lobby a
// piece a frame (`buildBehind` in game/behind.ts), each frame's building timed by the browser's own clock. `canary`
// builds them all in one frame, as they were built before the lobby showed.
import { realWait, type Lab } from './lab';
import * as hall from '../../../src/game/hall';
import * as behind from '../../../src/game/behind';
import { G } from '../../../src/state';
import { Player } from '../../../src/entities/player';
import { perfClock } from '../../../src/ui/perfHud';
import { CLASS_IDS } from '../../../src/data/classes/index';
import { toLobby } from './hallMoves';
import { BuildingWait, finishHeroesQueued, queueAllAtOnce } from './behindQueue';
import type { LightsChecked } from './villageLights';

/** the most a frame's building may take (ms): its pieces take 1 to 10 ms on the owner's PC, the coat's cut the longest
 *  (`tunicCut`, one call), and now and then a collection's pause lands in one; a hero built whole took 100 to 170 */
const MOST_MS = 30;
/** the frames the building may take at most (at 60 frames a second, 10 s: the hall is a walk away from the start) */
// (five heroes took 780 frames on a lent laptop held to 86% of its clock, each piece timed by the browser's clock:
// at 600 the two spares were never reached, and it read as 3 heroes built for 5)
const MOST_FRAMES = 1500;
/** the slowest pieces listed */
const SLOWEST_LISTED = 8;

/** The browser's own clock (the page's `performance.now` is the lab's, which stands still within a frame). */
function realNow(): number {
  const clock = (window as unknown as { __labClock: { realNow: () => number } }).__labClock;
  return clock.realNow();
}

/** What the frames building behind the lobby took. */
interface Building {
  frames: number;
  pieces: number;
  /** the longest frame's building and its longest piece (ms) */
  longest: number;
  piece: number;
  /** the slowest pieces, each as `behind.behindFrame` names it, with its time (ms) */
  slowest: { name: string; ms: number }[];
  done: boolean;
  /** each frame a hero was built in, and the piece named slowest there (the build's, if it was behind the lobby) */
  made: string[];
  /** what's still queued, said, if it never finished */
  left: string;
}

/** Frames run until every hero is built and nothing is building behind the lobby, each frame's building read as
 *  `perfClock` timed it. The game queues a hero as the one before is done (`queueLobbyWork` in main.ts), so the
 *  queue stands empty between two: ended at the first empty one, it read 1 hero built for 5. */
async function frameByFrame(lab: Lab): Promise<Building> {
  const building: Building = {
    frames: 0, pieces: 0, longest: 0, piece: 0, slowest: [], done: false, made: [], left: '',
  };
  const wait = new BuildingWait(MOST_FRAMES, realNow);
  const before = Player.built;
  const heroesLeft = (): boolean => Player.built - before < HEROES && building.frames < MOST_FRAMES;
  while (wait.more(building.frames) || heroesLeft()) {
    const was = Player.built;
    await lab.step(1);
    // (the browser let go each frame: the guide's pictures, queued behind the heroes, wait a piece a frame for a
    // boss's file and the card's fence, which come on its own time, and never let go they spun every frame away)
    await realWait(behind.behindFrame.pieces ? 0 : 5);
    const piece = behind.behindFrame.slowest || 'not behind';
    if (Player.built > was) building.made.push(`frame ${building.frames}: ${piece}`);
    building.frames++;
    building.pieces += behind.behindFrame.pieces;
    building.longest = Math.max(building.longest, behind.behindFrame.ms);
    building.piece = Math.max(building.piece, behind.behindFrame.longest);
    building.slowest.push({ name: behind.behindFrame.slowest, ms: behind.behindFrame.longest });
  }
  building.slowest = building.slowest.sort((a, b) => b.ms - a.ms).slice(0, SLOWEST_LISTED);
  building.done = !behind.buildingBehind();
  building.left = building.done ? '' : wait.left();
  return building;
}

/** The heroes the building makes: each class's for the hall, and a spare of each but the lobby's own. */
const HEROES = CLASS_IDS.length * 2 - 1;

/** The heroes a player has ready once the building ends that he hasn't, named. */
function heroesMissing(): string[] {
  const wanted = CLASS_IDS.flatMap((id) => id === G.profile.classId ? [`hall ${id}`] : [`hall ${id}`, `spare ${id}`]);
  const there = hall.heroesBuilt();
  return wanted.filter((hero) => !there.includes(hero));
}

/** The hall's heroes and the spares let go and built again behind the lobby, frame by frame. */
async function buildAgain(lab: Lab, canary: boolean): Promise<Building> {
  const now = perfClock.now;
  perfClock.now = realNow;
  // (what's building now built first: a spare begun before this is a hero made before the count, and the spares
  // then counted two short, 3 heroes built for 5, whenever the checks before left one building)
  await finishHeroesQueued();
  hall.dropHeroesBuilt();
  if (canary) queueAllAtOnce();
  let building: Building;
  let built = 0;
  try {
    const before = Player.built;
    building = await frameByFrame(lab);
    built = Player.built - before;
  } finally {
    perfClock.now = now;
  }
  if (!building!.done) throw new Error(`lab: village: ${building!.left}`);
  const missing = heroesMissing();
  if (built !== HEROES || missing.length) {
    const state = `${G.mode} ${G.arena.place}, the hall ${G.arena.hallShown ? 'shown' : 'not shown'}`;
    const made = building!.made.join('; ');
    const left = missing.length ? `${missing.join(' and ')} missing` : 'none missing';
    const count = `${built} heroes were built behind the lobby, not ${HEROES}, ${left}`;
    throw new Error(`lab: village: ${count} (${state}): ${made}`);
  }
  return building!;
}

/** A building's line: its frames and pieces, its longest frame's building and its longest piece. */
const lineOf = (building: Building): string => `${HEROES} heroes built behind the lobby in ${building.frames} frames, `
  + `${building.pieces} pieces: the longest frame's building ${building.longest.toFixed(1)} ms (at most ${MOST_MS}), `
  + `its longest piece ${building.piece.toFixed(1)} ms`;

/** A building's slowest pieces, said. */
const slowestOf = (building: Building): string =>
  building.slowest.map((piece) => `${piece.name} ${piece.ms.toFixed(1)} ms`).join(', ');

/**
 * The hall's heroes and the spares built again behind the lobby: no frame's building past `MOST_MS`, all built
 * within `MOST_FRAMES`. A building with a frame past it is built once more, and fails only if that one has a frame
 * past it too: a piece slow by its own work is slow both times, where a pause of the browser's or the PC's lands in
 * one (on the lent laptop held to 86% of its clock with 8 sessions at once, the hall mage's piece 84 took 78 ms, its
 * other pieces 23 ms at most, and here it isn't among the 8 slowest, all under 10 ms). `canary` lets every piece be
 * built in one frame.
 */
export async function hallBuiltBehind(lab: Lab, canary: boolean): Promise<LightsChecked> {
  await toLobby(lab);
  // (the run left by the pause menu leaves the lobby paused: nothing of the game's frame runs till it's closed)
  if (G.paused) await lab.step(1, () => ({ keys: ['escape'] }));
  await lab.step(2);
  if (G.paused) throw new Error('lab: village: the lobby stayed paused');
  const first = await buildAgain(lab, canary);
  if (canary) return { lines: [lineOf(first)], problems: [], caught: first.longest > MOST_MS, moments: [] };
  const lines = [lineOf(first), `the slowest pieces: ${slowestOf(first)}`];
  if (first.longest <= MOST_MS) return { lines, problems: [], caught: null, moments: [] };
  const again = await buildAgain(lab, canary);
  lines.push(`built again: ${lineOf(again)}`, `the slowest pieces again: ${slowestOf(again)}`);
  const problems = again.longest > MOST_MS ? [`${lineOf(first)}; built again, ${lineOf(again)}`] : [];
  return { lines, problems, caught: null, moments: [] };
}
