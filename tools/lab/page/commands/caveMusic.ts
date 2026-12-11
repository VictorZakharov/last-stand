// `caveMusic`, which a command's work calls by name on the page (side.command: page/commands/AGENTS.md).
import type { CaveMusicOptions } from '../caveMusicPaths';
import type { Lab, Report } from '../lab';

/** The music round the way down: hushed after the ruins' waking, the cave's track in short on every way down. */
export async function caveMusic(lab: Lab, command: CaveMusicOptions): Promise<Report> {
  const { caveMusicPaths: measure } = await import('../caveMusicPaths');
  return measure(lab, command);
}
