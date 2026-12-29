// `lab villagetour --load`: what the village tour costs a player, on the shipping build and a real clock. How long from
// asking for it to its first moving frame (a returning player's cold and warm, a first visit's after the hero is
// chosen), step by step from the marks game/tour.ts and the rooms leave, then this machine's CPU and GPU through the
// flight against the same page standing in the village. Nothing else may run meanwhile (`.tmp/perf.lock`).

import { spawn, execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { DEVICES, screenPlaying } from './devices.mjs';

const root = process.cwd();
const dist = join(root, 'tools/lab/out/tourload/dist');
const vite = join(root, 'node_modules/vite/bin/vite.js');

/** The build as a PR preview's (`?tour=1` works in it), served as it ships. TOUR_TREE=<folder> builds another
 *  tree's source (the version before a change, checked out there), to read it by the same timer. */
async function served() {
  const tree = process.env.TOUR_TREE ?? root;
  const env = { ...process.env, BUILD_PREVIEW: '1' };
  // (TOUR_UNMINIFIED=1 keeps the functions' names in the long frames' report; times then are no record)
  const names = process.env.TOUR_UNMINIFIED ? ['--minify', 'false'] : [];
  execFileSync(process.execPath, [vite, 'build', '--outDir', dist, '--emptyOutDir', '--logLevel', 'error', ...names],
    { env, cwd: tree, stdio: 'inherit' });
  const { preview } = await import('vite');
  const server = await preview({ root: tree, build: { outDir: dist }, preview: { port: 0, host: '127.0.0.1' },
    logLevel: 'silent' });
  const { port } = server.httpServer.address();
  return { url: `http://127.0.0.1:${port}/play.html`,
    close: () => new Promise((done) => server.httpServer.close(done)) };
}

/** The GPU's use by one process (`pid`, the browser's GPU process), by Windows' own counters, so another job's
 *  drawing isn't counted: its busiest engine's mean percent while `of` runs, then the whole GPU's (the driver's), and
 *  the whole machine's processor (what a task manager shows). */
async function ownGpuUse(pid, of) {
  const script = `while($true){$s=(Get-Counter '\\GPU Engine(pid_${
    pid}_*)\\Utilization Percentage','\\Processor(_Total)\\% Processor Time' `
    + `-ErrorAction SilentlyContinue).CounterSamples; $g=$s | Where-Object Path -like '*gpu engine*'; `
    + `$p=$s | Where-Object Path -like '*processor time*'; `
    + `"$(($g | Measure-Object CookedValue -Maximum).Maximum);$($p.CookedValue)"}`;
  const reads = [];
  const counter = spawn('powershell', ['-NoProfile', '-Command', script]);
  counter.on('error', () => {});
  counter.stdout.on('data', (text) => reads.push(...String(text).split(/\r?\n/).filter(Boolean)
    .map((line) => line.split(';').map((n) => Number(n.replace(',', '.'))))));
  let whole;
  try { whole = await gpuUse(of); } finally { counter.kill(); }
  const mean = (at) => (reads.length ? reads.reduce((a, r) => a + r[at], 0) / reads.length : NaN);
  return { own: mean(0), whole, machine: mean(1) };
}

/** The GPU's use, sampled by the driver while `of` runs (percent; NaN with no NVIDIA driver). */
async function gpuUse(of) {
  const reads = [];
  const smi = spawn('nvidia-smi', ['--query-gpu=utilization.gpu', '--format=csv,noheader,nounits', '-lms', '250']);
  smi.on('error', () => {});
  smi.stdout.on('data', (text) => reads.push(...String(text).split(/\r?\n/).filter(Boolean).map(Number)));
  try { await of(); } finally { smi.kill(); }
  return reads.length ? reads.reduce((a, b) => a + b, 0) / reads.length : NaN;
}

/** Each browser process's CPU time so far (s), by its kind. */
async function cpuTimes(session) {
  const { processInfo } = await session.send('SystemInfo.getProcessInfo');
  return processInfo;
}

/** The frames, this machine's CPU (cores' worth) and its GPU through `of`. */
async function cost(browser, page, of) {
  const session = await browser.newBrowserCDPSession();
  await page.evaluate(() => {
    const frames = [];
    let last = performance.now();
    window.__frames = frames;
    const tick = () => {
      const now = performance.now();
      frames.push(now - last);
      last = now;
      if (window.__frames === frames) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  const before = await cpuTimes(session);
  const from = Date.now();
  const gpu = await ownGpuUse(before.find((p) => p.type === 'GPU')?.id ?? 0, of);
  const seconds = (Date.now() - from) / 1000;
  const after = await cpuTimes(session);
  const frames = await page.evaluate(() => { const f = window.__frames;
    window.__frames = null;
    return f; });
  await session.detach();
  const by = {};
  for (const p of after) {
    const was = before.find((b) => b.id === p.id)?.cpuTime ?? 0;
    const kind = p.type === 'renderer' || p.type === 'GPU' ? p.type : 'other';
    by[kind] = (by[kind] ?? 0) + (p.cpuTime - was) / seconds;
  }
  frames.sort((a, b) => a - b);
  return { seconds, gpu, cpu: by, fps: frames.length / seconds, p95: frames[Math.floor(frames.length * 0.95)],
    worst: frames.at(-1), slow: frames.filter((ms) => ms > 50).length };
}

const costLine = (name,
  c) => `${name}: GPU ${c.gpu.own.toFixed(0)}% (the whole GPU ${c.gpu.whole.toFixed(0)}%), machine CPU ${
    c.gpu.machine.toFixed(0)}%, CPU page ${(c.cpu.renderer ?? 0).toFixed(2)} + `
  + `GPU process ${(c.cpu.GPU ?? 0).toFixed(2)} + other ${(c.cpu.other ?? 0).toFixed(2)} cores, `
  + `${c.fps.toFixed(0)} fps, frame p95 ${c.p95.toFixed(1)} ms, worst ${c.worst.toFixed(0)} ms, ${c.slow} over 50 ms`;

/** Waits for the tour to move, pressing Start where the browser holds the voice back. */
async function firstMove(page) {
  const flying = () => performance.getEntriesByName('tour: flying').length;
  for (const until = Date.now() + 60_000; Date.now() < until;) {
    if (await page.evaluate(flying)) return;
    if (await page.locator('.tour-play:not(.hidden)').count()) await page.keyboard.press('Enter');
    await page.waitForTimeout(100);
  }
  throw new Error('the tour never moved');
}

/** The marks of the last load: each step's time from asking (ms), and the long tasks in the wait. */
async function breakdown(page, name) {
  const read = await page.evaluate(() => {
    const marks = performance.getEntriesByType('mark').map((m) => ({ name: m.name, at: m.startTime }));
    return { marks, long: window.__long };
  });
  const asked = read.marks.find((m) => m.name === 'tour: asked')?.at;
  const flying = read.marks.find((m) => m.name === 'tour: flying')?.at;
  if (asked === undefined || flying === undefined) throw new Error('no tour marks: ' + name);
  const lines = [`${name}: asked at ${(asked / 1000).toFixed(2)} s of the page, moving ${((flying - asked)
    / 1000).toFixed(2)} s later`];
  for (const m of read.marks) {
    if (m.at < asked - 1 || m.at > flying + 1 || m.name === 'tour: asked') continue;
    lines.push(`    ${(m.at - asked).toFixed(0).padStart(6)} ms  ${m.name}`);
  }
  const waited = read.long.filter((t) => t.at + t.ms > asked && t.at < flying);
  lines.push(`    long tasks in the wait: ${waited.length}, ${waited.reduce((a, t) => a + t.ms,
    0).toFixed(0)} ms in all, `
    + `the longest ${Math.max(0, ...waited.map((t) => t.ms)).toFixed(0)} ms`);
  for (const t of waited) lines.push(`      ${(t.at
    - asked).toFixed(0).padStart(6)} ms  ${t.ms.toFixed(0)} ms: ${t.by}`);
  return lines.join('\n');
}

/** With TOUR_PROFILE=1: the page's own thread sampled through `of`, and the functions each long busy stretch was
 *  in (TOUR_UNMINIFIED=1 names them). */
async function profiled(page, of) {
  if (!process.env.TOUR_PROFILE) {
    await of();
    return [];
  }
  const session = await page.context().newCDPSession(page);
  await session.send('Profiler.enable');
  await session.send('Profiler.setSamplingInterval', { interval: 500 });
  await session.send('Profiler.start');
  await of();
  const { profile } = await session.send('Profiler.stop');
  await session.detach();
  return busyStretches(profile);
}

function busyStretches(profile) {
  const nodes = new Map(profile.nodes.map((n) => [n.id, n]));
  const parent = new Map();
  for (const n of profile.nodes) for (const c of n.children ?? []) parent.set(c, n.id);
  const stretches = [];
  let now = profile.startTime, run = null;
  profile.samples.forEach((id, i) => {
    now += profile.timeDeltas[i];
    const idle = ['(idle)', '(program)'].includes(nodes.get(id).callFrame.functionName);
    if (idle) {
      run = null;
      return;
    }
    if (!run) stretches.push(run = { from: now, to: now, ids: [] });
    run.to = now;
    run.ids.push(id);
  });
  return stretches.filter((r) => r.to - r.from > Number(process.env.TOUR_STRETCH ?? 80) * 1000).map((r) => {
    const counts = new Map();
    for (let id of r.ids) {
      const seen = new Set();
      for (; id; id = parent.get(id)) {
        const c = nodes.get(id).callFrame;
        const name = `${c.functionName || '(anonymous)'} ${c.url.split('/').pop()}:${c.lineNumber}`;
        if (!seen.has(name)) counts.set(name, (counts.get(name) ?? 0) + 1);
        seen.add(name);
      }
    }
    const top = [...counts].sort((a, b) => b[1] - a[1]).slice(0, 28)
      .map(([name, n]) => `        ${Math.round(n / r.ids.length * 100)}% ${name}`);
    return `      stretch of ${Math.round((r.to - r.from) / 1000)} ms\n${top.join('\n')}`;
  });
}

/** The long frames of the flight, each at the tour's time it began. */
async function hitches(page) {
  const read = await page.evaluate(() => ({ long: window.__long,
    flying: performance.getEntriesByName('tour: flying')[0]?.startTime,
    marks: performance.getEntriesByType('mark').map((m) => ({ name: m.name, at: m.startTime })) }));
  const flown = read.long.filter((t) => t.at > read.flying);
  const when = (at) => ((at - read.flying) / 1000).toFixed(2);
  const stops = read.marks.filter((m) => / ready$|^tour: hall built|^tour: held/.test(m.name)
    && m.name.startsWith('tour: '));
  return [...stops.map((m) => `    ready by ${when(m.at)} s of the flight: ${m.name.slice(6)}`),
    ...flown.map((t) => `    long frame at ${when(t.at)} s: ${t.ms.toFixed(0)} ms: ${t.by}`)].join('\n');
}

async function watched(context) {
  const { noCapture } = await import('./browser.mjs');
  await context.addInitScript(noCapture);
  await context.addInitScript(() => {
    window.__long = [];
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) {
        const script = [...e.scripts].sort((a, b) => b.duration - a.duration)[0];
        window.__long.push({ at: e.startTime, ms: e.duration, blocking: e.blockingDuration,
          by: script ? `${script.sourceFunctionName
            || script.invoker} ${script.sourceURL.split('/').pop()}@${script.sourceCharPosition} ${Math.round(
              script.duration)} ms` : 'no script' });
      }
    }).observe({ type: 'long-animation-frame', buffered: true });
  });
}

/** TOUR_UNCAPPED=1 is a display with no frame rate cap (as a very high refresh rate is): a browser of its own. */
async function uncapped(browser) {
  if (!process.env.TOUR_UNCAPPED) return browser;
  const { chromium } = await import('playwright-core');
  const { gpuArgs, lowerProcesses } = await import('./browser.mjs');
  const args = [...gpuArgs(), '--disable-frame-rate-limit', '--disable-gpu-vsync'];
  let own;
  // (the lab's own order of browsers: whichever this machine has)
  for (const channel of ['chromium', 'msedge', 'chrome']) {
    own ??= await chromium.launch({ headless: true, channel, args }).catch(() => undefined);
  }
  await lowerProcesses(own);
  return own;
}

/** A returning player's tour: the wait, the flight (which builds as it flies), a flight with everything built before it
 *  left (`&tourbuilt`, so the flight's own cost reads apart from the building's), then the village standing. */
async function returning(browser, page, url) {
  const lines = [];
  for (const [name, query] of [['Returning, building as it flies', '?tour=1'], ['Returning, all built first',
    '?tour=1&tourbuilt']]) {
    await page.goto(url + query, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => performance.getEntriesByName('tour: asked').length, null,
      { timeout: 90_000, polling: 50 });
    const wait = await cost(browser, page, () => firstMove(page));
    // (TOUR_PROFILE=<seconds into the flight> samples the page's thread through the five seconds from there)
    if (process.env.TOUR_PROFILE && query === '?tour=1') {
      await page.waitForTimeout(Number(process.env.TOUR_PROFILE) * 1000);
      lines.push(...await profiled(page, () => page.waitForTimeout(5000)));
      lines.push(await breakdown(page, name));
      return lines;
    }
    lines.push(await breakdown(page, name), costLine('    the wait', wait));
    // (a flight that waits for a stop is pictured, its loading bar over the held view)
    const held = process.env.TOUR_SLOW_CPU && page.waitForFunction(
      () => document.querySelector('body.tour') && document.querySelector('#readying.on'),
      null, { timeout: 80_000, polling: 50 }).then(async () => {
      await page.screenshot({ path: join(root, 'tools/lab/out/tourload/held.png') });
      lines.push('a held flight is pictured in tools/lab/out/tourload/held.png');
    }).catch(() => {});
    const flight = await cost(browser, page,
      () => page.waitForSelector('body.tour', { state: 'detached', timeout: 90_000 }).catch(async (error) => {
        throw new Error(error.message + '\n' + await hitches(page));
      }));
    lines.push(costLine('    flight', flight), await hitches(page));
    await held;
  }
  await page.waitForTimeout(3000);
  lines.push(costLine('Village, standing', await cost(browser, page, () => page.waitForTimeout(12_000))));
  return lines;
}

/** Measure the cost of loading the tour on the selected device. */
export async function tourLoad(labBrowser, { device, first }) {
  const browser = await uncapped(labBrowser);
  const played = device ? DEVICES[device] : null;
  if (device && !played) throw new Error('unknown device ' + device);
  // (TOUR_SCREEN=2560x1440@1 and TOUR_QUALITY=high play another player's display and setting; TOUR_RUNS=3 flies
  // that often)
  const set = /^(\d+)x(\d+)@([\d.]+)$/.exec(process.env.TOUR_SCREEN ?? '');
  const screen = played ? screenPlaying(played)
    : set ? { width: Number(set[1]), height: Number(set[2]), ratio: Number(set[3]) } : { width: 1536,
      height: 864, ratio: 1.25 };
  const quality = process.env.TOUR_QUALITY ?? played?.quality;
  const options = { viewport: { width: screen.width, height: screen.height }, deviceScaleFactor: screen.ratio,
    hasTouch: device === 'phone', isMobile: device === 'phone' };
  const server = await served();
  const lines = [`${device ?? 'desktop'}: ${screen.width}x${screen.height} at ${screen.ratio}`];
  const problems = [];
  const cookies = (returning) => [
    ...(returning ? [{ name: 'last-stand-class', value: 'mage', url: server.url }] : []),
    ...(quality ? [{ name: 'last-stand-quality', value: quality, url: server.url }] : []),
  ];
  const open = async (returning) => {
    const context = await browser.newContext(options);
    await watched(context);
    const list = cookies(returning);
    if (list.length) await context.addCookies(list);
    const page = await context.newPage();
    // (TOUR_SLOW_CPU=4 plays the page on a processor four times slower, to see the flight wait for a stop)
    if (process.env.TOUR_SLOW_CPU) {
      const cdp = await context.newCDPSession(page);
      await cdp.send('Emulation.setCPUThrottlingRate', { rate: Number(process.env.TOUR_SLOW_CPU) });
    }
    page.on('pageerror', (error) => problems.push(error.message));
    return { context, page };
  };
  try {
    const { context, page } = await open(true);
    for (let run = 1; run <= Number(process.env.TOUR_RUNS ?? 1); run++) {
      lines.push(`-- run ${run}`, ...await returning(browser, page, server.url));
    }
    await context.close();
    if (first) {
      const visit = await open(false);
      await visit.page.goto(server.url, { waitUntil: 'domcontentloaded' });
      await visit.page.waitForSelector('#heroes:not(.hidden) .hs-choose:not(.cold)', { timeout: 60_000 });
      // (TOUR_LINGER=<ms> is how long the player looks at the heroes: the tour is readied meanwhile)
      const looking = await cost(browser, visit.page,
        () => visit.page.waitForTimeout(Number(process.env.TOUR_LINGER ?? 2000)));
      lines.push(costLine('First visit, looking at the heroes', looking));
      await visit.page.keyboard.press('Enter', { delay: 150 });
      const busy = await profiled(visit.page, () => firstMove(visit.page));
      lines.push(await breakdown(visit.page, 'First visit, after choosing'), ...busy);
      await visit.context.close();
    }
    return { text: lines.join('\n'), problems };
  } finally {
    await server.close();
    if (browser !== labBrowser) await browser.close();
  }
}
