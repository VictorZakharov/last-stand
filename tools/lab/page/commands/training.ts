// `training`, which a command's work calls by name on the page (side.command: page/commands/AGENTS.md).
import type { Lab, Report } from '../lab';

/** Training grounds: saved reached waves, harmless projections, no rewards, repeat and leave. */
export async function training(lab: Lab, command: {
  canary: boolean; back?: boolean; preview?: boolean; table?: boolean; gift?: number; glass?: boolean;
  map?: boolean; film?: boolean; mist?: boolean; eyes?: boolean; skip?: boolean; finest?: boolean;
  view?: import('../turnHourglass').GlassView;
}): Promise<Report> {
  if (command.mist) return (await import('../mistWalk')).mistWalk(lab, command.canary, command.film, command.eyes);
  if (command.back) return (await import('../tableReturn')).tableReturn(lab, command.canary, command.film);
  if (command.map) return (await import('../tableFlight')).tableFlight(lab, command.canary, command.film);
  if (command.glass) {
    return (await import('../turnHourglass')).turnHourglass(lab, command.canary, command.film, command.view);
  }
  if (command.gift !== undefined) {
    const { medallionGift } = await import('../medallionGift');
    return medallionGift(
      lab,
      command.gift,
      command.canary,
      command.film,
      command.skip,
      command.preview,
      command.finest
    );
  }
  if (command.table) return (await import('../tableApproach')).tableApproach(lab, command.canary);
  if (command.preview) return (await import('../customBattle')).checkTableSpawn(lab, command.canary);
  if (command.film) return (await import('../warTable')).filmInvisibleThreat(lab);
  const { training: measure } = await import('../training');
  return measure(lab, command);
}
