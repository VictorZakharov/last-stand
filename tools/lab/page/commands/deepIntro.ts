// `deepIntro`, which a command's work calls by name on the page (side.command: page/commands/AGENTS.md).
import type { DeepIntroOptions } from '../deepIntro';
import type { Lab, Report } from '../lab';

/** The Deep's boss intro read frame by frame. */
export async function deepIntro(lab: Lab, command: DeepIntroOptions): Promise<Report> {
  const { deepIntro: measure } = await import('../deepIntro');
  return measure(lab, command);
}
