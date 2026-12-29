import init, { Engine } from '../../pkg-webgl/bulwark-webgl';
import { webglBindings } from './webglBindings';
import { WebglAside } from './webglAside';
import { fail, serve } from './device';

serve(async surface => {
  await init();
  let gl!: WebGL2RenderingContext;
  let programs!: WebglAside;
  const context = surface.getContext.bind(surface);
  // Use the exact context attributes requested by wgpu. Attach the parallel linker before
  // any pipelines are made, just as in a page-hosted renderer.
  Object.defineProperty(surface, 'getContext', { configurable: true, value(kind: 'webgl2', options: unknown) {
    const got = context(kind, options as WebGLContextAttributes);
    if (got && !programs) {
      gl = got;
      programs = new WebglAside(gl, () => ({ done: why => { if (why) fail(why); }, leftOut() {} }));
    }
    return got;
  } });
  surface.addEventListener('webglcontextlost', () => fail('WebGL worker context lost'));
  const engine = await Engine.create_offscreen(surface, false);
  if (!gl || engine.backend() !== 'webgl2') throw new Error('No worker WebGL2 context');
  webglBindings(gl, true);
  return { engine, pending: () => programs.left };
});
