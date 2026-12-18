// `lab ui`'s `curioSpot` state (`../uiKit.ts` `Steps`): a display spot's card, in the hero's house (`../uiScreens.ts`).
import { closeCurioSpotState, CURIO_SPOT, openCurioSpotState, SCREEN_CANARY, screenShown } from '../uiScreens';
import { caught } from '../uiKit';
import type { Steps } from '../uiKit';
import type { Pictured } from '../lab';
import { standAt } from '../decorStand';
import { G } from '../../../../src/state';
import { showSpotAt, curioSpotShown } from '../../../../src/ui/screens/curioSpot/curioSpot';
import { homeDecor } from '../../../../src/world/homeDecor';
import { keepArrangement } from '../../../../src/loot/decor';
import { saveProfile } from '../../../../src/loot/profile';
import { writeHome } from '../../../../src/game/rooms';
import { HOUSE_OBJECTS } from '../../../../src/data/houses';
import { boundsOf, Raycaster, Vec3 } from '../../../../src/engine/api/index.ts';
import { furnitureNode } from '../../../../src/furniture/world/furniture';

const pictures: Pictured[] = [];

const STATE: Steps = {
  order: 243,
  open: openCurioSpotState,
  close: closeCurioSpotState,
  async check(canary, lab) {
    pictures.length = 0;
    const found = await screenShown('curioSpot', CURIO_SPOT, canary, lab);
    if (canary || found.problems.length) return found;
    const { decorShown, decor } = G.profile;
    const posy = HOUSE_OBJECTS.find(o => o.id === 'curioSpot-top-posyTable')!;
    if (!posy.away?.()) found.problems.push('Absent Posy table offered a display');
    try {
      G.profile.decor = ['owl', 'bell'];
      keepArrangement(G.profile, new Map([['loft-chest', 'owl'], ['top-posyTable', 'bell']]));
      await lab.press('Escape');
      await lab.step(8);
      writeHome({
        blanket: { x: 1.72, z: -3, loft: true, turn: 6 },
        apothecary: { x: .56, z: -3, loft: true, turn: 0 },
        posyTable: { x: 2.48, z: -1.93, loft: true, turn: 1, top: 2 },
      });
      await standAt(lab, 1.72, -2.13, Math.PI, undefined, 2.4);
      await lab.step(1, () => ({ keys: ['e'] }));
      await lab.step(5);
      if (!curioSpotShown()) throw new Error('No inspection at the loft chest');
      showSpotAt('loft-chest');
      await lab.step(80);
      if (curioSpotShown() !== 'loft-chest') throw new Error('Owl inspection closed');
      const owl = homeDecor().find(p => p.shown && p.spot === 'loft-chest')!;
      const eye = G.camera.position, target = boundsOf(owl.piece).getCenter(new Vec3());
      const ray = new Raycaster(eye, target.clone().sub(eye).normalize()).ray;
      const hit = ray.intersectBox(boundsOf(furnitureNode('apothecary')), new Vec3());
      if (hit && hit.distanceTo(eye) < eye.distanceTo(target)) found.problems.push('Cabinet blocked the owl');
      const draw = lab.drawing;
      lab.drawing = true;
      try {
        const images = document.querySelectorAll<HTMLImageElement>('#curio-spot img[data-curio]');
        for (let i = 0; i < 90 && [...images].some(img => !img.naturalWidth); i++) {
          await lab.step(2);
          await window.__labClock.realFrame();
        }
        await lab.step(3);
      } finally { lab.drawing = draw; }
      pictures.push(await lab.screen('loft-owl'));
      showSpotAt('top-posyTable');
      await lab.step(80);
      if (curioSpotShown() !== 'top-posyTable') throw new Error('Table inspection closed');
      const bell = homeDecor().find(p => p.shown && p.spot === 'top-posyTable');
      if (!bell?.piece.visible || posy.away?.() || posy.floor !== 2.4 ||
          bell.piece.position.distanceTo(new Vec3(2.48, 3.01, -1.93)) > .001 ||
          furnitureNode('posyTable').children.some(c => c.visible && c.userData.tabletop)) {
        found.problems.push('Curio or action missed the loft tabletop');
      }
      pictures.push(await lab.screen('loft-table'));
    } finally {
      Object.assign(G.profile, { decorShown, decor });
      saveProfile(G.profile);
      writeHome();
    }
    return found;
  },
  async pictures() { return pictures; },
  canary: caught(SCREEN_CANARY),
};
export default STATE;
