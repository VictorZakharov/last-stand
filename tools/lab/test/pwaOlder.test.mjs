// Whether a page starts on an older build than its worker serves, read from the caches (src/ui/pwaOlder.ts, #930).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { olderThanWorker } from '../../../src/ui/pwaOlder.ts';

const OLD = 'last-stand:/last-stand/:aaaaaaaaaaaa';
const NEW = 'last-stand:/last-stand/:bbbbbbbbbbbb';
const FONTS = 'last-stand-fonts';

/** The caches as `caches.keys()` lists them (in the order made), and the one holding the page's bundle, if any. */
const older = (names, served, holding) => olderThanWorker(names, served, async (name) => name === holding);

test('the old worker\'s cached page under the new worker that took over while it booted is older', async () => {
  assert.equal(await older([FONTS, OLD, NEW], NEW, OLD), true);
});

test('a page its worker serves is not older', async () => {
  assert.equal(await older([FONTS, OLD, NEW], NEW, NEW), false);
  assert.equal(await older([FONTS, OLD], OLD, OLD), false);
});

test('a page from the network ahead of its worker is not older: the new deploy not installed, being installed, ' +
  'or in', async () => {
  // (in no cache: the next worker not installed yet, or its cache made and still empty)
  assert.equal(await older([FONTS, OLD], OLD, null), false);
  assert.equal(await older([FONTS, OLD, NEW], OLD, null), false);
  // (installed, its cache made after the old one's, and not yet taken over)
  assert.equal(await older([FONTS, OLD, NEW], OLD, NEW), false);
});

test('a worker whose cache is not listed says nothing', async () => {
  assert.equal(await older([FONTS, OLD], NEW, OLD), false);
});

test('the caches are asked one at a time, and no further than the first that holds the page', async () => {
  const asked = [];
  const holds = async name => {
    asked.push(name);
    return name === OLD;
  };
  assert.equal(await olderThanWorker([FONTS, OLD, 'last-stand-cccccccccccc', NEW], NEW, holds), true);
  assert.deepEqual(asked, [NEW, FONTS, OLD]);
});
