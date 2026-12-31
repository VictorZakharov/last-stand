// Scripts every lab page runs first (`PAGE_SCRIPTS` in browser.mjs) that watch the page's WebGPU devices: each is
// serialized into the page, so it uses nothing from this module.

/**
 * Each WebGPU shader module's code kept by the module, for `lab programs --cost`, which compiles the engine's
 * pipelines again with their code salted: the game keeps no shader's code (the engine hands it to the device and
 * lets it go), and a module made before a command runs can't be asked for it.
 */
export function shaderCodes() {
  const device = globalThis.GPUDevice?.prototype;
  if (!device) return;
  const codes = new WeakMap();
  /** every module made, in order, with its label and code, and the constants each pipeline made of it was given
   *  (`lab naga`, which checks each stage as Firefox's WebGPU takes it) */
  const modules = [];
  const make = device.createShaderModule;
  device.createShaderModule = function (descriptor) {
    const module = make.call(this, descriptor);
    if (typeof descriptor?.code === 'string') {
      codes.set(module, descriptor.code);
      modules.push({ module, label: descriptor.label ?? '', code: descriptor.code, constants: new Set() });
    }
    return module;
  };
  const noteConstants = (stage) => {
    const made = stage && modules.find((entry) => entry.module === stage.module);
    if (!made) return;
    const pairs = Object.entries(stage.constants ?? {}).sort(([a], [b]) => (a < b ? -1 : 1));
    made.constants.add(pairs.map(([name, value]) => `${name}=${value}`).join(','));
  };
  for (const name of ['createRenderPipeline', 'createRenderPipelineAsync', 'createComputePipeline',
    'createComputePipelineAsync']) {
    const pipeline = device[name];
    device[name] = function (descriptor) {
      noteConstants(descriptor?.vertex);
      noteConstants(descriptor?.fragment);
      noteConstants(descriptor?.compute);
      return pipeline.call(this, descriptor);
    };
  }
  window.__labShaderCodes = codes;
  window.__labShaderModules = modules;
}

/**
 * The most of each of WebGPU's limits the page's devices have used, by what was made on them (textures, buffers,
 * bind group layouts, pipeline layouts, bind groups, render pipelines), kept as `window.__labGpuUse`, for `lab
 * programs --limits`: a device asks its adapter's own limits (Bulwark's `device_on`), so a desktop draws what a
 * phone's device, given the defaults, refuses, and nothing said so. Each record is the most used and what used it.
 */
export function gpuUse() {
  const device = globalThis.GPUDevice?.prototype;
  if (!device) return;
  const use = {};
  window.__labGpuUse = use;
  const note = (limit, value, what) => {
    if (!(value > (use[limit]?.value ?? -1))) return;
    use[limit] = { value, what };
  };
  const stages = [['vertex', 1], ['fragment', 2], ['compute', 4]];
  /** a bind group layout's counts by kind and stage, and its entries' kinds by binding */
  const layouts = new WeakMap();
  const kindOf = (entry) => {
    if (entry.buffer) return entry.buffer.type === 'uniform' || !entry.buffer.type ? 'uniform' : 'storage';
    if (entry.sampler) return 'sampler';
    if (entry.storageTexture) return 'storage texture';
    return 'sampled texture';
  };
  const wrap = (name, after) => {
    const made = device[name];
    device[name] = function (descriptor) {
      const result = made.call(this, descriptor);
      try {
        after(descriptor ?? {}, result);
      } catch {
        // (a descriptor this doesn't read: the device's own check stands)
      }
      return result;
    };
  };
  wrap('createTexture', (descriptor) => {
    const size = Array.isArray(descriptor.size)
      ? { width: descriptor.size[0], height: descriptor.size[1] ?? 1, depthOrArrayLayers: descriptor.size[2] ?? 1 }
      : descriptor.size;
    const what = `the texture "${descriptor.label ?? ''}"`;
    const largest = Math.max(size.width ?? 1, size.height ?? 1);
    if (descriptor.dimension === '1d') note('maxTextureDimension1D', size.width, what);
    else if (descriptor.dimension === '3d') {
      note('maxTextureDimension3D', Math.max(largest, size.depthOrArrayLayers ?? 1), what);
    } else {
      note('maxTextureDimension2D', largest, what);
      note('maxTextureArrayLayers', size.depthOrArrayLayers ?? 1, what);
    }
  });
  wrap('createBuffer', (descriptor) => {
    note('maxBufferSize', descriptor.size, `the buffer "${descriptor.label ?? ''}"`);
  });
  wrap('createBindGroupLayout', (descriptor, layout) => {
    const entries = [...(descriptor.entries ?? [])];
    const counts = {};
    const kinds = new Map();
    for (const entry of entries) {
      const kind = kindOf(entry);
      kinds.set(entry.binding, kind);
      const dynamic = entry.buffer?.hasDynamicOffset ? `dynamic ${kind}` : null;
      for (const [stage, bit] of stages) {
        if (!(entry.visibility & bit)) continue;
        counts[`${kind} ${stage}`] = (counts[`${kind} ${stage}`] ?? 0) + 1;
      }
      if (dynamic) counts[dynamic] = (counts[dynamic] ?? 0) + 1;
    }
    layouts.set(layout, { counts, kinds });
    const bindings = entries.reduce((most, entry) => Math.max(most, entry.binding + 1), 0);
    note('maxBindingsPerBindGroup', bindings, `the bind group layout "${descriptor.label ?? ''}"`);
  });
  const perStage = {
    'sampled texture': 'maxSampledTexturesPerShaderStage',
    sampler: 'maxSamplersPerShaderStage',
    storage: 'maxStorageBuffersPerShaderStage',
    'storage texture': 'maxStorageTexturesPerShaderStage',
    uniform: 'maxUniformBuffersPerShaderStage',
  };
  /** each pipeline layout's count of bind groups */
  const groupCounts = new WeakMap();
  wrap('createPipelineLayout', (descriptor, made) => {
    const groups = [...(descriptor.bindGroupLayouts ?? [])];
    groupCounts.set(made, groups.length);
    const what = `the pipeline layout "${descriptor.label ?? ''}"`;
    note('maxBindGroups', groups.length, what);
    const sums = {};
    for (const group of groups) {
      for (const [key, count] of Object.entries(layouts.get(group)?.counts ?? {})) {
        sums[key] = (sums[key] ?? 0) + count;
      }
    }
    for (const [kind, limit] of Object.entries(perStage)) {
      for (const [stage] of stages) note(limit, sums[`${kind} ${stage}`] ?? 0, `${what}, its ${stage} stage`);
    }
    note('maxDynamicUniformBuffersPerPipelineLayout', sums['dynamic uniform'] ?? 0, what);
    note('maxDynamicStorageBuffersPerPipelineLayout', sums['dynamic storage'] ?? 0, what);
  });
  wrap('createBindGroup', (descriptor) => {
    const kinds = layouts.get(descriptor.layout)?.kinds;
    for (const entry of descriptor.entries ?? []) {
      const buffer = entry.resource?.buffer;
      if (!buffer) continue;
      const size = entry.resource.size ?? buffer.size - (entry.resource.offset ?? 0);
      const uniform = kinds?.get(entry.binding) === 'uniform';
      const limit = uniform ? 'maxUniformBufferBindingSize' : 'maxStorageBufferBindingSize';
      note(limit, size, `the bind group "${descriptor.label ?? ''}", its binding ${entry.binding}`);
    }
  });
  const pipeline = (descriptor) => {
    const what = `the render pipeline "${descriptor.label ?? ''}"`;
    const buffers = [...(descriptor.vertex?.buffers ?? [])].filter(Boolean);
    note('maxVertexBuffers', buffers.length, what);
    note('maxVertexAttributes', buffers.reduce((all, buffer) => all + (buffer.attributes?.length ?? 0), 0), what);
    const stride = buffers.reduce((most, buffer) => Math.max(most, buffer.arrayStride ?? 0), 0);
    note('maxVertexBufferArrayStride', stride, what);
    note('maxColorAttachments', descriptor.fragment?.targets?.length ?? 0, what);
    const groups = groupCounts.get(descriptor.layout) ?? 0;
    note('maxBindGroupsPlusVertexBuffers', groups + buffers.length, what);
  };
  wrap('createRenderPipeline', pipeline);
  wrap('createRenderPipelineAsync', pipeline);
}

/**
 * Every texture and buffer the page's WebGPU devices hold, by what each takes on the GPU, kept as
 * `window.__labGpuHeld` (`page/gpuHeld.ts`): made, it's added; destroyed, it's taken out. The bytes are its texels
 * by its format's size, every level of its chain and every sample, as the device allots them at the least (a
 * driver pads some), so a measure can say what a part of the game holds against the whole.
 */
export function gpuHeld() {
  const device = globalThis.GPUDevice?.prototype;
  if (!device) return;
  /** bytes a texel (a compressed format's block's bytes over its texels) */
  const texelBytes = (format) => {
    if (/^bc[14]|^etc2-rgb8|^eac-r11/.test(format)) return 0.5;
    if (/^bc|^etc2|^eac|^astc-4x4/.test(format)) return 1;
    if (/^astc-(\d+)x(\d+)/.test(format)) {
      const [, w, h] = format.match(/^astc-(\d+)x(\d+)/);
      return 16 / (w * h);
    }
    if (/32float|32uint|32sint/.test(format) && /^rgba/.test(format)) return 16;
    if (/^rgba16|^rg32/.test(format)) return 8;
    if (/^r8|^stencil8/.test(format)) return 1;
    if (/^rg8|^r16/.test(format) || format === 'depth16unorm') return 2;
    if (/^depth24plus-stencil8|^depth32float-stencil8/.test(format)) return format.startsWith('depth32') ? 5 : 4;
    return 4;
  };
  const bytesOf = (descriptor) => {
    const size = Array.isArray(descriptor.size)
      ? { width: descriptor.size[0], height: descriptor.size[1] ?? 1, depthOrArrayLayers: descriptor.size[2] ?? 1 }
      : descriptor.size;
    let width = size.width ?? 1;
    let height = size.height ?? 1;
    const layers = size.depthOrArrayLayers ?? 1;
    const deep = descriptor.dimension === '3d';
    let depth = deep ? layers : 1;
    let texels = 0;
    for (let level = 0; level < (descriptor.mipLevelCount ?? 1); level++) {
      texels += width * height * depth;
      width = Math.max(1, width >> 1);
      height = Math.max(1, height >> 1);
      if (deep) depth = Math.max(1, depth >> 1);
    }
    const copies = (deep ? 1 : layers) * (descriptor.sampleCount ?? 1);
    return Math.ceil(texels * copies * texelBytes(descriptor.format ?? ''));
  };
  /** each texture or buffer held, by a number of its own: its kind, label, size and bytes, when it was made
   *  (`performance.now`) and the thing itself, weakly (the ledger must keep nothing on the GPU itself) */
  const held = new Map();
  const ids = new WeakMap();
  let next = 0;
  // (one let go unseen, wgpu's web backend dropping it, goes as the page's garbage collector finds it)
  const gone = new FinalizationRegistry((id) => held.delete(id));
  window.__labGpuHeld = held;
  const keep = (name, kind, describe) => {
    const made = device[name];
    device[name] = function (descriptor) {
      const result = made.call(this, descriptor);
      try {
        const id = next++;
        ids.set(result, id);
        held.set(id, { kind, ...describe(descriptor ?? {}), at: performance.now(), thing: new WeakRef(result) });
        gone.register(result, id);
      } catch {
        // (a descriptor this doesn't read: left uncounted rather than breaking the page)
      }
      return result;
    };
  };
  keep('createTexture', 'texture', descriptor => {
    const size = Array.isArray(descriptor.size)
      ? descriptor.size
      : [descriptor.size.width, descriptor.size.height ?? 1, descriptor.size.depthOrArrayLayers ?? 1];
    return {
      label: descriptor.label ?? '',
      what: `${size.join('x')} ${descriptor.format}`,
      bytes: bytesOf(descriptor),
    };
  });
  keep('createBuffer', 'buffer', (descriptor) => ({ label: descriptor.label ?? '', what: 'buffer',
    bytes: descriptor.size ?? 0 }));
  for (const kind of ['GPUTexture', 'GPUBuffer']) {
    const proto = globalThis[kind]?.prototype;
    if (!proto) continue;
    const destroy = proto.destroy;
    proto.destroy = function () {
      held.delete(ids.get(this));
      return destroy.call(this);
    };
  }
}
