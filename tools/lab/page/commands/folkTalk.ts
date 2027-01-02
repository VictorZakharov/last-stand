// `folktalk`, which a command's work calls by name on the page (side.command: page/commands/AGENTS.md).
import type { Lab, Report } from '../lab';
import type { FolkTalkOptions } from '../folkTalk';

/** Every one of the village's folk talked to: his card as it opens, what he says and offers. */
export async function folkTalk(lab: Lab, command: FolkTalkOptions): Promise<Report> {
  const { folkTalk: measure } = await import('../folkTalk');
  return measure(lab, command);
}
