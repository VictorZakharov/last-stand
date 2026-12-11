// `talkThreads`, which a command's work calls by name on the page (side.command: page/commands/AGENTS.md).
import type { TalkThreadsOptions } from '../talkThreads';
import type { Lab, Report } from '../lab';

/** Every thread of Brother Hollis's talk walked in every state his quests stand in. */
export async function talkThreads(lab: Lab, command: TalkThreadsOptions): Promise<Report> {
  const { talkThreads: measure } = await import('../talkThreads');
  return measure(lab, command);
}
