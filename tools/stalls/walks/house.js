// A house walked into for the first time, as a player does, from the page alone, so any build takes it:
// `--before @tools/stalls/walks/house.js` with `--scenario boot --cold-return --warm-behind` (the hero left in the
// village on both visits). The training skipped, the house's name clicked on the map, the hero walking to its door and
// in, and then a second at a time the frames, the longest gap between two and whether the loading bar shows; last, how
// long after the click the bar came up and went (the boot's end picture shows him inside). It goes to
// `out/read-N.before.json`. A house's villager is built as it's first walked into (`folkComing` in
// `src/game/rooms.ts`, #838): this reads what that entry holds up. Which house: the address's
// `house` (`?house=Homestead`;
// the map's name for it, "Odo's Wares" the merchant's), else the library. `&seconds=40` reads on past the 12 it reads
// otherwise: in the library, till Brother Hollis has put his grown head on (his marks say when it was grown, ready
// and on, or at which quality he kept his light one; #1724: a preview said to be served never showed him in it).
// `&meet=0.315x0.38`: that place in the window clicked once the room shows (its shares across and down: there, Brother
// Hollis at his table), the hero walking to what's there and using it, for the end's picture (his talk, close).
// `&closer=20`: the talk then closed and the wheel turned in so many notches, into the hero's own eyes, where the end's
// picture shows who he met (from over his shoulder the talk's panel hides them).
// `&then=Ember %26 Oak;Odo's Wares`: those houses walked into after it, one after another, each left by its door first:
// what a second villager is waited for, after the first (from play: "I need to wait for each character's head").
// `&views=1`: V pressed so often before the first click (1: over the shoulder, where he's looked at from the door).
// &openMap opens M and clicks as soon as it lies flat. Negative room marks are work during the unfold.
// &batches=10 requires ten different worker results, with no local recipe fallback.
// &pipelineCallers records WebGPU request stacks during the first walk. Use separate runs for timings.
// Last come the shaders compiled from the click on, each with how long it took.
(async () => {
  const asked = new URLSearchParams(location.search);
  const HOUSE = asked.get('house') ?? 'Library';
  const SECONDS_READ = Number(asked.get('seconds') ?? (HOUSE === 'Highwarden' ? 30 : 12));
  const MEET = asked.get('meet')?.split('x').map(Number);
  const CLOSER = Number(asked.get('closer') ?? 0);
  const VIEWS = Number(asked.get('views') ?? 0);
  const THEN = asked.get('then')?.split(';') ?? [];
  /** how long he steps back to a house's door (S, from above), E is held there to leave it, and what follows till he
   *  stands in the village (ms) */
  const LEAVE_MS = { back: 600, held: 1300, out: 1500 };
  /** the longest his walk to another house's door may take (ms), and how long he's then in it */
  const NEXT_MS = { walk: 30000, inside: 5000 };
  /** how long the room is let settle before the click, the hero walks to what's clicked, and E is held (ms) */
  const MEET_MS = { settle: 1500, walk: 5000, key: 90 };
  const POLL_MS = 50;
  /** the shortest compile that's listed (ms) */
  const COMPILE_MS = 100;
  const log = [];
  const wait = (ms) => new Promise((done) => setTimeout(done, ms));
  const holdKey = async (key, ms) => {
    const how = { key, code: `Key${key.toUpperCase()}`, bubbles: true };
    window.dispatchEvent(new KeyboardEvent('keydown', how));
    await wait(ms);
    window.dispatchEvent(new KeyboardEvent('keyup', how));
  };
  const shown = (selector) => Boolean(document.querySelector(selector)?.checkVisibility());

  document.querySelector('.tr-skip')?.click();
  await wait(250);
  const nameOf = (house) => document.querySelector(`.vm-name[aria-label="${house}: go in"]`)
    ?? [...document.querySelectorAll('.vm-name[data-use="enter"]')].find((item) => item.textContent === house);
  const unnamed = [HOUSE, ...THEN].find((house) => !nameOf(house));
  if (unnamed) return [`the map names no house "${unnamed}" (a beta's is there once it's switched on: castleOn)`];

  for (let press = 0; press < VIEWS; press++) {
    await holdKey('v', POLL_MS);
    await wait(MEET_MS.settle);
  }

  const unfolding = performance.now();
  if (asked.has('openMap')) {
    await holdKey('m', POLL_MS);
    while (!document.querySelector('#vmap.open.flat')) {
      if (performance.now() - unfolding > 10000) throw new Error('Village map never opened');
      await wait(POLL_MS);
    }
    log.push('Map unfolded in ' + ((performance.now() - unfolding) / 1000).toFixed(2) + ' s');
  }

  let frames = 0;
  let longest = 0;
  let last = performance.now();
  const gaps = [];
  const onFrame = (now) => {
    if (now > last) gaps.push({ end: now, ms: now - last });
    frames++;
    longest = Math.max(longest, now - last);
    last = now;
    frameId = requestAnimationFrame(onFrame);
  };
  let frameId = requestAnimationFrame(onFrame);

  let clicked = performance.now();
  const since = () => ((performance.now() - clicked) / 1000).toFixed(2);
  let barUp = null;
  let barDown = null;
  const meet = async ([across, down]) => {
    await wait(MEET_MS.settle);
    const at = { clientX: across * innerWidth, clientY: down * innerHeight,
      button: 0, bubbles: true, cancelable: true };
    const canvas = document.elementFromPoint(at.clientX, at.clientY);
    for (const type of ['pointermove', 'mousemove', 'pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']) {
      const Kind = type.startsWith('pointer') ? PointerEvent : MouseEvent;
      canvas.dispatchEvent(new Kind(type, { ...at, buttons: type.endsWith('down') ? 1 : 0, pointerId: 1 }));
      await wait(30);
    }
    await wait(MEET_MS.walk);
    // (E beside it: the click's own talk may be over by the end's picture)
    const how = { key: 'e', code: 'KeyE', bubbles: true };
    window.dispatchEvent(new KeyboardEvent('keydown', how));
    await wait(MEET_MS.key);
    window.dispatchEvent(new KeyboardEvent('keyup', how));
    log.push(`${since()} s: met, and E pressed beside it`);
    if (CLOSER) {
      const shut = { key: 'Escape', code: 'Escape', bubbles: true };
      window.dispatchEvent(new KeyboardEvent('keydown', shut));
      window.dispatchEvent(new KeyboardEvent('keyup', shut));
      await wait(MEET_MS.settle);
    }
    for (let notch = 0; notch < CLOSER; notch++) {
      const turned = new WheelEvent('wheel', { deltaY: -100, bubbles: true, cancelable: true });
      document.querySelector('canvas').dispatchEvent(turned);
      await wait(30);
    }
  };
  const roomShown = () => performance.getEntriesByType('mark')
    .some((mark) => mark.startTime > clicked && /^room .*: shown$/.test(mark.name));
  let meeting = false;
  const watch = setInterval(() => {
    const bar = shown('#readying');
    if (bar && barUp === null) barUp = since();
    if (!bar && barUp !== null && barDown === null) barDown = since();
    // (by the room's own mark: a room ready as it's walked into shows no bar)
    if (MEET && !meeting && roomShown()) {
      meeting = true;
      void meet(MEET);
    }
  }, POLL_MS);
  // Attribute long frames without enabling a full Chrome trace. A long gap with
  // little script time needs a different fix from one spent in a builder.
  const slow = [];
  const observer = globalThis.PerformanceObserver?.supportedEntryTypes?.includes('long-animation-frame')
    ? new PerformanceObserver((list) => slow.push(...list.getEntries())) : null;
  observer?.observe({ type: 'long-animation-frame' });
  const plantingPending = () => {
    const marks = performance.getEntriesByType('mark').filter((mark) => mark.startTime >= clicked);
    return marks.some((mark) => mark.name === 'room castle: garden planting queued')
      && !marks.some((mark) => mark.name === 'room castle: garden planting ready');
  };
  // Optional caller trace for shader bursts that stall the compositor with very little JS.
  const gpu = asked.has('pipelineCallers') && globalThis.GPUDevice?.prototype;
  const create = gpu?.createRenderPipelineAsync;
  const depth = Error.stackTraceLimit;
  if (create) gpu.createRenderPipelineAsync = function (descriptor) {
    try {
      Error.stackTraceLimit = 55;
      const stack = new Error().stack?.split('\n').filter(line => line.includes('.js:')
        && !line.includes('/bulwark-')).slice(0, 26);
      log.push(since() + ' s: requested ' + descriptor.vertex.entryPoint + ' ' + stack?.join(' '));
    } finally { Error.stackTraceLimit = depth; }
    return create.call(this, descriptor);
  };
  try {
    nameOf(HOUSE).click();
    for (let second = 0; second < SECONDS_READ; second++) {
      await wait(1000);
      log.push(`${since()} s: ${frames} frames, the longest ${longest.toFixed(0)} ms, loading bar ${shown(
        '#readying')}`);
      frames = 0;
      longest = 0;
      if (!asked.has('seconds') && second >= 11 && barDown !== null && !plantingPending() && houseSettled()) break;
    }
  } finally {
    if (create) gpu.createRenderPipelineAsync = create;
  }
  function houseSettled() {
    const marks = performance.getEntriesByType('mark').filter(m => m.startTime > clicked);
    return marks.every(m => {
      if (/^room .*: shown$/.test(m.name)) return last >= m.startTime + 4000;
      if (m.name === 'room castle: garden planting ready') return last >= m.startTime + 2000;
      return true;
    });
  }
  if (!asked.has('seconds') && plantingPending()) throw new Error('Highwarden planting never finished');
  // (the game's own marks of its rooms' openings, src/world/roomMarks.ts, each from the click)
  const said = (house) => {
    // Count by frame end, independent of which side of the transition the one-second poll lands on.
    const report = (phase, start, end) => {
      const times = gaps.filter(g => g.end > start && g.end <= end).map(g => g.ms).sort((a, b) => a - b);
      if (!times.length) return;
      const p95 = times[Math.ceil(times.length * 0.95) - 1];
      log.push(`${house} ${phase}: ${(end
        - start).toFixed(0)} ms, ${times.length} frames, p95 ${p95.toFixed(0)} ms, max ${times.at(-1).toFixed(
          0)} ms, >100 ms ${times.filter(t => t > 100).length}, >=20 ms ${times.filter(t => t >= 20).length}`);
    };
    const shownAt = performance.getEntriesByType('mark')
      .find(m => m.startTime > clicked && /^room .*: shown$/.test(m.name))?.startTime;
    if (barUp !== null && barDown !== null) report('bar', clicked + barUp * 1000, clicked + barDown * 1000);
    if (shownAt) {
      report('entry', clicked, shownAt);
      if (last >= shownAt + 2000) report('arrival', shownAt, shownAt + 2000);
      // A room can start drawing under the full bar. Retain the original
      // arrival measurement as well as the frames after the bar disappears.
      if (barDown !== null) {
        const ready = Math.max(shownAt, clicked + barDown * 1000);
        if (last >= ready + 2000) report('after bar', ready, ready + 2000);
      }
      // A control for missed frames after the same view has finished planting.
      if (last >= shownAt + 4000 && !plantingPending() && houseSettled()) report('settled', last - 2000, last);
    }
    log.push(`${house}'s loading bar: up at ${barUp ?? 'never'} s, down at ${barDown ?? 'never'} s after the click`);
    for (const mark of performance.getEntriesByType('mark')) {
      const start = asked.has('openMap') && house === HOUSE ? unfolding : clicked;
      if (!mark.name.startsWith('room ') || mark.startTime < start) continue;
      log.push(`${((mark.startTime - clicked) / 1000).toFixed(2)} s: ${mark.name}`);
    }
  };
  said(HOUSE);
  const first = clicked;
  for (const house of THEN) {
    await holdKey('s', LEAVE_MS.back);
    await holdKey('e', LEAVE_MS.held);
    await wait(LEAVE_MS.out);
    clicked = performance.now();
    barUp = barDown = null;
    nameOf(house).click();
    const till = clicked + NEXT_MS.walk;
    while (!roomShown() && performance.now() < till) await wait(POLL_MS);
    await wait(NEXT_MS.inside);
    said(house);
  }
  clearInterval(watch);
  cancelAnimationFrame(frameId);
  observer?.disconnect();
  for (const frame of slow.sort((a, b) => b.duration - a.duration).slice(0, 8)) {
    const scripts = frame.scripts.slice().sort((a, b) => b.duration - a.duration).slice(0, 3).map((s) =>
      `${s.duration.toFixed(0)} ms ${s.invoker} ${s.sourceFunctionName} ${s.sourceURL.split('/').pop()}@${
        s.sourceCharPosition}`);
    log.push(`${((frame.startTime - first)
      / 1000).toFixed(2)} s: long frame ${frame.duration.toFixed(0)} ms, ${scripts.join(', ') || 'no long script'}`);
  }
  clicked = first;
  // (what was compiled meanwhile and took a while, src/engine/pipelinesAside.ts: a thing isn't drawn before it's done)
  for (const { name: made, startTime, duration } of performance.getEntriesByType('measure')) {
    if (!made.startsWith('pipeline ') || startTime + duration < clicked || duration < COMPILE_MS) continue;
    log.push(`${((startTime - clicked) / 1000).toFixed(2)} s: ${duration.toFixed(0)} ms, ${made}`);
  }
  // (what the folk's heads waited on: their module fetched and compiled, the shared head opened, their shaders)
  for (const { name: mark, startTime, detail } of performance.getEntriesByType('mark')) {
    if (!mark.startsWith('people ')) continue;
    const parts = detail ? Object.entries(detail).map(([what, ms]) => `${what} ${ms.toFixed(0)} ms`).join(', ') : '';
    log.push(`${((startTime - clicked) / 1000).toFixed(2)} s: ${mark}${parts && ', '}${parts}`);
  }
  if (HOUSE === 'Highwarden' && !log.some((line) => line.includes('room castle: compiled'))) {
    throw new Error(`Highwarden never finished opening: ${log.join(', ')}`);
  }
  if (HOUSE === 'Highwarden' && asked.has('batches')) {
    const results = log.map(line => line.match(/room castle: (\w+) (cached|generated|fallback)$/)).filter(Boolean);
    if (new Set(results.map(m => m[1])).size !== Number(asked.get('batches'))
      || results.some(m => m[2] === 'fallback')) {
      throw new Error('Unexpected castle batches: ' + results.map(m => m[0]).join(', '));
    }
  }
  return log;
})()
