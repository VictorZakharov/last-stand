// Procedural sound effects with WebAudio (no audio files; the music is `music.ts`), and the volumes the settings set.
import { draughtBuffer } from './sounds/draught';
import { descending, featherSong, lanceTail, strawCall } from './sounds/ranger';
import { breath, bronze, drawSteel, leap, pulseRush, thrust } from './sounds/warrior';
import { CLEAVE } from '../data/balance';
import { stormGather, stormLand, stormLeap } from './sounds/stormcall';
import { readCookie, writeCookie } from './cookies';
import { AudioBudget, type SoundPriority } from './audioBudget';

/** the game's own context, which the music shares */
let live: AudioContext | null = null;
/** where the effects are played: the game's context, or one the lab renders them into (`playInto`) */
let ctx: BaseAudioContext | null = null;
let master: GainNode | null = null;
let noiseBuf: AudioBuffer | null = null;
let crackleBuf: AudioBuffer | null = null;
let arcBuf: AudioBuffer | null = null;
let last: Record<string, number> = {};
const budget = new AudioBudget();
/** the effects' level at full volume */
const LEVEL = 0.45;

/** The volume settings (the pause menu's Settings): each a share of its slider, 0 to 1. */
export interface Volumes {
  /** everything */
  master: number;
  music: number;
  effects: number;
}
const VOLUME_COOKIE = 'last-stand-volume';
const FULL: Volumes = { master: 1, music: 1, effects: 1 };
let volumes: Volumes = { ...FULL };
/** The game's own mix: everything through `out` (the master volume), the effects' level, the music's own volume. */
let mix: { out: GainNode; effects: GainNode; combat: GainNode; music: GainNode } | null = null;
/** how quickly a moved slider is eased to (s, a time constant: no zipper noise as it's dragged) */
const VOLUME_EASE = 0.03;
/** Leave room for table talk and pieces without changing the player's Music setting. */
const TABLE_GAIN = 10 ** (-4 / 20);
let atTable = false;
/** The tunes are mastered 6 dB over the narrator, so at half they were as loud as the voice (from a review). At this they
 *  sit 14 dB under it. */
export const TOUR_MUSIC = 0.1;
let touring = false;
const musicGain = () => loudness(volumes.music) * (atTable ? TABLE_GAIN : 1) * (touring ? TOUR_MUSIC : 1);

/** Called at boot (the context starts suspended: opening the audio device is slow, so it happens
 *  behind the loading screen) and on every user gesture (which lets it resume). */
export function initAudio(): void {
  if (live) {
    if (live.state !== 'running' && live.state !== 'closed') void live.resume().catch(() => undefined);
    return;
  }
  try {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    // Request enough buffering for real-time mixing under load while keeping combat cues responsive.
    live = new Ctor({ latencyHint: 0.035 });
  } catch { return; }
  const out = live.createGain(); out.connect(live.destination);
  const music = live.createGain(); music.connect(out);
  wire(live, out);
  const combat = live.createGain();
  combat.connect(master!);
  mix = { out, effects: master!, combat, music };
  volumes = readVolumes();
  applyVolumes(false);
}

/** The effects' graph made in `c`: the master and its compressor (into `to`), the noise they're made of and the
 *  hall. */
function wire(c: BaseAudioContext, to: AudioNode = c.destination): void {
  ctx = c;
  master = c.createGain();
  master.gain.value = LEVEL;
  const comp = c.createDynamicsCompressor();
  master.connect(comp).connect(to);
  noiseBuf = c.createBuffer(1, c.sampleRate * 1.5, c.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  crackleBuf = crackles(c);
  arcBuf = arcs(c);
  // (the spells' hall made here, behind the loading screen, not at a first cast)
  hall = null;
  space();
}

/** Crackle: sparse clicks of random size and sign, each dying in a fraction of a millisecond, about 260 a second, as
 *  an electric discharge or a sparkler spits. Looped through a filter it is arcane energy fizzing, and it has no pitch. */
function crackles(c: BaseAudioContext): AudioBuffer {
  const buf = c.createBuffer(1, c.sampleRate * 1.5, c.sampleRate);
  const d = buf.getChannelData(0);
  const chance = 260 / c.sampleRate, fall = Math.exp(-1 / (c.sampleRate * 0.0004));
  let level = 0;
  for (let i = 0; i < d.length; i++) {
    if (Math.random() < chance) level = (Math.random() < 0.5 ? -1 : 1) * (0.2 + 0.8 * Math.random() ** 2);
    d[i] = level * (Math.random() * 0.6 + 0.4);
    level *= fall;
  }
  return buf;
}

/** An electric arc: a train of sharp pulses of alternating sign, about 110 a second, each gap drawn anew (0.6 to
 *  1.4 of the mean, so it buzzes with no steady pitch) and each pulse a rasp of noise dying in a millisecond; now and
 *  then the arc breaks for a few hundredths of a second and strikes again. It is what electricity sounds like, a
 *  harsh sputtering buzz: `crackles`' sparse clicks are a sparkler's fizz (Stormcall made of them, from play, "it
 *  doesnt sound like lightning at all"). */
function arcs(c: BaseAudioContext): AudioBuffer {
  const buf = c.createBuffer(1, c.sampleRate * 1.5, c.sampleRate);
  const d = buf.getChannelData(0);
  const fall = Math.exp(-1 / (c.sampleRate * 0.0009));
  let next = 0, level = 0, sign = 1;
  for (let i = 0; i < d.length; i++) {
    if (i >= next) {
      sign = -sign;
      level = sign * (0.45 + 0.55 * Math.random());
      const gap = Math.random() < 0.06 ? 0.02 + 0.03 * Math.random() : (0.6 + 0.8 * Math.random()) / 110;
      next = i + gap * c.sampleRate;
    }
    d[i] = level * (0.55 + 0.45 * Math.random());
    level *= fall;
  }
  return buf;
}

/** A slider's share as a gain: its square, so its middle is a quarter (-12 dB), half as loud as heard, and the
 *  slider's travel spread evenly over what's heard (a linear gain did nearly nothing over its top half). */
const loudness = (share: number): number => share * share;

/** A volume from its cookie's text: a share from 0 to 1, full where it's missing or broken. */
function shareFrom(text: string | undefined): number {
  const share = Number(text);
  return text && Number.isFinite(share) ? Math.min(1, Math.max(0, share)) : 1;
}

/** The volumes as last saved (`last-stand-volume`: master, music, effects). */
function readVolumes(): Volumes {
  const [master, music, effects] = (readCookie(VOLUME_COOKIE) ?? '').split(',');
  return { master: shareFrom(master), music: shareFrom(music), effects: shareFrom(effects) };
}

/** The volumes saved under the game (a cloud save come down) heard at once, eased to. */
export function readVolumesAgain(): void {
  volumes = readVolumes();
  applyVolumes(true);
}

/** The volumes set on the game's mix: eased to as a slider moves, at once as the game starts. */
function applyVolumes(ease: boolean): void {
  if (!live || !mix) return;
  const at = live.currentTime;
  const set = (gain: AudioParam, to: number): void => {
    gain.cancelScheduledValues(at);
    if (ease) gain.setTargetAtTime(to, at, VOLUME_EASE);
    else gain.value = to;
  };
  set(mix.out.gain, loudness(volumes.master));
  set(mix.music.gain, musicGain());
  set(mix.effects.gain, LEVEL * loudness(volumes.effects));
}

/** Ease down on the deal or first turn, then back to the current slider level on exit. */
export function setTableMusic(playing: boolean): void {
  if (atTable === playing) return;
  atTable = playing;
  if (live && mix) mix.music.gain.setTargetAtTime(musicGain(), live.currentTime, playing ? 0.12 : 0.2);
}

/** Turn the music down under the village tour (`TOUR_MUSIC`). The narrator goes straight to the master. */
export function setTourMusic(playing: boolean): void {
  if (touring === playing) return;
  touring = playing;
  if (live && mix) mix.music.gain.setTargetAtTime(musicGain(), live.currentTime, 0.12);
}

/** The volume settings now. */
export const volumeSettings = (): Volumes => ({ ...volumes });

/** Some of the volumes changed, saved and heard at once. */
export function setVolumes(change: Partial<Volumes>): void {
  volumes = {
    master: shareFrom(String(change.master ?? volumes.master)),
    music: shareFrom(String(change.music ?? volumes.music)),
    effects: shareFrom(String(change.effects ?? volumes.effects)),
  };
  writeCookie(VOLUME_COOKIE, `${volumes.master},${volumes.music},${volumes.effects}`);
  applyVolumes(true);
}

// A solo pause freezes the simulation while Web Audio keeps running.
// Fade both dry voices and the hall return without touching music, menu
// clicks, saved levels or the envelopes of held casts.
let combatPaused = false;
export function setCombatPaused(paused: boolean): void {
  if (!live || !mix || paused === combatPaused) return;
  combatPaused = paused;
  const at = live.currentTime, gain = mix.combat.gain, from = gain.value;
  gain.cancelScheduledValues(at);
  gain.setValueAtTime(from, at);
  gain.linearRampToValueAtTime(paused ? 0 : 1, at + 0.025);
}

/** Offline renders have their own master and never share the game's pause. */
const combatOutput = (): GainNode => ctx === live && mix ? mix.combat : master!;

/** The shared context (null before boot or where WebAudio is missing), for the music (`core/music.ts`). */
export const audioContext = (): AudioContext | null => live;
/** How many live voices are held with no end set now (tools/lab `hushed`). */
export const heldVoices = (): number => budget.held();

/** Live effects after the pause fade, including UI sounds, for the lab's analyser. */
export const effectsOutput = (bus: 'combat' | 'effects' = 'effects'): GainNode | null => mix?.[bus] ?? null;

/** Dialogue follows Effects in both the game and the lab's offline render. */
export const effectsBus = (): GainNode | null => master;

/** Where the music plays into: its own volume, then the master's (null before boot or where WebAudio is missing). */
export const musicOutput = (): AudioNode | null => mix?.music ?? null;

/** Where a voice plays into (the village tour's narrator): the master volume alone, past the music's and the effects'. */
export const voiceOutput = (): AudioNode | null => mix?.out ?? null;

/** The effects played into `c` until the returned function puts the game's own back: made there as the game makes
 *  them, through a master, a compressor and a hall of their own at the default level. The lab's `sound` renders them
 *  so into an `OfflineAudioContext`. */
export function playInto(c: BaseAudioContext): () => void {
  const kept = { ctx, master, noiseBuf, crackleBuf, arcBuf, hall, last };
  last = {};
  wire(c);
  return () => ({ ctx, master, noiseBuf, crackleBuf, arcBuf, hall, last } = kept);
}

/** How a clip plays: its level (1 as recorded), its rate (pitch and pace together), the stretch it loops (s, its
 *  file's own: it starts there), its fade in (s), its share sent to the hall, and how long after now it starts (s). */
export interface ClipPlay {
  gain?: number; rate?: number; loop?: [number, number]; fadeIn?: number; wet?: number; delay?: number;
  /** Reject a narrow whistle in a recording before the dry and hall paths split. */
  notch?: { hz: number; q: number };
  /** Follow the game world's pause fade, as synthesized voices do. */
  combat?: boolean;
}
/** A clip playing: when it starts by the context's clock (s), and `end`, its fade out over `fade` s, stopped after. */
export interface ClipPlaying { at: number; end(fade: number): void }

/** `buffer` played through the effects as a voice is (their level, compressor and volume, a send to the hall), counted
 *  in the live mix's budget: null where nothing plays. */
export function playClip(buffer: AudioBuffer, o: ClipPlay = {}): ClipPlaying | null {
  const c = ctx;
  if (!c || !master) return null;
  const t = c.currentTime + (o.delay ?? 0), gain = o.gain ?? 1, rate = o.rate ?? 1;
  const out = c.createGain();
  if (o.fadeIn) { out.gain.setValueAtTime(0.0001, t); out.gain.exponentialRampToValueAtTime(gain, t + o.fadeIn); } else out.gain.value = gain;
  out.connect(o.combat ? combatOutput() : master);
  const send = c.createGain(); send.gain.value = o.wet ?? 0.2;
  out.connect(send).connect(space());
  const src = c.createBufferSource(); src.buffer = buffer; src.playbackRate.value = rate;
  if (o.loop) { src.loop = true; src.loopStart = o.loop[0]; src.loopEnd = o.loop[1]; }
  if (o.notch) {
    const notch = c.createBiquadFilter();
    notch.type = 'notch';
    notch.frequency.value = o.notch.hz;
    notch.Q.value = o.notch.q;
    src.connect(notch).connect(out);
  } else src.connect(out);
  src.onended = () => { src.disconnect(); out.disconnect(); send.disconnect(); };
  src.start(t, o.loop ? o.loop[0] : 0);
  const playing = c === live ? budget.add(1, o.loop ? Infinity : t + buffer.duration / rate) : undefined;
  return {
    at: t,
    end(fade: number): void {
      const n = Math.max(c.currentTime, t);
      out.gain.cancelScheduledValues(n); out.gain.setValueAtTime(Math.max(out.gain.value, 0.0001), n);
      out.gain.exponentialRampToValueAtTime(0.0001, n + fade);
      src.stop(n + fade + 0.02);
      if (playing) playing.until = Math.min(playing.until, n + fade + 0.02);
    },
  };
}

/** whether a sound of this name played within `ms` (by the context's own clock, which an offline render keeps too) */
export function throttle(name: string, ms: number): boolean {
  const now = ctx!.currentTime * 1000;
  if (last[name] !== undefined && now - last[name] < ms) return true;
  last[name] = now;
  return false;
}

function env(g: GainNode, t: number, a: number, peak: number, decay: number): void {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + a);
  g.gain.exponentialRampToValueAtTime(0.0001, t + a + decay);
}

interface NoiseOpts { dur?: number; freq?: number; q?: number; type?: BiquadFilterType; gain?: number; sweep?: number | null; attack?: number }
export function noise({ dur = 0.3, freq = 1200, q = 1, type = 'bandpass', gain = 0.5, sweep = null, attack = 0.005 }: NoiseOpts): void {
  const c = ctx!;
  const t = c.currentTime;
  const src = c.createBufferSource(); src.buffer = noiseBuf;
  const f = c.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
  if (sweep) f.frequency.exponentialRampToValueAtTime(sweep, t + dur);
  const g = c.createGain(); env(g, t, attack, gain, dur);
  src.connect(f).connect(g).connect(master!);
  const until = t + dur + attack + 0.05, offset = Math.random();
  src.start(t, offset); src.stop(until);
  if (c === live) budget.add(1, Math.min(until, t + src.buffer!.duration - offset));
}

interface ToneOpts { freq?: number; to?: number | null; dur?: number; type?: OscillatorType; gain?: number; attack?: number; delay?: number }
function tone({ freq = 440, to = null, dur = 0.3, type = 'sine', gain = 0.3, attack = 0.005, delay = 0 }: ToneOpts): void {
  const c = ctx!;
  const t = c.currentTime + delay;
  const o = c.createOscillator(); o.type = type; o.frequency.setValueAtTime(freq, t);
  if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
  const g = c.createGain(); env(g, t, attack, gain, dur);
  o.connect(g).connect(master!);
  const until = t + dur + attack + 0.05;
  o.start(t); o.stop(until);
  if (c === live) budget.add(1, until);
}

/** A shared hall the spells ring in: a convolver over a stereo impulse of noise decaying over 2.6 s, darkening as
 *  it dies (the high end of a real room goes first), made at boot. Sounds send to it beside their dry path, so
 *  their tail rings on after they stop. */
let hall: GainNode | null = null;
function space(): GainNode {
  if (hall) return hall;
  const c = ctx!;
  const len = Math.floor(c.sampleRate * 2.6);
  const ir = c.createBuffer(2, len, c.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = ir.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < len; i++) {
      const k = i / len;
      // a one-pole lowpass that closes as the tail goes on
      lp += (Math.random() * 2 - 1 - lp) * (0.9 - 0.75 * k);
      d[i] = lp * (1 - k) ** 2.4;
    }
  }
  const conv = c.createConvolver(); conv.buffer = ir;
  hall = c.createGain(); hall.gain.value = 0.5;
  hall.connect(conv).connect(combatOutput());
  return hall;
}

/** A soft clipper (tanh), one curve per drive: its harmonics are what make a sound read as loud on any speaker,
 *  as a laptop's plays almost nothing under 100 Hz (the lance's first drone was a 41 Hz sub, silence there). */
const curves = new Map<number, Float32Array<ArrayBuffer>>();
export function drive(k: number): WaveShaperNode {
  let curve = curves.get(k);
  if (!curve) {
    curve = new Float32Array(1024);
    for (let i = 0; i < curve.length; i++) curve[i] = Math.tanh(k * ((i / (curve.length - 1)) * 2 - 1)) / Math.tanh(k);
    curves.set(k, curve);
  }
  const s = ctx!.createWaveShaper(); s.curve = curve; s.oversample = '2x';
  return s;
}

/** A small graph for a layered sound: an output (faded in over `fadeIn` s, at once for 0), sent dry and to the
 *  hall, and its oscillators and loops, all started and stopped together. */
export function voice(fadeIn: number, wet: number, dry?: OfflineAudioContext,
  group?: { active: Set<GainNode>; lowpass: number }) {
  const c = dry ?? ctx!;
  const t = c.currentTime;
  const out = c.createGain();
  if (fadeIn > 0) { out.gain.setValueAtTime(0.0001, t); out.gain.exponentialRampToValueAtTime(1, t + fadeIn); }
  // Render only the voice when preparing a clip. Its hall send, compressor
  // and volume stay live, applied exactly once at playback.
  const send = c.createGain(); send.gain.value = wet;
  if (dry) out.connect(dry.destination);
  else {
    // A wall must soften both the effect and its send to the shared reverb.
    let heard: AudioNode = out;
    if (group?.lowpass) {
      const filter = c.createBiquadFilter();
      filter.frequency.value = group.lowpass;
      filter.Q.value = -3;
      heard = out.connect(filter);
    }
    heard.connect(combatOutput());
    heard.connect(send).connect(space());
  }
  const oscs: OscillatorNode[] = [], srcs: AudioBufferSourceNode[] = [];
  const delays: DelayNode[] = [];
  let playing: ReturnType<AudioBudget['add']> | undefined;
  const osc = (type: OscillatorType, freq: number, to: AudioNode): OscillatorNode => {
    const o = c.createOscillator(); o.type = type; o.frequency.value = freq; o.connect(to); oscs.push(o); return o;
  };
  const lfo = (rate: number, depth: number, param: AudioParam): void => {
    const g = c.createGain(); g.gain.value = depth; g.connect(param); osc('sine', rate, g);
  };
  const loop = (to: AudioNode, buffer = noiseBuf): AudioBufferSourceNode => {
    const s = c.createBufferSource(); s.buffer = buffer; s.loop = true; s.connect(to); srcs.push(s); return s;
  };
  /** the crackle looped into `to`, its clicks `rate` times as dense (and as bright) */
  const crackle = (to: AudioNode, rate = 1): AudioBufferSourceNode => {
    const s = c.createBufferSource(); s.buffer = crackleBuf; s.loop = true; s.playbackRate.value = rate;
    s.connect(to); srcs.push(s); return s;
  };
  /** an electric arc's buzz looped into `to` (`arcs`), `rate` times as fast (and as bright) */
  const arc = (to: AudioNode, rate = 1): AudioBufferSourceNode => {
    const s = c.createBufferSource(); s.buffer = arcBuf; s.loop = true; s.playbackRate.value = rate;
    s.connect(to); srcs.push(s); return s;
  };
  /** a gain panned across the stereo field, into `to` (out by default) */
  const lane = (gain: number, pan: number, to: AudioNode = out): GainNode => {
    const g = c.createGain(); g.gain.value = gain;
    const p = c.createStereoPanner(); p.pan.value = pan;
    g.connect(p).connect(to);
    return g;
  };
  /** a gain shaped as a blow: up in `attack` s to `peak`, down over `decay` s, into `to` */
  const hit = (peak: number, decay: number, to: AudioNode = out, attack = 0.004): GainNode => {
    const g = c.createGain(); env(g, t, attack, peak, decay); g.connect(to); return g;
  };
  /** a filter whose frequency glides from `from` to `to` over `dur` s */
  const sweep = (type: BiquadFilterType, from: number, to: number, dur: number, q = 1): BiquadFilterNode => {
    const f = c.createBiquadFilter(); f.type = type; f.Q.value = q;
    f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + dur);
    return f;
  };
  /** a flanger into `to`: the sound beside itself delayed a few ms, fed back, the delay swept by a slow LFO, so a
   *  comb of notches runs up and down it. On noise it is the jet's roar of an energy beam, and has no pitch. */
  const flange = (to: AudioNode, ms: number, depthMs: number, rate: number, feedback: number): GainNode => {
    const input = c.createGain();
    const d = c.createDelay(0.05); d.delayTime.value = ms / 1000;
    const fb = c.createGain(); fb.gain.value = feedback;
    input.connect(to); input.connect(d); d.connect(fb).connect(d); d.connect(to);
    delays.push(d);
    lfo(rate, depthMs / 1000, d.delayTime);
    return input;
  };
  const start = (): void => {
    const first = srcs[0] ?? oscs[0];
    if (first && (c === live || group)) {
      if (c === live) playing = budget.add(srcs.length + oscs.length, Infinity);
      group?.active.add(out);
      // All sources end together. Disconnect local feedback while the shared hall rings out.
      first.onended = () => {
        group?.active.delete(out);
        for (const delay of delays) delay.disconnect();
        out.disconnect();
        send.disconnect();
      };
    }
    srcs.forEach((s) => s.start(t, Math.random() * 1.2));
    oscs.forEach((o) => o.start(t));
  };
  const stopAt = (at: number): void => {
    srcs.forEach((s) => s.stop(at));
    oscs.forEach((o) => o.stop(at));
    if (playing) playing.until = at;
  };
  /** fade out over `fade` s, everything stopped just after (the hall rings on); returns when it began */
  const end = (fade: number): number => {
    const n = c.currentTime;
    out.gain.cancelScheduledValues(n); out.gain.setValueAtTime(Math.max(out.gain.value, 0.0001), n);
    out.gain.exponentialRampToValueAtTime(0.0001, n + fade);
    stopAt(n + fade + 0.05);
    return n;
  };
  return { c, t, out, osc, lfo, loop, crackle, arc, lane, hit, sweep, flange, start, stopAt, end };
}

// Void Lance is a beam of raw arcana, so it plays no notes: chimes, a chord, a choir and glittering bells over it
// played as a second tune in another key over the music (from play, "the background music gets duplicated", "like
// coins falling"), and so did #413's rumble of saws on A, climbing an octave as the portal opened. Its power is noise
// alone: a flanged roar, a driven pressure under it, and the arcana crackling (`crackles`), as its sparks show.

/** Void Lance's cast, the portal drawn over `dur` s: a spark traces its rim (in the first 0.7 of it) and power
 *  gathers into it. The spark's crackle circling the ears once a trace and brightening, a roar of noise swelling up
 *  from a murmur, flanged, and a pressure of dark noise swelling under it. Returns a stop() (let go early, it dies
 *  away). */
function lanceInhale(dur: number): () => void {
  const v = voice(0.04, 0.3);
  const { c, t } = v;
  const swell = (from: number, peak: number, to: AudioNode): GainNode => {
    const g = c.createGain(); g.gain.setValueAtTime(from, t); g.gain.exponentialRampToValueAtTime(peak, t + dur); g.connect(to); return g;
  };
  // the gathering roar: noise opening from dark to bright, flanged, each ear its own
  const closing: BiquadFilterNode[] = [];
  for (const [pan, rate] of [[-0.6, 1.3], [0.6, 1.7]]) {
    const f = v.sweep('lowpass', 400, 5000, dur, 0.8);
    v.loop(f); f.connect(v.flange(swell(0.003, 0.16, v.lane(1, pan)), 4, 3, rate, 0.6));
    closing.push(f);
  }
  // the spark tracing the rim: crackle going round the ears once a trace, brightening as the portal fills
  const round = c.createStereoPanner(); round.connect(v.out);
  v.lfo(1 / (dur * 0.7), 0.6, round.pan);
  const spark = v.sweep('bandpass', 2400, 5500, dur, 0.7);
  v.crackle(spark, 0.9); spark.connect(swell(0.3, 0.8, round));
  // the pressure under it: dark noise, driven, swelling (no pitch to climb)
  const low = v.sweep('lowpass', 160, 700, dur, 1.1), sh = drive(2.5);
  v.loop(low); low.connect(sh).connect(swell(0.004, 0.2, v.out));
  closing.push(low);
  v.start();
  // let go early, it winds down rather than cuts: everything closing to dark
  return () => {
    const n = v.end(0.3);
    for (const f of closing) { const now = f.frequency.value; f.frequency.cancelScheduledValues(n); f.frequency.setValueAtTime(now, n); f.frequency.setTargetAtTime(200, n, 0.08); }
  };
}

/** The lance bursting out of the portal: a driven blow of dark noise, a blast closing from white to dark (an
 *  explosion's shape), a crack, the arcana's discharge crackling out, and a flanged whoosh of the beam leaving. */
function lanceBurst(): void {
  const v = voice(0, 0.6);
  const { c, t } = v;
  // the blow: dark noise falling to the floor of hearing, driven, so a laptop hears it as a thump
  const boom = v.sweep('lowpass', 900, 90, 0.5, 1), boomSh = drive(3.5);
  v.loop(boom); boom.connect(boomSh).connect(v.hit(0.4, 0.7));
  // the blast
  const blastF = v.sweep('lowpass', 7000, 260, 0.6, 0.9), blastSh = drive(3);
  v.loop(blastF); blastF.connect(blastSh).connect(v.hit(0.16, 0.6, v.out, 0.003));
  // the crack
  const crackF = c.createBiquadFilter(); crackF.type = 'highpass'; crackF.frequency.value = 2500;
  v.loop(crackF); crackF.connect(v.hit(0.16, 0.06, v.out, 0.001));
  // the discharge
  const spit = c.createBiquadFilter(); spit.type = 'bandpass'; spit.frequency.value = 3200; spit.Q.value = 0.6;
  v.crackle(spit, 1.4); spit.connect(v.hit(1.1, 0.45, v.out, 0.002));
  // the whoosh, flanged, sweeping up as the beam leaves
  const whooshF = v.sweep('bandpass', 500, 6000, 0.4, 0.9);
  v.loop(whooshF); whooshF.connect(v.flange(v.hit(0.12, 0.45, v.out, 0.015), 3, 2.5, 3, 0.7));
  v.start(); v.stopAt(t + 1.1);
}

/** Void Lance held, a beam of raw arcana. The roar: noise through a slowly breathing lowpass and a flanger in each
 *  ear, out of step, the jet of the beam, trembling a little as its width does (about 4.8 times a second). The
 *  pressure: dark noise, driven, through a filter wandering slowly. The arcana: crackle in each ear, surging and
 *  ebbing out of step, as its sparks stream along it. The heat: a sizzle high over it. No pitch anywhere, so nothing
 *  plays against the music, and nothing repeats: each layer drifts at its own slow rate. Returns a stop(). */
function lanceDrone(): () => void {
  const v = voice(0.08, 0.2);
  const { c } = v;
  const closing: [BiquadFilterNode, number][] = [];

  // the roar
  const roar = c.createGain(); roar.connect(v.out);
  // The beam's white crests move at nine radians per second.
  v.lfo(9 / (2 * Math.PI), 0.19, roar.gain);
  for (const [pan, rate, ms] of [[-0.55, 0.23, 3.5], [0.55, 0.31, 5]]) {
    const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = pan < 0 ? 2140 : 3150; f.Q.value = 0.88;
    v.loop(f); f.connect(v.flange(v.lane(0.13, pan, roar), ms, ms * 0.7, rate, 0.65));
    v.lfo(rate * 1.7, 1100, f.frequency);
    closing.push([f, 260]);
  }

  // the pressure
  const bodyF = c.createBiquadFilter(); bodyF.type = 'lowpass'; bodyF.frequency.value = 420; bodyF.Q.value = 0.9;
  const bodySh = drive(3);
  const body = c.createGain(); body.gain.value = 0.15;
  v.loop(bodyF); bodyF.connect(bodySh).connect(body).connect(v.out);
  v.lfo(0.29, 210, bodyF.frequency);
  closing.push([bodyF, 110]);

  // the arcana
  const arcana = c.createGain(); arcana.connect(v.out);
  for (const [pan, rate, surge] of [[-0.5, 1, 0.37], [0.5, 1.17, 0.53]]) {
    const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 3000; f.Q.value = 0.6;
    const g = v.lane(0.45, pan, arcana);
    v.lfo(surge, 0.25, g.gain);
    v.crackle(f, rate); f.connect(g);
  }

  // the heat
  const heatF = c.createBiquadFilter(); heatF.type = 'highpass'; heatF.frequency.value = 6000;
  const heat = c.createGain(); heat.gain.value = 0.02;
  v.loop(heatF); heatF.connect(heat).connect(v.out);

  v.start();
  return () => {
    // the beam is gone at once, so its sound goes with it in a fraction of a second, closing to dark as it goes (a
    // tune down in its colour, not a pitch gliding down for a second and a half after it, as #413's did)
    const n = v.end(1);
    v.out.gain.cancelScheduledValues(n); v.out.gain.setValueAtTime(Math.max(v.out.gain.value, 0.0001), n);
    v.out.gain.setTargetAtTime(0.0001, n, 0.12);
    arcana.gain.setTargetAtTime(0.0001, n, 0.04);
    for (const [f, to] of closing) f.frequency.setTargetAtTime(to, n, 0.1);
    lanceOut();
  };
}

/** The beam going out: a flanged whoosh falling from bright to dark, the last of its arcana sputtering out, and a soft
 *  whump of dark noise as the portal closes. */
function lanceOut(): void {
  const v = voice(0, 0.4);
  const { c, t } = v;
  const f = v.sweep('bandpass', 2900, 170, 0.27, 1.25);
  v.loop(f); f.connect(v.flange(v.hit(0.26, 0.5, v.out, 0.01), 4, 3, 1.4, 0.6));
  const spit = c.createBiquadFilter(); spit.type = 'bandpass'; spit.frequency.value = 2600; spit.Q.value = 0.7;
  v.crackle(spit, 0.8); spit.connect(v.hit(0.5, 0.4, v.out, 0.004));
  const low = v.sweep('lowpass', 600, 90, 0.35, 0.9), sh = drive(2.5);
  v.loop(low); low.connect(sh).connect(v.hit(0.18, 0.4, v.out, 0.006));
  v.start(); v.stopAt(t + 0.8);
}

// The rest of the wizard's spells, built as Void Lance is: noise, driven blows and the hall, no notes (Glacial Nova's
// three bell tones read as "a coin"). Each is what it shows: an orb thrown, crystals falling, ice forming, a fire
// tornado, a body unmade and made again.

/** A gain shaped as a blow starting `delay` s in, into `to`. Silent till then: a gain node is 1 until its first
 *  scheduled value, so a blow scheduled late played its layer at full from the start (Glacial Nova's 22 grains of
 *  ice all at once, Veilstep's forming before he'd gone). */
export function blowAt(v: ReturnType<typeof voice>, delay: number, peak: number, decay: number, to: AudioNode = v.out, attack = 0.004): GainNode {
  const g = v.c.createGain(); g.gain.setValueAtTime(0.0001, v.t); env(g, v.t + delay, attack, peak, decay); g.connect(to); return g;
}

/** Splintering Bolt cast: a small seeking orb of arcana thrown fast (24 m/s), a held button casting one every 0.34 s.
 *  A snap as it's let go, a short push of dark noise (no pitch: #413's thump was a sine falling from 260 Hz, a kick
 *  drum three times a second over the music), the zip of it leaving, falling as it goes away, and its fizz of
 *  crackle trailing off into the distance as its trail does. Every cast a little apart (its colour, its pan), so a
 *  held button's stream doesn't sound like one sample on repeat. */
function boltCast(): void {
  const v = voice(0, 0.15);
  const { c, t } = v;
  const k = 0.9 + Math.random() * 0.2, pan = Math.random() * 0.3 - 0.15;
  const lane = v.lane(1, pan);
  // the snap
  const snap = c.createBiquadFilter(); snap.type = 'highpass'; snap.frequency.value = 3000;
  v.loop(snap); snap.connect(v.hit(0.092, 0.055, lane, 0.001));
  // the push
  const push = v.sweep('lowpass', 1400 * k, 280, 0.12, 0.7), sh = drive(2.5);
  v.loop(push); push.connect(sh).connect(v.hit(0.24, 0.22, lane, 0.002));
  // the zip, flanged
  // A quick intake into the point followed by the long violet tail.
  const zip = glide(v, 'bandpass', 1.6, [[0, 1450 * k], [0.027, 4100 * k], [0.16, 760 * k]]);
  v.loop(zip); zip.connect(v.flange(v.hit(0.34, 0.36, lane, 0.014), 1.5, 1, 7, 0.5));
  // the fizz in flight, its highs closing as it goes
  const fizz = v.sweep('bandpass', 6500 * k, 2600, 0.5, 0.8);
  v.crackle(fizz, k); fizz.connect(blowAt(v, 0.031, 0.56, 0.36, lane, 0.01));
  v.start(); v.stopAt(t + 0.75);
}

/** A Splintering Bolt bursting on a foe (`split`: the bolt itself, shattering into two that seek others; else one of
 *  those two, smaller): a pop of noise closing from bright to dark and its arcana discharging in a spit of crackle;
 *  the bolt's own sparks scattering, and its two splits zipping away to either side. */
function boltBurst(split: boolean): void {
  const v = voice(0, split ? 0.3 : 0.2);
  const { c, t } = v;
  const size = split ? 1 : 0.55, pan = Math.random() * 0.5 - 0.25;
  const lane = v.lane(1, pan);
  // the pop
  const pop = v.sweep('lowpass', 4000, 350, 0.15, 0.8), sh = drive(3);
  v.loop(pop); pop.connect(sh).connect(v.hit(0.12 * size, 0.26, lane, 0.001));
  // the discharge
  const spit = c.createBiquadFilter(); spit.type = 'bandpass'; spit.frequency.value = 3200; spit.Q.value = 0.7;
  v.crackle(spit, 1.3); spit.connect(v.hit(0.5 * size, 0.22, lane, 0.001));
  if (split) {
    // the sparks
    const sparks = c.createBiquadFilter(); sparks.type = 'highpass'; sparks.frequency.value = 5500;
    v.loop(sparks); sparks.connect(v.flange(v.hit(0.045, 0.35, lane, 0.008), 1.2, 0.8, 11, 0.5));
    // the splits leaving
    for (const [side, at] of [[-0.7, 0.03], [0.7, 0.055]]) {
      const f = c.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 2;
      f.frequency.setValueAtTime(side < 0 ? 4250 : 1600, t + at);
      f.frequency.exponentialRampToValueAtTime(side < 0 ? 1170 : 3800, t + at + 0.125);
      v.loop(f); f.connect(blowAt(v, at, 0.125, 0.28, v.lane(1, side), 0.003));
    }
  }
  v.start(); v.stopAt(t + 0.7);
}

/** Starfall called: the crystals falling out of the sky, a whistling flanged rush coming down, a low swell under it. */
function starfallFalling(): void {
  const v = voice(0, 0.35);
  const { t } = v;
  // Three trails crossing the sky at the same spacing as the falling shards.
  for (const pan of [0, -0.48, 0.48]) {
    const at = pan === 0 ? 0 : pan < 0 ? 0.14 : 0.28;
    const f = glide(v, 'bandpass', 1.7, [[at, 6200], [at + 0.29, 1950], [at + 0.38, 520]]);
    v.loop(f); f.connect(swellAt(v, at, at + 0.3, pan ? 0.26 : 0.42, 0.31, v.lane(1, pan)));
  }
  const low = v.sweep('lowpass', 180, 500, 0.6, 1);
  v.loop(low); low.connect(v.hit(0.3, 0.4, v.out, 0.3));
  v.start(); v.stopAt(t + 1.1);
}

/** A crystal striking: a driven blow, a blast closing to dark, and the crystal's spikes bursting from the ground, a
 *  crunch of glassy noise through a flanger (no ringing tone). */
function starfallStrike(): void {
  const v = voice(0, 0.5);
  const { t } = v;
  // Weight in the low mids, with no repeated bass note under the three impacts.
  const impact = v.sweep('bandpass', 560, 125, 0.28, 0.84);
  v.loop(impact); impact.connect(drive(3.2)).connect(v.hit(0.31, 0.54));
  const blast = v.sweep('lowpass', 5500, 300, 0.5, 0.8), bsh = drive(2.5);
  v.loop(blast); blast.connect(bsh).connect(v.hit(0.18, 0.5, v.out, 0.002));
  const shards = v.sweep('bandpass', 5900, 1800, 0.54, 0.9);
  v.crackle(shards, 0.94); shards.connect(blowAt(v, 0.07, 0.76, 0.55));
  const spikes = v.sweep('bandpass', 3200, 1800, 0.35, 2.2);
  v.loop(spikes); spikes.connect(v.flange(blowAt(v, 0.02, 0.16, 0.3, v.out, 0.003), 1.2, 0.8, 9, 0.75));
  v.start(); v.stopAt(t + 1);
}

/** Glacial Nova: a burst of cold. A crack as the air freezes, a thump, an icy wind rushing outwards, the ice forming
 *  as a crunch of short grains (filtered noise, never a tone), and a frost hiss left ringing in the hall. */
function novaBurst(): void {
  const v = voice(0, 0.55);
  const { c, t } = v;
  const crack = c.createBiquadFilter(); crack.type = 'highpass'; crack.frequency.value = 3000;
  v.loop(crack); crack.connect(v.hit(0.3, 0.08, v.out, 0.001));
  const sh = drive(3); sh.connect(v.hit(0.45, 0.55));
  const o = v.osc('sine', 110, sh); o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(38, t + 0.4);
  // the wind, in both ears, opening wide then thinning
  for (const pan of [-0.6, 0.6]) {
    const f = v.sweep('bandpass', 1200, 6500, 0.7, 0.7);
    v.loop(f); f.connect(v.flange(v.hit(0.4, 0.9, v.lane(1, pan), 0.03), 3, 2, pan < 0 ? 1.1 : 1.5, 0.5));
  }
  // the ice forming: grains of crunch spreading out over half a second, thinning
  for (let i = 0; i < 22; i++) {
    const at = 0.045 + (i + Math.random()) * 0.029;
    const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1100 + at * 4200 + Math.random() * 1200; f.Q.value = 1.65;
    v.loop(f); f.connect(blowAt(v, at, 0.45 * (1 - at), 0.075 + Math.random() * 0.06, v.lane(1, Math.sin(i * 2.4) * 0.8), 0.001));
  }
  // the frost hiss, high and airy
  const hiss = c.createBiquadFilter(); hiss.type = 'highpass'; hiss.frequency.value = 6500;
  v.loop(hiss); hiss.connect(v.flange(v.hit(0.12, 1.4, v.out, 0.1), 2, 1.5, 0.7, 0.6));
  v.start(); v.stopAt(t + 1.6);
}

/** Maelstrom thrown: a fire tornado bursting into being, a driven whump and a flame's blast swirling up. */
function maelstromBurst(): void {
  const v = voice(0, 0.45);
  const { t } = v;
  const sh = drive(3); sh.connect(v.hit(0.34, 0.6));
  const o = v.osc('sine', 95, sh); o.frequency.setValueAtTime(95, t); o.frequency.exponentialRampToValueAtTime(40, t + 0.5);
  const flame = v.sweep('lowpass', 900, 3800, 0.35, 0.9), fsh = drive(2.5);
  v.loop(flame); flame.connect(fsh).connect(v.hit(0.2, 0.7, v.out, 0.04));
  const swirl = v.sweep('bandpass', 300, 2400, 0.6, 1.4);
  v.loop(swirl); swirl.connect(v.flange(v.hit(0.16, 0.7, v.out, 0.08), 4, 3, 2.5, 0.65));
  v.start(); v.stopAt(t + 1.2);
}

/** Maelstrom spinning for `dur` s: wind howling round, its band swirling and turning across both ears, over a driven
 *  roar of fire and its flicker. Fades out by `dur`; returns a stop() for one cut short. */
function maelstromSpin(dur: number): () => void {
  const v = voice(0.3, 0.25);
  const { c, t } = v;
  const turn = c.createStereoPanner(); turn.connect(v.out);
  // The three outer flames pass in succession, with a slower bed of hot air.
  const sweep = 3 * 1.4 / (2 * Math.PI);
  v.lfo(sweep, 0.76, turn.pan);
  const howl = c.createBiquadFilter(); howl.type = 'bandpass'; howl.frequency.value = 650; howl.Q.value = 2.2;
  v.loop(howl); howl.connect(v.flange(v.lane(0.3, 0, turn), 4, 3, 0.45, 0.6));
  v.lfo(sweep, 320, howl.frequency);
  v.lfo(0.23, 115, howl.frequency);
  const fire = c.createBiquadFilter(); fire.type = 'lowpass'; fire.frequency.value = 500; fire.Q.value = 0.9;
  const fsh = drive(2.5);
  v.loop(fire); fire.connect(fsh).connect(v.lane(0.16, 0));
  const flicker = c.createBiquadFilter(); flicker.type = 'bandpass'; flicker.frequency.value = 2800; flicker.Q.value = 0.8;
  const fl = v.lane(0.03, 0.2); v.lfo(1.75, 0.022, fl.gain);
  const embers = v.sweep('bandpass', 3800, 1700, dur, 0.8);
  v.crackle(embers, 0.76); embers.connect(v.lane(0.42, 0, turn));
  v.loop(flicker); flicker.connect(fl);
  // fading out with the storm, its last second
  const endAt = t + Math.max(0.6, dur);
  v.out.gain.setValueAtTime(1, Math.max(t + 0.3, endAt - 1)); v.out.gain.exponentialRampToValueAtTime(0.0001, endAt);
  v.start(); v.stopAt(endAt + 0.05);
  let done = false;
  return () => { if (!done && c.currentTime < endAt) v.end(0.4); done = true; };
}

/** Veilstep: the wizard unmade and made again `dur` s later, all air and shimmer (no tone: its first pop was a sine
 *  falling from 320 Hz, heard as "a beep"). Gone: a swirl of noise drawn up and in through a fast flanger, closing
 *  with a soft whump of air. Crossing: a fizz of sparkle travelling from one ear to the other. Formed: the swirl let
 *  out again, falling from bright to warm, and a breath of air where he lands. */
function veilstepPass(dur: number): void {
  const v = voice(0, 0.55);
  const { c, t } = v;
  const land = Math.max(0.15, dur);
  // the vanishing: a swirl rising and swelling, cut off as he's gone
  for (const [pan, rate] of [[-0.5, 7], [0.5, 9]]) {
    const f = v.sweep('bandpass', 500, 5500, 0.14, 0.8);
    const g = c.createGain(); g.gain.setValueAtTime(0.02, t); g.gain.exponentialRampToValueAtTime(0.4, t + 0.1); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
    g.connect(v.lane(1, pan)); v.loop(f); f.connect(v.flange(g, 2.5, 2, rate, 0.55));
  }
  // the whump of air closing behind him: dark noise, no pitch
  const whump = v.sweep('lowpass', 900, 160, 0.25, 0.9);
  v.loop(whump); whump.connect(blowAt(v, 0.1, 0.5, 0.4, v.out, 0.01));
  // the crossing: sparkle fizzing over from left to right, flickering
  const fizz = c.createBiquadFilter(); fizz.type = 'highpass'; fizz.frequency.value = 4500;
  const travel = c.createStereoPanner(); travel.connect(v.out);
  travel.pan.setValueAtTime(-0.7, t + 0.1); travel.pan.linearRampToValueAtTime(0.7, t + land);
  const fg = c.createGain(); fg.gain.setValueAtTime(0.0001, t); fg.connect(travel);
  fg.gain.setValueAtTime(0.0001, t + 0.08); fg.gain.exponentialRampToValueAtTime(0.12, t + 0.16);
  fg.gain.setValueAtTime(0.12, t + land); fg.gain.exponentialRampToValueAtTime(0.0001, t + land + 0.5);
  const flick = c.createGain(); flick.gain.value = 1; flick.connect(fg);
  // One rush through the veil, leaving the landing in the centre.
  v.lfo(1 / land, 0.45, flick.gain);
  const wake = glide(v, 'bandpass', 1.2, [[0.1, 620], [land, 3300], [land + 0.12, 430]]);
  v.loop(wake); wake.connect(swellAt(v, 0.08, land, 0.23, 0.28, travel));
  v.loop(fizz); fizz.connect(v.flange(flick, 1.5, 1, 3, 0.4));
  // the forming: the swirl let out, bright falling to warm
  for (const [pan, rate] of [[-0.45, 2.2], [0.45, 2.9]]) {
    const f = c.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 0.8;
    f.frequency.setValueAtTime(6000, t + land); f.frequency.exponentialRampToValueAtTime(700, t + land + 0.5);
    v.loop(f); f.connect(v.flange(blowAt(v, land, 0.4, 0.7, v.lane(1, pan), 0.03), 3, 2.5, rate, 0.6));
  }
  // the breath of air where he lands
  const breath = v.sweep('lowpass', 1200, 250, 0.4, 0.8);
  breath.frequency.cancelScheduledValues(t); breath.frequency.setValueAtTime(1200, t + land); breath.frequency.exponentialRampToValueAtTime(250, t + land + 0.35);
  v.loop(breath); breath.connect(blowAt(v, land, 0.45, 0.45, v.out, 0.01));
  v.start(); v.stopAt(t + land + 1.1);
}

// The staffs' own spells (#402), built as the rest of the wizard's: noise, driven blows and the hall, no notes (their
// first sounds were a filtered hiss and an oscillator each, and Lifethread's a chord and a note a second, a second
// tune over the music; from play, "need better sound effects, pls match other spells/effects"). Each is what it
// shows: an orb of fire heaved and bursting, lightning gathering, leaping and striking, a beam of life held.

/** Cinderburst hurled, a heavy orb of fire, one a second: a spit as it lights, the heave of it thrown (dark noise
 *  opening, driven), the flame's roar rising as it leaves and falling as it goes, and its embers crackling after it.
 *  Each cast a little apart in colour and pan. */
function cinderCast(): void {
  const v = voice(0, 0.25);
  const { c, t } = v;
  const k = 0.92 + Math.random() * 0.16, lane = v.lane(1, Math.random() * 0.3 - 0.15);
  // the spit
  const spit = c.createBiquadFilter(); spit.type = 'highpass'; spit.frequency.value = 2600;
  v.loop(spit); spit.connect(v.hit(0.14, 0.09, lane, 0.002));
  // the heave
  const heave = v.sweep('bandpass', 320, 1500 * k, 0.16, 0.6);
  v.loop(heave); heave.connect(drive(3)).connect(v.hit(0.2, 0.45, lane, 0.03));
  // the roar, flanged
  const roar = glide(v, 'bandpass', 1.1, [[0, 500 * k], [0.065, 2600 * k], [0.17, 970], [0.35, 1480], [0.65, 320]]);
  v.loop(roar); roar.connect(v.flange(v.hit(0.38, 0.86, lane, 0.052), 4, 3, 1.6, 0.55));
  // the embers
  const embers = v.sweep('bandpass', 3800 * k, 1800, 0.6, 0.7);
  v.crackle(embers, 0.7 * k); embers.connect(blowAt(v, 0.05, 0.6, 0.6, lane, 0.02));
  v.start(); v.stopAt(t + 0.95);
}

/** Cinderburst bursting: a driven blow, a blast closing from bright to dark, the fire washing out to both sides and
 *  its embers scattering. */
function cinderBlast(): void {
  const v = voice(0, 0.5);
  const { c, t } = v;
  const lane = v.lane(1, Math.random() * 0.4 - 0.2);
  // the blow
  const sh = drive(3.2); sh.connect(v.hit(0.2, 0.5, lane));
  const o = v.osc('sine', 160, sh); o.frequency.setValueAtTime(160, t); o.frequency.exponentialRampToValueAtTime(48, t + 0.4);
  // the blast
  const blast = v.sweep('bandpass', 3600, 380, 0.55, 0.5);
  v.loop(blast); blast.connect(drive(2.8)).connect(v.hit(0.2, 0.6, lane, 0.002));
  // the fire washing out
  for (const [side, rate] of [[-0.6, 1.3], [0.6, 1.8]]) {
    const f = v.sweep('bandpass', 700, 2600, 0.5, 0.8);
    v.loop(f); f.connect(v.flange(v.hit(0.26, 0.8, v.lane(1, side), 0.04), 4, 3, rate, 0.55));
  }
  // the embers
  const embers = c.createBiquadFilter(); embers.type = 'bandpass'; embers.frequency.value = 3000; embers.Q.value = 0.7;
  v.crackle(embers, 0.84); embers.connect(blowAt(v, 0.14, 0.85, 1.1, lane, 0.018));
  // Lingering ground fire hisses and flares after the pressure wave.
  const bed = glide(v, 'bandpass', 0.75, [[0.15, 1450], [0.33, 720], [0.62, 1250], [1.24, 340]]);
  v.loop(bed); bed.connect(swellAt(v, 0.12, 0.32, 0.19, 0.96, lane));
  v.start(); v.stopAt(t + 1.3);
}

/** Lifethread held, a beam of life: a soft swell as it takes hold, then warm air breathing in each ear through a slow
 *  flanger, a faint shimmer over it, motes of light as sparse soft crackle, and a low warmth under it, all swelling a
 *  little once a second as its heal is counted. Gentle, where every other spell strikes. Returns a stop(), which
 *  lets it fade. */
function threadHeld(): () => void {
  const v = voice(0.25, 0.4);
  const { c } = v;
  // the taking hold
  const open = v.sweep('bandpass', 500, 3200, 0.5, 0.8);
  v.loop(open); open.connect(v.flange(v.hit(0.12, 0.8, v.out, 0.2), 4, 3, 1.1, 0.5));
  // the breath
  const breath = c.createGain(); breath.gain.value = 0.8; breath.connect(v.out);
  v.lfo(1, 0.26, breath.gain);
  for (const [pan, rate, hz] of [[-0.55, 0.19, 900], [0.55, 0.27, 1250]]) {
    const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = hz; f.Q.value = 0.8;
    v.loop(f); f.connect(v.flange(v.lane(0.14, pan, breath), 5, 3.5, rate, 0.6));
    // Opposing swells follow the intertwined strands around the shared pulse.
    v.lfo(1, Math.sign(pan) * hz * 0.33, f.frequency);
    v.lfo(rate * 1.3, hz * 0.15, f.frequency);
  }
  // the shimmer
  const shimmer = c.createBiquadFilter(); shimmer.type = 'highpass'; shimmer.frequency.value = 5200;
  v.loop(shimmer); shimmer.connect(v.flange(v.lane(0.018, 0, breath), 2, 1.5, 0.6, 0.55));
  // the motes
  for (const [pan, rate] of [[-0.4, 0.3], [0.4, 0.37]]) {
    const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 4200; f.Q.value = 1.4;
    v.crackle(f, rate); f.connect(v.lane(0.27, pan, breath));
  }
  // the warmth
  const warm = c.createBiquadFilter(); warm.type = 'lowpass'; warm.frequency.value = 380; warm.Q.value = 0.8;
  v.loop(warm); warm.connect(drive(2)).connect(v.lane(0.09, 0, breath));
  v.start();
  let done = false;
  return () => { if (!done) v.end(0.5); done = true; };
}

// The warrior's sounds: steel, wood, earth and a man's weight, each skill the thing it shows and told from the others
// by ear (before, every swing was one whoosh, `swing`, and every hit one clang, a triangle note at 1180 Hz; Power
// Strike's charge a saw gliding up two octaves). Noise alone, as the wizard's: air cut by a blade, driven blows whose
// weight is in the mids, grit, and iron as short bands of noise at frequencies drawn anew at every blow (`iron`), so
// metal rings without ever playing the same note twice, or a note at all.

/** how heavy the weapon swung is: a blade in each hand, a one-hander, a great weapon in both */
export type Heft = 0 | 1 | 2;

/** A gain silent until `from` s in, swelling to `peak` at `peakAt` s and dying over `fall` s, into `to`: a swing's
 *  air, loudest as the blade passes. */
export function swellAt(v: ReturnType<typeof voice>, from: number, peakAt: number, peak: number, fall: number, to: AudioNode = v.out): GainNode {
  const g = v.c.createGain(); g.gain.setValueAtTime(0.0001, v.t); g.gain.setValueAtTime(0.0001, v.t + from);
  g.gain.exponentialRampToValueAtTime(peak, v.t + Math.max(peakAt, from + 0.01));
  g.gain.exponentialRampToValueAtTime(0.0001, v.t + Math.max(peakAt, from + 0.01) + fall);
  g.connect(to); return g;
}

/** A filter whose frequency passes through `points` ([s in, Hz], the first its start). */
export function glide(v: ReturnType<typeof voice>, type: BiquadFilterType, q: number, points: [number, number][]): BiquadFilterNode {
  const f = v.c.createBiquadFilter(); f.type = type; f.Q.value = q;
  f.frequency.setValueAtTime(points[0][1], v.t);
  for (const [at, hz] of points) {
    if (at <= 0) f.frequency.setValueAtTime(hz, v.t); else f.frequency.exponentialRampToValueAtTime(hz, v.t + at);
  }
  return f;
}

/** Iron struck, `at` s in: `n` narrow bands of noise between `lo` and `hi` Hz, drawn anew each time, so it rings as
 *  metal does and never as the same note (the old `clang` was a triangle falling from 1180 Hz, the same at every hit).
 *  Narrow and long, as steel rings: wide bands dying in a tenth of a second were a knock of wood (from play, "sounds
 *  like wooden swords"). */
export function iron(v: ReturnType<typeof voice>, at: number, n: number, lo: number, hi: number, peak: number, decay: number, to: AudioNode = v.out): void {
  for (let i = 0; i < n; i++) {
    const f = v.c.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 12;
    f.frequency.value = lo * (hi / lo) ** ((i + Math.random()) / n);
    v.loop(f); f.connect(blowAt(v, at, peak * 1.8 * (0.7 + 0.6 * Math.random()), decay * (0.6 + 0.8 * Math.random()), to, 0.001));
  }
}

/** Grit: `n` grains of noise between `lo` and `hi` Hz scattered over `span` s from `from`, thinning, each in its own
 *  place: stone splitting, earth thrown, splinters. */
export function grit(v: ReturnType<typeof voice>, n: number, from: number, span: number, lo: number, hi: number, peak: number): void {
  for (let i = 0; i < n; i++) {
    const k = Math.pow(Math.random(), 1.6);
    const f = v.c.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 1.4; f.frequency.value = lo * (hi / lo) ** Math.random();
    v.loop(f); f.connect(blowAt(v, from + k * span, peak * (1 - 0.7 * k), 0.04 + Math.random() * 0.07, v.lane(1, Math.random() * 1.4 - 0.7), 0.001));
  }
}

/** A blow's weight, `at` s in: dark noise closing from `from` Hz to `to`, driven, so a laptop hears its mids; and
 *  under it the floor of the noise driven hard, so its harmonics carry the weight at 200 to 700 Hz and it lasts
 *  (a knock alone, starting at 2 kHz and gone in a quarter second, was a wooden sword's). */
export function thump(v: ReturnType<typeof voice>, at: number, from: number, to: number, peak: number, decay: number, out: AudioNode = v.out, k = 3.2): void {
  // (closing no lower than 110 Hz, and nothing under 70 kept: the dark of it is heard, the sub under it isn't)
  const f = glide(v, 'lowpass', 0.9, [[0, from], [at, from], [at + decay * 0.5, Math.max(110, to)]]);
  const floor = v.c.createBiquadFilter(); floor.type = 'highpass'; floor.frequency.value = 70; floor.Q.value = 0.6;
  v.loop(f); f.connect(drive(k)).connect(floor).connect(blowAt(v, at, peak, decay, out, 0.003));
  const low = v.c.createBiquadFilter(); low.type = 'lowpass'; low.frequency.value = 150; low.Q.value = 0.7;
  const tame = v.c.createBiquadFilter(); tame.type = 'lowpass'; tame.frequency.value = 1400;
  // (what's under 120 Hz cut after the drive: a laptop can't play it, and it only filled the compressor)
  const cut = v.c.createBiquadFilter(); cut.type = 'highpass'; cut.frequency.value = 120; cut.Q.value = 0.6;
  const push = v.c.createGain(); push.gain.value = 4;
  v.loop(low); low.connect(push).connect(drive(6)).connect(cut).connect(tame).connect(blowAt(v, at, peak * 0.7, decay * 1.4, out, 0.004));
}

/** Armour and what's under it giving, `at` s in: a crunch of mid noise driven hard, and a meaty blow under it. */
function crunch(v: ReturnType<typeof voice>, at: number, peak: number, decay: number, out: AudioNode = v.out): void {
  const f = v.c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 700 + Math.random() * 300; f.Q.value = 0.9;
  v.loop(f); f.connect(drive(5)).connect(blowAt(v, at, peak, decay, out, 0.002));
  const meat = v.c.createBiquadFilter(); meat.type = 'bandpass'; meat.frequency.value = 260; meat.Q.value = 1.1;
  v.loop(meat); meat.connect(drive(4)).connect(blowAt(v, at, peak * 1.2, decay * 1.5, out, 0.003));
}

/** A blow of earth or of a body, `at` s in: the noise under 450 Hz, broad (no band in it to ring, as the narrow
 *  320 to 360 Hz punch did: from play, "still sounds like its hitting a tincan"), driven hard so its weight is heard
 *  in the low mids, what's under 90 Hz cut. A whump, not a clang. */
export function whump(v: ReturnType<typeof voice>, at: number, peak: number, decay: number, out: AudioNode = v.out): void {
  const low = v.c.createBiquadFilter(); low.type = 'lowpass'; low.frequency.value = 450; low.Q.value = 0.5;
  const push = v.c.createGain(); push.gain.value = 3;
  const cut = v.c.createBiquadFilter(); cut.type = 'highpass'; cut.frequency.value = 90; cut.Q.value = 0.5;
  const top = v.c.createBiquadFilter(); top.type = 'lowpass'; top.frequency.value = 1600; top.Q.value = 0.5;
  v.loop(low); low.connect(push).connect(drive(5)).connect(cut).connect(top).connect(blowAt(v, at, peak, decay, out, 0.003));
}

/** A smash, `at` s in: its instant, all the noise over 500 Hz driven hard and gone in a tenth of a second, a driven
 *  body of it round 1.4 kHz, and what breaks under it, a burst of stone and grit thinning over `spread` s. The front a
 *  great blow needs: without it, earth and weight alone were a muffled thud (from play, "should be a smash!"). */
function smash(v: ReturnType<typeof voice>, at: number, peak: number, spread: number, out: AudioNode = v.out): void {
  const edge = v.c.createBiquadFilter(); edge.type = 'highpass'; edge.frequency.value = 500; edge.Q.value = 0.5;
  v.loop(edge); edge.connect(drive(6)).connect(blowAt(v, at, peak, 0.14, out, 0.0008));
  const body = v.c.createBiquadFilter(); body.type = 'bandpass'; body.frequency.value = 1400; body.Q.value = 0.5;
  v.loop(body); body.connect(drive(4)).connect(blowAt(v, at, peak * 0.8, 0.22, out, 0.001));
  grit(v, Math.round(10 + spread * 40), at, spread, 700, 5000, peak * 1.1);
}

/** The ground answering a great blow, `at` s in: dark noise driven, long, its top closing. */
export function rumble(v: ReturnType<typeof voice>, at: number, peak: number, decay: number): void {
  const f = glide(v, 'lowpass', 1, [[0, 600], [at, 600], [at + decay, 180]]);
  const floor = v.c.createBiquadFilter(); floor.type = 'highpass'; floor.frequency.value = 90; floor.Q.value = 0.6;
  v.loop(f); f.connect(drive(4)).connect(floor).connect(blowAt(v, at, peak, decay, v.out, 0.01));
}

/** A crack, `at` s in: a few milliseconds of bright noise. */
export function crack(v: ReturnType<typeof voice>, at: number, peak: number, out: AudioNode = v.out, hz = 2400): void {
  const f = v.c.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = hz;
  v.loop(f); f.connect(blowAt(v, at, peak, 0.06, out, 0.001));
}

/** A blade's air through `to`, loudest `lead` s in as it passes: a band of noise rising to `top` Hz and falling
 *  away, lightly flanged (the edge), and the hiss of the edge itself over `edge` Hz. */
function bladeAir(v: ReturnType<typeof voice>, from: number, lead: number, tail: number, low: number, top: number, edge: number, peak: number, to: AudioNode): void {
  const air = glide(v, 'bandpass', 1.3, [[0, low], [from, low], [lead, top], [lead + tail, low * 1.2]]);
  v.loop(air); air.connect(v.flange(swellAt(v, from, lead, peak, tail * 1.6, to), 1.6, 1, 5, 0.4));
  const hiss = v.c.createBiquadFilter(); hiss.type = 'highpass'; hiss.frequency.value = edge;
  v.loop(hiss); hiss.connect(swellAt(v, Math.max(from, lead - 0.06), lead, peak * 0.16, tail, to));
}

/** A pan crossing from `from` to `to` between `start` and `end` s in, into the voice's output. */
function crossing(v: ReturnType<typeof voice>, from: number, to: number, start: number, end: number): StereoPannerNode {
  const p = v.c.createStereoPanner(); p.connect(v.out);
  p.pan.setValueAtTime(from, v.t); p.pan.setValueAtTime(from, v.t + start); p.pan.linearRampToValueAtTime(to, v.t + end);
  return p;
}

/** Rending Cleave's swing, its blade passing `lead` s in (as the blow lands), sweeping `way` (+1 from the right ear
 *  to the left): a one-hander's cut of air; a great weapon's lower and longer, with the weight of it moving under;
 *  a blade of two quick and thin. Each a little apart, as a held button swings again and again. */
function cleaveSwing(lead: number, heft: Heft, way: number, pair?: number): void {
  const v = voice(0, 0.12);
  // A short answering cut leaves air between the contacts. Give the
  // crossing finish two converging passes and the wheel a lower arc.
  const k = (0.92 + Math.random() * 0.16) * (pair === CLEAVE.RETURN ? 1.24 : pair === CLEAVE.WHEEL ? 0.68 : 1);
  const at = Math.max(0.06, lead), from = Math.max(0, at - [0.14, 0.2, 0.3][heft]), tail = pair === CLEAVE.RETURN ? 0.064 : [0.13, 0.18, 0.28][heft];
  const across = crossing(v, way * 0.5, -way * 0.5, from, at + tail);
  bladeAir(v, from, at, tail, [900, 600, 300][heft] * k, [3200, 2200, 1200][heft] * k, [6000, 4500, 3000][heft], [0.33, 0.6, 0.65][heft], across);
  if (pair === CLEAVE.DRIVE) bladeAir(v, from + 0.024, at + 0.022, tail, 550, 2200, 5200, 0.26,
    crossing(v, -way * 0.7, way * 0.7, from, at + tail));
  // the weapon's weight moving the air: a great weapon's most
  const body = glide(v, 'lowpass', 0.8, [[0, 220], [from, 220], [at, [700, 600, 520][heft]], [at + tail, 200]]);
  v.loop(body); body.connect(drive(3.5)).connect(swellAt(v, from, at, [0.14, 0.24, 0.42][heft], tail * 1.8, across));
  v.start(); v.stopAt(v.t + at + tail * 2 + 0.3);
}

/** Rending Cleave biting: the blow's weight, the blade's steel on armour and bone, a tear. A great weapon's is a
 *  heavier, duller blow; a light blade's a sharp one. */
type ContactMaterial = 'stone' | 'armour' | 'body';
function cleaveBite(heft: Heft, form: number, head?: 'maul' | 'mace' | 'axe', material?: ContactMaterial): void {
  const v = voice(0, 0.3);
  const lane = v.lane(1, Math.random() * 0.4 - 0.2);
  // A dry splintering tail on an actual hit. Let the first cut die
  // quickly, then leave the return audible under the next windup.
  if (!heft && material === 'body') {
    const back = form === CLEAVE.RETURN;
    grit(v, back ? 5 : 3, 0.019, back ? 0.095 : 0.056, 670, 3650, 0.23);
    iron(v, 0.014, 2, back ? 1900 : 1140, back ? 4300 : 2800, 0.052, back ? 0.32 : 0.14, lane);
  }
  if (!heft && (form === CLEAVE.DRIVE || form === CLEAVE.WHEEL)) {
    smash(v, 0.004, 0.16, 0.055, lane);
    whump(v, 0.009, 0.23, 0.19, lane);
  }
  crack(v, 0, [0.2, 0.24, 0.28][heft], lane, 2000);
  thump(v, 0, [1300, 1000, 750][heft], 60, [0.36, 0.46, 0.6][heft], [0.32, 0.42, 0.6][heft], lane, 4);
  crunch(v, 0, [0.16, 0.2, 0.26][heft], [0.12, 0.15, 0.2][heft], lane);
  // One voice per sweep. A short break and a trail of loose grit on
  // stone, a damped second thud on a body. Only plate rings out.
  if (material === 'stone') {
    smash(v, 0, 0.21 + 0.035 * heft, 0.085, lane);
    grit(v, 5, 0.019, 0.17, 370, 1850, 0.11);
    whump(v, 0.014, 0.23, 0.24, lane);
  } else if (material === 'body') {
    whump(v, 0.013, 0.18 + 0.05 * heft, 0.15, lane);
    crunch(v, 0.027, 0.12, 0.09, lane);
  }
  if (head === 'maul') {
    whump(v, 0, 0.32, 0.38);
    rumble(v, 0.018, 0.23, 0.47);
    crunch(v, 0.048, 0.22, 0.22, lane);
  } else if (head === 'mace') {
    whump(v, 0.004, 0.24, 0.22);
    crunch(v, 0.024, 0.18, 0.15, lane);
    if (material === 'armour') bronze(v, 318, 0.045, 0.22, lane, 0.008);
  } else {
    if (material === 'armour') bronze(v, [665, 438, 292][heft] * (form === CLEAVE.RETURN ? 1.35 : 1), 0.068, 0.54, lane, 0.009);
    if (head === 'axe' && material === 'armour') iron(v, 0.012, 4, 810, 4300, 0.18, 0.42, crossing(v, 0.65, -0.65, 0, 0.16));
  }
  // A high scrape on the return cues the finisher. The overhead drives into earth, the wheel rings across the ears.
  if (material === 'armour' && form === CLEAVE.RETURN) iron(v, 0.032, 2, 2800, 6100, 0.076, 0.26, lane);
  if (form === CLEAVE.DRIVE && head !== 'maul') { whump(v, 0.022, 0.38, 0.29); rumble(v, 0.04, 0.14, 0.54); }
  if (material === 'armour' && form === CLEAVE.WHEEL) iron(v, 0.046, 4, 920, 3600, 0.13, 0.47, crossing(v, 0.55, -0.55, 0, 0.21));
  if (material === 'armour') iron(v, 0, 3, [1700, 1200, 650][heft], [6500, 5000, 3000][heft], 0.09, [0.35, 0.45, 0.6][heft], lane);
  v.start(); v.stopAt(v.t + 1.1);
}

/** Twin Fangs: a lunge and two cuts, the right blade `first` s in and the left `apart` s after it. A scuff of the
 *  boot and a push of air as he springs, then two thin, quick slices, each in its own ear and the second higher. */
function fangs(first: number, apart: number): void {
  const v = voice(0, 0.12);
  const scuff = v.c.createBiquadFilter(); scuff.type = 'bandpass'; scuff.frequency.value = 1700; scuff.Q.value = 0.7;
  v.loop(scuff); scuff.connect(v.hit(0.1, 0.09, v.out, 0.004));
  const push = glide(v, 'lowpass', 0.8, [[0, 350], [first * 0.6, 1300], [first + apart, 300]]);
  v.loop(push); push.connect(swellAt(v, 0, first * 0.6, 0.16, 0.35));
  [first, first + apart].forEach((at, i) => {
    const side = i ? -1 : 1, k = i ? 1.15 : 1;
    const across = crossing(v, side * 0.6, -side * 0.15, at - 0.08, at + 0.08);
    bladeAir(v, Math.max(0, at - 0.09), at, 0.1, 1200 * k, 4200 * k, 6500, 0.4, across);
  });
  v.start(); v.stopAt(v.t + first + apart + 0.5);
}

/** A fang biting: a light, sharp blow on its own side. */
function fangBite(i: number): void {
  const v = voice(0, 0.25);
  const lane = v.lane(1, i ? -0.4 : 0.4);
  crack(v, 0, 0.18, lane, 2600);
  thump(v, 0, 1500 * (i ? 1.1 : 1), 70, 0.34, 0.3, lane, 3.5);
  crunch(v, 0, 0.14, 0.11, lane);
  bronze(v, i ? 968 : 706, 0.056, 0.32, lane);
  iron(v, 0, 2, 2000, 7000, 0.065, 0.25, lane);
  v.start(); v.stopAt(v.t + 0.9);
}

/** Thunder Crescent's swing: the great weapon brought down into the ground `lead` s in, its air falling as it comes,
 *  and the lightning gathering along the blade, a crackle rising. */
function crescentSwing(lead: number): void {
  const v = voice(0, 0.15);
  const at = Math.max(0.08, lead), from = Math.max(0, at - 0.3);
  const air = glide(v, 'bandpass', 1.2, [[0, 2600], [from, 2600], [at, 480]]);
  v.loop(air); air.connect(v.flange(swellAt(v, from, at, 0.4, 0.1), 2, 1.4, 4, 0.5));
  const body = glide(v, 'lowpass', 0.8, [[0, 250], [at, 650]]);
  v.loop(body); body.connect(drive(2.5)).connect(swellAt(v, from, at, 0.26, 0.12));
  const gather = glide(v, 'bandpass', 0.7, [[0, 2200], [at, 4600]]);
  v.crackle(gather, 1.1); gather.connect(swellAt(v, 0, at, 0.7, 0.08));
  v.start(); v.stopAt(v.t + at + 0.4);
}

/** Thunder Crescent struck: the blade bites the ground (a blow, a crack of stone, grit thrown), a clap of thunder
 *  closing from white to dark, and the crescent tearing away along the ground, its crackle and its rush darkening as
 *  it goes. */
function crescentStrike(): void {
  const v = voice(0, 0.5);
  const { c } = v;
  thump(v, 0, 1100, 50, 0.55, 0.75, v.out, 4.5);
  rumble(v, 0.02, 0.24, 1.1);
  crack(v, 0, 0.26);
  // A crack close by, with the rolling return arriving first from the left.
  grit(v, 4, 0.01, 0.18, 500, 2200, 0.24);
  breath(v, 0.11, 0.67, 0.24, 975, v.lane(1, -0.6));
  breath(v, 0.23, 0.96, 0.21, 560, v.lane(1, 0.45));
  // the clap
  const clap = v.sweep('lowpass', 6500, 280, 0.55, 0.9);
  v.loop(clap); clap.connect(drive(3)).connect(v.hit(0.2, 0.6, v.out, 0.002));
  // the crescent leaving: lightning's spit, and its rush along the ground, both closing as it goes away
  const away = v.sweep('lowpass', 9000, 1100, 0.85, 0.7); away.connect(v.out);
  const spit = c.createBiquadFilter(); spit.type = 'bandpass'; spit.frequency.value = 3300; spit.Q.value = 0.6;
  v.crackle(spit, 1.5); spit.connect(v.hit(1, 0.95, away, 0.002));
  const rush = v.sweep('bandpass', 2600, 500, 0.8, 1);
  v.loop(rush); rush.connect(v.flange(v.hit(0.2, 0.9, away, 0.02), 3, 2.5, 2.4, 0.65));
  v.start(); v.stopAt(v.t + 1.6);
}

/** The crescent's lightning leaping onto a foe: a snap, a spit of crackle and a small pop. */
function crescentArc(): void {
  const v = voice(0, 0.25);
  const lane = v.lane(1, Math.random() * 0.8 - 0.4);
  crack(v, 0, 0.16, lane, 3000);
  const spit = v.c.createBiquadFilter(); spit.type = 'bandpass'; spit.frequency.value = 3600; spit.Q.value = 0.7;
  v.crackle(spit, 1.6); spit.connect(v.hit(0.6, 0.24, lane, 0.001));
  thump(v, 0, 2600, 380, 0.11, 0.22, lane, 2.5);
  v.start(); v.stopAt(v.t + 0.6);
}

/** A blow caught on the shield: the thock of its wood, the iron of its boss and rim, and its rattle on the arm. */
function shieldBlock(): void {
  const v = voice(0, 0.3);
  const lane = v.lane(1, Math.random() * 0.4 - 0.2);
  crack(v, 0, 0.2, lane, 2200);
  const wood = v.c.createBiquadFilter(); wood.type = 'bandpass'; wood.frequency.value = 240 + Math.random() * 50; wood.Q.value = 1.1;
  v.loop(wood); wood.connect(drive(4)).connect(v.hit(0.4, 0.3, lane, 0.002));
  thump(v, 0, 1100, 60, 0.4, 0.4, lane, 4);
  bronze(v, 272, 0.092, 0.72, lane, 0.006);
  iron(v, 0, 3, 600, 3200, 0.11, 0.41, lane);
  iron(v, 0.03, 2, 2400, 5600, 0.05, 0.2, lane);
  v.start(); v.stopAt(v.t + 1.1);
}

/** The guard broken: a blow too big for the shield. A crack, the wood's thock driven hard, splinters, the iron
 *  ringing longer and lower, and the shield scraped aside as he staggers. */
function guardBreak(): void {
  const v = voice(0, 0.4);
  crack(v, 0, 0.3, v.out, 2000);
  const wood = v.c.createBiquadFilter(); wood.type = 'bandpass'; wood.frequency.value = 280; wood.Q.value = 1.1;
  v.loop(wood); wood.connect(drive(4)).connect(v.hit(0.6, 0.45, v.out, 0.002));
  thump(v, 0, 1200, 55, 0.55, 0.65, v.out, 4.5);
  grit(v, 9, 0.01, 0.28, 600, 2800, 0.34);
  iron(v, 0, 5, 450, 2200, 0.22, 0.7);
  const scrape = glide(v, 'bandpass', 1.4, [[0, 1700], [0.15, 1700], [0.6, 520]]);
  v.loop(scrape); scrape.connect(v.flange(swellAt(v, 0.12, 0.24, 0.13, 0.5), 2.5, 2, 3, 0.6));
  v.start(); v.stopAt(v.t + 1.4);
}

/** Steel Tempest held: the blades going round `turns` times a second. Their air, a flanged band of noise circling
 *  the ears and brightening as it passes, the weight of the weapon under it, and the hiss of the edge on the other
 *  side; a great weapon's lower and heavier. Let go, it winds down: the turn slowing, its air closing to dark, and
 *  the blade's last sweep falling away. Returns that stop(). */
function tempestSpin(turns: number, heft: Heft): () => void {
  const v = voice(0.14, 0.15);
  const { c, t } = v;
  const centre = [1200, 900, 560][heft];
  // the turn: one oscillator, which what goes round follows
  const turn = c.createGain(); turn.gain.value = 1;
  const round = v.osc('sine', turns, turn);
  const follow = (depth: number, param: AudioParam): void => { const g = c.createGain(); g.gain.value = depth; turn.connect(g).connect(param); };
  // the blades' air
  const pan = c.createStereoPanner(); pan.connect(v.out); follow(0.65, pan.pan);
  const air = c.createBiquadFilter(); air.type = 'bandpass'; air.Q.value = 1.2;
  air.frequency.setValueAtTime(centre * 0.4, t); air.frequency.setTargetAtTime(centre, t, 0.08);
  follow(centre * 0.35, air.frequency);
  const airG = c.createGain(); airG.gain.value = 0.24; airG.connect(pan);
  v.loop(air); air.connect(v.flange(airG, 4, 2.6, turns * 0.37, 0.55));
  // the weapon's weight
  const body = c.createBiquadFilter(); body.type = 'lowpass'; body.frequency.value = [460, 420, 380][heft]; body.Q.value = 0.9;
  const bodyG = c.createGain(); bodyG.gain.value = [0.15, 0.19, 0.27][heft];
  v.loop(body); body.connect(drive(3)).connect(bodyG).connect(v.out);
  v.lfo(0.31, 90, body.frequency);
  // the edge, on the other side of the turn
  const edgePan = c.createStereoPanner(); edgePan.connect(v.out); follow(-0.7, edgePan.pan);
  const edge = c.createBiquadFilter(); edge.type = 'highpass'; edge.frequency.value = [6000, 5000, 3600][heft];
  const whistle = c.createBiquadFilter();
  whistle.type = 'bandpass'; whistle.Q.value = 9;
  whistle.frequency.value = centre * 1.86;
  follow(centre * 0.61, whistle.frequency);
  v.loop(whistle); whistle.connect(v.lane(0.102, 0));
  const edgeG = c.createGain(); edgeG.gain.value = 0.015; edgeG.connect(edgePan);
  v.loop(edge); edge.connect(edgeG);
  v.start();
  return () => {
    const n = v.end(1.1);
    v.out.gain.cancelScheduledValues(n); v.out.gain.setValueAtTime(Math.max(v.out.gain.value, 0.0001), n);
    v.out.gain.setTargetAtTime(0.0001, n, 0.16);
    round.frequency.setTargetAtTime(0.4, n, 0.2);
    air.frequency.cancelScheduledValues(n); air.frequency.setTargetAtTime(260, n, 0.18);
    body.frequency.setTargetAtTime(140, n, 0.18);
    tempestOut(heft);
  };
}

/** The spin's last sweep as it's let go: the blade's air falling from bright to dark, and the feet catching his weight. */
function tempestOut(heft: Heft): void {
  const v = voice(0, 0.25);
  const f = v.sweep('bandpass', [2400, 1900, 1300][heft], 240, 0.45, 1.1);
  v.loop(f); f.connect(v.flange(v.hit(0.2, 0.55, v.out, 0.02), 4, 3, 1.3, 0.55));
  thump(v, 0.16, 700, 150, 0.12, 0.3, v.out, 2.5);
  v.start(); v.stopAt(v.t + 0.9);
}

/** The tempest's blades biting as they go round: a light blow and a chink of steel, each in its own place. */
function tempestBite(heft: Heft): void {
  const v = voice(0, 0.2);
  const lane = v.lane(1, Math.random() * 1.2 - 0.6);
  thump(v, 0, [1600, 1300, 900][heft] * (0.85 + Math.random() * 0.3), 70, [0.22, 0.26, 0.36][heft], 0.26, lane, 3.5);
  crunch(v, 0, [0.08, 0.1, 0.14][heft], 0.1, lane);
  iron(v, 0, 3, [1800, 1300, 700][heft], [6500, 5000, 3000][heft], 0.06, 0.3, lane);
  v.start(); v.stopAt(v.t + 0.8);
}

/** Bull Rush set off: the brace (`brace` s, his boots grinding into the ground), then the run (`run` s), the air
 *  torn past him and his plate clattering, both dying as he stops. Its push-off, footfalls, blows and stop are their
 *  own sounds, played as each happens. */
function bullCharge(brace: number, run: number): void {
  const v = voice(0, 0.2);
  const end = brace + run;
  const grind = v.c.createBiquadFilter(); grind.type = 'bandpass'; grind.frequency.value = 1300; grind.Q.value = 0.8;
  v.loop(grind); grind.connect(swellAt(v, 0, brace * 0.7, 0.14, 0.18));
  for (const [pan, rate] of [[-0.6, 2.1], [0.6, 2.7]]) {
    const wind = glide(v, 'bandpass', 0.9, [[0, 450], [brace, 450], [brace + run * 0.5, 1700], [end + 0.2, 500]]);
    const g = swellAt(v, brace, brace + run * 0.55, 0.24, 0.45, v.lane(1, pan));
    v.loop(wind); wind.connect(v.flange(g, 3, 2.2, rate, 0.55));
  }
  // his gear jostling as he runs: low and dull (a plate rattle at 2.3 kHz was a tin can)
  const gear = v.c.createBiquadFilter(); gear.type = 'bandpass'; gear.frequency.value = 900; gear.Q.value = 0.6;
  v.crackle(gear, 0.4); gear.connect(swellAt(v, brace, brace + run * 0.5, 0.22, 0.35));
  v.start(); v.stopAt(v.t + end + 0.7);
}

/** The charge's push-off: the ground cracking under the rear foot, stone thrown back. */
function bullLaunch(): void {
  const v = voice(0, 0.35);
  smash(v, 0, 0.24, 0.15);
  bronze(v, 352, 0.053, 0.29, v.out, 0.056);
  whump(v, 0, 0.45, 0.45);
  thump(v, 0, 900, 110, 0.4, 0.5, v.out, 4.5);
  v.start(); v.stopAt(v.t + 0.8);
}

/** A footfall at full tilt, on its `side` (+1 the right): the boot's thump, grit under it and a clink of plate. */
function bullStep(side: number): void {
  const v = voice(0, 0.25);
  const lane = v.lane(1, side * 0.35);
  whump(v, 0, 0.36, 0.26, lane);
  thump(v, 0, 700 * (0.9 + Math.random() * 0.2), 110, 0.3, 0.28, lane, 4);
  const dirt = v.c.createBiquadFilter(); dirt.type = 'bandpass'; dirt.frequency.value = 1100; dirt.Q.value = 0.7;
  v.loop(dirt); dirt.connect(v.hit(0.07, 0.1, lane, 0.002));
  v.start(); v.stopAt(v.t + 0.6);
}

/** The charge meeting a body: a shoulder's weight driven into it, the breath knocked out, plate crunching. */
function bullHit(): void {
  const v = voice(0, 0.35);
  const lane = v.lane(1, Math.random() * 0.4 - 0.2);
  smash(v, 0, 0.3, 0.12, lane);
  whump(v, 0, 0.55, 0.4, lane);
  thump(v, 0, 800, 110, 0.45, 0.45, lane, 4.5);
  // the breath knocked out of it, and its body giving
  const breath = v.sweep('bandpass', 900, 380, 0.2, 0.8);
  v.loop(breath); breath.connect(drive(3)).connect(v.hit(0.2, 0.22, lane, 0.004));
  v.start(); v.stopAt(v.t + 1);
}

/** The charge's stop, a ground-shaking halt: a boom with its weight in the mids, a blast of dust, his boots
 *  skidding and the stones it threw coming down. */
function bullLand(): void {
  const v = voice(0, 0.55);
  smash(v, 0, 0.38, 0.28);
  whump(v, 0, 0.55, 0.75);
  thump(v, 0, 1000, 110, 0.5, 1, v.out, 5);
  rumble(v, 0.02, 0.3, 1.3);
  const dust = v.sweep('lowpass', 6000, 260, 0.5, 0.7);
  v.loop(dust); dust.connect(drive(3)).connect(v.hit(0.17, 0.6, v.out, 0.003));
  const skid = v.sweep('bandpass', 1600, 380, 0.36, 0.9);
  v.loop(skid); skid.connect(v.flange(v.hit(0.12, 0.4, v.out, 0.01), 2.5, 2, 3.2, 0.4));
  bronze(v, 178, 0.087, 0.85, v.out, 0.043);
  grit(v, 7, 0.15, 0.5, 250, 1400, 0.24);
  v.start(); v.stopAt(v.t + 1.7);
}

/** The charge rammed into too great a crowd, and he's stunned by it (#560): the breath driven out of him in a grunt,
 *  his weight rocking back onto his heels in a dull thud, and his gear settling. Earth and a body, so no metal rings
 *  and nothing has a pitch: the grunt is noise swept down through a voice's band, driven. */
function bullDazed(): void {
  const v = voice(0, 0.3);
  const grunt = v.sweep('bandpass', 700, 260, 0.32, 1.4);
  v.loop(grunt); grunt.connect(drive(3.5)).connect(v.hit(0.32, 0.34, v.out, 0.012));
  whump(v, 0.05, 0.4, 0.45);
  thump(v, 0.05, 700, 110, 0.35, 0.5, v.out, 4);
  const gear = v.c.createBiquadFilter(); gear.type = 'bandpass'; gear.frequency.value = 850; gear.Q.value = 0.6;
  v.crackle(gear, 0.3); gear.connect(swellAt(v, 0.08, 0.2, 0.12, 0.5));
  v.start(); v.stopAt(v.t + 1.1);
}

/** The warrior's fists (both hands empty, #400): flesh, cloth, bodies and earth, so no steel rings in any of them
 *  (`iron` is a weapon's) and nothing has a pitch. */

/** A punch thrown, its fist arriving `lead` s in, from the `way` side (+1 the right hand's): a short push of air and
 *  the sleeve's snap, each a little apart, as a held button punches again and again. */
function punchAir(lead: number, way: number): void {
  const v = voice(0, 0.1);
  const k = 0.9 + Math.random() * 0.2;
  const at = Math.max(0.04, lead), from = Math.max(0, at - 0.09), tail = 0.08;
  const lane = v.lane(1, way * 0.3);
  const air = glide(v, 'bandpass', 1.1, [[0, 380 * k], [from, 380 * k], [at, 1500 * k], [at + tail, 420 * k]]);
  v.loop(air); air.connect(swellAt(v, from, at, 0.34, tail * 1.5, lane));
  const cloth = v.c.createBiquadFilter(); cloth.type = 'bandpass'; cloth.frequency.value = 2600 * k; cloth.Q.value = 0.8;
  v.loop(cloth); cloth.connect(swellAt(v, Math.max(from, at - 0.03), at, 0.07, 0.05, lane));
  v.start(); v.stopAt(v.t + at + 0.4);
}

/** A fist landing, from the `way` side, `heat` the hero's Frenzy as a share of its usual most (0 to 1.5): knuckles
 *  on a body. Its front a smack (skin on skin: bright noise and a driven body of it round 1.1 kHz, gone in a few
 *  hundredths), its weight under it (a whump, a thump), the meat of what's struck giving, and as the Frenzy rises a
 *  heavier blow, a bone's crunch and grit under it. Each a little apart in its bands and pan, as blows come four a
 *  second. (The first take, a crack, a whump and a crunch alike at any Frenzy, from play: "we also need better sound
 *  effects".) */
function punchLand(way: number, heat = 0): void {
  const v = voice(0, 0.18);
  const k = 0.9 + Math.random() * 0.2, hot = Math.min(1.5, Math.max(0, heat));
  const lane = v.lane(1, way * 0.3 + Math.random() * 0.2 - 0.1);
  // the smack
  crack(v, 0, 0.16 + 0.04 * hot, lane, 2200 * k);
  const smack = v.c.createBiquadFilter(); smack.type = 'bandpass'; smack.frequency.value = 1100 * k; smack.Q.value = 1.1;
  v.loop(smack); smack.connect(drive(5)).connect(blowAt(v, 0, 0.3, 0.07, lane, 0.0008));
  // its weight
  // The left-hand jab snaps back sooner. The hook keeps a low, longer body.
  const jab = way < 0;
  whump(v, 0.006, 0.43 + 0.15 * hot, (jab ? 0.14 : 0.21) + 0.06 * hot, lane);
  thump(v, 0.012, (jab ? 930 : 680) * k, jab ? 123 : 83, 0.33 + 0.1 * hot, 0.22 + 0.1 * hot, lane, 4.5);
  // the meat giving, and with the Frenzy up, bone
  crunch(v, 0.004, 0.12 + 0.08 * hot, 0.1 + 0.05 * hot, lane);
  if (hot > 0.4) grit(v, Math.round(3 + 5 * hot), 0.01, 0.08, 500, 2600, 0.1 * hot);
  v.start(); v.stopAt(v.t + 0.7);
}

/** A berserker's breath forced out with a blow, `heat` his Frenzy's share: noise swept down through a voice's band and
 *  driven, so it has no pitch; harsher and louder as the Frenzy rises. */
function grunt(heat: number): void {
  const v = voice(0, 0.2);
  const hot = Math.min(1.5, Math.max(0, heat)), k = 0.85 + Math.random() * 0.3;
  const breath = v.sweep('bandpass', 760 * k, 300 * k, 0.16, 1.3);
  v.loop(breath); breath.connect(drive(2.5 + 2 * hot)).connect(v.hit(0.12 + 0.1 * hot, 0.2, v.out, 0.01));
  const chest = v.c.createBiquadFilter(); chest.type = 'lowpass'; chest.frequency.value = 420; chest.Q.value = 0.7;
  v.loop(chest); chest.connect(drive(4)).connect(v.hit(0.1 + 0.08 * hot, 0.16, v.out, 0.012));
  v.start(); v.stopAt(v.t + 0.5);
}

/** Unchained: a berserker's roar torn out of him, rising, held and breaking off, his breath ragged at its end, and a
 *  heavy whump of his weight dropping into his stance under it. Noise alone, driven through a voice's bands. */
function berserkRoar(): void {
  const v = voice(0.02, 0.45);
  const roar = glide(v, 'bandpass', 1.6, [[0, 300], [0.25, 820], [0.75, 700], [1.1, 260]]);
  v.loop(roar); roar.connect(drive(6)).connect(v.hit(0.4, 1.9, v.out, 0.14));
  const throat = glide(v, 'bandpass', 2.2, [[0, 520], [0.3, 1350], [0.8, 1100], [1.1, 420]]);
  v.loop(throat); throat.connect(v.flange(v.hit(0.17, 1.7, v.out, 0.16), 3, 1.5, 7, 0.45));
  const chest = v.c.createBiquadFilter(); chest.type = 'lowpass'; chest.frequency.value = 380;
  v.loop(chest); chest.connect(drive(5)).connect(v.hit(0.3, 1.8, v.out, 0.12));
  breath(v, 0.19, 1.14, 0.32, 1220);
  thump(v, 0.36, 295, 48, 0.24, 0.65);
  whump(v, 0.05, 0.55, 0.5);
  thump(v, 0.05, 800, 110, 0.4, 0.5, v.out, 4.5);
  v.start(); v.stopAt(v.t + 1.8);
}

/** Frenzy come to its full: his heart heard hammering, two dull beats, the second softer. */
function frenzyFull(): void {
  const v = voice(0, 0.15);
  for (const [at, peak] of [[0, 0.5], [0.18, 0.36]]) {
    whump(v, at, peak, 0.22);
    thump(v, at, 380, 110, peak * 0.6, 0.2, v.out, 4);
  }
  v.start(); v.stopAt(v.t + 0.8);
}

/** Wrath's slam: both fists raised and brought down `lead` s in. The air drawn up with the arms, then the floor
 *  breaking under them: its smash, the earth's weight, the ground's answer and the stones it threw coming down. */
function groundPound(lead: number): void {
  const v = voice(0, 0.5);
  const at = Math.max(0.1, lead);
  const rise = glide(v, 'lowpass', 0.8, [[0, 240], [at * 0.7, 900], [at, 300]]);
  v.loop(rise); rise.connect(drive(3)).connect(swellAt(v, 0, at * 0.8, 0.16, at * 0.3));
  smash(v, at, 0.36, 0.3);
  whump(v, at, 0.6, 0.8);
  thump(v, at, 950, 110, 0.5, 1, v.out, 5);
  rumble(v, at + 0.02, 0.32, 1.4);
  thump(v, at + 0.116, 410, 51, 0.32, 0.62);
  grit(v, 9, at + 0.15, 0.6, 250, 1400, 0.22);
  v.start(); v.stopAt(v.t + at + 1.9);
}

/** Power Strike gathered over `dur` s: strength drawn into the weapon. Air drawn in from both sides towards the
 *  middle, opening and swelling, a strain of dark noise under it, the grip creaking; in its last instants the weapon
 *  comes down, its air falling. No pitch climbs (the old `charge` was a saw gliding from 70 to 260 Hz). Returns a
 *  stop() for a cast cut short, which lets it sink away. */
function strikeGather(dur: number): () => void {
  const v = voice(0.05, 0.25);
  const { c, t } = v;
  drawSteel(v, dur);
  const closing: BiquadFilterNode[] = [];
  const swell = (from: number, peak: number, to: AudioNode): GainNode => {
    const g = c.createGain(); g.gain.setValueAtTime(from, t); g.gain.exponentialRampToValueAtTime(peak, t + dur);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.1); g.connect(to); return g;
  };
  // drawn in: from each side to the middle
  for (const [side, rate] of [[-0.8, 0.9], [0.8, 1.3]]) {
    const f = v.sweep('bandpass', 500, 2400, dur, 1.5);
    v.loop(f); f.connect(v.flange(swell(0.004, 0.17, crossing(v, side, 0, 0, dur)), 4, 3, rate, 0.6));
    closing.push(f);
  }
  // the strain
  const strain = v.sweep('lowpass', 180, 800, dur, 1);
  v.loop(strain); strain.connect(drive(3)).connect(swell(0.006, 0.2, v.out));
  closing.push(strain);
  // the grip
  const creak = c.createBiquadFilter(); creak.type = 'bandpass'; creak.frequency.value = 700; creak.Q.value = 2.4;
  v.crackle(creak, 0.3); creak.connect(swell(0.2, 0.55, v.out));
  // the weapon coming down
  const fall = glide(v, 'bandpass', 1.2, [[0, 3000], [dur - 0.16, 3000], [dur, 520]]);
  v.loop(fall); fall.connect(v.flange(swellAt(v, Math.max(0, dur - 0.18), dur, 0.42, 0.1), 2, 1.4, 4, 0.5));
  v.start(); v.stopAt(t + dur + 0.3);
  return () => {
    if (c.currentTime >= t + dur) return;
    const n = v.end(0.35);
    for (const f of closing) { const now = f.frequency.value; f.frequency.cancelScheduledValues(n); f.frequency.setValueAtTime(now, n); f.frequency.setTargetAtTime(200, n, 0.09); }
  };
}

/** A held strike become a Power Strike: the weapon ringing low under its load, the grip drawn tight. */
function strikePeaked(): void {
  const v = voice(0.05, 0.3);
  bronze(v, 196, 0.13, 0.9, v.out, 0.006);
  whump(v, 0, 0.16, 0.4);
  const grip = v.c.createBiquadFilter(); grip.type = 'bandpass'; grip.frequency.value = 900; grip.Q.value = 2;
  v.crackle(grip, 0.25); grip.connect(blowAt(v, 0, 0.3, 0.3, v.out, 0.02));
  v.start(); v.stopAt(v.t + 1);
}

/** Power Strike landed, his heaviest blow (`size`: 1, or less stopped short on a wall): a smash, the floor
 *  breaking under it, a broad whump driven hard over a boom, a blast of dust closing to dark, the floor splitting and
 *  its rubble settling, the ground rumbling after. Earth and stone alone: its steel ringing on the stone and a narrow
 *  punch at 360 Hz were "a tincan". */
function strikeLand(size: number): void {
  const v = voice(0, 0.65);
  const s = 0.55 + 0.45 * size;
  bronze(v, 214, 0.12 * s, 0.92, v.out, 0.016);
  smash(v, 0, 0.4 * s, 0.28 * s);
  whump(v, 0, 0.5 * s, 0.85);
  thump(v, 0, 1000, 110, 0.5 * s, 1.1, v.out, 5);
  rumble(v, 0.02, 0.34 * s, 1.5);
  const blast = v.sweep('lowpass', 7000, 260, 0.6, 0.7);
  v.loop(blast); blast.connect(drive(3)).connect(v.hit(0.2 * s, 0.6, v.out, 0.002));
  // the stone thrown up coming down, and the floor settling
  grit(v, Math.round(6 + 8 * size), 0.2, 0.6, 400, 2500, 0.26 * s);
  const rubble = v.c.createBiquadFilter(); rubble.type = 'lowpass'; rubble.frequency.value = 1200;
  v.crackle(rubble, 0.4); rubble.connect(blowAt(v, 0.15, 0.55 * s, 1, v.out, 0.05));
  v.start(); v.stopAt(v.t + 1.9);
}

/** Iron Bellow: a war cry and the blast it throws out. The cry is noise, not a note: roughened as a throat does
 *  (its level shaken some 70 times a second, unsteadily), through a mouth opening and closing (three bands, the
 *  lowest rising and falling), driven; under it his chest, round it the air thrown outwards in both ears, and the
 *  shields rising: iron stirring, and a hiss of light. */
function bellow(): void {
  const v = voice(0, 0.55);
  const { c, t } = v;
  // the throat
  const rough = c.createGain(); rough.gain.value = 0.55;
  const shake = c.createGain(); shake.gain.value = 0.45; shake.connect(rough.gain);
  const cords = v.osc('sawtooth', 76, shake);
  cords.frequency.setValueAtTime(76, t); cords.frequency.linearRampToValueAtTime(92, t + 0.15); cords.frequency.linearRampToValueAtTime(58, t + 0.85);
  v.lfo(13, 7, cords.frequency);
  v.loop(rough);
  // the mouth
  const cry = drive(3); cry.connect(v.hit(0.5, 1.05, v.out, 0.05));
  for (const [q, level, points] of [
    [3, 1, [[0, 380], [0.14, 780], [0.85, 480]]],
    [4, 0.6, [[0, 1050], [0.14, 1350], [0.85, 1100]]],
    [5, 0.3, [[0, 2500], [0.14, 2900], [0.85, 2500]]],
  ] as [number, number, [number, number][]][]) {
    const f = glide(v, 'bandpass', q, points), g = c.createGain(); g.gain.value = level * 4;
    rough.connect(f).connect(g).connect(cry);
  }
  // the chest
  const chest = c.createBiquadFilter(); chest.type = 'lowpass'; chest.frequency.value = 320;
  rough.connect(chest).connect(drive(3)).connect(v.hit(0.5, 0.9, v.out, 0.05));
  // the air thrown out
  for (const [pan, rate] of [[-0.6, 1.6], [0.6, 2.2]]) {
    const f = v.sweep('bandpass', 420, 2600, 0.4, 0.8);
    v.loop(f); f.connect(v.flange(v.hit(0.32, 0.75, v.lane(1, pan), 0.03), 3, 2.4, rate, 0.55));
  }
  thump(v, 0, 1200, 110, 0.3, 0.5);
  // the shields rising
  // The three spectral shields lock into a fifth and its octave.
  [196, 294, 392].forEach((hz, i) => bronze(v, hz, 0.069, 0.93, v.lane(1, (i - 1) * 0.58), 0.095 + i * 0.09));
  const light = c.createBiquadFilter(); light.type = 'highpass'; light.frequency.value = 5200;
  v.loop(light); light.connect(v.flange(blowAt(v, 0.1, 0.05, 1.1, v.out, 0.2), 2, 1.5, 0.8, 0.6));
  v.start(); v.stopAt(t + 1.6);
}

/** A blow taken on the Bellow's spectral shields: duller than the shield's own, its iron far off, a shimmer shaken
 *  out of it. */
function wardHit(): void {
  const v = voice(0, 0.4);
  thump(v, 0, 900, 200, 0.3, 0.26, v.out, 2.5);
  bronze(v, 392, 0.08, 0.46);
  const shimmer = v.sweep('bandpass', 3400, 1500, 0.3, 1.2);
  v.loop(shimmer); shimmer.connect(v.flange(v.hit(0.14, 0.34, v.out, 0.005), 1.5, 1, 9, 0.7));
  v.start(); v.stopAt(v.t + 0.7);
}

/** A prop chipped by a blow, by what it's made of: timber's thock and splinters, stone's crack and grit (the shared
 *  `clang` was a triangle note at 1180 Hz on every one, heard over every swing that reached a prop). */
function chip(kind: string | undefined): void {
  const v = voice(0, 0.25);
  const lane = v.lane(1, Math.random() * 0.6 - 0.3);
  if (kind === 'wood' || kind === 'sticks' || kind === 'shroom') {
    const wood = v.c.createBiquadFilter(); wood.type = 'bandpass'; wood.frequency.value = 300 + Math.random() * 80; wood.Q.value = 1.2;
    v.loop(wood); wood.connect(drive(4)).connect(v.hit(0.38, 0.22, lane, 0.002));
    thump(v, 0, 900, 70, 0.3, 0.3, lane, 3.5);
    grit(v, 5, 0.005, 0.12, 900, 3200, 0.2);
  } else {
    crack(v, 0, 0.22, lane, 1800);
    thump(v, 0, 1000, 60, 0.34, 0.35, lane, 4);
    grit(v, 7, 0.005, 0.2, 600, 2800, 0.26);
  }
  v.start(); v.stopAt(v.t + 0.8);
}

/** A band of noise round `hz` (wood's hollow knock, `q` wide), driven, struck `at` s in: no tone, the wood's own body. */
function hedgeKnock(v: ReturnType<typeof voice>, at: number, hz: number, q: number, peak: number, decay: number, to: AudioNode = v.out): void {
  const f = v.c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = hz * (0.9 + Math.random() * 0.2); f.Q.value = q;
  v.loop(f); f.connect(drive(4)).connect(blowAt(v, at, peak, decay, to, 0.002));
}

/** The Hedgeward rising: the earth heaved open under it, the stakes driven in one after another down its length
 *  (wood's knock on earth, each its own pitch and place across the ears), the weave and bramble rustling up after,
 *  and the earth settling. Earth, wood and leaves alone: no note over the music. */
function hedgeRise(): void {
  const v = voice(0, 0.22);
  whump(v, 0, 0.32, 0.4);
  rumble(v, 0.02, 0.18, 0.45);
  for (let i = 0; i < 5; i++) {
    const at = 0.03 + i * 0.045 + Math.random() * 0.015, lane = v.lane(1, -0.6 + i * 0.3);
    hedgeKnock(v, at, 330, 1.4, 0.22, 0.16, lane);
    thump(v, at, 800, 120, 0.12, 0.2, lane, 3);
  }
  // (the withies and the bramble's leaves rushing up: a band of noise rising and settling)
  const rustle = glide(v, 'bandpass', 0.9, [[0, 1800], [0.1, 1800], [0.3, 3600], [0.6, 2200]]);
  v.loop(rustle); rustle.connect(blowAt(v, 0.1, 0.12, 0.45, v.out, 0.06));
  grit(v, 12, 0.08, 0.5, 600, 2400, 0.12);
  v.start(); v.stopAt(v.t + 1.2);
}

/** A blow on the Hedgeward: timber's thock under a shake of leaves and creaking withies, splinters flying. */
function hedgeHit(): void {
  const v = voice(0, 0.2);
  const lane = v.lane(1, Math.random() * 0.8 - 0.4);
  // (its weight in the mids: closing to 90 Hz, 57% of it was over 150 Hz, `lab sound hedgeHit`)
  hedgeKnock(v, 0, 280, 1.2, 0.62, 0.26, lane);
  hedgeKnock(v, 0.004, 520, 1.6, 0.3, 0.16, lane);
  thump(v, 0, 1000, 180, 0.32, 0.28, lane, 3.5);
  const leaves = v.c.createBiquadFilter(); leaves.type = 'bandpass'; leaves.frequency.value = 3000 + Math.random() * 800; leaves.Q.value = 0.8;
  v.loop(leaves); leaves.connect(blowAt(v, 0.01, 0.1, 0.28, lane, 0.02));
  grit(v, 6, 0.005, 0.15, 900, 3400, 0.18);
  v.start(); v.stopAt(v.t + 0.7);
}

/** The Hedgeward broken: its stakes snapping (a smash of wood), splinters, the weave tearing and the whole of it
 *  falling in on the earth. */
function hedgeBreak(): void {
  const v = voice(0, 0.3);
  smash(v, 0, 0.3, 0.35);
  for (let i = 0; i < 4; i++) hedgeKnock(v, i * 0.06 + Math.random() * 0.03, 240 + i * 40, 1.1, 0.24, 0.2, v.lane(1, Math.random() * 1.2 - 0.6));
  whump(v, 0.12, 0.34, 0.5);
  const tear = glide(v, 'bandpass', 0.8, [[0, 2600], [0.05, 2600], [0.5, 1200]]);
  v.loop(tear); tear.connect(blowAt(v, 0.04, 0.14, 0.5, v.out, 0.03));
  grit(v, 16, 0.05, 0.6, 500, 3000, 0.16);
  v.start(); v.stopAt(v.t + 1.4);
}

/** One short, dry drink, shared by every class at the flask's tip. */
function draught(): void {
  const c = ctx!, src = c.createBufferSource();
  src.buffer = draughtBuffer(c);
  src.playbackRate.value = 0.97 + Math.random() * 0.06;
  src.connect(master!);
  const t = c.currentTime;
  src.start(t);
  if (c === live) budget.add(1, t + src.buffer.duration / src.playbackRate.value);
}

// The tavern's ale (data/tavern.ts): liquid, wood and breath, noise alone as every sound (no notes over the music).

/** Ale drawn from the cask's tap into a wooden mug over `long` s: the stream's hiss, a hollow band under it falling
 *  as the mug fills (the air in it shorter), a last few drips, and the foam's fizz. */
function alePour(long = 1.4): void {
  const v = voice(0.02, 0.2);
  const stream = v.c.createBiquadFilter(); stream.type = 'bandpass'; stream.frequency.value = 3200; stream.Q.value = 0.9;
  v.loop(stream); stream.connect(swellAt(v, 0, 0.12, 0.16, long));
  const body = glide(v, 'bandpass', 3, [[0, 900], [long, 420]]);
  v.loop(body); body.connect(swellAt(v, 0.05, 0.2, 0.3, long));
  for (let i = 0; i < 3; i++) {
    const drip = v.c.createBiquadFilter(); drip.type = 'bandpass'; drip.frequency.value = 1300 + Math.random() * 400; drip.Q.value = 5;
    v.loop(drip); drip.connect(blowAt(v, long + 0.12 + i * 0.16 + Math.random() * 0.05, 0.22, 0.05, v.out, 0.002));
  }
  grit(v, 26, long * 0.5, long, 4000, 7500, 0.03);
  v.start(); v.stopAt(v.t + long + 0.8);
}

/** A full mug slid across the bar: wood on wood, its scrape fading as it slows, a soft knock as it stops. */
function mugSlide(long = 0.6): void {
  const v = voice(0.01, 0.15);
  const scrape = glide(v, 'bandpass', 1.4, [[0, 1200], [long, 700]]);
  v.loop(scrape); scrape.connect(swellAt(v, 0, 0.03, 0.18, long));
  knock(v, long, 520, 0.2, 0.06);
  whump(v, long, 0.12, 0.06);
  v.start(); v.stopAt(v.t + long + 0.4);
}

/** Chess at the tavern's table (ui/screens/chess; Kenneth: "need sounds. Give some soun prompt for selecting and
 *  placing"): a piece picked up off the board, a little lift of boxwood off baize. A light, high tap of wood and
 *  the softest brush under it, quiet enough to click about the board with. */
function chessLift(): void {
  const v = voice(0, 0.08);
  const k = 0.94 + Math.random() * 0.12;
  knock(v, 0, 1900 * k, 0.12, 0.03);
  const brush = v.c.createBiquadFilter(); brush.type = 'bandpass'; brush.frequency.value = 3800 * k; brush.Q.value = 0.8;
  v.loop(brush); brush.connect(blowAt(v, 0, 0.03, 0.05, v.out, 0.004));
  v.start(); v.stopAt(v.t + 0.2);
}

/** A chess piece set down on its square: the weighted wood's knock on the board, its felted foot dulling it (a low
 *  body and a bright tick an instant apart, each a little different every time, so a game's moves don't repeat). */
function chessPlace(): void {
  const v = voice(0, 0.1);
  const k = 0.92 + Math.random() * 0.16;
  knock(v, 0, 620 * k, 0.32, 0.07);
  knock(v, 0.004, 1600 * k, 0.14, 0.025);
  whump(v, 0, 0.1, 0.05);
  v.start(); v.stopAt(v.t + 0.3);
}

/** A chess piece slid over the board for `long` s, its felted foot on the polished wood (Kenneth: "a sound for when
 *  its moving across the board, like a friction sounding thing", "make it quiet please ... make sure somehow that it
 *  lasts the entire way when the piece is moved"): a soft, dark hush of noise made as long as the piece moves, so it
 *  is timed to the move and not a clip. It follows the glide's ease (world/chessTable.ts): faint as the piece starts,
 *  fullest and a little brighter at its fastest halfway, fading as it slows onto its square, gone as it's set down
 *  (`chessPlace` heard then). A slow waver in its level keeps it from sounding like a steady hiss. Well under the set-
 *  down's knock, and dry: hardly any of the hall. */
function chessSlide(long: number): void {
  const v = voice(0, 0.03);
  const end = Math.max(0.15, long), k = 0.92 + Math.random() * 0.16;
  // (the felt's hush: noise under 1 kHz, its band rising with the piece's speed and falling as it slows)
  const dark = glide(v, 'lowpass', 0.5, [[0, 700 * k], [end * 0.5, 1000 * k], [end, 650 * k]]);
  const body = glide(v, 'bandpass', 0.7, [[0, 380 * k], [end * 0.5, 520 * k], [end, 360 * k]]);
  const level = v.c.createGain(), t = v.t;
  level.gain.setValueAtTime(0.0001, t);
  level.gain.exponentialRampToValueAtTime(0.02, t + Math.min(0.05, end * 0.2));
  level.gain.linearRampToValueAtTime(0.055, t + end * 0.5);
  level.gain.linearRampToValueAtTime(0.025, t + end * 0.88);
  level.gain.exponentialRampToValueAtTime(0.0001, t + end);
  const waver = v.c.createGain(); waver.gain.value = 1;
  v.lfo(5 + Math.random() * 3, 0.18, waver.gain);
  v.loop(dark); dark.connect(body).connect(waver).connect(level).connect(v.out);
  v.start(); v.stopAt(t + end + 0.1);
}

/** A piece taken: the taker set down hard on its square, and the one taken set down beside the board an instant after
 *  (its knock on the table's bare wood, lower and hollower than the board's). */
function chessTake(): void {
  const v = voice(0, 0.12);
  const k = 0.92 + Math.random() * 0.16;
  knock(v, 0, 560 * k, 0.42, 0.08);
  knock(v, 0.004, 1500 * k, 0.18, 0.03);
  whump(v, 0, 0.16, 0.06);
  knock(v, 0.09, 380 * k, 0.24, 0.09);
  knock(v, 0.094, 1100 * k, 0.08, 0.03);
  v.start(); v.stopAt(v.t + 0.4);
}

/** A long swallow of ale from a mug: the liquid's hollow glug falling in the mug, and the throat's swallow under it. */
function aleGulp(): void {
  const v = voice(0, 0.2);
  const top = 480 + Math.random() * 60;
  const glug = glide(v, 'bandpass', 4, [[0, top], [0.03, top], [0.16, top * 0.5]]);
  v.loop(glug); glug.connect(blowAt(v, 0.03, 0.7, 0.16, v.out, 0.01));
  whump(v, 0.13, 0.3, 0.1);
  v.start(); v.stopAt(v.t + 0.5);
}

/** The ale drunk: a long, contented breath out (a dark rush of air rising and settling), and the mug set down. */
function aleSigh(): void {
  const v = voice(0.05, 0.2);
  const breath = glide(v, 'lowpass', 0.8, [[0, 500], [0.25, 1300], [0.9, 600]]);
  v.loop(breath); breath.connect(swellAt(v, 0, 0.25, 0.22, 0.65));
  knock(v, 0.85, 480, 0.12, 0.05);
  v.start(); v.stopAt(v.t + 1.3);
}

// The ranger's sounds: wood, string, air and straw, each the thing it shows (before, a shot was a hiss and a
// triangle note falling from 180 Hz, the full draw two sine notes, an arrow in a foe the wizard's old tick, Quarry
// Mark a note gliding up and its refresh three notes of a chord; an arrow into the ground, the draw and the
// scarecrow under blows played nothing of their own). Noise alone, as the wizard's and the warrior's: a bow's limbs
// creaking as sparse clicks through a narrow band (`creak`), wood struck as a short knock (`knock`: short and high is
// what reads as wooden, the warrior's first steel), a string or a shaft trembling as a band of noise shaken some
// tens of times a second, never at the same rate twice (`shiver`), and an arrow's air (`arrowAway`).

type Voice = ReturnType<typeof voice>;

/** Wood struck, `at` s in: a narrow band of noise round `hz` (a little apart each time), driven, gone in `decay` s. */
function knock(v: Voice, at: number, hz: number, peak: number, decay: number, to: AudioNode = v.out): void {
  const f = v.c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = hz * (0.9 + 0.2 * Math.random()); f.Q.value = 3;
  v.loop(f); f.connect(drive(3)).connect(blowAt(v, at, peak, decay, to, 0.001));
}

/** Something taut trembling, `at` s in: a band of noise round `hz` whose level is shaken about `rate` times a second
 *  (drawn anew each time), dying over `decay` s. A string let go, a shaft quivering where it stuck: a thrum with no
 *  pitch, as the shaking is of noise. */
function shiver(v: Voice, at: number, hz: number, rate: number, peak: number, decay: number, to: AudioNode = v.out, q = 1.6, k = 0): void {
  const f = v.c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = hz; f.Q.value = q;
  const shake = v.c.createGain(); shake.gain.value = 0.5;
  v.lfo(rate * (0.8 + 0.4 * Math.random()), 0.5, shake.gain);
  v.loop(f); f.connect(shake);
  (k ? shake.connect(drive(k)) : shake).connect(blowAt(v, at, peak, decay, to, 0.002));
}

/** A gain silent until `from` s in, there at `low` and rising to `peak` at `peakAt` s, then dying over `fall` s, into
 *  `to`: something coming, heard all the way in (`swellAt` rises from nothing, so over more than a tenth of a second
 *  all but its end is silence: the shower's whistle and the mark's breath in were first heard only as they ended). */
function riseAt(v: Voice, from: number, low: number, peakAt: number, peak: number, fall: number, to: AudioNode = v.out): GainNode {
  const g = v.c.createGain(); g.gain.setValueAtTime(0.0001, v.t);
  g.gain.setValueAtTime(0.0001, v.t + from); g.gain.exponentialRampToValueAtTime(low, v.t + from + 0.02);
  g.gain.exponentialRampToValueAtTime(peak, v.t + peakAt); g.gain.exponentialRampToValueAtTime(0.0001, v.t + peakAt + fall);
  g.connect(to); return g;
}

/** Wood creaking into `to`: the crackle slowed until its clicks stand apart (`from` to `full` of its rate over `dur`
 *  s: fibres giving one by one, quicker as the strain grows), through a narrow band round `hz`. Returns its source
 *  and its level, for what follows the strain. */
function creak(v: Voice, hz: number, from: number, full: number, dur: number, level: [number, number], to: AudioNode = v.out): { src: AudioBufferSourceNode; g: GainNode } {
  const f = v.c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = hz; f.Q.value = 3;
  const g = v.c.createGain(); g.gain.setValueAtTime(level[0], v.t); g.gain.exponentialRampToValueAtTime(level[1], v.t + dur); g.connect(to);
  const src = v.crackle(f, from); src.playbackRate.setValueAtTime(from, v.t); src.playbackRate.exponentialRampToValueAtTime(full, v.t + dur);
  f.connect(g);
  return { src, g };
}

/** An arrow leaving, `at` s in: its air, a band of noise leaping up as it passes the bow and falling as it goes
 *  away over `long` s, lightly flanged, the hiss of its fletching over it, moving from `pan0` to `pan1`. */
function arrowAway(v: Voice, at: number, peak: number, k: number, pan0: number, pan1: number, long = 0.3): void {
  const way = crossing(v, pan0, pan1, at, at + long);
  const air = glide(v, 'bandpass', 1.6, [[0, 1600 * k], [at, 1600 * k], [at + 0.04, 5000 * k], [at + long, 1900 * k]]);
  v.loop(air); air.connect(v.flange(swellAt(v, at, at + 0.03, peak, long, way), 1.2, 0.8, 6, 0.4));
  const hiss = v.c.createBiquadFilter(); hiss.type = 'highpass'; hiss.frequency.value = 6500;
  v.loop(hiss); hiss.connect(swellAt(v, at, at + 0.03, peak * 0.12, long * 0.7, way));
}

/** A bowstring let go, `at` s in (`size`: how hard, `k`: its colour): its slap on the bracer, the string's thrum
 *  dying in a fifth of a second (`shiver`, driven so its weight is in the mids), and the limbs' knock and thump as
 *  they spring back. */
function stringLoose(v: Voice, at: number, size: number, k: number, to: AudioNode = v.out): void {
  crack(v, at, 0.2 * size, to, 2400 * k);
  shiver(v, at, 320 * k, 90, 0.36 * size, 0.2 + 0.1 * size, to, 0.9, 4);
  shiver(v, at, 1100 * k, 140, 0.1 * size, 0.12, to, 1.4);
  knock(v, at, 560 * k, 0.14 * size, 0.07, to);
  thump(v, at, 1000 * k, 160, 0.2 * size, 0.2, to, 3.5);
}

/** A bow drawn over `dur` s and held (`heavy`: 0 one arrow, 1 a sheaf or a lancewood shaft): its limbs creaking,
 *  slowly at first and quicker as they bend, the string's fibres tightening over them and the glove's leather; at
 *  full it settles to a creak now and then, as long as it's held. Quiet: it's the archer's own ears that hear it.
 *  Returns a stop() (the shot's own sounds take over, or it's let down). */
function bowDraw(dur: number, heavy: number): () => void {
  const v = voice(0.03, 0.08);
  const { c, t } = v;
  const k = (0.92 + 0.16 * Math.random()) * (1 - 0.18 * heavy), loud = 1 + 0.35 * heavy, long = Math.max(0.15, dur);
  const limbs = creak(v, 640 * k, 0.09, 0.3, long, [0.16 * loud, 0.85 * loud], v.lane(1, -0.15));
  const body = creak(v, 330 * k, 0.07, 0.2, long, [0.16 * loud, 0.7 * loud], v.lane(1, -0.1));
  const fibres = creak(v, 1700 * k, 0.2, 0.6, long, [0.015 * loud, 0.14 * loud], v.lane(1, 0.25));
  const leather = v.sweep('bandpass', 1800, 2800, long, 0.8);
  const lg = c.createGain(); lg.gain.setValueAtTime(0.002, t); lg.gain.exponentialRampToValueAtTime(0.014 * loud, t + long); lg.connect(v.out);
  v.loop(leather); leather.connect(lg);
  // held at full: the strain settles, a creak now and then
  for (const [{ src, g }, held] of [[limbs, 0.2], [body, 0.2], [fibres, 0.01]] as const) {
    g.gain.setTargetAtTime(held * loud, t + long, 0.25);
    src.playbackRate.setTargetAtTime(0.02, t + long, 0.3);
  }
  lg.gain.setTargetAtTime(0.0001, t + long, 0.2);
  v.start();
  let done = false;
  return () => { if (!done) v.end(0.05); done = true; };
}

/** The bow come to full draw, the sign a shot will strike its hardest: the limbs' last hard creak, two ticks of
 *  wood, and the glint gathering on the arrowhead, a breath of bright air. No note (it was two sine tones, 1560 and
 *  2340 Hz). */
function drawFull(): void {
  const v = voice(0, 0.2);
  crack(v, 0, 0.07, v.out, 3200);
  knock(v, 0, 950, 0.3, 0.07); knock(v, 0.05, 1400, 0.2, 0.06);
  const glint = v.c.createBiquadFilter(); glint.type = 'highpass'; glint.frequency.value = 5200;
  v.loop(glint); glint.connect(v.flange(v.hit(0.07, 0.4, v.out, 0.04), 1.5, 1, 7, 0.5));
  v.start(); v.stopAt(v.t + 0.7);
}

/** An arrow taken from the quiver and laid on the string, on it `delay` s from now (`n`: how many): the shafts
 *  sliding out past the others, and the nock's small click on the string. */
function nockArrow(delay: number, n: number): void {
  const v = voice(0, 0.05);
  const at = Math.max(0.14, delay), lane = v.lane(1, 0.2);
  const slide = glide(v, 'bandpass', 1.5, [[0, 2000], [at - 0.14, 2000], [at - 0.03, 4000]]);
  v.loop(slide); slide.connect(swellAt(v, at - 0.14, at - 0.05, 0.05, 0.06, lane));
  for (let i = 1; i < Math.min(n, 5); i++) knock(v, at - 0.13 + i * 0.022, 1300 + Math.random() * 900, 0.06, 0.04, lane);
  knock(v, at, 1900, 0.13, 0.04, lane);
  crack(v, at, 0.03, lane, 4000);
  v.start(); v.stopAt(v.t + at + 0.25);
}

// A dry snap at release, followed by a pair of clicks as the Ranger's hand returns.
function boltLoose(): void {
  const v = voice(0, 0.14);
  const k = 0.96 + Math.random() * 0.08;
  crack(v, 0, 0.18, v.out, 2150);
  knock(v, 0.006, 390 * k, 0.48, 0.09);
  stringLoose(v, 0.008, 0.78, 1.28 * k, v.out);
  arrowAway(v, 0.01, 0.42, 1.22 * k, 0, 0, 0.21);
  v.start(); v.stopAt(v.t + 0.7);
}

function boltReload(duration: number): void {
  const v = voice(0, 0.09);
  const at = duration * 0.34;
  const slide = glide(v, 'bandpass', 1.8, [[0, 430], [at * 0.6, 610], [at, 1650]]);
  v.loop(slide); slide.connect(swellAt(v, at * 0.6, at, 0.055, 0.06, v.out));
  knock(v, at, 610, 0.24, 0.065);
  crack(v, at + 0.035, 0.075, v.out, 2600);
  const rustle = glide(v, 'bandpass', 1.4, [[0, 1800], [duration * 0.55, 2100], [duration * 0.695, 4300]]);
  v.loop(rustle); rustle.connect(swellAt(v, duration * 0.55, duration * 0.665, 0.033, 0.04, v.out));
  knock(v, duration * 0.875, 1610, 0.15, 0.055);
  v.start(); v.stopAt(v.t + duration + 0.15);
}

/** Nockshot loosed (`pull`: how far it was drawn, 0..1 of the bow's strength): the string let go and one arrow
 *  away, harder, brighter and longer the further it was drawn, each a little apart in colour and place. */
function nockLoose(pull: number): void {
  const v = voice(0, 0.12);
  const k = 0.93 + Math.random() * 0.14, size = 0.5 + 0.5 * pull, side = Math.random() * 0.5 - 0.25;
  featherSong(v, pull, false);
  stringLoose(v, 0, size, k, v.lane(1, side * 0.4));
  arrowAway(v, 0.004, 0.42 * size, k * (0.8 + 0.2 * pull), side * 0.3, side * 1.6, 0.2 + 0.14 * pull);
  v.start(); v.stopAt(v.t + 0.9);
}

/** Briarflight loosed: a heavier slap of the string, as it drives five shafts, and the five leaving one after
 *  another across the ears, left to right, as the fan spreads. */
function fanLoose(pull: number): void {
  const v = voice(0, 0.15);
  const k = 0.9 + Math.random() * 0.1, size = 0.6 + 0.6 * pull;
  featherSong(v, pull, true);
  stringLoose(v, 0, size, k * 0.9);
  for (let i = 0; i < 5; i++) {
    const side = (i - 2) / 2;
    arrowAway(v, 0.004 + i * 0.011, 0.22 * size, k * (0.85 + 0.12 * Math.random()), side * 0.3, side * 0.9, 0.2 + 0.1 * pull);
  }
  v.start(); v.stopAt(v.t + 0.9);
}

/** Lancewood Shot loosed (`full`: at full draw, when it strikes half again as hard): the heaviest slap and thrum
 *  the bow has, and a heavy shaft tearing the air, lower and longer than an arrow's hiss; at full, a punch of air
 *  off the bow and the tear driven. */
function lanceLoose(pull: number, full: boolean): void {
  const v = voice(0, full ? 0.3 : 0.18);
  const k = 0.78 + Math.random() * 0.08, size = (0.6 + 0.55 * pull) * (full ? 1.25 : 1);
  stringLoose(v, 0, size, k);
  lanceTail(v, full);
  if (full) whump(v, 0, 0.34, 0.3);
  // the shaft tearing away
  const long = full ? 0.6 : 0.4, way = crossing(v, 0, Math.random() < 0.5 ? -0.5 : 0.5, 0, long);
  const tear = glide(v, 'bandpass', 1.1, [[0, 900], [0.05, 3600 * k], [long, 650]]);
  v.loop(tear); tear.connect(drive(full ? 3 : 2)).connect(v.flange(swellAt(v, 0, 0.05, 0.3 * size, long, way), 3, 2, 3.2, 0.6));
  arrowAway(v, 0.004, 0.3 * size, k, 0, 0, 0.3);
  v.start(); v.stopAt(v.t + 1.2);
}

/** A Hailfletch volley loosed, its arrow sent up high over the field: the string, and the arrow's air climbing away
 *  and thinning as it rises. */
function volleyLoose(): void {
  const v = voice(0, 0.2);
  const k = 0.9 + Math.random() * 0.14;
  stringLoose(v, 0, 0.85, k);
  const air = glide(v, 'bandpass', 1.6, [[0, 1500 * k], [0.05, 4200 * k], [0.4, 5200 * k]]);
  const far = v.sweep('lowpass', 9000, 2400, 0.4, 0.6);
  v.loop(air); air.connect(far).connect(v.flange(swellAt(v, 0, 0.035, 0.34, 0.42), 1.4, 1, 5, 0.4));
  v.start(); v.stopAt(v.t + 0.9);
}

/** The volley's arrow bursting into its shower, up over the field: the shaft splitting (a dry crack, a knock, its
 *  splinters), and the shower whistling down in both ears, falling and swelling until it lands some `fall` s later
 *  (its arrows' landings and strikes are their own sounds). */
function rainSplit(fall: number): void {
  const v = voice(0, 0.4);
  descending(v, fall);
  crack(v, 0, 0.14, v.out, 2000);
  knock(v, 0, 1150, 0.3, 0.06);
  grit(v, 9, 0.005, 0.14, 1400, 5200, 0.14);
  const puff = v.sweep('bandpass', 700, 2200, 0.15, 0.8);
  v.loop(puff); puff.connect(v.hit(0.12, 0.22, v.out, 0.01));
  for (const [pan, rate] of [[-0.6, 2.3], [0.6, 3.1]]) {
    const f = glide(v, 'bandpass', 2.2, [[0, 5600], [0.08, 5600], [fall, 2000]]);
    v.loop(f); f.connect(v.flange(riseAt(v, 0.04, 0.05, fall, 0.42, 0.14, v.lane(1, pan)), 2, 1.4, rate, 0.5));
  }
  v.start(); v.stopAt(v.t + fall + 0.5);
}

/** An arrow into a body (`size`: how hard; `through`: a lancewood shaft going on out the far side): a small sharp
 *  tick of the head, the meat of the blow under it and the shaft quivering where it lodged; driven through, no
 *  quiver but the rip of it leaving. Each in its own place. */
function arrowHit(size: number, through: boolean): void {
  const v = voice(0, 0.18);
  const lane = v.lane(1, Math.random() * 0.7 - 0.35), k = 0.9 + Math.random() * 0.2;
  crack(v, 0, 0.12 * size, lane, 2800);
  crunch(v, 0, 0.16 * size, 0.1, lane);
  thump(v, 0, 1300 * k, 150, 0.26 * size, 0.2, lane, 3.5);
  if (through) {
    const rip = v.sweep('bandpass', 3200 * k, 700, 0.14, 1);
    v.loop(rip); rip.connect(drive(3)).connect(v.flange(v.hit(0.14 * size, 0.2, lane, 0.004), 1.5, 1, 6, 0.4));
  } else shiver(v, 0.01, 1200 * k, 48, 0.07 * size, 0.16, lane, 2.5);
  v.start(); v.stopAt(v.t + 0.7);
}

/** What an arrow comes down into */
export type ArrowLanding = 'earth' | 'wood' | 'water';

/** An arrow coming to rest: into earth, a soft dull blow, a spit of dirt and the shaft quivering; into wood (a
 *  log, a stump, a tree), a thock and a longer quiver; into water, a plop, its splash and a hiss of drops. */
function arrowLand(into: ArrowLanding): void {
  const v = voice(0, 0.15);
  const { c } = v;
  const lane = v.lane(1, Math.random() * 1.0 - 0.5), k = 0.88 + Math.random() * 0.24;
  if (into === 'water') {
    const plop = glide(v, 'bandpass', 3, [[0, 520 * k], [0.09, 1500 * k]]);
    v.loop(plop); plop.connect(v.hit(0.5, 0.12, lane, 0.004));
    whump(v, 0, 0.14, 0.1, lane);
    const drops = c.createBiquadFilter(); drops.type = 'highpass'; drops.frequency.value = 3200;
    v.crackle(drops, 1.6); drops.connect(blowAt(v, 0.03, 0.3, 0.3, lane, 0.02));
    const splash = v.sweep('bandpass', 2600, 1200, 0.2, 0.7);
    v.loop(splash); splash.connect(v.hit(0.07, 0.22, lane, 0.008));
  } else if (into === 'wood') {
    crack(v, 0, 0.09, lane, 2600);
    knock(v, 0, 400 * k, 0.4, 0.12, lane);
    knock(v, 0, 1100 * k, 0.12, 0.05, lane);
    thump(v, 0, 900, 150, 0.16, 0.16, lane, 3);
    shiver(v, 0.008, 1300 * k, 55, 0.1, 0.24, lane, 2.5);
  } else {
    whump(v, 0, 0.3, 0.13, lane);
    const dirt = c.createBiquadFilter(); dirt.type = 'bandpass'; dirt.frequency.value = 1100 * k; dirt.Q.value = 0.7;
    v.loop(dirt); dirt.connect(v.hit(0.09, 0.09, lane, 0.002));
    shiver(v, 0.008, 1000 * k, 42, 0.06, 0.16, lane, 2.5);
  }
  v.start(); v.stopAt(v.t + 0.6);
}

/** An arrow glancing off stone: the head's tick (steel on stone, two thin bands drawn anew, gone in a twentieth of
 *  a second, so no note: it was a triangle tone at 2100 to 3000 Hz), a short scrape, and the shaft clattering down
 *  on the floor. */
function arrowGlance(): void {
  const v = voice(0, 0.2);
  const lane = v.lane(1, Math.random() * 0.8 - 0.4);
  crack(v, 0, 0.34, lane, 3400);
  iron(v, 0, 2, 3000, 6500, 0.07, 0.08, lane);
  const scrape = v.sweep('bandpass', 2800, 1500, 0.07, 1.4);
  v.loop(scrape); scrape.connect(v.hit(0.16, 0.09, lane, 0.003));
  let at = 0.14 + Math.random() * 0.08;
  for (let i = 0; i < 3; i++) { knock(v, at, 900 + Math.random() * 900, 0.34 / (i + 1), 0.05, lane); at += 0.07 + Math.random() * 0.07; }
  v.start(); v.stopAt(v.t + 0.8);
}

/** Quarry Mark set on a foe: the hunter's eye closing on it, air drawn in from both sides to a point, and a snare's
 *  dry snap as it's caught: a crack, two knocks of wood and a small blow. No note (it was a triangle tone gliding
 *  from 660 to 990 Hz). */
function quarrySnap(): void {
  const v = voice(0, 0.25);
  const at = 0.15;
  for (const side of [-1, 1]) {
    const f = glide(v, 'bandpass', 2, [[0, 900], [at, 3600]]);
    v.loop(f); f.connect(riseAt(v, 0, 0.05, at, 0.3, 0.04, crossing(v, side * 0.8, 0, 0, at)));
  }
  crack(v, at, 0.24, v.out, 2200);
  knock(v, at, 1250, 0.4, 0.07); knock(v, at + 0.025, 720, 0.26, 0.09);
  thump(v, at, 1100, 200, 0.2, 0.18, v.out, 3);
  v.start(); v.stopAt(v.t + 0.7);
}

/** A marked quarry killed, the cooldowns back: arrows rattling back into the quiver, a run of small knocks of
 *  wood, and a breath drawn in, rising and easing. No notes (it was three of a chord, 784, 988 and 1175 Hz). */
function quiverBack(): void {
  const v = voice(0, 0.25);
  let at = 0.02;
  for (let i = 0; i < 7; i++) {
    knock(v, at, 900 + Math.random() * 1500, 0.3 * (0.6 + 0.4 * Math.random()), 0.05, v.lane(1, Math.random() * 0.8 - 0.4));
    at += 0.025 + Math.random() * 0.03;
  }
  for (const [pan, rate] of [[-0.5, 1.4], [0.5, 1.9]]) {
    const f = glide(v, 'bandpass', 0.8, [[0, 500], [0.32, 2600], [0.8, 900]]);
    v.loop(f); f.connect(v.flange(riseAt(v, 0, 0.03, 0.32, 0.2, 0.45, v.lane(1, pan)), 3, 2, rate, 0.45));
  }
  v.start(); v.stopAt(v.t + 1);
}

/** Straw rustling, from `from` s in, loudest at `peakAt` and dying over `fall` s: dense dry crackle, bright, and a
 *  fluttering hiss of the stalks over it. */
function rustle(v: Voice, from: number, peakAt: number, peak: number, fall: number, to: AudioNode = v.out): void {
  const dry = v.c.createBiquadFilter(); dry.type = 'bandpass'; dry.frequency.value = 3400; dry.Q.value = 0.6;
  v.crackle(dry, 2.2); dry.connect(swellAt(v, from, peakAt, peak, fall, to));
  const stalks = v.c.createBiquadFilter(); stalks.type = 'highpass'; stalks.frequency.value = 4200;
  const flutter = v.c.createGain(); flutter.gain.value = 0.6; v.lfo(19 + Math.random() * 8, 0.4, flutter.gain);
  v.loop(stalks); stalks.connect(flutter).connect(swellAt(v, from, peakAt, peak * 0.07, fall, to));
}

/** Cloth flapping, `at` s in: a soft puff of dark air, closing. */
function flap(v: Voice, at: number, peak: number, to: AudioNode = v.out): void {
  const f = glide(v, 'lowpass', 0.7, [[0, 1500], [at, 1500], [at + 0.1, 380]]);
  v.loop(f); f.connect(blowAt(v, at, peak, 0.16, to, 0.02));
}

/** The Strawman raised, up out of the ground in `rise` s: the earth breaking round its pole, its straw rustling
 *  as it comes, its coat's cloth flapping, and the pole knocking and creaking as it rocks to a stand. */
function strawRise(rise: number): void {
  const v = voice(0, 0.3);
  strawCall(v, rise, true);
  whump(v, 0, 0.4, 0.32);
  thump(v, 0, 800, 150, 0.26, 0.35, v.out, 3.5);
  grit(v, 9, 0, 0.26, 300, 1600, 0.26);
  rustle(v, 0, rise * 0.7, 0.8, 0.55);
  flap(v, rise * 0.4, 0.3, v.lane(1, -0.3)); flap(v, rise + 0.06, 0.24, v.lane(1, 0.3));
  knock(v, rise, 430, 0.34, 0.12);
  const pole = v.c.createBiquadFilter(); pole.type = 'bandpass'; pole.frequency.value = 700; pole.Q.value = 3;
  v.crackle(pole, 0.22); pole.connect(swellAt(v, rise * 0.8, rise + 0.12, 1.6, 0.4));
  v.start(); v.stopAt(v.t + rise + 1);
}

/** A blow on the Strawman: a dull thud on its sack, the straw crunching and scattering, and its pole knocking as it
 *  rocks. Each in its own place and colour: a pack strikes at it together. */
function strawHit(): void {
  const v = voice(0, 0.2);
  const lane = v.lane(1, Math.random() * 0.8 - 0.4), k = 0.85 + Math.random() * 0.3;
  whump(v, 0, 0.24, 0.16, lane);
  rustle(v, 0, 0.012, 0.7, 0.16, lane);
  knock(v, 0.01, 410 * k, 0.14, 0.1, lane);
  v.start(); v.stopAt(v.t + 0.5);
}

/** The Strawman sinking back into the ground over `sink` s: its straw rustling down, a last flap of its coat, and
 *  the earth closing over it. */
function strawSink(sink: number): void {
  const v = voice(0, 0.3);
  strawCall(v, sink, false);
  rustle(v, 0, sink * 0.4, 0.5, sink);
  flap(v, sink * 0.3, 0.2);
  grit(v, 6, sink * 0.5, sink * 0.7, 300, 1400, 0.18);
  whump(v, sink * 0.8, 0.26, 0.3);
  v.start(); v.stopAt(v.t + sink + 0.9);
}

// A press that casts nothing (#572): a skill cooling, short of energy, or with nothing to cast at. Heard so the player
// knows the press was taken and refused, not lost, and soft, as it comes under every fight: noise alone (a beep would
// be a note over the music), short, dry (the hall barely), its weight in the mids, and the two told apart by ear.

/** Why a press cast nothing: the skill cooling, the hero short of its energy, or nothing for it to cast at. */
export type Denial = 'cooldown' | 'energy' | 'target';

/** Refused while it cools, or with nothing to cast at: a muted knock twice, a knuckle on a shut door, "not yet". Each
 *  knock a broad band of noise round 500 Hz dying in a tenth of a second, a duller tap over it; the second softer and
 *  lower, 75 ms on. Drawn a little apart each time, so a run of them isn't one sample on repeat. */
function deniedKnock(): void {
  const v = voice(0, 0.04);
  const { c } = v;
  const k = 0.94 + Math.random() * 0.12;
  for (const [delay, level, low] of [[0, 1, 1], [0.075, 0.6, 0.86]]) {
    const body = c.createBiquadFilter(); body.type = 'bandpass'; body.frequency.value = 480 * k * low; body.Q.value = 1.2;
    v.loop(body); body.connect(blowAt(v, delay, 0.5 * level, 0.1, v.out, 0.002));
    const tap = c.createBiquadFilter(); tap.type = 'bandpass'; tap.frequency.value = 1500 * k * low; tap.Q.value = 0.9;
    v.loop(tap); tap.connect(blowAt(v, delay, 0.14 * level, 0.035, v.out, 0.001));
  }
  v.start(); v.stopAt(v.t + 0.3);
}

/** Refused for want of energy: a fizzle, a spark that won't take. A soft breath of noise falling from bright to dark
 *  over a fifth of a second, and a little sputter of crackle in it dying sooner. */
function deniedFizzle(): void {
  const v = voice(0, 0.04);
  const air = v.sweep('bandpass', 2600, 520, 0.22, 1.1);
  v.loop(air); air.connect(blowAt(v, 0, 0.4, 0.24, v.out, 0.015));
  const spit = v.sweep('bandpass', 3200, 1100, 0.16, 1.4);
  v.crackle(spit, 0.8); spit.connect(blowAt(v, 0.01, 0.5, 0.15));
  v.start(); v.stopAt(v.t + 0.4);
}

/** The loading screen's exit (`ui/logoWind.ts`): a gust from the right blows the logo's letters away to the left as
 *  dust and snow (its front crossing them in 1.1 s), and the swirl gathers into the lobby's logo, top left (from 1.45
 *  s, landed by about 2.95). Timed to it, and soft, as the first sound a visit hears (from the owner's review of
 *  #422, the first take was "lame", "hammering on the brain": a 3.2 kHz rush and a 4.5 kHz swirl, snow flickering 11
 *  times a second, the swirl cut off in 0.15 s): a breath of wind rising slowly (0.7 s) and passing from the right
 *  ear to the left, its body dark and its air opening no higher than 1.3 kHz, gently flanged; then the swirl drawn
 *  in towards the logo, rising only to 1.5 kHz and easing away as it lands, a low sigh under it. Wind alone, no
 *  notes, no pulses, as the lobby's music may be starting under it. */
function logoGust(): void {
  const v = voice(0, 0.35);
  const { c, t } = v;
  // the gust's way across: right ear to left, not hard to either side
  const across = c.createStereoPanner(); across.connect(v.out);
  across.pan.setValueAtTime(0.55, t); across.pan.linearRampToValueAtTime(-0.6, t + 1.5);
  const swell = (peak: number, at: number, hold: number, fall: number, to: AudioNode): GainNode => {
    const g = c.createGain(); g.connect(to);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + at);
    g.gain.setValueAtTime(peak, t + hold); g.gain.exponentialRampToValueAtTime(0.0001, t + fall);
    return g;
  };
  // the wind's body: dark noise, opening a little as the gust comes, closing as it passes
  const body = v.sweep('lowpass', 220, 850, 0.8, 0.5);
  body.frequency.exponentialRampToValueAtTime(260, t + 2.3);
  v.loop(body); body.connect(swell(0.24, 0.7, 1.05, 2.5, across));
  // its breath of air, slowly flanged (no fast sweep of the comb, little feedback: a hush, not a jet)
  const air = v.sweep('bandpass', 450, 1300, 0.8, 0.6);
  air.frequency.exponentialRampToValueAtTime(550, t + 2.1);
  v.loop(air); air.connect(v.flange(swell(0.1, 0.75, 1, 2.3, across), 5, 1.5, 0.35, 0.25));
  // the swirl drawn into the lobby's logo, up on the left: rising a little, easing away as it lands
  const gather = c.createStereoPanner(); gather.pan.value = -0.45; gather.connect(v.out);
  const draw = c.createBiquadFilter(); draw.type = 'bandpass'; draw.Q.value = 0.6;
  draw.frequency.setValueAtTime(450, t + 1.3); draw.frequency.exponentialRampToValueAtTime(1500, t + 2.7);
  const dg = c.createGain(); dg.connect(gather);
  dg.gain.setValueAtTime(0.0001, t); dg.gain.setValueAtTime(0.002, t + 1.3);
  dg.gain.exponentialRampToValueAtTime(0.07, t + 2.5); dg.gain.setTargetAtTime(0.0001, t + 2.6, 0.18);
  v.loop(draw); draw.connect(dg);
  // the landing: a low sigh of air as the logo forms
  const land = c.createBiquadFilter(); land.type = 'lowpass'; land.Q.value = 0.5;
  land.frequency.setValueAtTime(700, t + 2.7); land.frequency.exponentialRampToValueAtTime(180, t + 3.4);
  v.loop(land); land.connect(blowAt(v, 2.7, 0.07, 0.7, gather, 0.25));
  v.start(); v.stopAt(t + 3.9);
}

/** how late the exit's gust may still start (s): a context that comes to run this soon after the exit began still
 *  plays it, nearly in time with the letters */
const GUST_LATE = 0.4;

/** `play` now where the context runs (a lab's offline render always); where it's still suspended, asked to resume
 *  (a browser that allows autoplay here, a site visited often or the installed app, lets it without a gesture), and
 *  played if it runs within `late` s, else not at all: a sound asked for in a suspended context is heard only at the
 *  page's first click or key, out of place. */
function whenRunning(play: () => void, late: number): void {
  const c = ctx!;
  if (c !== live || c.state === 'running') { play(); return; }
  const asked = performance.now();
  const onState = (): void => {
    if (c.state !== 'running') return;
    c.removeEventListener('statechange', onState);
    if (performance.now() - asked <= late * 1000) play();
  };
  c.addEventListener('statechange', onState);
  setTimeout(() => c.removeEventListener('statechange', onState), late * 1000 + 50);
  void live.resume().catch(() => undefined);
}

/** How a sound's random numbers are drawn: with the game's (none), or by the lab, from a stream of their own. Whether
 *  one plays is the audio clock's to say (the budget, `throttle`), never the lab's, and one more played before a blow
 *  rolled the blow otherwise: one fight came out 14% apart from run to run (`lab aiheroes`). */
export const soundDraws: { own: (<R>(play: () => R) => R) | null } = { own: null };

/** A sound played with its random numbers drawn apart, and so is whatever it hands back to end it or go on with it (a
 *  function, or several by name): the tempest's end and the hollow star's collapse are sounds of their own. */
function drawnApart<R>(own: <T>(play: () => T) => T, play: () => R): R {
  const apart = (part: unknown): unknown =>
    (typeof part === 'function' ? (...a: unknown[]) => own(() => part(...a) as unknown) : part);
  const played: unknown = own(play);
  const named = !!played && Object.getPrototypeOf(played) === Object.prototype;
  if (!named) return apart(played) as R;
  return Object.fromEntries(Object.entries(played as object).map(([name, part]) => [name, apart(part)])) as R;
}

/** Admit a complete live effect before allocating its graph. Offline renders keep the complete mix. */
export const guard = <A extends unknown[], R>(fn: (...a: A) => R, priority: SoundPriority = 'effect') =>
  (...a: A): R | undefined => {
    const c = ctx;
    if (!c || (c === live && !budget.allows(c.currentTime, priority))) return;
    return soundDraws.own ? drawnApart(soundDraws.own, () => fn(...a)) : fn(...a);
  };
export const sfx = {
  /** a bow drawn over `dur` s and held (`heavy`: 1 a sheaf or a lancewood shaft): returns its stop() */
  bowDraw: guard((dur: number, heavy: number) => bowDraw(dur, heavy), 'cue'),
  /** a bow come to full draw: the glint on the arrowhead */
  bowReady: guard(() => { drawFull(); }),
  /** `n` arrows taken from the quiver, on the string `delay` s from now */
  nock: guard((delay: number, n: number = 1) => { nockArrow(delay, n); }),
  crossbow: guard(() => { if (!throttle('bow', 60)) boltLoose(); }),
  boltReload: guard((duration: number) => boltReload(duration)),
  /** Nockshot loosed (`pull` 0..1: how hard the bow drove it) */
  bow: guard((pull: number = 1) => { if (throttle('bow', 60)) return; nockLoose(pull); }),
  /** Briarflight's five loosed */
  fan: guard((pull: number = 1) => { fanLoose(pull); }),
  /** Lancewood Shot loosed (`full`: at full draw) */
  lancewood: guard((pull: number = 1, full: boolean = true) => { lanceLoose(pull, full); }),
  /** a Hailfletch volley's arrow loosed up over the field, and bursting into its shower, which lands `fall` s on */
  volley: guard(() => { if (throttle('volley', 60)) return; volleyLoose(); }),
  split: guard((fall: number = 0.45) => { if (throttle('split', 60)) return; rainSplit(fall); }),
  /** an arrow into a foe (`size`: how hard; `through`: a lancewood shaft driven on through it) */
  arrowHit: guard((size: number = 1, through: boolean = false) => { if (throttle('arrowHit', 45)) return; arrowHit(size, through); }, 'detail'),
  /** an arrow come to rest in the ground, in wood or in water */
  arrowLand: guard((into: ArrowLanding) => { if (throttle('arrowLand', 50)) return; arrowLand(into); }, 'detail'),
  /** a blow on wood and straw (a foe's thrown thing landing, a blow dodged) */
  thud: guard(() => { if (throttle('thud', 70)) return; noise({ dur: 0.08, freq: 500, type: 'lowpass', gain: 0.22 }); noise({ dur: 0.05, freq: 2600, q: 2, gain: 0.04 }); }, 'detail'),
  /** an arrow glancing off stone: its head's tick, a scrape, the shaft clattering down */
  ricochet: guard(() => { if (throttle('ricochet', 70)) return; arrowGlance(); }, 'detail'),
  /** a foe marked as quarry */
  mark: guard(() => { quarrySnap(); }),
  /** a marked foe's kill: the cooldowns come back */
  refresh: guard(() => { quiverBack(); }),
  /** the Strawman raised out of the ground in `rise` s, struck by a foe, and sinking back over `sink` s */
  straw: guard((rise: number = 0.3) => { strawRise(rise); }),
  strawHit: guard(() => { if (throttle('strawHit', 70)) return; strawHit(); }, 'detail'),
  strawSink: guard((sink: number = 0.45) => { strawSink(sink); }),
  /** the Hedgeward driven up out of the ground, a blow on it, and its breaking */
  hedgeRise: guard(() => hedgeRise()),
  hedgeHit: guard(() => { if (throttle('hedgeHit', 70)) return; hedgeHit(); }, 'detail'),
  hedgeBreak: guard(() => hedgeBreak()),
  /** Splintering Bolt cast, at every cast (a held button casts again and again) */
  bolt: guard(() => { if (throttle('bolt', 60)) return; boltCast(); }),
  /** a Splintering Bolt bursting on a foe: the bolt itself, splitting (`split`), or one of its splits */
  boltBurst: guard((split: boolean) => { if (throttle(split ? 'boltBurst' : 'boltSplit', 40)) return; boltBurst(split); }, 'detail'),
  boltHit: guard(() => { if (throttle('boltHit', 45)) return; noise({ dur: 0.12, freq: 3000, q: 1.5, gain: 0.12 }); }, 'detail'),
  // The staffs' own spells (#402)
  cinder: guard(() => { if (throttle('cinder', 120)) return; cinderCast(); }),
  cinderBurst: guard(() => { if (throttle('cinderBurst', 80)) return; cinderBlast(); }),
  /** Stormcall's charge, gathered over `dur` s and held (returns a stop()) */
  stormCharge: guard((dur: number) => stormGather(dur), 'cue'),
  /** Stormcall let go, and its strike landing (`power` 0..1: how far it was charged) */
  storm: guard((power: number = 1, travel: number = 0.3) => { if (throttle('storm', 60)) return; stormLeap(power, travel); }),
  stormStrike: guard((power: number = 1) => { if (throttle('stormStrike', 60)) return; stormLand(power); }),
  /** Lifethread's beam held (returns a stop()) */
  thread: guard(() => threadHeld(), 'cue'),
  starfallCall: guard(() => { starfallFalling(); }),
  starfallImpact: guard(() => { if (throttle('sfi', 50)) return; starfallStrike(); }),
  /** Void Lance's portal drawn over `dur` s (returns its stop()) */
  lanceCharge: guard((dur: number) => lanceInhale(dur), 'cue'),
  /** Void Lance bursting out of its portal, then held (returns its stop()) */
  lance: guard(() => { lanceBurst(); return lanceDrone(); }, 'cue'),
  nova: guard(() => { novaBurst(); }),
  /** Maelstrom thrown, then spinning for `dur` s (returns its stop(), for a storm cut short) */
  maelstrom: guard((dur: number) => { maelstromBurst(); return maelstromSpin(dur); }, 'cue'),
  zap: guard(() => { if (throttle('zap', 70)) return; noise({ dur: 0.1, freq: 6000, type: 'highpass', gain: 0.12 }); tone({ freq: 180, to: 60, dur: 0.1, type: 'square', gain: 0.05 }); }),
  /** coming apart into light and crossing: a rush of air rising, and a shimmer rising with it */
  blink: guard(() => { noise({ dur: 0.32, freq: 900, sweep: 4200, q: 1.4, gain: 0.14 }); tone({ freq: 520, to: 1560, dur: 0.22, gain: 0.06 }); tone({ freq: 784, to: 2350, dur: 0.18, type: 'triangle', gain: 0.04, delay: 0.03 }); }),
  /** the loading screen's logo blown away and gathered into the lobby's, by itself as the exit starts: wherever the
   *  browser lets sound play by then (`whenRunning`) */
  logoGust: guard(() => { whenRunning(logoGust, GUST_LATE); }),
  /** Veilstep: gone, and formed again where he lands `dur` s later (the dodge keeps `blink`) */
  veilstep: guard((dur: number) => { veilstepPass(dur); }),
  potion: guard(() => { noise({ dur: 0.35, freq: 800, sweep: 2500, q: 5, gain: 0.15 }); tone({ freq: 440, to: 880, dur: 0.4, gain: 0.08 }); }),
  hurt: guard(() => { if (throttle('hurt', 120)) return; noise({ dur: 0.18, freq: 500, type: 'lowpass', gain: 0.35 }); tone({ freq: 160, to: 90, dur: 0.15, type: 'square', gain: 0.05 }); }, 'cue'),
  enemyDie: guard(() => { if (throttle('die', 40)) return; noise({ dur: 0.35, freq: 700, sweep: 200, q: 1, gain: 0.18 }); }, 'detail'),
  /** a body landing, `k` how hard (0 to 1) */
  bodyFall: guard((k: number) => { if (throttle('fall', 60)) return; noise({ dur: 0.14 + k * 0.1, freq: 260, type: 'lowpass', gain: 0.12 + k * 0.22 }); tone({ freq: 75, to: 40, dur: 0.12, gain: 0.05 + k * 0.1 }); }, 'detail'),
  /** a body frozen stiff breaking into shards */
  shatter: guard(() => { if (throttle('shatter', 50)) return; noise({ dur: 0.35, freq: 5200, sweep: 2400, q: 1.2, gain: 0.16 }); [2350, 3140, 3720].forEach((f, i) => tone({ freq: f, dur: 0.25, gain: 0.025, type: 'triangle', delay: i * 0.03 })); }, 'detail'),
  slam: guard(() => { noise({ dur: 0.8, freq: 120, type: 'lowpass', gain: 0.7 }); tone({ freq: 60, to: 28, dur: 0.6, gain: 0.5 }); }),
  /** a prop breaking: rock and timber giving way */
  crumble: guard(() => { noise({ dur: 0.55, freq: 700, sweep: 140, type: 'lowpass', q: 1.2, gain: 0.5 }); noise({ dur: 0.2, freq: 2400, q: 2, gain: 0.12 }); tone({ freq: 90, to: 40, dur: 0.4, gain: 0.3 }); }, 'detail'),
  witchCast: guard(() => { if (throttle('wc', 90)) return; tone({ freq: 300, to: 700, dur: 0.3, type: 'sawtooth', gain: 0.03 }); }),
  loot: guard((r: number) => { const base = [520, 620, 740, 880, 1040, 1170, 1250][r] || 520; tone({ freq: base, dur: 0.35, gain: 0.08 }); if (r >= 3) tone({ freq: base * 1.5, dur: 0.6, gain: 0.07, delay: 0.08 }); if (r >= 4) tone({ freq: base * 2, dur: 0.9, gain: 0.06, delay: 0.16 }); if (r >= 5) tone({ freq: base / 2, dur: 1.4, type: 'triangle', gain: 0.07, delay: 0.24, attack: 0.15 }); if (r >= 6) tone({ freq: base * 3, dur: 1.2, gain: 0.05, delay: 0.36, attack: 0.2 }); }),
  pickup: guard(() => { if (throttle('pickup', 60)) return; tone({ freq: 1200, to: 1600, dur: 0.08, gain: 0.05 }); }),
  waveStart: guard(() => { tone({ freq: 110, dur: 1.4, type: 'sawtooth', gain: 0.08, attack: 0.2 }); tone({ freq: 165, dur: 1.4, type: 'sawtooth', gain: 0.05, attack: 0.25 }); noise({ dur: 1.0, freq: 200, type: 'lowpass', gain: 0.3, attack: 0.1 }); }, 'cue'),
  waveClear: guard(() => { [392, 494, 587, 784].forEach((f, i) => tone({ freq: f, dur: 1.0, gain: 0.07, type: 'triangle', delay: i * 0.1 })); }, 'cue'),
  death: guard(() => { tone({ freq: 220, to: 55, dur: 2.0, type: 'sawtooth', gain: 0.1 }); noise({ dur: 1.5, freq: 300, type: 'lowpass', gain: 0.3 }); }, 'cue'),
  salvage: guard(() => { noise({ dur: 0.25, freq: 900, sweep: 200, q: 2, gain: 0.25 }); tone({ freq: 300, to: 120, dur: 0.2, type: 'square', gain: 0.04 }); }),
  swing: guard(() => { if (throttle('swing', 70)) return; noise({ dur: 0.2, freq: 900, sweep: 2600, q: 1.4, gain: 0.2, attack: 0.03 }); }),
  clang: guard(() => { if (throttle('clang', 60)) return; noise({ dur: 0.15, freq: 3200, q: 3, gain: 0.14 }); tone({ freq: 1180, to: 900, dur: 0.18, type: 'triangle', gain: 0.04 }); tone({ freq: 220, to: 110, dur: 0.12, type: 'square', gain: 0.04 }); }),
  /** Rending Cleave swung, the blade passing `lead` s on, sweeping `way` (+1 right to left) */
  cleave: guard((lead: number, heft: Heft, way: number, pair?: number) => {
    if (!throttle('cleave', 70)) cleaveSwing(lead, heft, way, pair);
  }),
  /** a sword thrust, its point going in `lead` s on */
  cleaveThrust: guard((lead: number, great: boolean) => {
    if (!throttle('cleave', 70)) thrust(lead, great);
  }),
  cleaveBite: guard((heft: Heft, form: number = 0, head?: 'maul' | 'mace' | 'axe', material?: ContactMaterial) => {
    if (!throttle('cleaveBite', 60)) cleaveBite(heft, form, head, material);
  }),
  /** Twin Fangs cast: its lunge and its two cuts, `first` s on and `apart` s after */
  fangs: guard((first: number, apart: number) => { fangs(first, apart); }),
  /** a fang biting: the right blade's (0) or the left's (1) */
  fangBite: guard((i: number) => { fangBite(i); }, 'detail'),
  /** Thunder Crescent: the weapon brought down over `lead` s, its strike into the ground, its lightning on a foe */
  crescentSwing: guard((lead: number) => { crescentSwing(lead); }),
  crescent: guard(() => { crescentStrike(); }),
  crescentArc: guard(() => { if (throttle('crescentArc', 60)) return; crescentArc(); }, 'detail'),
  /** a blow caught on the shield; one too big for it */
  shieldBlock: guard(() => { if (throttle('shieldBlock', 60)) return; shieldBlock(); }),
  guardBreak: guard(() => { guardBreak(); }),
  /** Steel Tempest held, the blades going round `turns` times a second (returns its stop(), which winds it down) */
  tempest: guard((turns: number, heft: Heft) => tempestSpin(turns, heft), 'cue'),
  tempestBite: guard((heft: Heft) => { if (throttle('tempestBite', 170)) return; tempestBite(heft); }, 'detail'),
  /** The unarmed rush and leap. */
  bloodrush: guard((brace: number, run: number) => pulseRush(brace, run)),
  pounce: guard((up: boolean) => leap(up)),
  /** Bull Rush and its push-off, footfalls, contact and stop. */
  bullRush: guard((brace: number, run: number) => { bullCharge(brace, run); }),
  bullLaunch: guard(() => { bullLaunch(); }),
  bullStep: guard((side: number) => { bullStep(side); }, 'detail'),
  bullHit: guard(() => { if (throttle('bullHit', 60)) return; bullHit(); }, 'detail'),
  bullLand: guard(() => { bullLand(); }),
  /** stunned at its stop, having rammed a crowd */
  bullDazed: guard(() => { bullDazed(); }),
  /** Power Strike gathered over `dur` s (returns its stop(), for a cast cut short), and landed (`size`: 1, less stopped short) */
  strikeCharge: guard((dur: number) => strikeGather(dur), 'cue'),
  strike: guard((size: number) => { strikeLand(size); }),
  strikePeak: guard(() => strikePeaked(), 'cue'),
  /** Iron Bellow's cry, and a blow taken on its shields */
  bellow: guard(() => { bellow(); }),
  wardHit: guard(() => { if (throttle('wardHit', 60)) return; wardHit(); }),
  /** the fists (both hands empty): a punch arriving `lead` s on from the `way` side (+1 the right), and landing */
  punch: guard((lead: number, way: number) => { if (throttle('punch', 60)) return; punchAir(lead, way); }),
  punchLand: guard((way: number, heat?: number) => { if (throttle('punchLand', 60)) return; punchLand(way, heat); }),
  /** a berserker's breath forced out with a blow, harsher with his Frenzy's share `heat` */
  grunt: guard((heat: number) => { if (throttle('grunt', 400)) return; grunt(heat); }),
  /** Unchained's roar */
  roar: guard(() => { berserkRoar(); }),
  /** Frenzy come to its full: his heart hammering */
  frenzyFull: guard(() => { if (throttle('frenzyFull', 1500)) return; frenzyFull(); }),
  /** Wrath's slam: the fists raised and brought down `lead` s on */
  pound: guard((lead: number) => { groundPound(lead); }),
  /** a prop chipped by a blow: timber (`wood`, `shroom`) or stone */
  chip: guard((kind?: string) => { if (throttle('chip', 60)) return; chip(kind); }, 'detail'),
  /** Healing Draught drunk */
  draught: guard(draught, 'cue'),
  alePour: guard((long?: number) => { alePour(long); }),
  mugSlide: guard((long?: number) => { mugSlide(long); }),
  aleGulp: guard(() => { aleGulp(); }),
  /** chess (ui/screens/chess): a piece picked up, a piece set down on its square, a piece taken and set aside, a piece slid */
  chessLift: guard(() => { if (throttle('chessLift', 60)) return; chessLift(); }),
  chessPlace: guard(() => { if (throttle('chessPlace', 60)) return; chessPlace(); }),
  chessTake: guard(() => { if (throttle('chessPlace', 60)) return; chessTake(); }),
  // A wooden knock and a falling fifth as an army leaves the board.
  chessOut: guard(() => {
    const v = voice(0, 0.12);
    knock(v, 0, 460, 0.32, 0.09);
    v.start(); v.stopAt(v.t + 0.2);
    tone({ freq: 392, gain: 0.12, dur: 0.29, delay: 0.02 });
    tone({ freq: 261.63, gain: 0.14, dur: 0.55, delay: 0.18 });
    tone({ freq: 523.25, gain: 0.04, dur: 0.31, delay: 0.18 });
  }, 'cue'),
  /** a chess piece slid over the board for `long` s, as long as it moves */
  chessSlide: guard((long: number) => { if (throttle('chessSlide', 60)) return; chessSlide(long); }),
  aleSigh: guard(() => { aleSigh(); }),
  rush: guard(() => { noise({ dur: 0.45, freq: 220, sweep: 600, type: 'lowpass', gain: 0.45, attack: 0.04 }); tone({ freq: 70, to: 45, dur: 0.4, gain: 0.3 }); }),
  click: guard(() => tone({ freq: 700, dur: 0.05, gain: 0.04, type: 'triangle' })),
  /** a press that cast nothing (#572): a knock for a skill cooling or with nothing to cast at, a fizzle for one short
   *  of energy (the player throttles it by the game's time and plays it for its own hero alone) */
  denied: guard((why: Denial) => { if (why === 'energy') deniedFizzle(); else deniedKnock(); }, 'cue'),
  /** a co-op ping (game/ping.ts): two bright notes, rising */
  ping: guard(() => { if (throttle('ping', 150)) return; tone({ freq: 1320, dur: 0.18, gain: 0.05 }); tone({ freq: 1760, dur: 0.28, gain: 0.045, delay: 0.09 }); }, 'cue'),
  /** a partner's chat message (ui/chat.ts): a soft rising pair */
  chat: guard(() => { if (throttle('chat', 250)) return; tone({ freq: 880, dur: 0.09, gain: 0.03, type: 'triangle' }); tone({ freq: 1175, dur: 0.12, gain: 0.025, type: 'triangle', delay: 0.07 }); }),
  spawn: guard(() => { if (throttle('spawn', 150)) return; noise({ dur: 0.6, freq: 250, sweep: 1500, q: 6, gain: 0.12, attack: 0.1 }); }),
};
