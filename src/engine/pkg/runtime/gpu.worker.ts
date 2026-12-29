// A separate static entry keeps the WebGL glue out of a WebGPU page and vice versa.
import init, { Engine } from '../bulwark';
import { serve } from './device';

serve(async surface => {
  await init();
  const engine = await Engine.create_offscreen(surface, false);
  if (engine.backend() !== 'webgpu') throw new Error('No worker WebGPU device');
  return { engine };
});
