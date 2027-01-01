// The first remote frame that shows a deliberate move, in the lab's shared frame clock.
const MIN_MOVE = 0.04; // metres along the intended move, beyond rounding and idle jitter
const PRESSES = 20;

/** Verify both ends of every press. A missing or drifting partner cannot count as a fast response. */
export function responses(source, remote, frameMs, read = s => s.response.root) {
  const starts = [];
  for (let i = 1; i < source.length; i++) {
    if (source[i].response.pressed && !source[i - 1].response.pressed) starts.push(i);
  }
  const times = [];
  for (const [n, i] of starts.entries()) {
    const origin = source[i - 1].self;
    const end = source[Math.min(i + Math.round(200 / frameMs), starts[n + 1] ?? source.length) - 1]?.self;
    const base = remote[i - 1] && read(remote[i - 1]);
    if (!base || !end || Math.hypot(base[0] - origin[0], base[1] - origin[1]) > MIN_MOVE) continue;
    const x = end[0] - origin[0], z = end[1] - origin[1];
    const length = Math.hypot(x, z);
    if (length < 0.25) continue;
    for (let j = i; j < (starts[n + 1] ?? remote.length); j++) {
      const p = read(remote[j]);
      if (!p) break;
      if ((p[0] - base[0]) * x + (p[1] - base[1]) * z < MIN_MOVE * length) continue;
      times.push((j - i + 1) * frameMs); // input at frame start, draw at frame end
      break;
    }
  }
  return times;
}

/** Input to the first remote draw in both directions, including the key's own frame. */
export function describeResponse(host, guest, frameMs) {
  const gait = [];
  if (host.some(s => s.acts?.partner?.applied)) {
    for (const [own, other] of [[host, guest], [guest, host]]) {
      for (let i = 1; i < own.length; i++) {
        if (!own[i].response.pressed || own[i - 1].response.pressed) continue;
        const moving = s => s.acts.partner?.applied?.move > 0.10;
        if (moving(other[i - 1])) continue;
        const start = other.slice(i, i + Math.ceil(500 / frameMs)).findIndex(moving);
        if (start >= 0) gait.push((start + 1) * frameMs);
      }
    }
    if (gait.length !== 2 * PRESSES) {
      const detail = [host, guest].map(samples => samples.slice(0, 84)
        .filter((_, i) => i % 3 === 0).map(s => s.acts.partner?.applied?.move.toFixed(2) ?? '-').join(' '));
      throw new Error(`incomplete partner gait: ${gait.length}, ${detail.join(' / ')}`);
    }
    gait.sort((x, y) => x - y);
  }
  const a = responses(host, guest, frameMs), b = responses(guest, host, frameMs);
  const times = a.concat(b).sort((x, y) => x - y);
  const at = q => Math.round(times[Math.ceil(times.length * q) - 1]);
  const line = `input to remote draw: ${a.length} + ${b.length} starts, ` +
    `${at(0.5)} / ${at(0.95)} / ${at(1)} ms (median / p95 / max)`;
  const problem = a.length !== PRESSES || b.length !== PRESSES || !times[0] ? 'missing a drawn response' : null;
  // The same movement on the copy used for combat. Moving the render clock must never advance hits.
  const sim = s => s.partner;
  const own = s => s.roots?.self;
  const local = responses(host, host, frameMs, own).concat(responses(guest, guest, frameMs, own));
  local.sort((x, y) => x - y);
  const positions = responses(host, guest, frameMs, sim)
    .concat(responses(guest, host, frameMs, sim)).sort((x, y) => x - y);
  const median = Math.round(positions[Math.ceil(positions.length / 2) - 1]);
  const split = host.concat(guest).reduce((max, s) => {
    const p = s.response.root, q = s.partner;
    return p && q ? Math.max(max, Math.hypot(p[0] - q[0], p[1] - q[1])) : max;
  }, 0);
  return {
    line: line + (gait.length ? `\n  gait applied: ${Math.round(gait[19])} / ${Math.round(gait[37])} ms (median / p95)` : '') +
      `\n  combat position: ${positions.length} starts, ${median} ms median, ` +
      `max visual offset ${Math.round(split * 100)} cm\n` +
      `  input to local draw: ${local.length} starts, ${Math.round(local[Math.ceil(local.length / 2) - 1])} ms median`,
    problem: problem ?? (positions.length !== 2 * PRESSES || local.length !== 2 * PRESSES
      ? 'missing a combat position or local draw' : null),
  };
}

/** Time the actual game work ahead of handing a movement report to the transport. */
export function pressure(role, samples) {
  const sent = samples.flatMap(s => s.dispatch ? [s.dispatch] : []);
  const foes = Math.max(...samples.map(s => s.foes.length));
  const stats = key => {
    const times = sent.map(s => s[key]).sort((a, b) => a - b);
    return [0.5, 0.95].map(q => times[Math.ceil(q * times.length) - 1]?.toFixed(2)).join(' / ');
  };
  return {
    line: `${role}: ${sent.length} reports with ${foes} foes, input to send ${stats('input')} ms, ` +
      `player update to send ${stats('player')} ms (median / p95, wall clock)`,
    problem: foes < 72 || sent.length < 200 || sent.some(s => s.player < 0 || s.input < s.player)
      ? 'missing enemies, player update or movement reports' : null,
  };
}

/** First pose, real replay and fire are separate events. Never count a spell that didn't fire. */
export function reactions(role, own, other, frameMs) {
  const problems = [];
  const rows = [];
  const index = f => Math.round(f * own.length / 390);
  const actual = [];
  for (const at of [30, 120, 210].map(index)) {
    const local = own.slice(at, at + index(90)).map(s => s.acts.self);
    const remote = other.slice(at, at + index(90)).map(s => s.roots?.partner && s.acts.partner);
    const skill = local.find(a => a.landed.length)?.landed[0];
    const pose = local.find(a => a.shown)?.shown;
    const first = remote.findIndex(a => a?.shown && a.shown === pose);
    if (remote.some(a => a?.applied)) {
      const applied = remote.findIndex(a => a?.applied?.action === pose);
      if (applied < first || applied < 0) problems.push(`${role} missing applied ${pose}`);
      actual.push((applied + 1) * frameMs);
    }
    const replay = remote.findIndex(a => a?.casting === skill);
    const fired = remote.findIndex(a => a?.landed.includes(skill));
    const hits = remote.flatMap(a => a?.landed ?? []);
    if (!pose || !skill || first < 0 || replay < first || fired < replay || hits.length !== 1) {
      problems.push(`${role} at ${at}: ${skill}/${pose}, pose ${first}, replay ${replay}, fires ${hits}`);
    }
    rows.push([first, replay, fired].map(i => Math.round((i + 1) * frameMs)));
  }
  const medians = [0, 1, 2].map(i => rows.map(r => r[i]).sort((a, b) => a - b)[1]);
  const blink = own.some(s => s.acts.self.landed.includes('blink'));
  const tail = other.slice(index(300));
  const cast = tail.findIndex(s => s.roots?.partner && s.acts.partner?.shown === 'cast');
  const dash = tail.findIndex(s => s.acts.partner?.landed.includes('blink'));
  const blinks = tail.flatMap(s => s.acts.partner?.landed ?? []).filter(skill => skill === 'blink');
  if (blink && (cast < 0 || dash < cast || blinks.length !== 1)) {
    problems.push(`${role} didn't show and replay Veilstep exactly once`);
  }
  const blinkPose = blink ? `blink pose / fire ${Math.round((cast + 1) * frameMs)} / ` +
    `${Math.round((dash + 1) * frameMs)} ms, ` : '';
  const origin = other[index(300) - 1]?.roots?.partner;
  const dodge = other.slice(index(300)).findIndex(s => {
    const p = s.roots?.partner;
    return origin && p && Math.hypot(p[0] - origin[0], p[1] - origin[1]) >= 0.04;
  });
  if (dodge < 0) problems.push(`${role} never moved to dodge`);
  return {
    line: `${role}: input to partner pose / replay / fire ${medians.join(' / ')} ms (median of three), ` +
      (actual.length ? `model applied ${Math.round(actual.sort((a, b) => a - b)[1])} ms, ` : '') +
      blinkPose + `${blink ? 'blink' : 'sidestep'} to remote movement ${Math.round((dodge + 1) * frameMs)} ms`,
    problems,
  };
}
