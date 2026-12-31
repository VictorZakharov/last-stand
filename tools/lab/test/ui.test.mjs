// `lab ui`'s states each held to a limit of their own (node/commands/ui.mjs, side.mjs `commandLimitOf`, #386): a state
// whose page never answers fails at it, naming the state and the last step its page said, its page closed, the
// states before it answered as ever. The limits are set short for the test before the lab's modules are read: every
// command's 2 s (a state let past its own fails at that one, never holding the test), a state's 50 ms. And a film's
// pictures sent one at a time (#1632).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

process.env.LAB_COMMAND_TIMEOUT_MS = '2000';
process.env.LAB_UI_STATE_TIMEOUT_MS = '50';
const { Side, commandLimitOf } = await import('../node/side.mjs');
const { default: ui } = await import('../node/commands/ui.mjs');
const { PictureHold } = await import('../node/pictureHold.mjs');

/** A report as a state's page function returns one, with the pictures a film's takes (`filmed`). */
function reportOf(state) {
  const moments = Array.from({ length: filmed.get(state) ?? 0 }, (_, i) => {
    return {
      label: `${state}-${i}`,
      tiles: [{ view: 'screen', png: `data:image/png;base64,${pictureText(state, i)}` }],
      notes: [],
    };
  });
  return { text: `${state}: shown`, problems: [], moments };
}
/** how many pictures each state that takes any takes */
const filmed = new Map([['furnitureOwlFilm', 40]]);
/** state `state`'s picture `i`, as its data URL holds it */
const pictureText = (state, i) => Buffer.from(`${state} ${i}`).toString('base64');

/** `report` left on the page, read a part at a time as Playwright's handle reads it, each part noted in `sent`. */
function handleOf(report, sent) {
  return {
    async evaluate(read, argument) {
      const text = JSON.stringify(read(report, argument));
      sent.push(text);
      return JSON.parse(text);
    },
    async dispose() {},
  };
}

/**
 * A side whose page answers every state but `hangs`, which it never answers, saying `step` of it first as the page's
 * `__labProgress` does; `closed` says whether its page was closed.
 */
function sideHangingAt(hangs, step) {
  const side = Object.create(Side.prototype);
  const page = {
    closed: false,
    /** what each message from the page held, as text */
    sent: [],
    evaluateHandle(work, [fn, options]) {
      assert.equal(fn, 'ui');
      if (options.state !== hangs) return Promise.resolve(handleOf(reportOf(options.state), page.sent));
      setTimeout(() => {
        side.commandProgress = { message: `${hangs}: ${step}`, started: Date.now() };
      }, 0);
      return new Promise(() => {});
    },
    async close() {
      page.closed = true;
    },
    isClosed: () => page.closed,
  };
  Object.assign(side, {
    page,
    afresh: false,
    errors: [],
    lastLines: ['the lobby shown', 'help opened'],
    commandProgress: null,
    production: { answersHealth: true, take: () => [] },
  });
  return { side, page };
}

test('a state whose page never answers fails at its limit, naming the state and its last step', async () => {
  const { side, page } = sideHangingAt('help', 'checking');
  const started = Date.now();
  // (its problem, the run reported whole: one state's throw once ended the run and lost every other report)
  const result = await ui.each(side, { states: ['lobby', 'help'] });
  assert.match(result.text, /lobby: shown/);
  assert.equal(result.problems.length, 1);
  const [problem] = result.problems;
  assert.match(problem, /^help: lab: ui \(the state help\): its work on the page hadn't returned after 0\.1 s/);
  assert.match(problem, /LAB_UI_STATE_TIMEOUT_MS sets a state's limit/);
  assert.match(problem, /its last step said: help: checking \(\d+ s before\)/);
  assert.match(problem, /its last lines: the lobby shown \| help opened/);
  assert.doesNotMatch(problem, /the state lobby/);
  assert.ok(Date.now() - started < 1500, 'cut off at the state\'s limit, not every command\'s');
  assert.equal(page.closed, true);
  assert.equal(side.page, null);
  assert.equal(side.production.answersHealth, true);
});

test('states that answer within the limit are reported as ever', async () => {
  const { side, page } = sideHangingAt('none', 'checking');
  const result = await ui.each(side, { states: ['lobby', 'help'] });
  assert.match(result.text, /lobby: shown/);
  assert.match(result.text, /help: shown/);
  assert.deepEqual(result.problems, []);
  assert.equal(page.closed, false);
});

test('a call\'s limit is a shorter one than every command\'s alone', () => {
  const short = commandLimitOf({ ms: 1000, at: 'the state help', setBy: 'a state\'s limit' });
  assert.deepEqual(short, { ms: 1000, at: 'the state help', setBy: 'a state\'s limit' });
  const longer = commandLimitOf({ ms: 5000, at: 'the state help', setBy: 'a state\'s limit' });
  assert.equal(longer.ms, 2000);
  assert.equal(longer.setBy, 'LAB_COMMAND_TIMEOUT_MS sets the limit');
  assert.equal(commandLimitOf().ms, 2000);
  assert.equal(commandLimitOf({ ms: 1000 }).setBy, 'the command sets this call\'s limit');
});

test('a film\'s pictures come one a message, held on disk till they\'re written, then let go', async () => {
  // (sent whole, a film at 1920x1080 was past Node's longest string and ended the lab: ERR_STRING_TOO_LONG, #1632)
  const { side, page } = sideHangingAt('none', 'checking');
  side.showOn = async () => {};
  const out = await mkdtemp(join(tmpdir(), 'lab-ui-'));
  try {
    const pictures = new PictureHold(join(out, 'tmp'));
    const session = { pictures, outFor: (name) => join(out, name) };
    const result = await ui.each(side, { states: ['lobby', 'furnitureOwlFilm'] }, session);
    assert.deepEqual(result.problems, []);
    assert.equal(result.moments.length, 40);
    for (const text of page.sent) assert.ok(text.split('data:image').length <= 2, 'one picture a message at most');
    assert.equal((await readdir(pictures.dir)).length, 40);

    const text = ui.finish([[{ name: 'this tree', filePrefix: '' }, result]], {}, session);
    assert.match(text, /40 pictures in .*: furnitureowlfilm-0\.png to furnitureowlfilm-39\.png/);
    const written = await readFile(join(out, 'ui', 'furnitureowlfilm-7.png'), 'utf8');
    assert.equal(written, 'furnitureOwlFilm 7');
    // (what an A/B compares after they're written)
    const [pair] = ui.pictures(result, result);
    assert.equal(pair.before, `data:image/png;base64,${pictureText('furnitureOwlFilm', 0)}`);
    pictures.release();
    assert.deepEqual(await readdir(join(out, 'tmp')), []);
  } finally {
    await rm(out, { recursive: true, force: true });
  }
});
