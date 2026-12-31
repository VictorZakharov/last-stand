import type { Lab, Report } from '../lab';

/** The meeting to play and whether to interrupt or record it. */
export interface Visit {
  canary: boolean;
  film: boolean;
  join: boolean;
  touch: boolean;
  voiced?: 'work' | 'order';
  area: 'square' | 'hall' | 'wall' | 'gate' | 'yard' | 'rowan' | 'cedric' | 'berel' | 'athol';
  offer?: 'first' | 'second';
}
/** Load the in-world conversation checks for this visit. */
export async function neighbours(lab: Lab, options: Visit): Promise<Report> {
  if (options.voiced === 'order') return (await import('../neighbourVoice')).orderVoice(lab, options.canary);
  return (await import('../neighbours')).visit(lab, options);
}
