// A co-op room opened as a player opens one, from the page alone, so any build takes it:
// `--read @tools/stalls/walks/coopRoom.js` with `--scenario boot --cold-return --stay --url "this?net=local"`
// (a return's lobby, the other heroes cold until something asks for them, the room on the page's own link, never
// the relay). The training skipped, Play together opened from the map, its Create room page, a name tag typed and
// Open the room pressed; then each frame till the room is open: how long the loading bar stood, its words, the
// frames and the longest gap, and how long after that the heroes' warm-up behind the lobby ran on, with the frames
// meanwhile. From play, "creating a co-op room freezes the game for about 10 seconds" (trace X9G1-EVEH: the bar
// "Readying co-op" up 9.9 s, the room waiting for every other hero's playable spare and the hall's heroes). It goes
// to `out/read-N.json`.
(async () => {
  /** how long the hero may take to walk to the campfire (ms) */
  const DIALOG_MOST_MS = 120000;
  const MAP_MOST_MS = 10000;
  const POLL_MS = 250;
  /** how long the room may take to open from the press (ms) */
  const ROOM_MOST_MS = 60000;
  /** how long the lobby is watched after the room opens, the heroes' warm-up running on behind it (ms) */
  const AFTER_MS = 12000;
  /** a frame gap this long or longer is counted as held (ms) */
  const HELD_MS = 50;
  const TAG = 'StallsHost';
  const log = [];
  const wait = (ms) => new Promise((done) => setTimeout(done, ms));
  const shown = (selector) => Boolean(document.querySelector(selector)?.checkVisibility());
  const seconds = (ms) => (ms / 1000).toFixed(2);

  /** `test` true within `most` ms: whether it was */
  const until = async (test, most) => {
    for (let waited = 0; !test() && waited < most; waited += POLL_MS) await wait(POLL_MS);
    return test();
  };
  /** The key pressed and let go on the page, as the game hears it (the map's M). */
  const tap = (key, code) => {
    for (const type of ['keydown', 'keyup'])
      window.dispatchEvent(new KeyboardEvent(type, { key, code, bubbles: true }));
  };
  /** `value` typed into the field, as the browser's input sends it. */
  const typeInto = (field, value) => {
    field.focus();
    field.value = value;
    field.dispatchEvent(new Event('input', { bubbles: true }));
    field.blur();
  };

  /** Frames counted from now: the gaps between them, and what the bar said at each. */
  const watchFrames = (from) => {
    const bar = document.getElementById('readying');
    const frames = [];
    let last = performance.now();
    let running = true;
    const onFrame = (now) => {
      if (!running) return;
      const up = bar.classList.contains('on');
      frames.push({ at: now - from, gap: now - last, up, words: up ? bar.querySelector('.rd-sub').textContent : '' });
      last = now;
      requestAnimationFrame(onFrame);
    };
    requestAnimationFrame(onFrame);
    return { frames, stop: () => { running = false; } };
  };
  /** A stretch of frames said in a line: how many, a second's worth, the longest gap and how many held. */
  const stretch = (name, frames) => {
    if (!frames.length) return `${name}: no frames`;
    const span = frames.at(-1).at - frames[0].at + frames[0].gap;
    const longest = Math.max(...frames.map((frame) => frame.gap));
    const held = frames.filter((frame) => frame.gap >= HELD_MS).length;
    const rate = frames.length / Math.max(0.001, span / 1000);
    return `${name}: ${seconds(span)} s, ${frames.length} frames (${rate.toFixed(0)} a second), `
      + `the longest ${longest.toFixed(0)} ms, ${held} of ${HELD_MS} ms or more`;
  };

  if (shown('#wavebadge')) return ['the page is in a run: give --cold-return and --warm-behind, which keep the lobby'];
  const body = document.querySelector('#coop .coop-body');
  if (!body || body.childElementCount) throw new Error('Expected an empty Play together dialog before opening it');
  log.push('Play together empty before opening');
  document.querySelector('.tr-skip')?.click();
  document.querySelector('#perf-ask .pa-later')?.click();
  await wait(POLL_MS);
  tap('m', 'KeyM');
  if (!(await until(() => shown('#vmap.flat:not(.ahead)'), MAP_MOST_MS))) return ['the map never opened'];
  const campfire = document.querySelector('.vm-name[data-use="coop"]');
  if (!campfire) return ['the map names no campfire (data-use="coop")'];
  campfire.click();
  if (!(await until(() => document.getElementById('coop')?.classList.contains('on')
    || shown('#coop .coop-body'), DIALOG_MOST_MS))) {
    return [`Play together never opened in ${DIALOG_MOST_MS} ms`];
  }
  await wait(POLL_MS);
  document.querySelector('#coop .coop-tab-create')?.click();
  if (!(await until(() => Boolean(document.getElementById('btn-coop-host')), MAP_MOST_MS))) {
    return ['the Create room page never showed Open the room'];
  }
  const tag = document.getElementById('coop-tag');
  if (tag && !tag.value) typeInto(tag, TAG);
  await wait(POLL_MS);

  const pressed = performance.now();
  const watched = watchFrames(pressed);
  document.getElementById('btn-coop-host').click();
  const opened = () => /hosting|Room/.test(document.querySelector('#coop .coop-body')?.textContent ?? '')
    && !document.getElementById('readying').classList.contains('on');
  const open = await until(opened, ROOM_MOST_MS);
  const openAt = performance.now() - pressed;
  await wait(AFTER_MS);
  watched.stop();

  const frames = watched.frames;
  const underBar = frames.filter((frame) => frame.up);
  const barDown = underBar.length ? underBar.at(-1).at : 0;
  const after = frames.filter((frame) => frame.at > barDown);
  log.push(open ? `the room open ${seconds(openAt)} s after the press` : `the room never opened in ${ROOM_MOST_MS} ms`);
  log.push(`the loading bar up for ${seconds(barDown)} s, on ${underBar.length} frames`);
  const words = underBar.map((frame) => frame.words).filter((word, i, all) => word !== all[i - 1]);
  log.push(`its words in turn: ${words.join(' / ') || 'none'}`);
  log.push(stretch('under the bar', underBar));
  log.push(stretch(`the lobby ${seconds(AFTER_MS)} s after`, after));
  for (const measure of performance.getEntriesByType('measure')) {
    if (!measure.name.startsWith('warm the heroes')) continue;
    const start = measure.startTime - pressed;
    log.push(`${measure.name}: ${measure.duration.toFixed(0)} ms, from ${seconds(start)} s after the press`);
  }
  for (const mark of performance.getEntriesByType('mark')) {
    if (mark.name.startsWith('hero ready')) log.push(`${mark.name} at ${seconds(mark.startTime - pressed)} s`);
  }
  return log;
})()
