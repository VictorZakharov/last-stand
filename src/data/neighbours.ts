// Who shares each cottage and the colours, cut and head to prepare for them.
import type { Resident } from './neighbourTalk';
import type { HeadSpec } from '../entities/models/head';

export const HOMES = {
  apiary: ['fenn', 'ena'],
  dyehouse: ['mara', 'pip'],
  orchard: ['orrin', 'lark'],
  pottery: ['nessa', 'bram'],
} as const satisfies Record<string, readonly [Resident, Resident]>;
export type Home = keyof typeof HOMES;
export const STREETS = Object.keys(HOMES) as Home[];
export interface ResidentLook {
  spec: HeadSpec; scale: number; cut: 'child' | 'woman' | 'man'; hat: 'hood' | 'straw' | 'cap' | 'band';
  coat: number; shirt: number; edge: number; pants: number; apron?: number;
}
export const PEOPLE: Record<Resident, ResidentLook> = {
  bram: {
    spec: { who: 'mage-wanderer', hair: 'swept' }, scale: 0.98, cut: 'man', hat: 'hood',
    coat: 0xb36c39, shirt: 0xe7d6b4, edge: 0x4f8392, pants: 0x493847, apron: 0x754033
  },
  ena: {
    spec: { who: 'ena', hair: 'loose' }, scale: 0.93, cut: 'woman', hat: 'band',
    coat: 0x427568, shirt: 0xffe4bc, edge: 0xeeb658, pants: 0x394341
  },
  fenn: {
    spec: { who: 'mage-sage', hair: 'swept' }, scale: 0.97, cut: 'man', hat: 'straw',
    coat: 0xc6a058, shirt: 0xe6d2aa, edge: 0x525c35, pants: 0x473732, apron: 0xd2b98a
  },
  lark: {
    spec: { who: 'lark', hair: 'loose' }, scale: 0.74, cut: 'child', hat: 'band',
    coat: 0x982e40, shirt: 0xede2bb, edge: 0x99ac52, pants: 0x3b4565
  },
  mara: {
    spec: { who: 'mara', hair: 'swept' }, scale: 0.95, cut: 'woman', hat: 'hood',
    coat: 0x83344e, shirt: 0xdbc8a8, edge: 0xe6a84c, pants: 0x384059, apron: 0x3c5d77
  },
  nessa: {
    spec: { who: 'nessa', hair: 'swept' }, scale: 0.96, cut: 'woman', hat: 'cap',
    coat: 0x306873, shirt: 0xbf805c, edge: 0xf4ce88, pants: 0x353137, apron: 0x783b26
  },
  orrin: {
    spec: { who: 'warrior-northman', hair: 'swept' }, scale: 1.04, cut: 'man', hat: 'cap',
    coat: 0x516538, shirt: 0xc99b64, edge: 0xc6502f, pants: 0x55413a
  },
  pip: {
    spec: { who: 'pip', hair: 'short', crop: true }, scale: 0.7, cut: 'child', hat: 'cap',
    coat: 0x466f9c, shirt: 0xd59946, edge: 0xf6d594, pants: 0x533544
  },
};
