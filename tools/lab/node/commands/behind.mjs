// `npm run lab -- behind`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { asText, problemsIn } from '../commandKit.mjs';
import { frameThreads } from '../frameThreads.mjs';
import { SETUP_OPTIONS, COMMON_OPTIONS } from '../optionKit.mjs';

/** `lab behind`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'the heroes built behind the lobby a piece a frame (the hall\'s heroes and the spares let go and built '
    + 'again: each frame\'s building by the browser\'s clock, at most 30 ms, the slowest pieces named; then the hall '
    + 'opened and another hero chosen, building none; and none of the guide\'s pictures made with it never opened)',
  help: 'the heroes built behind the lobby a piece a frame: the hall\'s heroes and the spares let go and built '
    + 'again, each frame\'s building timed by the browser\'s clock (at most 30 ms, the slowest pieces named), then '
    + 'the hall opened and another hero chosen, building none; and none of the guide\'s pictures made with it never '
    + 'opened',
  options: {
    'gpu-worker': { kind: 'switch', help: 'draw WebGPU on the dedicated Bulwark worker' },
    webgl2: { kind: 'switch', help: 'build and choose the heroes on the WebGL2 renderer' },
    worker: { kind: 'switch', help: 'use the WebGL2 render worker and time through bitmap delivery with --isolate' },
    isolate: { kind: 'switch', help: 'compare Back, same hero, a switch and the village scene alone' },
    threads: { kind: 'switch', help: 'with --isolate, trace elapsed and Chrome thread time for the slowest steps' },
    work: { kind: 'switch', help: 'with --isolate, check every image against 20 ms of CPU work, excluding waits' },
    strict: { kind: 'switch', help: 'with --isolate, fail on any complete callback of 20 ms or more' },
    pick: { kind: 'switch', help: 'just choose another hero from the warm lobby and open his bag' },
    selection: {
      kind: 'switch', help: 'time a warm choice with three frames before Enter and twelve after, then open the bag',
    },
    canary: { kind: 'switch', help: 'plant faults the measure must catch: all built in one frame, spares let go, the '
        + 'guide\'s pictures started unopened' },
    ...SETUP_OPTIONS,
    ...COMMON_OPTIONS,
  },
  each(side, options) {
    if (options.strict && !options.isolate) throw new Error('behind: --strict requires --isolate');
    if (options.isolate && (options.selection || options.pick)) throw new Error('behind: use --isolate by itself');
    const threads = Boolean(options.threads || options.work);
    if (threads && !options.isolate) throw new Error('behind: --threads or --work requires --isolate');
    // Trace the frame marks alone, as perf does. Recording every browser task
    // through cold worker setup and pose verification stalled trace delivery.
    return frameThreads(side, threads, () => side.command('behind', {
      threads,
      isolate: Boolean(options.isolate), strict: Boolean(options.strict),
      canary: Boolean(options.canary), pick: Boolean(options.pick), selection: Boolean(options.selection),
    }), true, options);
  },
  textOf: asText,
  problemsOf: problemsIn,
};
