// `walkHands`, which a command's work calls by name on the page (side.command: page/commands/AGENTS.md).
import type { WalkHandsOptions } from '../walkHands';
import type { Lab, Report } from '../lab';
import { setTunes } from '../tunes';

/** His hands through the chamber waking's walk out of the tunnel. */
export async function walkHands(
  lab: Lab,
  command: WalkHandsOptions & { tune?: Record<string, number[]> }
): Promise<Report> {
  setTunes(command.tune ?? {});
  const { walkHands: measure } = await import('../walkHands');
  return measure(lab, command);
}
