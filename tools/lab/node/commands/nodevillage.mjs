// `npm run lab -- nodevillage`: its command line (help, options) and its run, in the command line's own process
// (node/commands/AGENTS.md).

/** the hero the lab's boot plays (`node/side.mjs`), and the screen its page shows */
const HERO = 'ranger';
const SCREEN = { width: 1920, height: 1080, ratio: 1 };
/** a reading's line ends where the run's own lines start: each check's time, its pictures, its verdict */
const READINGS_END = /^(each check's time|pictures:|FAILED|\(\d+(\.\d+)? s\)$)/;

/** The lines of a village run's text that are its readings (not its times). @param {string[]} lines */
function readingsOf(lines) {
  const end = lines.findIndex((line) => READINGS_END.test(line));
  return (end < 0 ? lines : lines.slice(0, end)).filter((line) => line.trim() !== '');
}

/** The Chrome run's readings: its lines after the tree's own name (`this tree`) and before its times. */
function chromeReadingsOf(output) {
  const lines = output.split(/\r?\n/);
  const start = lines.indexOf('this tree');
  return start < 0 ? [] : readingsOf(lines.slice(start + 1));
}

/** Each check's seconds by its name, from a run's lines after "each check's time". */
function checkTimesOf(lines) {
  const start = lines.findIndex((line) => line.startsWith("each check's time"));
  const times = new Map();
  if (start < 0) return times;
  for (const line of lines.slice(start + 1)) {
    const timed = /^\s+(\w+): ([\d.]+) s$/.exec(line);
    if (!timed) break;
    times.set(timed[1], Number(timed[2]));
  }
  return times;
}

/** A line of each check's time here and in Chrome, as their own clocks read it. */
function timesSideBySide(ownLines, chromeOutput) {
  const ours = checkTimesOf(ownLines);
  const theirs = checkTimesOf(chromeOutput.split(/\r?\n/));
  const each = [...ours].map(([name, seconds]) => {
    const chrome = theirs.has(name) ? `${theirs.get(name).toFixed(1)} s` : 'none';
    return `${name} ${seconds.toFixed(1)} s against ${chrome}`;
  });
  return `each check's time, Node against Chrome: ${each.join('; ')}`;
}

/** The game booted in Node and the village's checks named run on it: their text and problems. */
async function villageInNode(options, said) {
  const { bootGamePage } = await import('../../headless/gamePage.mjs');
  const { realNow } = await import('../../headless/againstChrome.mjs');
  const began = realNow();
  const memory = options.memory ? { every: Number(options.memory), say: said } : undefined;
  const page = await bootGamePage({ heroClass: HERO, screen: SCREEN, memory, cold: Boolean(options.cold) });
  said(`booted the ${HERO} in ${((realNow() - began) / 1000).toFixed(1)} s`);
  try {
    const { village } = await page.load('/tools/lab/page/commands/village.ts');
    const command = {
      only: options.only, canary: Boolean(options.canary), pictures: false, times: true, census: options.census,
    };
    const report = await village(page.lab, command);
    said(`${page.frames.handed} frames drawn natively, ${page.frames.reads} read back`);
    if (page.frames.unknown) said(`${page.frames.unknown} records named what no tape handed over`);
    const { buffersHeldLines } = await import('../../headless/engine.mjs');
    for (const line of buffersHeldLines()) said(line);
    for (const line of page.series?.growthLines() ?? []) said(line);
    return report;
  } finally {
    const serverSaid = await page.close();
    for (const line of serverSaid ?? []) if (line.trim()) said(line);
  }
}

/** `lab nodevillage`, run by the command line itself: the whole game booted in Node, no browser, no lab server. */
export default {
  summary: '`village --only` without a browser (tools/lab/headless): the whole game booted in Node on `play.html`\'s '
    + 'markup, the engine\'s CPU side on Dawn\'s null device, each frame drawn natively by Bulwark\'s frame server '
    + '(`serve`) and read back as the page reads its canvas; the same checks, readings and rules as `village`, and '
    + 'the run\'s time and heaviest memory by process; `--chrome` runs `village --only` in Chrome too, weighed '
    + 'alike, and holds the two runs\' readings line for line',
  help: 'the village\'s checks named, run in Node and drawn natively: their readings, time and memory',
  options: {
    only: {
      kind: 'text',
      usage: 'names',
      help: 'the checks whose names have any of these in them, as `village --only` takes them (needed: the whole '
        + 'suite is `village`\'s)',
    },
    memory: {
      kind: 'text',
      usage: 'frames',
      help: 'what the run holds (Node\'s heap and outside it, the wasm, the null device) said every so many frames, '
        + 'and how each part grew over the run: what a long run that dies leaks',
    },
    census: {
      kind: 'number',
      usage: 'n',
      help: 'the sweep\'s n-th stand alone broken down by place, as `village --census` takes it',
    },
    canary: { kind: 'switch', help: 'a fault planted for each check, as `village --canary`: all must be found' },
    chrome: {
      kind: 'switch',
      help: 'run `village --only` in Chrome after it (no lab server up), weigh it alike and compare readings',
    },
  },
  async run(options) {
    if (!options.only) {
      console.log('lab: nodevillage needs --only: the checks to run (the whole suite is `lab village`\'s)');
      return 1;
    }
    // (imported as it runs: the command line reads every command's module on each run)
    const { watchTree } = await import('../processMemory.mjs');
    const { weightLines, chromeRun, readingsCompared, realNow } = await import('../../headless/againstChrome.mjs');
    const said = (line) => console.log(`[nodevillage] ${line}`);
    const began = realNow();
    const watch = watchTree(process.pid);
    const report = await villageInNode(options, said);
    const peak = await watch.stop();
    const seconds = (realNow() - began) / 1000;
    const ownLines = report.text.split(/\r?\n/);
    const lines = [...ownLines, ...weightLines('in Node, drawn natively', peak, seconds)];
    if (options.chrome) {
      const args = ['village', '--only', options.only, '--times', ...(options.canary ? ['--canary'] : [])];
      const chrome = await chromeRun(args, watchTree);
      lines.push(...weightLines('in Chrome (the lab\'s command line, its Vite, its browser)', chrome.peak,
        chrome.seconds));
      lines.push(timesSideBySide(ownLines, chrome.output));
      // (Chrome's own verdict is said, not held)
      lines.push(...readingsCompared(readingsOf(ownLines), chromeReadingsOf(chrome.output), chrome));
    }
    console.log(lines.join('\n'));
    for (const problem of report.problems) console.log(`FAILED: ${problem}`);
    return report.problems.length ? 1 : 0;
  },
};
