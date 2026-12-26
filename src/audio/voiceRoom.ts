import { HOUSES, type RoomId } from '../data/houses';
import { mulberry } from '../util';

// The first returns cross the room once. A short, diffuse tail follows them, with a longer
// decay under higher beams. Keep its energy independent of the device's sample rate.
function reflections(ctx: BaseAudioContext, room: RoomId): AudioBuffer {
  const { half: [x, z], high } = HOUSES[room];
  const rate = ctx.sampleRate, decay = 0.16 + 0.001 * (4 * x * z * high);
  const impulse = ctx.createBuffer(2, Math.ceil(rate * decay), rate);
  const random = mulberry(Math.round(1000 * decay));
  for (let ear = 0; ear < 2; ear++) {
    const samples = impulse.getChannelData(ear);
    const tap = (metres: number, gain: number) => {
      samples[Math.round(rate * metres / 343)] += gain;
    };
    tap(high + 0.35 * ear, 0.36);
    tap(2 * z + 0.9 * ear, 0.32);
    tap(2 * x - 0.55 * ear, 0.28);
    const start = Math.round(rate * (x + z) / 343);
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

  constructor(readonly room: RoomId, output: AudioNode) {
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
    // The open ward's sky clearance is not a ceiling. A closed box here would ring for over five seconds.
    if (room === 'castle') return;
    const walls = ctx.createBiquadFilter(), echo = ctx.createConvolver();
    walls.frequency.value = 4200;
    walls.Q.value = -3;
    echo.normalize = false;
    echo.buffer = reflections(ctx, room);
    this.input.connect(walls).connect(echo).connect(this.wet).connect(output);
  }

  // Distance from the hero's ears, bearing in the camera's horizontal frame. Looking down or
  // zooming out mustn't move the listener. Soften sources behind the viewer and across the room.
  place(dx: number, dy: number, dz: number, rightX: number, rightZ: number, start: boolean): void {
    const distance = Math.hypot(dx, dy, dz);
    const span = Math.max(0.75, distance);
    const pan = 0.8 * (dx * rightX + dz * rightZ) / span;
    const rear = Math.max(0, dz * rightX - dx * rightZ) / span;
    if (!start && Math.abs(distance - this.lastDistance) < 0.02 &&
        Math.abs(pan - this.lastPan) < 0.005 && Math.abs(rear - this.lastRear) < 0.01) return;
    this.lastDistance = distance;
    this.lastPan = pan;
    this.lastRear = rear;
    const now = this.input.context.currentTime;
    const set = (param: AudioParam, value: number) => {
      if (start) param.setValueAtTime(value, now);
      else param.setTargetAtTime(value, now, 0.04);
    };
    const level = 1 / (1 + 0.5 * Math.max(0, distance - 1.5));
    set(this.stereo.pan, pan);
    // Equal-power panning puts 1/sqrt(2) in each ear at centre. Preserve the old close level.
    set(this.direct.gain, Math.SQRT2 * level);
    set(this.tone.frequency, (3000 + 12000 * level) / (1 + 1.6 * rear));
    // The room's sound drops more slowly than the direct voice.
    set(this.wet.gain, 0.18 * Math.sqrt(level));
  }

  disconnect(): void {
    this.stereo.disconnect();
    this.wet.disconnect();
  }
}
