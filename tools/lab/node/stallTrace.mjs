// What held a frame up outside the page (`perf --stalls`): Chrome's own trace of every process while a command runs,
// its long tasks listed by thread. A frame can wait 400 ms with the page's work 14 and the GPU's 10: the GPU's process
// was compiling, clearing or freeing, and neither the page's clock nor the GPU's timestamps say so.

/** the least a task takes to be listed (ms), and the most listed */
const LONG = 25, LISTED = 90;
/** what's traced: each thread's tasks, and what the GPU's process does for the device */
const CATEGORIES = ['toplevel', 'gpu', 'gpu.angle', 'v8', 'devtools.timeline', 'blink.user_timing',
  'disabled-by-default-gpu.dawn',
  'disabled-by-default-gpu.service', '__metadata'];

/** `run`'s report, with the long tasks of Chrome's processes meanwhile added to its text. */
export async function stallTrace(page, run) {
  const session = await page.context().newCDPSession(page);
  const long = [], threads = new Map(), processes = new Map();
  session.on('Tracing.dataCollected', ({ value }) => {
    for (const event of value) {
      const thread = `${event.pid}/${event.tid}`;
      if (event.name === 'thread_name') threads.set(thread, event.args.name);
      else if (event.name === 'process_name') processes.set(event.pid, event.args.name);
      else if (event.ph === 'X' && event.dur >= LONG * 1000) long.push({ ...event, thread });
    }
  });
  await session.send('Tracing.start', { transferMode: 'ReportEvents', traceConfig: {
    includedCategories: CATEGORIES, excludedCategories: ['*'], recordMode: 'recordContinuously',
    traceBufferSizeInKb: 400 * 1024,
  } });
  let report;
  try {
    report = await run();
  } finally {
    const complete = new Promise((resolve) => { session.once('Tracing.tracingComplete', resolve); });
    await session.send('Tracing.end');
    await complete;
    await session.detach().catch(() => {});
  }
  report.text += `\n${stallLines(long, threads, processes).join('\n')}`;
  return report;
}

/** The long tasks, in order, each with what it was longest within: the names nested in it on its thread. */
export function stallLines(long, threads, processes) {
  const byStart = [...long].sort((a, b) => a.ts - b.ts || b.dur - a.dur);
  const outer = [];
  for (const event of byStart) {
    const over = outer.findLast((task) => task.thread === event.thread && task.ts + task.dur >= event.ts + event.dur);
    if (over) over.within.push(event);
    else outer.push({ ...event, within: [] });
  }
  const from = byStart[0]?.ts ?? 0;
  const ms = (us) => (us / 1000).toFixed(0);
  const listed = [...outer].sort((a, b) => b.dur - a.dur).slice(0, LISTED).sort((a, b) => a.ts - b.ts);
  return [`Chrome's tasks of ${LONG} ms and more meanwhile: ${outer.length}`, ...listed.map((task) => {
    const where = `${processes.get(task.pid) ?? task.pid}: ${threads.get(task.thread) ?? task.tid}`;
    const within = task.within.map((each) => `${each.name}${calledBy(each)} ${ms(each.dur)}`).slice(0, 8).join(' > ');
    return `  ${ms(task.dur)} ms at ${((task.ts - from) / 1e6).toFixed(2)} s, ${where}: ${task.name}${
      within ? ` > ${within}` : ''}`;
  })];
}

/** The page's function a task called, where Chrome says it, with its file. */
function calledBy({ args }) {
  const { functionName, url, lineNumber } = args?.data ?? {};
  return url ? ` ${functionName || 'unnamed'} (${url.split('?')[0].split('/').pop()}:${lineNumber ?? '?'})` : '';
}
