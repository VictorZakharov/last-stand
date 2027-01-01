// Tower conversations take place outdoors, outside the room voices' acoustic spaces.
import { audioContext, effectsOutput } from '../core/audio';
import { decode } from './voiceDecode';

const recordings = import.meta.glob<string>('./watch/*.{mp3,webm}', { eager: true, import: 'default', query: '?url&no-inline' });
let cancel: AbortController | undefined;

export function stopWatchLine(): void {
  cancel?.abort();
  cancel = undefined;
}

export function watchLine(id: string, key: string): boolean {
  stopWatchLine();
  const stem = './watch/' + id + '-' + (key === 'hello' || key === 'again' ? key + '0' : key);
  const clip = { url: recordings[stem + '.mp3'], opus: recordings[stem + '.webm'] };
  if (!clip.url) return false;
  const ctx = audioContext(), out = effectsOutput();
  if (!ctx || !out) return true;
  cancel = new AbortController();
  const { signal } = cancel;
  void (async () => {
    try {
      const take = await decode(ctx, clip, signal);
      if (signal.aborted) return;
      const source = ctx.createBufferSource(), gain = ctx.createGain();
      source.buffer = take;
      source.connect(gain).connect(out);
      const fade = () => {
        gain.gain.setTargetAtTime(0, ctx.currentTime, 0.012);
        source.stop(ctx.currentTime + 0.065);
      };
      signal.addEventListener('abort', fade, { once: true });
      source.onended = () => {
        signal.removeEventListener('abort', fade);
        source.disconnect();
        gain.disconnect();
      };
      source.start();
    } catch (error) {
      if (!signal.aborted && import.meta.env.DEV) console.warn('Watch dialogue', error);
    }
  })();
  return true;
}
