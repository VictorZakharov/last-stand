// `legal`, which a command's work calls by name on the page (side.command: page/commands/AGENTS.md).
import type { Lab, Report } from '../lab';
import type { LegalOptions } from '../legal';

/** Gear and hits held legal: honest rolls and saves untouched, a cheat's
 * edits cut down and named, hits under the cap. */
export async function legal(lab: Lab, command: LegalOptions): Promise<Report> {
  const { legal: measure } = await import('../legal');
  return measure(lab, command);
}
