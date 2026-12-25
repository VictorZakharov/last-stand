// A track's chunks checked at their joins, on a synthetic piece cut into chunks with no coding in the way: every join
// is clean, the seam among them, and chunks read 37 samples late (the tool's canary) are heard.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Audio } from '../audio.ts';
import { once, spokenLayout } from '../chunks.ts';
import type { ChunkLayout, ChunkManifest } from '../../../src/data/music.ts';
import { checkJoins, cleanJoin, type Samples } from '../joins.ts';

const RATE = 48000;

/** `seconds` of a piece whose loop from 1 s to 5 s plays the same samples past its end as past its start. */
function piece(seconds: number): Samples {
  const length = seconds * RATE;
  const left = new Float32Array(length);
  for (let n = 0; n < length; n++) {
    // (past 5 s, what played past 1 s)
    const at = n >= 5 * RATE ? n - 4 * RATE : n;
    const step = Math.floor(at / (RATE / 4));
    const root = 220 * 2 ** ((step * 5) % 12 / 12);
    left[n] = 0.2 * Math.sin((2 * Math.PI * root * at) / RATE) + 0.05 * Math.sin((7 * Math.PI * root * at) / RATE);
  }
  return { channels: [left, left.map((value) => value * 0.8)], rate: RATE };
}

/** The piece's layout: an intro chunk, then the loop in two, its chunks' pads cut from the piece itself. */
function layout(): ChunkManifest {
  return {
    rate: RATE, pad: 4800, fade: 960, loop: [RATE, 5 * RATE],
    chunks: [[0, RATE], [RATE, 3 * RATE], [3 * RATE, 5 * RATE]],
  };
}

/** Each chunk as its file holds it: its span and its pad either side. */
function cut(audio: Samples, manifest: ChunkLayout): Samples[] {
  return manifest.chunks.map(([from, to]) => {
    const held = [Math.max(0, from - manifest.pad), to + manifest.pad];
    return { channels: audio.channels.map((channel) => channel.slice(held[0], held[1])), rate: RATE };
  });
}

test('a one-shot recording avoids quiet joins and ends without a loop seam', () => {
  const raw = piece(6);
  for (const channel of raw.channels) {
    for (const at of [2, 3]) channel.fill(0, (at - 0.1) * RATE, (at + 0.1) * RATE);
  }
  const manifest = once(new Audio(raw.channels, RATE));
  const joins = checkJoins(raw, manifest, cut(raw, manifest));
  assert.deepEqual(manifest.loop, [6 * RATE, 6 * RATE]);
  assert.equal(joins.length, manifest.chunks.length - 1);
  assert.ok(joins.every((join) => !join.seam && cleanJoin(join)));
  assert.ok(manifest.chunks.every(([from, to]) => to - from <= 3 * RATE));
});

test('every join of chunks cut from the piece is clean, the seam among them', () => {
  const audio = piece(6);
  const joins = checkJoins(audio, layout(), cut(audio, layout()));
  assert.equal(joins.length, 3);
  assert.ok(joins[2].seam);
  for (const joined of joins) {
    assert.equal(joined.lag, 0);
    assert.ok(cleanJoin(joined), `the join at ${joined.at} s`);
  }
});

test('a one-shot checks every internal join and stops at the empty loop', () => {
  const audio = piece(5);
  const cue = layout();
  cue.loop = [5 * RATE, 5 * RATE];
  const decoded = cut(audio, cue);
  const joins = checkJoins(audio, cue, decoded);
  assert.equal(joins.length, cue.chunks.length - 1);
  assert.ok(joins.every((join) => !join.seam && cleanJoin(join)));
  assert.ok(checkJoins(audio, cue, decoded, (i) => i === 1 ? 37 : 0).some((join) => !cleanJoin(join)));
});

test('chunks read 37 samples late every other one are heard', () => {
  const audio = piece(6);
  const joins = checkJoins(audio, layout(), cut(audio, layout()), (index) => (index % 2 === 1 ? 37 : 0));
  assert.ok(joins.some((joined) => !cleanJoin(joined)));
});

test('a spoken recording covers the whole take once, including a join in silence', () => {
  const audio = new Audio([piece(7).channels[0]], RATE);
  const layout = spokenLayout(audio);
  assert.equal(layout.loop, null);
  assert.equal(layout.chunks.length, 3);
  let end = 0;
  for (const [from, to] of layout.chunks) {
    assert.equal(from, end);
    assert.ok(to > from && to - from <= 3 * RATE);
    end = to;
  }
  assert.equal(end, audio.length);
  const pause = layout.chunks[1][0];
  audio.channels[0].fill(0, pause - layout.pad, pause + layout.pad);
  const joins = checkJoins(audio, layout, cut(audio, layout));
  assert.equal(joins.length, layout.chunks.length - 1);
  assert.ok(joins.every((join) => !join.seam && cleanJoin(join)));
});
