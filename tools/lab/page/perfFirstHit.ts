// `lab perf --lobby`: the frame of the first hit on a dummy against the frames round it, and what the timed casts
// made at its first use (`src/perf/firstUses.ts`): a number's digits, the readout's faces, which the lobby readies
// before any hit. Judged by what was made, never by the frame's time: that moves with whatever else the PC does.
import { YARD_DUMMIES } from '../../../src/data/village';
import { medianOf } from './gpuTurns';
import { screenArea, type Lab, type Pictured } from './lab';
import { Vec3 } from './sceneApi.ts';

type FirstUses = typeof import('../../../src/perf/firstUses');
type NumbersAhead = typeof import('../../../src/combat/numbersAhead');
type Glyphs = typeof import('../../../src/ui/overlay/glyphs');

/** the game's record of its first uses, its readying of the numbers and their digits, where the commit has them (an
 *  A/B's older side may not) */
const uses = Object.values(import.meta.glob<FirstUses>('../../../src/perf/firstUses.ts', { eager: true }))[0];
const ahead = Object.values(
  import.meta.glob<NumbersAhead>('../../../src/combat/numbersAhead.ts', { eager: true }),
)[0];
const glyphs = Object.values(import.meta.glob<Glyphs>('../../../src/ui/overlay/glyphs.ts', { eager: true }))[0];

/** over a dummy's readout and the numbers rising from it (m) */
const READOUT_TOP = 3.2;

/** What a phase's timed frames say of a hit: each frame's work on the page (ms), its stages and its first uses. */
export interface HitPhase {
  name: string;
  hits?: number[];
  frames: { cpu: number; stages: Record<string, number>; made: string[] }[];
}

/** How many first uses the game has noted so far (0 where the commit notes none). */
export const madeSoFar = (): number => uses?.firstUses() ?? 0;

/** What the game made at its first use since `madeSoFar` read `count`. */
export const madeSince = (count: number): string[] => uses?.firstUsesSince(count) ?? [];

/** The first hit's line: its frame's work on the page against the phase's middle one, and its projectiles' part. */
export function hitLines(phase: HitPhase): string[] {
  if (!phase.hits?.length) return [];
  const index = phase.hits[0];
  const hit = phase.frames[index];
  const usual = medianOf(phase.frames.map((frame) => frame.cpu));
  const times = `${(hit.cpu / usual).toFixed(1)} times the phase's middle frame, ${usual.toFixed(1)}`;
  return [
    `  dummy hits: ${phase.hits.length}, first on frame ${index}, CPU ${hit.cpu.toFixed(1)} ms (${times}), `
      + `projectiles ${(hit.stages.projectiles ?? 0).toFixed(1)} ms`,
  ];
}

/** What `phases`' casts made at its first use, a line a frame: each should have been ready before. */
export function madeInPlay(phases: readonly HitPhase[]): string[] {
  return phases
    .filter((phase) => phase.hits)
    .flatMap((phase) => phase.frames.flatMap((frame, index) => (
      frame.made.length ? [`${phase.name}: frame ${index} made at its first use: ${frame.made.join(', ')}`] : []
    )));
}

/** The dummies as the casts end, their readouts over them and a number still rising where `--after` ends soon enough:
 *  what an A/B holds to look alike. */
export function hitPicture(lab: Lab): Promise<Pictured> {
  const round = YARD_DUMMIES.flatMap(([x, z]) => [new Vec3(x, 0, z), new Vec3(x, READOUT_TOP, z)]);
  return lab.screen('the dummies as the casts end', [], screenArea(round));
}

/** The canary: every digit forgotten and none readied, and `cast` timed again: its hit must be caught making them. */
export async function hitCanary(cast: () => Promise<readonly HitPhase[]>): Promise<{
  lines: string[]; problems: string[];
}> {
  if (!glyphs || !ahead || !uses) return { lines: [], problems: ['the canary: this commit readies no numbers'] };
  ahead.NUMBERS_AHEAD.on = false;
  glyphs.forgetGlyphs();
  try {
    const phases = await cast();
    const made = madeInPlay(phases);
    const lines = [...phases.flatMap(hitLines), ...made].map((line) => `  the canary: ${line.trim()}`);
    const caught = made.some((line) => line.includes('the digits of'));
    return { lines, problems: caught ? [] : ['the canary\'s numbers, none readied, went unseen'] };
  } finally {
    ahead.NUMBERS_AHEAD.on = true;
  }
}
