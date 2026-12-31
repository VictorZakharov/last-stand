// A partner played out from a crowd's reports, one in four of them (timeline.ts, villageReports.ts).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ReportClock, Smoother, Timeline, Track, type Pose } from './timeline.ts';
import { FAR_EVERY } from './villageReports.ts';

/** the game's reports, 20 a second, and its frames */
const EVERY = 50;
const FRAME = 1000 / 60;
const SPEED = 4.8;
/** he turns back every two seconds */
const TURNS = 2000;

test('a fast clock keeps its interpolation interval at different display rates', () => {
  for (const fps of [30, 60, 144]) {
    const clock = new Timeline(50);
    let sent = 0;
    for (let i = 0; i < fps * 15; i++) {
      const now = i * 1000 / fps;
      while (sent <= now) {
        clock.world(sent, 60, sent);
        sent += FRAME;
      }
      const at = clock.advance(now);
      assert.ok(Math.abs(now - at - clock.behind) < 4.1, `${fps} fps at ${now}`);
    }
  }
});

test('fast playout follows actual sender cadence and reserves more on a jittery connection', () => {
  function margin(period: number, jitter: number) {
    const clock = new Timeline(EVERY);
    for (let i = 0; i < 600; i++) {
      const t = i * period, now = t + 40 + (i % 5) * jitter / 4;
      clock.world(t, 60, now);
      clock.advance(now);
    }
    return clock.behind;
  }
  assert.ok(margin(1000 / 60, 0) < 21);
  assert.ok(margin(1000 / 60, 40) > 54);
  assert.ok(margin(1000 / 30, 0) > 36);
});

test('incremental delay rank matches sorting through duplicate arrivals and window expiry', () => {
  const clock = new Timeline(EVERY);
  const history: { at: number; delay: number }[] = [];
  let wanted = NaN;
  let fastest = Infinity;
  for (let now = 0; now < 24000; now += 20) {
    const delay = now % 2000 < 1500 ? 20 : 20 + (now % 37);
    clock.heard(now - delay, now);
    clock.advance(now);
    history.push({ at: now, delay });
    while (now - history[0].at > 8000) history.shift();
    const sorted = history.map(v => v.delay).sort((a, b) => a - b);
    fastest = Math.min(fastest, delay) + (now ? 0.04 : 0);
    const late = sorted[Math.floor(sorted.length * 0.98)] - fastest;
    const target = EVERY + Math.max(15, late);
    wanted = now ? wanted + Math.max(-0.2, Math.min(0.8, target - wanted)) : target;
    assert.ok(Math.abs(clock.behind - wanted) < 0.0001, `at ${now}`);
  }
});

test('a 20 Hz sender keeps the fraction of a frame and discards a stall', () => {
  for (const fps of [15, 20, 30, 60, 75, 90, 120, 144]) {
    const clock = new ReportClock(20);
    let sent = 0;
    for (let i = 0; i < fps * 10; i++) if (clock.due(1 / fps)) sent++;
    assert.equal(sent, Math.min(fps, 20) * 10, `${fps} frames a second`);
    assert.ok(clock.due(2));
    assert.equal(clock.due(0.049), false);
    assert.ok(clock.due(0.001));
  }
});

test('the dedicated fight saves one sixtieth of a second of playout delay on a steady link', () => {
  function play(hz?: number): number {
    const clock = new Timeline(EVERY);
    clock.world(1000, hz, 1040);
    return clock.advance(1040);
  }
  assert.ok(Math.abs(play(30) - play() - 1000 / 60) < 1e-6);
  for (const unknown of [0, -1, 20, Infinity]) assert.equal(play(unknown), play());
});

/** Where a hero running to and fro is at `t` (ms). */
function runner(t: number): Pose {
  const lap = t % (2 * TURNS);
  const back = lap > TURNS;
  return { x: SPEED * (back ? 2 * TURNS - lap : lap) / 1000, z: 0, vx: back ? -SPEED : SPEED, vz: 0, f: 0 };
}

/** How far what's drawn of him is eased from what his reports say (m). */
function off(smoother: Smoother): number {
  const { offX, offZ } = smoother as unknown as { offX: number; offZ: number };
  return Math.hypot(offX, offZ);
}

/** The largest correction of him over 20 s (m), one report in `every` heard, 40 to 60 ms late; `told` whether his
 *  timeline is told of each. Left out: the first 15 s, as it eases back to where they allow. */
function worst(every: number, told: boolean): number {
  const clock = new Timeline(EVERY);
  const track = new Track();
  const smoother = new Smoother();
  const out = { x: 0, z: 0, vx: 0, vz: 0, f: 0 };
  const onWay: { due: number; t: number }[] = [];
  let sent = 0;
  let largest = 0;
  for (let now = 0; now < 35_000; now += FRAME) {
    while (sent * EVERY <= now) {
      const t = sent * EVERY;
      if (sent % every === 0) onWay.push({ due: t + 40 + (sent * 7) % 20, t });
      sent++;
    }
    while (onWay[0]?.due <= now) {
      const { t } = onWay.shift()!;
      clock.heard(t, now);
      if (told) clock.placed(t);
      track.add(t, runner(t), undefined);
    }
    const pose = { ...out };
    if (!clock.started || !track.at(clock.advance(now), pose)) continue;
    const before = off(smoother);
    smoother.follow(pose, track, FRAME / 1000, out);
    if (now > 15_000) largest = Math.max(largest, off(smoother) - before);
  }
  return largest;
}

test('heard one report in four, a hero who turns back is still played true', () => {
  assert.ok(worst(1, true) < 0.02, `every report: ${worst(1, true)} m`);
  assert.ok(worst(FAR_EVERY, true) < 0.1, `one in four: ${worst(FAR_EVERY, true)} m`);
  assert.ok(worst(FAR_EVERY, false) > 0.3, `untold, he is carried past his turn: ${worst(FAR_EVERY, false)} m`);
});

/** How far behind a hero is played (ms) a tenth of a second after he's reported in full again, `rest` ms after the last
 *  of his reports a second apart, each 40 ms on its way. */
function lagAfter(rest: number): number {
  const clock = new Timeline(EVERY);
  const resumes = 5000 + rest;
  const stamps = [0, 1000, 2000, 3000, 4000, 5000];
  for (let t = resumes; t <= resumes + 100; t += EVERY) stamps.push(t);
  let now = 0;
  let playing = NaN;
  for (; now < resumes + 140; now += FRAME) {
    while (stamps[0] + 40 <= now) clock.heard(stamps.shift()!, now);
    playing = clock.advance(now);
  }
  return now - playing;
}

test('an unseen hero, seen again, is played on time at once', () => {
  for (const rest of [100, 250, 350, 500, 700, 950]) {
    assert.ok(lagAfter(rest) < 200, `${rest} ms after his last: ${lagAfter(rest)} ms behind`);
  }
});

test('a late link is eased back from, never jumped', () => {
  const clock = new Timeline(EVERY);
  let sent = 0;
  let fastest = 0;
  for (let now = 0; now < 8000; now += FRAME) {
    // (everything sent from 4 s on is kept back half a second, then comes at once)
    const late = now > 4000 && now < 4500;
    while (!late && sent + 40 <= now) {
      clock.heard(sent, now);
      sent += EVERY;
    }
    clock.advance(now);
    if (now > 4500) fastest = Math.max(fastest, clock.rate);
  }
  assert.ok(fastest < 1.06, `its clock ran ${fastest} times as fast`);
});

test('off to a run, he is played as close behind as every report allows at once', () => {
  const clock = new Timeline(EVERY);
  let now = 0;
  for (; now < 10_000; now += FAR_EVERY * EVERY) {
    clock.heard(now, now + 40);
    clock.placed(now);
    clock.advance(now + 40);
  }
  assert.ok(clock.behind > FAR_EVERY * EVERY);
  clock.closeUp();
  clock.heard(now, now + 40);
  clock.advance(now + 40);
  assert.ok(clock.behind < 2 * EVERY, `${clock.behind} ms behind`);
});

test('a number his reports carry moves evenly between two of them, and on past the last for a while', () => {
  const track = new Track<number>();
  const read = (before: number, after: number, share: number): number => before + (after - before) * share;
  assert.equal(track.between(0, read), 0);
  for (const t of [100, 150, 200]) track.add(t, runner(t), t / 100);
  assert.equal(track.between(50, read), 1);
  assert.ok(Math.abs(track.between(125, read) - 1.25) < 1e-9);
  assert.equal(track.between(150, read), 1.5);
  assert.equal(track.between(200, read), 2);
  assert.ok(Math.abs(track.between(260, read) - 2.6) < 1e-9);
  assert.equal(track.between(9000, read), track.between(350, read));
});
