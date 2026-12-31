// Keep the real reader, decode and cancellation. Supply a controllable WebAudio clock and local test takes.
import type { TestContext } from 'node:test';
import type { Plugin } from 'vite';

/** Vite fixtures for the speaker's URL index and the room's Effects output. */
export function voiceFixture(): Plugin {
  return {
    name: 'dialogue-audio',
    load(id) {
      if (id.endsWith('/audio/streetClip.ts')) return `
        export const streetClip = (id, female, text) => text === 'missing' ? undefined :
          { url: id + '/' + female + '/' + text, fallback: id + '/' + female + '/' + text + '.mp3' }
      `;
      if (id.endsWith('/core/audio.ts')) return `
        export const audioContext = () => window.clock
        export const effectsOutput = bus => bus === 'effects' ? window.bus : null
        export const volumeSettings = () => ({ master: 1, effects: 1 })
      `;
    },
  };
}

/** Install after importing the test modules. Each fetch is held until the test explicitly releases it. */
export function audioClock(t: TestContext) {
  const requests: { url: string; signal: AbortSignal; finish: (ok?: boolean) => void }[] = [];
  const bus = {};
  const starts: { at: number; volume: number; ended: () => void }[] = [];
  const stops: number[] = [];
  const timers = new Map<number, () => void>();
  let serial = 0;
  const clock = {
    currentTime: 12,
    state: 'running',
    decodeAudioData: async () => ({ duration: 5 }),
    createGain() {
      return {
        gain: { value: 0, setTargetAtTime() {} },
        connect(target: object) {
          if (target !== bus) throw Error('voice escaped the effects bus');
        },
        disconnect() {},
      };
    },
    createBufferSource() {
      let gain: GainNode;
      return {
        context: clock,
        onended() {},
        connect(node: GainNode) {
          gain = node;
          return node;
        },
        start(at: number) { starts.push({ at, volume: gain.gain.value, ended: this.onended }); },
        stop(at: number) { stops.push(at); },
        disconnect() {},
      };
    },
  };
  const api = {
    clock, bus,
    setTimeout(fn: () => void) {
      timers.set(++serial, fn);
      return serial;
    },
  };
  const replacements = {
    window: api,
    document: { hidden: false },
    clearTimeout(id: number) { timers.delete(id); },
    fetch(url: string, { signal }: { signal: AbortSignal }) {
      return new Promise(resolve => {
        const finish = (ok = true) => resolve({ ok, arrayBuffer: () => new ArrayBuffer(0) });
        requests.push({ url, signal, finish });
      });
    },
  };
  const original = Object.getOwnPropertyDescriptors(globalThis);
  t.after(() => {
    for (const key of Object.keys(replacements)) {
      if (original[key]) Object.defineProperty(globalThis, key, original[key]);
      else Reflect.deleteProperty(globalThis, key);
    }
  });
  Object.assign(globalThis, replacements);
  return { clock, starts, stops, requests, timers, expire: () => timers.get(serial)!() };
}
