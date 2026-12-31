// The village's training yard, whose fence holds a skill cast in it. A room has no village: a hero may fight wherever
// a run is on, and no fence stands in his way.
import { G } from '../../src/state';
import type * as Village from '../../src/data/village';
import type * as Stairs from '../../src/entities/stairFlight';
import type * as Bounds from '../../src/game/yardBounds';

export const YARD: typeof Village.YARD = { x: 0, z: 0, halfX: 0, halfZ: 0, gate: 0, gateAt: 0, turn: 0 };
export const YARD_FADE: typeof Village.YARD_FADE = 0.5;
export const yardClamp: typeof Village.yardClamp = (x, z) => [x, z];
export const yardClearance: typeof Village.yardClearance = () => Infinity;

// A fight room never enters the village. Arena steps use the ordinary ground queries.
export const stairsAhead: typeof Stairs.stairsAhead = () => undefined;
export const paceOnFlight: typeof Stairs.paceOnFlight = () => false;
export const onFlight: typeof Stairs.onFlight = () => undefined;

export const FENCE_IN: typeof Bounds.FENCE_IN = 0.08;
export const combatAllowedAt: typeof Bounds.combatAllowedAt = () => G.mode === 'run';
export const inVillageYard: typeof Bounds.inVillageYard = () => false;
export const yardAimBlocked: typeof Bounds.yardAimBlocked = () => false;
export const yardBinds: typeof Bounds.yardBinds = () => false;
export const yardDashLen: typeof Bounds.yardDashLen = () => Infinity;
export const yardFadeAt: typeof Bounds.yardFadeAt = () => 1;
export const yardHarmAt: typeof Bounds.yardHarmAt = () => true;
