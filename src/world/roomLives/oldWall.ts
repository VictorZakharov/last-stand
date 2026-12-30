// The old wall's night as a place: no walls to cut away and nothing to do in it, its sky and light its film's.
import { Wall } from '../wall';
import type { MemoryStage } from '../memory/stage';
import type { Laid, Room } from '../rooms';

let stage: MemoryStage | null = null;
/** The stage, once it's built. */
export const memoryStage = (): MemoryStage | null => stage;

export function life(made: Laid<MemoryStage>): Room {
  stage = made.life;
  const { group, id } = made;
  return {
    id, group, wall: new Wall('village'), obstacles: [], seats: [], 
    relief: { half: 1, cell: 1, n: 3, heights: new Float32Array(9), dais: false }, look: stage.look, byHour: 'sky',
    update: (dt, t) => stage!.update(dt, t),
    cutAway() {}, cutNow: () => [], ghostNow: () => [], showSide() {}, showAll: () => stage!.showAll(),
  };
}
