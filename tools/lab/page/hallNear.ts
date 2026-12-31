// `lab hallnear`: the other heroes asked for as the hero nears the village's hall, and not out on the square.
// `game/village.ts` asks for them outright within 12 m of the hall's door (`want`): left to something
// else to ask, a return's plinths stood empty (from play: "forgot to render other heroes in hall"); crossing the square
// toward a portal or a house asks nothing. A boot asks for them as it ends (a return's in `main.ts`, the lab's own),
// so the heroes are made cold again first (`chill`, the lab's hook) and given back warm after: what's read is the
// asking, not a warm-up. Before the engine the warm-up began behind the lobby alone as he neared the hall, given up at
// a held frame, and asked for there at once a phone's square held frames of 280 to 320 ms (trace 476Y-88D5); under the
// engine the heroes' pipelines compile aside. `canary` stands him beyond the reach where he's checked near it, which
// must be caught.
import { Vec3 } from './sceneApi.ts';
import type { Lab, Pictured, Report } from './lab';
import { G } from '../../../src/state';
import { HALL, TERRACE } from '../../../src/data/village';
import * as warm from '../../../src/game/warm';
import { toLobby } from './hallMoves';
import { faceCamera } from '../../../src/core/renderer';
import { perfClock } from '../../../src/core/perfClock';
import { lastPerfFrame, observePerfHud } from '../../../src/ui/perfHud';
import { CLASS_IDS } from '../../../src/data/classes/index';
import { poseApartSettled, POSE_APART_CHECK } from '../../../src/entities/poseApart';
import { dropHeroesBuilt, heroesStanding } from '../../../src/game/hall';
import { viewBy } from './villageHallCull';
import { riseOfAnkles } from './villageHeroStands';
import { canvasOf, readOpaque } from './pixels';
import { leftOut, PIPELINES } from '../../../src/engine/pipelinesAside';

/** what `hallnear` takes */
export interface HallNearOptions {
  canary: boolean;
  cold: boolean;
  film: boolean;
}

/** how far from the hall's door he's stood near it (m) */
const NEAR_DOOR = 8;
/** how far he's stood out on the square (m) */
const FAR_FROM_DOOR = 30;
/** the frames he's given at each place to be asked for */
const ASK_FRAMES = 30;

/** A yes or a no. */
const yesNo = (value: boolean): string => (value ? 'yes' : 'no');

/** `frames` frames stepped until `done` says so; the frames stepped. */
async function stepUntil(lab: Lab, frames: number, done: () => boolean): Promise<number> {
  for (let frame = 0; frame < frames; frame++) {
    if (done()) return frame;
    await lab.step(1);
  }
  return frames;
}

/** Him stood on the square `fromDoor` metres from the hall's door, toward the square's middle; where, as a line. */
async function standFromDoor(lab: Lab, fromDoor: number): Promise<string> {
  const door = new Vec3(TERRACE.x, 0, HALL.door);
  const away = new Vec3(0, 0, 0).sub(door).setY(0).normalize();
  G.player.walkTo = null;
  G.player.pos.copy(door).addScaledVector(away, fromDoor);
  await lab.step(2);
  const at = G.player.pos;
  const measured = Math.hypot(at.x - TERRACE.x, at.z - HALL.door);
  return `stood at ${at.x.toFixed(1)}, ${at.z.toFixed(1)}, ${measured.toFixed(1)} m from the hall's door; `
    + `the mode ${G.mode}, a menu ${G.menuOpen ? 'open' : 'shut'}, the place ${G.arena.place}`;
}

/** Out on the square: the heroes not asked for. */
async function whileFar(lab: Lab, lines: string[]): Promise<string[]> {
  lines.push(await standFromDoor(lab, FAR_FROM_DOOR));
  await stepUntil(lab, ASK_FRAMES, () => warm.isAsked('heroes'));
  lines.push(`out on the square: asked for: ${yesNo(warm.isAsked('heroes'))}`);
  return warm.isAsked('heroes') ? ['hallnear: the heroes asked for out on the square, far from the hall'] : [];
}

/** Near the hall (or, the canary, out on the square again): asked for within a few frames. */
async function whileNear(lab: Lab, lines: string[], canary: boolean): Promise<string[]> {
  lines.push(await standFromDoor(lab, canary ? FAR_FROM_DOOR : NEAR_DOOR));
  const frames = await stepUntil(lab, ASK_FRAMES, () => warm.isAsked('heroes'));
  const asked = warm.isAsked('heroes');
  lines.push(`near the hall: asked for: ${yesNo(asked)}${asked ? ` (in ${frames} frames)` : ''}`);
  return asked ? [] : [`hallnear: the heroes not asked for within ${ASK_FRAMES} frames near the hall`];
}

/** The other heroes asked for as he nears the hall, and not out on the square. */
export async function hallNear(lab: Lab, options: HallNearOptions): Promise<Report> {
  if (options.cold || options.film) return coldDais(lab, options);
  const lines: string[] = [];
  const wasWarm = warm.isWarm('heroes');
  let problems: string[];
  try {
    // (the set-up's run left for the village: the hall is neared only on its square, `villageActive` in main.ts)
    if (G.mode !== 'menu') await toLobby(lab);
    warm.chill('heroes');
    problems = [...await whileFar(lab, lines), ...await whileNear(lab, lines, options.canary)];
  } finally {
    if (wasWarm) warm.markWarm('heroes');
  }
  if (!options.canary) return { text: lines.join('\n'), problems };
  const caught = problems.some((problem) => problem.includes('not asked for'));
  lines.push(`canary: stood out on the square where he's checked near the hall: ${caught ? 'caught' : 'missed'}`);
  return { text: lines.join('\n'), problems: caught ? [] : ['hallnear: the canary went unseen'] };
}

/** Stand just short of the dais as in E0XZ-1WY1. Let the real warm-up and worker messages run between frames.
 *  The usual choice test starts warm and can step through the entire stance before a mirror sends a pose back. */
async function coldDais(lab: Lab, options: HallNearOptions): Promise<Report> {
  if (G.mode !== 'menu' || (options.cold && warm.isWarm('heroes'))) throw new Error('hallnear needs a cold village');
  const lines: string[] = [], problems: string[] = [], moments: Pictured[] = [];
  const expected = CLASS_IDS.filter(id => id !== G.player.cls.id);
  await viewBy(lab, 'third');
  await lab.reduceMotion(false);
  const drawing = lab.drawing, clock = perfClock.now;
  const { realNow } = window.__labClock;
  const first = new Map<string, number>(), highest = new Map<string, number>();
  const feet = new Map<string, [number, number]>();
  const joint = new Vec3();
  const laid = POSE_APART_CHECK.laid;
  lab.drawing = true;
  perfClock.now = realNow;
  observePerfHud(true);
  try {
    if (!options.cold) dropHeroesBuilt();
    await standFromDoor(lab, NEAR_DOOR);
    if (!warm.isAsked('heroes')) throw new Error('hallnear: did not request heroes on approach');
    G.player.place(new Vec3(TERRACE.x - 0.4, 0, HALL.daisZ + 1.8), Math.PI);
    faceCamera(Math.PI);
    const start = realNow();
    let row = -1, sampled = 0, longest = 0, slowFrame = -1;
    const cpu: number[] = [], village: number[] = [];
    const late = PIPELINES.late;
    for (let frame = 0; frame < 4000; frame++) {
      const began = realNow();
      await lab.step(1);
      const elapsed = realNow() - began;
      // Same window on both sides, even when both heroes are already standing on the first frame.
      const timed = lastPerfFrame();
      if (frame < 240 && timed) {
        cpu.push(timed.upd + timed.rnd);
        village.push(timed.stages.village ?? 0);
      }
      if (row < 0 && elapsed > longest) {
        longest = elapsed;
        slowFrame = frame;
      }
      const seen = heroesStanding().filter(p => p.obj.visible && p.obj.parent);
      for (const hero of seen) {
        const id = hero.cls.id;
        if (!first.has(id)) {
          first.set(id, frame);
          lines.push(`${id} in ${Math.round(realNow() - start)} ms, waiting draws: ${leftOut() || 'none'}`);
        }
        const up = riseOfAnkles(hero) + (options.canary ? 0.3 : 0);
        highest.set(id, Math.max(highest.get(id) ?? -Infinity, up));
        const { ankleL, ankleR } = hero.model.joints!;
        for (const ankle of [ankleL, ankleR]) {
          const key = id + (ankle === ankleL ? ' left' : ' right');
          const y = ankle.getWorldPosition(joint).y + (options.canary && sampled === 20 ? 0.3 : 0);
          const [low, high] = feet.get(key) ?? [y, y];
          feet.set(key, [Math.min(low, y), Math.max(high, y)]);
        }
      }
      if (row < 0 && expected.every(id => seen.some(p => p.cls.id === id))) {
        row = frame;
        lines.push(`full row at frame ${frame}, longest game frame #${slowFrame} took ${longest.toFixed(1)} ms, `
          + `${PIPELINES.late - late} late pipelines, partners warm: ${warm.isWarm('partners')}`);
        if (options.cold && warm.isWarm('heroes')) {
          problems.push('the row waited for all the playable copies');
        }
      }
      // Keep the first sight of the body and gear, including any effects still compiling, and the settled row.
      const arrival = first.get(expected[0]);
      if (options.film && arrival !== undefined && (frame - arrival) % 2 === 0) {
        const shot = canvasOf(readOpaque({ left: 0, top: 0, width: innerWidth, height: innerHeight }));
        const tile = {
          view: 'screen',
          png: shot.toDataURL('image/jpeg', 0.93),
          width: shot.width,
          height: shot.height,
        };
        moments.push({ label: `dais-${frame}`, tiles: [tile], notes: [] });
      }
      if (row >= 0) {
        if (seen.length !== expected.length) throw new Error('hallnear: a hero disappeared');
        if (++sampled === 240) break;
        if (!await poseApartSettled()) throw new Error('hallnear: pose workers did not settle');
      }
      window.__labClock.flow(true);
      try { await window.__labClock.realFrame(); } finally { window.__labClock.flow(false); }
    }
    if (sampled < 240) throw new Error(`hallnear: incomplete row, heroes ${warm.needShare('heroes')}`);
    if (cpu.length !== 240 || !village.some(ms => ms > 0)) problems.push('hallnear: missing approach timings');
    for (const [name, times] of [['update + render', cpu], ['village', village]] as const) {
      times.sort((a, b) => a - b);
      const at = (fraction: number) => times[Math.ceil(fraction * times.length) - 1]?.toFixed(2);
      lines.push(`first ${times.length} frames, ${name} (ms): median ${at(0.5)}, p95 ${at(0.95)}, worst ${at(1)}`);
    }
    lines.push(`worker poses applied: ${POSE_APART_CHECK.laid - laid}`);
    for (const [key, [low, high]] of feet) {
      lines.push(`${key} ankle travel ${((high - low) * 100).toFixed(1)} cm`);
      if ((high - low > 0.03) !== options.canary) problems.push(`${key} ankle travel`);
    }
    for (const [id, up] of highest) {
      lines.push(
        `${id} first visible frame ${first.get(id)}, highest ankle above rest ${(up * 100).toFixed(1)} cm`
      );
      if (up > 0.1 !== options.canary)
        problems.push(`${id}: ${options.canary ? 'missed the lift' : 'lifted a foot'}`);
    }
    return { text: lines.join('\n'), moments, problems };
  } finally {
    observePerfHud(false);
    perfClock.now = clock;
    lab.drawing = drawing;
    await lab.reduceMotion(true);
  }
}
