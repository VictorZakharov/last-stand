// The tavern's ale, for the fight with nothing drawn: the local hero's alone, and the server has none.
import type * as Real from '../../../game/aleBoost';

export const aleBoost: typeof Real.aleBoost = { brew: 'ale', waiting: false, waves: 0 };
export const aleDamageShare: typeof Real.aleDamageShare = () => 1;
export const aleLifeShare: typeof Real.aleLifeShare = () => 1;
export const aleRunBegins: typeof Real.aleRunBegins = () => undefined;
export const aleRunEnds: typeof Real.aleRunEnds = () => undefined;
export const aleSpeedShare: typeof Real.aleSpeedShare = () => 1;
