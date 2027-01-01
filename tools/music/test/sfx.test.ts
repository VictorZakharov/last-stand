// A sound effect read, cut and looped, on a synthetic clip (no MP3 coding in the way): its onset found at the hit
// after a quiet lead-in, its end where its tail falls under the floor, a cut starting at its onset, and a loop whose
// seam is clean where the loop says and heard off it.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Audio } from '../audio.ts';
import { clean, seams } from '../seam.ts';
import { clipPaths, cutClip, loopClip, readClip, WINDOW } from '../sfx.ts';

const RATE = 44100;

test('both effect commands write a pair without overwriting the source', () => {
  const pair = ['out/clip.webm', 'out/clip.mp3'];
  for (const out of pair) assert.deepEqual(clipPaths('source.wav', out), pair);
  assert.throws(() => clipPaths('source.wav', 'out/clip.wav'), /output path/);
  assert.throws(() => clipPaths('./out/clip.mp3', pair[0]), /original recording/);
});

/** Seeded noise in -1..1. */
function noise(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 2 ** 31 - 1;
  };
}

/** A clip: `lead` s of faint hiss, then a hit decaying over a quarter second, then silence to `seconds`. */
function hitClip(lead: number, seconds: number): Audio {
  const samples = new Float32Array(seconds * RATE);
  const next = noise(7);
  const hit = Math.round(lead * RATE);
  for (let n = 0; n < samples.length; n++) {
    if (n < hit) samples[n] = 0.001 * next();
    else samples[n] = 0.8 * next() * Math.exp(-(n - hit) / (0.05 * RATE));
  }
  return new Audio([samples], RATE);
}

test('a clip\'s onset is its hit after a quiet lead-in, its end where its tail falls under the floor', () => {
  const reading = readClip(hitClip(1.2, 3));
  assert.ok(Math.abs(reading.onset - 1.2) <= WINDOW, `onset ${reading.onset}`);
  assert.ok(reading.end > 1.3 && reading.end < 2, `end ${reading.end}`);
});

test('a clip cut from its onset has its hit at its start, at the gain asked', () => {
  const clip = hitClip(0.5, 2);
  const cut = cutClip(clip, { from: 0.5, to: 1, fadeOut: 0.1, gainDb: -6 });
  assert.equal(cut.length, Math.round(0.5 * RATE));
  assert.ok(readClip(cut).onset <= WINDOW, `onset ${readClip(cut).onset}`);
  // (past its fade in, each sample is the clip's at half its amplitude)
  const at = 1000;
  assert.ok(Math.abs(cut.channels[0][at] - clip.channels[0][Math.round(0.5 * RATE) + at] * 10 ** (-6 / 20)) < 1e-6);
  assert.equal(cut.channels[0][cut.length - 1], 0);
});

test('a loop made of a clip is clean where it says to loop it, and heard 37 ms off it', () => {
  const next = noise(3);
  const bed = new Float32Array(4 * RATE).map((_, n) => 0.2 * next() * (1 + 0.5 * Math.sin(n / 2000)));
  const loop = loopClip(new Audio([bed], RATE), 0, 4, 0.4, 0);
  assert.ok(seams(loop.audio, loop.loopStart, loop.loopEnd).every(clean));
  assert.ok(!seams(loop.audio, loop.loopStart, loop.loopEnd + 0.037).every(clean));
});
