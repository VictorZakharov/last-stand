// Each tenant has to leave its own perch, travel with a moving shoulder and get back to that same perch.
// The film state follows a different tenant per class. All four are checked either way.
import { stageCamera } from '../../../../src/core/renderer';
import { birds, type Pavilion } from '../../../../src/furniture/data/joinery';
import { Raycaster, Vec3, type Node } from '../../../../src/engine/api/index.ts';
import { writeHome } from '../../../../src/game/rooms';
import { goUse, villageObject } from '../../../../src/game/village';
import { G } from '../../../../src/state';
import { furnitureNode } from '../../../../src/furniture/world/furniture';
import { standAt } from '../decorStand';
import { isShown } from '../geometry';
import { everyFrame, furnitureState, inHome, pictures, pieceHidden, waitCards } from '../furniture/uiFurnitureKit';
import { middleOf, type Lab } from '../lab';
import type { Steps } from '../uiKit';

const spot = { x: .05, z: 6.75, turn: 0 };
const at = (x: number, y: number, z: number) => new Vec3(spot.x + x, y, spot.z + z);
const shot = async (lab: Lab, name: string) => {
  pictures.push(await lab.screenNow(name, [], { x: 0, y: 0, width: innerWidth, height: innerHeight }));
};

function gap(foot: Node) {
  const p = foot.getWorldPosition(new Vec3());
  const ray = new Raycaster(p.clone().setY(p.y + .07), new Vec3(0, -1, 0), 0, .18);
  ray.layers.enableAll();
  const surface = ray.intersectObject(G.player.obj, true).find(hit => isShown(hit.object));
  if (!surface) throw new Error('Foot missed the shoulder');
  return Math.round(1000 * (p.y - surface.point.y));
}

async function visit(lab: Lab, id: Pavilion, film: boolean, lines: string[]) {
  stageCamera(null, true);
  writeHome({ [id]: spot });
  const cage = furnitureNode(id), hero = G.player;
  const feet = cage.getObjectByName(id === 'aviary' ? 'Dove feet' : 'Perched feet')!;
  const perch = feet.parent, object = villageObject(id)!;
  await standAt(lab, ...object.stand, Math.PI, 'top');
  const start = feet.getWorldPosition(new Vec3());
  const aim = at(0, 1.21, 0);
  await lab.step(5, () => ({ aim }));
  const joint = hero.model.joints!.shoulderL;
  let high = 0, far = 0, travel = 0;
  const first = hero.pos.clone();
  // In the film linger on the opened claws before the player walks away.
  const hold = film ? 42 : 0;
  for (let frame = 0; frame < 126 + hold; frame++) {
    if (frame === 6) await lab.step(1, () => ({ aim, keys: ['e'] }));
    if (frame === 50 + hold) hero.walkTo = at(.58, 0, 1.35);
    if (frame === 79 + hold) goUse(object);
    const follow = feet.getWorldPosition(new Vec3());
    const zoom = film ? Math.sin(Math.PI * Math.max(0, Math.min(1, (frame - 38) / 54))) ** 2 : 0;
    const height = id === 'blueTit' ? .063 : .105;
    const offset = new Vec3(-1.33, .31, -.29).lerp(new Vec3(-.43, .1, -.29), zoom);
    stageCamera({ pos: follow.clone().add(offset), near: .04,
      look: follow.add(new Vec3(0, height * (1 - zoom) + .018 * zoom, 0)), fov: 32 - 17 * zoom }, true);
    const close = !film && (frame === 47 || frame === 48);
    if (close) {
      const look = feet.getWorldPosition(new Vec3());
      const offset = frame === 47 ? new Vec3(-.34, .079, -.23) : new Vec3(-.08, .057, -.39);
      stageCamera({ pos: look.clone().add(offset), look, fov: 15, near: .04 }, true);
    }
    await lab.step(3, () => ({ aim }));
    const pos = feet.getWorldPosition(new Vec3());
    if (frame === 47 || frame === 65 + hold) {
      const ankles = ['Inner foot', 'Outer foot'].map(name => feet.getObjectByName(name)!);
      const heights = ankles.map(gap);
      lines.push(`${id} ${frame}: ankle heights (mm) ${heights}`);
      // The fur tufts and raised embroidery sit above the cloth.
      if (heights.some(mm => mm > 13 || mm < -12)) throw new Error('Shoulder contact: ' + lines.at(-1));
      for (const foot of ankles) {
        if (foot.getObjectByName('Fore toes')!.rotation.z > -1 || foot.getObjectByName('Hind toes')!.rotation.z < 1) {
          throw new Error(id + ' is still gripping a branch');
        }
      }
    }
    high = Math.max(high, pos.y);
    if (frame >= 46 && frame < 77 + hold) {
      far = Math.max(far, pos.distanceTo(joint.getWorldPosition(new Vec3())));
      travel = Math.max(travel, first.distanceTo(hero.pos));
    }
    if (film || close || [23, 46, 65, 96, 125].includes(frame)) {
      await shot(lab, `flight-${G.profile.classId}-${id}-${String(frame).padStart(3, '0')}`);
    }
  }
  lines.push(`${id}: high ${high.toFixed(2)}, shoulder gap ${far.toFixed(3)}, walked ${travel.toFixed(2)}`);
  if (feet.getObjectByName('Fore toes')!.rotation.z || feet.getObjectByName('Hind toes')!.rotation.z ||
    high < 1.49 || far > .159 || travel < .3 || feet.parent !== perch ||
    feet.getWorldPosition(new Vec3()).distanceTo(start) > .16) throw new Error('Missed flight: ' + lines.at(-1));
}

/** Follow the lantern as it leaves its perch. */
export async function lantern(lab: Lab, film: boolean) {
  stageCamera(null, true);
  writeHome({ lantern: spot });
  await standAt(lab, spot.x, spot.z + 1.78, Math.PI);
  const lamp = furnitureNode('lantern'), hinge = lamp.getObjectByName('Lantern hinge')!;
  // The batcher can leave the joint alive while absorbing its light into the base.
  const insect = lamp.getObjectByName('Firefly')!.children[0];
  if (!insect) throw new Error('Firefly geometry left behind in lantern');
  const centre = at(0, 1, 0);
  let range = 0, open = 0;
  for (let i = 0; i < 178; i++) {
    if (i === 5 || i === 98) goUse(villageObject('lantern')!);
    const wide = Math.sin(i / 178 * Math.PI) ** 2;
    stageCamera({ pos: at(-1.63 - wide * 2, 1.57 + wide, .9 + wide * 1.36),
      look: at(0, 1.13, .14 + wide * .4), fov: 46 }, true);
    await lab.step(3);
    range = Math.max(range, insect.getWorldPosition(new Vec3()).distanceTo(centre));
    open = Math.min(open, hinge.rotation.x);
    if (film || [27, 89, 177].includes(i)) await shot(lab, 'flight-lantern-' + String(i).padStart(3, '0'));
  }
  if (open > -1 || range < .68 || hinge.rotation.x || insect.getWorldPosition(new Vec3()).distanceTo(centre) > .4) {
    throw new Error(`Lantern missed its release or return: ${open}, ${range}`);
  }
}

/** Build UI steps for moving furniture in the specified order. */
export function flights({ film, order }: { film: boolean; order: number }): Steps {
  return furnitureState({
    order, screen: '800x450@1',
    async run(lab, found) {
      const next = document.querySelector<HTMLElement>('#decor-buy .db-next')!;
      for (
        let i = 0;
        i < 4 && !document.querySelector('.db-card .db-action') && !next.classList.contains('hidden');
        i++
      ) {
        await lab.clickOn(next);
        await waitCards(lab);
      }
      const mark = document.querySelector('.db-card .db-action');
      if (mark) {
        await lab.mouseTo(middleOf(mark));
        await lab.step(8);
      }
      await shot(lab, 'flight-shop');
      const dismiss = everyFrame(lab, () =>
        document.querySelector<HTMLButtonElement>('#perf-ask.asking .pa-later')?.click()
      );
      try {
        await inHome(lab, async () => {
          for (const id of birds) {
            const lead = id === 'barnOwl' ? 'warrior' : id === 'blueTit' ? 'mage' : 'ranger';
            await visit(lab, id, film && G.profile.classId === lead, found.lines);
          }
          if (!film) await lantern(lab, false);
        });
      } finally { dismiss(); }
    },
    canary: pieceHidden('missing tenant', 'aviary'),
  });
}
const STATE: Steps = flights({
  order: 223,
  film: false,
});
export default STATE;
