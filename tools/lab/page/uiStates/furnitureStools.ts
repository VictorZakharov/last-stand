// Follow the planned direction even when approached from an angle, using the real E prompt.
import { Vec3 } from '../../../../src/engine/api/index.ts';
import { stageCamera } from '../../../../src/core/renderer';
import { hints, level, position, problem, stoolFront } from '../../../../src/furniture/game/furniture';
import { writeHome } from '../../../../src/game/rooms';
import type { Layout } from '../../../../src/furniture/data/furniture';
import { G } from '../../../../src/state';
import { standAt } from '../decorStand';
import { everyFrame, furnitureState, inHome, pictures } from '../furniture/uiFurnitureKit';

const STATE = furnitureState({
  order: 219,
  screen: '960x600@1',
  run: (lab, found) =>
    inHome(lab, async () => {
      const loft = { x: 1, z: -2.25, turn: 0, loft: true };
      const layout = { stool: loft };
      if (problem(layout)) throw new Error(problem(layout));
      const shut = (tried: Layout, name: string) =>
        !problem(tried) && hints(tried).some(hint => hint.includes(name));
      if (!shut({ stool: { ...loft, turn: 2 } }, 'Reading stool')) throw new Error('No hint facing the railing');
      const clerk = position({}, 'clerk');
      if (!shut({ clerk: { ...clerk, turn: 4 } }, 'Records stool')) throw new Error('No hint facing the desk');
      if (!shut({ stool: { ...clerk, x: clerk.x - 0.75 } }, 'Records stool'))
        throw new Error('No hint for the blocked stool');
      writeHome(layout);
      const hero = G.player,
        sit = hero.sitting,
        sits = hero.sits;
      hero.sits = true;
      try {
        for (const [name, p] of [
          ['reading', loft],
          ['records', clerk],
        ] as const) {
          const [x, z] = stoolFront(p),
            floor = level(p);
          await standAt(lab, x - 0.52, z + 0.12, Math.PI / 2, 'top', floor);
          const aim = new Vec3(p.x, floor + 0.5, p.z);
          await lab.step(12, () => ({ aim }));
          if (!sit.pointed) throw new Error('Missing stool prompt ' + name);
          await lab.step(1, () => ({ aim, keys: ['e'] }));
          // As in lab sit, allow the approach, turn and gear motion. Sword and shield alone take 306 frames.
          const down = await lab.until(() => sit.sat, 900, 'Could not sit on ' + name + ' stool');
          if (Math.sin(hero.facing) > -0.99 || Math.hypot(hero.pos.x - p.x, hero.pos.z - p.z) > 0.1) {
            throw new Error('Missed stool ' + name + ' at ' + hero.pos.toArray());
          }
          stageCamera({ pos: new Vec3(p.x - 1.7, floor + 1.95, p.z + 2.1), look: aim, fov: 43 }, true);
          await lab.step(5);
          pictures.push(await lab.screen('seated-' + name));
          stageCamera(null, true);
          await lab.step(1, () => ({ keys: ['w'] }));
          const up = await lab.until(() => !sit.under, 600, 'Could not stand from ' + name + ' stool');
          found.lines.push(`${name} stool: seated in ${down} frames, stood up in ${up}`);
        }
      } finally {
        hero.sits = sits;
      }
    }),
  canary: {
    name: 'Missing stool prompt',
    what: 'reserve both desk stools',
    plant(lab) {
      const release = everyFrame(lab, () => {
        for (const s of G.arena.seats) if (s.stool) s.reserved = true;
      });
      return () => {
        release();
        for (const s of G.arena.seats) if (s.stool) s.reserved = false;
      };
    },
  },
});
export default STATE;
