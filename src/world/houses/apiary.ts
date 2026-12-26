// The living quarters and workroom at the Gardener’s Cottage.
import type { Node } from '../../engine/api/index.ts';
import { cottageRoom } from '../cottageRoom';

export const build = (group: Node) => cottageRoom('apiary', group);
