// Use the live route, dog and visitor. The only clock jump is before
// either sets out. Measure the hand attached to the visible body.
import { heldHour, holdHour } from '../../../src/game/clock';
import { animalsNow, holdAnimalsHome } from '../../../src/game/villageAnimals';
import { showOverlays, showPanels } from '../../../src/core/renderer';
import { G } from '../../../src/state';
import { dogHead, LANE, MEET, settled } from '../../../src/world/dogGreeting';
import { householdStudy } from '../../../src/world/neighbourDay';
import type { Neighbour } from '../../../src/world/neighbourModel';
import { tileOf } from './hallGlow';
import type { Visits } from './households';
import type { Lab, Pictured, Report } from './lab';
import { placeAt } from './roomsEntered';
import { Vec3 } from './sceneApi';
import { toVillage } from './village';
import { countedFrame } from './villageHallCull';

/** Check the dog’s approach, seated contact and release on the live village lane. */
export async function visitDog(lab: Lab, options: Visits): Promise<Report> {
  const saved = heldHour(), moments: Pictured[] = [], problems: string[] = [], notes: string[] = [];
  const hero = lab.model.root, shown = hero.visible;
  try {
    await toVillage(lab);
    holdHour(12);
    householdStudy.hour = 12;
    const clock = window.__labClock;
    for (const name of options.sheepdog!) {
      const start = clock.realNow();
      const at = name === 'nessa' ? 26 : 876;
      const find = () => G.arena.shownGroup().children.find(n => n.visible && n.name === 'resident ' + name);
      const dog = () => animalsNow().find(a => a.animal.kind === 'dog');
      placeAt([6.9, 1.6], Math.PI);
      householdStudy.at = at - 11.1;
      await lab.step(2);
      while (!find() || !dog()) {
        if (clock.realNow() - start > 22000) throw new Error('missing ' + name + ' or sheepdog');
        await clock.realFrame();
        await lab.step(1);
      }
      const a = dog()!;
      holdAnimalsHome(true);
      holdAnimalsHome(false);
      let closest = Infinity, approach = false, sit = false, touch = 0, worst = 0, before = false, release = false;
      const p = new Vec3(), crown = new Vec3(), last = new Vec3();
      let fastest = 0, fastestAt = 0;
      for (let k = -660; k < 504; k++) {
        const t = k / 60;
        if (options.canary && k === 345) placeAt([MEET.x, MEET.z], Math.PI);
        householdStudy.at = at + t;
        await lab.step(1);
        const root = find();
        if (!root) throw new Error(name + ' vanished on the lane at ' + t);
        const body = root.userData.resident as Neighbour, head = dogHead();
        const remaining = Math.hypot(a.x - MEET.x, a.z - MEET.z);
        closest = Math.min(closest, remaining);
        if (a.bout === 'neighbour' && a.speed > 0.3) approach = true;
        if (settled(a)) sit = true;
        body.right.vis.getWorldPosition(p);
        if (k > 0 && last.distanceTo(p) > fastest) {
          fastest = last.distanceTo(p);
          fastestAt = t;
        }
        last.copy(p);
        if (!sit && root.userData.chore === 'scratch') before = true;
        if (t >= 1.95 && t < 5.7 && head && a.pose.stroke && a.pose.stroke.touch > 0.98 && root.userData.chore ===
          'scratch') {
          head.localToWorld(crown.set(0, 0.085, 0.018));
          body.right.vis.localToWorld(p.set(0, -0.082, 0.019));
          touch++;
          worst = Math.max(worst, crown.distanceTo(p));
        }
        if (t > 6.5 && t < 7 && !head && root.userData.chore === 'rest' && !body.affection) release = true;
        if (options.film ? k < -60 || k % 3 : ![-330, 0, 126, 270, 410].includes(k)) continue;
        const label = name + '-' + String(Math.floor((k + (options.film ? 60 : 660)) / 3)).padStart(4, '0');
        const camera = G.camera, pos = camera.position.clone(), q = camera.quaternion.clone(), fov = camera.fov;
        try {
          hero.visible = false;
          showOverlays(false);
          showPanels(false);
          const at = new Vec3((LANE.x + MEET.x) / 2, root.position.y + 0.78, (LANE.z + MEET.z) / 2);
          camera.position.copy(at).add(new Vec3(-1.52, 0.41, 1.98));
          camera.fov = 40;
          camera.updateProjectionMatrix();
          camera.lookAt(at);
          camera.updateMatrixWorld(true);
          const { canvas } = countedFrame(lab);
          moments.push({ label, tiles: [tileOf(label, canvas, options.film ? 0.87 : undefined)], notes: [] });
        } finally {
          camera.position.copy(pos);
          camera.quaternion.copy(q);
          camera.fov = fov;
          camera.updateProjectionMatrix();
          camera.updateMatrixWorld(true);
          hero.visible = shown;
          showPanels(true);
          showOverlays(true);
        }
      }
      const result = name + ' approach ' + approach + ', closest ' + closest.toFixed(3) + ', sat ' + sit +
        ', contact ' + touch + ' frames, palm to crown centre ' + worst.toFixed(3) +
        ', wrist step ' + fastest.toFixed(3) + ' at ' + fastestAt.toFixed(2) + ', early ' + before +
        (options.canary ? ', interrupted ' + release : '') + ', end ' + a.bout;
      notes.push(result);
      if (!approach || !sit || touch < 215 || worst > 0.06 || fastest > 0.06 || before || options.canary && !release)
        problems.push(result);
    }
    return { text: notes.join('\n'), problems, moments };
  } finally {
    holdHour(saved);
    householdStudy.at = undefined;
    householdStudy.hour = undefined;
  }
}
