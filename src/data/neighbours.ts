// The colours, cut and head to prepare for each neighbour.
import type { Resident } from './neighbourTalk';
import type { HeadSpec } from '../world/castle/folkHead';

export { HOMES, STREETS, type Home } from './households';
export interface ResidentLook {
  spec: HeadSpec; scale: number; cut: 'child' | 'woman' | 'man';
  coat: number; shirt: number; edge: number; pants: number;
}
export const PEOPLE: Record<Resident, ResidentLook> = {
  bram: {
    spec: { who: 'mage-wanderer', hair: 'short' }, scale: 0.98, cut: 'man',
    coat: 0xb36c39, shirt: 0xe7d6b4, edge: 0x4f8392, pants: 0x493847
  },
  ena: {
    spec: { who: 'ena', hair: 'loose' }, scale: 0.93, cut: 'woman',
    coat: 0x427568, shirt: 0xffe4bc, edge: 0xeeb658, pants: 0x394341
  },
  fenn: {
    spec: { who: 'mage-sage', hair: 'swept' }, scale: 0.97, cut: 'man',
    coat: 0xc6a058, shirt: 0xe6d2aa, edge: 0x525c35, pants: 0x473732
  },
  lark: {
    spec: { who: 'lark', hair: 'swept' }, scale: 0.74, cut: 'child',
    coat: 0x982e40, shirt: 0xede2bb, edge: 0x99ac52, pants: 0x3b4565
  },
  mara: {
    spec: { who: 'mara', hair: 'swept' }, scale: 0.95, cut: 'woman',
    coat: 0x83344e, shirt: 0xeedac0, edge: 0xe6a84c, pants: 0x384059
  },
  nessa: {
    spec: { who: 'nessa', hair: 'swept' }, scale: 0.96, cut: 'woman',
    coat: 0x306873, shirt: 0xe9ce9e, edge: 0xf4ce88, pants: 0x353137
  },
  orrin: {
    spec: { who: 'warrior-veteran', hair: 'swept' }, scale: 1.04, cut: 'man',
    coat: 0x516538, shirt: 0xc99b64, edge: 0x9e4028, pants: 0x55413a
  },
  pip: {
    spec: { who: 'pip', hair: 'short' }, scale: 0.7, cut: 'child',
    coat: 0x466f9c, shirt: 0xd59946, edge: 0xd99855, pants: 0x533544
  },
};
