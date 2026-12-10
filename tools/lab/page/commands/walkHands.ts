// `walkHands`, which a command's work calls by name on the page (side.command: page/commands/AGENTS.md).
import type { WalkHandsOptions } from '../walkHands';
import { setTunes, type Lab, type Report } from '../lab';

/** His hands through the chamber waking's walk out of the tunnel. */
export async function walkHands(lab: Lab, command: WalkHandsOptions & { tune?: Record<string, number[]> }): Promise<Report> {
  setTunes(command.tune ?? {});
  const { walkHands: measure } = await import('../walkHands');
  return measure(lab, command);
}
