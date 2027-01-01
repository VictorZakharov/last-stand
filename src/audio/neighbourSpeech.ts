// Local, distance-limited dialogue. A door or a foreground conversation cuts off even a pending fetch.
import { audioContext, effectsOutput, guard, noise, thump, voice } from '../core/audio';
import { crunch } from '../core/sounds/biscuit';
import { cider } from '../core/sounds/cider';
import { rubbing } from '../core/sounds/rubbing';
import { stirSoup } from '../core/sounds/stew';
import { SAYINGS, type Remark, type Resident } from '../data/neighbourTalk';
import { Vec3 } from '../engine/api/index.ts';
import { G } from '../state';
import { anchorLabel, textArt } from '../ui/floaters';
import { ORDER, type Label } from '../ui/overlay/layer';
import { OUTLINE } from '../ui/overlay/paint';
import type { Task } from '../world/neighbourDay';
import type { Neighbour } from '../world/neighbourModel';
import { rest } from './hollis/poses';
import { speaking } from './speech';
import { decode } from './voiceDecode';

const clips = import.meta.glob<string>('./neighbours/*.{mp3,webm}', { eager: true, query: '?url&no-inline', import: 'default' });
const take = (id: Resident, topic: Remark, index: number) => {
  const stem = './neighbours/' + id + '-' + topic + index;
  return { url: clips[stem + '.mp3'], opus: clips[stem + '.webm'] };
};
export const takeUrl = (id: Resident, topic: Remark, index: number) => take(id, topic, index).opus;
// Sample voiced energy every 20 ms. Low-pass first so a hiss doesn't open the jaw like a vowel.
// Smooth across neighbouring windows to lead each vowel slightly and settle into quiet gaps.
const RATE = 50;
export function mouthOf(buffer: AudioBuffer) {
  const pcm = buffer.getChannelData(0);
  const hop = Math.round(buffer.sampleRate / RATE);
  const frames = new Float32Array(Math.ceil(pcm.length / hop) + 2);
  const alpha = 1 - Math.exp(-2 * Math.PI * 1200 / buffer.sampleRate);
  let bass = 0;
  for (let i = 0; i < pcm.length; i++) {
    bass += alpha * (pcm[i] - bass);
    frames[1 + Math.floor(i / hop)] += bass * bass;
  }
  for (let i = 1; i < frames.length - 1; i++) {
    const rms = Math.sqrt(frames[i] / hop);
    frames[i] = Math.min(1, Math.max(0, Math.log10(Math.max(0.01, rms) * 100) / 1.3));
  }
  const jaw = new Float32Array(frames.length);
  for (let i = 1; i < frames.length - 1; i++) {
    jaw[i] = 0.25 * frames[i - 1] + 0.45 * frames[i] + 0.3 * frames[i + 1];
  }
  return (seconds: number) => {
    const t = seconds * RATE + 0.5, i = Math.floor(t);
    const open = (jaw[i] ?? 0) * (1 - t + i) + (jaw[i + 1] ?? 0) * (t - i);
    return { open, round: open * 0.21, smile: 0, brow: 0 };
  };
}
const bags = new Map<string, number[]>();
const last = new Map<string, number>();
function choose(id: Resident, topic: Remark) {
  const key = id + topic;
  let bag = bags.get(key);
  if (!bag?.length) {
    bag = SAYINGS[id][topic].map((_, index) => index);
    if (id === 'lark' && topic === 'hello') bag = bag.filter(i => i !== 5);
    for (let i = bag.length - 1; i > 0; i--) {
      const n = Math.floor(Math.random() * (i + 1));
      [bag[n], bag[i]] = [bag[i], bag[n]];
    }
    if (last.get(key) === bag[bag.length - 1]) bag.reverse();
    bags.set(key, bag);
  }
  const next = bag.pop()!;
  last.set(key, next);
  return next;
}

const position = new Vec3(), right = new Vec3(), difference = new Vec3();
let label: Label | undefined;
let line: {
  body: Neighbour; until: number; abort: AbortController;
  sound?: {
    source: AudioBufferSourceNode; gain: GainNode; pan: StereoPannerNode; start: number;
    pose: ReturnType<typeof mouthOf>
  };
} | null = null;

export function silenceNeighbours() {
  if (!line) return;
  line.abort.abort();
  line.sound?.source.stop();
  line.body.say(rest);
  if (label) label.alpha = 0;
  line = null;
}

export function updateRemark() {
  if (!line) return;
  if (G.time > line.until || speaking() || !line.body.j.root.visible || line.body.snacking) return silenceNeighbours();
  const { body, sound } = line;
  if (!sound) return;
  const now = sound.source.context.currentTime;
  difference.copy(body.j.root.position).sub(G.player.pos);
  const d = Math.max(1, difference.length());
  right.set(1, 0, 0).applyQuaternion(G.camera.quaternion).setY(0).normalize();
  sound.pan.pan.setTargetAtTime(Math.max(-1, Math.min(1, difference.dot(right) / d)), now, 0.05);
  sound.gain.gain.setTargetAtTime(Math.max(0, Math.min(1, (8 - d) / 6)), now, 0.05);
  body.say(sound.pose(now - sound.start));
}

/** The caller pairs an answer with the index of the question heard. */
export function remark(body: Neighbour, topic: Remark, answer?: number): number | undefined {
  if (line || speaking() || body.snacking) return;
  const { id } = body;
  const index = answer ?? choose(id, topic);
  const words = SAYINGS[id][topic][index];
  if (topic === 'bump' || topic === 'hello' || topic === 'door') body.attention = 2.4;
  label ??= anchorLabel(ORDER.tag, () => line ? line.body.j.head.getWorldPosition(position).addScaledVector(up, 0.34) : null,
    'fade', true);
  label.show(textArt(id[0].toUpperCase() + id.slice(1) + '  ·  ' + words, {
    face: 'body', size: 16, weight: 600, color: '#faeac6', shadows: OUTLINE,
  }));
  label.alpha = 1;
  const abort = new AbortController();
  line = { body, until: G.time + 2.8, abort };
  const clip = take(id, topic, index);
  const ctx = audioContext(), out = effectsOutput();
  if (ctx && out && clip.url) void (async () => {
    try {
      const buffer = await decode(ctx, clip, abort.signal);
      if (!line || abort.signal.aborted || speaking()) return;
      const source = ctx.createBufferSource(), gain = ctx.createGain(), pan = ctx.createStereoPanner();
      source.buffer = buffer;
      source.connect(gain).connect(pan).connect(out);
      source.onended = () => { source.disconnect(); gain.disconnect(); pan.disconnect(); };
      const pose = mouthOf(buffer);
      // Tame the upper register of the two brightest voices. Track the recording's clock
      // in the mouth sampler too, so the last phoneme still meets the end of the motion.
      const rate = id === 'lark' ? 0.895 : id === 'ena' ? 0.919 : id === 'mara' ? 0.97 : 1;
      source.playbackRate.value = rate;
      line.until = Math.max(line.until, G.time + buffer.duration / rate);
      line.sound = { source, gain, pan, pose: t => pose(t * rate), start: ctx.currentTime };
      gain.gain.value = 0;
      updateRemark();
      source.start();
    } catch { /* A missing offline take still has its caption. */ }
  })();
  return index;
}
const up = new Vec3(0, 1, 0);

/** The same creak and rustle at the workers' clock time and on the short rounds. */
export function bedSounds(waking: boolean, distance: number, before: number, now: number) {
  if (distance >= 6 || now - before >= 0.25) return;
  const cloth = waking ? 0.76 : 3.03, weight = waking ? 3.88 : 0.94;
  const task = waking ? 'wake' : 'settle';
  if (before < cloth && now >= cloth) choreSound(task, distance);
  if (before < weight && now >= weight) choreSound(task, distance, 1);
}

/** Contact sounds on the stroke, the bail's swing, the step or the first pull of a chair. */
export const choreSound = guard((task: Task, distance: number, at: number = 0) => {
  const level = Math.max(0, 1 - distance / 6);
  const grain = 0.92 + Math.random() * 0.16;
  if (task === 'snack') return crunch(level, grain);
  if (task === 'stir') return stirSoup(level, grain);
  if (task === 'wake' || task === 'settle') {
    // Two separate cues. The bed frame takes or releases their weight
    // and linen brushes across the legs as the quilt moves.
    if (at) {
      noise({ dur: 0.36, freq: grain * 116, sweep: 61, gain: 0.022 * level, attack: 0.04, q: 3.8 });
      noise({ dur: 0.54, freq: grain * 247, sweep: task === 'wake' ? 322 : 162, gain: 0.009 * level, attack: 0.11, q: 8.1 });
    } else {
      noise({ dur: 1.34, freq: grain * 775, sweep: 410, gain: 0.015 * level, attack: 0.25, q: 0.77 });
      noise({ dur: 0.76, freq: grain * 1630, sweep: 905, gain: 0.007 * level, attack: 0.17, q: 0.92 });
    }
    return;
  }
  if (task === 'press') return cider(level, grain, !!at);
  if (task === 'layCloth') {
    noise({ dur: 1.19, freq: 1600 * grain, sweep: 750, gain: 0.017 * level, attack: 0.29, q: 0.84 });
    return;
  }
  if (task === 'printCloth') {
    const cloth = at < 0.5;
    noise({ dur: cloth ? 0.097 : 0.12, freq: (cloth ? 398 : 650) * grain,
      sweep: cloth ? 148 : 390, gain: (cloth ? 0.075 : 0.038) * level, attack: 0.006, q: 1.74 });
    return;
  }
  if (task === 'turnClay') {
    // Moist clay hisses through the palms over the wooden spindle.
    noise({ dur: 1.31, freq: grain * 520, sweep: 280, gain: 0.021 * level, attack: 0.27, q: 2.4 });
    noise({ dur: 0.51, freq: grain * 1240, sweep: 1890, gain: 0.015 * level, attack: 0.15, q: 1.26 });
    return;
  }
  if (task === 'rollWax') {
    // A quiet rasp of beeswax on wood builds in the middle of each pass.
    noise({ dur: 0.62, freq: 560 * grain, sweep: 1120, gain: 0.026 * level, attack: 0.24, q: 1.21 });
    return;
  }
  if (task === 'sit') {
    noise({ dur: 0.34, freq: 590 * grain, sweep: 252, gain: 0.082 * level, attack: 0.07, q: 7.4 });
  }
  if (task === 'walk' || task === 'carry' || task === 'deliver') {
    noise({ dur: 0.13, freq: 1210 * grain, sweep: 362, gain: 0.035 * level, attack: 0.009 });
  }
  if (task === 'trim') {
    noise({ dur: 0.106, freq: 5800 * grain, sweep: 1560, gain: 0.062 * level, attack: 0.006, q: 2.2 });
    noise({ dur: 0.048, freq: 2150 * grain, sweep: 3150, gain: 0.088 * level, attack: 0.003, q: 9 });
    return;
  }
  if (task === 'water') {
    noise({ dur: 0.48, freq: grain * 3420, sweep: 1930, gain: 0.024 * level, attack: 0.061 });
    const spray = voice(0, 0.03);
    for (let i = 0; i < 8; i++) {
      const f = 910 + Math.random() * 1510;
      thump(spray, (i + Math.random()) * 0.048, f, f * 1.45, level * 0.009, 0.041);
    }
    spray.start();
    spray.stopAt(spray.t + 0.46);
    return;
  }
  if (task === 'fill') {
    // Fountain spout. Overlap short washes so walking away cuts the sound
    // naturally. The empty vessel rings low until the water covers the base.
    const fraction = Math.max(0, Math.min(1, (at - 2) / 4));
    const full = fraction * fraction * (3 - 2 * fraction);
    const pitch = 242 / (1 - 0.64 * full);
    noise({ dur: 0.57, freq: pitch, sweep: pitch * 1.12, gain: level * 0.098, attack: 0.046, q: 5.1 });
    noise({ dur: 0.54, freq: 1850 * grain, sweep: 2710, gain: level * 0.033, attack: 0.066, q: 1.3 });
    const v = voice(0, 0.045);
    for (let k = 0; k < 9; k++) {
      const hz = pitch * (1.08 + Math.random() ** 2 * 4.4);
      thump(v, (k + Math.random()) * 0.05, hz, hz * 1.36, level * (0.011 + Math.random() * 0.021), 0.056);
    }
    v.start();
    v.stopAt(v.t + 0.53);
    return;
  }
  const wash = task === 'carry' || task === 'drink';
  if (task === 'wipe' || task === 'scrub') return rubbing(level, grain, task === 'scrub');
  if (wash || task === 'sew') {
    noise({
      dur: 0.21, freq: grain * (wash ? 620 : 2700), sweep: wash ? 1740 : 880,
      gain: 0.037 * level, attack: 0.042, q: wash ? 2.8 : 0.82
    });
  }
  if (task === 'sew') return;
  const v = voice(0, 0.08);
  const tap = task === 'toast';
  if (tap) {
    // Two short ceramic resonances over the impact.
    for (const frequency of [1087, 1721]) {
      const ring = v.c.createGain();
      ring.gain.setValueAtTime(0.012 * level, v.t);
      ring.gain.exponentialRampToValueAtTime(0.00001, v.t + 0.23);
      v.osc('sine', frequency * grain, ring);
      ring.connect(v.out);
    }
  }
  thump(v, 0, tap ? 1380 : wash ? 370 : 171, tap ? 1120 : wash ? 492 : 81, level * (tap ? 0.019 : 0.034), 0.109);
  if (wash) thump(v, 0.112, 630, 892, level * 0.012, 0.086);
  v.start();
  v.stopAt(v.t + 0.31);
}, 'detail');
