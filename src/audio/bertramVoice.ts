// One local voice track for the first conversation. Use the playback clock even at very low frame rates.
import url from './bertram-welcome.webm?url';
import fallback from './bertram-welcome.mp3?url';
import { decode } from './voiceDecode';
import { audioContext, effectsOutput } from '../core/audio';

/** The lab steps the recorded performance frame by frame, then checks actual playback on a second opening. */
export const welcomeLab = { fixed: false };

export function bertramVoice() {
  const context = audioContext(), bus = effectsOutput('effects');
  const controller = new AbortController();
  const { signal } = controller;
  let playing: { source: AudioBufferSourceNode; gain: GainNode; at: number } | null = null;
  let loading = !!context && !!bus && !(import.meta.env.DEV && welcomeLab.fixed);
  let silentAt = 0;
  if (loading && context && bus) {
    void (async () => {
      try {
        const buffer = await decode(context, { url, fallback }, signal);
        if (signal.aborted || context.state !== 'running') return;
        const source = context.createBufferSource(), gain = context.createGain();
        source.buffer = buffer;
        source.connect(gain).connect(bus);
        source.onended = () => { source.disconnect(); gain.disconnect(); };
        const at = context.currentTime;
        source.start(at);
        playing = { source, gain, at };
      } catch {
        // Offline before the first visit, or an unavailable decoder. Keep the subtitled performance.
      } finally { loading = false; }
    })();
  }

  function stop(): void {
    controller.abort();
    loading = false;
    if (!playing || !context) return;
    playing.gain.gain.setTargetAtTime(0, context.currentTime, 0.005);
    playing.source.stop(context.currentTime + 0.025);
    playing = null;
  }

  function time(elapsed: number): number {
    if (playing && context) {
      const spoken = context.currentTime - playing.at;
      if (context.state === 'running') return spoken;
      stop();
      silentAt = elapsed - spoken;
    }
    if (loading) {
      silentAt = elapsed;
      if (elapsed > 1.25) stop();
    }
    return elapsed - silentAt;
  }
  return { time, stop };
}
