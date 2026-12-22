// Where each foe's and each boss's list of pieces is, for the sculpting studio's page and its workers.
import type { Pieces } from '../../src/entities/models/form/pieces';

const LISTS = import.meta.glob<{ sculpt: () => Pieces }>([
  '../../src/entities/models/sculpts/*/pieces.ts', '../../src/entities/models/sculpts/bosses/*/pieces.ts',
]);

/** `kind`'s list of pieces, to load: a foe's or a boss's (none for a model made whole as it's built). */
export const listOf = (kind: string): (() => Promise<{ sculpt: () => Pieces }>) | undefined => (
  LISTS[`../../src/entities/models/sculpts/${kind}/pieces.ts`]
  ?? LISTS[`../../src/entities/models/sculpts/bosses/${kind}/pieces.ts`]
);
