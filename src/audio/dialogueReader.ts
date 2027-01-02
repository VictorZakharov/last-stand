// One recorded answer at a time. Only fetch a line after its turn starts.
// A late fetch or decode must never speak over the next line or another room.
import { audioContext, effectsOutput } from '../core/audio';
import { captionPose } from '../game/neighbourSpeech.ts';
import { streetClip } from './streetClip';
import { decode } from './recording';

type Channel = 'street' | 'talk' | 'shop';
type Settings = { effects: number; master: number };
interface Turn {
  channel: Channel;
  abort: AbortController;
  timer: number;
  counter?: ReturnType<typeof captionPose>;
  sound?: { source: AudioBufferSourceNode; gain: GainNode; at: number; duration: number };
}

export class DialogueReader {
  private current?: Turn;
  private finished?: Channel;

  stop(channel?: Channel) {
    if (!channel || this.finished === channel) this.finished = undefined;
    const line = this.current;
    if (!line || channel && channel !== line.channel) return;
    this.current = undefined;
    clearTimeout(line.timer);
    line.abort.abort();
    if (line.sound) {
      const { source, gain } = line.sound;
      const now = source.context.currentTime;
      gain.gain.setTargetAtTime(0, now, 0.005);
      source.stop(now + 0.025);
    }
  }

  async read(channel: Channel, id: string, female: boolean, text: string, levels: Settings, distance = 0) {
    this.stop();
    if (!levels.master || !levels.effects || !text.trim() || typeof window === 'undefined' || document.hidden) return;
    const clip = streetClip(id, female, text);
    if (!clip) return;
    const ctx = audioContext(), output = effectsOutput('effects');
    if (!ctx || !output || ctx.state === 'closed') return;

    const expire = () => { if (this.current === line) this.stop(); };
    const line: Turn = { channel, abort: new AbortController(), timer: window.setTimeout(expire, 2500) };
    this.current = line;
    try {
      const buffer = await decode(ctx, clip, line.abort.signal);
      if (this.current !== line) return;
      if (document.hidden || ctx.state !== 'running' || !(buffer.duration > 0)) return this.stop();
      const source = ctx.createBufferSource(), gain = ctx.createGain();
      source.buffer = buffer;
      // The effects bus already applies both sliders. Match the voice falloff of the other villagers.
      gain.gain.value = 1 / (1 + 0.5 * Math.max(0, distance - 1.5));
      source.connect(gain).connect(output);
      source.onended = () => {
        source.disconnect();
        gain.disconnect();
        if (this.current !== line) return;
        clearTimeout(line.timer);
        this.current = undefined;
        this.finished = channel;
      };
      if (id === 'shopCounter') line.counter = captionPose(text, () => this.progress(channel, 0));
      const at = ctx.currentTime;
      source.start(at);
      line.sound = { source, gain, at, duration: buffer.duration };
      // A suspended device or a missing ended event must not trap a player in a turn.
      clearTimeout(line.timer);
      line.timer = window.setTimeout(expire, buffer.duration * 1000 + 1200);
    } catch {
      expire();
    }
  }

  active(channel: Channel) { return this.current?.channel === channel; }

  /** Odo's portrait and live model sample the same recorded answer. */
  counterPose() {
    const line = this.current;
    return line?.sound?.source.context.state === 'running' ? line.counter?.(0) : undefined;
  }

  /** Wait closed during fetch. Once the take ends, never replay the tail on the caption's longer clock. */
  progress(channel: Channel, fallback: number) {
    const line = this.current;
    if (line?.channel !== channel) return this.finished === channel ? 1 : fallback;
    if (!line.sound) return 0;
    const { source, at, duration } = line.sound;
    return Math.min(1, Math.max(0, (source.context.currentTime - at) / duration));
  }
}

export const dialogueReader = new DialogueReader();

if (typeof window !== 'undefined' && typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => { if (document.hidden) dialogueReader.stop(); });
  window.addEventListener('pagehide', () => dialogueReader.stop());
}
