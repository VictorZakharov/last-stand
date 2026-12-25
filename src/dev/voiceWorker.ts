// The local model is installed by tools/talk/voices.mjs. No browser speech service.
interface Engine {
  synth(text: string, options: { speed: number }): Promise<Float32Array>;
}

async function load(model: string): Promise<Engine> {
  const url = '/tools/talk/out/heart/paradee.mjs';
  const { loadParadee } = await import(/* @vite-ignore */ url);
  return loadParadee({ model });
}

let engine: Promise<Engine>;
self.onmessage = async ({ data }) => {
  try {
    if (data.model) {
      engine = load(data.model);
      await engine;
      return;
    }
    const pcm = await (await engine).synth(data.words, { speed: data.speed });
    self.postMessage({ id: data.id, pcm }, { transfer: [pcm.buffer] });
  } catch (error) {
    self.postMessage({ error: String(error) });
  }
};
export {};
