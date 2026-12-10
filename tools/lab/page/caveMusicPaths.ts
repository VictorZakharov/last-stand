// `lab cavemusic`: the music round the way down (round 23, Kenneth: "silent after the ruins cutscene until he goes
// down", the cave's music heard "with a short fade-in on every path"). Read off what the music does (`musicShown`):
// - after the ruins' waking, by the stair: nothing heard once the village's tune has faded, and still nothing once
//   the quest is put back to the key in hand (a reset must not bring the music back);
// - each way down, the first (the chamber asleep, the door just opened), again with the door already open and the
//   chamber awake, and `?go=cave`'s (the page's own flags and `enterRoom`, as game/pr1286Go.ts takes it): the
//   chamber's track decoded on the browser's time, then its fade counted on the game's frames from its first heard
//   frame to its 90%, at most `FADE_MOST` s, never another track louder.
// Its canary gives the chamber's track the lobby's 3 s fade, which must read as too slow on every way.
import type { Lab, Report } from './lab';
import { realWait } from './lab';
import { G } from '../../../src/state';
import { CRACK } from '../../../src/data/trials';
import { CAVE } from '../../../src/data/music';
import { musicShown } from '../../../src/core/music';
import { CAVE_FADE } from '../../../src/game/caveMusic';
import { holdWake, wakeHushed } from '../../../src/game/ruinsWake';
import { enterRoom, leaveRoom } from '../../../src/game/rooms';
import { villageObject } from '../../../src/game/village';
import {
  openRuinsForPage, wakeChamberForPage, type RuinsState, type TrialsQuestApi,
} from '../../../src/game/trialsQuest';
import { stand } from './houses';
import { holdThroughDoor } from './housesDoor';

/** What `lab cavemusic` is asked. */
export interface CaveMusicOptions { canary: boolean }

/** frames to let a state settle */
const SETTLE = 30;
/** frames for the village's tune to fade out after the cutscene (past `HUSH.fade.out`, 2.5 s) */
const FADED = 200;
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

/** The ruins' waking played and ended by the stair, then the quest put back: nothing must be heard either time. */
async function hushedAfterWaking(lab: Lab, lines: string[], problems: string[]): Promise<void> {
  quest().setRuins('key');
  await atStair(lab);
  holdWake(0);
  await lab.step(SETTLE);
  holdWake(null);
  await lab.step(FADED);
  const after = heardNow();
  lines.push(`after the ruins' waking, by the stair: ${after ?? 'nothing heard'} (hushed ${wakeHushed()})`);
  if (after) problems.push(`music heard by the stair after the waking: ${after}`);
  quest().setRuins('key');
  await lab.step(FADED);
  const reset = heardNow();
  lines.push(`the quest put back to the key in hand: ${reset ?? 'nothing heard'}`);
  if (reset) problems.push(`music back by the stair once the quest was reset: ${reset}`);
}

/** The chamber's track decoded, waited for on the browser's time (false: it never was). */
async function chamberDecoded(): Promise<boolean> {
  const asked = window.__labClock.realNow();
  while (!musicShown().find((track) => track.id === CAVE.chamber)?.buffer) {
    if (window.__labClock.realNow() - asked > DECODE_MOST) return false;
    await realWait(DECODE_POLL);
  }
  return true;
}

/** The chamber's track's level now (0 to 1), none while it isn't playing. */
function chamberLevel(): number {
  const it = musicShown().find((track) => track.id === CAVE.chamber);
  return it?.playing ? it.level : 0;
}

/** A track louder than the chamber's now, as a line, or null. */
function louderThanChamber(): string | null {
  const level = chamberLevel();
  const louder = musicShown().find((track) => track.id !== CAVE.chamber && track.playing && track.level > level);
  return louder ? `${louder.id} ${louder.level.toFixed(2)} over the chamber's ${level.toFixed(2)}` : null;
}

/** Once he's down, the chamber's fade followed frame by frame: its line, and what's wrong into `problems`. */
async function fadeComing(lab: Lab, way: string, problems: string[]): Promise<string> {
  await lab.step(1);
  if (!await chamberDecoded()) {
    problems.push(`${way}: the chamber's track never decoded`);
    return `${way}: the chamber's track never decoded`;
  }
  let heardFrom = -1, cameIn = -1, louder: string | null = null;
  for (let frame = 0; frame < FADE_FRAMES && cameIn < 0; frame++) {
    await lab.step(1);
    const level = chamberLevel();
    if (heardFrom < 0 && level > 0) heardFrom = frame;
    if (level >= CAME_IN) cameIn = frame;
    louder ??= louderThanChamber();
  }
  if (louder) problems.push(`${way}: ${louder}`);
  if (cameIn < 0) {
    problems.push(`${way}: the chamber's track never came in (${heardNow() ?? 'nothing heard'})`);
    return `${way}: the chamber's track never came in`;
  }
  const took = (cameIn - Math.max(heardFrom, 0)) / FPS;
  if (took > FADE_MOST) problems.push(`${way}: the chamber's track took ${took.toFixed(2)} s to come in`);
  return `${way}: the chamber's track in to ${CAME_IN} over ${took.toFixed(2)} s of the game's time`;
}

/** Down by the stair with the ruins in `state`, the fade read, and back up. */
async function downTheStair(lab: Lab, state: RuinsState, way: string, problems: string[]): Promise<string> {
  quest().setRuins(state);
  await atStair(lab);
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
  try {
    await hushedAfterWaking(lab, lines, problems);
    lines.push(await downTheStair(lab, 'open', 'the first way down', problems));
    lines.push(await downTheStair(lab, 'awake', 'down with the door already open', problems));
    lines.push(await downByGo(lab, problems));
  } finally {
    CAVE_FADE.in = fadeIn;
  }
  if (!options.canary) return { text: lines.join('\n'), problems };
  const slow = problems.filter((problem) => problem.includes('to come in')).length;
  const caught = slow === 3;
  lines.push(`canary (the lobby's 3 s fade): ${caught ? 'caught on every way' : `caught on ${slow} of 3 ways`}`);
  return { text: lines.join('\n'), problems: caught ? [] : [...problems, 'canary: the slow fade went unseen'] };
}
