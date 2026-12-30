// Live allocations after the saved warrior's first village frame, without the lab's extra warm-ups (#1502).
import { qualityLevel } from '../../../src/core/quality';
import { render } from '../../../src/core/renderer';
import { G } from '../../../src/state';
import type { Lab, Report } from './lab';
import { heldNow, largestLines, ledgerKept, sumLine, sumOf } from './gpuHeld';
import { BOOT_LIMIT, bootProblem } from './bootBudget';

/** Plant a real half-MiB target, passing through the same ledger as the game's lamp shadows. */
function checkExtra(device: GPUDevice, baseline: number): string[] {
  const extra = device.createTexture({
    label: 'bootgpu canary', size: [512, 512], format: 'depth16unorm', usage: 0x10, // RENDER_ATTACHMENT
  });
  try {
    const held = sumOf(heldNow());
    const increased = held.buffers + held.textures;
    if (increased - baseline !== 512 * 512 * 2 || !bootProblem(held, baseline)) {
      return ['bootgpu missed the extra 512×512 depth16unorm shadow target'];
    }
  } finally {
    extra.destroy();
  }
  return heldNow().some(item => item.thing.deref() === extra) ? ['bootgpu kept a destroyed texture'] : [];
}

/** The budget applies only to the original High screen. */
export interface BootFixture { canary: boolean; audit: boolean; level: string; ratio: number }

/** Draw one village frame, collect unreachable WebGPU objects, then read the live allocations. */
export async function bootReport(lab: Lab, { canary, audit, level, ratio }: BootFixture): Promise<Report> {
  const noted = window.__labPassTargets;
  if (!ledgerKept() || !noted) throw Error('bootgpu needs a WebGPU ledger');
  const budget = level === 'high' && ratio === 1;
  if ((!budget && !audit) || G.mode !== 'menu' || G.arena.room || lab.player.cls.id !== 'warrior'
    || qualityLevel() !== level
    || innerWidth !== 1920 || innerHeight !== 1080 || devicePixelRatio !== ratio) {
    throw Error(`bootgpu expected the saved warrior outside in the village on ${level}, 1920×1080@${ratio}. Got `
      + [G.mode, G.arena.room, lab.player.cls.id, qualityLevel(), innerWidth, innerHeight, devicePixelRatio].join(' '));
  }
  const inspect = audit ? await import('./gpuContent') : null;
  // A DPR override resizes the canvas after boot. Let the normal quality and
  // target selection run before sampling, as they do on the village square.
  if (ratio !== 1) {
    const drawing = lab.drawing;
    try {
      lab.drawing = true;
      await lab.step(12);
    } finally {
      lab.drawing = drawing;
    }
  }
  noted.on = true;
  try {
    render();
  } finally {
    noted.on = false;
  }
  if (!noted.device || !noted.passes.length) throw Error('bootgpu did not draw a frame');
  // Do not retain an array of live allocations across the collection.
  const before = sumOf(heldNow());
  await lab.memory();
  const live = heldNow();
  const after = sumOf(live);
  const bytes = after.textures + after.buffers;
  const problem = bootProblem(after, budget ? BOOT_LIMIT : Infinity);
  const problems = problem ? [problem] : [];
  if (canary) problems.push(...checkExtra(noted.device, bytes));
  const lines = [
    sumLine('before collection', before), sumLine('live after collection', after),
    `Live bytes ${bytes} ${budget ? 'of ' + BOOT_LIMIT : 'outside the reference budget'}`
      + ` (textures ${after.textures}, buffers ${after.buffers})`,
    ...largestLines(live, 18),
  ];
  if (inspect) lines.push(...inspect.contentLines(live));
  if (canary && !problems.length) lines.push('Caught and released an extra 524288 bytes of shadow texture');
  return { text: lines.join('\n'), problems };
}
