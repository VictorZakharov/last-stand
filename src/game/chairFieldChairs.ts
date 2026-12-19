// The chair field's chairs as obstacles (data/houses/chairs.ts): a body walks the lanes between their rows and
// columns, never through a chair. Each chair's core is a circle (`CORE`) where a chair is 0.82 by 0.71 m on a 1.5 m
// grid: with the hero's 0.45 m round him a chair's whole footprint would leave him no lane at all, its core leaves
// him the lanes' middles. Only the chairs round him are the room's obstacles, rewritten each frame from the grid, so
// what a body's collision walks stays a few circles, never the field's 10,000.
import { G } from '../state';
import { CHAIR_FIELD } from '../data/houses/chairs';
import type { Obstacle } from '../types';

/** a chair's core: its circle round the grid's point and its height (m) */
export const CORE = { r: 0.3, h: 1.1 };
/** the lab's canary switch: off, no chair stands in his way */
export const CHAIR_SOLID = { on: true };
/** how many cells round his own each way are obstacles: two, as a frame's step never takes him past one */
const ROUND = 2;

/** the circles handed to the room, kept and rewritten (none past what's round him) */
const near: Obstacle[] = [];

/** The grid's index nearest `at` along an axis, held to the field (-1 past its edge by more than a cell). */
function cellOf(at: number): number {
  const half = (CHAIR_FIELD.side - 1) * CHAIR_FIELD.spacing / 2;
  const i = Math.round((at + half) / CHAIR_FIELD.spacing);
  return i < -ROUND || i > CHAIR_FIELD.side - 1 + ROUND ? -1 : i;
}

/** The chairs round the hero made the room's obstacles (in the field's room alone). */
export function stepChairObstacles(): void {
  if (G.arena.room !== 'chairs') return;
  const obstacles = G.arena.obstacles;
  for (const o of near) {
    const at = obstacles.indexOf(o);
    if (at >= 0) obstacles.splice(at, 1);
  }
  near.length = 0;
  const ci = cellOf(G.player.pos.x), cj = cellOf(G.player.pos.z);
  if (ci < 0 || cj < 0 || !CHAIR_SOLID.on || !CHAIR_FIELD.shown) return;
  const { side, spacing } = CHAIR_FIELD;
  const half = (side - 1) * spacing / 2;
  for (let j = Math.max(0, cj - ROUND); j <= Math.min(side - 1, cj + ROUND); j++) {
    for (let i = Math.max(0, ci - ROUND); i <= Math.min(side - 1, ci + ROUND); i++) {
      near.push({ x: i * spacing - half, z: j * spacing - half, r: CORE.r, h: CORE.h });
    }
  }
  obstacles.push(...near);
}

/** The chairs' circles now the room's obstacles: the lab's read. */
export const chairObstacles = (): readonly Obstacle[] => near;
