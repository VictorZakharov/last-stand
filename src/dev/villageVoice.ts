// Local developer experiment. Keep the engine and model outside the game build.
export type Voice = 'odo' | 'bertram' | 'scholar';
export const delivery = {
  odo: { pitch: 0.73, speed: 1.55 },
  bertram: { pitch: 0.64, speed: 1.54 },
  scholar: { pitch: 0.78, speed: 1.21 },
};

export function villageVoice(model: 'v3' | 'v4') {
  const worker = new Worker(new URL('./voiceWorker.ts', import.meta.url), { type: 'module' });
  let done: ((pcm: Float32Array | null) => void) | undefined;
  let serial = 0, failed = false;
  const stop = () => {
    failed = true;
    worker.terminate();
    done?.(null);
    done = undefined;
  };
  worker.onerror = stop;
  worker.onmessage = ({ data }) => {
    if (data.error) {
      console.warn('Voice preview unavailable', data.error);
      stop();
    } else if (data.id === serial) {
      done?.(data.pcm);
      done = undefined;
    }
  };
  worker.postMessage({ model });
  return {
    stop,
    say(who: Voice, words: string) {
      if (failed) return null;
      done?.(null);
      const { pitch, speed } = delivery[who];
      const samples = new Promise<Float32Array | null>(resolve => { done = resolve; });
      worker.postMessage({ id: ++serial, words, speed });
      return { samples, rate: Math.round(24000 * pitch) };
    },
  };
}
