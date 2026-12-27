// Compare the same saved hero at the village's cold boot on each side.
import { asText, problemsIn } from '../commandKit.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';
import { labError } from '../errors.mjs';

export default {
  summary: 'the GPU allocation budget for a cold village boot, the warrior at 1920×1080 on High',
  help: 'measure the live WebGPU buffers and textures after collection on a cold warrior boot at 1920×1080 on High',
  options: {
    ...COMMON_OPTIONS,
    class: { ...COMMON_OPTIONS.class, default: 'warrior' },
    canary: { kind: 'switch', help: 'hold an extra 16-bit shadow texture and require the ledger to catch it' },
  },
  check(options) {
    const screen = options.screen;
    const resized = screen && (screen.width !== 1920 || screen.height !== 1080 || screen.ratio !== 1);
    if (resized || options.screens || options.first || options.hdr || options.webgl2
      || (options.boot && options.boot !== 'high') || (options.class && options.class !== 'warrior')) {
      throw labError('bootgpu needs the saved warrior in WebGPU at High, 1920x1080@1');
    }
    options.cold = true;
  },
  each(side, options) {
    return side.command('bootGpu', { canary: Boolean(options.canary) });
  },
  textOf: asText,
  problemsOf: problemsIn,
};
