// The living quarters and workroom at Russet House.
import type { Node } from '../../engine/api/index.ts';
import { cottageRoom } from '../cottageRoom';

export const build = (group: Node) => cottageRoom('orchard', group);
