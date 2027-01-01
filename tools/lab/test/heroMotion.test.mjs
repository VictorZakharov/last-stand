// A deterministic counterpart to coop response,walk. Exercise every step of the real player
// track through ordered bursts without needing to draw two browser games for every link seed.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { test } from 'node:test';
import { pathToFileURL } from 'node:url';
import { stepVelocity } from '../../../src/entities/movement.ts';
import { HeroMotion, Steering } from '../../../src/net/heroMotion.ts';
import { ReportClock, Smoother, Timeline, Track } from '../../../src/net/timeline.ts';
import { Way, seededRandom } from '../node/coop.mjs';
import { follow } from '../node/coopJudge.mjs';

// Compare two versions against exactly the same browser reports. Seeding the jitter alone
// isn't sufficient because other game traffic also consumes the link's random numbers.
function playWalk(own, other, hz, Motion) {
  const track = new Track(), model = new Motion();
  const source = [], predicted = [], replay = [], clear = [];
  for (const [i, frame] of other.entries()) {
    const { reports, at, behind, combat } = frame.motion;
    for (const row of reports) track.add(row.t, row, row);
    const blocked = i > 0 && !clear[i - 1];
    const point = track.dataAt(at)?.mv ? model.sample(track, at, combat, behind, blocked) : model.reset();
    source.push(own[i].roots.self);
    const target = frame.motion.predicted;
    predicted.push(target);
    replay.push([point?.x ?? combat.x, point?.z ?? combat.z]);
    const [x, z] = frame.roots.partner;
    const slide = frame.motion.slide;
    clear.push(!slide && Math.hypot(x - target[0], z - target[1]) < 1e-6);
    if (point?.point && slide) {
      [point.point.x, point.point.z] = frame.roots.partner;
      [point.vx, point.vz] = slide;
    }
  }
  // Allow one second for the correction carried over from the countdown to settle.
  assert.ok(replay.length >= 4 * hz);
  const difference = replay.slice(hz).map(([x, z], i) =>
    Math.hypot(x - predicted[i + hz][0], z - predicted[i + hz][1]));
  const result = follow(replay, source);
  assert.ok(!result.still && Number.isFinite(result.rough));
  // Measure both versions on the exact same frames that needed no wall correction in the recording.
  const open = follow(replay.map((p, i) => clear[i] ? p : null), source);
  assert.ok(Number.isFinite(open.rough));
  const max = Math.max(...difference);
  const worst = hz + difference.indexOf(max);
  return { rms: result.rough * hz, open: open.rough * hz, count: clear.filter(Boolean).length, max, worst };
}

const root = process.env.COOP_COMPARE;
const before = root && await import(pathToFileURL(resolve(root, 'src/net/heroMotion.ts')).href);
if (process.env.COOP_WALK) {
  const { host, guest, hz } = JSON.parse(readFileSync(process.env.COOP_WALK, 'utf8'));
  for (const [role, own, other] of [['host', host, guest], ['guest', guest, host]]) {
    test(`${role} walk replay matches the recorded prediction at ${hz} Hz`, t => {
      const roots = other.map(f => f.roots.partner);
      const visible = follow(roots, own.map(f => f.roots.self));
      const mm = roots.map(([x, z], i) => {
        const [px, pz] = other[i].motion.predicted;
        return 1000 * Math.hypot(x - px, z - pz);
      });
      const rms = Math.sqrt(mm.reduce((sum, d) => sum + d * d, 0) / mm.length);
      const contacts = mm.filter(d => d >= 0.001).length;
      const ms = Math.round(1000 * visible.delay / hz);
      t.diagnostic(`drawn: ${(visible.rough * hz).toFixed(4)} m/s RMS at ${ms} ms, ` +
        `${contacts} / ${mm.length} frames corrected, ${rms.toFixed(2)} mm RMS, ${Math.max(...mm).toFixed(2)} mm peak`);
      const show = (label, Motion) => {
        const r = playWalk(own, other, hz, Motion);
        t.diagnostic(`${label}: ${r.rms.toFixed(4)} m/s RMS, ${r.open.toFixed(4)} across ${r.count} clear frames, ` +
          `${(100 * r.max).toFixed(3)} cm max from recorded prediction at frame ${r.worst}`);
        return r;
      };
      if (before) show('comparison', before.HeroMotion);
      assert.ok(show('recording build', HeroMotion).max < 0.01, 'replay diverged from the captured walk');
    });
  }
}

const directions = {
  starts(i) {
    return (i % 49 < 12) ? [Math.floor(i / 49) % 2 ? -6 : 6, 0] : [0, 0];
  },
  circles(i) {
    const angle = Math.floor(i / 12) * Math.PI / 4;
    return [6 * Math.cos(angle), 6 * Math.sin(angle)];
  },
  analog(i) {
    const angle = i / 30;
    return [6 * Math.cos(angle), 6 * Math.sin(angle)];
  },
  turns(i) {
    const j = i % 80;
    return j < 30 ? [-4, 4] : j < 60 ? [4, 4] : [0, 0];
  },
  reversals(i) {
    return [i % 60 < 30 ? 6 : -6, 0];
  },
};

function replay(path, ping, jitter, seed, fps, relay, Motion = HeroMotion) {
  const frame = 1000 / fps, reports = new ReportClock(60);
  const random = seededRandom(seed);
  const way = new Way({ delay: ping / 2, jitter, random });
  const down = relay && new Way({ delay: ping / 2, jitter, random });
  const track = new Track(), clock = new Timeline(50), smooth = new Smoother();
  const motion = new Motion(), sender = new Steering();
  const v = { x: 0, z: 0 }, pending = [], source = [], body = [], visible = [];
  const round = n => Math.round(n * 100) / 100;
  let x = 0, z = 0;
  for (let i = -2 * fps; i < 16 * fps; i++) {
    const t = (i + 2 * fps) * frame;
    const [gx, gz] = i < 0 ? [0, 0] : path(Math.floor(i * 60 / fps));
    const goal = { x: gx, z: gz };
    stepVelocity(v, goal, frame / 1000);
    x += v.x * frame / 1000;
    z += v.z * frame / 1000;
    if (reports.due(1 / fps) || sender.changed(goal)) {
      const data = { t, x: round(x), z: round(z), vx: round(v.x), vz: round(v.z), f: 0, mv: sender.sent(goal, false) };
      const [packet] = way.carry([{ at: t, data }]);
      pending.push(down ? down.carry([{ at: packet.due, data }])[0] : packet);
    }
    while (pending[0]?.due <= t) {
      const { data: state, due } = pending.shift();
      clock.heard(state.t, due);
      clock.closeUp(state.t, 60);
      track.add(state.t, state, state);
    }
    const at = clock.advance(t), pose = {};
    if (!track.at(at, pose)) continue;
    const combat = smooth.follow(pose, track, frame / 1000, {});
    const model = motion.sample(track, at, combat, clock.behind) ?? combat;
    if (i < 0) continue;
    source.push([x, z]);
    body.push([combat.x, combat.z]);
    visible.push([model.x, model.z]);
  }
  const latency = points => {
    const times = [];
    for (let j = 49; j < 940; j += 49) {
      const i = Math.ceil(j * fps / 60), sign = Math.sign(path(j)[0]);
      const at = points.slice(i, i + Math.ceil(25 * fps / 60)).findIndex(p => (p[0] - points[i - 1][0]) * sign >= 0.04);
      assert.ok(at >= 0);
      times.push((at + 1) * frame);
    }
    return times.sort((a, b) => a - b)[9];
  };
  const result = { old: follow(body, source), current: follow(visible, source) };
  if (path === directions.starts) {
    result.old.ms = latency(body);
    result.current.ms = latency(visible);
  }
  return result;
}

const links = [[60, 80, 20], [60, 300, 60], [60, 80, 0], [144, 80, 20], [144, 300, 60], [144, 80, 0],
  [60, 80, 10, true], [144, 80, 10, true]];
for (const [name, path] of Object.entries(directions)) for (const [fps, ping, jitter, relay] of links) {
  test(`${name} at ${fps} Hz, ${ping} ms RTT${relay ? ' per player' : ''}, ${jitter} ms jitter`, t => {
    const results = [1, 27, 155, 723].map(seed => {
      const result = replay(path, ping, jitter, seed, fps, relay);
      if (before) result.comparison = replay(path, ping, jitter, seed, fps, relay, before.HeroMotion).current;
      return result;
    });
    const summary = key => {
      const samples = results.map(r => r[key]);
      const mean = k => samples.reduce((total, s) => total + s[k], 0) / samples.length;
      return (name === 'starts' ? `${Math.round(mean('ms'))} ms, ` : '') +
        `${mean('delay').toFixed(2)} frames, ${(fps * mean('rough')).toFixed(3)} m/s RMS, ` +
        `${(100 * Math.max(...samples.map(s => s.jump))).toFixed(1)} cm max`;
    };
    t.diagnostic(`${summary('old')} → ${summary('current')}`);
    if (before) t.diagnostic(`comparison: ${summary('comparison')}`);
    const gain = key => results.reduce((sum, { old, current }) => sum + old[key] - current[key], 0) / results.length;
    assert.ok(gain('rough') > 0, 'RMS speed error across the four links must fall');
    if (name === 'starts') assert.ok(gain('ms') >= 2000 / fps - 0.01, 'save two frames on average');
    for (const { old, current } of results) {
      assert.ok(current.delay < old.delay);
      assert.ok(current.jump < current.sourceJump + 0.04);
    }
  });
}
