// `emotes`, which a command's work calls by name on the page (side.command: page/commands/AGENTS.md).
import type { Lab, Report } from '../lab';
import type { EmotesOptions } from '../emotes';

/** `lab emotes`: each village emote played and every joint read against a body's ranges (emotes.ts). */
export async function emotes(lab: Lab, command: EmotesOptions): Promise<Report> {
  const { default: measure } = await import('../emotes');
  return measure(lab, command);
}
