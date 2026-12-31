// The stalls' report (tools/stalls): each measure's frames, the Skia programs built and every long stall with what
// was built in it and what the page changed just before, then the measures side by side.
import { GPU_STEP_MS, LISTED_MS, STALL_MS } from './analyze.mjs';
import { fightBarLines } from './fightBar.mjs';
import { BEFORE_THE_GAME, gpuWaitsOver } from './gpuWaits.mjs';
import { FIT_MOST_PX } from './windFit.mjs';

const ms = (value) => `${value.toFixed(0)} ms`;
const seconds = (value) => `${(value / 1000).toFixed(1)} s`;
/** a boot's times (ms) in seconds, to the hundredth, and its bytes */
const bootSeconds = (value) => `${(value / 1000).toFixed(2)} s`;
const megabytes = (bytes) => `${(bytes / 1e6).toFixed(2)} MB`;
/** the innermost tasks a program's link is listed in (outside them, the GPU process's run loop) */
const CHAIN_SHOWN = 4;
/** the least work (ms) other pages' renderers did through a measure that the report says: a page held still does
 *  a millisecond's (its messages), one left drawing 2 s and more in 6 */
const OTHERS_SHOWN_MS = 20;

/** The tasks a link was built in, the innermost `CHAIN_SHOWN` of them: `… > GPUTask > ... > cache_miss`. */
function chainText(heldIn) {
  const shown = heldIn.slice(-CHAIN_SHOWN);
  return `${heldIn.length > shown.length ? '… > ' : ''}${shown.join(' > ')}`;
}

/**
 * One stall's lines: when and how long, the programs built in it and where, the longest tasks through it, its JS by
 * function (`--js`), Dawn's work through it (`--dawn`), the page's changes before it.
 */
function stallLines(stall) {
  const lines = [`  stall of ${ms(stall.ms)} at ${stall.at.toFixed(1)} s`];
  if (stall.built.length === 0) lines.push('    no Skia program built in it');
  for (const link of stall.built) {
    const where = link.heldIn.length ? ` in ${chainText(link.heldIn)}` : '';
    lines.push(`    Skia program linked: ${ms(link.ms)} on ${link.thread}${where}`);
  }
  const busy = stall.busy.map((task) => `${ms(task.ms)} ${task.name} on ${task.thread}`);
  if (busy.length) lines.push(`    the longest tasks through it: ${busy.join('; ')}`);
  if (stall.work?.length) lines.push(workLine('the work in it', stall.work));
  if (stall.js?.within.length) lines.push(jsLine('its JS, each function with what it calls', stall.js.within));
  if (stall.dawn) lines.push(dawnLine(stall.dawn));
  if (stall.changes.length) lines.push(`    the page's changes just before: ${stall.changes.join('; ')}`);
  return lines;
}

/** Every program's link: when, how long, the tasks it was built in, the page's changes just before. */
function linkLines(built) {
  return built.map((link) => {
    const when = link.at === null ? '?' : `${link.at.toFixed(1)} s`;
    const where = link.heldIn.length ? chainText(link.heldIn) : link.thread;
    const changes = link.changes.length ? `; after ${link.changes.join(', ')}` : '';
    return `    ${when.padStart(7)} ${ms(link.ms).padStart(7)}  ${where}${changes}`;
  });
}

const percent = (share) => `${(share * 100).toFixed(0)}%`;

/** A phase's line: its frames, how many a second and the share that missed the screen's refresh, their median, 90%
 *  of them within what, the worst, and how much of it a tooltip was shown. */
function phaseLine(phase) {
  const worst = phase.worst.map((value) => value.toFixed(0)).join(', ');
  const browser = phase.browserWork === undefined ? '' : `; the browser's work for it ${phase.browserWork.toFixed(0)} `
    + 'ms a second';
  const gpu = phase.gpu === null || phase.gpu === undefined ? '' : `; the perf overlay's GPU ${phase.gpu.toFixed(1)} `
    + 'ms a frame';
  return `  ${phase.name}: ${phase.count} frames, ${phase.rate.toFixed(0)} a second (${percent(phase.missedShare)} `
    + `missed the screen's refresh), median ${phase.median.toFixed(1)} ms, 90% within ${phase.p90.toFixed(1)} ms, `
    + `the worst ${worst} ms; a tooltip shown in ${percent(phase.tipShare)} of them${browser}${gpu}`;
}

/** A phase a second at a time (two seconds or more): the frames drawn in each, and the browser's work in it (ms),
 *  under its line. A fall through it is a cost piling up, which the phase's own line averages away. */
function secondsLine(seconds) {
  const frames = seconds.map((second) => second.frames).join(' ');
  const work = seconds.map((second) => second.work.toFixed(0)).join(' ');
  const read = seconds.some((second) => second.gpu !== null && second.gpu !== undefined);
  const gpu = seconds.map((second) => (second.gpu === null || second.gpu === undefined ? '-' : second.gpu.toFixed(1)));
  const gpuText = read ? `; the perf overlay's GPU ${gpu.join(' ')} ms a frame` : '';
  return `    a second at a time: ${frames} frames; the browser's work ${work} ms${gpuText}`;
}

/** The compositor's draws in a phase (`--passes`): the frames it drew, a frame's render passes and quads, and each
 *  kind of quad's, the most first. */
function drawnLine(drawn) {
  const materials = drawn.materials.map((material) => `${material.perFrame.toFixed(1)} ${material.name}`).join(', ');
  return `    the compositor: ${drawn.frames} frames drawn, ${drawn.passes.toFixed(1)} render passes and `
    + `${drawn.quads.toFixed(1)} quads a frame (${materials})`;
}

/** The page's paints in a phase (`--paints`): a frame's, and each name's, the most painted first, with how many
 *  elements of it where more than one. */
function paintedLine(painted) {
  const ofThem = (named) => (named.elements > 1 ? ` (${named.elements} of them)` : '');
  const elements = painted.elements.map((named) => `${named.perFrame.toFixed(2)} ${named.name}${ofThem(named)}`);
  return `    the page painted ${painted.perFrame.toFixed(2)} times a frame (${elements.join(', ')})`;
}

/** What a phase's threads spent a frame's time on (`what`: of which frames), the most first, as a line under its
 *  own. */
function workLine(what, work) {
  const pieces = work.map((piece) => `${piece.ms.toFixed(1)} ${piece.name} on ${piece.thread}`);
  return `    ${what}, ms: ${pieces.join('; ')}`;
}

/** The page's JS a frame by function (`what`: which way it's counted), the most first, as a line under a phase's. */
function jsLine(what, functions) {
  const pieces = functions.map((entry) => `${entry.ms.toFixed(2)} ${entry.name}`);
  return `    ${what}, ms: ${pieces.join('; ')}`;
}

/** A phase's lines: its frames, what its threads spent a frame's time on and a missed frame's (those the trace kept
 *  any work in), and where its JS was sampled (`--js`), a frame's by function. */
function phaseLines(phase) {
  const lines = [phaseLine(phase)];
  if (phase.seconds?.length > 1) lines.push(secondsLine(phase.seconds));
  if (phase.drawn) lines.push(drawnLine(phase.drawn));
  if (phase.painted) lines.push(paintedLine(phase.painted));
  if (phase.work?.length) lines.push(workLine('a frame\'s work', phase.work));
  if (phase.missedWork?.length) lines.push(workLine('a missed frame\'s', phase.missedWork));
  if (phase.js?.own.length) lines.push(jsLine('a frame\'s JS, each function\'s own time', phase.js.own));
  if (phase.js?.within.length) lines.push(jsLine('and with what it calls', phase.js.within));
  return lines;
}

/** One kind of change of the page's look (`analyze.mjs` `looksChanged`): how many, of how many changes each and
 *  which, what one brought, over the quiet phase's work, and the share of the frames after it that missed. */
function lookLines(look) {
  const over = look.over === null ? '' : `, over the ${look.over} phase's`;
  const what = look.what.join(', ');
  return [
    `  ${look.count} changes of the page's look as ${look.kind} (${look.changes.toFixed(0)} changes to its HTML at `
      + `once: ${what}); the browser's work in the ${look.ms.toFixed(0)} ms after each${over}: `
      + `${look.browserWork.toFixed(1)} ms; ${percent(look.missedShare)} of the frames in it missed`,
    workLine(`a change's work${over}`, look.work),
  ];
}

/** A measure's section: its name, what the scenario did, the frames (each phase's), a frame's JS by function
 *  (`--js`), the programs (each with `links`) and the long stalls. */
export function measureText(measure, { links = false } = {}) {
  const { name, notes, findings } = measure;
  const frames = findings.frames;
  const programs = findings.programs;
  const lines = [
    `${name}: ${notes.join('; ')}`,
    `  ${frames.count} frames, median ${frames.median.toFixed(1)} ms; ${frames.stalls} over ${STALL_MS} ms, `
      + `${seconds(frames.stalled)} in them; the worst ${frames.worst.map((value) => value.toFixed(0)).join(', ')} ms`,
    `  Skia programs linked: ${programs.count}, ${ms(programs.total)} in all, the longest ${ms(programs.longest)}`,
    ...(findings.js?.own.length ? [jsLine('a frame\'s JS, each function\'s own time', findings.js.own)] : []),
    ...(findings.js?.within.length ? [jsLine('and with what it calls', findings.js.within)] : []),
    ...(findings.js?.under ?
      [jsLine(`under ${findings.js.under.name}, by what it calls`, findings.js.under.calls)] : []),
    ...(findings.phases ?? []).flatMap(phaseLines),
  ];
  if (links) lines.push(...linkLines(findings.built));
  if (!findings.clockFound) lines.push('  (the page\'s mark is missing from the trace: stalls and links not matched)');
  if (findings.others.ms >= OTHERS_SHOWN_MS) {
    const most = findings.others.most.map(({ what, ms: spent }) => `${spent.toFixed(0)} ${what}`).join('; ');
    lines.push(`  (other pages' renderers did ${ms(findings.others.ms)} of work through it, in its frames' time: `
      + `${most})`);
  }
  if (findings.stalls.length === 0) lines.push(`  no stall of ${findings.listedMs ?? LISTED_MS} ms or more`);
  for (const stall of findings.stalls) lines.push(...stallLines(stall));
  for (const look of findings.looks ?? []) lines.push(...lookLines(look));
  return lines.join('\n');
}

/** The middle of `values` once sorted (the lower middle of an even count), or 0 without any. */
function medianOf(values) {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted.length ? sorted[Math.floor((sorted.length - 1) / 2)] : 0;
}

/** `values`' median and range, as `117 (112–122)`. */
function medianText(values) {
  return `${medianOf(values).toFixed(0)} (${Math.min(...values).toFixed(0)}–${Math.max(...values).toFixed(0)})`;
}

/** A phase across the rounds: its frames a second, the browser's work for it a second (ms), each a median and a
 *  range, and its median share missed. */
function roundPhaseText(name, phases) {
  const rates = medianText(phases.map((phase) => phase.rate));
  const browser = medianText(phases.map((phase) => phase.browserWork ?? 0));
  const missed = percent(medianOf(phases.map((phase) => phase.missedShare)));
  const gpus = phases.map((phase) => phase.gpu).filter((gpu) => gpu !== null && gpu !== undefined);
  const gpu = gpus.length ? `, the perf overlay's GPU ${gpuMedianText(gpus)} ms a frame` : '';
  const drawn = phases.map((phase) => phase.drawn).filter(Boolean);
  const passes = drawn.length ? `, ${gpuMedianText(drawn.map((each) => each.passes))} render passes and `
    + `${gpuMedianText(drawn.map((each) => each.quads))} quads a frame` : '';
  const painted = phases.map((phase) => phase.painted).filter(Boolean);
  const paints = painted.length ? `, ${gpuMedianText(painted.map((each) => each.perFrame))} paints a frame` : '';
  return `${name} ${rates} a second, ${missed} missed, the browser's work ${browser} ms a second${gpu}${passes}`
    + paints;
}

/** GPU times' median and range, to a tenth of a ms, as `5.2 (4.9–6.1)`. */
function gpuMedianText(values) {
  return `${medianOf(values).toFixed(1)} (${Math.min(...values).toFixed(1)}–${Math.max(...values).toFixed(1)})`;
}

/**
 * The rounds' measures (`--rounds`) by variant: each phase's frames a second over its rounds, the median and the
 * range, and the median share that missed the screen's refresh. A single measure's frames a second moved by 20 from
 * one to the next on a machine shared with other agents; the median of rounds side by side in time holds.
 */
export function roundsText(measures) {
  const groups = new Map();
  for (const measure of measures) {
    if (!groups.has(measure.group)) groups.set(measure.group, []);
    groups.get(measure.group).push(measure);
  }
  const width = Math.max(...[...groups.keys()].map((group) => group.length));
  const rows = [...groups].map(([group, rounds]) => {
    const names = [...new Set(rounds.flatMap((round) => (round.findings.phases ?? []).map((phase) => phase.name)))];
    const phaseOf = (name) => rounds
      .map((round) => round.findings.phases.find((phase) => phase.name === name))
      .filter(Boolean);
    const phases = names.map((name) => roundPhaseText(name, phaseOf(name)));
    return `  ${group.padEnd(width)}  ${rounds.length} rounds; ${phases.join('; ')}`;
  });
  return ['by variant, over the rounds:', ...rows].join('\n');
}

/** The measures side by side: one line each, with each phase's frames a second and its share that missed the
 *  screen's refresh. */
export function summaryText(measures) {
  const width = Math.max(...measures.map((measure) => measure.name.length));
  const rows = measures.map((measure) => {
    const { frames, programs, phases = [] } = measure.findings;
    const rates = phases.map((phase) => `${phase.name} ${phase.rate.toFixed(0)} (${percent(phase.missedShare)})`);
    const phased = rates.length ? `; frames a second (missed) ${rates.join(', ')}` : '';
    return `  ${measure.name.padEnd(width)}  ${String(frames.stalls).padStart(3)} stalls, ${seconds(frames.stalled)} `
      + `stalled; ${String(programs.count).padStart(3)} programs, ${ms(programs.total)}${phased}`;
  });
  return ['side by side:', ...rows].join('\n');
}

/** the most places a boot step's Skia programs were built in that `--links` lists, the most first */
const BUILT_IN_SHOWN = 6;

/** A boot step's Skia programs by where they were built (the innermost tasks, `chainText`): how many and how long
 *  each place's took, the most first, as a line of its own. */
function builtInLine(links) {
  const places = new Map();
  for (const link of links) {
    const where = link.heldIn.length ? chainText(link.heldIn) : link.thread;
    const place = places.get(where) ?? { count: 0, ms: 0 };
    place.count++;
    place.ms += link.ms;
    places.set(where, place);
  }
  const most = [...places].sort((a, b) => b[1].count - a[1].count).slice(0, BUILT_IN_SHOWN);
  const pieces = most.map(([where, place]) => `${place.count} (${ms(place.ms)}) in ${where}`);
  return `    its Skia programs, where they were built: ${pieces.join('; ')}`;
}

/** The threads a boot step's GPU compiles ran on (`analyze.mjs` `gpuCompilesIn`), as a line of its own, how many
 *  at once in each `GPU_STEP_MS` of it at the end. */
function gpuCompilesLine({ threads, mean, most, steps }) {
  const each = steps.map((busy) => busy.toFixed(0)).join(' ');
  const step = (GPU_STEP_MS / 1000).toFixed(2);
  return `    the GPU process's compiles: on ${threads} threads, ${mean.toFixed(1)} at once on average, `
    + `${most} at most; each ${step} s: ${each}`;
}

/** Dawn's work in a boot's step (`analyze.mjs` `dawnIn`), as a line of its own: each kind's count and time. */
function dawnLine(kinds) {
  const pieces = kinds.map((kind) => `${kind.count} ${kind.name} (${ms(kind.ms)})`);
  return `    Dawn's work: ${pieces.join('; ')}`;
}

/** A boot's step (`analyze.mjs` `analyzeBoot`): when it started, how long it took, its frames and the longest the
 *  page was held up in it, its long tasks and Skia programs, what the threads spent its time on in all, and the
 *  threads its GPU compiles ran on. */
function bootStepLines(step, { links = false } = {}) {
  const { frames, longTasks, programs } = step;
  const tasks = longTasks.count
    ? `, ${longTasks.count} long tasks (${ms(longTasks.ms)}, the longest ${ms(longTasks.longest)})`
    : '';
  const built = programs.count ? `, ${programs.count} Skia programs (${ms(programs.ms)})` : '';
  const held = frames.count ? `, the page held up ${ms(frames.worst[0])} at most` : '';
  const lines = [
    `  ${bootSeconds(step.from).padStart(7)}  ${step.name}: ${bootSeconds(step.ms)}; ${frames.count} frames${held}`
      + `${tasks}${built}`,
  ];
  if (step.work.length) lines.push(workLine('its work', step.work));
  if (step.gpuMain?.length) lines.push(workLine('the GPU process\'s main thread\'s', step.gpuMain));
  if (step.gpuWaits?.count) lines.push(gpuWaitsLine(step));
  if (step.gpuCompiles) lines.push(gpuCompilesLine(step.gpuCompiles));
  if (step.dawn) lines.push(dawnLine(step.dawn));
  if (links && step.links?.length) lines.push(builtInLine(step.links));
  if (step.js?.own.length) lines.push(jsLine('its JS, each function\'s own time', step.js.own));
  if (step.js?.within.length) lines.push(jsLine('and with what it calls', step.js.within));
  return lines;
}

/** A boot step's waits of the main thread on the GPU's process (`gpuWaits.mjs`): how many, their time in all, and
 *  the longest, each with when it began and the function that waited (with `--js`). */
function gpuWaitsLine(step) {
  const { count, ms: all, longest } = step.gpuWaits;
  const each = longest.map((wait) => {
    const where = wait.waitedIn.length ? ` in ${wait.waitedIn.join(' < ')}` : '';
    return `${ms(wait.ms)} at ${bootSeconds(wait.at)} (${wait.task.split('::').pop()}${where})`;
  });
  const early = BEFORE_THE_GAME.includes(step.name);
  const exempt = early ? ' (before the first step of the game: not held to the budget)' : '';
  return `    the main thread waited on the GPU's process ${count} times, ${ms(all)} in all${exempt}; `
    + `the longest: ${each.join('; ')}`;
}

/** The render pipelines the GPU process's main thread compiled whole in the lobby (`analyze.mjs` `builtInMainOf`), as
 *  a line; none where Dawn's work wasn't traced. */
function lobbyBuiltLines({ lobbyBuilt }) {
  if (!lobbyBuilt) return [];
  const each = lobbyBuilt.each.map((built) => `${ms(built.ms)} at ${built.at.toFixed(2)} s`);
  const listed = each.length ? ` (${each.join('; ')}, from the reveal)` : '';
  return [`  pipelines the GPU process's main thread compiled whole in the lobby, every frame waiting: `
    + `${lobbyBuilt.count}, ${ms(lobbyBuilt.ms)} in all${listed}`];
}

/** A boot's lobby over the budget of pipelines its GPU process's main thread compiled whole (`most`), as a problem's
 *  line; none within it or where Dawn's work wasn't traced (`--dawn`). */
export function builtInMainProblems(measure, most) {
  const built = measure.findings?.lobbyBuilt;
  if (!built || built.count <= most) return [];
  return [`${measure.name}: the GPU process's main thread compiled ${built.count} pipelines whole in the lobby, `
    + `${ms(built.ms)} (most ${most})`];
}

/** A boot's errors of the page's own (`ownErrors` in boot.mjs), each as a problem's line. On the WebGL2 fallback the
 *  engine was called while a program's link had it borrowed, six times a visit, and every report only noted it. */
export function pageErrorProblems(measure) {
  return (measure.errors ?? []).map((error) => `${measure.name}: a page error: ${error}`);
}

/** A boot's steps over the budget of the main thread's waits on the GPU's process (`mostMs`), each as a problem's
 *  line; none within it. */
export function gpuWaitProblems(measure, mostMs) {
  return gpuWaitsOver(measure.findings.steps, mostMs).map((step) => {
    return `${measure.name}: ${step.name}: the main thread waited on the GPU's process ${ms(step.gpuWaits.ms)} `
      + `(most ${ms(mostMs)})`;
  });
}

/** The maps the game's workers made in a boot: how many (and how many read back from a visit before), when, their
 *  work in all (and how much of it waited for the store's answer), the longest, and when the workers came up. */
function mapsLine({ count, kept, from, to, ms: work, readMs, longest, workers }) {
  const shown = longest.map((map) => `${map.name} ${bootSeconds(map.ms)}`).join(', ');
  const read = kept ? ` (${kept} of them read back from a visit before)` : '';
  const waited = readMs === null ? '' : `, ${bootSeconds(readMs)} of it asking the store for them`;
  const up = workers ? `; the workers asked for at ${bootSeconds(workers.asked)}, up from `
    + `${bootSeconds(workers.upFrom)} to ${bootSeconds(workers.upTo)}` : '';
  return `  ${count} maps made in the workers${read} from ${bootSeconds(from)} to ${bootSeconds(to)}, `
    + `${bootSeconds(work)} of work${waited} (the longest ${shown})${up}`;
}

/** How the loading screen left a boot (`analyze.mjs` `exitOf`), as a few words. */
function exitText({ kind, markedSlow, slowAfter, forGood }) {
  if (kind === 'blown') return 'the logo blown away';
  if (kind === 'cut' && forGood) return 'the logo\'s blow cut short by its watchdog, which switched it off for good';
  if (kind === 'cut') return `the logo's blow cut short by its watchdog (slow launches in a row: ${slowAfter})`;
  return markedSlow
    ? 'a plain fade (the device marked slow by the watchdog)'
    : 'a plain fade (reduced motion, low graphics, or the blow not ready in time)';
}

/** the warm-ups listed by their longest step */
const WARM_UPS_SHOWN = 6;

/** A warm-up's longest one-task step (its build, its compile or its draw, ms): what holds the lobby's frames up
 *  behind it. */
const longestStep = (warmUp) => {
  const compile = warmUp.compileStepMs ?? warmUp.compileMs ?? 0;
  return Math.max(warmUp.buildMs ?? 0, compile, warmUp.drawMs ?? 0);
};

/** The game's warm-ups (`src/game/warmup.ts`): how many, and those whose one-task steps took longest, each with
 *  its compile, its waits for its maps, their uploads and its links, and its draw (the maps and uploads where the
 *  build times them). */
function warmUpsLine(warmUps) {
  const ms = (value) => `${Math.round(value ?? 0)}`;
  const longest = [...warmUps].sort((a, b) => longestStep(b) - longestStep(a)).slice(0, WARM_UPS_SHOWN);
  const timed = (name, value) => (value === undefined ? '' : `${name} ${ms(value)}, `);
  const before = (w) => `${timed('maps', w.mapsMs)}${timed('uploads', w.uploadsMs)}`;
  // (a build from before the compile was sliced says no step: its compile was one)
  const compileStep = (w) => (w.compileStepMs === undefined ? '' : ` (its longest step ${ms(w.compileStepMs)})`);
  const compiled = (w) => `${timed('build', w.buildMs)}compile ${ms(w.compileMs)}${compileStep(w)}, ${before(w)}`;
  const steps = (w) => `${compiled(w)}links ${ms(w.linksMs)}, draw ${ms(w.drawMs)}`;
  const shown = longest.map((w) => `${w.name} (${steps(w)})`);
  return `  ${warmUps.length} warm-ups, ms, the longest steps first: ${shown.join('; ')}`;
}

/** How long after the lobby's reveal its frames a second last fell short of the screen's (`analyze.mjs`
 *  `lobbyRateOf`'s `roughTill`), as a few words. */
function roughText(roughTill) {
  if (roughTill === 0) return 'every second at the screen\'s rate';
  if (roughTill === null) return 'short of the screen\'s rate to the end';
  return `short of the screen's rate till ${bootSeconds(roughTill)} in`;
}

/** The lobby's frames a second from its reveal till Start was pressed (`analyze.mjs` `lobbyRateOf`), as the
 *  performance overlay counts them: the fewest and when, how long they fell short of the screen's, and each; then
 *  what the threads and the page's JS (where sampled) spent the fewest's second on. */
function lobbyLines({ seconds: counted, fewest, screenRate, roughTill, work, js }) {
  const each = counted.map((second) => second.count).join(' ');
  const lines = [
    `  the lobby's frames a second (the overlay's count, the screen's ${screenRate.toFixed(0)}): the fewest `
      + `${fewest.count}, ${bootSeconds(fewest.at)} in; ${roughText(roughTill)}; each 0.25 s from 1 s in: ${each}`,
  ];
  if (work.length) lines.push(workLine('the fewest\'s second\'s work', work));
  if (js?.own.length) lines.push(jsLine('its JS, each function\'s own time', js.own));
  if (js?.within.length) lines.push(jsLine('its JS, each function with what it calls', js.within));
  return lines;
}

/** How long after the reveal the loading screen was gone (ms), where it was. */
const goneAfter = ({ goneAt, revealedAt }) => (goneAt && revealedAt !== null ? goneAt - revealedAt : null);

/** A time from the reveal (ms) in seconds, signed: `+0.25 s`. */
const fromReveal = (ms) => `${ms >= 0 ? '+' : ''}${bootSeconds(ms)}`;

/** A flicker of the exit's film (`film.mjs` `flickersOf`): when, how many frames and how far it stood out. */
function flickerText({ at, length, out, sides }) {
  const frames = length === 1 ? 'a frame' : `${length} frames`;
  const off = `${out.toFixed(1)} grey levels off those either side, ${sides.toFixed(1)} apart`;
  return `${fromReveal(at)} (${frames}, ${off})`;
}

/** A boot's exit filmed (`film.mjs` `filmOf`): its frames and their span from the reveal, its flickers, the canary's
 *  blinks found, and where its sheets are. */
function filmLines(film) {
  if (!film.frames) return [`  the exit filmed: no frame of it caught (${film.caught} filmed in all)`];
  const size = `${film.size.width}x${film.size.height}`;
  const span = `${film.frames} frames of ${size}, ${fromReveal(film.from)} to ${fromReveal(film.to)} from the reveal`;
  const flickers = film.flickers.length
    ? `${film.flickers.length} flickers: ${film.flickers.map(flickerText).join('; ')}`
    : 'no flicker';
  const missed = film.found < film.planted ? 'missed' : 'caught';
  const canary = film.planted ? `; the canary's ${film.planted} blinks: ${film.found} found (${missed})` : '';
  const close = film.flickers.length ? `, the flickers' frames in ${film.files.close}` : '';
  const logo = film.files.logo ? `, its frames at the lobby logo in ${film.files.logo}` : '';
  return [`  the exit filmed: ${span}; ${flickers}${canary}`, `    the film in ${film.files.sheet}${close}${logo}`];
}

/** how many of the page's changes under the loading screen a boot lists, the most first */
const UNDER_LISTED = 8;

/** A kind of change under the loading screen (`analyze.mjs` `underOf`): the element, what changed, how often, over
 *  what span from its first and in which step. */
function underKindText({ where, what, count, times, from, to, step }) {
  const span = times > 1 ? ` over ${bootSeconds(to - from)}` : '';
  return `${where} ${what} ${times} times (${count} changes)${span} from ${step}`;
}

/** The page's changes under the loading screen while it covered it: how many, those REDRAWN there again and again
 *  (a phone's loading screen flickers over them), and the most frequent. */
function underLines(under) {
  if (!under.count) return ['  under the loading screen: the page never changed'];
  const redrawn = under.redrawn.length
    ? `REDRAWN under it again and again: ${under.redrawn.map((kind) => `${kind.where} ${kind.what}`).join(', ')}`
    : 'none redrawn again and again';
  const listed = under.kinds.slice(0, UNDER_LISTED).map(underKindText).join('; ');
  return [`  under the loading screen: ${under.count} changes to the page, ${redrawn}`, `    ${listed}`];
}

/** Where the lobby logo rests after the exit, against where the exit left it (`moved`, css px): a logo that moves
 *  once the particles have handed over to it is a jump the player sees. */
function restLine(moved) {
  const moves = moved > FIT_MOST_PX ? `MOVED ${moved.toFixed(1)} px from` : `${moved.toFixed(3)} px from`;
  return `    the lobby logo where it rests after: ${moves} where the exit left it`;
}

/** Whether a boot's exit drew anywhere but where things were (`windFit.mjs`): its worst place off by more than a
 *  float's rounding. */
const leftBehind = (fit) => (fit.worst?.px ?? 0) > FIT_MOST_PX;

/** Where a boot's exit drew as the window changed (`windFit.mjs`): its draws checked, the window's changes, the most a
 *  place was off and, past `FIT_MOST_PX`, each place that was, and the canary's catch. */
function windFitLines(fit) {
  if (fit.made === null) return ['  the exit\'s places: no exit made (a plain fade), nothing checked'];
  const sizes = fit.sizes.length ? `: ${fit.sizes.join(', ')}` : '';
  const changes = `the window changed ${fit.resized} times${sizes}, ${fit.during} of them as it drew`;
  const head = `  the exit's places, checked at its ${fit.checked} draws (${changes})`;
  const missed = leftBehind(fit) ? 'caught' : 'missed';
  const canary = fit.planted ? `; the canary (placed once): ${missed}` : '';
  const most = (fit.worst?.px ?? 0).toFixed(3);
  const rest = fit.moved === null ? [] : [restLine(fit.moved)];
  if (!leftBehind(fit)) return [`${head}: each where it is, ${most} px off at most${canary}`, ...rest];
  const { what, px, t } = fit.worst;
  const worst = `${px.toFixed(1)} px off at worst (${what}, ${t.toFixed(2)} s into the exit)`;
  const places = Object.entries(fit.off).filter(([, off]) => off > FIT_MOST_PX).sort(([, a], [, b]) => b - a);
  const each = places.map(([place, off]) => `${place} ${off.toFixed(1)}`).join(', ');
  return [`${head}: LEFT BEHIND, ${worst}${canary}`, `    off (px, the most at a draw): ${each}`, ...rest];
}

/** When the loading screen was gone, after the reveal: `, gone 0.90 s after the reveal` (nothing where it wasn't). */
function goneText(findings) {
  const after = goneAfter(findings);
  return after === null ? '' : `, gone ${bootSeconds(after)} after the reveal`;
}

/** A boot's section: what it was, when the lobby was revealed and the page first painted, the files fetched, the
 *  maps the workers made, how the loading screen left and its film, the lobby's frames a second, and each step from
 *  the navigation's start (`bootStepLines`; with `links`, where its Skia programs were built). */
export function bootText(measure, { links = false } = {}) {
  const { name, notes, findings } = measure;
  const { files } = findings;
  const revealed = findings.revealedAt === null
    ? 'the lobby never revealed'
    : `the lobby revealed at ${bootSeconds(findings.revealedAt)}`;
  const painted = findings.painted === null ? '' : `, first painted at ${bootSeconds(findings.painted)}`;
  const what = pressedWhat(findings);
  const pressed = findings.pressedAt ? `${what} pressed at ${bootSeconds(findings.pressedAt)}, ` : '';
  const warmed = what === 'Start' ? 'the fight warm' : 'the hall of heroes shown';
  const warm = findings.warmAt ? `, ${pressed}${warmed} at ${bootSeconds(findings.warmAt)}` : '';
  const took = (file) => (file.ms === null ? '' : ` in ${bootSeconds(file.ms)}`);
  const largest = files.largest.map((file) => `${file.name} ${megabytes(file.bytes)}${took(file)}`).join(', ');
  const lines = [
    `${name}: ${notes.join('; ')}`,
    `  ${revealed}${warm}${painted}; ${files.count} files, ${megabytes(files.bytes)} over the network `
      + `(${files.later} after the reveal; the largest ${largest})`,
    ...workRow([measure]).map((row) => row.slice(2)),
    ...(findings.maps ? [mapsLine(findings.maps)] : []),
    ...(findings.warmUps?.length ? [warmUpsLine(findings.warmUps)] : []),
    ...walkInLines(findings),
    ...readyStepsLines(findings),
    ...fightBarLines(findings),
    ...(findings.exit ? [`  the loading screen left: ${exitText(findings.exit)}${goneText(findings)}`] : []),
    ...(findings.film ? filmLines(findings.film) : []),
    ...(findings.under ? underLines(findings.under) : []),
    ...(findings.windFit ? windFitLines(findings.windFit) : []),
    ...(findings.lobby ? lobbyLines(findings.lobby) : []),
    ...loadingLines(findings),
    ...lobbyStallLines(findings),
    ...lobbyBuiltLines(findings),
    ...runStallLines(findings),
    ...findings.steps.flatMap((step) => bootStepLines(step, { links })),
  ];
  if (findings.bootTime) lines.push('  (page timings only, GPU waits and pipeline budgets unmeasured)');
  else if (!findings.clockFound) lines.push('  (the page\'s mark is missing from the trace: no step\'s work)');
  return lines.join('\n');
}

/** The loading screen's frames (`analyze.mjs` `loadingFramesOf`): how many went over a frame at 144 a second and the
 *  longest, then those held up `listedMs` or more, each as a stall is listed, its time from the boot's first step. */
function loadingLines({ loading, listedMs }) {
  if (!loading) return [];
  const head = `  the loading screen's frames: ${loading.count}, ${loading.over} over a frame at 144 a second, `
    + `the longest ${Math.round(loading.longest)} ms; held up ${listedMs} ms or more: ${loading.stalls.length} times`
    + (loading.stalls.length ? ' (times from the first step)' : '');
  const bar = loading.bar
    ? [`  the loading bar stood still ${Math.round(loading.bar.stationary)} ms in page samples, `
      + `${Math.round(loading.bar.still)} ms at most including the next sample, `
      + (loading.bar.back > 0
        ? `went back ${loading.bar.back.toFixed(3)} of its length` : 'never went back in page samples')
      + (loading.bar.halfway == null ? '' : `, half full at `
        + `${Math.round(100 * loading.bar.halfway)}% of the wait from first paint to reveal`)]
    : [];
  const glides = loading.glides
    ? [`  loading bar transitions interrupted: ${loading.glides.cancelled} of ${loading.glides.started}`] : [];
  const spark = loading.sparkToGust == null ? [] : [`  staff spark to gust: ${Math.round(loading.sparkToGust)} ms`];
  const stalls = loading.stalls.flatMap((stall) => stallLines(stall).map((line) => `  ${line}`));
  return [head, ...bar, ...glides, ...spark, ...screenLines(loading.screen), ...stalls];
}

/** The loading screen as the compositor drew it (`film.mjs` `screenGapsOf`, `--film-boot`): its frames, the gaps
 *  over a frame at 144 a second, the longest, and each gap held up long, its end from the first step. */
function screenLines(screen) {
  if (!screen) return [];
  const held = screen.held.map((gap) => `${Math.round(gap.ms)} ms at ${bootSeconds(gap.at)}`).join(', ');
  const head = `  the screen's frames on it (the compositor's): ${screen.count}, ${screen.over} gaps over a frame `
    + `at 144 a second, the longest ${Math.round(screen.longest)} ms; still ${screen.heldMs} ms or more: `
    + `${screen.held.length} times`;
  const each = screen.held.filter((gap) => gap.work).map(heldLine);
  return screen.held.length ? [head, `    ${held}`, ...each] : [head];
}

/** A kind of the GPU thread's work through a still frame: its sum, and its longest run where that's less. */
function gpuWork(work) {
  const sum = Math.round(work.ms);
  const longest = Math.round(work.longest ?? work.ms);
  return longest < sum ? `${work.name} ${sum} (longest ${longest})` : `${work.name} ${sum}`;
}

/** A still frame of the screen with what the GPU process's main thread ran through it, and Dawn's work there. */
function heldLine(gap) {
  const gpu = gap.work.gpu.map(gpuWork).join(', ') || 'nothing traced';
  const onMain = (gap.work.dawn ?? []).filter((work) => work.name.endsWith('CrGpuMain')).slice(0, 3);
  const dawnKind = (work) => `${work.count} ${work.name.replace(/ on .*/, '')} ${Math.round(work.ms)}`;
  const dawn = onMain.length ? `; Dawn there: ${onMain.map(dawnKind).join(', ')}` : '';
  return `    ${Math.round(gap.ms)} ms at ${bootSeconds(gap.at)}: the GPU process's main thread ran ${gpu}${dawn}`;
}

/** The lobby's frames held up from its reveal to Start (`analyze.mjs` `lobbyStallsOf`), each as a stall is listed,
 *  its time from the reveal. */
function lobbyStallLines({ lobbyStalls, listedMs, revealedAt }) {
  if (revealedAt === null || !lobbyStalls) return [];
  if (!lobbyStalls.length) return [`  the lobby held up ${listedMs} ms or more: never`];
  const head = `  the lobby held up ${listedMs} ms or more: ${lobbyStalls.length} times (times from the reveal)`;
  return [head, ...lobbyStalls.flatMap((stall) => stallLines(stall).map((line) => `  ${line}`))];
}

/** What the boot pressed in its lobby: Start, or Change hero (`--change-hero`); a record from before says nothing. */
const pressedWhat = (findings) => findings.pressedWhat ?? 'Start';

/** The frames held up from Start, or Change hero (`analyze.mjs` `runStallsOf`): the loading bar's, where it waited for
 *  its programs, and the run's start or the hall's opening, each as a stall is listed, its time from the press. */
function runStallLines(findings) {
  const { runStalls, listedMs, startedAt, warmAt } = findings;
  if (startedAt === null || !runStalls) return [];
  const what = pressedWhat(findings);
  const bar = warmAt && warmAt > startedAt ? `, the loading bar down ${bootSeconds(warmAt - startedAt)} in` : '';
  if (!runStalls.length) return [`  from ${what} held up ${listedMs} ms or more: never${bar}`];
  const head = `  from ${what} held up ${listedMs} ms or more: ${runStalls.length} times (times from ${what}${bar})`;
  return [head, ...runStalls.flatMap((stall) => stallLines(stall).map((line) => `  ${line}`))];
}

/** `values` (ms) as seconds: their median and range, `5.42 (5.21–5.90) s`. */
function secondsText(values) {
  const range = `${bootSeconds(Math.min(...values)).slice(0, -2)}–${bootSeconds(Math.max(...values))}`;
  return `${bootSeconds(medianOf(values)).slice(0, -2)} (${range})`;
}

/** The frames of the walk to the portal (`--walk-in`). */
function walkInLines({ walkIn, readiedAhead, startedAt }) {
  if (!walkIn) return [];
  const ahead = readiedAhead.map((mark) => `${mark.name} ${bootSeconds(startedAt - mark.at)}`).join(', ');
  const { ms, count, median, p99, longest, missed, lost, lateBySecond } = walkIn;
  return [`  the walk to the portal ${bootSeconds(ms)}: ${count} frames, the median ${median.toFixed(1)} ms, the 99th `
    + `percentile ${p99.toFixed(1)}, the longest ${longest.toFixed(1)}; ${missed} missed the screen's refresh, `
    + `${Math.round(lost)} ms late in all`,
  `    late by the second, from the portal back: ${lateBySecond.map(Math.round).join(', ')} ms`,
  ...(ahead ? [`    before Start: ${ahead}`] : [])];
}

/** The way from Start's press into the run, as the game timed its steps (`src/game/readyingSteps.ts`): each from when
 *  it began, by the press, and how long it took. A build before them says nothing. */
function readyStepsLines({ readySteps, pipelines, startedAt, inRunAt, walkIn }) {
  if (startedAt === null || inRunAt === null) return [];
  const compiled = pipelines
    .filter((pipeline) => pipeline.at + pipeline.ms > (walkIn?.at ?? startedAt) && pipeline.at < inRunAt)
    .sort((a, b) => a.at + a.ms - (b.at + b.ms));
  const pipelineLines = compiled.map((pipeline) => {
    const from = (pipeline.at - startedAt) / 1000;
    const to = from + pipeline.ms / 1000;
    return `    asked at ${from.toFixed(2)} s, made at ${to.toFixed(2)} s: ${pipeline.what}`;
  });
  const steps = readySteps.map((step) => {
    const from = (step.at - startedAt) / 1000;
    return `${step.name} ${Math.round(step.ms)} ms from ${from.toFixed(2)} s`;
  });
  const way = `  from Start to the run ${bootSeconds(inRunAt - startedAt)}`
    + `${steps.length ? `: ${steps.join('; ')}` : ''}`;
  const jsLines = readySteps.filter((step) => step.js?.own.length).flatMap((step) => [
    jsLine(`${step.name}'s JS, each function's own time`, step.js.own),
    jsLine(`${step.name}'s JS, each function with what it calls`, step.js.within),
  ]);
  const late = compiled.filter((pipeline) => pipeline.at > startedAt).length;
  const meanwhile = `  ${compiled.length} pipelines compiled meanwhile (${late} first asked for after the press), `
    + 'as each was made:';
  return [way, ...jsLines, meanwhile, ...pipelineLines];
}

/** How the loading screen left a group's boots: each way, how many times (`the logo blown away 2, a plain fade 1`). */
function exitsText(exits) {
  const counts = new Map();
  for (const exit of exits) counts.set(exitText(exit), (counts.get(exitText(exit)) ?? 0) + 1);
  return [...counts].map(([text, count]) => `${text} ${count}`).join(', ');
}

/** A group's lobbies over the rounds (`analyze.mjs` `lobbyRateOf`): their fewest frames a second, and how many of
 *  them fell short of the screen's rate and till when, the median and the range. */
function lobbyRoundsLine(lobbies) {
  const rough = lobbies.filter((lobby) => lobby.roughTill !== 0);
  const till = rough.map((lobby) => lobby.roughTill).filter((at) => at !== null);
  const tillText = till.length ? `, till ${secondsText(till)} in` : '';
  const endless = rough.length - till.length;
  const toEnd = endless ? ` (${endless} to the end)` : '';
  return `    the lobby's fewest frames a second ${medianText(lobbies.map((lobby) => lobby.fewest.count))}; `
    + `${rough.length} of ${lobbies.length} short of the screen's rate${tillText}${toEnd}`;
}

/** whose work a boot's is said as (`analyze.mjs` `workTill`) */
const WORK_OF = [['page', 'the page\'s main thread'], ['workers', 'its workers'], ['gpu', 'the GPU\'s process']];

/** Seconds of work over some boots: the median, and the range where there is more than one. */
function workSeconds(values) {
  const median = (medianOf(values) / 1000).toFixed(2);
  if (values.length < 2) return median;
  return `${median} (${(Math.min(...values) / 1000).toFixed(2)}–${(Math.max(...values) / 1000).toFixed(2)})`;
}

/** What `boots` worked till their reveal (`findings.work`), a row: each thread's tasks' own time, and their time on
 *  a CPU where the trace has it. None where no boot's work was read. */
function workRow(boots) {
  const works = boots.map((boot) => boot.findings.work).filter(Boolean);
  if (!works.length) return [];
  const parts = WORK_OF.map(([who, said]) => {
    const cpus = works.map((work) => work[who].cpu).filter((cpu) => cpu !== null);
    const cpuText = cpus.length ? `, ${workSeconds(cpus)} s of it on a CPU` : '';
    return `${said} ${workSeconds(works.map((work) => work[who].ms))} s${cpuText}`;
  });
  return [`    worked till the reveal: ${parts.join('; ')}`];
}

/** The boots by URL, variant and visit (`group`), over the rounds: when the lobby was revealed, when the fight's
 *  programs were warm behind it, when the workers' maps were done, the lobby's frames a second, and how long each
 *  step took, each the median and the range. */
export function bootRoundsText(measures) {
  const groups = new Map();
  for (const measure of measures) {
    if (!groups.has(measure.group)) groups.set(measure.group, []);
    groups.get(measure.group).push(measure);
  }
  const rows = [...groups].flatMap(([group, boots]) => {
    const revealed = boots.map((boot) => boot.findings.revealedAt).filter((at) => at !== null);
    const names = [...new Set(boots.flatMap((boot) => boot.findings.steps.map((step) => step.name)))];
    const stepRows = names.map((name) => {
      const lengths = boots.flatMap((boot) => boot.findings.steps.filter((step) => step.name === name))
        .map((step) => step.ms);
      return `    ${name}: ${secondsText(lengths)}`;
    });
    const head = revealed.length ? `the lobby revealed at ${secondsText(revealed)}` : 'the lobby never revealed';
    const mapsDone = boots.map((boot) => boot.findings.maps?.to).filter((at) => at !== undefined);
    const mapsRow = mapsDone.length ? [`    the workers' maps done at ${secondsText(mapsDone)}`] : [];
    const warm = boots.map((boot) => boot.findings.warmAt).filter((at) => at);
    const pressed = boots.filter((boot) => boot.findings.pressedAt && boot.findings.warmAt);
    const barShown = pressed.map(({ findings }) => findings.warmAt - findings.pressedAt);
    const what = pressed.length ? pressedWhat(pressed[0].findings) : 'Start';
    const barText = pressed.length
      ? ` (${pressed.length} cold: ${what} pressed, its bar shown ${secondsText(barShown)})`
      : '';
    const warmed = what === 'Start' ? 'the fight warm' : 'the hall of heroes shown';
    const warmRow = warm.length ? [`    ${warmed} at ${secondsText(warm)}${barText}`] : [];
    const exits = boots.map((boot) => boot.findings.exit).filter(Boolean);
    const exitRow = exits.length ? [`    the loading screen left: ${exitsText(exits)}`] : [];
    const gone = boots.map((boot) => goneAfter(boot.findings)).filter((after) => after !== null);
    const goneRow = gone.length ? [`    the loading screen gone ${secondsText(gone)} after the reveal`] : [];
    const films = boots.map((boot) => boot.findings.film).filter(Boolean);
    const flickers = films.map((film) => film.flickers.length).join(', ');
    const filmRow = films.length ? [`    the exit's flickers, boot by boot: ${flickers}`] : [];
    const unders = boots.map((boot) => boot.findings.under).filter(Boolean);
    const redrawn = unders.map((under) => under.redrawn.length).join(', ');
    const underRow = unders.length ? [`    redrawn under the loading screen, boot by boot: ${redrawn}`] : [];
    const fits = boots.map((boot) => boot.findings.windFit).filter((fit) => fit && fit.made !== null);
    const offs = fits.map((fit) => (fit.worst?.px ?? 0).toFixed(fit.worst?.px > FIT_MOST_PX ? 1 : 3)).join(', ');
    const fitRow = fits.length ? [`    the exit's places off at most (px), boot by boot: ${offs}`] : [];
    const lobbies = boots.map((boot) => boot.findings.lobby).filter(Boolean);
    const lobbyRow = lobbies.length ? [lobbyRoundsLine(lobbies)] : [];
    const title = `  ${group}: ${boots.length} boots; ${head}`;
    const marks = [...warmRow, ...mapsRow, ...exitRow, ...goneRow];
    const checks = [...filmRow, ...underRow, ...fitRow, ...lobbyRow];
    return [title, ...workRow(boots), ...marks, ...checks, ...stepRows];
  });
  return ['boots by URL and visit, over the rounds:', ...rows].join('\n');
}
