import { input } from '../../../src/core/input';
import { roadX } from '../../../src/data/wagon';
import { G } from '../../../src/state';
import { standAt } from './decorStand';
import type { Lab, Pictured, Report } from './lab';

/** Exercise both mouse buttons well outside the arena's origin, on the public road. */
export async function wagonCombat(lab: Lab, canary = false): Promise<Report> {
  const hero = G.player;
  if (hero.cls.id !== 'mage' || G.arena.room !== 'wagon') throw Error('Use wagon --combat --class mage');
  await standAt(lab, roadX(130), 130, Math.PI, 'top');
  if (!hero.armed || document.body.classList.contains('unarmed')) throw Error('Road combat disabled');
  const spell = hero.skillAt('mouse0')?.def.name;
  if (!spell) throw Error('No spell bound to left click');
  const aim = hero.pos.clone();
  aim.z -= 3;
  const ndc = aim.clone().project(G.camera);
  const at = { x: (1 + ndc.x) * innerWidth / 2, y: (1 - ndc.y) * innerHeight / 2 };
  const moments: Pictured[] = [];
  await lab.step(1, () => ({ aim, m0: true, overUI: true }));
  if (hero.casting || hero.channel || hero.walkTo) throw Error('A UI press reached the road');
  await lab.step(1, () => ({ aim }));
  await lab.mouseDown(at);
  const pressed = input.mouse.left && input.pressed.has('mouse0') && !input.mouse.overUI;
  await lab.mouseUp(at);
  if (!pressed) throw Error('The road swallowed the left click');

  let travel = 0;
  for (let i = 0; i < 150 && travel < 20; i++) {
    await lab.step(1, () => ({ aim }));
    for (const p of G.projectiles) {
      if (!p.alive || p.hostile || p.by !== hero) continue;
      if (canary && Math.abs(p.pos.z) > 28) {
        p.kill();
        continue;
      }
      travel = Math.max(travel, p.pos.distanceTo(hero.pos));
    }
    if (!moments.length && travel > 3) moments.push(await lab.screenNow(spell));
  }
  if (travel < 20 || hero.walkTo) throw Error('Left click sent ' + spell + ' only ' + travel.toFixed(2) + ' m');
  await lab.mouseDown(at, 'right');
  try {
    if (!input.mouse.right || input.mouse.overUIRight) throw Error('The road swallowed the right click');
    await lab.step(105, () => ({ aim, m2: true }));
    const channel = G.player.channel;
    const reach = (channel?.state as { reach?: number } | undefined)?.reach ?? 0;
    if (channel?.skill.def.impl !== 'voidLance' || reach < 16.99) throw Error('Void Lance reached ' + reach + ' m');
    moments.push(await lab.screenNow('Void Lance'));
    const text = 'Road. ' + spell + ' ≥ ' + travel.toFixed(1) + ' m, Void Lance ' + reach + ' m.';
    return { text, problems: [], moments };
  } finally {
    await lab.mouseUp(at, 'right');
    await lab.step(1);
  }
}
