// `lab shownwhole`: what a player does in the village leaves nothing out of a frame. From the owner, at Very low in
// the yard on a PR's preview: "when I opened the bag... I saw a white screen, then it slowly started populating,
// the only thing I did is opened the inventory". A draw whose pipeline is still compiling is left out, the sky's
// pale clear in its place, so each thing a player does there (the bag opened and shut by I, the window gone full
// screen at that same key as a visit's first gesture makes it, full screen left, the pause menu, the map) is done on
// a page booted at a level (`--boot verylow`) and its frames counted for draws left out (`PIPELINES.unready`) and
// pipelines first asked for in play (`PIPELINES.late`), until nothing compiles and no switch waits. The game keeps
// a watch of its own on every frame it shows after the loading screen (src/engine/leftOutWatch.ts: each stretch of
// frames with a draw left out a note a report carries), so what the page's boot noted is said first, and the canary
// is read through it: new pipelines held back as a busy GPU holds them and a box drawn that asks for one of its own
// must be counted here and noted there, by name, with how long it lasted.
import type { Lab, Pictured, Report, Screen } from './lab';
import { PIPELINES, releaseHeld, type PipelineAsked } from '../../../src/engine/pipelinesAside';
import { LEFT_OUT, type Stretch, WHOLE_ENDS, watchLeftOut } from '../../../src/engine/leftOutWatch';
import { RUST, rustSwitching } from '../../../src/engine';
import { G } from '../../../src/state';
import { qualityLevel, qualitySetting, setQuality } from '../../../src/core/quality';
import { shareNow } from './sceneShare';
import { firstHudPaint } from './framePaints';
import { cameraYaw, faceCamera, saveCamera } from '../../../src/core/renderer';
import type { QualityLevel } from '../../../src/data/quality';
import { isWarm, type Need } from '../../../src/game/warm';
import { WARM_BEHIND } from '../../../src/game/warmup';
import { buildingBehind } from '../../../src/game/behind';
import { perfClock } from '../../../src/ui/perfHud';
import { boxOfItsOwn } from './rustReveal';
import { openVillageHud, standOnTheSquare } from './uiVillageHud';
import { waysBack } from './shownWholeBack';
import { atEachStart, firstPick, onFirstHall, previewHall, unwaitedFor, watchSet }
  from './shownWholePick';

/** Village interactions to test for missing geometry. */
export interface ShownWholeOptions {
  /** Auto's read of another level played (`probeEvents`): the level gone to and back from the one booted */
  probe?: QualityLevel;
  /** the page was opened again as a return (node/asReturn.mjs): the bag is opened in the lobby's first second, the
   *  fight's, the heroes' and the rooms' warm-ups still running behind it, and watched till they're done */
  returned?: boolean;
  /** the slab alone (`shownWholeHole.ts`): a thing whose shading still compiles shows the ground behind it */
  hole?: boolean;
  /** a run left for the village in each biome alone (`shownWholeBack.ts`) */
  back?: boolean;
}

/** the engine told what waits (src/engine/shadingWaits.ts), where the commit has it: an A/B's other side may not */
const TELLS_WAITS = Object.keys(import.meta.glob('../../../src/engine/shadingWaits.ts')).length > 0;

/** The slab's check (`shownWholeHole.ts`), its lines, problems and pictures added to a report's. */
async function judgeHole(lab: Lab, lines: string[], problems: string[], moments: Pictured[]): Promise<void> {
  if (!TELLS_WAITS) {
    lines.push('a thing still compiling: this commit\'s engine is never told of one');
    return;
  }
  const { holeOf } = await import('./shownWholeHole');
  await standOnTheSquare(lab);
  const hole = await holeOf(lab);
  lines.push(...hole.lines);
  problems.push(...hole.problems);
  moments.push(...hole.moments);
}

/** a player's window before the page goes full screen (a browser's tab on a 1080p screen) and full screen */
const WINDOW: Screen = { width: 1910, height: 947, ratio: 1 };
const FULL: Screen = { width: 1920, height: 1080, ratio: 1 };

/** the frames stepped for the page to settle before an event */
const SETTLE = 6;
/** the most frames an event is given to draw whole */
const SETTLE_MOST = 900;
/** the frames drawn after nothing compiles, for a frame's own late asks */
const AFTER_FRAMES = 6;
/** the most frames of an event pictured: the first ones that leave a draw out */
const PICTURED_MOST = 2;
/** whether frames that leave a draw out are pictured: not after a first visit's pick, where the page's screenshot
 *  never came back (`lab.screen` hung there, the hero chosen by the screen's own close) */
let picturing = true;

/** the frames the canary's pipelines are held back for */
const HELD_FRAMES = 40;

/** the warm-ups that run behind a return's lobby */
const BEHIND_NEEDS: Need[] = ['fight', 'heroes', 'rooms'];
/** the frames of a return's lobby before the bag is opened (half a second) */
const RETURN_BAG_AT = 30;
/** the most frames a return's lobby is watched for (60 s of the lab's frames) */
const RETURN_MOST = 3600;

/** Something a player does, by name. */
interface Done { name: string; act: () => Promise<void> }

/** What an event's frames left out. */
interface Watched {
  name: string;
  frames: number;
  leftOut: number;
  framesLeftOut: number;
  late: number;
  hung: boolean;
}

/** whether the engine still compiles a pipeline asked for, or a switch waits on its own */
const waiting = (): boolean => PIPELINES.compiling > 0 || rustSwitching();

/** `event` done and the page stepped until it draws whole; what each frame left out on the way. */
async function watch(
  lab: Lab,
  event: Done,
  pictures: Pictured[],
  busy: () => boolean = () => false,
  most = SETTLE_MOST,
): Promise<Watched> {
  const late = PIPELINES.late;
  const seen: Watched = { name: event.name, frames: 0, leftOut: 0, framesLeftOut: 0, late: 0, hung: false };
  await event.act();
  let settled = 0;
  let pictured = 0;
  while (settled < AFTER_FRAMES && seen.frames < most) {
    PIPELINES.unready = 0;
    await window.__labClock.realFrame();
    await lab.step(1);
    seen.frames++;
    const leftOut = PIPELINES.unready;
    seen.leftOut += leftOut;
    if (leftOut > 0) seen.framesLeftOut++;
    if (leftOut > 0 && picturing && pictured < PICTURED_MOST) {
      pictured++;
      const note = `${leftOut} draws left out on it, ${PIPELINES.compiling} pipelines compiling`;
      pictures.push(await lab.screen(`${event.name}: frame ${seen.frames} after it`, [note]));
    }
    settled = waiting() || busy() ? 0 : settled + 1;
  }
  seen.hung = waiting() || busy();
  seen.late = PIPELINES.late - late;
  return seen;
}

/** What a player does with the bag and the window where the hero stands, in turn. */
function eventsHere(lab: Lab, where: string): Done[] {
  const key = (code: string) => () => lab.press(code);
  const fullWithTheBag = async (): Promise<void> => {
    await lab.showOn(FULL);
    await lab.press('KeyI');
  };
  return [
    { name: `${where}: the bag opened by I`, act: key('KeyI') },
    { name: `${where}: the bag shut by I`, act: key('KeyI') },
    { name: `${where}: the window gone full screen as I opens the bag`, act: fullWithTheBag },
    { name: `${where}: full screen left with the bag open`, act: () => lab.showOn(WINDOW) },
    { name: `${where}: the bag shut in the window`, act: key('KeyI') },
    { name: `${where}: the map opened by M`, act: key('KeyM') },
    { name: `${where}: the map shut by M`, act: key('KeyM') },
    { name: `${where}: the pause menu opened by Escape`, act: key('Escape') },
    { name: `${where}: the pause menu shut by Escape`, act: key('Escape') },
  ];
}

/** Whether anything is still warmed or built behind the lobby. */
const behindBusy = (): boolean => leftBehind().length > 0 || buildingBehind();

/** The needs still to warm behind the lobby: not warm, and not given up there (they wait for what needs them). */
const leftBehind = (): Need[] => BEHIND_NEEDS.filter((need) => !isWarm(need) && !WARM_BEHIND.givenUp.has(need));

/** the frames between a level's switch and the window's change, each tried: at once, while the switch's pipelines
 *  compile aside, and well into it */
const PROBE_GAPS = [0, 1, 3, 12, 40];

/** Auto's read of the lowest level in the village (`probe` in core/quality.ts: a first visit's, and every seventh
 *  day's) as a player's first key meets it: the level switched to `to` and, `gap` frames on, the window gone full
 *  screen as I opens the bag. */
function probeEvents(lab: Lab, from: QualityLevel, to: QualityLevel): Done[] {
  const events: Done[] = [];
  for (const gap of PROBE_GAPS) {
    const act = async (): Promise<void> => {
      setQuality(to);
      for (let frame = 0; frame < gap; frame++) {
        await window.__labClock.realFrame();
        await lab.step(1);
      }
      await lab.showOn(FULL);
      await lab.press('KeyI');
    };
    const back = async (): Promise<void> => {
      await lab.press('KeyI');
      setQuality(from);
      for (let frame = 0; frame < gap; frame++) {
        await window.__labClock.realFrame();
        await lab.step(1);
      }
      await lab.showOn(WINDOW);
    };
    events.push({ name: `${from} to ${to}, full screen and the bag ${gap} frames on`, act });
    events.push({ name: `${to} back to ${from}, the window ${gap} frames on`, act: back });
  }
  return events;
}

/** What is still to do behind the lobby, in words. */
function behindSaid(): string {
  const left = leftBehind();
  const givenUp = [...WARM_BEHIND.givenUp];
  return (left.length ? `still to warm behind it: ${left.join(', ')}` : 'nothing left to warm behind it')
    + (givenUp.length ? `, given up: ${givenUp.join(', ')}` : '')
    + (buildingBehind() ? ', heroes still building' : '');
}

/** A return's lobby from its reveal: a few frames, then the bag opened by I and watched till nothing is left to do
 *  behind the lobby, and shut again. The game's slices behind it are timed by the browser's clock meanwhile (on the
 *  lab's, standing still within a frame, none ends: page/lobbyStart.ts). */
async function returnEvents(lab: Lab, pictures: Pictured[]): Promise<Watched[]> {
  const clock = perfClock.now;
  perfClock.now = () => window.__labClock.realNow();
  try {
    const key = (code: string) => () => lab.press(code);
    const reveal = await watch(lab, { name: 'the lobby of a return shown', act: async () => {} }, pictures,
      () => true, RETURN_BAG_AT);
    reveal.hung = false;
    const opened = await watch(lab, { name: 'the lobby of a return: the bag opened by I in its first second',
      act: key('KeyI') }, pictures, behindBusy, RETURN_MOST);
    const shut = await watch(lab, { name: 'the lobby of a return: the bag shut by I', act: key('KeyI') }, pictures);
    return [reveal, opened, shut];
  } finally {
    perfClock.now = clock;
  }
}

/** The game's own watch in a line: the stretches of frames it noted as shown with draws left out. */
function watchSaid(): string {
  const notes = LEFT_OUT.stretches.map((stretch) => stretch.note[1]);
  const more = LEFT_OUT.unnoted ? ` and ${LEFT_OUT.unnoted} more not noted` : '';
  return notes.length ? `${notes.length} stretches${more}: ${notes.join(' ')}` : 'no frame shown with a draw left out';
}

/** What the canary's frames left out, as counted here and as the game's own watch noted them. */
interface Caught { held: Watched; after: Watched; noted: Stretch | undefined; inNotes: boolean }

/**
 * The canary: every new pipeline held back as a busy GPU holds it (`PIPELINES.hold`) and a box drawn before the hero
 * that asks for one of its own, for `HELD_FRAMES` frames, then let go and the frames stepped till the game's watch
 * ends its stretch. The game's watch is begun again for it, and its note taken out of the boot's after.
 */
async function canaryCaught(lab: Lab, pictures: Pictured[]): Promise<Caught> {
  const box = boxOfItsOwn();
  const notes = PIPELINES.notes.length;
  const plant = async (): Promise<void> => {
    watchLeftOut();
    PIPELINES.hold = true;
    G.scene.add(box);
  };
  const letGo = async (): Promise<void> => releaseHeld();
  let ended = 0;
  const stretchOpen = (): boolean => ended++ < WHOLE_ENDS;
  try {
    const held = await watch(lab, { name: 'the canary: a pipeline held back', act: plant }, pictures,
      () => true, HELD_FRAMES);
    const after = await watch(lab, { name: 'the canary: its pipeline let go', act: letGo }, pictures, stretchOpen);
    const noted = LEFT_OUT.stretches[0];
    const inNotes = Boolean(noted) && PIPELINES.notes.includes(noted.note);
    return { held, after, noted, inNotes };
  } finally {
    releaseHeld();
    G.scene.remove(box);
    box.geometry.dispose();
    (box.material as { dispose(): void }).dispose();
    PIPELINES.notes.length = Math.min(PIPELINES.notes.length, notes);
    watchLeftOut();
  }
}

/** The canary's problems: what it must have left out here and noted in the game's own watch. */
function canaryProblems(caught: Caught): string[] {
  const problems: string[] = [];
  const { held, after, noted } = caught;
  if (held.leftOut <= 0) problems.push('the canary was missed: its pipeline held back, no frame left a draw out');
  if (!noted || !caught.inNotes) {
    problems.push('the canary was missed by the game\'s own watch: no stretch among the notes a report carries');
    return problems;
  }
  if (noted.frames < held.framesLeftOut) {
    problems.push(`the game's watch counted ${noted.frames} frames of the canary's ${held.framesLeftOut}`);
  }
  if (!noted.over) problems.push(`the game's watch never ended the canary's stretch (${after.frames} frames on)`);
  if (!noted.without) problems.push('the game\'s watch named nothing the canary\'s frames were drawn without');
  return problems;
}

/** Where a measure's findings go, and how an event's frames are judged. */
interface Findings { lines: string[]; problems: string[]; moments: Pictured[]; judge: (seen: Watched) => void }

/** Pipelines in words, each by what it is. */
const named = (asked: PipelineAsked[]): string => asked.map((pipeline) => pipeline.what).join('; ');

/**
 * A first visit's hero chosen on the hero selection screen (`shownWholePick.ts`): the pick's frames judged as any
 * event's, then the village at each of its starts, and what their frames set that the boot never waited for (from
 * play, K74F-VDJ9: left out for 3.4 s on a busy GPU); the command's canary is read so too (`measureShownWhole`).
 */
async function judgeFirstPick(lab: Lab, found: Findings): Promise<void> {
  const { lines, problems } = found;
  lines.push(`a first visit's hall at its reveal: ${behindSaid()}`);
  const preview = qualitySetting() === 'auto' && RUST.backend === 'webgpu';
  const { waitLeft, made } = PIPELINES;
  const held = async (event: Done): Promise<void> => {
    const seen = await watch(lab, event, [], () => true, AFTER_FRAMES);
    seen.hung = false; // fixed stretch, still compiling by design
    found.judge(seen);
  };
  const set = watchSet();
  try {
    if (preview) {
      // The lab starts after the logo has gone. Replay the overlap with its last particles.
      PIPELINES.waitLeft = 0;
      PIPELINES.hold = true;
      await held({ name: 'Auto hall preview during logo exit', act: previewHall });
      PIPELINES.waitLeft = waitLeft;
      lines.push(`${PIPELINES.made - made} new pipelines, ${PIPELINES.compiling} still compiling at the pick`);
      if (PIPELINES.made === made || !PIPELINES.compiling) problems.push('no cold hall switch exercised');
      const hud = await firstHudPaint(async () => {
        // As on the first gesture in TM2G-6JPJ, expand a desktop window to the full 16:9 display.
        const height = Math.round(innerWidth * 9 / 16);
        if (innerHeight < height) await lab.showOn({ width: innerWidth, height, ratio: devicePixelRatio });
        await held(firstPick(lab));
        if (qualityLevel() !== 'low') problems.push('the pick left the village at the hall preview level');
        // Even if the camera landed exactly where it stood under the loading screen, exercise
        // the first minimap repaint. A small turn should reuse the village plan (JXZZ-89Y0).
        const restore = saveCamera();
        try {
          faceCamera(cameraYaw() - Math.PI + 0.01);
          const letGo: Done = { name: 'the village as the held compiles finish', act: async () => releaseHeld() };
          found.judge(await watch(lab, letGo, []));
        } finally {
          restore();
        }
      });
      lines.push(hud.line);
      problems.push(...hud.problems);
    } else found.judge(await watch(lab, firstPick(lab), found.moments));
  } finally {
    PIPELINES.waitLeft = waitLeft;
    if (preview) releaseHeld();
    set.stop();
  }
  const shown = { name: 'as the pick left him', set: set.asked.size, late: unwaitedFor(set.asked) };
  // (the other starts are said, not judged: a boot opens on one, the one its last wait drew, and the others are
  // reached by a walk, whose pipelines the warm-ups behind the lobby ready)
  for (const start of [shown, ...await atEachStart(lab)]) {
    const other = start === shown ? '' : ' (another start than this boot\'s)';
    lines.push(`the village ${start.name}${other}: ${start.set} scene pipelines set, ${start.late.length} of them `
      + `never waited for by the boot${start.late.length ? `: ${named(start.late)}` : ''}`);
  }
  if (shown.late.length) {
    problems.push(`a first visit's village ${shown.name}: drawn with ${shown.late.length} pipelines the boot never `
      + `waited for, left out on a busy GPU till they compile (K74F-VDJ9): ${named(shown.late)}`);
  }
  watchLeftOut();
}

const lineOf = (seen: Watched): string => `${seen.name}: ${seen.leftOut} draws left out over ${seen.framesLeftOut} `
  + `of ${seen.frames} frames, ${seen.late} pipelines first asked for in play`;

/** Check that the village stays complete through the chosen actions. */
export async function measureShownWhole(lab: Lab, options: ShownWholeOptions): Promise<Report> {
  const problems: string[] = [];
  const lines: string[] = [];
  const moments: Pictured[] = [];
  const counts: Record<string, number> = {};
  const drawing = lab.drawing;
  lab.drawing = true;
  try {
    if (PIPELINES.waitLeft !== Infinity) return { text: '', problems: ['not in play: the loading screens wait'] };
    const share = Math.round(shareNow() * 100);
    lines.push(`at ${qualityLevel()}, its scene at ${share}%, drawn `
      + (RUST.bridge?.levels.direct ? 'straight onto the screen' : 'into a frame of light'));
    lines.push(`the game's own watch since the loading screen left: ${watchSaid()}`);
    if (LEFT_OUT.stretches.length) problems.push(`the page's boot showed frames with draws left out: ${watchSaid()}`);
    const stands: [string, () => Promise<void>][] = [
      ['on the square', () => standOnTheSquare(lab)],
      ['in the yard', () => openVillageHud(lab, false)],
    ];
    const judge = (seen: Watched): void => {
      lines.push(lineOf(seen));
      counts[`${seen.name}: left out`] = seen.leftOut;
      if (seen.hung) problems.push(`${seen.name}: still waited after ${seen.frames} frames`);
      if (seen.leftOut > 0) {
        problems.push(`${seen.name}: ${seen.leftOut} draws left out over ${seen.framesLeftOut} frames: a frame `
          + 'was shown with parts of the scene missing');
      }
    };
    if (options.hole) await judgeHole(lab, lines, problems, moments);
    if (options.back) {
      for (const way of await waysBack(lab)) {
        lines.push(way.line);
        problems.push(...way.problems);
      }
    }
    if (options.hole || options.back) return { text: lines.join('\n'), problems, moments };
    const first = onFirstHall();
    picturing = !first;
    if (first) await judgeFirstPick(lab, { lines, problems, moments, judge });
    if (options.returned) {
      lines.push(`the lobby of a return at its reveal: ${behindSaid()}`);
      (await returnEvents(lab, moments)).forEach(judge);
      lines.push(`after it: ${behindSaid()}`);
    }
    if (options.probe) {
      await lab.showOn(WINDOW);
      await openVillageHud(lab, false);
      await lab.step(SETTLE);
      const from = qualityLevel();
      for (const event of probeEvents(lab, from, options.probe)) judge(await watch(lab, event, moments));
      setQuality(from);
    }
    for (const [where, stand] of options.returned || options.probe || first ? [] : stands) {
      await lab.showOn(WINDOW);
      await stand();
      await lab.step(SETTLE);
      for (const event of eventsHere(lab, where)) {
        judge(await watch(lab, event, moments));
      }
    }
    if (LEFT_OUT.stretches.length) {
      lines.push(`the game's own watch over those: ${watchSaid()}`);
    }
    const set = first ? watchSet() : null;
    const caught = await canaryCaught(lab, []);
    set?.stop();
    const caughtLate = set ? unwaitedFor(set.asked).length : 0;
    if (set) lines.push(`the canary's frames set ${caughtLate} pipelines never waited for by the boot (its box's)`);
    if (set && caughtLate <= 0) problems.push('the canary was missed: its box\'s pipeline, asked late, went unseen');
    lines.push(`the canary, a pipeline held back ${HELD_FRAMES} frames: ${caught.held.leftOut} draws left out over `
      + `${caught.held.framesLeftOut} frames here; the game's watch: ${caught.noted?.note[1] ?? 'nothing noted'}`);
    problems.push(...canaryProblems(caught));
    if (!first) await judgeHole(lab, lines, problems, moments);
  } finally {
    lab.drawing = drawing;
    picturing = true;
  }
  return { text: lines.join('\n'), problems, moments, counts };
}
