// The selection screen at 20 fps. Start with the Warrior for a side swing and the Mage for Void Lance.
import { G } from '../../../../src/state';
import { faceOn } from '../../../../src/core/faceView';
import { Vec3 } from '../../../../src/engine/api/index.ts';
import { makeItem } from '../../../../src/loot/items';
import { hallFocus, hallSlots } from '../../../../src/game/hall';
import type { Pictured } from '../lab';
import { closeHeroes, openHeroes } from '../uiHeroes';
import { asked, caught, type Steps } from '../uiKit';

const frames: Pictured[] = [];
const problems: string[] = [];
const missed = { name: 'pan missed', what: 'the left drag never moved' };
const STATE: Steps = {
  order: 64,
  whenNamed: true,
  screen: '1280x720@1',
  async open(lab) {
    frames.length = problems.length = 0;
    const { cls } = G.player;
    if (cls.id === 'mage') {
      G.profile.equipped.weapon = makeItem({ cls, slot: 'weapon', base: 'Staff', school: 'arcane' });
    }
    if (cls.id === 'warrior') {
      const gear = G.profile.equipped;
      gear.weapon = makeItem({ cls, slot: 'weapon', base: 'Greatsword' });
      delete gear.offhand;
      gear.head = makeItem({ cls, slot: 'head', base: 'Helm' });
      for (const slot of ['hands', 'chest'] as const) gear[slot] = makeItem({ cls, slot });
    }
    await openHeroes(lab);
    await lab.reduceMotion(false);
    const focus = hallFocus(), hero = hallSlots()[focus].hero!;
    if (cls.id === 'mage' && hero.player.gear.bases?.weapon !== 'Staff') throw new Error('Missing staff');
    if (cls.id === 'warrior' && !hero.player.gear.twoHanded) throw new Error('Missing two-handed strike');
    const at = { x: 385, y: 330 };
    const film = async (n: number, track = false) => {
      for (let i = 0; i < n; i++) {
        await lab.step(3);
        if (track) {
          const face = faceOn(hero.player.model.joints!.head, new Vec3()).project(G.camera);
          if (Math.abs(face.y) > 0.55) problems.push('face left the close-up at frame ' + frames.length);
        }
        if (!asked.canary) frames.push(await lab.screenNow('inspect-' + String(frames.length).padStart(3, '0')));
      }
    };
    for (let i = 0; i < 8; i++) await lab.wheel(at, -100);
    hero.due = Infinity;
    await film(24);
    hero.due = G.time;
    await film(6);
    if (!hero.cast) throw new Error('Showcase did not start');
    await film(hero.id === 'mage' ? 78 : 56, hero.id === 'warrior');
    const drag = async (dx: number, dy: number, right = false) => {
      const button = right ? 'right' : 'left';
      const start = G.camera.position.clone();
      if (!asked.canary || right) await lab.mouseDown(at, button);
      for (let i = 1; i <= 9; i++) {
        await lab.mouseTo({ x: at.x + dx * i / 9, y: at.y + dy * i / 9 });
        await film(1);
      }
      await film(4);
      const x = G.camera.position.x - start.x;
      if (!asked.canary || right) await lab.mouseUp({ x: at.x + dx, y: at.y + dy }, button);
      if (right) {
        // An oblique close-up travels as much in depth as it does across the stage.
        const held = G.camera.position.clone(), height = held.y;
        const travel = (from: typeof held) =>
          Math.hypot(G.camera.position.x - from.x, G.camera.position.z - from.z);
        const reach = travel(start);
        await film(3);
        const early = travel(held);
        await film(6);
        const middle = travel(held);
        if (early > 0.15 || middle < 0.25 || middle > 0.96)
          problems.push('abrupt or stalled release ' + early.toFixed(2) + ', ' + middle.toFixed(2));
        await film(13);
        if ((height - start.y) * Math.sign(dy) < 0.12 || Math.abs(G.camera.position.y - height) > 0.08)
          problems.push('right drag did not keep the new height');
        if (reach < 1.05 || reach > 1.55 || travel(start) > 0.15 || x * dx >= 0)
          problems.push('orbit or return missed ' + reach.toFixed(2));
      } else await film(6);
      if (hallFocus() !== focus || hallSlots()[focus]?.hero !== hero) throw new Error('Drag chose a hero');
      if (!right && ((start.x - G.camera.position.x) * Math.sign(dx) < 0.07 ||
          (G.camera.position.y - start.y) * Math.sign(dy) < 0.09)) problems.push(missed.name);
    };
    await drag(135, -220);
    await drag(-135, 220);
    await drag(360, -205, true);
    await drag(-360, 205, true);
    for (let i = 0; i < 8; i++) await lab.wheel(at, 100);
    await film(16);
  },
  async close(lab) {
    await lab.reduceMotion(true);
    await closeHeroes(lab);
  },
  check: () => ({ lines: [frames.length + ' frames at 20 fps'], problems }),
  pictures: async () => frames,
  canary: caught(missed),
};
export default STATE;
