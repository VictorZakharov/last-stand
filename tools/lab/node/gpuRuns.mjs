// The page script that times a pass's draws by what draws them, where the browser gives no timestamps
// (`PAGE_SCRIPTS` in browser.mjs, after gpuLost.mjs, whose watch it adds to): serialized into the page, so it uses
// nothing from this module.

/**
 * While the watch is on (`window.__labGpuWatch.on`), the engine's `scene` pass drawn as a pass for each run of draws
 * by one kind of pipeline, each sent and timed by itself (gpuLost.mjs): "scene: vs_raw fs_main 7 less-equal" is what
 * the entries `vs_raw` and `fs_main` of the shader module 7 drew, tested nearer or as near. The samples and the depth
 * are kept from a run to the next, and brought down to the frame as the last ends. The runs are drawn in the order
 * the engine draws them, so what one costs is what it costs there.
 */
export function gpuRuns() {
  const watch = window.__labGpuWatch;
  const encoder = globalThis.GPUCommandEncoder?.prototype;
  const device = globalThis.GPUDevice?.prototype;
  if (!watch?.asked || !encoder || !device) return;
  /** each render pipeline's kind, as a run is named */
  const kinds = new WeakMap();
  const kindOf = ({ vertex, fragment, depthStencil }) => {
    const module = fragment?.module.label ?? vertex.module.label;
    const test = `${depthStencil?.depthCompare ?? ''}${depthStencil?.depthWriteEnabled ? '+w' : ''}`;
    const blended = [...(fragment?.targets ?? [])].some((target) => target?.blend) ? ' blended' : '';
    return `${vertex.entryPoint} ${fragment?.entryPoint ?? 'depth'} ${module} ${test}${blended}`;
  };
  /** (the game hands the engine a stand-in for a pipeline still compiling, which holds its descriptor, and in a dev
   *  build the mesh that asked for it: src/engine/pipelinesAside.ts) */
  const named = (pipeline) => {
    const { asked } = pipeline;
    if (!asked?.descriptor) return kinds.get(pipeline) ?? 'a pipeline not named';
    const mesh = asked.mesh ? ` (${asked.mesh.split('/').at(-1).trim()})` : '';
    return `${kindOf(asked.descriptor)}${mesh}`;
  };
  const make = device.createRenderPipeline;
  device.createRenderPipeline = function (descriptor) {
    const made = make.call(this, descriptor);
    kinds.set(made, kindOf(descriptor));
    return made;
  };
  const makeAsync = device.createRenderPipelineAsync;
  device.createRenderPipelineAsync = async function (descriptor) {
    const kind = kindOf(descriptor);
    const made = await makeAsync.call(this, descriptor);
    kinds.set(made, kind);
    return made;
  };

  const begin = encoder.beginRenderPass;
  const each = (attachments, change) => [...attachments].map((one) => one && change(one));
  /** `descriptor` for a run after the first, or before the last: what was drawn loaded, or kept */
  const partOf = (descriptor, label, { first, last }) => {
    const depth = descriptor.depthStencilAttachment;
    const { timestampWrites, ...rest } = descriptor;
    return {
      ...rest,
      label,
      colorAttachments: each(descriptor.colorAttachments, ({ resolveTarget, ...one }) => ({
        ...one,
        ...(first ? {} : { loadOp: 'load' }),
        ...(last ? { resolveTarget } : { storeOp: 'store' }),
      })),
      depthStencilAttachment: depth && {
        ...depth,
        ...(first || depth.depthReadOnly ? {} : { depthLoadOp: 'load' }),
        ...(last || depth.depthReadOnly ? {} : { depthStoreOp: 'store' }),
      },
    };
  };

  encoder.beginRenderPass = function (descriptor) {
    if (!watch.on || descriptor.label !== 'scene') return begin.call(this, descriptor);
    const game = this;
    /** what was set on the pass, set again on each run's: by its call and its slot */
    const state = new Map();
    let pass = null;
    let running = null;
    let kind = 'nothing';
    let runs = 0;
    const run = () => {
      if (pass && running === kind) return pass;
      pass?.end();
      pass = begin.call(game, partOf(descriptor, `scene: ${kind}`, { first: runs === 0, last: false }));
      running = kind;
      runs += 1;
      for (const [name, given] of state.values()) pass[name](...given);
      return pass;
    };
    const shown = {
      label: 'scene',
      setPipeline(pipeline) {
        kind = named(pipeline);
        state.set('pipeline', ['setPipeline', [pipeline]]);
        if (running === kind) pass?.setPipeline(pipeline);
      },
      end() {
        pass?.end();
        begin.call(game, partOf(descriptor, 'scene: brought down', { first: runs === 0, last: true })).end();
      },
      // (commands kept from a frame before, sent again whole, are a run of their own: none of these is set after it)
      executeBundles(bundles) {
        kind = 'commands kept from before';
        run().executeBundles(bundles);
        for (const name of [...state.keys()]) {
          if (/^(pipeline|setBindGroup|setVertexBuffer|setIndexBuffer)/.test(name)) state.delete(name);
        }
      },
      pushDebugGroup() {},
      popDebugGroup() {},
      insertDebugMarker() {},
    };
    for (const name of ['setBindGroup', 'setVertexBuffer', 'setIndexBuffer', 'setViewport', 'setScissorRect',
      'setBlendConstant', 'setStencilReference']) {
      const slotted = name === 'setBindGroup' || name === 'setVertexBuffer';
      shown[name] = (...given) => {
        // (the numbers of a group's own offsets are read as it's set, in memory that may move after)
        const kept = given.map((one) => (ArrayBuffer.isView(one) ? one.slice() : one));
        state.set(slotted ? `${name} ${given[0]}` : name, [name, kept]);
        if (pass && running === kind) pass[name](...kept);
      };
    }
    for (const name of ['draw', 'drawIndexed', 'drawIndirect', 'drawIndexedIndirect']) {
      shown[name] = (...given) => run()[name](...given);
    }
    return shown;
  };
}
