// Hold the cloth still while reaching. Anchor each sound to the sliding
// portion of a stroke, clear of both the approach and the release.
export const CLOTH_H = 0.039;
export const CLOTH_REACH = 1;
const halfStroke = (scrub: boolean) => Math.PI / (scrub ? 7.4 : 3.5);

export function wipePhase(at: number, duration: number, scrub: boolean) {
  const time = Math.max(0, Math.min(at - CLOTH_REACH, duration - 2 * CLOTH_REACH));
  return time * Math.PI / halfStroke(scrub);
}

export function clothCues(before: number, at: number, duration: number, scrub: boolean, play: (t: number) => void) {
  const step = halfStroke(scrub), first = CLOTH_REACH + 0.04;
  const end = Math.min(at, duration - CLOTH_REACH - (scrub ? 0.17 : 0.25));
  const next = Math.max(0, Math.floor((before - first) / step) + 1);
  for (let k = next; first + k * step <= end; k++) {
    const cue = first + k * step;
    if (cue > before) play(cue);
  }
}
