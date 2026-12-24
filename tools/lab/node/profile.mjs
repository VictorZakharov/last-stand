// Where a command's time goes in the page (tools/lab, `--profile`): the browser's sampling profiler run round it,
// and the functions it found busiest, by their own time and by the time spent in them and what they called, each at
// its line in the source (the page runs the modules as Vite compiled them; sourceMaps.mjs traces them back).

import { mkdirSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { OUT, REPO } from './paths.mjs';
import { workersProfiled } from './workerProfiles.mjs';

/** where a command's profile is kept whole */
const KEPT = join(OUT, 'profile');

/**
 * `profile` kept whole as `out/profile/<command>-<side>.cpuprofile`, every sample with its time (the summary adds
 * them up over the whole run, and a slow stretch of half a second is lost in it): DevTools' Performance panel loads
 * the file. Returns its path from the repo.
 */
export function keepProfile(command, side, profile) {
  mkdirSync(KEPT, { recursive: true });
  const name = `${command}-${side}`.replace(/[^a-z0-9-]+/gi, '-');
  const file = join(KEPT, `${name}.cpuprofile`);
  writeFileSync(file, JSON.stringify(profile));
  return relative(REPO, file);
}

/** the profiler's sampling interval, µs */
const SAMPLING_US = 200;
/** how many functions each list shows */
const SHOWN = 14;

/**
 * Runs `work` with the page's sampling profiler on, and each of its workers' (`workerProfiles.mjs`); resolves with
 * what `work` returned, the page's profile (the DevTools protocol's `Profiler.Profile`) and the workers'
 * (`{ url, profile }` each).
 */
export async function profiled(page, work) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Profiler.enable');
  await cdp.send('Profiler.setSamplingInterval', { interval: SAMPLING_US });
  await cdp.send('Profiler.start');
  let result;
  let profile;
  let workers = [];
  try {
    ({ result, profiles: workers } = await workersProfiled(cdp, work));
  } finally {
    ({ profile } = await cdp.send('Profiler.stop'));
    await cdp.detach().catch(() => {});
  }
  return { result, profile, workers };
}

/** The addresses of the scripts a profile's functions are in. */
export function scriptsIn(profile) {
  return [...new Set(profile.nodes.map((node) => node.callFrame.url).filter(Boolean))];
}

/** a script's file name, from its address or its path */
const fileName = (address) => address.replace(/[?#].*$/, '').split(/[\\/]/).pop();

/**
 * A function's name and place, as the lists show it (`bake geometry.ts:212`): its file and line in the source when
 * `sourceOf(url, line, column)` knows them (`{ file, line }`, lines from 0), else where it ran.
 */
function placeOf(callFrame, sourceOf) {
  const name = callFrame.functionName || '(anonymous)';
  const found = sourceOf(callFrame.url, callFrame.lineNumber, callFrame.columnNumber);
  const file = fileName(found?.file ?? callFrame.url) || '(native)';
  return `${name} ${file}:${(found?.line ?? callFrame.lineNumber) + 1}`;
}

/** the frames the profiler stands for no function of the page's */
const IDLE = new Set(['(idle) (native):0', '(program) (native):0', '(root) (native):0']);

/** Whether a function's place (`animate ranger.ts:775`) is the one `wanted` names: its name, or its name and file. */
export function isNamed(place, wanted) {
  return place === wanted || place.startsWith(`${wanted} `) || place.startsWith(`${wanted}:`);
}

/**
 * A sample's stack as places, from the function it was in out to the root; with `within`, only up to the outermost
 * function `within` names (null when it isn't in the stack), so a function that calls itself is counted once.
 */
export function stackOf(id, nodes, parentOf, sourceOf, within) {
  const places = [];
  let end = within ? -1 : Infinity;
  for (let at = id; at !== undefined; at = parentOf.get(at)) {
    const place = placeOf(nodes.get(at).callFrame, sourceOf);
    places.push(place);
    if (within && isNamed(place, within)) end = places.length;
  }
  return end < 0 ? null : places.slice(0, end);
}

/** Whether any frame of sample node `id`'s stack is the function `wanted` names (`cast voidLance.ts`). */
function stackNames(id, nodes, parentOf, wanted) {
  for (let at = id; at !== undefined; at = parentOf.get(at)) {
    if (isNamed(placeOf(nodes.get(at).callFrame, () => null), wanted)) return true;
  }
  return false;
}

/**
 * `profile` with only its samples within a window of its time: from `from` to `to` seconds since it began (either
 * left out: its start, its end), and with `after` from the first sample in that function on (a phase of a run: `lab
 * perf`'s cast from its skill's first frame). Each sample keeps its own time, so every list reads the window alone;
 * a stretch's place is counted from the window's start. Throws where `after` is never in it.
 */
export function profileWithin(profile, { from = null, to = null, after = null } = {}) {
  const nodes = new Map(profile.nodes.map((node) => [node.id, node]));
  const parentOf = new Map();
  for (const node of profile.nodes) {
    for (const child of node.children ?? []) parentOf.set(child, node.id);
  }
  const fromMs = from === null ? -Infinity : from * 1000;
  const toMs = to === null ? Infinity : to * 1000;
  const samples = [];
  const timeDeltas = [];
  let time = 0;
  let begun = after === null;
  profile.samples.forEach((id, index) => {
    const delta = profile.timeDeltas[index] ?? 0;
    time += delta / 1000;
    if (!begun) begun = stackNames(id, nodes, parentOf, after);
    if (!begun || time < fromMs || time >= toMs) return;
    samples.push(id);
    timeDeltas.push(delta);
  });
  if (!begun) throw new Error(`no sample is in ${after}`);
  return { ...profile, samples, timeDeltas };
}

/** the longest stretches said, those at least `STRETCH_MOST_MS` long, and how many of the page's own functions each
 *  names */
const STRETCHES_SHOWN = 16;
const STRETCH_MOST_MS = 20;
const STRETCH_PLACES = 4;

/** Whether a frame is the lab's own (the lab's page driving the game: a frame it stepped, its waits). */
const isLab = (callFrame) => callFrame.url.includes('/tools/lab/page/');

/** Whether a frame is the game's own code: not three's or another package's (Vite serves them from its `deps`), the
 *  lab's, nor the browser's. */
const isOwn = (callFrame) => Boolean(callFrame.url) && !isLab(callFrame)
  && !callFrame.url.includes('/node_modules/') && !callFrame.url.includes('/deps/');

/** the profiler's frames for no task of the page's: a stretch ends at one */
const BETWEEN_TASKS = new Set(['(idle)', '(program)', '(root)']);
/** the profiler's frame for the garbage collector: a sample of it belongs to the task it ran in */
const COLLECTOR = '(garbage collector)';

/** A run of samples of one kind of task with nothing between them (a frame the lab stepped, or the page's own tasks
 *  between its frames): when it began and its length (ms), and each of the game's functions' time in it (once per
 *  sample's stack). */
class Stretch {
  constructor(at, stepped) {
    this.at = at;
    this.stepped = stepped;
    this.ms = 0;
    /** how much of it the garbage collector took (ms) */
    this.collected = 0;
    this.places = new Map();
  }

  /** `ms` of the garbage collector's in it. */
  addCollected(ms) {
    this.ms += ms;
    this.collected += ms;
  }

  add(ms, places) {
    this.ms += ms;
    for (const place of places) this.places.set(place, (this.places.get(place) ?? 0) + ms);
  }

  /** Said: its length, when it began, and its busiest functions of the page's own, the outermost first. */
  line() {
    const busiest = [...this.places].sort((a, b) => b[1] - a[1]).slice(0, STRETCH_PLACES);
    const named = busiest.map(([place, ms]) => `${place} ${ms.toFixed(0)}`).join(', ') || "none of the page's own";
    const kind = this.stepped ? 'a frame the lab stepped' : 'between frames';
    // (a collection's samples are a node of their own, with no stack: named, or the function it stopped is blamed)
    const collected = this.collected >= 1 ? `, the garbage collector ${this.collected.toFixed(0)} ms` : '';
    return `  ${this.ms.toFixed(0).padStart(6)} ms at ${(this.at / 1000).toFixed(2)} s, ${kind}: ${named}${collected}`;
  }
}

/**
 * The profile's longest busy stretches, longest first: each a frame the lab stepped, or the page's own tasks between
 * its frames with nothing else between them (a warm-up's slices behind the lobby). The totals say where the time
 * went, not what held a frame: an async function's slices each begin from the event loop, and one 150 ms slice among
 * a hundred short ones is lost in its sums. With `within` (as `summarize` takes it), only the samples in that
 * function, a sample outside it ending a stretch: a boot's long tasks otherwise fill the list.
 */
export function longestStretches(profile, sourceOf = () => null, within = null) {
  const nodes = new Map(profile.nodes.map((node) => [node.id, node]));
  const parentOf = new Map();
  for (const node of profile.nodes) {
    for (const child of node.children ?? []) parentOf.set(child, node.id);
  }
  const framesOf = (id) => {
    const frames = [];
    for (let at = id; at !== undefined; at = parentOf.get(at)) frames.push(nodes.get(at).callFrame);
    return frames;
  };
  const stretches = [];
  let current = null;
  let time = 0;
  profile.samples.forEach((id, index) => {
    const ms = (profile.timeDeltas[index] ?? 0) / 1000;
    time += ms;
    const kindOfFrame = nodes.get(id).callFrame.functionName;
    if (BETWEEN_TASKS.has(kindOfFrame)) {
      current = null;
      return;
    }
    if (kindOfFrame === COLLECTOR) {
      if (!current && !within) {
        current = new Stretch(time, false);
        stretches.push(current);
      }
      current?.addCollected(ms);
      return;
    }
    const frames = framesOf(id);
    if (within && !frames.some((frame) => isNamed(placeOf(frame, sourceOf), within))) {
      current = null;
      return;
    }
    const stepped = frames.some(isLab);
    if (!current || current.stepped !== stepped) {
      current = new Stretch(time, stepped);
      stretches.push(current);
    }
    current.add(ms, new Set(frames.filter(isOwn).map((frame) => placeOf(frame, sourceOf))));
  });
  const longest = stretches.filter((stretch) => stretch.ms >= STRETCH_MOST_MS)
    .sort((a, b) => b.ms - a.ms)
    .slice(0, STRETCHES_SHOWN);
  return longest.map((stretch) => stretch.line());
}

/** how many functions the comparison of two sides' profiles lists, and the least difference it names (ms) */
const COMPARED_SHOWN = 20;
const COMPARED_LEAST_MS = 20;

/** A function's place without its line (`animate ranger.ts`): two commits' lines differ. */
const unlined = (place) => place.replace(/:\d+$/, '');

/**
 * Each function's total time in `profile` (ms, with what it called; each once per sample's stack), by its name and
 * file without its line, so two commits' profiles can be laid side by side (`comparedProfiles`). With `within`, only
 * the time in that function.
 */
export function totalsByFunction(profile, sourceOf = () => null, within = null) {
  const nodes = new Map(profile.nodes.map((node) => [node.id, node]));
  const parentOf = new Map();
  for (const node of profile.nodes) {
    for (const child of node.children ?? []) parentOf.set(child, node.id);
  }
  const totals = new Map();
  profile.samples.forEach((id, index) => {
    const ms = (profile.timeDeltas[index] ?? 0) / 1000;
    const stack = stackOf(id, nodes, parentOf, sourceOf, within);
    if (!stack) return;
    for (const place of new Set(stack.map(unlined))) totals.set(place, (totals.get(place) ?? 0) + ms);
  });
  for (const place of IDLE) totals.delete(unlined(place));
  return totals;
}

/** the callers said at most */
const CALLERS_SHOWN = 16;

/**
 * Who calls `callee` (a function's name, or its name and file), by the time spent in it under each: its own time
 * and what it called, each sample counted once for the nearest caller that isn't `callee` itself. A function called
 * from many places (a field's getter) is made cheaper by its busiest caller asking it less.
 */
export function callersOf(profile, callee, sourceOf = () => null) {
  const nodes = new Map(profile.nodes.map((node) => [node.id, node]));
  const parentOf = new Map();
  for (const node of profile.nodes) {
    for (const child of node.children ?? []) parentOf.set(child, node.id);
  }
  const byCaller = new Map();
  let inCallee = 0;
  profile.samples.forEach((id, index) => {
    const stack = stackOf(id, nodes, parentOf, sourceOf, null);
    const at = stack.findIndex((place) => isNamed(place, callee));
    if (at < 0) return;
    const ms = (profile.timeDeltas[index] ?? 0) / 1000;
    inCallee += ms;
    let caller = at + 1;
    while (caller < stack.length && isNamed(stack[caller], callee)) caller++;
    const place = stack[caller] ?? '(none)';
    byCaller.set(place, (byCaller.get(place) ?? 0) + ms);
  });
  const head = `${inCallee.toFixed(0)} ms in ${callee}, by its callers:`;
  const rows = [...byCaller]
    .sort((a, b) => b[1] - a[1])
    .slice(0, CALLERS_SHOWN)
    .map(([place, ms]) => `  ${ms.toFixed(0).padStart(6)} ms  ${place}`);
  return [head, ...rows].join('\n');
}

/**
 * What `caller` calls straight from itself, by the time under each (ms), its own time as `(its own)`: the outermost
 * call of it in each sample's stack, and the function called from it next (past its calls to itself).
 */
export function calleesOf(profile, caller, sourceOf = () => null) {
  const nodes = new Map(profile.nodes.map((node) => [node.id, node]));
  const parentOf = new Map();
  for (const node of profile.nodes) {
    for (const child of node.children ?? []) parentOf.set(child, node.id);
  }
  const byCallee = new Map();
  let inCaller = 0;
  profile.samples.forEach((id, index) => {
    const stack = stackOf(id, nodes, parentOf, sourceOf, null);
    let at = stack.findLastIndex((place) => isNamed(place, caller));
    if (at < 0) return;
    const ms = (profile.timeDeltas[index] ?? 0) / 1000;
    inCaller += ms;
    while (at > 0 && isNamed(stack[at - 1], caller)) at--;
    const place = at > 0 ? stack[at - 1] : '(its own)';
    byCallee.set(place, (byCallee.get(place) ?? 0) + ms);
  });
  const head = `${inCaller.toFixed(0)} ms in ${caller}, by what it calls:`;
  const rows = [...byCallee]
    .sort((a, b) => b[1] - a[1])
    .slice(0, CALLERS_SHOWN)
    .map(([place, ms]) => `  ${ms.toFixed(0).padStart(6)} ms  ${place}`);
  return [head, ...rows].join('\n');
}

/** One row of the comparison: a function's time on each side and the difference. */
function comparedRow(place, mine, theirs) {
  const difference = mine - theirs;
  const signed = `${difference >= 0 ? '+' : ''}${difference.toFixed(0)}`.padStart(7);
  return `  ${signed} ms  ${mine.toFixed(0).padStart(6)} against ${theirs.toFixed(0).padStart(6)}  ${place}`;
}

/**
 * The functions whose total time differs most between two sides' profiles (`totalsByFunction`), the first side's
 * time against the second's: where an A/B's difference in time went, which two lists of each side's busiest leave to
 * be read off by eye (a function busy on one side alone is in one list).
 */
export function comparedProfiles([firstName, first], [secondName, second]) {
  const places = new Set([...first.keys(), ...second.keys()]);
  const rows = [...places]
    .map((place) => ({ place, mine: first.get(place) ?? 0, theirs: second.get(place) ?? 0 }))
    .filter((row) => Math.abs(row.mine - row.theirs) >= COMPARED_LEAST_MS)
    .sort((a, b) => Math.abs(b.mine - b.theirs) - Math.abs(a.mine - a.theirs))
    .slice(0, COMPARED_SHOWN)
    .map((row) => comparedRow(row.place, row.mine, row.theirs));
  const head = `the profiles compared, ${firstName} against ${secondName} (total time, with what each called):`;
  return rows.length ? [head, ...rows].join('\n') : `${head} no function differs by ${COMPARED_LEAST_MS} ms`;
}

/**
 * The profile's busiest functions: by self time, and by total time (each function once per sample's stack), each
 * placed by `sourceOf` (see `placeOf`; by where it ran when not given). With `within` (a function's name, or its
 * name and file: `animate ranger.ts`), only the time in that function, with its shares of it.
 */
export function summarize(profile, sourceOf = () => null, within = null) {
  const nodes = new Map(profile.nodes.map((node) => [node.id, node]));
  const parentOf = new Map();
  for (const node of profile.nodes) {
    for (const child of node.children ?? []) parentOf.set(child, node.id);
  }
  const self = new Map();
  const total = new Map();
  let sampled = 0;
  let counted = 0;
  profile.samples.forEach((id, index) => {
    const ms = (profile.timeDeltas[index] ?? 0) / 1000;
    sampled += ms;
    const stack = stackOf(id, nodes, parentOf, sourceOf, within);
    if (!stack) return;
    counted += ms;
    self.set(stack[0], (self.get(stack[0]) ?? 0) + ms);
    for (const place of new Set(stack)) total.set(place, (total.get(place) ?? 0) + ms);
  });
  const row = ([place, ms]) => {
    const share = (ms / counted * 100).toFixed(1).padStart(5);
    return `  ${share} %  ${ms.toFixed(0).padStart(6)} ms  ${place}`;
  };
  const busiest = (times) => [...times]
    .filter(([place]) => !IDLE.has(place))
    .sort((a, b) => b[1] - a[1])
    .slice(0, SHOWN)
    .map(row);
  const head = within
    ? `profile: ${counted.toFixed(0)} ms in ${within}, ${(counted / sampled * 100).toFixed(1)} % of `
      + `${sampled.toFixed(0)} ms sampled`
    : `profile: ${sampled.toFixed(0)} ms sampled`;
  if (within && counted === 0) return `${head}: no function ${within} ran`;
  const lines = [head, 'by own time', ...busiest(self), 'by total time (with what it called)', ...busiest(total)];
  const stretches = longestStretches(profile, sourceOf, within);
  if (stretches.length) lines.push(`the longest busy stretches (${STRETCH_MOST_MS} ms or more)`, ...stretches);
  return lines.join('\n');
}
