// `lab decor --frames`: the display spot's card opened, stepped and closed, every frame timed by the browser's clock
// and waited out on the GPU (from Victor's review of #1321: "When you look at curio, FPS drops to below half of
// current, and there is a noticeable stall probably a few hundred ms long (on 4070 Ti !!!) ... make sure we have a lab
// that checks for smooth transitions"). The hero stands at the mantel over the shoulder, his frames timed first (the
// frames to beat), then the card opened by E there (the first time this page opens it, and again), its frames while it
// shows, a step to the next spot, and its close, each a phase. A frame of a transition over `STALL_MS`, or over
// `STALL_TIMES` the standing frame, is a stall; a phase whose middle frame is over `DROP_TIMES` the standing one (and
// `DROP_SLACK` ms more) is a drop; a pipeline first asked for in any of them is one made mid-game. Its canaries: a
// quarter second's busy wait in the opening's second frame (a stall), and the card's frames each made half as long
// again as standing's (a drop), each of which must be found. The lab's fixed clock runs the frames as fast as the
// page can, so the camera's flight takes as many frames as at 60 a second whatever this PC's frame.
import type { Lab } from './lab';
import { G } from '../../../src/state';
import type { DecorId, SpotId } from '../../../src/data/decor';
import { DECOR_IDS } from '../../../src/data/decor';
import * as decor from '../../../src/loot/decor';
import * as home from '../../../src/world/homeDecor';
import { goUse, villageObject } from '../../../src/game/village';
import { curioSpotShown } from '../../../src/ui/screens/curioSpot/curioSpot';
import { gpuDone } from '../../../src/core/webgpu';
import { lateCompiles } from '../../../src/core/shaders';
import { quantile } from './timing';
import { goInto, SETTLE, standAt, type Findings } from './decorStand';

/** the spot opened (the mantel's last, a curio on it and others beside it), and the most frames his walk may take */
const SPOT: SpotId = 'mantel-3';
const WALK_MOST = 900;
/** the mantel's spots, each given a curio, so the card opens on a piece and steps onto pieces */
const MANTEL: readonly SpotId[] = ['mantel-1', 'mantel-2', 'mantel-3', 'mantel-4'];
/** frames timed a phase: about a second at 60 a second, the flights' 0.5 s and the card's fade inside it */
const PHASE_FRAMES = 60;
/** a frame of a transition this long or more is a stall (ms), or this many times the standing frame's middle: the
 *  owner's 4070 Ti showed a stall of a few hundred ms (603 here); a first frame of a transition still takes 40 to
 *  70 ms on this PC, the kit's card painting its words into the overlay's atlas and sending them, as every panel
 *  of the kit does as it opens, and a frame of the standing hero reaches as much under the shared PC's load */
const STALL_MS = 100;
const STALL_TIMES = 3;
/** a phase whose middle frame passes the standing one's this many times, and this many ms more, is a drop */
const DROP_TIMES = 1.5;
const DROP_SLACK = 1;
/** the canaries' plants: the stall's busy wait (ms), and the drop's share of the standing frame added to each (the
 *  owner's frame rate below half; a card's own frames are faster than standing ones now) */
const PLANT_STALL_MS = 250;
const PLANT_DROP = 2;

/** A phase's frames, each its time by the browser's clock (ms), and the pipelines first asked for over it. */
interface Phase { name: string; frames: number[]; late: string[] }

/** What a canary plants in a phase's frame (`frame` its index), before it's stepped. */
type Plant = (phase: string, frame: number) => void;

/** What the canaries were caught by. */
interface FramesCanaries { stall: boolean; drop: boolean }

/** The browser's own clock (the page's `performance.now` is the lab's, standing still within a frame). */
const realNow = (): number => window.__labClock.realNow();

/** The page held busy for `ms` of the browser's time, as a frame's long task holds it. */
function busy(ms: number): void {
  const until = realNow() + ms;
  while (realNow() < until) { /* the plant's long task */ }
}

/** One frame stepped and waited out on the GPU, its time by the browser's clock (ms). */
async function timedFrame(lab: Lab, keys: string[], plant: () => void): Promise<number> {
  const start = realNow();
  plant();
  await lab.step(1, () => ({ keys }));
  await gpuDone(G.renderer);
  return realNow() - start;
}

/** `PHASE_FRAMES` frames timed as phase `name`, `keys` held in its first, `act` done before it. */
async function timePhase(lab: Lab, name: string, plant: Plant, act: () => void = () => {}, keys: string[] = []):
  Promise<Phase> {
  const lateFrom = lateCompiles.length;
  act();
  const frames: number[] = [];
  for (let frame = 0; frame < PHASE_FRAMES; frame++) {
    frames.push(await timedFrame(lab, frame === 0 ? keys : [], () => plant(name, frame)));
  }
  return { name, frames, late: lateCompiles.slice(lateFrom) };
}

/** A phase's middle frame, its 90th percentile and its longest (ms). */
function spread(frames: number[]): { middle: number; p90: number; most: number; at: number } {
  const sorted = [...frames].sort((a, b) => a - b);
  const most = sorted[sorted.length - 1] ?? 0;
  return { middle: quantile(sorted, 0.5), p90: quantile(sorted, 0.9), most, at: frames.indexOf(most) };
}

/** The mantel dressed with the slot's first curios, each its own way, kept and shown. */
function dressMantel(): void {
  const ids = DECOR_IDS.filter((id) => id !== 'circlet');
  G.profile.decor = [...ids];
  const shown = new Map<SpotId, DecorId>(MANTEL.map((spot, i) => [spot, ids[i]!]));
  decor.keepArrangement(G.profile, shown, new Map());
  home.showHomeDecor(decor.arrangementOf(G.profile), true, decor.turnsOf(G.profile));
}

/** The hero walked to the spot over the shoulder by a use of it, its card opened and closed so he stands at it. */
async function atTheSpot(lab: Lab): Promise<boolean> {
  await standAt(lab, 0, 1.2, Math.PI, 'third');
  goUse(villageObject(`curioSpot-${SPOT}`)!);
  const came = await lab.until(() => curioSpotShown() === SPOT, WALK_MOST, '').then(() => true, () => false);
  return came;
}

/** The card's phases: opened by E where he stands, shown, stepped by D, closed by Escape. `round` names them. */
async function cardPhases(lab: Lab, round: string, plant: Plant): Promise<Phase[]> {
  return [
    await timePhase(lab, `opening (${round})`, plant, () => {}, ['e']),
    await timePhase(lab, `on the card (${round})`, plant),
    await timePhase(lab, `a step to the next spot (${round})`, plant, () => {}, ['d']),
    await timePhase(lab, `closing (${round})`, plant, () => {}, ['escape']),
  ];
}

/** The phases' lines and problems, judged against `standing`. */
function judged(f: Findings, standing: Phase, phases: Phase[]): string[] {
  const base = spread(standing.frames);
  const said = (phase: Phase): string => {
    const s = spread(phase.frames);
    return `${phase.name}: middle ${s.middle.toFixed(1)} ms (90th ${s.p90.toFixed(1)}, `
      + `most ${s.most.toFixed(1)} at frame ${s.at})`;
  };
  f.lines.push(said(standing));
  const problems: string[] = [];
  const stallAt = Math.max(STALL_MS, base.middle * STALL_TIMES);
  const dropAt = base.middle * DROP_TIMES + DROP_SLACK;
  for (const phase of phases) {
    const s = spread(phase.frames);
    f.lines.push(said(phase));
    if (s.most > stallAt) {
      problems.push(`${phase.name}: a stall, frame ${s.at} took ${s.most.toFixed(0)} ms (over ${stallAt.toFixed(0)})`);
    }
    if (s.middle > dropAt) {
      problems.push(`${phase.name}: its frames ${(s.middle / base.middle).toFixed(2)} times standing's `
        + `(${s.middle.toFixed(1)} ms against ${base.middle.toFixed(1)})`);
    }
    for (const late of phase.late) problems.push(`${phase.name}: a pipeline first asked for in play: ${late}`);
  }
  return problems;
}

/** The canaries' plants: a quarter second's wait in the first opening's second frame, and each frame on the card
 *  half as long again as standing's middle (`standing`). */
function canaryPlant(standing: number): Plant {
  return (phase, frame) => {
    if (phase === 'opening (first)' && frame === 1) busy(PLANT_STALL_MS);
    if (phase.startsWith('on the card')) busy(standing * PLANT_DROP);
  };
}

/** Whether `problems` caught each canary. */
const caught = (problems: string[]): FramesCanaries => ({
  stall: problems.some((p) => p.startsWith('opening (first): a stall')),
  drop: problems.some((p) => p.startsWith('on the card') && p.includes('times standing')),
});

/** `lab decor --frames`: the card's transitions timed frame by frame against the hero standing at the spot. */
export async function framesRead(lab: Lab, f: Findings, canary: boolean): Promise<void> {
  await goInto(lab, 'home');
  dressMantel();
  await lab.reduceMotion(false);
  try {
    if (!await atTheSpot(lab)) {
      f.problems.push(`the spot's card never opened at ${SPOT}`);
      return;
    }
    await lab.step(1, () => ({ keys: ['escape'] }));
    await lab.step(SETTLE * 6);
    const none: Plant = () => {};
    const standing = await timePhase(lab, 'standing at the spot', none);
    const plant = canary ? canaryPlant(spread(standing.frames).middle) : none;
    const phases = [...await cardPhases(lab, 'first', plant), ...await cardPhases(lab, 'again', plant)];
    const problems = judged(f, standing, phases);
    if (!canary) {
      f.problems.push(...problems);
      return;
    }
    const found = caught(problems);
    f.lines.push(
      `canaries: the stall ${found.stall ? 'caught' : 'missed'}, the drop ${found.drop ? 'caught' : 'missed'}`
    );
    if (!found.stall || !found.drop) f.problems.push('canary: a planted fault went unseen');
  } finally {
    await lab.reduceMotion(true);
    await lab.step(SETTLE);
  }
}
