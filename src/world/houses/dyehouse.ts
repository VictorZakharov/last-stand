// The living quarters and workroom at Madder House.
import type { Node } from '../../engine/api/index.ts';
import { cottageRoom } from '../cottageRoom';

export const build = (group: Node) => cottageRoom('dyehouse', group);
