// `guideWalk`, which a command's work calls by name on the page (side.command: page/commands/AGENTS.md).
import type { Lab, Report } from '../lab';
import { setTunes } from '../tunes';
import type { GuideWalkOptions } from '../guideWalk';

/** `lab guidewalk`: the guide walked page by page over a paused run, the page's time flowing; a click or a frame over
 *  a 144th of a second, a page made late, a text drawn blank, or a canary missed, is a problem. */
export async function guideWalk(lab: Lab, command: GuideWalkOptions & { tune?: Record<string, number[]> },
): Promise<Report> {
  setTunes(command.tune ?? {});
  const { guideWalk: walk } = await import('../guideWalk');
  return walk(lab, command);
}
