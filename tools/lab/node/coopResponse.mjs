// The first remote frame that shows a deliberate move, in the lab's shared frame clock.
const MIN_MOVE = 0.04; // metres along the intended move, beyond rounding and idle jitter
const PRESSES = 20;

/** Verify both ends of every press. A missing or drifting partner cannot count as a fast response. */
export function responses(source, remote, frameMs) {
  const starts = [];
  for (let i = 1; i < source.length; i++) {
    if (source[i].response.pressed && !source[i - 1].response.pressed) starts.push(i);
  }
  const times = [];
  for (const [n, i] of starts.entries()) {
    const origin = source[i - 1].self;
    const end = source[i + 11]?.self;
    const base = remote[i - 1]?.response.root;
    if (!base || !end || Math.hypot(base[0] - origin[0], base[1] - origin[1]) > MIN_MOVE) continue;
    const x = end[0] - origin[0], z = end[1] - origin[1];
    const length = Math.hypot(x, z);
    if (length < 0.25) continue;
    for (let j = i; j < (starts[n + 1] ?? remote.length); j++) {
      const p = remote[j].response.root;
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
  const a = responses(host, guest, frameMs), b = responses(guest, host, frameMs);
  const times = a.concat(b).sort((x, y) => x - y);
  const at = q => Math.round(times[Math.ceil(times.length * q) - 1]);
  const line = `input to remote draw: ${a.length} + ${b.length} starts, ` +
    `${at(0.5)} / ${at(0.95)} / ${at(1)} ms (median / p95 / max)`;
  const problem = a.length !== PRESSES || b.length !== PRESSES || !times[0] ? 'missing a drawn response' : null;
  return { line, problem };
}
