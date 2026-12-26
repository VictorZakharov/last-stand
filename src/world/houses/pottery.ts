// The living quarters and workroom at Kiln End.
import type { Node } from '../../engine/api/index.ts';
import { cottageRoom } from '../cottageRoom';

export const build = (group: Node) => cottageRoom('pottery', group);
