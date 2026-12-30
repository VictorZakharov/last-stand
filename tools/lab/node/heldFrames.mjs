// What held a page's frame up, by a trace of the whole browser: the page's own clock says which frame came late, never
// why when no script ran (a picture unpacked, the garbage collected, every core busy). For `lab pwa`'s large map, whose
// openings each had a frame of 50 ms with nothing of the game's in it: 104 pictures unpacked at once.
import { startTrace } from '../../stalls/trace.mjs';

/** the least a task takes to be said (ms), and how many of a frame's are */
const LONG = 6;
const SAID = 8;
/** what the page writes in the trace with its clock beside it */
const MARK = 'lab: the page\'s clock ';

/** Each thread's name in the trace, by its process and itself. */
function threadNames(events) {
  const names = new Map();
  for (const { ph, name, pid, tid, args } of events) {
    if (ph === 'M' && name === 'thread_name') names.set(`${pid} ${tid}`, args.name);
  }
  return names;
}

/** The trace's time (µs) at 0 on the page's clock. */
function pageStart(events) {
  const mark = events.find(({ name, args }) => name === 'TimeStamp' && args?.data?.message?.startsWith(MARK));
  if (!mark) throw new Error('lab: heldFrames: the trace has no mark of the page\'s');
  return mark.ts - Number(mark.args.data.message.slice(MARK.length)) * 1000;
}

/** The long tasks of `events` that ran in the frame `gap` ms long from `from` (the page's clock), the longest first. */
function heldBy(events, { from, gap }) {
  const names = threadNames(events);
  const zero = pageStart(events);
  const [start, end] = [zero + from * 1000, zero + (from + gap) * 1000];
  return events
    .filter(({ ph, ts, dur }) => ph === 'X' && dur >= LONG * 1000 && ts < end && ts + dur > start)
    .sort((one, other) => other.dur - one.dur)
    .map(({ name, pid, tid, ts, dur, tdur }) => {
      const busy = tdur === undefined ? '' : ` (${(tdur / 1000).toFixed(0)} on a CPU)`;
      const at = ((ts - start) / 1000).toFixed(0);
      return `${name} ${(dur / 1000).toFixed(0)}${busy} from ${at} on ${names.get(`${pid} ${tid}`) ?? tid}`;
    })
    .slice(0, SAID);
}

/**
 * `doing` done under a trace, which answers with the frame held up longest (`from` on the page's clock and its `gap`,
 * ms): that frame, with the browser's long tasks in it.
 */
export async function tracedFrame(page, doing) {
  const trace = await startTrace(page.context().browser());
  let frame;
  let events;
  try {
    await page.evaluate((mark) => console.timeStamp(mark + performance.now()), MARK);
    frame = await doing();
  } finally {
    events = await trace.stop();
  }
  return { ...frame, by: heldBy(events, frame) };
}
