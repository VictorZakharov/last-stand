// `lab trialbegin`: nothing of the Trial's fight before he has begun it and arrived (Kenneth's round 19: "Fight scene
// should not begin until you actually begin trial"). Read frame by frame, as the game sends it out:
// - in the chamber, and with the Deep built and walked into without Begin (as `?go=boss` loads it, and the lab's
//   own boots do): no trial foe in the world, the fight's flag off, the Deep's fight music not wanted;
// - Begin pressed on the stone's card, with motion: the rise, the stone's black hole, the dark, the Deep lit. Till he
//   stands in the Deep with the screen lit again and the way done, none of the fight: no foe, no flag, no music; and
//   no guardian awake before `TRIAL_FIGHT.firstWake` after that;
// - left by the Deep's way back and begun again: the guardians back on their plinths, all four asleep, no Warden.
// Its canary lets the fight start as he's put down under the dark (`TRIAL_HOLD.untilLit` off), which must be caught.
import type { Lab, Pictured, Report } from './lab';
import { stand, useByE, DOOR_FRAMES } from './houses';
import { holdThroughDoor } from './housesDoor';
import { toVillage } from './village';
import { G } from '../../../src/state';
import { villageObject } from '../../../src/game/village';
import { acceptTrials, trialsOf } from '../../../src/game/trialsQuest';
import { TRIAL_FIGHT, TRIAL_HOLD } from '../../../src/game/trialFight';
import { wayStep } from '../../../src/game/trialRise';
import { TRIAL, trialFoe } from '../../../src/game/trialState';
import { caveMusic } from '../../../src/game/caveMusic';
import { intoRoomNow } from '../../../src/game/rooms';
import { CAVE } from '../../../src/data/music';
import { ENEMIES } from '../../../src/data/enemies';
import { CRACK, TRIALS_WAVE } from '../../../src/data/trials';
import { frameDarkened } from '../../../src/core/renderer';
import { trialsOpen } from '../../../src/ui/screens/trials/trials';

/** What `lab trialbegin` is asked. */
export interface TrialBeginOptions { canary: boolean }

/** the game's frames a second (the lab's clock) */
const FPS = 60;
/** frames stood in the Deep without Begin, and after the fight came on, watching */
const WATCH = 240;
/** the most frames from Begin to the fight on (the Deep readied on the browser's time, the whole way with motion) */
const MOST_FRAMES = 3000;
/** where the fight is fought */
const DEEP = 'trialsDeep';

/** What of the fight is in the game this frame. */
interface FightNow { foes: number; awake: number; on: boolean; music: boolean }

/** The fight as the game has it now: its foes in the world (and awake), its flag, the Deep's music wanted. */
function fightNow(): FightNow {
  const foes = G.enemies.filter((e) => trialFoe(e) && e.alive);
  return {
    foes: foes.length, awake: foes.filter((e) => !e.brain.dormant).length, on: TRIAL.on,
    music: caveMusic()?.track === CAVE.deep,
  };
}

/** A Begin's frames: the one he arrived in lit, the one the fight first came in, the first a guardian woke in (-1:
 *  none). */
interface BeginRead { arrivedAt: number; cameAt: number; wokeAt: number }

/** Whether any of the fight is in the game. */
const anyFight = (now: FightNow): boolean => now.foes > 0 || now.on || now.music;

/** The fight's parts as a line. */
const said = (now: FightNow): string =>
  `${now.foes} foes (${now.awake} awake), the fight ${now.on ? 'on' : 'off'}, the Deep's music ${now.music ? 'wanted' : 'not'}`;

/** Whether he has arrived: in the Deep, the way done, the screen lit. */
const arrived = (): boolean => G.arena.room === DEEP && !wayStep() && frameDarkened() < 0.01;

/** Into the chamber by the sunken stair, as a player goes. */
async function intoChamber(lab: Lab): Promise<void> {
  G.profile.records.bestWave = TRIALS_WAVE;
  Object.assign(trialsOf(), { started: false, found: false, touched: false, done: false });
  acceptTrials();
  const crack = villageObject('crack');
  if (!crack) throw new Error('lab: trialbegin: the village has no crack');
  await stand(lab, crack.stand, CRACK.facing + Math.PI);
  await holdThroughDoor(lab, crack, [], null);
  await lab.until(() => G.arena.room === 'trials', DOOR_FRAMES, 'the crack never took him down');
}

/** `frames` frames watched: a problem for any frame with any of the fight, `where` naming them. */
async function watchedQuiet(lab: Lab, frames: number, where: string, problems: string[]): Promise<string> {
  let seen = 0, first = '';
  for (let frame = 0; frame < frames; frame++) {
    await lab.step(1);
    const now = fightNow();
    if (!anyFight(now)) continue;
    seen++;
    first ||= `frame ${frame}: ${said(now)}`;
  }
  if (seen) problems.push(`${where}: the fight in ${seen} of ${frames} frames (first ${first})`);
  return `${where}: ${seen ? `the fight in ${seen} frames` : 'nothing of the fight'} over ${frames} frames`;
}

/** The Deep built and walked into without Begin, and back to the chamber: nothing of the fight. */
async function deepWithoutBegin(lab: Lab, problems: string[]): Promise<string> {
  if (!G.arena.roomIsBuilt(DEEP)) await G.arena.buildRoom(DEEP);
  const built = await watchedQuiet(lab, 30, 'the Deep built, still in the chamber', problems);
  intoRoomNow(DEEP);
  const inDeep = await watchedQuiet(lab, WATCH, 'in the Deep without Begin', problems);
  intoRoomNow('trials');
  await lab.step(10);
  return `${built}; ${inDeep}`;
}

/** The stone's card opened by E and its Begin pressed, then each frame till the fight has been on `WATCH` frames:
 *  the frame each part of it first came, and whether he had arrived by then. */
async function begunAndWatched(lab: Lab, label: string, problems: string[], moments: Pictured[]): Promise<BeginRead> {
  const stone = villageObject('trialStone');
  if (!stone) throw new Error('lab: trialbegin: the chamber has no stone');
  await stand(lab, stone.stand, Math.PI);
  await useByE(lab, stone, problems);
  await lab.step(20);
  if (!trialsOpen()) throw new Error('lab: trialbegin: E at the stone opened no card');
  await lab.clickOn(document.querySelector('#trials .tr-begin')!);
  let arrivedAt = -1, cameAt = -1, wokeAt = -1, early = '';
  for (let frame = 0; frame < MOST_FRAMES; frame++) {
    await lab.step(1);
    // (the Deep readied on the browser's time)
    await new Promise((resolve) => setTimeout(resolve));
    const now = fightNow(), here = arrived();
    if (here && arrivedAt < 0) arrivedAt = frame;
    if (anyFight(now) && cameAt < 0) {
      cameAt = frame;
      if (!here) early = `${said(now)} in ${G.arena.room}, the way at ${wayStep()?.kind ?? 'none'}, `
        + `the screen ${frameDarkened().toFixed(2)} dark`;
    }
    if (now.awake && wokeAt < 0) wokeAt = frame;
    if (cameAt >= 0 && frame - cameAt > WATCH && wokeAt >= 0) break;
  }
  if (arrivedAt < 0) problems.push(`${label}: he never arrived in the Deep lit`);
  if (cameAt < 0) problems.push(`${label}: the fight never came on`);
  if (early) problems.push(`${label}: the fight came before he had arrived: ${early}`);
  const leastWake = Math.round(TRIAL_FIGHT.firstWake * FPS * 0.9);
  if (wokeAt >= 0 && arrivedAt >= 0 && wokeAt - arrivedAt < leastWake) {
    problems.push(`${label}: a guardian woke ${wokeAt - arrivedAt} frames after he arrived (at least ${leastWake})`);
  }
  moments.push(await lab.screen(`${label}-arrived`, [`${label}: in the Deep, the fight on`]));
  return { arrivedAt, cameAt, wokeAt };
}

/** The Deep's way back used as a player uses it: he's back in the chamber, the fight gone. */
async function leftByWayBack(lab: Lab, problems: string[]): Promise<string> {
  const out = villageObject('trialsDeepOut');
  if (!out) throw new Error('lab: trialbegin: the Deep has no way back');
  await stand(lab, out.stand, 0);
  problems.push(...await holdThroughDoor(lab, out, [], null));
  await lab.until(() => G.arena.room === 'trials' && !wayStep(), MOST_FRAMES, 'the way back never came back');
  return watchedQuiet(lab, 60, 'back in the chamber', problems);
}

/** `lab trialbegin`: the fight held till Begin and his arrival, and begun afresh after leaving. */
export async function trialBegin(lab: Lab, options: TrialBeginOptions): Promise<Report> {
  await toVillage(lab);
  if (!G.arena.rooms?.trials) return { text: 'no stone chamber in this tree', problems: ['no trials room built'] };
  lab.drawing = true;
  const lines: string[] = [], problems: string[] = [], moments: Pictured[] = [];
  await intoChamber(lab);
  lines.push(await watchedQuiet(lab, 60, 'in the chamber', problems));
  lines.push(await deepWithoutBegin(lab, problems));
  await lab.reduceMotion(false);
  try {
    const round = async (label: string): Promise<void> => {
      const at = await begunAndWatched(lab, label, problems, moments);
      const now = fightNow();
      lines.push(`${label}: he arrived lit at frame ${at.arrivedAt}, the fight came at frame ${at.cameAt}, `
        + `the first guardian woke at frame ${at.wokeAt}; now ${said(now)}`);
    };
    TRIAL_HOLD.untilLit = !options.canary;
    try {
      await round('begun');
    } finally {
      TRIAL_HOLD.untilLit = true;
    }
    lines.push(await leftByWayBack(lab, problems));
    await round('begun again');
    const again = G.enemies.filter((e) => trialFoe(e) && e.alive);
    lines.push(`begun again: ${again.length} guardians, ${again.filter((e) => e.def === ENEMIES.warden).length} Wardens`);
  } finally {
    await lab.reduceMotion(true);
  }
  if (!options.canary) return { text: lines.join('\n'), problems, moments };
  // (the canary's fight began under the dark: its round must have said so, and that alone is its problem)
  const caught = problems.some((p) => p.startsWith('begun: the fight came before he had arrived'));
  const rest = problems.filter((p) => !p.startsWith('begun: '));
  lines.push(`canary: ${caught ? 'caught' : 'missed'} (the fight begun as he was put down, under the dark)`);
  if (!caught) rest.push('canary missed: the fight begun under the dark went unseen');
  return { text: lines.join('\n'), problems: rest, moments };
}
