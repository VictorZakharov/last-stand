// The page script that says why a page's WebGPU device was lost, and what each pass takes where the browser gives no
// timestamps (`PAGE_SCRIPTS` in browser.mjs): serialized into the page, so it uses nothing from this module.

/**
 * Each of the page's WebGPU devices heard as it's lost: why, by the browser, said on the console (a boot that fails
 * says its page's last lines). The game's own boot said only that "a valid external Instance reference no longer
 * exists".
 *
 * On a Mac each frame's passes are sent to the GPU one by one while the page boots, and each is waited for: Metal
 * ends a device whose work runs for seconds, and says neither that nor which. A pass that took over `slowMs` is said
 * as it's done, and a lost device says the pass it was on. `window.__labGpuWatch` holds the switch (`on`), and what
 * each pass took while it's on (`took`, ms by its label), which `lab passes` reads there. (Off elsewhere: a wait a
 * pass is work of its own in every frame timed.)
 */
export function gpuLost() {
  const adapter = globalThis.GPUAdapter?.prototype;
  const device = globalThis.GPUDevice?.prototype;
  const queue = globalThis.GPUQueue?.prototype;
  const encoder = globalThis.GPUCommandEncoder?.prototype;
  if (!adapter || !device || !queue || !encoder) return;
  const slowMs = 300;
  const now = () => window.__labClock?.realNow?.() ?? performance.now();
  // (LAB_QUERY=gpuwatch: on another PC too, to hold these times to its timestamps)
  const asked = navigator.platform.startsWith('Mac') || new URLSearchParams(location.search).has('gpuwatch');
  const watch = { on: asked, asked, took: new Map() };
  window.__labGpuWatch = watch;
  /** the work sent and not done yet, the oldest first: when it was sent and what it is */
  const pending = [];
  /** when the last of the work done was done */
  let lastDone = 0;
  const tookOf = (work) => now() - Math.max(work.sent, lastDone);

  const request = adapter.requestDevice;
  adapter.requestDevice = async function (...given) {
    const made = await request.apply(this, given);
    void made.lost.then(({ reason, message }) => {
      const [first] = pending;
      const on = first ? `it was ${Math.round(tookOf(first))} ms into "${first.label}"` : 'nothing was sent';
      console.log(`lab: the GPU's device was lost (${reason}): ${message}; ${on}`);
    });
    return made;
  };

  /** a game's encoder, by itself: the real one its next command goes to, its passes, and those before it finished */
  const states = new WeakMap();
  /** the buffers a finished encoder's stands for, each with its label */
  const chains = new WeakMap();
  const make = device.createCommandEncoder;
  const finish = encoder.finish;
  device.createCommandEncoder = function (descriptor) {
    const made = make.call(this, descriptor);
    if (watch.on) states.set(made, { device: this, real: made, label: '', before: [] });
    return made;
  };
  for (const name of Object.getOwnPropertyNames(encoder)) {
    const method = Object.getOwnPropertyDescriptor(encoder, name).value;
    if (typeof method !== 'function' || name === 'constructor' || name === 'finish') continue;
    encoder[name] = function (...given) {
      const state = states.get(this);
      if (!state) return method.apply(this, given);
      // (a group of commands can't be begun in one encoder and ended in the next)
      if (name.endsWith('DebugGroup')) return undefined;
      if (name === 'beginRenderPass' || name === 'beginComputePass') {
        const label = given[0]?.label || name;
        // (passes of one kind in a row together: a map's smaller levels are eight)
        if (state.label && state.label !== label) {
          state.before.push({ buffer: finish.call(state.real), label: state.label });
          state.real = make.call(state.device);
        }
        state.label = label;
      }
      return method.apply(state.real, given);
    };
  }
  encoder.finish = function (descriptor) {
    const state = states.get(this);
    if (!state) return finish.call(this, descriptor);
    const buffer = finish.call(state.real, descriptor);
    chains.set(buffer, [...state.before, { buffer, label: state.label || 'copies' }]);
    return buffer;
  };

  const submit = queue.submit;
  queue.submit = function (buffers) {
    for (const buffer of buffers) {
      const chain = chains.get(buffer) ?? [{ buffer, label: '' }];
      for (const each of chain) {
        submit.call(this, [each.buffer]);
        if (!watch.on || !each.label) continue;
        const work = { sent: now(), label: each.label };
        pending.push(work);
        const done = () => {
          const took = tookOf(work);
          pending.splice(pending.indexOf(work), 1);
          lastDone = now();
          watch.took.set(work.label, [...(watch.took.get(work.label) ?? []), took]);
          if (took > slowMs) console.log(`lab: the GPU took ${Math.round(took)} ms over "${work.label}"`);
        };
        void this.onSubmittedWorkDone().then(done, done);
      }
    }
  };
}
