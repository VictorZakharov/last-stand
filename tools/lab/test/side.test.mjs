// The dev server of a tree (node/side.mjs): what it never watches (`unwatched`), from the tree's root alone, and the
// mouse's button fields as the page sends them (`buttonFields`). And which of the page's errors are the PC's own
// (`isSoundDeviceLost`).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bootOf, bootText, buttonFields, isSoundDeviceLost, Side, unwatched } from '../node/side.mjs';

const MAIN = 'G:\\Git\\gd-clone';
const WORKTREE = 'G:\\Git\\gd-clone\\.claude\\worktrees\\hall-staff-glow';

test("scratch, other checkouts and the harnesses' output are left alone", () => {
  for (const path of ['.tmp\\probe.ts', '.claude\\worktrees\\x\\src\\main.ts', 'tools\\lab\\out\\vite\\a.js', 'dist',
    'server\\fight\\dist\\fight.js']) {
    assert.equal(unwatched(MAIN, `${MAIN}\\${path}`), true, path);
  }
});

test("a sound device that gave out is the PC's, another sound error the page's", () => {
  const lost = 'The AudioContext encountered an error from the audio device or the WebAudio renderer.';
  assert.equal(isSoundDeviceLost(lost), true);
  assert.equal(isSoundDeviceLost('EncodingError: Unable to decode audio data'), false);
});

/** a side whose page answers `first` as the engine's first failed call */
function sideWhosePageSays(first) {
  const page = { closed: false, evaluate: async () => first, close: async () => { page.closed = true; } };
  return { side: Object.assign(Object.create(Side.prototype), { page }), page };
}

test("a page whose engine failed is closed, its first failed call named", async () => {
  const { side, page } = sideWhosePageSays('render: unreachable (its memory 4295 MB, 273 as the command began)');
  const refused = new Error('recursive use of an object detected which would lead to unsafe aliasing in rust');
  await assert.rejects(side.saidWhereItWent(refused), /first failed call, render: unreachable \(its memory 4295 MB/);
  assert.equal(page.closed, true);
  assert.equal(side.page, null);
});

test("another error is thrown as it came, its page kept", async () => {
  const { side, page } = sideWhosePageSays(null);
  await assert.rejects(side.saidWhereItWent(new Error('lab: no foe in reach')), /^Error: lab: no foe in reach$/);
  assert.equal(page.closed, false);
});

test('the game and the lab page are watched', () => {
  for (const path of ['src\\game\\hall.ts', 'tools\\lab\\page\\hallGlow.ts', 'index.html', 'tools\\lab\\outer.ts']) {
    assert.equal(unwatched(MAIN, `${MAIN}\\${path}`), false, path);
  }
});

test('a worktree under .claude watches its own source', () => {
  assert.equal(unwatched(WORKTREE, `${WORKTREE}\\src\\game\\hall.ts`), false);
  assert.equal(unwatched(WORKTREE, `${WORKTREE}\\.tmp\\probe.ts`), true);
});

test('forward slashes and another case of the root alike', () => {
  assert.equal(unwatched(MAIN, 'g:/Git/gd-clone/src/state.ts'), false);
  assert.equal(unwatched(MAIN, 'g:/Git/gd-clone/.tmp/a.ts'), true);
});

test("the left button's press and release alone, as the lab always sent them", () => {
  assert.deepEqual(buttonFields('mousePressed'), { button: 'left', buttons: 1, clickCount: 1 });
  assert.deepEqual(buttonFields('mouseReleased'), { button: 'left', buttons: 0, clickCount: 1 });
  assert.deepEqual(buttonFields('mouseMoved'), { button: 'none', buttons: 0 });
});

test('another button pressed, and moved while held', () => {
  assert.deepEqual(buttonFields('mousePressed', 'middle', 4), { button: 'middle', buttons: 4, clickCount: 1 });
  assert.deepEqual(buttonFields('mouseMoved', 'left', 4), { button: 'none', buttons: 4 });
  assert.deepEqual(buttonFields('mouseReleased', 'right', 0), { button: 'right', buttons: 0, clickCount: 1 });
});

test('a boot names no renderer, whatever the options say: the game has one', () => {
  const boot = bootOf({ renderer: 'webgpu', cold: true });
  assert.equal('renderer' in boot, false);
  assert.equal(bootText(boot), ', cold');
  assert.equal(bootText(bootOf({})), '');
});
