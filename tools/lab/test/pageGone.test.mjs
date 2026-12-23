// Why a page went away under a command (node/pageGone.mjs).
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { test } from 'node:test';
import { PageGone, whyGone } from '../node/pageGone.mjs';

/** A page and its DevTools session, as far as the watch hears them. */
async function watched() {
  const page = new EventEmitter();
  const devtools = Object.assign(new EventEmitter(), { send: async () => undefined });
  const gone = new PageGone();
  await gone.watch(page, devtools);
  return { page, devtools, gone };
}

test('a page that reloads itself is told by its own asking', async () => {
  const { devtools, gone } = await watched();
  devtools.emit('Page.frameRequestedNavigation', { reason: 'reload', url: 'http://localhost/play' });
  assert.match(whyGone(gone), /the page asked for it \(reload to http:\/\/localhost\/play\)/);
});

test('the boot\'s own navigations are no reason for a later one', async () => {
  const { devtools, gone } = await watched();
  devtools.emit('Page.frameRequestedNavigation', { reason: 'scriptInitiated', url: 'http://localhost/play' });
  gone.forget();
  assert.match(whyGone(gone), /nothing in the page asked for it/);
});

test('a renderer that died is said before anything the page asked for', async () => {
  const { page, devtools, gone } = await watched();
  devtools.emit('Page.frameRequestedNavigation', { reason: 'reload', url: 'http://localhost/play' });
  page.emit('crash');
  assert.match(whyGone(gone), /renderer process died/);
});
