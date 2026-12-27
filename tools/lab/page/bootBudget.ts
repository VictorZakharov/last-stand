// The cold boot's total is checked in bytes, before rounding for display.
import type { HeldSum } from './gpuHeld';

/** Largest cold High texture and buffer readings combined, rounded up (commands/bootgpu.md). */
export const BOOT_LIMIT = 755 * 1024 * 1024;

/** Name an incomplete or oversized reading. A page without the ledger must never count as a free boot. */
export function bootProblem(live: HeldSum, limit = BOOT_LIMIT): string | null {
  if (!(live.textures > 0 && live.buffers > 0)) return 'bootgpu needs both textures and buffers';
  const bytes = live.textures + live.buffers;
  return bytes > limit ? `bootgpu holds ${bytes} bytes, over its ${limit} byte budget` : null;
}
