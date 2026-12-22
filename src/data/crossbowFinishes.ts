// One cosmetic choice shared by the model, gear sheet and standalone item icons.
import type { RarityId } from '../types';

export const CROSSBOW_FINISHES = {
  cherry: { name: 'Cherrywood', wood: 0xab6236, iron: 0x66666a, brass: 0xcba063, thread: 0x9a8a5c },
  frost: { name: 'Frostwood', wood: 0x529baf, iron: 0xa9cde4, brass: 0xe2f6ff, thread: 0x283b62 },
  crown: { name: 'Cinder Crown', wood: 0x98252c, iron: 0x38202c, brass: 0xffad3d, thread: 0xe09b4c },
};

export type CrossbowFinish = keyof typeof CROSSBOW_FINISHES;
export const CROSSBOW_FINISH: Record<RarityId, CrossbowFinish> = {
  common: 'cherry', magic: 'cherry', rare: 'frost', epic: 'frost',
  legendary: 'crown', ascendant: 'crown', ultimate: 'crown',
};
