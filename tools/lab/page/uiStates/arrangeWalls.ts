// Orbit Furnish with real floor drags. Three swipes make one full turn, filmed at 20 fps.
import { G } from '../../../../src/state';
import { floor } from '../../../../src/furniture/game/furniture';
import { furnitureNode } from '../../../../src/furniture/world/furniture';
import { caught, type Found, type Steps } from '../uiKit';
import type { Pictured } from '../lab';
import arrangeReview from './arrangeReview';

const pictures: Pictured[] = [];
const root = () => document.querySelector<HTMLElement>('#arrange')!;
const button = (name: string) => root().querySelector<HTMLButtonElement>('[data-action="' + name + '"]')!;
const cases = ['doorCase', 'trophyCase', 'hallCase'] as const;

function drag(type: string, share: number) {
  root().dispatchEvent(new PointerEvent('pointer' + type, {
    pointerType: 'touch', pointerId: 2, clientX: innerWidth * (5 / 6 - 2 * share / 3),
    clientY: 2, buttons: type === 'up' ? 0 : 1, bubbles: true,
  }));
}

const STATE: Steps = {
  order: 197,
  screen: '960x600@1',
  async open(lab) {
    await arrangeReview.open(lab);
    if (button('snap').getAttribute('aria-pressed') === 'true') button('snap').click();
    await lab.step(4);
  },
  async check(canary, lab) {
    const room = G.arena.roomOf('home');
    const found: Found = { lines: [], problems: [] };
    const edges = room.group.children.filter(node => node.name.startsWith('Furnish edge '));
    const fire = room.own?.home?.children.find(node => node.userData.fireFlames);
    if (edges.length !== 6) found.problems.push('Expected four downstairs edges and two beside the loft');
    for (const id of cases) {
      const piece = furnitureNode(id);
      if (!piece.visible || !piece.getObjectByName('Furnish bookcase back'))
        found.problems.push(id + ' missing its back');
    }
    const drawing = lab.drawing;
    pictures.length = 0;
    lab.drawing = true;
    try {
      for (const up of [false, true]) {
        if (up) {
          button('loft').click();
          await lab.step(48);
        }
        const name = up ? 'loft' : 'ground';
        if (room.arranging !== name) throw new Error('Could not visit ' + name);
        const start = G.camera.position.clone();
        const film = !up && !canary && innerWidth === 960 && innerHeight === 600;
        const frames = film ? 40 : 8;
        for (let i = 0; i <= 3 * frames; i++) {
          if (!canary && i > 0) {
            const step = (i - 1) % frames + 1;
            if (step === 1) drag('down', 0);
            drag(step === frames ? 'up' : 'move', step / frames);
          }
          await lab.step(3);
          if (i === 0) await lab.madeWhole();
          const quarter = i / (3 * frames / 4);
          const key = name + '-' + String(i).padStart(3, '0');
          const { x, z } = G.camera.position;
          const hidden = room.cutNow();
          if (!fire || fire.visible === hidden.includes('east')) found.problems.push(key + ' wrong side of hearth lit');
          for (const [side, beyond] of Object.entries({
            west: floor.x0 - x, east: x - floor.x1, back: floor.z0 - z, 'records front': z - floor.z1,
          })) {
            const cut = hidden.includes(side);
            if (Math.abs(beyond) > .06 && cut !== (beyond > 0)) found.problems.push(key + ' incorrect cut at ' + side);
            if ((side === 'east' || side === 'west') && cut !== hidden.includes('records ' + side)) {
              found.problems.push(key + ' split wall at ' + side);
            }
            for (const edge of edges) {
              if (edge.name === 'Furnish edge ' + side && edge.visible !== (cut && (up || edge.position.y === 0))) {
                found.problems.push(key + ' misplaced trim on ' + side);
              }
            }
          }
          if (Number.isInteger(quarter)) {
            found.lines.push(key + ' cut ' + room.cutNow().join(', '));
            const travel = start.distanceTo(G.camera.position);
            if ((quarter === 4 && travel > .05) || (quarter === 2 && travel < 5)) {
              found.problems.push(name + ' camera missed its orbit');
            }
          }
          if (!canary && (film || Number.isInteger(quarter * 2))) {
            pictures.push(await lab.screenNow(key));
          }
        }
      }
      // A case built in the hall uses a room offset. Turn its actual card and put it
      // away so a panel stuck to the wall or left out of storage can't pass unnoticed.
      button('ground').click();
      await lab.step(48);
      button('more').click();
      button('placed').click();
      while (button('hallCase').classList.contains('hidden') && !button('next').disabled) button('next').click();
      button('hallCase').click();
      const hall = furnitureNode('hallCase');
      const back = hall.getObjectByName('Furnish bookcase back');
      const angle = hall.rotation.y;
      button('rotate').click();
      await lab.step(20);
      if (back?.parent !== hall || angle === hall.rotation.y)
        found.problems.push('Hall bookcase did not turn with its back');
      button('put').click();
      if (hall.visible) found.problems.push('Stored hall bookcase still visible');
      button('undo').click();
      if (!hall.visible || back?.parent !== hall) found.problems.push('Bookcase back missing after Undo');
    } finally {
      lab.drawing = drawing;
    }
    return found;
  },
  async pictures() { return pictures; },
  async close(lab) {
    const room = G.arena.roomOf('home');
    await arrangeReview.close(lab);
    if (room.arranging || room.group.children.some(node => node.name.startsWith('Furnish edge ')) ||
      cases.some(id => furnitureNode(id).getObjectByName('Furnish bookcase back'))) {
      throw new Error('Furnish trim left in the ordinary room');
    }
  },
  canary: caught({ name: 'camera missed its orbit', what: 'a stationary camera during a drag' }),
};
export default STATE;
