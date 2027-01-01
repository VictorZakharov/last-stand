import type { RoomId } from '../data/houses';
import { mulberry } from '../util';
import type { VoiceSpace } from './voiceSpace';

// The first returns cross the room once. A short, diffuse tail follows them, with a longer
// decay under higher beams. Keep its energy independent of the device's sample rate.
function reflections(ctx: BaseAudioContext, { across, along, high, decay }: VoiceSpace): AudioBuffer {
  const rate = ctx.sampleRate;
  const impulse = ctx.createBuffer(2, Math.ceil(rate * decay), rate);
  const random = mulberry(Math.round(1000 * decay));
  for (let ear = 0; ear < 2; ear++) {
    const samples = impulse.getChannelData(ear);
    const tap = (metres: number, gain: number) => {
      const at = Math.round(rate * metres / 343);
      if (at < samples.length) samples[at] += gain;
    };
    tap(high + 0.35 * ear, 0.36);
    tap(along + 0.9 * ear, 0.32);
    tap(across - 0.55 * ear, 0.28);
    const start = Math.round(rate * (across + along) / 2 / 343);
    const scale = 3.5 / Math.sqrt(samples.length);
    for (let i = start; i < samples.length; i++) {
      samples[i] += (2 * random() - 1) * scale * Math.exp(-6.9 * (i - start) / samples.length);
    }
  }
  return impulse;
}

/** One local speaker at a time. Keep the room ringing across pauses, even after the mouth stops. */
export class VoiceRoom {
  readonly input: GainNode;
  private readonly direct: GainNode;
  private readonly tone: BiquadFilterNode;
  private readonly stereo: StereoPannerNode;
  private readonly wet: GainNode;
  private lastDistance = -1;
  private lastPan = 0;
  private lastRear = 0;
  private lastMuffle = 0;

  /** `space`: what it rings in, none out of doors. */
  constructor(readonly room: RoomId | null, readonly space: VoiceSpace | null, output: AudioNode) {
    const ctx = output.context;
    this.input = ctx.createGain();
    this.input.channelCount = 1;
    this.input.channelCountMode = 'explicit';
    this.tone = ctx.createBiquadFilter();
    this.tone.Q.value = -3;
    this.direct = ctx.createGain();
    this.stereo = ctx.createStereoPanner();
    this.input.connect(this.tone).connect(this.direct).connect(this.stereo).connect(output);

    this.wet = ctx.createGain();
    if (!space) return;
    const walls = ctx.createBiquadFilter(), echo = ctx.createConvolver();
    walls.frequency.value = 4200;
    walls.Q.value = -3;
    echo.normalize = false;
    echo.buffer = reflections(ctx, space);
    this.input.connect(walls).connect(echo).connect(this.wet).connect(output);
  }

  // Distance from the hero's ears, bearing in the camera's horizontal frame. Looking down or
  // zooming out mustn't move the listener. Soften sources behind the viewer and across the room.
  place(dx: number, dy: number, dz: number, rightX: number, rightZ: number, start: boolean, muffle = 0): void {
    const distance = Math.hypot(dx, dy, dz);
    const span = Math.max(0.75, distance);
    const pan = 0.8 * (dx * rightX + dz * rightZ) / span;
    const rear = Math.max(0, dz * rightX - dx * rightZ) / span;
    if (!start && Math.abs(muffle - this.lastMuffle) < 0.005 && Math.abs(distance - this.lastDistance) < 0.02 &&
        Math.abs(pan - this.lastPan) < 0.005 && Math.abs(rear - this.lastRear) < 0.01) return;
    this.lastDistance = distance;
    this.lastPan = pan;
    this.lastRear = rear;
    this.lastMuffle = muffle;
    const now = this.input.context.currentTime;
    const set = (param: AudioParam, value: number) => {
      if (start) param.setValueAtTime(value, now);
      else param.setTargetAtTime(value, now, 0.04);
    };
    const level = 1 / (1 + 0.5 * Math.max(0, distance - 1.5));
    set(this.stereo.pan, pan);
    // Equal-power panning puts 1/sqrt(2) in each ear at centre. Preserve the old close level.
    set(this.direct.gain, Math.SQRT2 * level * (1 - .4 * muffle));
    set(this.tone.frequency, (3000 + 12000 * level) / (1 + 1.6 * rear + 2.5 * muffle));
    // The room's sound drops more slowly than the direct voice.
    set(this.wet.gain, (this.space?.wet ?? 0) * Math.sqrt(level));
  }

  disconnect(): void {
    this.stereo.disconnect();
    this.wet.disconnect();
  }
}
