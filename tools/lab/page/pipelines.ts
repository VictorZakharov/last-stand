// `lab pipelines`: the engine's scene pipelines the boot asks for, step by step and by kind, against those the
// lobby's frames draw with (`PIPELINES_ASKED` in src/engine/pipelinesAside.ts). The loading screen waits for every
// pipeline except those requested via pipelinesBeside. An Adreno 810 waited 12 s at "Warming the hearth" with 34
// still compiling (trace DMDE-1E1R), so one asked for and never drawn is boot time for nothing. The lobby must have
// drawn with some of them (else nothing was measured), and the loading screen wait for at most `UNDER_LOADING_MOST`
// before its last step: the engine made all 48 of its lit pipelines as it started, at 4 samples, and all 48 again
// at a phone's one, 152 asked there and 128 of them never drawn; 47 once each was made as it was first asked for
// (Bulwark c9e506c). `--canary` forgets what was drawn and draws no frame: every pipeline must then read as never
// drawn.
import * as aside from '../../../src/engine/pipelinesAside';
import type { PipelineAsked } from '../../../src/engine/pipelinesAside';
import { loadingSteps } from '../../../src/ui/loading';
import { engineCanvas, RUST, rustSceneSize } from '../../../src/engine/index';
import { G } from '../../../src/state';
import type { Mesh, Node } from '../../../src/engine/api';
import { shareNow } from './sceneShare';
import { askerOf } from './askers';
import { heldTheBootCanary } from './pipelinesHeld';
import { folkHandedOver } from './pipelinesFolk';
import type { Lab, Report } from './lab';

/** The census, where the tree keeps one (a tree before it: none, as an A/B's other side may be). */
const census = (): PipelineAsked[] | undefined => (aside as { PIPELINES_ASKED?: PipelineAsked[] }).PIPELINES_ASKED;

/** The options `lab pipelines` takes. */
export interface PipelinesOptions {
  frames: number;
  canary: boolean;
}

/** How many of a kind were asked for, and how many of those a pass has set since. */
interface Tally { asked: number; drawn: number }

/** Both groups compete for compile threads even when no frame waits on them. */
const UNDER_LOADING_MOST = 80;
const BESIDE_MOST = 16;
const EARLY_MOST = 91;

/** the name of the time after the boot's last step was shown */
const IN_LAST_STEP = 'in the last step and after it';

/** The loading step `at` fell in (the last shown at or before it). */
function stepAt(at: number): string {
  let step = 'before the first step';
  for (const shown of loadingSteps) {
    if (shown.at <= at) step = shown.label;
  }
  return step;
}

/** Whether a frame under the loading screen waited for `pipeline` (a census without the field: taken as so). */
function heldTheBoot(pipeline: PipelineAsked): boolean {
  return (pipeline as { heldTheBoot?: boolean }).heldTheBoot ?? true;
}

/** When `pipeline` was asked for and whether the boot's frames waited for it, where the census says. */
function whenAsked(pipeline: PipelineAsked): string {
  const said = pipeline as { booting?: boolean; heldTheBoot?: boolean };
  if (said.booting === false) return ' (asked after the boot)';
  if (said.heldTheBoot === false) return ' (asked in the boot, never waited for)';
  return '';
}

/** Who asked for `pipeline`, where the tree's census keeps its stack (a dev build's), as ` asked by ...`. */
function askedBy(pipeline: PipelineAsked): string {
  const stack = (pipeline as { stack?: string }).stack;
  return stack ? `\n    asked by ${askerOf(stack)}` : '';
}

/** The pipelines asked for, by step and then kind, those of the last step and after under one name. */
function tallied(asked: readonly PipelineAsked[], lastStepAt: number): Map<string, Map<string, Tally>> {
  const steps = new Map<string, Map<string, Tally>>();
  for (const pipeline of asked) {
    const step = pipeline.at >= lastStepAt ? IN_LAST_STEP : stepAt(pipeline.at);
    const kinds = steps.get(step) ?? new Map<string, Tally>();
    steps.set(step, kinds);
    const tally = kinds.get(pipeline.kind) ?? { asked: 0, drawn: 0 };
    kinds.set(pipeline.kind, tally);
    tally.asked++;
    if (pipeline.drawn) tally.drawn++;
  }
  return steps;
}

/** A line for each step: its pipelines by kind, asked and drawn. */
function stepLines(steps: Map<string, Map<string, Tally>>): string[] {
  const lines: string[] = [];
  for (const [step, kinds] of steps) {
    const parts = [...kinds].map(([kind, tally]) => `${kind} ${tally.asked} (${tally.drawn} drawn)`);
    lines.push(`  ${step}: ${parts.join(', ')}`);
  }
  return lines;
}

/** `frames` of the lobby, drawn (the canary: what was drawn forgotten, and none stepped: the lab draws some of its
 *  frames with its drawing off). */
async function lobbyFrames(lab: Lab, frames: number, canary: boolean): Promise<void> {
  if (canary) {
    for (const pipeline of census() ?? []) pipeline.drawn = false;
    return;
  }
  lab.drawing = true;
  try {
    await lab.step(frames);
  } finally {
    lab.drawing = false;
  }
}

/** The scene's path to `node`, its names (or its kind) from the top. */
function pathOf(node: Node): string {
  const names: string[] = [];
  for (let at: Node | null = node; at && at !== G.scene; at = at.parent) names.unshift(at.name || at.type);
  return names.join(' / ');
}

/**
 * The meshes drawn by the batches whose pipeline a frame's draw met first (the engine's note, `askedInDraw`),
 * each by its path and how many: what to hand over as it's built. None where the tree has no such note (an
 * A/B's other side).
 */
export function meshesAskedLate(): string[] {
  const bridge = RUST.bridge as { askedInDraw?: (scene: Node) => { mesh: Mesh }[] } | null;
  if (!bridge?.askedInDraw) return [];
  const counts = new Map<string, number>();
  for (const { mesh } of bridge.askedInDraw(G.scene)) {
    const path = pathOf(mesh);
    counts.set(path, (counts.get(path) ?? 0) + 1);
  }
  const lines = [...counts].map(([path, count]) => (count > 1 ? `  ${path} x${count}` : `  ${path}`));
  return ["drawn by what a frame's draw met first (the engine's note):", ...(lines.length ? lines : ['  none'])];
}

/** The pipelines the boot made there and then, on the GPU's process's main thread (`MADE_AT_ONCE`, a tree before
 *  it none). */
function madeAtOnceLines(): string[] {
  const made = (aside as { MADE_AT_ONCE?: string[] }).MADE_AT_ONCE;
  if (!made) return [];
  const onTheSpot = aside.PIPELINES.notes.filter(([, note]) => note.includes('made on the spot'));
  return [`made there and then while booting: ${made.length}`, ...made.map((what) => `  ${what}`),
    `kept ones needed before they were ready, made on the spot: ${onTheSpot.length}`,
    ...onTheSpot.map(([at, note]) => `  at ${at} ms ${note}`)];
}

/** `lab pipelines`: what the boot asked for, step by step, and what `frames` of the lobby drew with. */
export async function pipelinesCensus(lab: Lab, options: PipelinesOptions): Promise<Report> {
  const lastStep = loadingSteps[loadingSteps.length - 1];
  if (!lastStep) return { text: 'no loading steps: the boot was never seen', problems: ['no loading steps'] };
  const kept = census();
  if (!kept) return { text: 'a tree before the census of pipelines (PIPELINES_ASKED)', problems: [] };
  const asked = kept.slice();
  await lobbyFrames(lab, options.frames, options.canary);
  // (what the loading screen waited for: asked before its last step, the lobby's own lit then)
  const underLoading = asked.filter((pipeline) => pipeline.at < lastStep.at);
  // Count a pipeline against the bar if a covered frame actually waited on it.
  // Older A/B builds have no beside field and keep the original check.
  const beside = underLoading.filter((pipeline) => pipeline.beside && !heldTheBoot(pipeline)).length;
  const onBar = underLoading.length - beside;
  const drawn = asked.filter((pipeline) => pipeline.drawn);
  const unseen = underLoading.filter((pipeline) => !pipeline.drawn);
  // (what the lobby's frames draw with, first asked for in the boot's last step: that step waits for each with
  // nothing else left to do, where one asked for as its thing is built compiles beside the steps between)
  const drawnLate = asked.filter((pipeline) => pipeline.at >= lastStep.at && pipeline.drawn);
  // (of those, the ones a frame under the loading screen waited for, where the census says (a tree before it:
  // every one): asked for behind the lobby once it shows, or never set by the boot's frames, none held it)
  const heldLate = drawnLate.filter(heldTheBoot);
  const lines = [
    `${asked.length} scene pipelines asked for by the end of the boot, ${underLoading.length} of them before its `
      + `last step ("${lastStep.label}"); ${options.canary ? 'no' : options.frames} frames of the lobby drawn`,
    `before the last step: ${onBar} on the loading bar, ${beside} beside it`,
    'by step and kind (asked, of them drawn since):',
    ...stepLines(tallied(asked, lastStep.at)),
    `asked before the last step and never drawn in the lobby: ${unseen.length} of ${underLoading.length}`,
    ...stepLines(tallied(unseen, lastStep.at)),
    `drawn in the lobby and first asked for in the boot's last step: ${drawnLate.length}, `
      + `${heldLate.length} of them waited for by its frames`,
    `waited for by the boot's frames, whenever asked: ${asked.filter(heldTheBoot).length} of ${asked.length}`,
    ...drawnLate.map((pipeline) => `  ${pipeline.what}${whenAsked(pipeline)}${askedBy(pipeline)}`),
    ...(heldLate.length ? meshesAskedLate() : []),
    ...madeAtOnceLines(),
  ];
  const problems: string[] = [];
  // (one made there and then holds the GPU's process's main thread, the loading screen's compositor with it: the
  // pool's lit pipelines, the heroes' since #1564, held the owner's boot 7 to 11 s, SDGG-YG6F; main before the fix
  // is this check's canary, `--ab`)
  const madeAtOnce = (aside as { MADE_AT_ONCE?: string[] }).MADE_AT_ONCE ?? [];
  if (madeAtOnce.length) problems.push(`${madeAtOnce.length} pipelines made there and then while booting`);
  // (the level booted at draws its scene at a share of the screen from its first frame: a boot that drew the
  // screen's own pixels first made the full-size targets and their pipelines, then the scaled ones)
  {
    const canvas = engineCanvas();
    const scene = rustSceneSize();
    const resolution = shareNow();
    const direct = RUST.bridge?.levels.direct;
    lines.push(`the level's share ${resolution * 100}%: scene ${scene.width}x${scene.height}, `
      + `canvas ${canvas?.width}x${canvas?.height}, direct drawing ${direct ? 'on' : 'off'}`);
    // The canvas and scene are each rounded down from CSS dimensions.
    if (!canvas || !scene.width || !scene.height
      || Math.abs(scene.width - canvas.width * resolution) >= 1
      || Math.abs(scene.height - canvas.height * resolution) >= 1) {
      problems.push('the scene did not boot at its level\'s share of the screen');
    }
    if (resolution < 1 && direct) problems.push('the scaled scene drew directly onto the full-size canvas');
  }
  if (options.canary) {
    lines.push('(the canary: what was drawn forgotten, and no frame stepped)');
    problems.push(drawn.length === 0
      ? `the canary: none of the ${asked.length} read as drawn, as planted`
      : `the canary missed: ${drawn.length} read as drawn with no frame drawn`);
    const held = await heldTheBootCanary(lab);
    lines.push(held.line);
    if (held.problem) problems.push(held.problem);
  } else if (drawn.length === 0) {
    problems.push('the lobby drew with none of the pipelines asked for: nothing was measured');
  }
  const folk = await folkHandedOver(lab, options.canary);
  lines.push(...folk.lines);
  problems.push(...folk.problems);
  if (heldLate.length > 0 && !options.canary) {
    problems.push(`${heldLate.length} pipelines the lobby draws with were first asked for in the boot's last `
      + 'step, which waits for them: what draws with them is to be handed to the engine as it is built');
  }
  if (onBar > UNDER_LOADING_MOST || beside > BESIDE_MOST || underLoading.length > EARLY_MOST) {
    problems.push(`early scene pipelines over budget: ${onBar}/${UNDER_LOADING_MOST} on the loading bar, `
      + `${beside}/${BESIDE_MOST} beside it, ${underLoading.length}/${EARLY_MOST} total, `
      + `${unseen.length} never drawn in the lobby`);
  }
  return { text: lines.join('\n'), problems };
}
