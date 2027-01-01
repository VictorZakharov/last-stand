// A single performance on two stems. Both are aligned to the scene clock,
// including the opening silence, so the sliders stay independent on replay.
import { audioContext, effectsOutput, musicOutput } from './audio';
import { readySample, releaseSample, sampleBuffer } from './samples';
import dialogue from '../audio/sounds/hollis-dialogue.webm?url';
import fallback from '../audio/sounds/hollis-dialogue.mp3?url';
import strings from '../audio/sounds/hollis-strings.mp3?url';

export const HOLLIS_STEMS = [
  { id: 'hollis-dialogue', url: dialogue, fallback, gain: 1.56, mark: 0, output: effectsOutput },
  { id: 'hollis-strings', url: strings, gain: 0.76, mark: 0, output: musicOutput },
];

export function readyHollis(): void {
  for (const stem of HOLLIS_STEMS) readySample(stem);
}

export function hollisScore() {
  readyHollis();
  const playing = new Map<string, { source: AudioBufferSourceNode; level: GainNode; start: number }>();
  function silence(): void {
    for (const { source, level } of playing.values()) {
      const now = source.context.currentTime;
      level.gain.setTargetAtTime(0, now, 0.006);
      source.stop(now + 0.035);
    }
    playing.clear();
  }
  document.addEventListener('visibilitychange', silence);
  return {
    step(t: number, held: boolean) {
      const ctx = audioContext();
      if (held || document.hidden || !ctx || ctx.state !== 'running') { silence(); return; }
      // A tab pause or a long frame can leave WebAudio ahead of the game.
      for (const { start } of playing.values()) {
        if (Math.abs(ctx.currentTime - start - t) > 0.12) { silence(); break; }
      }
      for (const stem of HOLLIS_STEMS) {
        if (playing.has(stem.id)) continue;
        const buffer = sampleBuffer(stem), out = stem.output();
        if (!buffer || !out || t >= buffer.duration) continue;
        const source = ctx.createBufferSource(), level = ctx.createGain();
        source.buffer = buffer;
        level.gain.value = stem.gain;
        source.connect(level).connect(out);
        source.onended = () => { level.disconnect(); if (playing.get(stem.id)?.source === source) playing.delete(stem.id); };
        playing.set(stem.id, { source, level, start: ctx.currentTime - t });
        source.start(ctx.currentTime, t);
      }
    },
    stop() {
      document.removeEventListener('visibilitychange', silence);
      silence();
      for (const stem of HOLLIS_STEMS) releaseSample(stem);
    },
  };
}
