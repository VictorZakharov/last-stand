// `memoryFrames`, which a command's work calls by name on the page (side.command: page/commands/AGENTS.md).
import type { Lab, Report } from '../lab';
import type { MemoryFramesOptions } from '../memoryFrames';

/** `lab memory --frames n`: the engine's memory over frames drawn, the browser let go between them and held. */
export async function memoryFrames(lab: Lab, command: MemoryFramesOptions): Promise<Report> {
  const { memoryFrames: measure } = await import('../memoryFrames');
  return measure(lab, command);
}
