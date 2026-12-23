// `lab passes --targets`: the render passes one frame begins, by what each loads from memory and stores to it (the
// page's script `node/gpuPassTargets.mjs` notes them, `passBytes.ts` adds them up). A GPU that draws by tiles (a
// Mac's, a phone's) moves a whole target for each, and this PC's GPU clock says nothing of it: the lab's desktops
// draw straight into memory. Its canary draws a pass of its own after the frame that loads and stores a target of a
// known size, which must be found among the passes with its bytes.
import type { Lab, Report } from './lab';
import { render } from '../../../src/core/renderer';
import { movesLines, passMoves, targetBytes, type PassNoted } from './passBytes';

declare global {
  interface Window {
    __labPassTargets?: { on: boolean; passes: PassNoted[]; device: GPUDevice | null };
  }
}

/** the canary's pass, by its name */
const PLANTED = 'lab canary: a pass more';
/** WebGPU's `GPUTextureUsage.RENDER_ATTACHMENT` (its name isn't among the page's types) */
const RENDER_ATTACHMENT = 0x10;
/** its target's side (px) */
const PLANTED_SIDE = 1024;

/** The passes one frame begins as the game draws it, and `after` it if given. */
function passesOf(after?: () => void): PassNoted[] {
  const noted = window.__labPassTargets;
  if (!noted) throw new Error('lab: passes --targets: the page noted no passes (no WebGPU here)');
  noted.passes = [];
  noted.on = true;
  try {
    render();
    after?.();
  } finally {
    noted.on = false;
  }
  return noted.passes;
}

/** A pass of the lab's own that loads and stores a target of its own, drawing nothing. */
function plantedPass(): void {
  const device = window.__labPassTargets?.device;
  if (!device) throw new Error('lab: passes --targets: no device to plant a pass on');
  const target = device.createTexture({
    label: PLANTED,
    size: [PLANTED_SIDE, PLANTED_SIDE],
    format: 'rgba8unorm',
    usage: RENDER_ATTACHMENT,
  });
  const encoder = device.createCommandEncoder();
  encoder.beginRenderPass({
    label: PLANTED,
    colorAttachments: [{ view: target.createView(), loadOp: 'load', storeOp: 'store' }],
  }).end();
  device.queue.submit([encoder.finish()]);
  target.destroy();
}

/** What the frame's passes load and store, as lines; with `canary`, the planted pass held to what it must add. */
export function passTargetLines(lab: Lab, canary: boolean): Report {
  const drawing = lab.drawing;
  lab.drawing = true;
  try {
    const passes = passesOf(canary ? plantedPass : undefined);
    const problems = passes.length ? [] : ['passes --targets: the frame began no render pass'];
    if (canary) {
      const planted = passes.find((pass) => pass.label === PLANTED);
      const moved = planted ? passMoves(planted) : { loaded: 0, stored: 0 };
      const wanted = planted ? targetBytes(planted.colours[0]) : 1;
      if (moved.loaded !== wanted || moved.stored !== wanted) {
        problems.push('canary: the pass planted over the frame was not read as loaded and stored');
      }
    }
    return { text: movesLines(passes).map((line) => `  ${line}`).join('\n'), problems };
  } finally {
    lab.drawing = drawing;
  }
}
