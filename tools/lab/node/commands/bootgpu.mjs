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
    audit: { kind: 'switch', help: 'compare content and storage, including Low and 1920x1080@2' },
    canary: { kind: 'switch', help: 'hold an extra 16-bit shadow texture and require the ledger to catch it' },
  },
  check(options) {
    const screen = options.screen;
    const levels = options.audit ? ['high', 'low'] : ['high'];
    const ratios = options.audit ? [1, 2] : [1];
    if ((screen && (screen.width !== 1920 || screen.height !== 1080 || !ratios.includes(screen.ratio)))
      || options.screens || options.first || options.hdr || options.webgl2
      || !levels.includes(options.boot || 'high') || (options.class && options.class !== 'warrior')) {
      throw labError('bootgpu needs the saved warrior in WebGPU at High, 1920x1080@1 (also Low or @2 with --audit)');
    }
    options.cold = true;
  },
  each(side, options) {
    return side.command('bootGpu', { canary: Boolean(options.canary), audit: Boolean(options.audit),
      level: options.boot || 'high', ratio: options.screen?.ratio ?? 1 });
  },
  textOf: asText,
  problemsOf: problemsIn,
};
