// The page's `Math.random` seeded, as the lab's browser runs it in every page before the game's own scripts
// (`PAGE_SCRIPTS` in `browser.mjs`) and the headless host runs it in Node (`headless/page.mjs`): a hero's gear rolled
// from one seed in both. It is serialized into the page, so it uses nothing from this module.

/**
 * `Math.random` seeded, the same sequence on every boot: a new profile rolls its weapons, and with the same seed
 * both sides of an A/B carry the same gear. `window.__labSeed(n)` starts the sequence again, as each set-up does, and
 * `window.__labFrame()` at each lab frame starts it again from that seed and the frames since.
 * A sound's draws come from a stream of their own (`window.__labOwnDraws`, which the lab hands the game's sounds as it
 * installs: `soundDraws` in src/core/audio.ts), as the audio clock says whether it plays: drawn with the game's, a
 * sound more or less moved the rolls after it in its frame, a blow's damage among them.
 * What runs in a timer's callback draws from a stream of its own: timers fire by the browser's clock, and the
 * loading screen's tips, picked every 6 s, took numbers from the sequence as many times as the boot was long, so a
 * slower boot rolled other weapons (the two sides of a commit compared with itself had 360 and 392 energy). And the
 * sequence starts again as a hero's profile is found missing, just before a new one is rolled (src/loot/profile.ts),
 * so its gear is the seed's alone: every three.js object made draws numbers for its id, and a commit that made one
 * more as its modules loaded rolled the ranger another bow and 2 less Health than main, every A/B of him two heroes.
 */
export function seededRandom() {
  // mulberry32
  const generator = (seed) => {
    let state = seed | 0;
    const next = () => {
      state = (state + 0x6d2b79f5) | 0;
      let t = Math.imul(state ^ (state >>> 15), 1 | state);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    next.reseed = (value) => {
      state = value | 0;
    };
    return next;
  };
  const sequence = generator(0x9e3779b9);
  const timerStream = generator(0x85ebca6b);
  const soundStream = generator(0xc2b2ae35);
  // (the sequence started again each frame from the last seed and the frames since: a draw one side of an A/B made
  // and the other didn't, three's id for a skeleton's bone texture made as it's first drawn, moves only the random
  // things after it in its own frame, not every particle from then on)
  let seed = 0x9e3779b9;
  let frames = 0;
  window.__labSeed = (value) => {
    seed = value | 0;
    frames = 0;
    sequence.reseed(seed);
  };
  window.__labFrame = () => {
    frames++;
    sequence.reseed((seed + Math.imul(frames, 0x632be5ab)) | 0);
  };
  // (while a command runs with --randoms, each draw tallied by the stack it was drawn from: node/randoms.mjs; and a
  // fight's tape is told of each as it's drawn, with what it drew: page/fightTape.ts)
  const CALLERS = 3;
  let tally = null;
  let told = null;
  const drawn = () => {
    const value = sequence();
    if (!tally && !told) return value;
    const callers = new Error().stack.split('\n').slice(2, 2 + CALLERS).join('\n');
    tally?.set(callers, (tally.get(callers) ?? 0) + 1);
    told?.(callers, value);
    return value;
  };
  window.__labRandoms = {
    start() {
      tally = new Map();
    },
    stop() {
      const entries = tally ? [...tally] : [];
      tally = null;
      return entries;
    },
    tell(listener) {
      told = listener;
    },
  };
  Math.random = drawn;
  // (a hero's profile by its key: last-stand.profile.ranger.v1, a save slot's last-stand.s2.profile.ranger.v1, the
  // older last-stand.profile.v1)
  const profileKey = /^last-stand(\.s\d)?\.profile\./;
  const profileSeed = 0x27d4eb2f;
  const readItem = Storage.prototype.getItem;
  Storage.prototype.getItem = function (key) {
    const value = readItem.call(this, key);
    if (value === null && profileKey.test(key)) sequence.reseed(profileSeed);
    return value;
  };

  const drawnFrom = (stream, work) => {
    const random = Math.random;
    Math.random = stream;
    try {
      return work();
    } finally {
      Math.random = random;
    }
  };
  window.__labOwnDraws = (play) => drawnFrom(soundStream, play);
  const ownStream = (callback) => function (...args) {
    return drawnFrom(timerStream, () => callback.apply(this, args));
  };
  const browserTimeout = window.setTimeout.bind(window);
  const browserInterval = window.setInterval.bind(window);
  window.setTimeout = (callback, ms, ...args) => {
    return browserTimeout(typeof callback === 'function' ? ownStream(callback) : callback, ms, ...args);
  };
  window.setInterval = (callback, ms, ...args) => {
    return browserInterval(typeof callback === 'function' ? ownStream(callback) : callback, ms, ...args);
  };
}
