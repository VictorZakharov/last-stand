// Shared entry for checks that need a real practice run, including the quest tracker and ale boost.
import { G } from '../../../src/state';
import { backToWarTable } from '../../../src/game/rooms';
import { villageCardOf } from '../../../src/ui/villageCard';
import { HOUSE_OBJECTS } from '../../../src/data/houses';
import { Vec3 } from './sceneApi.ts';
import type { Lab, Pictured, Report } from './lab';
import { untilInRealTime } from './villageWaits';

/** The preview on a real reload, before any lab placement can hide a bad village start. */
export async function checkTableSpawn(lab: Lab, canary: boolean): Promise<Report> {
  const moments: Pictured[] = [], problems: string[] = [], lines: string[] = [];
  const table = HOUSE_OBJECTS.find(o => o.id === 'warTable')!;
  const inspect = (where: string): void => {
    const distance = Math.hypot(G.player.pos.x - table.stand[0], G.player.pos.z - table.stand[1]);
    const hero = new Vec3(G.player.pos.x, 1, G.player.pos.z).project(G.camera);
    lines.push(
      `${where}: ${G.arena.room}, ${distance.toFixed(2)} m from stand, hero at ${hero.x.toFixed(2)}, ` +
      `${hero.y.toFixed(2)}`
    );
    if (
      G.arena.room !== 'records' ||
      !(distance < 0.25 && Math.abs(hero.x) < 0.7 && Math.abs(hero.y) < 0.7 && Math.abs(hero.z) <= 1)
    )
      problems.push(`${where}: preview opened away from the War Table`);
  };
  await lab.step(1);
  if (canary) G.player.pos.x += 12;
  inspect('first frame');
  for (const view of ['top', 'third', 'first'] as const) {
    await lab.useView(view);
    await lab.step(12);
    if (view === 'top') inspect('settled');
    moments.push(await lab.screen(`homestead-table-${view}`));
  }
  return { text: lines.join('\n'), problems, moments };
}

/** Stand at the table as after a run, open it with E and choose Custom Battle. */
export async function openCustomBattle(lab: Lab): Promise<void> {
  backToWarTable(G.player.slot);
  // Room meshes and their workers advance on the browser clock, independently
  // of the stepped simulation. Let those tasks run even on a cold boot.
  if (!await untilInRealTime(lab, () => G.arena.room === 'records', 1800)) {
    throw new Error('The Homestead never opened in ' + G.mode + ' (room ' + G.arena.room + ')');
  }
  await lab.step(15);
  await lab.step(1, () => ({ keys: ['e'] }));
  await lab.until(() => villageCardOf()?.use === 'warTable', 90, 'E never opened the War Table');
  await lab.step(16);
  await lab.clickOn(document.querySelector('.war-mode[data-m="custom"]')!);
  await lab.step(18);
}
