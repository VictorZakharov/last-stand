// Tower conversations take place outdoors, outside the room voices' acoustic spaces.
import { audioContext, effectsOutput } from '../core/audio';

const recordings = import.meta.glob<string>('./watch/*.mp3', { eager: true, import: 'default', query: '?url' });
let cancel: AbortController | undefined;

export function stopWatchLine(): void {
  cancel?.abort();
  cancel = undefined;
}

export function watchLine(id: string, key: string): boolean {
  stopWatchLine();
  const file = recordings['./watch/' + id + '-' + (key === 'hello' || key === 'again' ? key + '0' : key) + '.mp3'];
  if (!file) return false;
  const ctx = audioContext(), out = effectsOutput();
  if (!ctx || !out) return true;
  cancel = new AbortController();
  const { signal } = cancel;
  void (async () => {
    try {
      const response = await fetch(file, { signal });
      if (!response.ok) return;
      const take = await ctx.decodeAudioData(await response.arrayBuffer());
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
