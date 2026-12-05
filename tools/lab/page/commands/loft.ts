// `loft`, which a command's work calls by name on the page (side.command: page/commands/AGENTS.md).
import type { LoftOptions } from '../loft';
import type { Lab, Report } from '../lab';

/** The house's loft: walked, kept off its edges, the camera held, and pictured inside and out. */
export async function loft(lab: Lab, command: LoftOptions): Promise<Report> {
  const { loft: measure } = await import('../loft');
  return measure(lab, command);
}
