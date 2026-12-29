// A whole game callback includes input, simulation, UI, rendering and work
// after the draw. Do not add nested spans or count a wait for browser refresh.
export const LIMIT = 20;

/** Chrome's user-timing timestamps straddle the step. Only --work gates on their thread clocks. */
export function threadMark(label: string, edge: 'start' | 'end'): void {
  const name = 'lab-frame/' + label + '/' + edge;
  performance.mark(name);
  performance.clearMarks(name);
}

/** Reject even a single late callback in strict mode, comparing before rounding. */
export function callbacks(label: string, frames: readonly number[], strict: boolean, problems: string[]): string {
  if (!frames.length || frames.some(t => !Number.isFinite(t) || t <= 0)) {
    throw new Error(label + ': missing callback time');
  }
  const missed = frames.filter(t => t >= LIMIT).length;
  const peak = Math.max(...frames);
  const report = `${label}: ${missed}/${frames.length} at least ${LIMIT} ms, `
    + `peak ${peak.toFixed(2)} ms at #${frames.indexOf(peak) + 1}`;
  if (strict && missed) problems.push(report);
  return report;
}

/** Match the planted message's own time. Other callbacks and layout can make its frame much longer. */
export function plantedMessage(frame: string, ms: number): boolean {
  const script = /, the longest (\d+): MessagePort\.onmessage\b/.exec(frame);
  return !!script && Math.abs(Number(script[1]) - ms) < ms / 4;
}
