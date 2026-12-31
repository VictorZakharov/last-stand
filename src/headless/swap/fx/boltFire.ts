// `fx/boltFire.ts` on the fight's server: the crossbow's shots and Powderhead's charge fly and strike there, and nothing
// of their light is made.
import type * as Real from '../../../fx/boltFire';

export const POWDER: typeof Real.POWDER = 0xb06bff;
export const warmBoltFire: typeof Real.warmBoltFire = () => [];
export const boltGust: typeof Real.boltGust = () => undefined;
export const boltStreak: typeof Real.boltStreak = () => undefined;
export const boltStruck: typeof Real.boltStruck = () => undefined;
export const powderFuse: typeof Real.powderFuse = () => ({ flying: () => undefined, burning: () => undefined, out: () => undefined });
export const powderBlast: typeof Real.powderBlast = () => undefined;
export const powderSinged: typeof Real.powderSinged = () => undefined;
