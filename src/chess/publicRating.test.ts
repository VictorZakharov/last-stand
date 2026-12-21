import { test } from 'node:test';
import assert from 'node:assert/strict';
import { publicRating, savedRating } from './publicRating.ts';

const signal = new AbortController().signal;
const stats = (body: unknown) => async () => Response.json(body);
const rating = (n: number) => ({ last: { rating: n }, best: { rating: 2200 } });

test('public rating reads the current Rapid score and discloses only the username', async () => {
  const result = await publicRating(' Rook_42 ', signal, async (url, options) => {
    assert.equal(url, 'https://api.chess.com/pub/player/rook_42/stats');
    assert.equal(options?.credentials, 'omit');
    assert.equal(options?.referrerPolicy, 'no-referrer');
    assert.equal(options?.signal, signal);
    return Response.json({ chess_blitz: rating(905), chess_rapid: rating(1234) });
  });
  assert.ok(typeof result !== 'string');
  assert.equal(result.rating, 1234);
  assert.equal(result.clock, 'Rapid');
  assert.deepEqual(savedRating(JSON.stringify(result)), result);
});

test('only standard current scores qualify, in clock order', async () => {
  for (const [key, clock] of [['chess_blitz', 'Blitz'], ['chess_bullet', 'Bullet'], ['chess_daily', 'Daily']]) {
    const result = await publicRating('rook', signal, stats({ chess_rapid: { best: { rating: 2036 } }, [key]: rating(962) }));
    assert.ok(typeof result !== 'string');
    assert.equal(result.clock, clock);
  }
  assert.match(String(await publicRating('rook', signal, stats({ tactics: rating(1100) }))), /no rated/);
});

test('invalid names never reach the API and malformed storage is ignored', async () => {
  let calls = 0;
  for (const invalid of ['', '../player', 'a?b', 'two words', 'a'.repeat(26)]) {
    await publicRating(invalid, signal, async () => { calls++; return Response.json({}); });
  }
  assert.equal(calls, 0);
  for (const raw of [null, '{', '{}', '{"username":"a","rating":-42,"checked":1,"clock":"Rapid"}']) {
    assert.equal(savedRating(raw), null);
  }
});

test('missing accounts, throttling and network errors report distinct failures', async () => {
  for (const [status, message] of [[404, /not found/], [410, /not found/], [429, /Too many/], [503, /unavailable/]] as const) {
    assert.match(String(await publicRating('rook', signal, async () => new Response(null, { status }))), message);
  }
  assert.match(String(await publicRating('rook', signal, async () => { throw new Error(); })), /connection/);
});
