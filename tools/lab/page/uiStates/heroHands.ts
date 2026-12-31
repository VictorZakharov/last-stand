// The free hand of each hero at rest in selection, including the Ranger's string hand.
import { Vec3 } from '../../../../src/engine/api/index.ts';
import { focusHall, hallSlots } from '../../../../src/game/hall';
import { makeItem } from '../../../../src/loot/items';
import { handAtRest } from '../hands';
import type { Pictured } from '../lab';
import { closeHeroes, openHeroes } from '../uiHeroes';
import { asked, caught, type Steps } from '../uiKit';

const hands: Pictured[] = [];
const closeUps: Pictured[] = [];
const problems: string[] = [];
const twisted = { name: 'thumbnail turned in', what: 'the Ranger’s thumbnail faces into his hand' };
const STATE: Steps = {
  order: 66,
  whenNamed: true,
  screen: '1280x720@1',
  async open(lab) {
    hands.length = closeUps.length = problems.length = 0;
    await openHeroes(lab);
    for (const [i, { hero, profile, id }] of hallSlots().entries()) {
      if (!hero) throw new Error('Missing hero ' + id);
      focusHall(i, true);
      hero.due = Infinity;
      const { player } = hero;
      const gear = { ...profile.equipped };
      delete gear.offhand;
      delete gear.hands;
      if (id === 'warrior') gear.weapon = makeItem({ cls: player.cls, slot: 'weapon', base: 'Sword' });
      if (id === 'mage') gear.weapon = makeItem({ cls: player.cls, slot: 'weapon', base: 'Staff', school: 'arcane' });
      if (id === 'ranger') gear.weapon = makeItem({ cls: player.cls, slot: 'weapon', base: 'Hunting Bow' });
      player.recomputeStats(gear);
      await lab.step(60);
      const hand = player.model.hands?.[id === 'ranger' ? 'R' : 'L'];
      if (!hand || hero.cast || hand.holds) {
        problems.push(id + ' did not show a free hand');
        continue;
      }
      // The nail is on local +Z. In the palm frame it must face out on the thumb side.
      const [base, knuckle, tip] = hand.thumb.j;
      if (asked.canary && id === 'ranger') tip.rotateY(Math.PI);
      const nail = new Vec3(0, 0, 1)
        .applyQuaternion(tip.quaternion).applyQuaternion(knuckle.quaternion).applyQuaternion(base.quaternion);
      if (-hand.s * nail.x <= 0) problems.push(id + ' ' + twisted.name);
      for (const side of ['L', 'R'] as const) {
        const shown = player.model.hands![side];
        const at = shown.f[1].j[0].getWorldPosition(new Vec3());
        const tiles = lab.capture(['front', side === 'L' ? 'left' : 'right'], { at, distance: 0.56, facing: hero.facing });
        closeUps.push({ label: id + (shown === hand ? '-free' : '-grip'), tiles, notes: [] });
      }
      hands.push(await handAtRest(lab, hand, id));
    }
  },
  close: closeHeroes,
  check: () => ({ lines: hands.map(h => h.label), problems }),
  pictures: async () => [...hands, ...closeUps],
  canary: caught(twisted),
};
export default STATE;
