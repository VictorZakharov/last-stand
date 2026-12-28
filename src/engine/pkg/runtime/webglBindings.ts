// wgpu's GLES backend emits a texture, its mip range and a sampler at every bind group change.
// The WebGL2 context belongs to this engine. Avoid repeating driver state that has already been set.
// Only cache bindings actually written through this context. Never query the driver to seed a cache.
type Gl = WebGL2RenderingContext;
type Levels = { base?: number; max?: number };
type Unit = { texture?: WebGLTexture | null; levels?: Levels; sampler?: WebGLSampler | null };

const installed = new WeakMap<Gl, () => void>();

/** Install once per engine context. The lab can switch back to the original driver for a paired measurement. */
export function webglBindings(gl: Gl, on: boolean): void {
  const restore = installed.get(gl);
  if (restore) {
    if (!on) {
      restore();
      installed.delete(gl);
    }
    return;
  }
  if (!on) return;
  const undo: (() => void)[] = [];
  function wrap<K extends keyof Gl>(name: K, call: Gl[K]): void {
    const was = Object.getOwnPropertyDescriptor(gl, name);
    Object.defineProperty(gl, name, { value: call, configurable: true, writable: true });
    undo.push(() => {
      if (was) Object.defineProperty(gl, name, was);
      else Reflect.deleteProperty(gl, name);
    });
  }

  const units: Unit[] = [];
  const unit = (index: number): Unit => units[index] ??= {};
  let current: Unit | undefined;
  let levels = new WeakMap<WebGLTexture, Levels>();
  let array: WebGLBuffer | null | undefined;
  const enabled: boolean[] = [], divisors: number[] = [];
  const forgetAttributes = (): void => {
    enabled.length = 0;
    divisors.length = 0;
  };
  const forget = (): void => {
    units.length = 0;
    current = undefined;
    array = undefined;
    levels = new WeakMap();
    forgetAttributes();
  };
  gl.canvas.addEventListener('webglcontextrestored', forget);
  installed.set(gl, () => {
    gl.canvas.removeEventListener('webglcontextrestored', forget);
    for (const back of undo) back();
  });

  // Samplers belong to slots. Mip limits belong to a texture, even when bound in more than one slot.
  const activate = gl.activeTexture.bind(gl), bind = gl.bindTexture.bind(gl);
  const sampler = gl.bindSampler.bind(gl), parameter = gl.texParameteri.bind(gl);
  const texture2d = gl.TEXTURE_2D, first = gl.TEXTURE0;
  const base = gl.TEXTURE_BASE_LEVEL, max = gl.TEXTURE_MAX_LEVEL;
  wrap('activeTexture', slot => {
    activate(slot);
    current = unit(slot - first);
  });
  wrap('bindSampler', (slot, value) => {
    const at = unit(slot);
    if (at.sampler === value) return;
    sampler(slot, value);
    at.sampler = value;
  });
  wrap('bindTexture', (target, texture) => {
    if (target !== texture2d || !current) return bind(target, texture);
    if (current.texture === texture) return;
    bind(target, texture);
    current.texture = texture;
    current.levels = texture ? levels.get(texture) : undefined;
    if (texture && !current.levels) {
      current.levels = {};
      levels.set(texture, current.levels);
    }
  });
  wrap('texParameteri', (target, name, value) => {
    const bound = current?.levels;
    if (target === texture2d && bound) {
      if (name === base) {
        if (bound.base === value) return;
        bound.base = value;
      } else if (name === max) {
        if (bound.max === value) return;
        bound.max = value;
      }
    }
    parameter(target, name, value);
  });
  const floatParameter = gl.texParameterf.bind(gl);
  wrap('texParameterf', (target, name, value) => {
    if (target === texture2d && current?.levels && (name === base || name === max)) {
      current.levels.base = current.levels.max = undefined;
    }
    floatParameter(target, name, value);
  });
  const dropTexture = gl.deleteTexture.bind(gl), dropSampler = gl.deleteSampler.bind(gl);
  wrap('deleteTexture', texture => {
    if (texture) {
      for (const at of units) {
        if (at?.texture !== texture) continue;
        at.texture = undefined;
        at.levels = undefined;
      }
      levels.delete(texture);
    }
    dropTexture(texture);
  });
  wrap('deleteSampler', value => {
    if (value) for (const at of units) if (at?.sampler === value) at.sampler = undefined;
    dropSampler(value);
  });

  // ARRAY_BUFFER is global. Attribute flags and divisors are local to the current VAO.
  const bindBuffer = gl.bindBuffer.bind(gl), dropBuffer = gl.deleteBuffer.bind(gl);
  const vertex = gl.ARRAY_BUFFER;
  wrap('bindBuffer', (target, buffer) => {
    if (target === vertex) {
      if (array === buffer) return;
      array = buffer;
    }
    bindBuffer(target, buffer);
  });
  wrap('deleteBuffer', buffer => {
    if (array === buffer) array = undefined;
    dropBuffer(buffer);
  });
  const bindArray = gl.bindVertexArray.bind(gl), dropArray = gl.deleteVertexArray.bind(gl);
  wrap('bindVertexArray', vao => {
    forgetAttributes();
    bindArray(vao);
  });
  wrap('deleteVertexArray', vao => {
    forgetAttributes();
    dropArray(vao);
  });
  const enable = gl.enableVertexAttribArray.bind(gl), disable = gl.disableVertexAttribArray.bind(gl);
  const divisor = gl.vertexAttribDivisor.bind(gl);
  wrap('enableVertexAttribArray', i => {
    if (enabled[i]) return;
    enable(i);
    enabled[i] = true;
  });
  wrap('disableVertexAttribArray', i => {
    if (enabled[i] === false) return;
    disable(i);
    enabled[i] = false;
  });
  wrap('vertexAttribDivisor', (i, value) => {
    if (divisors[i] === value) return;
    divisor(i, value);
    divisors[i] = value;
  });
}
