// How each of the castle's people is made and dressed, as data: who his head's is, how tall and broad, what he wears and
// in what colours. What it's cut into: tailoring.ts (the trunk), limbwear.ts, headwear.ts.
import type { CastleSpeaker, Livery } from '../../data/castle';
import type { HeadSpec } from './folkHead';
import { MERCHANTS } from './freightOrigins';
import { LIVERY } from './livery';

export const LINEN = 0xb9ab8c, OAK_BROWN = 0x5c4128, DARK = 0x2c2620, MAIL = 0x7d838c, PLATE = 0x868d97;

/** What one of them wears and how they're built. Lengths in m; colours as sRGB hex. */
export interface Look {
  head?: HeadSpec;
  /** their height as a share of the rig's */
  tall: number;
  woman?: boolean;
  /** how broad their trunk is (1: the rig's) */
  broad: number;
  tunic: number;
  /** what's worn over the tunic's front, if anything: an apron, a surcoat */
  over?: { colour: number; wide: number; hem: number; bib: boolean };
  /** how low the tunic's skirt hangs (m over the floor) and how wide its hem is */
  hem: number;
  flare: number;
  sleeve: number;
  /** the forearms bare, their sleeves rolled */
  rolled?: boolean;
  hose: number;
  boots: number;
  belt: number;
  /** a short cloak over the shoulders */
  cloak?: number;
  hat?: { kind: 'cap' | 'kerchief' | 'hood' | 'kettle' | 'straw'; colour: number };
  /** a bun at the back of the head */
  bun?: boolean;
  /** a closed helm and mail in place of a head */
  helm?: { plate: number; plume?: number };
  /** no plate and no mail under his helm: a quilted jack, leather at his chest and his forearms */
  light?: boolean;
}

/** Whether he's in plate. */
export const inPlate = (look: Look): boolean => !look.light && (!!look.helm || look.sleeve === MAIL);

/** What a guard with a bow wears on the towers and the roof (from the owner: "archers on towers are unlikely to wear heavy body
 *  armor, logically"): he has to draw it. */
export const ARCHER: Partial<Look> = { light: true, sleeve: 0x9c8258, boots: OAK_BROWN, hose: 0x54483a, belt: OAK_BROWN,
  helm: { plate: 0x5d5148 } };


/** Road residents share the dress and gait without a post on the castle roster. */
export type Role = CastleSpeaker | Livery | 'rowan' | 'woodcutter';
const rowan = MERCHANTS[0];
export const LOOKS: Record<Role, Look> = {
  // sorted
  carrier: { head: { who: 'warrior-northman', hair: 'swept' }, tall: 1, broad: 1.08, tunic: 0x7a6a48, hem: 0.62,
    flare: 0.035, sleeve: 0x7a6a48, rolled: true, hose: 0x4a3f33, boots: OAK_BROWN, belt: DARK },
  castellan: { head: { who: 'castellan', hair: 'swept' }, tall: 0.97, woman: true, broad: 0.92, tunic: 0x24344c,
    hem: 0.06, flare: 0.17, sleeve: 0x24344c, hose: DARK, boots: DARK, belt: 0xa8873a, cloak: 0x5a2430, bun: true },
  chronicler: { head: { who: 'ranger-tracker', hair: 'swept', crop: true }, tall: 0.95, broad: 0.96, tunic: 0x352c40, hem: 0.08, flare: 0.13, sleeve: 0x352c40,
    hose: DARK, boots: DARK, belt: 0x4a2f1b },
  cook: { head: { who: 'ranger-elder' }, tall: 0.95, broad: 1.24, tunic: 0x8c4a34, hem: 0.6, flare: 0.07,
    sleeve: 0x8c4a34, rolled: true, hose: 0x4b4036, boots: OAK_BROWN, belt: DARK,
    over: { colour: 0xd8cfb8, wide: 0.85, hem: 0.52, bib: true }, hat: { kind: 'cap', colour: 0xd8cfb8 } },
  falconer: { head: { who: 'falconer', hair: 'loose' }, tall: 0.94, woman: true, broad: 0.9, tunic: 0x4c5d3a, hem: 0.64,
    flare: 0.07, sleeve: LINEN, hose: 0x54442f, boots: 0x6a4527, belt: 0x4a2f1b, cloak: 0x38452e },
  gardener: { head: { who: 'gardener', hair: 'short' }, tall: 0.96, broad: 1.02, tunic: 0x5b6b45, hem: 0.6, flare: 0.06,
    sleeve: LINEN, rolled: true, hose: 0x5a4a38, boots: OAK_BROWN, belt: 0x4a2f1b,
    over: { colour: 0x7a5f3e, wide: 0.85, hem: 0.5, bib: true }, hat: { kind: 'straw', colour: 0xc9a75e } },
  gateSergeant: { head: { who: 'warrior-veteran', hair: 'short' }, tall: 1.03, broad: 1.12, tunic: LIVERY, hem: 0.58,
    flare: 0.06, sleeve: MAIL, hose: 0x3b3a3c, boots: DARK, belt: 0x4a2f1b, hat: { kind: 'kettle', colour: PLATE } },
  guard: { tall: 1.03, broad: 1.08, tunic: LIVERY, hem: 0.56, flare: 0.06, sleeve: MAIL, hose: 0x3b3a3c, boots: DARK,
    belt: 0x4a2f1b, helm: { plate: PLATE, plume: 0x2f5f9e } },
  housekeeper: { head: { who: 'housekeeper', hair: 'swept' }, tall: 0.93, woman: true, broad: 1.16, tunic: 0x5f6f82, hem: 0.08,
    flare: 0.17, sleeve: 0x5f6f82, hose: DARK, boots: DARK, belt: 0x4a2f1b,
    over: { colour: 0xe0d8c6, wide: 0.85, hem: 0.3, bib: true }, hat: { kind: 'cap', colour: 0xe0d8c6 } },
  page: { head: { who: 'mage-wanderer', hair: 'short' }, tall: 0.92, broad: 0.88, tunic: LIVERY, hem: 0.68, flare: 0.05,
    sleeve: LINEN, hose: 0x6d6557, boots: OAK_BROWN, belt: 0x4a2f1b },
  quartermaster: { head: { who: 'warrior-elder', hair: 'swept' }, tall: 0.99, broad: 1.16, tunic: 0x5a5240, hem: 0.56, flare: 0.06,
    sleeve: 0x5a5240, rolled: true, hose: 0x3b362f, boots: DARK, belt: DARK,
    over: { colour: 0x4e3320, wide: 0.9, hem: 0.5, bib: false } },
  recruit: { tall: 0.98, broad: 1, tunic: 0x9a8a66, hem: 0.66, flare: 0.05, sleeve: 0x9a8a66, hose: 0x5a4a38,
    boots: OAK_BROWN, belt: DARK, helm: { plate: 0x7c6a58 } },
  rowan: { head: { who: 'rowan', hair: 'swept' }, tall: 0.96, broad: 0.92, tunic: rowan.tunic, hem: 0.68,
    flare: 0.05, sleeve: rowan.sleeve, hose: rowan.hose, boots: 0x4b2e20, belt: 0x3c2518,
    hat: { kind: 'hood', colour: rowan.hood } },
  smith: { head: { who: 'smith', hair: 'swept' }, tall: 0.98, woman: true, broad: 1.1, tunic: 0x6d3f2c, hem: 0.34,
    flare: 0.1, sleeve: LINEN, rolled: true, hose: 0x3d342b, boots: DARK, belt: DARK,
    over: { colour: 0x4e3320, wide: 0.9, hem: 0.44, bib: true }, hat: { kind: 'kerchief', colour: 0xa8432e } },
  stablehand: { head: { who: 'stablehand', hair: 'short' }, tall: 0.96, broad: 0.92, tunic: 0xa07c3c, hem: 0.68,
    flare: 0.05, sleeve: LINEN, hose: 0x5e4a33, boots: OAK_BROWN, belt: DARK, hat: { kind: 'hood', colour: 0x5d6b41 } },
  woodcutter: { head: { who: 'mage-sage', hair: 'swept', crop: true }, tall: 0.99, broad: 1.06, tunic: 0x30534f,
    hem: 0.54, flare: 0.055, sleeve: 0xc19957, hose: 0x3b322a, boots: 0x553627, belt: 0x402418,
    over: { colour: 0x8d4a2b, wide: 0.8, hem: 0.48, bib: true }, hat: { kind: 'straw', colour: 0x54603a } },
};
