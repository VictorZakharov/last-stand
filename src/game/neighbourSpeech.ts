import type { SocialCue } from './social';

// A long pause at the reply buttons is still a conversation. Give each
// listener their own cadence. Do not start a new cycle at each answer.
export function listenerBlink(seconds: number, phase: number) {
  const period = 3.46 + 0.97 * phase;
  const local = (seconds + 0.23 * Math.sin(seconds * 0.89 + phase)) % period;
  const peak = 1.18 + 1.65 * phase;
  const w = Math.max(0, 1 - Math.abs(local - peak) / (local < peak ? 0.065 : 0.127));
  return w * w * (3 - 2 * w);
}

export function expression(cue: SocialCue, dt: number, asking: boolean, friendly: boolean) {
  const lift = cue.speaking && asking ? 0.34 : 0;
  const smile = cue.speaking && friendly ? 0.42 : 0;
  cue.brow = lift + ((cue.brow ?? 0) - lift) * Math.exp(-dt * 7);
  cue.smile = smile + ((cue.smile ?? 0) - smile) * Math.exp(-dt * (smile ? 5 : 3));
  // A listener at rest skips deforming and uploading the whole portrait.
  // End each decay once the largest remaining movement is below a micron.
  if (!lift && cue.brow < 0.0001) cue.brow = 0;
  if (!smile && cue.smile < 0.0001) cue.smile = 0;
}

/** Unrecorded replies on the resident's full conversation card. The card
 * stays until another choice, but the face settles when the line ends. */
export function captionPose(words: string, clock?: () => number | undefined) {
  const lips = lipCurve(words);
  const seconds = Math.max(1.45, words.length * 0.053 + 0.32);
  const asking = words.endsWith('?');
  const pose = { open: 0, round: 0, smile: 0, brow: 0 };
  let elapsed = 0;
  return (dt: number) => {
    const position = clock?.();
    if (elapsed >= seconds && position === undefined) {
      pose.open = pose.round = pose.brow = 0;
      return pose;
    }
    elapsed += dt;
    const part = position ?? Math.min(1, elapsed / seconds);
    lips(pose, part);
    pose.brow = asking && part > 0.55 && part < 1 ? 0.3 * Math.sin(Math.PI * (part - 0.55) / 0.45) ** 2 : 0;
    return pose;
  };
}

// Unvoiced street lines only. Let the jaw travel into a vowel and settle
// on a consonant. A caption lasts as long as before. Do the work once per
// line, then sample the same curve whichever frame rate the player gets.
export function lipCurve(words: string) {
  const text = words.toLowerCase();
  const stop = [0], gap = [0], round = [0];
  let duration = 0;
  for (const ch of text) {
    const vowel = 'aeiouy'.includes(ch);
    const closed = 'mpb'.includes(ch);
    const rest = ' .,;!?…:—'.includes(ch);
    const length = rest ? (ch === ' ' ? 0.62 : 3.15) : vowel ? 1.52 : closed ? 1.16 : 0.78;
    // Sample the centre of each sound. A longer pause has a flat middle.
    if (length > 2) {
      stop.push(duration + 0.55);
      gap.push(0);
      round.push(0);
    }
    stop.push(duration + (length > 2 ? length - 0.55 : length / 2));
    gap.push(rest || closed ? 0 : ch === 'a' ? 0.84 : vowel ? 0.62 : 'fv'.includes(ch) ? 0.12 : 0.29);
    round.push('ouw'.includes(ch) ? 0.78 : vowel ? 0.1 : 0);
    duration += length;
  }
  stop.push(duration + 0.85);
  gap.push(0);
  round.push(0);
  let i = 0;
  return (cue: Pick<SocialCue, 'open' | 'round'>, progress: number) => {
    const t = Math.min(1, Math.max(0, progress)) * stop[stop.length - 1];
    while (i && stop[i] > t) i--;
    while (stop[i + 1] < t) i++;
    const part = (t - stop[i]) / (stop[i + 1] - stop[i]);
    const w = part * part * (3 - 2 * part);
    cue.open = gap[i] + w * (gap[i + 1] - gap[i]);
    cue.round = round[i] + w * (round[i + 1] - round[i]);
  };
}
