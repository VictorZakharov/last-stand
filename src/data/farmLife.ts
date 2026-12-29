// The workers on the green across the footbridge. The short rounds run in seconds, the rest of their day by the sun.
import type { Spot, VillageObject } from './village';
import type { TowerId } from './watchtowers';
import { DRAW_STEP } from './farmWater';
import { evening } from './farmConversation';
import { BEDS, GARDEN, GATE } from './garden';
import { WORKERS, type Worker } from './households';

export { FARM_HOME, WORKERS, type Worker } from './households';
export type Chore = 'tend' | 'feed' | 'look' | 'carry' | 'walk' | 'talk' | 'empty' | 'full' | 'fill' | 'pour';
export interface Task { at: Spot; face: number; seconds: number; chore: Chore }
interface Day {
  name: string; rise: number; supper: number; bed: number; pace: number; round: Task[];
}

function bed(k: number, seconds: number): Task {
  const b = BEDS[k];
  return { at: [GARDEN.x + b.x, GARDEN.z + Math.sign(b.z) * 0.29], face: b.z < 0 ? Math.PI : 0, seconds, chore: 'tend' };
}

const aisle = GARDEN.x + GATE.x;
const toward = (x: number, z: number, chore: 'empty' | 'full'): Task => ({ at: [x, z], face: 0, seconds: 0, chore });
function water(k: number, tending: number): Task[] {
  const plot = bed(k, 3.5);
  // The near board is 70 cm from the middle of the aisle. Leave the full
  // width for lowering the pail, then step closer to reach the leaves.
  const stance: Spot = [plot.at[0], GARDEN.z];
  return [
    bed(k, tending), { ...plot, at: stance, seconds: 2.38, chore: 'look' },
    toward(aisle, GARDEN.z, 'empty'), toward(aisle, -24.7, 'empty'), toward(DRAW_STEP.back - 0.3, DRAW_STEP.z + DRAW_STEP.lane, 'empty'),
    { at: [DRAW_STEP.x, DRAW_STEP.z + DRAW_STEP.lane], face: Math.PI / 2, seconds: 3.6, chore: 'fill' },
    toward(DRAW_STEP.back - 0.3, DRAW_STEP.z + DRAW_STEP.lane, 'full'), toward(aisle, -24.7, 'full'), toward(aisle, GARDEN.z, 'full'),
    { ...plot, at: stance, chore: 'pour', seconds: 4.85 }, plot,
  ];
}

/** One underhand cast or one bend to pick a leaf, shared with the pose studio. */
export function workBeat(id: Worker, seconds: number) {
  const cycle = id === 'stockman' ? 3.1 : 4.6;
  const fraction = (seconds % cycle) / cycle;
  const stroke = id === 'stockman' ? Math.min(1, Math.max(0, (fraction - 0.28) / 0.52)) : fraction;
  return Math.sin(Math.PI * stroke) ** 2;
}

export const FARM: Record<Worker, Day> = {
  marketGardener: {
    name: 'Linnet Vale', rise: 5.75, ...evening, pace: 1.08,
    round: [bed(0, 15), ...water(1, 11), bed(3, 14), ...water(2, 15),
      ...water(0, 12), bed(1, 13), ...water(3, 14), bed(2, 10)],
  },
  stockman: {
    name: 'Hob Fenner', rise: 5, ...evening, pace: 1.17,
    round: [
      { at: [-47.4, -30.1], face: -1.8, seconds: 18, chore: 'feed' },
      { at: [-44.4, -32.4], face: Math.PI, seconds: 6, chore: 'look' },
      toward(-44.4, -32.4, 'empty'), toward(-39.5, -32.5, 'empty'),
      toward(DRAW_STEP.back - 0.3, DRAW_STEP.z - DRAW_STEP.lane, 'empty'),
      { at: [DRAW_STEP.x, DRAW_STEP.z - DRAW_STEP.lane], face: Math.PI / 2, seconds: 3.6, chore: 'fill' },
      toward(DRAW_STEP.back - 0.3, DRAW_STEP.z - DRAW_STEP.lane, 'full'),
      toward(-39.5, -32.5, 'full'),
      { at: [-44.4, -33.02], face: Math.PI + 0.2, seconds: 4.85, chore: 'pour' },
      { at: [-41.9, -30.2], face: 1.95, seconds: 19, chore: 'feed' },
      { at: [-44.8, -28.6], face: -2.2, seconds: 5, chore: 'look' },
    ],
  },
};

export const onFarm = new Set<Worker>();
export const farmObjects: VillageObject[] = WORKERS.map((id) => ({
  id, use: 'talk', name: FARM[id].name, at: [...FARM[id].round[0].at], stand: [...FARM[id].round[0].at],
  reach: 1.95, tall: 1.85, label: 2, wide: 0.42, verb: 'Talk', unmapped: true, away: () => !onFarm.has(id),
}));

/** Two watches overlap during the busy part of the day. */
export function atPost(id: TowerId, hour: number): boolean {
  return id === 'eastWatch' || id === 'westWatch' ? hour >= 2 && hour < 20 : hour >= 8 || hour < 2;
}

/** Call after hours. A resident who's just been woken stays up a little while. */
export const HOSTS = {
  library: { name: 'Hollis', rise: 7.5, bed: 23 },
  merchant: { name: 'Odo', rise: 7, bed: 21 },
  tavern: { name: 'Bertram', rise: 9, bed: 1 },
} as const;
export type HostRoom = keyof typeof HOSTS;
export function resting(room: HostRoom, hour: number): boolean {
  const { rise, bed } = HOSTS[room];
  return rise < bed ? hour < rise || hour >= bed : hour >= bed && hour < rise;
}
