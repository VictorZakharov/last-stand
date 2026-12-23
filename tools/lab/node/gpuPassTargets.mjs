// The page script behind `lab passes --targets` (`PAGE_SCRIPTS` in browser.mjs): serialized into the page, so it uses
// nothing from this module.

/**
 * Each render pass a frame begins, by what it draws into: every target's size, format and samples, and whether it's
 * loaded from memory as the pass begins and stored to it as it ends (or resolved), while `window.__labPassTargets.on`
 * says to note them (`page/passTargets.ts`). A GPU that draws by tiles (a Mac's, a phone's) moves a whole target
 * between memory and its tiles for each of those, whatever the pass draws, and no desktop GPU's clock shows it.
 */
export function passTargets() {
  const device = globalThis.GPUDevice?.prototype;
  const encoder = globalThis.GPUCommandEncoder?.prototype;
  const texture = globalThis.GPUTexture?.prototype;
  if (!device || !encoder || !texture) return;
  /** each view's texture, level and format, held weakly by the view */
  const viewed = new WeakMap();
  const noted = { on: false, passes: [], device: null };
  window.__labPassTargets = noted;
  const createView = texture.createView;
  texture.createView = function (descriptor) {
    const view = createView.call(this, descriptor);
    viewed.set(view, { of: this, level: descriptor?.baseMipLevel ?? 0 });
    return view;
  };
  /** what a view draws into: its size at its level, its format and samples (a texture itself may stand for a view) */
  const targetOf = (view) => {
    const { of, level } = viewed.get(view) ?? { of: view, level: 0 };
    return {
      label: of.label ?? '',
      width: Math.max(1, of.width >> level),
      height: Math.max(1, of.height >> level),
      format: of.format,
      samples: of.sampleCount,
    };
  };
  // (the device the frame is drawn with, for a measure's own pass)
  const createCommandEncoder = device.createCommandEncoder;
  device.createCommandEncoder = function (descriptor) {
    if (noted.on) noted.device = this;
    return createCommandEncoder.call(this, descriptor);
  };
  const beginRenderPass = encoder.beginRenderPass;
  encoder.beginRenderPass = function (descriptor) {
    if (noted.on) {
      const colours = [...(descriptor.colorAttachments ?? [])].filter(Boolean).map((one) => ({
        ...targetOf(one.view),
        load: one.loadOp,
        store: one.storeOp,
        resolve: one.resolveTarget ? targetOf(one.resolveTarget) : null,
      }));
      const depth = descriptor.depthStencilAttachment;
      noted.passes.push({
        label: descriptor.label ?? '',
        colours,
        depth: depth ? { ...targetOf(depth.view), load: depth.depthLoadOp, store: depth.depthStoreOp } : null,
      });
    }
    return beginRenderPass.call(this, descriptor);
  };
}
