// What runs in the game's page for a measure of its stalls (tools/stalls). Each function is serialized into the page,
// so it can use nothing from here.

/**
 * Records every animation frame's interval (and whether a tooltip was shown in it), every change to the page's HTML
 * and, with the game's perf overlay shown (`--perf`), each new GPU time it reads (ms a frame: its timer queries over
 * the game's draws, the GPU's other work between them with them), from now on, into `window.__stalls`, and marks the
 * trace (`console.timeStamp`) at the moment its clock starts, so the trace's times can be put on it. A scenario marks
 * its phases on it (`markPhase`). The trace's GPU work is the CPU's side of it: the owner's lobby fell to 28 frames a
 * second hovering items as the overlay's GPU time went from 5 ms a frame to 14, our draws the same.
 */
export function startRecording(mark) {
  const record = { start: performance.now(), frames: [], changes: [], phases: [], gpu: [] };
  window.__stalls = record;
  console.timeStamp(mark);
  let last = record.start;
  const tooltip = document.getElementById('tooltip');
  const gpuShown = document.querySelector('#perf [data-p="gpu"]');
  let gpuSaid = '';
  const readGpu = (now) => {
    const said = gpuShown?.textContent ?? '';
    if (said === gpuSaid) return;
    gpuSaid = said;
    const ms = Number.parseFloat(said);
    if (Number.isFinite(ms)) record.gpu.push({ at: now, ms });
  };
  const tick = (now) => {
    const tip = Boolean(tooltip && !tooltip.classList.contains('hidden'));
    record.frames.push({ at: now, ms: now - last, tip });
    readGpu(now);
    last = now;
    if (!record.stopped) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  const label = (node) => {
    const element = node.nodeType === 1 ? node : node.parentElement;
    if (!element) return '?';
    const id = element.id ? `#${element.id}` : '';
    const classes = typeof element.className === 'string' && element.className
      ? `.${element.className.trim().split(/\s+/).join('.')}`
      : '';
    return `${element.tagName.toLowerCase()}${id}${classes}`;
  };
  record.observer = new MutationObserver((mutations) => {
    const at = performance.now();
    for (const mutation of mutations) {
      const what = mutation.type === 'attributes' ? `attr ${mutation.attributeName}` : mutation.type;
      record.changes.push({ at, what, where: label(mutation.target) });
    }
  });
  record.observer.observe(document.body, { subtree: true, childList: true, attributes: true, characterData: true });
}

/** Puts `css` on the page in a stylesheet of its own, in place of the one put there before (a variant's, while the
 *  page runs: `--rounds`). */
export function useStyle(css) {
  const id = 'stalls-variant';
  let style = document.getElementById(id);
  if (!style) {
    style = document.createElement('style');
    style.id = id;
    document.head.append(style);
  }
  style.textContent = css;
}

/** Marks the start of a scenario's phase `name` on the recording (its frames are summed up apart). */
export function markPhase(name) {
  window.__stalls.phases.push({ name, at: performance.now() });
}

/** Stops the recording and returns it (the times are the page's, ms), marking the trace again at its end
 *  (`${mark}:end`): a trace that filled Chrome's buffer lost its start, and the mark with it (`--passes`). */
export function stopRecording(mark) {
  const record = window.__stalls;
  record.stopped = true;
  record.observer.disconnect();
  record.end = performance.now();
  console.timeStamp(`${mark}:end`);
  const { start, end, frames, changes, phases, gpu } = record;
  return { start, end, frames, changes, phases, gpu };
}

/**
 * Records a boot from the document's start (an init script, run on every load): every animation frame's interval
 * (the loading screen's: a long one is the page held up), the long tasks, and the boot's steps as phases. A step
 * is what the loading screen shows: its label (`ui/loading.ts` `loadingStep`; the page's own, `Loading…`, while
 * the scripts are fetched and run), the loop starting after the last covered draws (`loadingDone`),
 *  the logo blown away,
 * and the lobby revealed. Read from the page as it's drawn, a build without marks of its own (production) is timed
 * alike. Marks the trace as `startRecording` does. How the loading screen left: the logo blown away or a plain fade,
 * and the device's marks of a slow exit before the boot (`ui/logoWind.ts`: the slow launches in a row it counts,
 * and the switch a build before it set on one). `stallBlow` (ms) holds the page up once in the blow's first frames,
 * as a stall in them on a fast machine (the GPU busy elsewhere): its watchdog must not take it for a slow device.
 * `stallLobby` (ms) holds up each of the lobby's frames in the second after its reveal, the canary of its frames a
 * second (`analyze.mjs` `lobbyRateOf`). When the loading screen was gone (`goneAt`: the film's end, `film.mjs`), and
 * `blinkExit` times the loading screen hidden for a frame as it leaves, every `blinkFrames` frames from the reveal
 * while it's on the page, each blink's time kept (`blinks`): the canary of the film's flickers.
 */
export function bootRecording({ mark, stallBlow, stallLobby, blinkExit, blinkFrames, plantGpuWait }) {
  const record = { start: performance.now(), frames: [], phases: [{ name: 'the document fetched', at: 0 }] };
  // (the page's clock on the wall's, ms: the film's frames are timed by the wall's, `film.mjs`)
  record.origin = performance.timeOrigin;
  record.longTasks = [];
  record.blinks = [];
  record.marks = () => {
    try {
      const slow = Number(localStorage.getItem('last-stand.logo-wind-slow')) || 0;
      return { slow, off: localStorage.getItem('last-stand.logo-wind-off') === '1' };
    } catch {
      return { slow: 0, off: false };
    }
  };
  record.marksBefore = record.marks();
  const holdUp = (ms) => {
    const until = performance.now() + ms;
    while (performance.now() < until) {
      // (held up)
    }
  };
  const stall = () => holdUp(stallBlow);
  const blink = (loading) => {
    let frames = 0;
    const tick = () => {
      if (!loading.isConnected) return;
      frames++;
      const hidden = frames % blinkFrames === 0 && record.blinks.length < blinkExit;
      loading.style.visibility = hidden ? 'hidden' : '';
      if (hidden) record.blinks.push(performance.now());
      if (hidden || record.blinks.length < blinkExit) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  };
  // (each frame of the lobby's first second held up: the second, 1000 ms, as `analyze.mjs` counts the lobby's)
  const holdLobby = (from) => {
    const frame = (now) => {
      holdUp(stallLobby);
      if (now - from < 1000) requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  };
  window.__stalls = record;
  console.timeStamp(mark);
  // (the canary of the budget of waits on the GPU's process, `--plant-gpu-wait`: a pixel read back from a context
  // of its own over and over, each read a round trip the main thread waits out)
  const waitOnGpu = (ms) => {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return;
    const pixel = new Uint8Array(4);
    const until = performance.now() + ms;
    while (performance.now() < until) gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
  };
  // (each once: a phase pushed by a step of the run's own, the hero chosen, isn't taken back by the loading screen's)
  const phase = (name) => {
    if (record.phases.some((each) => each.name === name)) return;
    record.phases.push({ name, at: performance.now() });
    if (plantGpuWait && name === 'Forging the arena') waitOnGpu(plantGpuWait);
  };
  let last = record.start;
  // A replacement can start behind a compositor frame that requestAnimationFrame never saw. Watch one
  // of the two synchronised halves so each cancelled glide counts once.
  const glides = record.glides = { started: 0, cancelled: 0 };
  const watchGlide = (event) => {
    if (event.propertyName !== 'transform' || !event.target.matches('#loading .ld-side:first-child .ld-fill')) return;
    if (event.type === 'transitionrun') glides.started++;
    else glides.cancelled++;
  };
  document.addEventListener('transitionrun', watchGlide);
  document.addEventListener('transitioncancel', watchGlide);
  // The loading bar's share as drawn on the page's own frames.
  const barShare = () => {
    // The full bar's light disappears when the crystal sparks. That flash is timed separately.
    const fill = document.querySelector('#loading:not(.charged, .blowing) .ld-fill');
    if (!fill) return null;
    // The light translates from -100% of its own travel to zero. Its scale
    // stays at one throughout, even while the bar is empty.
    const style = getComputedStyle(fill);
    const width = parseFloat(style.width);
    if (!width || style.transform === 'none') return null;
    return 1 + new DOMMatrixReadOnly(style.transform).m41 / width;
  };
  // The fight's loading bar as its page tells the engine to fill it: a build that says how it drew it
  // (`src/ui/readyingDrawn.ts`) is read by its own word instead (`stopBootRecording`).
  record.fightBar = [];
  const readFightBar = (now) => {
    const bar = document.getElementById('readying');
    if (!bar?.classList.contains('on')) return;
    record.fightBar.push({ at: now, bar: Number(bar.style.getPropertyValue('--p')) || 0 });
  };
  const tick = (now) => {
    record.frames.push({ at: now, ms: now - last, tip: false, bar: barShare() });
    readFightBar(now);
    last = now;
    if (!record.stopped) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  const longTasks = new PerformanceObserver((list) => {
    for (const entry of list.getEntries()) record.longTasks.push({ at: entry.startTime, ms: entry.duration });
  });
  longTasks.observe({ type: 'longtask', buffered: true });
  const step = () => {
    const loading = document.getElementById('loading');
    if (!loading) {
      if (record.exit) record.goneAt ??= performance.now();
      return;
    }
    // The crystal can light while the village is still drawing behind the loading screen.
    // Read the spark itself, independent of the bar's target and the start of the game loop.
    if (loading.classList.contains('charged')) record.sparkAt ??= performance.now();
    if (loading.classList.contains('done')) {
      record.exit ??= loading.classList.contains('blowing') ? 'blown' : 'plain';
      if (stallLobby && !record.lobbyHeld) holdLobby(performance.now());
      record.lobbyHeld = true;
      if (blinkExit && !record.blinked) blink(loading);
      record.blinked = true;
      phase('the lobby revealed');
    } else if (loading.classList.contains('blowing')) {
      if (stallBlow && !record.stalled) requestAnimationFrame(() => requestAnimationFrame(stall));
      record.stalled = true;
      phase('the logo blown away');
    }
    else if (loading.classList.contains('settling')
      || (loading.style.getPropertyValue('--p') === '1' && !loading.classList.contains('finishing'))) {
      phase('the loop started, waiting for smooth frames');
    }
    else {
      const label = loading.querySelector('.ld-sub')?.textContent;
      if (label) phase(label);
    }
  };
  record.observer = new MutationObserver((mutations) => {
    step();
    recordUnder(mutations);
  });
  record.observer.observe(document, { subtree: true, childList: true, attributes: true, characterData: true });
  // (a change to the page under the loading screen while it covers it, `under`: what changed on which element, its
  // tag, id and first class; none for the loading screen's own, or the logo's exit's canvas, put on the body hidden
  // till it blows. On the owner's phone the page changed under it flickered it, where desktop Chrome showed nothing)
  const windCanvas = (node) => node.nodeName === 'CANVAS' && node.style?.zIndex === '101';
  const underLoading = (mutation, loading) => {
    const target = mutation.target;
    const element = target.nodeType === 1 ? target : target.parentElement;
    if (!element || loading.contains(element) || windCanvas(element)) return null;
    const moved = [...mutation.addedNodes, ...mutation.removedNodes];
    if (moved.length && moved.every(windCanvas)) return null;
    const id = element.id ? `#${element.id}` : '';
    const first = typeof element.className === 'string' ? element.className.trim().split(/\s+/)[0] : '';
    const where = `${element.tagName.toLowerCase()}${id}${first ? `.${first}` : ''}`;
    const what = mutation.type === 'attributes' ? `attr ${mutation.attributeName}` : mutation.type;
    return { what, where };
  };
  record.under = [];
  const recordUnder = (mutations) => {
    const loading = document.getElementById('loading');
    if (!loading || loading.classList.contains('done')) return;
    const at = performance.now();
    for (const mutation of mutations) {
      const change = underLoading(mutation, loading);
      if (change) record.under.push({ at, ...change });
    }
  };
}

/** Whether the fight's programs are warm: the game's mark of it made (`fight warm`, `src/game/warmup.ts`
 *  `warmAfterReveal`), or a build that warms them before the lobby (one with no fight's loading bar, `#readying`). */
export function fightWarm() {
  return !document.getElementById('readying') || performance.getEntriesByName('fight warm').length > 0;
}

/** Whether the fight's loading bar is gone, the run shown: a tree that builds its ground after its programs keeps it up
 *  seconds past `fightWarm`. */
export function fightBarGone() {
  return !document.querySelector('#readying.on');
}

/** Whether the hero selection screen is up (a first visit opens on it; a tree from before it has none). */
export function heroesShown() {
  const screen = document.getElementById('heroes');
  return Boolean(screen?.checkVisibility());
}

/** `hero` brought into focus on the hero selection screen by his name, unless he's in focus already (his name
 *  clicked then chooses him). (Run in the page, alone.) */
export function focusHero(hero) {
  const name = document.querySelector(`#heroes .hs-tabs [data-c="${hero}"]`);
  if (!name.classList.contains('active')) name.click();
}

/** `hero` (or the hero in focus) chosen where the hero selection screen is up, as a first visit's player chooses one
 *  before the lobby: whether it was. The choice is a phase of the boot's (`bootRecording`): from play, "insane slowdown
 *  when choosing a hero upon first entry into the game, on phone and low end devices", read within the reveal's phase,
 *  the Start pressed after it, it couldn't be told apart. (Run in the page, alone: `heroesShown`'s test written again.)
 */
export function chooseIfAsked(hero) {
  const screen = document.getElementById('heroes');
  if (!screen || !screen.checkVisibility()) return false;
  // (his name brings him into focus; clicked while he's in focus already, it chooses him, so only when he isn't)
  const name = hero ? screen.querySelector(`.hs-tabs [data-c="${hero}"]`) : null;
  if (name && !name.classList.contains('active')) name.click();
  window.__stalls?.phases.push({ name: `${hero ?? 'the hero in focus'} chosen`, at: performance.now() });
  // (the choice on him is a label the pointer goes through: Enter chooses the hero in focus, as in every tree)
  for (const type of ['keydown', 'keyup']) {
    window.dispatchEvent(new KeyboardEvent(type, { code: 'Enter', key: 'Enter' }));
  }
  return true;
}

/**
 * Presses the lobby's Start where the fight's programs aren't warm yet (`fightWarm`'s test): a build that leaves
 * them for what needs them where they don't come from a cache, as a first visit's, warms them then, under the
 * fight's loading bar. When it was pressed is recorded (`startPressed`, the page's clock).
 */
export function startIfCold() {
  if (!document.getElementById('readying') || performance.getEntriesByName('fight warm').length > 0) return;
  window.__stalls.startPressed = performance.now();
  document.getElementById('btn-start').click();
}

/**
 * Presses the lobby's Change hero (`--change-hero`), as the return of trace FD2V-NB48 did: the other heroes' programs
 * are warmed then, under the fight's loading bar, and the hall of heroes opened once they are. When it was pressed is
 * recorded as Start's is (`startPressed`), with what was pressed (`pressedWhat`).
 */
export function changeHero() {
  window.__stalls.startPressed = performance.now();
  window.__stalls.pressedWhat = 'Change hero';
  // (the village's hall of heroes is picked on the map, walked to and used)
  document.querySelector('.vm-name[data-use="heroes"]').click();
}

/** Sends the hero to `biome`'s portal by its name on the village's map (`--walk-in`). */
export function goToPortal(biome) {
  document.querySelector(`.vm-name[data-use="portal"][data-biome="${biome}"]`).click();
}

/** Whether a portal's card is up, its Start to be pressed. */
export function portalCardShown() {
  return document.getElementById('btn-start').checkVisibility();
}

/** Records when the hall of heroes showed after Change hero (`heroesShownAt`, the page's clock):
 *  its loading bar's end. */
export function heroesShownAt() {
  window.__stalls.heroesShownAt = performance.now();
}

/**
 * Presses the lobby's Start once the fight is warm where it wasn't pressed for it (`startIfCold`), so the run's
 * start is watched on every visit (a return's fight warms behind its lobby, and Start was never pressed). When it was
 * pressed is recorded (`runPressed`, the page's clock), apart from a press the loading bar waited on.
 */
export function startRun() {
  if (window.__stalls.startPressed !== undefined) return;
  window.__stalls.runPressed = performance.now();
  document.getElementById('btn-start').click();
}

/** Stops the boot's recording (`bootRecording`) and returns it with when the page first painted (`paint`, ms), the
 *  files it fetched (each by name, kind, bytes over the network: none from a cache, and when it came) and the maps
 *  the game's workers made (its `map <key>` measures: `src/core/textures.ts` `preloadTextures`), each read back
 *  from a visit before or not, and how the loading screen left (`exit`), with the device's marks of a slow exit
 *  before and after. */
export function stopBootRecording() {
  const record = window.__stalls;
  record.stopped = true;
  record.observer.disconnect();
  const paints = performance.getEntriesByType('paint').map((entry) => [entry.name, entry.startTime]);
  const fetched = [...performance.getEntriesByType('navigation'), ...performance.getEntriesByType('resource')];
  const files = fetched.map((entry) => ({
    name: new URL(entry.name).pathname.split('/').pop() || '(the page)',
    kind: entry.initiatorType,
    bytes: entry.transferSize,
    at: entry.startTime,
    end: entry.responseEnd,
  }));
  const maps = performance.getEntriesByType('measure')
    .filter((entry) => entry.name.startsWith('map '))
    .map((entry) => ({
      name: entry.name.slice('map '.length),
      at: entry.startTime,
      ms: entry.duration,
      kept: entry.detail?.kept === true,
      // (how long the store took to answer whether it was kept, when its worker was asked for and when its script
      // ran: a build before didn't say)
      readMs: entry.detail?.readMs ?? null,
      asked: entry.detail?.asked ?? null,
      up: entry.detail?.up ?? null,
    }));
  const { start, frames, phases, longTasks } = record;
  const exit = { kind: record.exit ?? null, before: record.marksBefore, after: record.marks() };
  // (the game's mark of the fight's programs warm behind the lobby, `fightWarm`'s; after Change hero, when the hall
  // of heroes showed, its heroes warm: `heroesShownAt`)
  const fightMark = performance.getEntriesByName('fight warm')[0]?.startTime ?? null;
  const warm = record.heroesShownAt ?? fightMark;
  const pressed = record.startPressed ?? null;
  const ran = record.runPressed ?? null;
  const pressedWhat = record.pressedWhat ?? 'Start';
  // (the game's warm-ups, each timed with what its steps took: `src/game/warmup.ts`)
  const warmUps = performance.getEntriesByType('measure')
    .filter((entry) => entry.name.startsWith('warm '))
    .map((entry) => ({ name: entry.name.slice('warm '.length), at: entry.startTime, ...entry.detail }));
  // (what a loading bar before a fight waited on, step by step: `src/game/readyingSteps.ts`)
  const readySteps = performance.getEntriesByType('measure')
    .filter((entry) => entry.name.startsWith('ready '))
    .map((entry) => ({ name: entry.name.slice('ready '.length), at: entry.startTime, ms: entry.duration }));
  // (each scene pipeline compiled aside, from when it was asked for: `src/engine/pipelinesAside.ts`)
  const pipelines = performance.getEntriesByType('measure')
    .filter((entry) => entry.name.startsWith('pipeline '))
    .map((entry) => ({ what: entry.name.slice('pipeline '.length), at: entry.startTime, ms: entry.duration }));
  // (a fight readied on the way to its portal: when it began and when all of it was built, `src/game/fightAhead.ts`)
  const readiedAhead = performance.getEntriesByType('mark')
    .filter((entry) => entry.name.startsWith('fight in the '))
    .map((entry) => ({ name: entry.name, at: entry.startTime }));
  // (each loading bar before a fight as it was drawn, the longest it stood still: `src/ui/readyingDrawn.ts`)
  const barsDrawn = performance.getEntriesByName('bar drawn')
    .map((entry) => ({ at: entry.startTime, ...entry.detail }));
  const begun = performance.getEntriesByName('run begun').map((entry) => entry.startTime);
  const inRunAt = begun.find((at) => at >= (pressed ?? ran ?? Infinity)) ?? null;
  const paint = Object.fromEntries(paints);
  const { goneAt = null, sparkAt, glides, origin, blinks, under, fightBar } = record;
  const ends = { exit, goneAt, sparkAt, glides, origin, blinks, under, warm, pressed, ran, pressedWhat };
  const fight = { readySteps, readiedAhead, pipelines, inRunAt, barsDrawn, fightBar };
  return { start, frames, changes: [], phases, longTasks, paint, files, maps, ...ends, warmUps, ...fight };
}

/** The boxes (css px) of the items shown in the lobby, each hovered for its tooltip: the hero's equipment slots,
 *  and the stash's items in its view (hovering one lights up those that fit its slot). */
export function itemBoxes() {
  const stash = document.getElementById('inventory')?.getBoundingClientRect();
  const boxOf = (element) => {
    const box = element.getBoundingClientRect();
    return { x: box.x, y: box.y, width: box.width, height: box.height };
  };
  const shown = (box) => box.width > 0 && box.height > 0;
  const inStash = (box) => stash && box.y >= stash.y && box.y + box.height <= stash.y + stash.height;
  const slots = [...document.querySelectorAll('#equip .eslot')].map(boxOf).filter(shown);
  const cells = [...document.querySelectorAll('#inventory .sitem')];
  const items = cells.map(boxOf).filter((box) => shown(box) && inStash(box));
  return { slots, items };
}

/** Whether the lobby has the hero's equipment shown (its panels loaded). */
export function equipmentShown() {
  return document.querySelectorAll('#equip .eslot').length > 0;
}

/**
 * Fills the stash of the hero's saved profile with `count` items, copies of those he has, in each rarity in turn (a
 * copy of his own has a base the game draws an icon for), and keeps it in the session for `seededProfile` to put back
 * after the next load's fresh storage. Returns how many it put there: 0 if no profile is saved (one is, once an item
 * is moved).
 */
export function seedStash(count) {
  const key = Object.keys(localStorage).find((name) => /^last-stand\.profile\.[a-z]+\.v1$/.test(name));
  if (!key) return 0;
  const profile = JSON.parse(localStorage.getItem(key));
  const own = [...profile.stash, ...Object.values(profile.equipped)];
  const rarities = ['common', 'magic', 'rare', 'epic', 'legendary', 'ascendant', 'ultimate'];
  profile.stash = Array.from({ length: count }, (_, index) => ({
    ...own[index % own.length],
    id: `stalls-${index}`,
    rarity: rarities[index % rarities.length],
  }));
  sessionStorage.setItem('stalls.seed', JSON.stringify({ key, value: JSON.stringify(profile) }));
  return profile.stash.length;
}

/** Puts back the profile `seedStash` kept, before the page's scripts and after its storage was made fresh (an init
 *  script, run on every load). */
export function seededProfile() {
  try {
    const seed = sessionStorage.getItem('stalls.seed');
    if (!seed) return;
    const { key, value } = JSON.parse(seed);
    localStorage.setItem(key, value);
  } catch {
    // storage blocked: the stash stays empty, as the scenario's notes say
  }
}

/** Whether the loading screen is gone: done, or removed once the document was parsed (just after a navigation
 *  commits, the new document is empty: polled then, a slowed CPU's boot was taken as loaded before it began). */
export function loaded() {
  if (document.readyState === 'loading') return false;
  const loading = document.getElementById('loading');
  if (loading?.classList.contains('failed'))
    throw new Error(loading.querySelector('.ld-sub')?.textContent || 'Boot failed');
  return !loading || loading.classList.contains('done');
}

/** Whether the bank-or-continue choice is up. */
export function deciding() {
  const box = document.getElementById('decision');
  return Boolean(box && !box.classList.contains('hidden') && !box.classList.contains('closing'));
}

/** Whether the bank-or-continue choice has closed (folded away, or never up). */
export function choiceClosed() {
  const box = document.getElementById('decision');
  return !box || box.classList.contains('hidden');
}

/** Whether a run is under way (the run's HUD is shown). */
export function inRun() {
  const hud = document.getElementById('hud');
  return Boolean(hud && !hud.classList.contains('hidden') && !hud.classList.contains('lobby'));
}

/** The local hero's kills and damage dealt in the scores held up on Tab (`ui/scoreboard.ts`: its row's columns
 *  headed Kills and Damage, as they read), or null while they aren't shown. */
export function scoresShown() {
  const board = document.getElementById('scoreboard');
  if (!board || board.classList.contains('hidden')) return null;
  const heads = [...board.querySelectorAll('th')].map((head) => head.textContent);
  const cells = [...board.querySelectorAll('tr.me td')].map((cell) => cell.textContent);
  const kills = cells[heads.indexOf('Kills')];
  const damage = cells[heads.indexOf('Damage')];
  return kills === undefined ? null : { kills: Number(kills), damage: damage ?? '?' };
}

/** Whether the run is over (its summary is up). */
export function runOver() {
  const summary = document.getElementById('summary');
  return Boolean(summary && !summary.classList.contains('hidden'));
}
