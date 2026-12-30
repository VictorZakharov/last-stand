// What every thread of the browser was doing while the page stood frozen (`guidewalk --clicks --why`). A frame's own
// parts say where the page waited (`the texts sent 460 ms`), never for whom: the wait is for the GPU's process, on a
// thread the page can't read. The page marks each freeze as it ends (`console.timeStamp`, `FROZE` and how long it
// took), the whole browser is traced meanwhile (tools/stalls' own trace, Dawn's work in it), and each freeze is laid
// over the threads' work.
import { startTrace } from '../../stalls/trace.mjs';
import { selfTimes, shortName, threadNames } from '../../stalls/analyze.mjs';

/** what the page's mark of a freeze begins with, its length after it (ms) */
export const FROZE = 'lab froze ';
/** the kinds of work said of a freeze, and the least of each (ms) */
const SAID = 8;
const LEAST_MS = 3;
/** the GPU's process's main thread, and the least one piece of its work is said for (ms) */
const GPU_MAIN = 'CrGpuMain';
const HELD_MS = 60;

/** The freezes the page marked in `events`: from and to (µs of the trace's clock). */
function marked(events) {
  return events
    .filter((event) => event.name === 'TimeStamp' && event.args?.data?.message?.startsWith(FROZE))
    .map((event) => {
      const ms = Number(event.args.data.message.slice(FROZE.length));
      return { ms, from: event.ts - ms * 1000, to: event.ts };
    });
}

/** How much of `task` fell in the freeze (ms). */
function within({ ts, dur }, { from, to }) {
  return Math.max(0, Math.min(to, ts + dur) - Math.max(from, ts)) / 1000;
}

/** `works` in the freeze by thread and name, each its own time there (at most what of it fell in), the most first. */
function kindsIn(works, freeze) {
  const kinds = new Map();
  for (const { task, ms, name } of works) {
    const share = Math.min(ms, within(task, freeze));
    if (share > 0) kinds.set(name, (kinds.get(name) ?? 0) + share);
  }
  return [...kinds].filter(([, ms]) => ms >= LEAST_MS).sort((one, other) => other[1] - one[1]).slice(0, SAID);
}

/** The GPU's process held in one piece of work for `HELD_MS` or more, over the whole trace: how often, by the work.
 *  Where the page waited for none of it, the screen alone stood still. */
function gpuHeld(events, thread) {
  const held = events.filter((event) => event.ph === 'X' && event.dur >= HELD_MS * 1000
    && thread(event).endsWith(GPU_MAIN));
  const kinds = new Map();
  for (const { task, ms } of selfTimes(held)) {
    const name = shortName(task.name);
    if (ms >= HELD_MS) kinds.set(name, [...(kinds.get(name) ?? []), ms]);
  }
  return [...kinds].map(([name, each]) => `the GPU's process held ${each.length} times by ${name}, `
    + `${Math.max(...each).toFixed(0)} ms at most`);
}

/** Each freeze the page marked, with the browser's work during it, and what held the GPU's process, in lines. */
export function freezesSaid(events) {
  const names = threadNames(events);
  const thread = ({ pid, tid }) => names.get(`${pid}:${tid}`) ?? `${pid}:${tid}`;
  const tasks = selfTimes(events.filter((event) => event.ph === 'X'))
    .map(({ task, ms }) => ({ task, ms, name: `${thread(task)}: ${shortName(task.name)}` }));
  const dawn = selfTimes(events.filter((event) => event.ph === 'W'))
    .map(({ task, ms }) => ({ task, ms, name: `${thread(task)}: Dawn ${task.name}` }));
  const freezes = marked(events).flatMap((freeze) => {
    const said = [...kindsIn(tasks, freeze), ...kindsIn(dawn, freeze)];
    return [`frozen ${freeze.ms.toFixed(0)} ms, the browser meanwhile:`,
      ...(said.length ? said.map(([name, ms]) => `  ${ms.toFixed(0)} ms ${name}`) : ['  nothing the trace kept'])];
  });
  return [...(freezes.length ? freezes : ['no freeze to say why of']), ...gpuHeld(events, thread)];
}

/** `run`'s report with what the browser did during each freeze under it, the browser traced meanwhile. */
export async function whyFrozen(side, run) {
  const trace = await startTrace(side.browser, { dawn: true });
  let report;
  let events;
  try {
    report = await run();
  } finally {
    events = await trace.stop();
  }
  report.text += `\n${freezesSaid(events).join('\n')}`;
  return report;
}
