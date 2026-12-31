// Walk to the short ends of the map, then find the reward by its signs in the village.
import type { Lab, Pictured, Report } from './lab';
import { G } from '../../../src/state';
import { faceCamera, settleCamera, updateCamera } from '../../../src/core/renderer';
import { HOUSE_OBJECTS, outsideOf } from '../../../src/data/houses';
import { HERO_RADIUS } from '../../../src/data/balance';
import { TRIAL } from '../../../src/data/trials';
import { enterRoom, leaveRoom } from '../../../src/game/rooms';
import { recordTrial } from '../../../src/game/trials';
import { villageCardOf } from '../../../src/ui/villageCard';
import { hollisHandInMark, hollisHandInTalkMark } from '../../../src/ui/houseMarks';
import { updateFloaters } from '../../../src/ui/floaters';
import { WAR_TABLE } from '../../../src/world/warTable';
import { Vec3 } from './sceneApi.ts';
import { stand } from './houses';

/** Approach the War Table map from its short ends and find the reward. */
export async function tableApproach(lab: Lab, canary: boolean): Promise<Report> {
  const moments: Pictured[] = [], problems: string[] = [], lines: string[] = [];
  const [x, z] = HOUSE_OBJECTS.find(o => o.id === 'warTable')!.at;
  enterRoom('records');
  await lab.until(() => G.arena.room === 'records', 180, 'no Homestead');
  for (const sign of [-1, 1]) {
    const end = sign < 0 ? 'left' : 'right';
    await stand(lab, [x + sign * 2.35, z], -sign * Math.PI / 2);
    if (canary) G.arena.obstacles.push({ x: x + sign * 0.825, z, r: 0.83, h: WAR_TABLE.top });
    G.player.walkTo = new Vec3(x, 0, z);
    await lab.step(45);
    G.player.walkTo = null;
    await lab.step(10);
    const gap = Math.abs(G.player.pos.x - x) - WAR_TABLE.half - HERO_RADIUS;
    if (Math.abs(gap) > 0.13) problems.push(`${end}: stopped ${gap.toFixed(2)} m from rim`);
    moments.push(await lab.screen(`table-${end}`));
    await lab.step(1, () => ({ keys: ['e'] }));
    await lab.step(8);
    const opened = villageCardOf()?.use === 'warTable';
    lines.push(`${end}: gap ${gap.toFixed(2)} m, E opened table: ${opened}`);
    if (!opened) problems.push(`${end}: E missed the table`);
    else await lab.step(1, () => ({ keys: ['escape'] }));
    await lab.step(15);
    if (canary) G.arena.obstacles.pop();
  }
  leaveRoom();
  recordTrial('weak', 'crypt', 100, true, TRIAL.gauntlet.waves, 20);
  const door = outsideOf('library'), facing = door.facing + Math.PI;
  await stand(lab, [door.x, door.z], facing);
  faceCamera(facing);
  settleCamera(G.player.pos);
  await lab.step(8);
  const mark = hollisHandInMark()!.label;
  if (!mark.shown || !mark.slot) problems.push('no reward sign at the library');
  moments.push(await lab.screen('reward-library'));
  // Sweep the camera in both directions, taking the door through each edge and back.
  for (const side of [-1, 1]) {
    let hidden = false;
    for (let i = 0; i <= 60; i++) {
      const shift = side * i / 3;
      const focus = new Vec3(door.x + Math.cos(facing) * shift, 0, door.z - Math.sin(facing) * shift);
      settleCamera(focus);
      updateCamera(0, focus, G.player.model.height, G.player.pos.y);
      updateFloaters(0);
      if (!mark.shown) hidden = true;
      else if (mark.box.x < 1 || mark.box.x + mark.box.w > innerWidth - 1) {
        problems.push('reward sign pinned to screen edge');
        break;
      }
    }
    if (!hidden || mark.shown) problems.push('offscreen library sign stayed visible');
    settleCamera(G.player.pos);
    await lab.step(3);
    if (!mark.shown) problems.push('library sign failed to return');
  }
  enterRoom('library');
  await lab.step(20);
  if (mark.shown || !hollisHandInTalkMark()?.label.shown) problems.push('wrong reward sign inside library');
  moments.push(await lab.screen('reward-hollis'));
  return { text: lines.join('\n'), problems, moments };
}
