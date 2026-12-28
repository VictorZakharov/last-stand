// A frame can stall anywhere when its thread isn't running. Compare the elapsed
// step with Chrome's thread clock. Keep the strict gate independent of tracing.
const PREFIX = 'lab-frame/';

/** Pair only marks from one thread. If Chrome omits thread timestamps, the
 *  smallest enclosing task bounds the step's CPU time from above. */
export function threadTimes(marks, tasks) {
  const opened = new Map(), rows = [];
  for (const { name, pid, tid, ts, tts } of marks.sort((a, b) => a.ts - b.ts)) {
    const [, label, edge] = name.split('/');
    const id = pid + '/' + tid + '/' + label;
    if (edge === 'start') {
      opened.set(id, { ts, tts });
      continue;
    }
    const start = opened.get(id);
    if (!start || !(ts > start.ts)) throw new Error('incomplete Chrome frame ' + label);
    opened.delete(id);
    const cpu = tts - start.tts;
    rows.push({ label, pid, tid, from: start.ts, to: ts, elapsed: ts - start.ts,
      cpu: Number.isFinite(cpu) && cpu >= 0 ? cpu : null });
  }
  if (opened.size || !rows.length) throw new Error('missing Chrome frame marks');
  return rows.sort((a, b) => b.elapsed - a.elapsed).slice(0, 10).map(row => {
    if (row.cpu !== null) return row;
    const task = tasks.filter(t => t.pid === row.pid && t.tid === row.tid && t.ts <= row.from
      && t.ts + t.dur >= row.to && Number.isFinite(t.tdur)).sort((a, b) => a.dur - b.dur)[0];
    return { ...row, bound: task?.tdur };
  });
}

const ms = us => (us / 1000).toFixed(1);

/** Collect thread timings only in an explicitly traced run. */
export async function frameThreads(side, enabled, run, marksOnly = false) {
  if (!enabled) return run();
  const session = await side.page.context().newCDPSession(side.page);
  const marks = [], tasks = [];
  session.on('Tracing.dataCollected', ({ value }) => {
    for (const event of value) {
      if (event.name.startsWith(PREFIX)) marks.push(event);
      else if (event.name === 'RunTask' && event.dur > 1000) tasks.push(event);
    }
  });
  let report, rows;
  try {
    await session.send('Tracing.start', { transferMode: 'ReportEvents', traceConfig: {
      // A long route needs timestamps on its own marks. Collecting every browser task for
      // the optional upper bound filled 64 MiB and stalled trace delivery for over 30 s.
      includedCategories: marksOnly ? ['blink.user_timing'] : ['blink.user_timing', 'toplevel'],
      excludedCategories: ['*'], recordMode: 'recordContinuously',
      traceBufferSizeInKb: 65536,
    } });
    try {
      report = await run();
    } finally {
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
    }
    rows = threadTimes(marks, tasks);
  } catch (error) {
    if (!report) throw error;
    // A bad trace still fails the command. Never discard the measured callbacks or
    // the strict failures already returned by the page when the trace is lost.
    return { ...report, problems: [...(report.problems ?? []), 'Chrome frame trace failed: ' + error.message] };
  } finally {
    await session.detach().catch(() => {});
  }
  const lines = rows.map(({ label, elapsed, cpu, bound }) => {
    const work = cpu !== null ? ms(cpu) : bound === undefined ? '?' : '<=' + ms(bound);
    return label + ' ' + ms(elapsed) + '/' + work;
  });
  report.text += '\nChrome step elapsed/thread ms (<= enclosing task, ? unavailable): ' + lines.join(', ');
  return report;
}
