// A deterministic counterpart to coop response,walk. Exercise every step of the real player
// track through ordered bursts without needing to draw two browser games for every link seed.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { stepVelocity } from '../../../src/entities/movement.ts';
import { HeroMotion, Steering } from '../../../src/net/heroMotion.ts';
import { Smoother, Timeline, Track } from '../../../src/net/timeline.ts';
import { Way, seededRandom } from '../node/coop.mjs';
import { follow } from '../node/coopJudge.mjs';

const frame = 1000 / 60;
const directions = {
  starts(i) {
    return (i % 49 < 12) ? [Math.floor(i / 49) % 2 ? -6 : 6, 0] : [0, 0];
  },
  circles(i) {
    const angle = Math.floor(i / 12) * Math.PI / 4;
    return [6 * Math.cos(angle), 6 * Math.sin(angle)];
  },
  turns(i) {
    const j = i % 80;
    return j < 30 ? [-4, 4] : j < 60 ? [4, 4] : [0, 0];
  },
};

function replay(path, ping, jitter, seed) {
  const way = new Way({ delay: ping / 2, jitter, random: seededRandom(seed) });
  const track = new Track(), clock = new Timeline(50), smooth = new Smoother();
  const motion = new HeroMotion(), sender = new Steering();
  const v = { x: 0, z: 0 }, pending = [], source = [], body = [], visible = [];
  const round = n => Math.round(n * 100) / 100;
  let x = 0, z = 0;
  for (let i = -120; i < 960; i++) {
    const t = (i + 120) * frame;
    const [gx, gz] = i < 0 ? [0, 0] : path(i);
    const goal = { x: gx, z: gz };
    stepVelocity(v, goal, frame / 1000);
    x += v.x * frame / 1000;
    z += v.z * frame / 1000;
    const data = { t, x: round(x), z: round(z), vx: round(v.x), vz: round(v.z), f: 0, mv: sender.sent(goal, false) };
    pending.push(...way.carry([{ at: t, data }]));
    while (pending[0]?.due <= t) {
      const { data: state, due } = pending.shift();
      clock.heard(state.t, due);
      clock.closeUp(state.t, 60);
      track.add(state.t, state, state);
    }
    const at = clock.advance(t), pose = {};
    if (!track.at(at, pose)) continue;
    const combat = smooth.follow(pose, track, frame / 1000, {});
    const model = motion.sample(track, at, combat) ?? combat;
    if (i < 0) continue;
    source.push([x, z]);
    body.push([combat.x, combat.z]);
    visible.push([model.x, model.z]);
  }
  const latency = points => {
    const times = [];
    for (let i = 49; i < 940; i += 49) {
      const sign = Math.sign(path(i)[0]);
      const at = points.slice(i, i + 25).findIndex(p => (p[0] - points[i - 1][0]) * sign >= 0.04);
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

for (const [name, path] of Object.entries(directions)) for (const [ping, jitter] of [[80, 20], [300, 60]]) {
  test(`${name} at ${ping} ms RTT keeps a smooth, earlier visual track`, t => {
    const results = [1, 27, 155, 723].map(seed => replay(path, ping, jitter, seed));
    const summary = key => {
      const samples = results.map(r => r[key]);
      const mean = k => samples.reduce((total, s) => total + s[k], 0) / samples.length;
      return (name === 'starts' ? `${Math.round(mean('ms'))} ms, ` : '') +
        `${mean('delay').toFixed(2)} frames, ${(60 * mean('rough')).toFixed(3)} m/s RMS, ` +
        `${(100 * Math.max(...samples.map(s => s.jump))).toFixed(1)} cm max`;
    };
    t.diagnostic(`${summary('old')} → ${summary('current')}`);
    const gain = key => results.reduce((sum, { old, current }) => sum + old[key] - current[key], 0) / results.length;
    assert.ok(gain('rough') > 0, 'RMS speed error across the four links must fall');
    if (name === 'starts') assert.ok(gain('ms') >= 2 * frame - 0.01, 'save two frames on average');
    for (const { old, current } of results) {
      assert.ok(current.delay < old.delay);
      assert.ok(current.jump < current.sourceJump + 0.04);
    }
  });
}
