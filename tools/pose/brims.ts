// Isolate the four ranger hats in neutral light. The village version of this
// inspection also checks the batched player model under the outdoor lights.
import { Vec3, type World } from '../../src/engine/api/index.ts';
import { RARITIES } from '../../src/data/items';
import { readyFace } from '../../src/core/textures';
import { heroDetail } from '../../src/entities/models/detail';
import { headFor, readyHead } from '../../src/entities/models/head';
import { buildRanger } from '../../src/entities/models/ranger';

/** Four seconds for each cut, from the low angle at which daylight showed under the crown. */
export async function brimStudy(scene: World) {
  const spec = headFor('ranger');
  await Promise.all([readyHead(spec, heroDetail()), readyFace(spec.who)]);
  const model = buildRanger();
  scene.add(model.root);
  const cap = model.root.getObjectByName('cap');
  if (!cap) throw new Error('Missing cap');
  const focus = new Vec3();
  const cuts = ['scout', 'bycocket', 'rider', 'warden'];
  let selected = -1;
  return {
    focus, steps: cuts.map((step, i) => ({ step, at: i * 4 })),
    pose(t: number) {
      const i = Math.min(cuts.length - 1, Math.floor(t / 4));
      if (selected === i) return;
      selected = i;
      // Set down the quiver so the fletching cannot hide the rear quarter.
      model.setGear!({ helm: true, chest: true, hands: true, weapon: null, offWeapon: null, shield: false, unseen: true,
        twoHanded: false, rarity: { head: RARITIES[2 * i].id } });
      if (!cap.visible) throw new Error('Ranger lost ' + cuts[i]);
      cap.getWorldPosition(focus);
      focus.y += 0.096;
    },
    read: () => ['Last cut in view ' + cuts[selected]],
  };
}
