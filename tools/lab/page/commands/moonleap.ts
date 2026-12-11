// `moonleap`, which a command's work calls by name on the page (side.command: page/commands/AGENTS.md).
import type { Lab, Report } from '../lab';
import type { MoonleapOptions } from '../moonleap';

/**
 * `lab moonleap`: the ranger's Moonleap cast as the player casts it, Nockshots tapped through the float at husks
 * under her way; how long and how high she floats, where she lands, the headshot mark, the moon arrows' headshots and
 * the blows that must miss her aloft (and the bolt that mustn't).
 */
export async function moonleap(lab: Lab, command: MoonleapOptions): Promise<Report> {
  const { moonleap: leapRound } = await import('../moonleap');
  return leapRound(lab, command);
}
