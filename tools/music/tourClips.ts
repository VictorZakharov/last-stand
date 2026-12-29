// Finding where the narrator's one take of the village tour changes stop. The voice file reads 13 stops in order with
// about 0.5 s of silence between them, and about as long between some sentences inside a stop, so silence alone can't
// tell the two apart. The script's character counts say where each stop should end (speech runs at a steady pace, so a
// stop's share of the characters is its share of the time); the boundaries are the 12 silences that fit those
// expectations best, found by dynamic programming so that no two choose the same silence and the order holds.

export interface Silence { start: number; end: number }

/** The silences ffmpeg's `silencedetect` printed, read from its log. */
export function parseSilences(log: string): Silence[] {
  const out: Silence[] = [];
  let start: number | null = null;
  for (const line of log.split(/\r?\n/)) {
    const s = /silence_start: (-?[\d.]+)/.exec(line);
    if (s) start = Math.max(0, Number(s[1]));
    const e = /silence_end: ([\d.]+)/.exec(line);
    if (e && start !== null) { out.push({
      start, end: Number(e[1]) });
      start = null;
    }
  }
  return out;
}

/** The silences that are the stops' boundaries, given the stops' text lengths and the span the speech fills (`from` to
 *  `to`, s): one silence for each boundary, in order, each distinct. A narrator keeps a steady pace, so the choice
 *  is the one whose stops all run nearest the pace of the whole (the sum of each stop's squared log-ratio to it least),
 *  found by dynamic programming over the candidates. */
export function pickBoundaries(candidates: readonly Silence[], lengths: readonly number[], from: number,
  to: number): Silence[] {
  const stops = lengths.length, n = stops - 1, m = candidates.length;
  if (m < n) throw new Error(`only ${m} silences for ${n} boundaries`);
  const pace = lengths.reduce((a, b) => a + b, 0) / (to - from);
  const mid = candidates.map((c) => (c.start + c.end) / 2);
  /** how far a stop of `length` characters over `seconds` runs from the pace (squared log-ratio) */
  const off = (length: number, seconds: number): number =>
    seconds <= 0.5 ? Infinity : Math.log(length / seconds / pace) ** 2;
  const cost = Array.from({ length: n }, () => new Array<number>(m).fill(Infinity));
  const back = Array.from({ length: n }, () => new Array<number>(m).fill(-1));
  for (let j = 0; j < m; j++) cost[0][j] = off(lengths[0], mid[j] - from);
  for (let i = 1; i < n; i++) {
    for (let j = i; j < m; j++) {
      for (let k = i - 1; k < j; k++) {
        const c = cost[i - 1][k] + off(lengths[i], mid[j] - mid[k]);
        if (c < cost[i][j]) {
          cost[i][j] = c;
          back[i][j] = k;
        }
      }
    }
  }
  let best = -1, bestCost = Infinity;
  for (let j = 0; j < m; j++) {
    const c = cost[n - 1][j] + off(lengths[stops - 1], to - mid[j]);
    if (c < bestCost) {
      bestCost = c;
      best = j;
    }
  }
  const picked: Silence[] = [];
  for (let i = n - 1, j = best; i >= 0; i--) {
    picked.unshift(candidates[j]);
    j = back[i][j];
  }
  return picked;
}
