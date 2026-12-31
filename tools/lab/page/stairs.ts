// A planted foot on the landing says nothing about the legs on the intervening steps.
import type { Lab, Pictured, Report } from './lab';
import { setTunes } from './tunes';
import { Vec3 } from './sceneApi.ts';
import { stand, viewAs } from './houses';
import { toVillage } from './village';
import { G } from '../../../src/state';
import { faceCamera, settleCamera } from '../../../src/core/renderer';
import { CRACK, CRACK_OUT, STAIR } from '../../../src/data/sunkenTrials';
import { TERRACE } from '../../../src/data/village';
import { LOFT } from '../../../src/data/houses/home';
import { enterRoom } from '../../../src/game/rooms';
import { openRuinsForPage } from '../../../src/game/trialsQuest';
import { setAloft } from '../../../src/world/ground';
import { measureBody, ROM } from '../../../src/entities/models/anatomy';
import { HallContact } from './hallContact';

/** Movement setup for checking foot contact on stairs. */
export interface StairOptions { pictures: boolean; canary: boolean; script: boolean }

/** Walk along z. Read the final skeleton in world space, after both the body and legs have moved. */
export async function walkStairs(lab: Lab, options: StairOptions): Promise<Report> {
  if (options.script) {
    // LegIK selects its solver at construction, before setup applies ordinary fixture tunes.
    setTunes({ 'legsRust.on': [0] });
    await lab.setup();
  }
  await toVillage(lab);
  openRuinsForPage();
  await viewAs(lab, 'third');
  const lines: string[] = [], problems: string[] = [], moments: Pictured[] = [];
  const j = lab.joints;
  const walk = async (name: string, x: number, top: number, bottom: number, height: number, down: boolean) => {
    const from = down ? top : bottom, to = down ? bottom : top;
    const dir = Math.sign(to - from), facing = dir < 0 ? Math.PI : 0;
    if (name === 'loft') setAloft(down);
    await stand(lab, [x, from], facing);
    faceCamera(facing);
    settleCamera(G.player.pos);
    const start = G.player.obj.position.y;
    const label = name + (down ? '-down' : '-up');
    const contact = name === 'hall' && !down ? new HallContact() : null;
    let knee = -Infinity, ankle = -Infinity, rear = -Infinity, closest = Infinity, f = 0;
    let settled = 0, extension = 0, highKnees = 0;
    // Include the approach, ten steps at three per second and the stop.
    for (; f < 360 && settled < 30; f++) {
      if (settled || (to - G.player.pos.z) * dir <= 0.12) settled++;
      await lab.step(1, () => ({ keys: settled ? [] : ['w'] }));
      j.root.updateWorldMatrix(true, true);
      contact?.read(j, G.player.pos.z, options.canary);
      const angles = measureBody(j);
      extension = Math.min(extension, angles['hipL.flexion'], angles['hipR.flexion']);
      let raised = false;
      for (const side of ['L', 'R'] as const) {
        const hip = j[`thigh${side}`].getWorldPosition(new Vec3());
        const k = j[`knee${side}`].getWorldPosition(new Vec3());
        const a = j[`ankle${side}`].getWorldPosition(new Vec3());
        if (options.canary && f === 25 && side === 'L') a.copy(hip);
        knee = Math.max(knee, k.y - hip.y);
        if (k.y > hip.y - 0.1) raised = true;
        ankle = Math.max(ankle, a.y - hip.y);
        if ((a.z - hip.z) * dir < -0.1) rear = Math.max(rear, a.y - hip.y);
        closest = Math.min(closest, hip.distanceTo(a));
      }
      if (raised) highKnees++;
      const pictured = down ? [24, 36, 48, 60].includes(f) : f >= 8 && f % 3 === 0 && !settled;
      if (options.pictures && name === 'hall' && pictured) {
        // Look over the parapet from the foot of the stairs. Keep the treads, risers and
        // surroundings in both views, following the same route independently of the hip pose.
        const at = new Vec3(x, G.player.obj.position.y + 0.88, G.player.pos.z);
        const frame = { at, facing: facing - 0.24 * dir };
        const side = lab.picture(`${label}-${f}`, ['left'], [], {
          ...frame, distance: 4.5, aboveGround: at.y + 1.65,
        });
        side.tiles.push(...lab.capture(['leftHigh'], { ...frame, distance: 3.15 }));
        moments.push(side);
      }
    }
    const rise = (G.player.obj.position.y - start) * (down ? -1 : 1);
    if (contact) {
      lines.push(contact.summary());
      problems.push(...contact.check(options.canary));
    }
    lines.push(`${label}: ${f} frames, ${rise.toFixed(2)} m, least distance below hip (m): knee ${(-knee).toFixed(2)}, `
      + `ankle ${(-ankle).toFixed(2)}, trailing ankle ${(-rear).toFixed(2)}, shortest leg ${closest.toFixed(2)}, `
      + `${highKnees} frames with a knee within 10 cm of hip height`);
    if (!(Math.abs(rise - height) < 0.1 && settled === 30)) problems.push(label + ' missed landing');
    if (![knee, ankle, rear, closest, extension].every(Number.isFinite)) problems.push(label + ' incomplete stride');
    if (extension < ROM['hip.flexion'][0] - 5) problems.push(`${label} hip flexion ${extension.toFixed(1)} degrees`);
    // The knee can come level with the hip on a high step. The heel must stay well below it,
    // particularly on descent, and the shin should never fold right back against the thigh.
    const folded = ankle > -0.25 || (down && rear > -0.32) || knee > 0.05 || closest < 0.35;
    if (folded !== options.canary) problems.push(label + (options.canary ? ' missed folded leg' : ' folded into body'));
  };
  for (const down of [true, false]) {
    await walk('sunken', CRACK.x, CRACK.z + CRACK_OUT, CRACK.z - STAIR.steps * STAIR.tread - 0.48,
      STAIR.steps * STAIR.rise, down);
    await walk('hall', TERRACE.x, TERRACE.front - 1, TERRACE.stairFoot + 1, TERRACE.high, down);
  }
  enterRoom('home');
  await lab.until(() => G.arena.room === 'home', 600, 'Homestead never opened');
  for (const down of [false, true]) {
    await walk('loft', (LOFT.stair.x0 + LOFT.stair.x1) / 2, LOFT.front - 0.6, LOFT.stair.foot + 0.9, LOFT.top, down);
  }
  return { text: lines.join('\n'), problems, moments };
}
