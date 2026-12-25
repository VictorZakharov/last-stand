// What `lab keeperday --parts fastscreen` reads: the keeper called off the bar to a game of chess on screens of many
// frames a second. His hand lies on his rag on the bar as he's called, and must come down to his side as he walks.
import { Vec3 } from './sceneApi.ts';
import { G } from '../../../src/state';
import { selectTable } from '../../../src/world/chessTable';
import { endVisit, invitePlayer, visiting } from '../../../src/world/chessVisit';
import { KEEPER_STEADY } from '../../../src/entities/models/keeper';
import type { TavernKeeper } from '../../../src/world/tavernKeeper';

const RATES = [144, 240, 360, 500];
/** how long he's let come to the bar and lay his hand there, and then walk (s) */
const AT_BAR = 8, WALKS = 3;
/** an arm out: its hand this far from under its shoulder, and no further below it (m); for how long at most (s) */
const OUT = { flat: 0.38, below: 0.5, most: 1 };

interface Day {
  tv: TavernKeeper;
  room: { always(dt: number): void; update(dt: number, time: number): void };
  atBar: [number, number, number];
  stand(x: number, z: number, facing: number): void;
}

export function fastScreen(day: Day, canary: boolean): { lines: string[]; problems: string[] } {
  const { tv, room } = day, him = tv.keeper()!, problems: string[] = [], read: string[] = [];
  const shoulder = new Vec3(), hands: [Vec3, Vec3] = [new Vec3(), new Vec3()];
  const step = (dt: number): void => {
    G.time += dt;
    room.always(dt);
    visiting()?.update(dt);
    room.update(dt, G.time);
  };
  const anyOut = (): boolean => {
    him.root.updateMatrixWorld(true);
    him.hands(hands);
    return [him.joints.shoulderL, him.joints.shoulderR].some((joint, i) => {
      joint.getWorldPosition(shoulder);
      return Math.hypot(shoulder.x - hands[i].x, shoulder.z - hands[i].z) > OUT.flat && shoulder.y - hands[i].y < OUT.below;
    });
  };
  // (the canary's: the share an arm may go found to 1/128 alone, as it was)
  KEEPER_STEADY.coarse = canary;
  for (const rate of RATES) {
    const dt = 1 / rate;
    day.stand(...day.atBar);
    for (let f = 0; f < AT_BAR * rate; f++) step(dt);
    if (!anyOut()) problems.push(`fast screen: his hand never lay on the bar at ${rate} frames a second`);
    selectTable('tavern');
    invitePlayer('bertram', 'w');
    if (!visiting()) problems.push('fast screen: he never set off for the board');
    let out = 0, longest = 0;
    for (let f = 0; f < WALKS * rate; f++) {
      step(dt);
      out = anyOut() ? out + dt : 0;
      longest = Math.max(longest, out);
    }
    endVisit();
    read.push(`${longest.toFixed(2)} s at ${rate}`);
    if (longest > OUT.most) problems.push(`fast screen: his arm stayed out ${longest.toFixed(1)} s as he walked off, at ${rate} frames a second`);
  }
  KEEPER_STEADY.coarse = false;
  const lines = [`fast screen: an arm out as he walks off the bar, ${read.join(', ')} frames a second`];
  if (!canary) return { lines, problems };
  return { lines, problems: problems.some((one) => one.includes('stayed out')) ? [] : ['fast screen canary: his stuck arm went unseen'] };
}
