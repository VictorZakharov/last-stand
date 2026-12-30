// Ten fast reversals while the inventory and stash share the right panel. Count actual work
// independently of other jobs on this PC. Wheel delivery itself is outside frame timing.
import { perfClock } from '../../../src/core/perfClock';
import { uiScrolled } from '../../../src/engine/ui';
import { lastFrameParts } from '../../../src/perf/frameParts';
import { textsUnpainted } from '../../../src/ui/kit/panel';
import { drawnFor } from '../../../src/ui/kit/press';
import { treesUnfinished, unfinishedSheets } from '../../../src/ui/kit/sheet';
import { openPanels, panelsOpen } from '../../../src/ui/menus';
import { countsIn, countsSaid } from './bagOpen';
import { boxOf, seenOf, type Lab, type Report } from './lab';
import { watchPanels } from './uiRedraw';
import stores from './uiStates/storesBars';

const now = (): number => window.__labClock.realNow();
const cycles = 10;
const steps = 4;

function percentile(values: number[], at: number): string {
  const sorted = values.slice().sort((a, b) => a - b);
  return sorted[Math.floor((sorted.length - 1) * at)].toFixed(2);
}

async function read(lab: Lab, both: boolean, canary: boolean): Promise<Report> {
  const name = both ? 'inventory and stash' : 'inventory alone';
  const mode = both ? 'chest' : 'inventory';
  openPanels(mode);
  await lab.step(32);
  const grid = document.getElementById('inventory')!, stash = document.getElementById('stash')!;
  const panel = drawnFor(grid), other = drawnFor(stash);
  if (!panel || !seenOf(grid) || panelsOpen() !== mode || seenOf(stash) !== both) {
    throw Error(`bagopen: missing ${name}`);
  }
  const box = boxOf(grid);
  const at = { x: box.left + box.width * 0.46, y: box.top + box.height * 0.46 };
  await lab.mouseTo(at);
  await lab.step(24);
  const position = () => uiScrolled(panel.id);
  const room = position()?.room ?? 0;
  if (!(room > 0)) throw Error(`bagopen: no scroll room in ${name}`);
  const held = other && uiScrolled(other.id)?.at;
  const pause = drawnFor(document.getElementById('pause')!);
  const menu = drawnFor(document.getElementById('menu')!);
  const { visits, stop } = watchPanels(other, pause, menu);
  const lines: string[] = [], problems: string[] = [];
  let moved = 0;
  let building = treesUnfinished();
  const measure = async (phase: string, turns: number, wheels: boolean) => {
    const times: number[] = [];
    const parts = new Map<string, number>();
    visits.refresh = visits.release = visits.stash = visits.pause = visits.menu = 0;
    const counts = await countsIn(async () => {
      for (let turn = 0; turn < turns; turn++) {
        const sign = turn % 2 ? -1 : 1;
        const from = position()?.at ?? 0;
        if (wheels && !canary) await lab.wheel(at, sign * Math.ceil(room));
        for (let step = 0; step < steps; step++) {
          const start = now();
          await lab.step(1);
          times.push(now() - start);
          building ||= treesUnfinished();
          for (const part of lastFrameParts()) parts.set(part.name, (parts.get(part.name) ?? 0) + part.ms);
        }
        if (wheels && ((position()?.at ?? 0) - from) * sign > 1) moved++;
        if (both && other && uiScrolled(other.id)?.at !== held) problems.push('stash moved under the inventory wheel');
      }
    });
    const detail = [...parts].sort((a, b) => b[1] - a[1]).slice(0, 7)
      .map(([part, t]) => `${part} ${(t / times.length).toFixed(2)}`);
    lines.push(`${name} ${phase}, ${times.length} frames, `
      + `median ${percentile(times, 0.5)} ms, p95 ${percentile(times, 0.95)} ms`,
      `  ${visits.release} release visits, ${visits.refresh} refresh visits `
      + `(menu ${visits.menu}, pause ${visits.pause}), ${visits.stash} stash visits`,
      '  ' + countsSaid(counts), '  ms/frame ' + detail.join(', '));
  };
  const wheel = async (phase: string) => {
    moved = 0;
    await measure(phase, cycles * 2, true);
    lines.push(`${name} moved in ${moved} of ${cycles * 2} requested directions, ${room.toFixed(1)} px travel`);
    if (canary ? moved !== 0 : moved !== cycles * 2) problems.push(`${name}: unexpected wheel travel (${moved})`);
    if (!canary && visits.stash >= cycles) problems.push(`${name} wheel repeatedly visited the stash`);
  };
  try {
    // Cold starts can still be building the hidden pause menu. Exercise the
    // wheel then too, but compare full-tree counts only after construction.
    await measure('still', 4, false);
    await wheel('wheel');
    if (building || visits.pause) {
      // A finished pass can immediately schedule another when the new rows
      // get their widths. Require the whole quiet interval, including the
      // hidden pause menu. Keep the first sample and all movement checks.
      let last = visits.pause, quiet = 0, longest = 0, buildingFrames = 0, pauseFrames = 0;
      const waited = await lab.until(() => {
        quiet = treesUnfinished() || visits.pause !== last ? 0 : quiet + 1;
        if (treesUnfinished()) buildingFrames++;
        if (visits.pause !== last) pauseFrames++;
        longest = Math.max(longest, quiet);
        last = visits.pause;
        return quiet >= 32;
      }, 600, 'UI preparation never settled for 32 frames').catch((error) => {
        throw Error(`${error} in ${name}. Longest quiet interval ${longest}, building ${buildingFrames} frames, `
          + `pause visited on ${pauseFrames} frames. Still building ${unfinishedSheets().join(' | ') || 'nothing'}.`);
      });
      lines.push(`  UI preparation overlapped that sample. Settled after ${waited} frames including 32 quiet.`);
      await measure('still after preparation', 4, false);
      await wheel('wheel after preparation');
    }
    // Allow an occasional real layout change during the run. A global pass
    // every turn visited the stash 20 times, with over 27k visits of each kind.
    if (!canary && (visits.release > 14000 || visits.refresh > 15000)) {
      problems.push(`${name} wheel repeatedly traversed unaffected panels`);
    }
    await measure('settling', 8, false);
    const blank = textsUnpainted();
    if (blank.length) problems.push(`${name} left visible text unpainted: ${blank.slice(0, 3).join(', ')}`);
  } finally {
    stop();
  }
  return { text: lines.join('\n'), problems };
}

/** Exercise identical wheel turns beside the stash and with the inventory alone. */
export async function bagScroll(lab: Lab, canary: boolean): Promise<Report> {
  const drawing = lab.drawing, clock = perfClock.now;
  try {
    lab.drawing = true;
    perfClock.now = now;
    await stores.open(lab);
    // At the default zoom the full-height bag can fit every row. Match the two
    // views at one step larger so both really scroll under the same input.
    document.querySelector<HTMLButtonElement>('#store-larger')!.click();
    const both = await read(lab, true, canary);
    const alone = await read(lab, false, canary);
    return { text: both.text + '\n' + alone.text, problems: [...both.problems, ...alone.problems] };
  } finally {
    document.querySelector<HTMLButtonElement>('#store-smaller')!.click();
    await stores.close(lab);
    lab.drawing = drawing;
    perfClock.now = clock;
  }
}
