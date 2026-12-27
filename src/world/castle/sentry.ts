/** A quiet watch. Check one side, hold it briefly, then come back more slowly.
 * Stagger both the start and the interval so neighbours don't scan in unison. */
export function watchTurn(seconds: number, offset: number): number {
  const period = 31 + offset % 7;
  const time = (seconds + offset) % period;
  const right = time >= period * 0.56;
  const elapsed = right ? time - period * 0.56 : time;
  if (elapsed >= 2.6) return 0;
  const u = Math.min(1, elapsed / 0.55, (2.6 - elapsed) / 0.95);
  return (right ? -0.25 : 0.31) * u * u * (3 - 2 * u);
}
