// A frame can stall anywhere when its thread isn't running. Compare the elapsed
// step with Chrome's thread clock. Keep the strict gate independent of tracing.
import { LIMIT } from '../page/callbacks.ts';
import { SECTION, splitCpu, cpuParts } from './turnCpu.mjs';
const PREFIX = 'lab-frame/';
const RENDER = 'bulwark-render/', PRESENT = 'bulwark-present/';

/** Pair only marks from one thread. If Chrome omits thread timestamps, the
 *  smallest enclosing task bounds the step's CPU time from above. */
export function threadTimes(marks, tasks, all = false) {
  const opened = new Map(), rows = [];
  for (const { name, pid, tid, ts, tts } of marks.sort((a, b) => a.ts - b.ts)) {
    const [, label, edge] = name.split('/');
    const id = pid + '/' + tid + '/' + label;
    if (edge === 'start') {
      if (opened.has(id)) throw new Error('duplicate Chrome frame ' + label);
      opened.set(id, { ts, tts });
      continue;
    }
    const start = opened.get(id);
    if (!start || !(ts > start.ts)) throw new Error('incomplete Chrome frame ' + label);
    opened.delete(id);
    // Chrome samples these clocks separately. A single thread cannot run longer than
    // its own interval. Keep elapsed intact and distinguish bad pairs from absent clocks.
    const cpu = tts - start.tts, elapsed = ts - start.ts;
    const overrun = Number.isFinite(cpu) && cpu > elapsed;
    rows.push({ label, pid, tid, from: start.ts, to: ts, elapsed, overrun,
      cpu: Number.isFinite(cpu) && cpu >= 0 && !overrun ? cpu : null });
  }
  if (opened.size || !rows.length) throw new Error('missing Chrome frame marks');
  if (all) return rows;
  return rows.sort((a, b) => b.elapsed - a.elapsed).slice(0, 10).map(row => {
    if (row.cpu !== null || row.overrun) return row;
    const task = tasks.filter(t => t.pid === row.pid && t.tid === row.tid && t.ts <= row.from
      && t.ts + t.dur >= row.to && Number.isFinite(t.tdur)).sort((a, b) => a.dur - b.dur)[0];
    return { ...row, bound: task?.tdur };
  });
}

const ms = us => (us / 1000).toFixed(1);

/** CPU spent on one image. Add disjoint sections on a thread, then sum across
 * threads as processor cost, never as latency. Neither wall time nor an upper
 * bound from a containing task can substitute for a missing thread clock. */
export function imageWork(marks, measured, worker) {
  if (!(Number.isInteger(measured) && measured > 0)) throw new Error('missing measured frame count');
  function section(prefix) {
    const entries = threadTimes(marks.filter(m => m.name.startsWith(prefix)), [], true);
    const byLabel = new Map(entries.map(row => [row.label, row]));
    if (entries.length !== measured || byLabel.size !== measured) throw new Error('incomplete or duplicate ' + prefix);
    return byLabel;
  }
  const steps = section(PREFIX);
  const renders = worker && section(RENDER), presents = worker && section(PRESENT);
  const sameThread = (a, b) => a.pid === b.pid && a.tid === b.tid;
  const rows = [];
  for (const [label, page] of steps) {
    const render = worker && renders.get(label), present = worker && presents.get(label);
    if (worker && (!render || !present || sameThread(page, render) || !sameThread(page, present)
      || present.from < page.to)) throw new Error('unmatched or overlapping picture ' + label);
    if (page.overrun || render?.overrun || present?.overrun) {
      throw new Error('Chrome thread clock exceeds elapsed time for ' + label);
    }
    if (page.cpu === null || (worker && (render.cpu === null || present.cpu === null))) {
      throw new Error('missing Chrome thread clock for ' + label);
    }
    const draw = worker ? render.cpu : 0, accept = worker ? present.cpu : 0;
    const cpu = page.cpu + draw + accept;
    if (cpu <= 0) throw new Error('empty Chrome thread time for ' + label);
    rows.push({ label, cpu, step: page.cpu, draw, accept });
  }
  return rows.sort((a, b) => b.cpu - a.cpu);
}

function reportWork(report, marks, worker) {
  const rows = imageWork(marks, report.counts?.measured, worker);
  const missed = rows.filter(row => row.cpu >= LIMIT * 1000);
  const summary = 'CPU work per image (thread clocks) ' + missed.length + '/' + rows.length
    + ' at least ' + LIMIT + ' ms, peak ' + (rows[0].cpu / 1000).toFixed(3)
    + ' ms at ' + rows[0].label + ', p95 ' + ms(rows[Math.floor(rows.length * 0.05)].cpu) + ' ms';
  const lines = rows.slice(0, 10).map(r => r.label + ' ' + ms(r.cpu) + '='
    + [r.step, r.draw, r.accept].map(ms).join('+'));
  report.text += '\n' + summary + '\n  CPU ms = page + render worker + bitmap acceptance: ' + lines.join(', ');
  if (report.frameDetails?.length) {
    const detail = rows.slice(0, 5).map(r => {
      const line = report.frameDetails[Number(r.label)];
      if (!line) throw new Error('missing breakdown for ' + r.label);
      return '#' + r.label + ' ' + ms(r.cpu) + ' / ' + line;
    });
    report.text += '\n  CPU thread ms / elapsed ms for update (player enemies HUD), '
      + 'render (place walk engine), new mesh count\n  ' + detail.join('\n  ');
  }
  if (missed.length) (report.problems ??= []).push(summary);
}

/** Match the actual device thread and the bitmap receiver. Each image is drained separately in this
 * measurement. CPU totals describe work, not the cadence of two overlapping frames in play. */
export function deliveredPhases(marks, phases) {
  const rows = imageWork(marks, phases.length, true);
  return [...new Set(phases)].map(phase => {
    const group = rows.filter(r => phases[Number(r.label)] === phase);
    const times = field => {
      const sorted = group.map(row => row[field]).sort((a, b) => a - b);
      return [0.50, 0.95].map(p => (sorted[Math.ceil(p * group.length) - 1] / 1000).toFixed(2)).join('/');
    };
    return '  ' + phase + ' CPU p50/p95 ms, worker ' + times('draw') + ', acceptance ' + times('accept')
      + ', all threads ' + times('cpu');
  }).join('\n');
}

/** Keep the steps in play order for the frame numbers. Require a thread clock for every measured step. */
export function phaseWork(marks, phases, sections = [], events = []) {
  const groups = new Map();
  const calls = imageWork(marks, phases?.length, false);
  const parts = sections.length ? splitCpu([...marks, ...sections]) : null;
  const byFrame = new Map(calls.map(row => [row.label, row.cpu]));
  for (const [i, phase] of phases.entries()) {
    const time = byFrame.get(String(i));
    if (!time || !phase) throw new Error('missing phase or thread time for step ' + i);
    if (!groups.has(phase)) groups.set(phase, []);
    const frames = groups.get(phase);
    frames.push({ time, frame: frames.length, label: String(i) });
  }
  // Compare the same angles on each revolution, including the first movement after wrapping.
  const angles = new Set([1]);
  const spin = phase => /^turn \d+$/.test(phase);
  if (parts) for (const [phase, frames] of groups) {
    if (spin(phase)) angles.add(frames.reduce((a, b) => a.time > b.time ? a : b).frame);
  }
  const lines = ['Game CPU by phase (Chrome main-thread ms, zero-based frames)'];
  for (const [phase, frames] of groups) {
    frames.sort((a, b) => a.time - b.time);
    const at = p => (frames[Math.ceil(frames.length * p) - 1].time / 1000).toFixed(2);
    const peaks = frames.slice(-3).reverse().map(f => '#' + f.frame + ' ' + ms(f.time));
    lines.push(`  ${phase} (${frames.length}): p50 ${at(.5)}, p95 ${at(.95)}, p99 ${at(.99)}, `
      + `peaks ${peaks.join(', ')}`);
    if (!parts) continue;
    for (const [i, row] of frames.toReversed().entries()) {
      if (i >= 3 && !(spin(phase) && angles.has(row.frame))) continue;
      lines.push('    CPU #' + row.frame + ' ' + ms(row.time) + ' ms, ' + cpuParts(parts.get(row.label), events));
    }
  }
  return lines.join('\n');
}

/** Start only for the part of a command we need. Call the returned reader once, even on failure. */
export async function beginFrameTrace(page, marksOnly = true, { work, slices } = {}) {
  const session = await page.context().newCDPSession(page);
  const marks = [], tasks = [], sections = [], events = [];
  session.on('Tracing.dataCollected', ({ value }) => {
    for (const event of value) {
      if (event.name.startsWith(PREFIX) || (work && (event.name.startsWith(RENDER)
        || event.name.startsWith(PRESENT)))) marks.push(event);
      else if (slices && event.name.startsWith(SECTION)) sections.push(event);
      else if (slices && event.cat?.includes('v8') && event.tdur >= 500) events.push(event);
      else if (event.name === 'RunTask' && event.dur > 1000) tasks.push(event);
    }
  });
  try {
    await session.send('Tracing.start', { transferMode: 'ReportEvents', traceConfig: {
      // A long route needs timestamps on its own marks. Collecting every browser task for
      // the optional upper bound filled 64 MiB and stalled trace delivery for over 30 s.
      includedCategories: ['blink.user_timing', ...(!marksOnly ? ['toplevel'] : []), ...(slices ? ['v8'] : [])],
      excludedCategories: ['*'], recordMode: 'recordContinuously',
      traceBufferSizeInKb: 65536,
    } });
  } catch (error) {
    await session.detach().catch(() => {});
    throw error;
  }
  return async () => {
    try {
      let timer;
      const complete = new Promise((resolve, reject) => {
        // The full Crypt walk can fill the 64 MiB buffer. Delivering it over CDP under
        // contention took longer than 10 s even after the page returned its result.
        timer = setTimeout(() => reject(new Error('Chrome frame trace did not finish')), 30000);
        session.once('Tracing.tracingComplete', resolve);
      });
      try {
        await Promise.all([session.send('Tracing.end'), complete]);
      } finally {
        clearTimeout(timer);
      }
      return { marks, tasks, sections, events };
    } finally {
      await session.detach().catch(() => {});
    }
  };
}

/** Collect thread timings only in an explicitly traced run. */
export async function frameThreads(side, enabled, run, marksOnly = false,
  { work, worker: glWorker, 'gpu-worker': gpuWorker, meshlets, phases, slices } = {}) {
  if (!enabled) return run();
  const worker = glWorker || gpuWorker;
  const finish = await beginFrameTrace(side.page, marksOnly, { work: work || worker, slices });
  let report, rows;
  try {
    let data;
    try {
      report = await run();
    } finally {
      data = await finish();
    }
    const { marks, tasks, sections, events } = data;
    if (phases) {
      if (slices && !sections.length) throw new Error('missing Chrome CPU sections');
      const steps = marks.filter(m => m.name.startsWith(PREFIX));
      report.text += '\n' + phaseWork(steps, report.threadPhases, sections, events);
      if (worker) report.text += '\n' + deliveredPhases(marks, report.threadPhases);
      return report;
    }
    if (meshlets) {
      const { uploads, clusters, corners } = report.counts ?? {};
      if (!(uploads && clusters && corners)) throw new Error('no meshlet uploads');
      const calls = imageWork(marks, uploads, false);
      const total = calls.reduce((sum, row) => sum + row.cpu, 0);
      report.text += '\nCluster upload CPU (thread clock) ' + (total / 1000).toFixed(3)
        + ' ms for ' + uploads + ' meshes, ' + clusters + ' clusters, ' + corners + ' corners';
      return report;
    }
    const steps = marks.filter(m => m.name.startsWith(PREFIX));
    rows = threadTimes(steps, tasks);
    // A busy machine can push the actual cut out of the ten longest wall times.
    const cuts = steps.filter(m => /^lab-frame\/(Back|same|switch)\+0\//.test(m.name));
    if (cuts.length) {
      const first = threadTimes(cuts, tasks);
      if (first.length !== 3) throw new Error('missing hall transition');
      report.text += '\nFirst callback CPU ms: ' + first.map(row =>
        row.label + ' ' + (row.cpu === null ? '?' : ms(row.cpu))).join(', ');
    }
    if (work) reportWork(report, marks, worker);
  } catch (error) {
    if (!report) throw error;
    // A bad trace still fails the command. Never discard the measured callbacks or
    // the strict failures already returned by the page when the trace is lost.
    return { ...report, problems: [...(report.problems ?? []), 'Chrome frame trace failed: ' + error.message] };
  }
  const lines = rows.map(({ label, elapsed, cpu, bound }) => {
    const work = cpu !== null ? ms(cpu) : bound === undefined ? '?' : '<=' + ms(bound);
    return label + ' ' + ms(elapsed) + '/' + work;
  });
  report.text += '\nChrome step elapsed/thread ms (<= enclosing task, ? unavailable): ' + lines.join(', ');
  return report;
}
