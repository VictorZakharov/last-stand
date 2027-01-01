// The dialogue follows the game effects bus. A late decode cannot restart a conversation
// after the listener walks away or carry an old line into the other man's answer.
import type { voiceOffset } from './speech';
import { decode, voiceFiles, type VoiceFiles } from './voiceDecode.ts';
import type { VoiceRoom } from './voiceRoom';

type Who = 'odo' | 'smith';
interface Turn { who: Who; line: string }
export interface ForgeVoice {
  room: 'merchant' | null;
  offset: ReturnType<typeof voiceOffset>;
  volume: number;
  muffle: number;
}
type Acoustics = Pick<VoiceRoom, 'input' | 'room' | 'place' | 'disconnect'>;
type Playback = {
  at: number; out: GainNode; trim: number; voice: ForgeVoice; source?: AudioBufferSourceNode; gain?: GainNode;
};

// Match smith1–5 to Odo's -18.6 LUFS before the listener's distance and the effects bus.
const SMITH_DB = [8.2, 12.7, 14, 17.1, 18.5];

export class ForgeDialogue {
  private readonly files = new Map<string, VoiceFiles & { trim: number }>();
  private readonly clips = new Map<string, Promise<AudioBuffer>>();
  private readonly output: () => GainNode | null;
  private readonly open: (room: ForgeVoice['room'], out: GainNode) => Acoustics;
  private space?: Acoustics;
  private current?: Playback;

  constructor(turns: readonly Turn[], files: Record<string, string>, output: () => GainNode | null,
    open: (room: ForgeVoice['room'], out: GainNode) => Acoustics) {
    this.output = output;
    this.open = open;
    const index = { odo: 0, smith: 0 };
    for (const { who, line } of turns) {
      const take = ++index[who];
      const pair = voiceFiles(files, './forge/' + who + take);
      const db = who === 'smith' ? SMITH_DB[take - 1] ?? 0 : 0;
      if (pair.url) this.files.set(who + ':' + line, { ...pair, trim: 10 ** (db / 20) });
    }
  }

  get active(): boolean { return !!this.current; }

  private clip(c: BaseAudioContext, file: VoiceFiles): Promise<AudioBuffer> {
    const { url } = file;
    const ready = this.clips.get(url);
    if (ready) return ready;
    const loading = decode(c, file);
    this.clips.set(url, loading);
    // A transient failure leaves the overhead text intact. Retry at the next cue.
    void loading.catch(() => this.clips.delete(url));
    return loading;
  }

  /** Odo is on his way. Fetch only for listeners near the delivery. */
  async warm(): Promise<void> {
    const out = this.output();
    if (out) await Promise.allSettled([...this.files.values()].map(file => this.clip(out.context, file)));
  }

  stop(): void {
    this.fade();
    this.space?.disconnect();
    this.space = undefined;
  }

  private fade(): void {
    const old = this.current;
    this.current = undefined;
    if (!old?.source || !old.gain) return;
    const now = old.out.context.currentTime;
    old.gain.gain.setTargetAtTime(0, now, .006);
    old.source.stop(now + .035);
  }

  step(voice: ForgeVoice | null): void {
    if (!this.current) return;
    if (!voice || voice.room !== this.current.voice.room) return this.stop();
    const { gain, out, trim, voice: previous } = this.current;
    this.current.voice = voice;
    if (!gain) return;
    this.space?.place(...voice.offset, false, voice.muffle);
    if (voice.volume !== previous.volume) gain.gain.setTargetAtTime(voice.volume * trim, out.context.currentTime, .04);
  }

  async say(who: Who, words: string, seconds: number, voice: ForgeVoice | null): Promise<void> {
    this.fade();
    const file = this.files.get(who + ':' + words);
    if (!file || !voice || (typeof document !== 'undefined' && document.hidden)) return;
    const out = this.output();
    if (!out) return;
    const c = out.context;
    const turn: Playback = { at: c.currentTime, out, trim: file.trim, voice };
    this.current = turn;
    try {
      const clip = await this.clip(c, file);
      if (this.current !== turn) return;
      if (c.currentTime - turn.at + clip.duration > seconds + .1 || this.output() !== out) return this.stop();
      if (!this.space || this.space.room !== voice.room || this.space.input.context !== c) {
        this.space?.disconnect();
        this.space = this.open(voice.room, out);
      }
      this.space.place(...turn.voice.offset, true, turn.voice.muffle);
      const source = turn.source = c.createBufferSource();
      const gain = turn.gain = c.createGain();
      gain.gain.value = turn.voice.volume * turn.trim;
      source.buffer = clip;
      source.connect(gain).connect(this.space.input);
      source.onended = () => {
        source.disconnect();
        gain.disconnect();
        if (this.current === turn) this.current = undefined;
      };
      source.start(c.currentTime);
    } catch {
      if (this.current === turn) this.current = undefined;
    }
  }
}
