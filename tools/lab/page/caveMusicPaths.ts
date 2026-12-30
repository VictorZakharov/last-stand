// `lab cavemusic`: the music round the way down (round 23, Kenneth: no village tune after the ruins cutscene until
// he goes down, the cave's music heard "with a short fade-in on every path"; round 24: the ruins' own waiting song
// there instead of round 23's silence). Read off what the music does (`musicShown`):
// - after the ruins' waking, by the stair: the waiting song alone heard, in by `WAIT_MOST` s, held at its level and
//   never started again as the quest's state moves on (the chamber woken);
// - walked from the stair round one side of the hall to the stash and the chronicle on its porch, and back round the
//   other: the village's tune alone heard at both, and the tune changed once each way (from the owner: "standing near
//   stash plays guardian deep music"; where each is heard is `ruinsHeard`'s, data/sunkenTrials.ts, its unit test
//   `test/ruinsHeard.test.mjs`);
// - each way down, the first (the chamber asleep, the door just opened), again with the door already open and the
//   chamber awake, and `?go=cave`'s (the page's own flags and `enterRoom`, as game/pr1286Go.ts takes it): the
//   chamber's track decoded on the browser's time, then its fade counted on the game's frames from its first heard
//   frame to its 90%, at most `FADE_MOST` s, never another track louder but the waiting song going out, which
//   must be gone by `GONE_MOST` s, and no village tune heard between the two.
// Its canary gives the chamber's track the lobby's 3 s fade, which must read as too slow on every way, and turns the
// waiting song off (round 23's silence), which must read as missing by the stair, and puts back the circle that reached
// the stash, which must be heard there and at the chronicle.
import type { Lab, Report } from './lab';
import { realWait } from './lab';
import { G } from '../../../src/state';
import { Vec3 } from '../../../src/engine/api/index.ts';
import { BACK_PATHS, CRACK, CRACK_OUT } from '../../../src/data/sunkenTrials';
import { CAVE, RUINS_WAIT, type TrackId } from '../../../src/data/music';
import { musicShown } from '../../../src/core/music';
import { CAVE_FADE } from '../../../src/game/caveMusic';
import { HALL, TERRACE } from '../../../src/data/village';
import { holdWake, ruinsWaiting, RUINS_WAIT_AT } from '../../../src/game/ruinsWake';
import { enterRoom, leaveRoom } from '../../../src/game/rooms';
import { groundHeight } from '../../../src/world/ground';
import { villageObject } from '../../../src/game/village';
import {
  openRuins, openRuinsForPage, wakeChamberForPage, type RuinsState, type TrialsQuestApi,
} from '../../../src/game/trialsQuest';
import { stand } from './houses';
import { holdThroughDoor } from './housesDoor';
import { unposed } from './unposed';

/** What `lab cavemusic` is asked. */
export interface CaveMusicOptions { canary: boolean }

/** frames to let a state settle */
const SETTLE = 30;
/** frames for a tune to fade in or out (3.3 s: past the waiting song's 2 s in, the village's 3 s out) */
const FADED = 200;
/** the longest the waiting song may take to come in after the cutscene, and to go as he goes down (s) */
const WAIT_MOST = 2.5;
const GONE_MOST = 1.3;
/** the most frames the crack's hold may take to take him down */
const DOOR_FRAMES = 300;
/** the longest the browser's own time is waited for the chamber's track to be decoded (ms), and how often (ms) */
const DECODE_MOST = 15000;
const DECODE_POLL = 50;
/** the most frames its fade is followed, the frames a second, and the level counted as come in */
const FADE_FRAMES = 360;
const FPS = 60;
const CAME_IN = 0.9;
/** the longest its fade may take to come in (s of the game's time) */
const FADE_MOST = 1.5;
/** The circle round the stair the waiting song was heard in before, through the hall to the stash: the canary's. */
const oldCircle = (x: number, z: number, heard: boolean): boolean =>
  Math.hypot(x - CRACK.x, z - CRACK.z) <= (heard ? 32 : 28);
/** the most frames a leg of the walk round the hall may take, and how near its end he must come (m) */
const LEG_FRAMES = 480;
const LEG_NEAR = 1;
/** a level heard as silence */
const SILENT = 0.05;

/** the quest's API where the game sets it */
function quest(): TrialsQuestApi {
  const api = (G as unknown as { trialsQuest?: TrialsQuestApi }).trialsQuest;
  if (!api?.setRuins) throw new Error('lab: cavemusic: this tree has no ruins states (G.trialsQuest.setRuins)');
  return api;
}

/** The tracks heard now over silence, as a line ("quiet-beginnings 0.42"), or null for none. */
function heardNow(): string | null {
  const heard = musicShown().filter((track) => track.playing && track.level > SILENT);
  return heard.map((track) => `${track.id} ${track.level.toFixed(2)}`).join(', ') || null;
}

/** The hero stood at the ruins' stair, facing it. */
async function atStair(lab: Lab): Promise<void> {
  const crack = villageObject('crack');
  if (!crack) throw new Error('lab: cavemusic: the village has no stair object');
  await stand(lab, crack.stand, CRACK.facing + Math.PI);
}

/** A track decoded, waited for on the browser's time (false: it never was). */
async function decoded(id: TrackId): Promise<boolean> {
  const asked = window.__labClock.realNow();
  while (!musicShown().find((track) => track.id === id)?.decoded) {
    if (window.__labClock.realNow() - asked > DECODE_MOST) return false;
    await realWait(DECODE_POLL);
  }
  return true;
}

/** A track's level now (0 to 1), none while it isn't playing. */
function levelOf(id: TrackId): number {
  const it = musicShown().find((track) => track.id === id);
  return it?.playing ? it.level : 0;
}

/** A track louder than the chamber's now, as a line, or null (the waiting song going out is the next check's). */
function louderThanChamber(): string | null {
  const level = levelOf(CAVE.chamber);
  const louder = musicShown().find((track) => track.id !== CAVE.chamber && track.id !== RUINS_WAIT
    && track.playing && track.level > level);
  return louder ? `${louder.id} ${louder.level.toFixed(2)} over the chamber's ${level.toFixed(2)}` : null;
}

/** A tune heard now that is neither the waiting song nor the chamber's (the village's), as a line, or null. */
function otherHeard(): string | null {
  const heard = musicShown().filter((track) => track.id !== CAVE.chamber && track.id !== RUINS_WAIT
    && track.playing && track.level > SILENT);
  return heard.map((track) => `${track.id} ${track.level.toFixed(2)}`).join(', ') || null;
}

/** Frames stepped until the waiting song has come in (`CAME_IN`), or -1 where it never did in `FADE_FRAMES`. */
async function waitingCameIn(lab: Lab): Promise<number> {
  for (let frame = 0; frame < FADE_FRAMES; frame++) {
    if (levelOf(RUINS_WAIT) >= CAME_IN) return frame;
    await lab.step(1);
  }
  return -1;
}

/** The waiting song's lowest level and whether it stopped over `frames` frames (a start again from its top stops
 *  it). */
async function waitingHeld(lab: Lab, frames: number): Promise<{ lowest: number; stopped: boolean }> {
  let lowest = 1, stopped = false;
  for (let frame = 0; frame < frames; frame++) {
    await lab.step(1);
    lowest = Math.min(lowest, levelOf(RUINS_WAIT));
    stopped ||= !musicShown().find((track) => track.id === RUINS_WAIT)?.playing;
  }
  return { lowest, stopped };
}

/** The ruins' waking played and ended by the stair: the waiting song alone heard, in short, and held at its level as
 *  the quest moves on to the chamber woken. */
async function waitingAfterWaking(lab: Lab, lines: string[], problems: string[]): Promise<void> {
  quest().setRuins('key');
  await atStair(lab);
  holdWake(0);
  // (opened as the key's turn opens it: game/ruinsWake.ts's `onKeyTurned`, which a held waking skips)
  openRuins();
  await lab.step(SETTLE);
  holdWake(null);
  await lab.step(1);
  if (!await decoded(RUINS_WAIT)) {
    problems.push('the ruins\' waiting song never decoded');
    lines.push('after the ruins\' waking: the waiting song never decoded');
    return;
  }
  const cameIn = await waitingCameIn(lab);
  const other = otherHeard();
  lines.push(`after the ruins' waking, by the stair: ${cameIn < 0 ? 'the waiting song never came in'
    : `the waiting song in over ${(cameIn / FPS).toFixed(2)} s`}, ${other ?? 'nothing else heard'}`
    + ` (waiting ${ruinsWaiting()})`);
  if (cameIn < 0) problems.push(`the waiting song never came in by the stair (${heardNow() ?? 'nothing heard'})`);
  else if (cameIn / FPS > WAIT_MOST) problems.push(`the waiting song took ${(cameIn / FPS).toFixed(2)} s to come in`);
  if (other) problems.push(`another tune heard by the stair after the waking: ${other}`);
  if (cameIn < 0) return;
  quest().setRuins('awake');
  const held = await waitingHeld(lab, FADED);
  lines.push(`the quest moved on to the chamber woken: the waiting song at ${held.lowest.toFixed(2)} at its lowest`
    + `${held.stopped ? ', stopped' : ', never stopped'}`);
  if (held.stopped || held.lowest < CAME_IN) {
    problems.push('the waiting song went or began again as the quest moved on');
  }
}

/** The hero dais is well inside the waiting song's radius but on the other side of the hall wall. */
async function hallQuiet(lab: Lab, lines: string[], problems: string[]): Promise<void> {
  await stand(lab, [TERRACE.x - 0.9, HALL.plinthZ + 1.2], Math.PI);
  await lab.step(FADED);
  const level = levelOf(RUINS_WAIT);
  lines.push(`by the hero plinths, ruins music at ${level.toFixed(2)}, waiting ${ruinsWaiting()}`);
  if (level > 0.01 || ruinsWaiting()) problems.push('ruins music inside the Hall of Heroes');
  await atStair(lab);
  if (await waitingCameIn(lab) < 0) problems.push('the waiting song never returned at the stair');
}

/** Walked to each point of `line` in turn, as a click sends him: every change of whether the waiting song is wanted. */
async function walkChanges(lab: Lab, line: readonly (readonly [number, number])[]): Promise<string[]> {
  const changes: string[] = [];
  let wanted = ruinsWaiting();
  const arrived = (): boolean => {
    const { x, z } = G.player.pos;
    if (ruinsWaiting() !== wanted) {
      wanted = !wanted;
      changes.push(`${wanted ? 'the ruins\'' : 'the village\'s'} from (${x.toFixed(1)}, ${z.toFixed(1)})`);
    }
    return !G.player.walkTo;
  };
  for (const [x, z] of line) {
    G.player.walkTo = new Vec3(x, groundHeight(x, z), z);
    let frames = 0;
    do {
      await lab.step(1);
    } while (!arrived() && ++frames < LEG_FRAMES);
    const { x: atX, z: atZ } = G.player.pos;
    if (Math.hypot(atX - x, atZ - z) > LEG_NEAR) {
      throw new Error(`lab: cavemusic: he stood at (${atX.toFixed(1)}, ${atZ.toFixed(1)}), never at (${x}, ${z})`);
    }
  }
  return changes;
}

/** What's heard where he stands by `place` once the tunes have faded: the village's alone, or a problem. */
async function villageTuneAt(lab: Lab, place: string, lines: string[], problems: string[]): Promise<void> {
  const asked = window.__labClock.realNow();
  await lab.step(FADED);
  // (the village's track, let go by the ruins, is decoded again on the browser's time)
  while (!otherHeard() && !ruinsWaiting() && window.__labClock.realNow() - asked < DECODE_MOST) {
    await realWait(DECODE_POLL);
    await lab.step(FPS / 10);
  }
  await lab.step(FADED);
  const ruins = levelOf(RUINS_WAIT), village = otherHeard();
  lines.push(`at ${place}: ${heardNow() ?? 'nothing heard'}`);
  if (ruins > SILENT || ruinsWaiting()) problems.push(`the ruins' song heard at ${place} (${ruins.toFixed(2)})`);
  else if (!village) problems.push(`the village's tune never came back at ${place}`);
}

/** Where he stands to use the village object `id`. */
function standOf(id: string): readonly [number, number] {
  const object = villageObject(id);
  if (!object) throw new Error(`lab: cavemusic: the village has no ${id}`);
  return object.stand;
}

/** From the stair round the hall's west side to the stash and the chronicle on its porch, and back round its east. */
async function walkToTheStash(lab: Lab, lines: string[], problems: string[]): Promise<void> {
  const foot = [TERRACE.x, TERRACE.stairFoot + 1] as const;
  // (up the sunken stair's middle first and down it last: straight across from its foot is its side wall)
  const court = [CRACK.x, CRACK.z + CRACK_OUT] as const;
  const [west, east] = BACK_PATHS;
  const beside = (path: typeof west) => [path[0][0], foot[1]] as const;
  const out = await walkChanges(lab, [court, ...[...west].reverse(), beside(west), foot, standOf('hallchest')]);
  await villageTuneAt(lab, 'the stash', lines, problems);
  out.push(...await walkChanges(lab, [standOf('chronicle')]));
  await villageTuneAt(lab, 'the chronicle', lines, problems);
  const back = await walkChanges(lab, [foot, beside(east), ...east, court, standOf('crack')]);
  const said = (changes: string[]): string => changes.join(', ') || 'no change';
  lines.push(`walked from the stair to the stash: ${said(out)}; back: ${said(back)}`);
  if (out.length !== 1) problems.push(`the tune changed ${out.length} times on the way to the stash`);
  if (back.length !== 1) problems.push(`the tune changed ${back.length} times on the way back to the ruins`);
  if (await waitingCameIn(lab) < 0) problems.push('the waiting song never returned as he walked back to the ruins');
}

/** The old circle put back: whether the ruins' song is heard at the stash and at the chronicle. */
async function oldCircleCaught(lab: Lab, lines: string[]): Promise<boolean> {
  const yard = RUINS_WAIT_AT.heard;
  const heard: string[] = [];
  RUINS_WAIT_AT.heard = oldCircle;
  try {
    for (const [id, place] of [['hallchest', 'the stash'], ['chronicle', 'the chronicle']]) {
      await stand(lab, standOf(id), 0);
      await decoded(RUINS_WAIT);
      await villageTuneAt(lab, `${place}, the old circle put back`, lines, heard);
    }
  } finally {
    RUINS_WAIT_AT.heard = yard;
  }
  return heard.filter((problem) => problem.startsWith('the ruins\' song heard')).length === 2;
}

/** As he goes down: the frames till the waiting song is gone, and a village tune heard on the way, into `problems`. */
function goneSaid(way: string, goneAt: number, between: string | null, problems: string[]): string {
  if (between) problems.push(`${way}: a village tune heard on the way down: ${between}`);
  if (goneAt < 0) {
    problems.push(`${way}: the waiting song never went`);
    return 'the waiting song never went';
  }
  const took = goneAt / FPS;
  if (took > GONE_MOST) problems.push(`${way}: the waiting song took ${took.toFixed(2)} s to go`);
  return `the waiting song gone in ${took.toFixed(2)} s`;
}

/** Once he's down, the chamber's fade followed frame by frame: its line, and what's wrong into `problems`. */
async function fadeComing(lab: Lab, way: string, problems: string[]): Promise<string> {
  await lab.step(1);
  if (!await decoded(CAVE.chamber)) {
    problems.push(`${way}: the chamber's track never decoded`);
    return `${way}: the chamber's track never decoded`;
  }
  let heardFrom = -1, cameIn = -1, goneAt = levelOf(RUINS_WAIT) > 0 ? -1 : 0;
  let louder: string | null = null, between: string | null = null;
  for (let frame = 0; frame < FADE_FRAMES && (cameIn < 0 || goneAt < 0); frame++) {
    await lab.step(1);
    const level = levelOf(CAVE.chamber);
    if (heardFrom < 0 && level > 0) heardFrom = frame;
    if (cameIn < 0 && level >= CAME_IN) cameIn = frame;
    if (goneAt < 0 && levelOf(RUINS_WAIT) === 0) goneAt = frame + 1;
    louder ??= louderThanChamber();
    between ??= otherHeard();
  }
  const gone = goneSaid(way, goneAt, between, problems);
  if (louder) problems.push(`${way}: ${louder}`);
  if (cameIn < 0) {
    problems.push(`${way}: the chamber's track never came in (${heardNow() ?? 'nothing heard'})`);
    return `${way}: the chamber's track never came in`;
  }
  const took = (cameIn - Math.max(heardFrom, 0)) / FPS;
  if (took > FADE_MOST) problems.push(`${way}: the chamber's track took ${took.toFixed(2)} s to come in`);
  return `${way}: the chamber's track in to ${CAME_IN} over ${took.toFixed(2)} s of the game's time, ${gone}`;
}

/** Down by the stair with the ruins in `state`, the fade read, and back up. */
async function downTheStair(lab: Lab, state: RuinsState, way: string, problems: string[]): Promise<string> {
  quest().setRuins(state);
  await atStair(lab);
  // (the waiting song come in by the stair first, so its going is read on the way down)
  await decoded(RUINS_WAIT);
  await waitingCameIn(lab);
  const crack = villageObject('crack');
  if (!crack) throw new Error('lab: cavemusic: the village has no stair object');
  // (its own problems are a house door's, its prompt naming a house: the stair's is read by `lab ruinswake`)
  await holdThroughDoor(lab, crack, [], null);
  await lab.until(() => G.arena.room === 'trials', DOOR_FRAMES, `${way}: the stair never took him down`);
  const line = await fadeComing(lab, way, problems);
  leaveRoom(true);
  // (the chamber's track faded out whole, so the next way's fade is read from silence)
  await lab.step(FADED);
  return line;
}

/** Down as `?go=cave` takes him (game/pr1286Go.ts: the page's flags, then `enterRoom`), the fade read. */
async function downByGo(lab: Lab, problems: string[]): Promise<string> {
  const way = '?go=cave';
  quest().setRuins('dormant');
  openRuinsForPage();
  wakeChamberForPage();
  enterRoom('trials');
  await lab.until(() => G.arena.room === 'trials', DOOR_FRAMES, `${way}: never in the chamber`);
  return fadeComing(lab, way, problems);
}

/** Every way read; with `canary` the lobby's slow fade put back, which each way must catch. */
export async function caveMusicPaths(lab: Lab, options: CaveMusicOptions): Promise<Report> {
  const lines: string[] = [];
  const problems: string[] = [];
  const fadeIn = CAVE_FADE.in;
  if (options.canary) CAVE_FADE.in = 3;
  RUINS_WAIT_AT.off = options.canary;
  try {
    await waitingAfterWaking(lab, lines, problems);
    if (!options.canary) {
      await hallQuiet(lab, lines, problems);
      // (it reads what's heard where he goes alone: drawn, its thousands of single steps ran past four minutes)
      await unposed(() => walkToTheStash(lab, lines, problems));
    }
    lines.push(await downTheStair(lab, 'open', 'the first way down', problems));
    lines.push(await downTheStair(lab, 'awake', 'down with the door already open', problems));
    lines.push(await downByGo(lab, problems));
  } finally {
    CAVE_FADE.in = fadeIn;
    RUINS_WAIT_AT.off = false;
  }
  if (!options.canary) return { text: lines.join('\n'), problems };
  leaveRoom(true);
  await lab.step(FADED);
  const reached = await oldCircleCaught(lab, lines);
  const slow = problems.filter((problem) => problem.includes('to come in') && problem.includes('chamber')).length;
  const caught = slow === 3;
  const silent = problems.some((problem) => problem.startsWith('the waiting song never came in'));
  lines.push(`canary (the lobby's 3 s fade): ${caught ? 'caught on every way' : `caught on ${slow} of 3 ways`}`);
  lines.push(`canary (the waiting song off): ${silent ? 'caught by the stair' : 'missed'}`);
  lines.push(`canary (the old circle): ${reached ? 'caught at the stash and the chronicle' : 'missed'}`);
  const missed = [...(reached ? [] : ['canary: the ruins\' song at the stash went unseen']),
    ...(caught ? [] : ['canary: the slow fade went unseen']),
    ...(silent ? [] : ['canary: the waiting song off went unseen'])];
  return { text: lines.join('\n'), problems: missed.length ? [...problems, ...missed] : [] };
}
