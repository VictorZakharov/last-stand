// `lab trialzoom --spots`: the Trials from above at the spots play found wrong, each turned round, pictured a few
// frames into each turn (while the cut eases) and settled: before the mouth, turning ("the passage to the right
// (up the stairs) sometimes disappears briefly... while geometry thinning settles"), facing the portal from the
// chamber ("also some geometry in my face, here"), at the steps' head zoomed in ("this christmas tree is an odd way
// to thin"), down the steps zoomed in ("why I only see half the wall in top down.. rest is black") and in the mouth
// ("still seeing christmas tree"). Settled, each turn reads the share of the frame the cavern's rock lies over: the
// rock the camera stands in or by is opened whole ("obstacles should be semi transparent, unless obstacle touches the
// camera (in my face)"), so no turn may leave a veil of it over the view, and in the mouth turned to the steps the
// arch taken away under him showed the hole cut in the front's rock for it (black wedges either side of the steps,
// the rock read over a quarter of the view). And the light the air sends on from the place's lights, at its brightest
// block (`trialAir.ts`: a ball of it over the steps' foot, "this whitespot seems like a glitch"). Its canaries, each a
// pass of its own judged by the reading it plants for: the rock's ghost kept near the camera (`TUNE.coverGone` 0)
// and the place's lights stronger, over every spot; the arch taken away under him, in the mouth.
import type { Lab, Pictured, Report } from './lab';
import { intoChamber } from './intoChamber';
import type { Mesh, Node } from '../../../src/engine/api/index.ts';
import { G } from '../../../src/state';
import { faceCamera, setView, setZoom, settleCamera } from '../../../src/core/renderer';
import { TUNE } from '../../../src/engine/globals';
import { putAway } from '../../../src/perf/consent';
import * as islandLive from '../../../src/world/trials/islandLive';
import { TUNNEL } from '../../../src/world/trials/shape';
import { rockOverView } from './trialZoomRock';
import { airBrightest, airCanary } from './trialAir';
import { stand } from './houses';
import { builtRoom } from './roomFrame';
import { toVillage } from './village';
import { holdCutFades } from './trialFades';
import { flickered, slowTurn, slowTurnLine } from './trialFlicker';
import { shaftCanary, shaftRead } from './trialShaft';
import { LEFT_OUT, blinksLine, layersTakenOut, reliefTakenOut, shineTakenOut, sweepBlinks, twinsInLayers,
  type Blinks, type LeftOut }
  from './trialBlink';

/** A spot from play: where he stands (x, z), the way he faces, the zoom from above and the turns of the camera. */
interface Spot {
  name: string;
  at: [number, number];
  facing: number;
  zoom: number;
  turns: number;
  /** the most of the frame the rock may lie over, settled, at any turn (a share: before the mouth the far rock's
   *  ghost reads 12 to 13% facing on, the rock by the camera turned 90 a veil of 18% kept as a ghost and 3.4% opened;
   *  facing the portal turned across, 10.3 to 10.7% against 6.6 to 6.8%; in the mouth turned to the steps, the front's
   *  rock 13.6% round the arch, 24.1% with the arch taken away under him) */
  rockMost: number;
  /** whether the rock over the view is read too frame by frame as the camera turns there, held to `rockMost`,
   *  and whether a slice's fading twin is drawn as it turns (from play, turning round him by the steps: "briefly
   *  geometry blocks after cam rotate, then renders fine": a slice cut as it turned eased out through its twin,
   *  which the houses' rule doesn't open, whole between the camera and him) */
  turning?: true;
  /** whether the camera is turned once round him slowly first, each slice's cut read every frame (from play,
   *  beside the arch either side: "if you rotate camera here, you will see flicker in this area") */
  slow?: true;
  /** the camera's turn from its facing swept half a degree a frame first, its pixels that blink read (radians, from
   *  and to: `trialBlink.ts`), with each of the room's parts that may blink left out in turn */
  blink?: [number, number];
}

/** What a turn reads, each held to its limit, a canary planted for each */
type Reading = 'rock' | 'air' | 'turning' | 'flicker' | 'shaft' | 'stipple';

/** A canary: what it plants (returning what puts it back), the reading it must be caught by, the spots it's read at
 *  (all where none are named) and what's said if it's missed. */
interface Canary {
  plant: () => () => void;
  caughtBy: Reading;
  spots?: readonly string[];
  missed: string;
}

/** the closest the top view comes (`setZoom` holds it to the room's closest) */
const CLOSEST = 0;
/** the spot on the steps, the camera turned round him (from play: "why I only see half the wall ?") */
const ON_THE_STEPS = 'on the steps, turned round';
/** the spot in the mouth, turned to the steps, as play pictured the black wedges either side of them */
const IN_THE_MOUTH = 'in the mouth, from the steps';
/** the spot whose camera stands in the shaft of light over the stone */
const SHAFT_SPOT = 'before the stone, facing the portal';
/** frames the way back holds still at its end, as the slices it brought back fade in to whole (2.2 a second:
 *  some 27 frames at the lab's 60) */
const HELD_BACK = 40;
/** the spots, as the owner's pictures stood */
const SPOTS: readonly Spot[] = [
  { name: 'before the mouth', at: [-1.5, TUNNEL.mouth - 3.5], facing: 0, zoom: 0.6, turns: 8, rockMost: 0.15 },
  { name: 'facing the portal', at: [0, TUNNEL.mouth - 5], facing: 0, zoom: 0.55, turns: 4, rockMost: 0.085 },
  { name: 'before the arch, close', at: [0, TUNNEL.mouth - 2.2], facing: 0, zoom: 0.45, turns: 4, rockMost: 0.17 },
  { name: 'the steps\' foot, from the chamber', at: [0, TUNNEL.stairs[0] + 0.2], facing: 0, zoom: 0.55, turns: 4,
    rockMost: 0.02 },
  { name: IN_THE_MOUTH, at: [0, TUNNEL.mouth + 0.1], facing: Math.PI, zoom: 0.5, turns: 4, rockMost: 0.18 },
  { name: 'the steps\' head, close', at: [0, TUNNEL.stairs[1] + 0.3], facing: Math.PI, zoom: CLOSEST, turns: 4,
    rockMost: 0.02 },
  { name: 'down the steps, close', at: [0.4, TUNNEL.stairs[0] + 0.6], facing: Math.PI, zoom: CLOSEST, turns: 4,
    rockMost: 0.02 },
  // (from play, the camera turned round him on the steps: a slice against it stood over the screen as it turned)
  { name: ON_THE_STEPS, at: [0.3, TUNNEL.stairs[0] + 1.2], facing: Math.PI, zoom: 0.6, turns: 8,
    rockMost: 0.05, turning: true },
  // (from play, turned round him on the chamber's floor below the steps' foot, where he stood in a joined game:
  // "briefly geometry blocks after cam rotate"; at that frame slice 15 eased out through its twin over 450 ms.
  // Turned 270 it looks across the chamber at the front's wall over the portal, beyond him: 26 to 28% of the view,
  // as before the mouth. The flash is read by the twins drawn, none, where the old easing drew one 8 to 11 frames
  // of 12)
  { name: 'below the steps\' foot, turned round', at: [-0.3, TUNNEL.stairs[0] - 1.5], facing: Math.PI / 2,
    zoom: 0.8, turns: 4, rockMost: 0.3, turning: true },
  // (from play, turning round him beside the arch, on its left and its right: the front's rock beside it flickered)
  { name: 'left of the arch, turned slowly', at: [-2.6, TUNNEL.mouth - 1.4], facing: 0, zoom: 0.45, turns: 4,
    rockMost: 0.3, slow: true },
  { name: 'right of the arch, turned slowly', at: [2.6, TUNNEL.mouth - 1.4], facing: 0, zoom: 0.45, turns: 4,
    rockMost: 0.3, slow: true },
  // (from play, at the arch's foot, the wall left of it running down the screen's left: as the view turned between
  // the camera's yaw 2.33 and 2.18 the wall there went from lit to cut, its ghost foot a strip along it, "dude, come
  // on", "main thing flicker is here only"; his place and camera as his game read them, `lab join look`)
  { name: 'at the arch\'s foot, turned slowly', at: [-0.1, TUNNEL.mouth - 0.15], facing: 2.33 - Math.PI, zoom: 0.75,
    turns: 4, rockMost: 0.3, slow: true, blink: [0.15, -0.3] },
  // (from play, facing the portal from the floor before the stone, the camera in the shaft of light over it:
  // "also found some geometry poking my eyes", "its the beam from above")
  { name: SHAFT_SPOT, at: [-0.5, 8], facing: 0, zoom: 0.7, turns: 4, rockMost: 0.3 },
];
/** the most light the air's lamps may add to a block of the frame (a share of white: over the chamber's floor and
 *  the steps 0.001 to 0.003; the place's lights read as 1 / d^2 close to them, 0.007 to 0.129, 0.088 at the
 *  steps' foot) */
const AIR_MOST = 0.03;
/** frames into a turn its first picture is taken at (the cut's fades take about half a second) */
const EASING = 8;
/** frames a turn is given to settle */
const SETTLE = 120;
/** the switch the arch's canary turns, where the commit has it (main's has none: the arch went under him) */
const ARCH_UNDER = (islandLive as { ARCH_UNDER?: { keptByRule: boolean } }).ARCH_UNDER ?? { keptByRule: false };

/** the switch of a slice cut at once in a settled view, where the commit has it (an A/B's other side may not) */
const SLICE_CUT_AT_ONCE = (islandLive as { SLICE_CUT_AT_ONCE?: { on: boolean } }).SLICE_CUT_AT_ONCE ?? { on: false };
/** the switch of the slices' twins made covers of the rule, where the commit has it */
const TWIN_COVER = (islandLive as { TWIN_COVER?: { on: boolean } }).TWIN_COVER ?? { on: false };

/** A switch of the game's set to `value` while planted, put back after. */
function planted(switched: { on: boolean }, value: boolean): () => void {
  const was = switched.on;
  switched.on = value;
  return () => {
    switched.on = was;
  };
}

/** The turning canary: a slice eased out through a plain blended twin, which the rule doesn't open. */
const turningCanary = (): (() => void) => planted(TWIN_COVER, false);
/** The slow turn's canary: a slice cut and given back at once in a settled view, as the camera turn's fix before
 *  had it. */
const slowCanary = (): (() => void) => planted(SLICE_CUT_AT_ONCE, true);

/** The stipple's canary: the slices' twins drawn in layers, the nearest alone, as before. */
const stippleCanary = (): (() => void) => twinsInLayers();

/** the frames at the sweep back's end read for the stipple: the slice it brings back is drawn as its twin over
 *  them, nearest whole (some 27 frames to come back, at 2.2 a second at the lab's 60) */
const STIPPLE_FRAMES = 8;
/** the most blinks a frame at the rock's foot over those frames (its crawl as the camera turns, 5 to 12 with the
 *  twins blended whole; drawn in layers, the twin coming back speckled it, 36 to 176) */
const STIPPLE_MOST = 30;

/** The most blinks a frame at the rock's foot over the sweep back's last frames, while its slice comes back. */
function stippleOf(back: Blinks): number {
  return Math.max(...back.watched.slice(back.turnEnd - STIPPLE_FRAMES, back.turnEnd));
}

/** The rock's canary: the rock near the camera left its ghost, as before (`TUNE.coverGone` at `coverBack`). */
function rockCanary(): () => void {
  const was = TUNE.coverGone;
  TUNE.coverGone = TUNE.coverBack;
  return () => {
    TUNE.coverGone = was;
  };
}

/** The arch's canary: taken away under him, as before the rule kept it (`ARCH_UNDER.keptByRule` false). */
function archCanary(): () => void {
  const was = ARCH_UNDER.keptByRule;
  ARCH_UNDER.keptByRule = false;
  return () => {
    ARCH_UNDER.keptByRule = was;
  };
}

/** The canaries in their passes: those of one pass are planted together, each caught by a reading of its own. */
const CANARY_PASSES: readonly (readonly Canary[])[] = [
  [
    {
      plant: rockCanary,
      caughtBy: 'rock',
      missed: 'the rock near the camera kept as a ghost read no more over the view',
    },
    { plant: airCanary, caughtBy: 'air', missed: 'the place\'s lights made stronger lit the air no more' },
  ],
  [
    { plant: archCanary, caughtBy: 'rock', spots: [IN_THE_MOUTH], missed: 'the arch gone under him read no more' },
    {
      plant: turningCanary,
      caughtBy: 'turning',
      spots: SPOTS.filter((spot) => spot.turning).map((spot) => spot.name),
      missed: 'the rock against the camera eased out as it turned read no more',
    },
    {
      plant: shaftCanary,
      caughtBy: 'shaft',
      spots: [SHAFT_SPOT],
      missed: 'the shaft of light drawn whole round the camera read no more',
    },
  ],
  // (apart: cut at once, no twin is drawn, and the turning canary's plain twin went unseen with it)
  [
    {
      plant: stippleCanary,
      caughtBy: 'stipple',
      spots: SPOTS.filter((spot) => spot.blink).map((spot) => spot.name),
      missed: 'the slices\' twins drawn in layers speckled the rock\'s foot no more as it came back',
    },
  ],
  [
    {
      plant: slowCanary,
      caughtBy: 'flicker',
      spots: SPOTS.filter((spot) => spot.slow).map((spot) => spot.name),
      missed: 'the slices cut at once as the view turned read no more',
    },
  ],
];

/** A share as a percentage, to a tenth. */
const percent = (share: number): string => `${(share * 100).toFixed(1)}%`;

/** What the spots read: a line a turn, and each reading's problems: the turns whose rock lay over more of the view
 *  than its spot allows, or whose air was lit past `AIR_MOST`. */
interface SpotsRead {
  lines: string[];
  problems: Record<Reading, string[]>;
}

/** A fresh read. */
const noneRead = (): SpotsRead => ({
  lines: [],
  problems: { rock: [], air: [], turning: [], flicker: [], shaft: [], stipple: [] },
});

/** how many frames a turn is swept over as a drag turns it, the rock read in each */
const SWEEP_FRAMES = 12;

/** a slice's twin it eases through (`cutFade.ts`), drawn under the houses' rule as a cover of it too */
const SLICE_TWIN = /^rock \d+ fade$/;

/** Whether a mesh under `twin` is drawn in a plain blended material, which the houses' rule never opens. */
function drawnPlain(twin: Node): boolean {
  let plain = false;
  twin.traverse((node) => {
    const material = (node as Mesh).material as { seeThrough?: unknown } | undefined;
    if ((node as Mesh).isMesh && material && !material.seeThrough) plain = true;
  });
  return plain;
}

/** The slices' twins drawn now as plain blended copies, by name (a twin the rule opens round him is none). */
function twinsDrawn(): string[] {
  const drawn: string[] = [];
  builtRoom('trials').group.traverse((node) => {
    if (SLICE_TWIN.test(node.name) && node.visible && drawnPlain(node)) drawn.push(node.name);
  });
  return drawn;
}

/** What a turn swept reads: the most rock over the view, and the frames a slice's twin was drawn, each by name. */
interface Swept {
  rock: number;
  twinFrames: number;
  twins: Set<string>;
}

/** The view swept from `from` to `to` (radians) a frame a step, as a middle drag turns it, read every frame: a
 *  turn at once read nothing, no slice coming or going at its ends. */
async function sweptRound(lab: Lab, from: number, to: number): Promise<Swept> {
  const swept: Swept = { rock: 0, twinFrames: 0, twins: new Set() };
  // (the fades let go as the camera turns, as in play: the rest of the command reads the cut held at once, and
  // held so no twin was ever drawn, and the turning read passed the flash the player saw)
  holdCutFades(false);
  try {
    for (let frame = 1; frame <= SWEEP_FRAMES; frame++) {
      faceCamera(from + ((to - from) * frame) / SWEEP_FRAMES);
      await lab.step(1);
      swept.rock = Math.max(swept.rock, await rockOverView(lab));
      const twins = twinsDrawn();
      if (twins.length > 0) swept.twinFrames++;
      for (const twin of twins) swept.twins.add(twin);
    }
  } finally {
    holdCutFades(true);
  }
  return swept;
}

/** What of the slices' look is taken out for a sweep of its own, by name, and how (each gives the call that puts
 *  it back): a blink that goes with it is its. */
const TAKEN_OUT: [string, () => () => void][] = [
  ['relief', reliefTakenOut],
  ['shine', shineTakenOut],
  ['layers drawn nearest alone', layersTakenOut],
];

/** A sweep from `from` to `to` begun from the view at `from` settled, as every forward sweep is, so they compare:
 *  begun where the last one ended, its first frames read the cut coming back over the whole turn. */
async function settledSweep(lab: Lab, from: number, to: number, part: LeftOut | null = null): Promise<Blinks> {
  faceCamera(from);
  await lab.step(SETTLE);
  return sweepBlinks(lab, from, to, part);
}

/** One spot: each turn pictured a few frames in and settled, and the rock over the view and the air read settled. */
async function pictureSpot(lab: Lab, spot: Spot, out: Pictured[], read: SpotsRead): Promise<void> {
  await stand(lab, spot.at, spot.facing);
  setZoom(spot.zoom);
  faceCamera(spot.facing);
  settleCamera(G.player.pos);
  await lab.step(SETTLE);
  const name = spot.name.replace(/\W+/g, '-');
  if (spot.blink) {
    const [from, to] = spot.blink.map((turn) => spot.facing + turn);
    const all = await settledSweep(lab, from, to);
    read.lines.push(blinksLine(`${spot.name}, swept`, all));
    out.push(all.map, all.film);
    if (all.handover) out.push(all.handover);
    // (and back: the slices the way out cut come back, as play saw them flicker "right before it becomes solid")
    faceCamera(to);
    await lab.step(SETTLE);
    const back = await sweepBlinks(lab, to, from, null, HELD_BACK);
    read.lines.push(blinksLine(`${spot.name}, swept back`, back));
    out.push(back.map, back.film);
    if (back.handover) out.push(back.handover);
    const stipple = stippleOf(back);
    const stippleLine = `${spot.name}, swept back: at most ${stipple} blinks a frame at the rock's foot over the `
      + `last ${STIPPLE_FRAMES} frames, as its slice comes back (at most ${STIPPLE_MOST})`;
    read.lines.push(stippleLine);
    if (stipple > STIPPLE_MOST) read.problems.stipple.push(stippleLine);
    for (const [what, takeOut] of TAKEN_OUT) {
      const putBack = takeOut();
      try {
        const swept = await settledSweep(lab, from, to);
        read.lines.push(blinksLine(`${spot.name}, swept with the slices' ${what} taken out`, swept));
        out.push(swept.map, swept.film);
        faceCamera(to);
        await lab.step(SETTLE);
        const back = await sweepBlinks(lab, to, from, null, HELD_BACK);
        read.lines.push(blinksLine(`${spot.name}, swept back with the slices' ${what} taken out`, back));
        out.push(back.film);
      } finally {
        putBack();
      }
    }
    for (const part of LEFT_OUT) {
      const without = await settledSweep(lab, from, to, part);
      read.lines.push(blinksLine(`${spot.name}, swept without ${part.name}`, without));
      out.push(without.map);
      // (and back, where a slice fading in to whole is drawn as its twin over its ghost foot: play's flicker
      // "right before it becomes solid")
      faceCamera(to);
      await lab.step(SETTLE);
      const backWithout = await sweepBlinks(lab, to, from, part, HELD_BACK);
      read.lines.push(blinksLine(`${spot.name}, swept back without ${part.name}`, backWithout));
      out.push(backWithout.film);
    }
  }
  if (spot.slow) {
    const pictured = async (degrees: number): Promise<void> => {
      putAway();
      out.push(await lab.screenNow(`${name}-slow-${degrees}`, [`${spot.name}, turning slowly at ${degrees}`]));
    };
    const turn = await slowTurn(lab, spot.facing, pictured);
    read.lines.push(slowTurnLine(spot.name, turn));
    const often = flickered(turn);
    if (often.length > 0) read.problems.flicker.push(`${spot.name}: turned slowly, ${often.join(', ')} cut`);
  }
  for (let turn = 0; turn < spot.turns; turn++) {
    const degrees = Math.round((turn * 360) / spot.turns);
    const yaw = spot.facing + (turn * Math.PI * 2) / spot.turns;
    const turning = spot.turning ? await sweptRound(lab, yaw - (Math.PI * 2) / spot.turns, yaw) : null;
    faceCamera(yaw);
    if (turning === null) await lab.step(EASING);
    // (the slow load's prompt put away: it comes up after the boot, and stood over the arch in every picture)
    putAway();
    out.push(await lab.screenNow(`${name}-${degrees}-easing`, [`${spot.name}, turned ${degrees}`, 'easing']));
    await lab.step(SETTLE);
    const rock = await rockOverView(lab);
    const air = airBrightest(lab);
    const shaft = shaftRead();
    read.lines.push(`${spot.name}, turned ${degrees}: ${shaft.line}`);
    if (shaft.problem) read.problems.shaft.push(`${spot.name}, turned ${degrees}: ${shaft.problem}`);
    const where = `${spot.name}, turned ${degrees}`;
    read.lines.push(`${where}: rock over the view ${percent(rock)}, the air's lamps at most ${air.toFixed(3)}`);
    if (rock > spot.rockMost) read.problems.rock.push(`${where}: rock over ${percent(rock)} of the view`);
    if (air > AIR_MOST) read.problems.air.push(`${where}: the air's lamps light a block by ${air.toFixed(3)}`);
    if (turning !== null) {
      const twins = [...turning.twins].join(', ') || 'none';
      read.lines.push(`${where}: as it turned, rock over the view ${percent(turning.rock)} at most, a slice's `
        + `fading twin drawn ${turning.twinFrames} of ${SWEEP_FRAMES} frames (${twins})`);
      if (turning.twinFrames > 0) read.problems.turning.push(`${where}: as it turned, ${twins} eased through`);
      const most = percent(turning.rock);
      if (turning.rock > spot.rockMost) read.problems.rock.push(`${where}: as it turned, rock over ${most}`);
    }
    out.push(await lab.screenNow(`${name}-${degrees}`, [where, 'settled', `rock over the view ${percent(rock)}`]));
  }
}

/** The spots named (every spot where none are), read with nothing planted or with `canaries` planted. */
async function readSpots(lab: Lab, names: readonly string[] | undefined, canaries: readonly Canary[],
  moments: Pictured[]): Promise<SpotsRead> {
  const read = noneRead();
  const putBack = canaries.map((canary) => canary.plant());
  try {
    for (const spot of SPOTS) {
      if (!names || names.includes(spot.name)) await pictureSpot(lab, spot, moments, read);
    }
  } finally {
    for (const back of putBack) back();
  }
  return read;
}

/** The spots of one canary pass: every spot where any of its canaries is read at all of them. */
function spotsOf(pass: readonly Canary[]): readonly string[] | undefined {
  if (pass.some((canary) => !canary.spots)) return undefined;
  return pass.flatMap((canary) => canary.spots ?? []);
}

/** `names` (every spot where none) kept to those whose name holds `only`. */
function onlyThose(names: readonly string[] | undefined, only: string | null): readonly string[] | undefined {
  if (only === null) return names;
  return (names ?? SPOTS.map((spot) => spot.name)).filter((name) => name.includes(only));
}

/** A share of the spots: its `index`-th of `count`, from 1. */
export interface SpotShare { index: number; count: number }

/** what a turn costs against a plain one: a turning spot sweeps round before it settles */
const TURNING_COST = 1.5;

/** The names of the spots in `share` (every spot where none), dealt by their turns' cost, the costliest first to
 *  the share with least so far, so the shares `lab check` runs side by side end together. */
export function spotsShared(share: SpotShare | null): readonly string[] | undefined {
  if (!share) return undefined;
  const totals = new Array<number>(share.count).fill(0);
  const dealt: string[][] = totals.map(() => []);
  const costOf = (spot: Spot): number => spot.turns * (spot.turning ? TURNING_COST : 1);
  const costliest = [...SPOTS].sort((a, b) => costOf(b) - costOf(a));
  for (const spot of costliest) {
    const least = totals.indexOf(Math.min(...totals));
    totals[least] += costOf(spot);
    dealt[least].push(spot.name);
  }
  return dealt[share.index - 1];
}

/** `lab trialzoom --spots`: the spots play found wrong, pictured turned round, the rock over the view read; with
 *  `share`, that share of them alone (its canaries are read at every spot). */
export async function trialSpots(lab: Lab, canary = false, share: SpotShare | null = null,
  only: string | null = null): Promise<Report> {
  await toVillage(lab);
  await intoChamber(lab);
  setView('top');
  const moments: Pictured[] = [];
  if (!canary) {
    const names = onlyThose(spotsShared(share), only);
    const read = await readSpots(lab, names, [], moments);
    const count = names?.length ?? SPOTS.length;
    const of = share ? ` (share ${share.index} of ${share.count})` : '';
    const lines = [`${moments.length} pictures at ${count} spots${of}`, ...read.lines];
    const problems = Object.values(read.problems).flat();
    return { text: lines.join('\n'), problems, moments };
  }
  const lines: string[] = [];
  const missed: string[] = [];
  for (const [index, pass] of CANARY_PASSES.entries()) {
    const read = await readSpots(lab, onlyThose(spotsOf(pass), only), pass, moments);
    lines.push(`canary pass ${index + 1}:`, ...read.lines);
    for (const planted of pass) {
      if (onlyThose(planted.spots, only)?.length === 0) {
        lines.push(`canary (${planted.caughtBy}, pass ${index + 1}): not read, its spots left out by --only`);
        continue;
      }
      const caught = read.problems[planted.caughtBy].length > 0;
      lines.push(`canary (${planted.caughtBy}, pass ${index + 1}): ${caught ? 'caught' : 'missed'}`);
      if (!caught) missed.push(`canary missed: ${planted.missed}`);
    }
  }
  return { text: lines.join('\n'), problems: missed, moments };
}
