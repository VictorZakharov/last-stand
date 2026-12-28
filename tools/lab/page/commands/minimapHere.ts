// `minimapHere`, which a command's work calls by name on the page (side.command: page/commands/AGENTS.md).
import type { Lab, Report } from '../lab';

/** What `lab minimap` asks: the stands whose name holds `only` (all of them when empty). */
export interface MinimapCommand {
  only: string;
  /** the minimap's column put away at each stand, which every stand must catch */
  canary: boolean;
  /** the Homestead's first picture alone, its pipelines held as he walks in (`roomShotWhole.ts`) */
  shot: boolean;
  /** what's drawn again as a prop breaks and the zoom steps alone, counted (`minimapRedraws.ts`) */
  redraws: boolean;
  /** the castle's floors, each shown where he's on it, and the climbs between them alone (`minimapFloors.ts`) */
  floors: boolean;
  /** with `floors`: the climbs alone, filmed */
  film: boolean;
}

/** `lab minimap`: the minimap pictured close up at a round of stands, a line a stand. */
export async function minimapHere(lab: Lab, command: MinimapCommand): Promise<Report> {
  if (command.shot) {
    const { roomShotWhole } = await import('../roomShotWhole');
    const { lines, problems, moments } = await roomShotWhole(lab, command.canary);
    return { text: ["the Homestead's first picture", ...lines].join('\n'), problems, moments };
  }
  if (command.floors) {
    const { minimapFloors } = await import('../minimapFloors');
    const { lines, problems, moments } = await minimapFloors(lab, command.only, command.canary, command.film);
    return { text: ["the castle's floors on the minimap", ...lines].join('\n'), problems, moments };
  }
  if (command.redraws) {
    const { minimapRedraws } = await import('../minimapRedraws');
    const { lines, problems } = await minimapRedraws(lab, command.canary);
    return { text: ['what the minimap draws again', ...lines].join('\n'), problems };
  }
  const { minimapPictures } = await import('../minimapPictures');
  const { lines, problems, moments } = await minimapPictures(lab, command.only, command.canary);
  const head = `the minimap: ${lines.length} stands`;
  return { text: [head, ...lines].join('\n'), problems, moments };
}
