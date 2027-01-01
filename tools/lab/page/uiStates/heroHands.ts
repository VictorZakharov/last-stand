// The free hand of each hero at rest in selection, including the Ranger's string hand.
import { Vec3 } from '../../../../src/engine/api/index.ts';
import { focusHall, hallSlots, zoomHall } from '../../../../src/game/hall';
import { makeItem } from '../../../../src/loot/items';
import { G } from '../../../../src/state';
import { handAtRest } from '../hands';
import { heroFinest } from '../heroHeads';
import type { Lab, Pictured } from '../lab';
import { countsOf } from '../studio';
import { closeHeroes, openHeroes } from '../uiHeroes';
import { asked, caught, type Steps } from '../uiKit';

const hands: Pictured[] = [];
const closeUps: Pictured[] = [];
const detail: string[] = [];
const problems: string[] = [];
const twisted = { name: 'thumbnail turned in', what: 'the Ranger’s thumbnail faces into his hand' };
const hooked = { name: 'finger still hooked', what: 'the little finger stayed curled up at rest' };
const STATE: Steps = {
  order: 66,
  whenNamed: true,
  screen: '1280x720@1',
  open: lab => showHands(lab, false),
  close: closeHeroes,
  check: () => ({ lines: detail, problems }),
  pictures: async () => [...hands, ...closeUps],
  canary: caught(twisted, hooked),
};
export default STATE;

/** Capture the free and armed hands in the hall, optionally comparing smaller meshes. */
export async function showHands(lab: Lab, budget: boolean) {
  hands.length = closeUps.length = problems.length = detail.length = 0;
  await openHeroes(lab);
  for (const [i, { hero, profile, id }] of hallSlots().entries()) {
    if (!hero) throw new Error('Missing hero ' + id);
    focusHall(i, true);
    zoomHall(5);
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
    if (!budget && asked.canary && id === 'ranger') tip.rotateY(Math.PI);
    const nail = new Vec3(0, 0, 1)
      .applyQuaternion(tip.quaternion).applyQuaternion(knuckle.quaternion).applyQuaternion(base.quaternion);
    if (-hand.s * nail.x <= 0) problems.push(id + ' ' + twisted.name);
    if (!budget && asked.canary && id === 'ranger') hand.f[3].j[1].rotation.x = 1.4;
    for (const finger of hand.f) {
      // A hanging fingertip still points down along the palm, even on the little finger.
      const down = new Vec3(0, -1, 0);
      for (let j = finger.j.length - 1; j >= 0; j--) down.applyQuaternion(finger.j[j].quaternion);
      if (down.y >= 0) problems.push(id + ' ' + hooked.name);
    }
    // The dressed Ranger removes the rig's original meshes. Rebuilding the
    // SDF hand here would picture a different hand from the one in the hall.
    const rigSkin = countsOf(hand.vis).triangles;
    if (!rigSkin) await heroFinest(lab, player.model);
    else if (!budget) hands.push(await handAtRest(lab, hand, id));
    detail.push(id + (rigSkin ? ' rig hand, triangles ' + rigSkin : ' dressed hand'));
    const sides = id === 'ranger' ? ['R', 'L'] as const : ['L', 'R'] as const;
    for (const side of sides) {
      const shown = player.model.hands![side];
      if (shown !== hand && id === 'warrior') {
        hero.due = G.time;
        // A cold hall defers the showcase while skill pipelines compile.
        for (let tick = 0; tick < 180 && !hero.cast; tick++) {
          await lab.step(1);
          // Stepping the simulation alone does not deliver the GPU completion callbacks.
          if (!hero.cast) await new Promise(resolve => setTimeout(resolve, 50));
        }
        if (!hero.cast) throw new Error('Warrior showcase never started');
        await lab.step(37);
      }
      if (shown !== hand && !shown.holds) problems.push(id + ' did not take the grip');
      const at = shown.vis.localToWorld(new Vec3(0, -0.09, shown.holds?.z ?? 0));
      // Centre the hand instead of leaving room for the hall's side panel.
      const view = G.camera.view;
      try {
        const distance = 0.69;
        const capture = (angle: 'front' | 'left' | 'right', turn = 0) => {
          // The renderer restores the hall's offset after each capture.
          G.camera.view = null;
          return lab.capture([angle], { at, distance, facing: hero.facing + turn })[0];
        };
        const shots = () => {
          const tiles = [capture('front', id === 'ranger' && shown.holds ? 0.72 : 0),
            capture(side === 'L' ? 'left' : 'right')];
          if (shown === hand) tiles.push({ ...capture('front', hand.s * Math.PI / 4), view: 'quarter' });
          return tiles;
        };
        const label = id + (shown === hand ? '-free' : '-grip');
        const full = shots();
        closeUps.push({ label, tiles: full, notes: [] });
        if (budget) {
          const { handBudget } = await import('../handBudget');
          closeUps.push(...await handBudget(player.model.root, shown, !rigSkin, side, label, full, shots,
            detail, problems, !!asked.canary));
        }
      } finally {
        G.camera.view = view;
        G.camera.updateProjectionMatrix();
      }
    }
  }
}
