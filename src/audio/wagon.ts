// The introductory scene crosses the village boundary. Its voices belong
// to the shot, independent of the current room and its shop conversations.
import { audioContext, playClip, type ClipPlaying } from '../core/audio';
import { CRIES, THANKS_END, WAGON_LINES, type WagonCry, type WagonTake } from '../data/wagonSpeech';
import { audioFiles, decode } from './recording';

const files = import.meta.glob<string>(['./castle/rowan-*.{mp3,webm}', './odo/{enter2,leave2}.{mp3,webm}'],
  { eager: true, query: '?url&no-inline', import: 'default' });
const ready = new Map<WagonTake, AudioBuffer>();
let current: WagonTake | undefined, playing: ClipPlaying | null = null;
let abort: AbortController | undefined;
let pending = 0;
let waited = 0;

/** The take actually started, independent of which subtitle is visible. */
export const activeWagonTake = () => playing ? current : undefined;

// Hold only the lead-in, never a speaking face. A slow connection gets a
// short grace period. Offline players can always continue with captions.
export function waitingForWagonVoices(dt: number) {
  if (!pending) return false;
  waited += dt;
  return waited < 1.6;
}

export function warmWagonVoices(road = false) {
  const ctx = audioContext();
  if (!ctx || abort) return;
  const { signal } = abort = new AbortController();
  waited = 0;
  const takes: WagonTake[] = road ? Object.keys(CRIES) as WagonCry[] : [...WAGON_LINES.map(l => l.take), 'home'];
  for (const take of takes) {
    if (ready.has(take)) continue;
    pending++;
    const path = take === 'enter2' || take === 'leave2' ? './odo/' + take : './castle/rowan-' + take;
    decode(ctx, audioFiles(files, path), signal)
      .then(buffer => { if (!signal.aborted) ready.set(take, buffer); })
      .catch(() => { /* Subtitles remain available offline. */ })
      .finally(() => { if (!signal.aborted) pending--; });
  }
}

export function wagonVoice(take?: WagonTake, seconds = 0) {
  if (current !== take) {
    playing?.end(0.045);
    playing = null;
    current = take;
  }
  if (!take || playing) return;
  const buffer = ready.get(take);
  if (!buffer) return;
  // Allow a missed frame or late decode when the whole spoken sentence
  // still fits. Don't start halfway through a word or cut off its ending.
  const line = WAGON_LINES.find(l => l.take === take);
  const window = line ? line.end - line.at : take === 'home' ? THANKS_END : CRIES[take as WagonCry].end;
  if (seconds <= Math.max(0.15, window - buffer.duration + 0.08)) {
    playing = playClip(buffer, { wet: 0, combat: true });
  }
}

export function stopWagonVoices() {
  wagonVoice();
  abort?.abort();
  abort = undefined;
  pending = 0;
}
