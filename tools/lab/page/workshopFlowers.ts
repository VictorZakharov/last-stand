import { showOverlays, showPanels } from '../../../src/core/renderer';
import { HOMES, STREETS } from '../../../src/data/households';
import { fistAxisLocal } from '../../../src/entities/models/hands';
import { heldHour, holdHour } from '../../../src/game/clock';
import { G } from '../../../src/state';
import { day, householdStudy } from '../../../src/world/neighbourDay';
import type { Neighbour } from '../../../src/world/neighbourModel';
import { tileOf } from './hallGlow';
import type { Visits } from './households';
import type { Lab, Pictured, Report } from './lab';
import { goInto, placeAt } from './roomsEntered';
import { Vec3 } from './sceneApi.ts';
import { toVillage } from './village';
import { countedFrame } from './villageHallCull';

/** Check the grips, water stream and cut stems through the whole plant routine. */
export async function flowers(lab: Lab, options: Visits): Promise<Report> {
  const moments: Pictured[] = [], lines: string[] = [], problems: string[] = [];
  const hour = heldHour(), old = { ...householdStudy }, clock = window.__labClock;
  await toVillage(lab);
  holdHour(12);
  householdStudy.hour = 12;
  let caught = false;
  try {
    for (const home of STREETS) {
      if (options.scenes && !options.scenes.includes(home)) continue;
      await goInto(lab, home);
      placeAt([-0.4, 0.97], Math.PI);
      await lab.step(2);
      const group = G.arena.shownGroup();
      for (const [member, name] of HOMES[home].entries()) {
        let start = 0;
        while (start < 1360 && day(home, member, start, home)?.task !== 'water') start++;
        if (start >= 1360) throw new Error(name + ' has no gardening round');
        const find = () => group.children.find(n => n.visible && n.name === 'resident ' + name);
        householdStudy.at = start;
        await lab.step(3);
        const begin = clock.realNow();
        while (!find()) {
          if (clock.realNow() - begin > 18000) throw new Error('No ' + name);
          await clock.realFrame();
          await lab.step(3);
        }
        const pot = group.getObjectByName('workshop flowers')!;
        const stream = pot.getObjectByName('watering stream')!;
        const first = pot.getObjectByName('first flower')!, second = pot.getObjectByName('second flower')!;
        const root = find()!, body = root.userData.resident as Neighbour;
        let wristAt = 0, wrist = 1, poured = 0, cut = 0, worst = 0, worstTime = 0, radius = 0;
        const camera = G.camera, fov = camera.fov, hero = G.player.obj, original = hero.visible;
        const pos = camera.position.clone(), q = camera.quaternion.clone();
        const child = root.scale.x < 0.8;
        const timed = [1, 1.2, 2, 2.5, 3, 3.8, 5, 5.4, 6.05, 7, 9, 9.3, 10.65, 11.35, 12.25, 13.2, 14.8];
        const frames = options.film ? Array.from({ length: 300 }, (_, i) => i / 20) : timed;
        try {
          for (const t of frames) {
            householdStudy.at = start + t;
            await lab.step(options.film ? 3 : 18);
            const trim = t >= 8;
            if (find() !== root || root.userData.chore !== (trim ? 'trim' : 'water')) throw new Error(name
              + ' wrong action at ' + t);
            const tool = pot.getObjectByName(trim ? 'flower shears' : 'watering can')!;
            const hand = trim ? body.left : body.right;
            if (t >= 1 && t <= 7 || t >= 9 && t <= 14) {
              const grip = hand.vis.localToWorld(fistAxisLocal(hand, 0.016 / root.scale.x, new Vec3()));
              const joint = (trim ? body.j.handL : body.j.handR).getWorldPosition(new Vec3());
              const elbow = (trim ? body.j.elbowL : body.j.elbowR).getWorldPosition(new Vec3());
              const forearm = joint.clone().sub(elbow).normalize();
              const alignment = forearm.dot(grip.clone().sub(joint).normalize());
              if (alignment < wrist) {
                wristAt = t;
                wrist = alignment;
              }
              const gap = grip.distanceTo(tool.getWorldPosition(new Vec3()));
              if (gap > worst) {
                worst = gap;
                worstTime = t;
              }
            }
            const reaches = () => stream.visible && Math.abs(stream.position.y - stream.scale.y / 2 - 0.972) < 0.004;
            if (t >= 3 && t <= 5.35) {
              if (!reaches()) throw new Error('Missing stream for ' + name);
              radius = Math.max(radius, Math.hypot(stream.position.x - 0.054, stream.position.z - 0.587));
              poured++;
              if (options.canary && !caught) {
                stream.visible = false;
                caught = !reaches();
                stream.visible = true;
              }
            }
            if (t >= 11.1 && t < 12.3 && first.position.y < 0.86 && second.position.y > 1) cut |= 1;
            if (t >= 12.75 && second.position.y < 0.86) cut |= 2;
            hero.visible = false;
            showPanels(false);
            showOverlays(false);
            const view = name + '-' + Math.round(t * 100);
            camera.fov = 38;
            camera.updateProjectionMatrix();
            camera.position.copy(pot.localToWorld(new Vec3(trim ? 0.212 : child ? -0.76 : -1.27,
              trim ? 1.91 : child ? 1.63 : 1.936, trim ? 0.813 : child ? 1.274 : 1.036)));
            camera.lookAt(pot.localToWorld(new Vec3(trim ? 0.037 : 0, trim ? 1.077 : child ? 1.061 : 1.345,
              trim ? 0.48 : 0.288)));
            camera.updateMatrixWorld(true);
            const { canvas } = countedFrame(lab);
            moments.push({ label: view, tiles: [tileOf(view, canvas, options.film ? 0.9 : undefined)], notes: [] });
          }
        } finally {
          hero.visible = original;
          showPanels(true);
          showOverlays(true);
          camera.fov = fov;
          camera.updateProjectionMatrix();
          camera.position.copy(pos);
          camera.quaternion.copy(q);
          camera.updateMatrixWorld(true);
        }
        const line = name + ' grip gap ' + worst.toFixed(3) + ' m at ' + worstTime + ' stream radius '
          + radius.toFixed(3)
          + ' m over ' + poured + ' frames, cuts ' + cut + ' wrist cosine ' + wrist.toFixed(2) + ' at ' + wristAt;
        lines.push(line);
        if (!poured || cut !== 3 || radius > 0.104 || wrist < 0 || worst > 0.025) problems.push(line);
      }
    }
    if (!lines.length || options.canary && !caught) problems.push('No flowers or missing stream went unnoticed');
    return { text: lines.join('\n'), problems, moments };
  } finally {
    Object.assign(householdStudy, old);
    householdStudy.at = old.at;
    householdStudy.hour = old.hour;
    holdHour(hour);
  }
}
