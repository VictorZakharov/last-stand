import assert from 'node:assert/strict';
import test from 'node:test';
import { createServer } from 'vite';
import { jobs } from '../../../src/data/neighbourJobs.ts';
import { expression, lipCurve, listenerBlink } from '../../../src/game/neighbourSpeech.ts';
import type { SocialCue } from '../../../src/game/social.ts';

test('a listener keeps the last portrait between small brow movements without missing a blink', async t => {
  const server = await createServer({
    configFile: false, server: { middlewareMode: true, ws: false, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true }, appType: 'custom',
    plugins: [{
      name: 'count-portrait-uploads',
      transform(_code, id) {
        if (id.endsWith('/castle/folkSpeech.ts')) return 'export const beginFaceSpeech = head => head;';
      },
    }],
  });
  t.after(() => server.close());
  const { greeting } = await server.ssrLoadModule('/src/world/neighbourFace.ts');
  let uploads = 0, stops = 0;
  let lips = 0, blink = 0, brow = 0;
  const head = {
    pose(gap: number, _round: number, lid: number, lift: number) {
      uploads++;
      lips = gap;
      blink = lid;
      brow = lift;
    },
    stop() { stops++; },
  };
  const greet = greeting({ head }, 'stablehand', true);
  const cue: SocialCue = { active: true, prompted: true, speaking: false, elapsed: 0, open: 0, round: 0 };
  const phase = ('s'.charCodeAt(0) * 7 + 'stablehand'.length * 13) % 29 / 29;
  for (let frame = 60; frame < 660; frame++) {
    cue.elapsed = frame / 60;
    greet(cue);
    assert.equal(blink, listenerBlink(cue.elapsed, phase));
    const expected = 0.1 + 0.06 * Math.sin(cue.elapsed * 3.1);
    assert.ok(Math.abs(expected - brow) * 5.7 < 0.04, 'brow drift over 40 microns');
  }
  t.diagnostic(`${uploads} face updates for 600 listening frames`);
  assert.ok(uploads > 100 && uploads < 240);
  cue.speaking = true;
  cue.open = 0.42;
  greet(cue);
  assert.equal(lips, 12 * cue.open);
  cue.speaking = false;
  greet(cue);
  assert.equal(lips, 0);
  greet(null);
  const before = uploads;
  greet(cue);
  assert.equal(stops, 1);
  assert.equal(uploads, before + 1);
});

test('listeners blink independently through a long decision without holding a smile', () => {
  for (const fps of [30, 60, 120]) {
    const cue: SocialCue = { active: true, prompted: true, speaking: true, elapsed: 0, open: 0, round: 0 };
    for (let i = 0; i < fps; i++) expression(cue, 1 / fps, false, true);
    assert.ok(cue.smile! > 0.4 && cue.brow === 0);
    for (let i = 0; i < fps; i++) expression(cue, 1 / fps, true, false);
    assert.ok(cue.smile! < 0.03 && cue.brow! > 0.3);
    cue.speaking = false;
    for (let i = 0; i < fps; i++) expression(cue, 1 / fps, true, true);
    assert.ok(cue.smile! < 0.003 && cue.brow! < 0.003);
    for (let i = 0; i < fps * 2; i++) expression(cue, 1 / fps, true, true);
    assert.equal(cue.smile, 0, 'resting face still uploading the jaw');
    assert.equal(cue.brow, 0, 'resting face still uploading the brow');
    for (const phase of [0, 0.25, 0.9, 1]) {
      let start = 0, blinks = 0;
      for (let i = 1; i <= 90 * fps; i++) {
        const value = listenerBlink(i / fps, phase);
        assert.ok(value >= 0 && value <= 1);
        if (value > 0.75 && !start) {
          blinks++;
          start = i;
        }
        if (start && !value) {
          assert.ok(i - start <= 0.24 * fps);
          start = 0;
        }
      }
      assert.ok(blinks >= 19 && blinks < 28);
    }
  }
});

test('a speaker closes both lips at a stop and leaves space between thoughts', () => {
  const sample = lipCurve('O…O');
  const cue = { open: 0, round: 0 };
  sample(cue, 0.12);
  assert.ok(cue.open > 0.6 && cue.round > 0.7);
  for (const t of [0.4, 0.5, 0.57]) {
    sample(cue, t);
    assert.deepEqual(cue, { open: 0, round: 0 });
  }
  sample(cue, 0.75);
  assert.ok(cue.open > 0.55 && cue.round > 0.65);
  for (const s of ['M', 'P', 'B', '', ' ']) {
    const close = lipCurve(s);
    for (const t of [-0.1, 0, 0.35, 0.7, 1, 1.2]) {
      close(cue, t);
      assert.deepEqual(cue, { open: 0, round: 0 });
    }
  }
});

test('street replies ease into each new sound, independent of the frame rate', () => {
  const cue = { open: 0, round: 0 };
  for (const role of Object.values(jobs)) {
    for (const text of [...role.work, ...role.advice, ...role.reply, ...role.thanks]) {
      const sample = lipCurve(text), replay = lipCurve(text);
      const frames = Math.round(60 * Math.max(1.45, text.length * 0.053 + 0.32));
      let peak = 0;
      for (let i = 0; i <= frames; i++) {
        const prev = cue.open;
        sample(cue, i / frames);
        peak = Math.max(peak, cue.open);
        assert.ok(cue.open >= 0 && cue.open <= 0.85 && cue.round >= 0 && cue.round <= 0.8);
        assert.ok(Math.abs(prev - cue.open) < 0.55, text);
        if (i % 4 === 0) {
          const other = { open: 0, round: 0 };
          replay(other, i / frames);
          assert.deepEqual(other, cue);
        }
      }
      assert.ok(peak > 0.4, text);
      assert.deepEqual(cue, { open: 0, round: 0 });
      sample(cue, 0);
      assert.deepEqual(cue, { open: 0, round: 0 });
    }
  }
});
