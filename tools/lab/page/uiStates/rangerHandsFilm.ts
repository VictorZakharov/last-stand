// Turn the camera around the dressed hand itself. Keep the weapon on the
// gripping side and omit the body so it cannot obscure the palm.
import { Box3, Geometry, Node, SkinnedMesh, Vec3 } from '../sceneApi.ts';
import { focusHall, hallSlots } from '../../../../src/game/hall';
import { makeItem } from '../../../../src/loot/items';
import { piece } from '../handBudget';
import { heroFinest } from '../heroHeads';
import type { Lab, Pictured } from '../lab';
import { cameraOn, studio, studioPicture } from '../studio';
import { closeHeroes, openHeroes } from '../uiHeroes';
import { asked, caught, type Steps } from '../uiKit';

const frames: Pictured[] = [], problems: string[] = [];
const missing = { name: 'missing dressed hand', what: 'the free hand was omitted' };
const count = 192;

async function orbit(lab: Lab, root: Node, side: 'L' | 'R') {
  const scene = studio(true), box = new Box3(), point = new Vec3();
  const restore: (() => void)[] = [];
  const parts: Node[] = [];
  root.updateWorldMatrix(true, true);
  root.traverseVisible(node => {
    if (node instanceof SkinnedMesh && node.name.endsWith(' dressed 9')) parts.push(node);
    if (side === 'L' && node.userData.bow) parts.push(node);
  });
  let weapon = false;
  try {
    for (const node of parts) {
      if (node instanceof SkinnedMesh) {
        if (asked.canary && side === 'R') continue;
        const { original, hand } = piece(node, side);
        if (!hand.length) continue;
        for (const i of new Set(hand)) {
          box.expandByPoint(node.getVertexPosition(i, point).applyMatrix4(node.matrixWorld));
        }
        const only = new Geometry();
        for (const [key, attribute] of Object.entries(original.attributes)) only.setAttribute(key, attribute);
        only.setIndex(Uint32Array.from(hand));
        node.geometry = only;
        node.redraw();
        restore.push(() => {
          node.geometry = original;
          node.redraw();
          only.dispose();
        });
      } else weapon = true;
      const parent = node.parent!;
      scene.attach(node);
      restore.push(() => parent.attach(node));
    }
    if (box.isEmpty()) {
      problems.push(missing.name);
      return;
    }
    if (side === 'L' && !weapon) problems.push('missing bow');
    const centre = box.getCenter(new Vec3());
    const camera = cameraOn(box, [0, 0, 1], [0, 1, 0], 16, 1);
    const radius = box.getSize(new Vec3()).length() * 2.25;
    const canvas = document.createElement('canvas'), context = canvas.getContext('2d')!;
    for (let i = 0; i < count; i++) {
      // One level revolution followed by a high and low sweep.
      const t = i * 4 * Math.PI / count;
      const tilt = t < 2 * Math.PI ? 0 : 1.16 * Math.sin(t) ** 3;
      camera.position.set(Math.sin(t) * Math.cos(tilt), Math.sin(tilt), Math.cos(t) * Math.cos(tilt))
        .multiplyScalar(radius).add(centre);
      camera.lookAt(centre);
      camera.updateMatrixWorld();
      const image = await studioPicture(lab, scene, camera, 1);
      const { width, height } = image;
      canvas.width = width;
      canvas.height = height;
      context.putImageData(image, 0, 0);
      const label = (side === 'R' ? 'free-' : 'bow-') + String(i).padStart(3, '0');
      frames.push({ label, tiles: [{ view: 'screen', png: canvas.toDataURL(), width, height }], notes: [] });
    }
  } finally {
    for (const undo of restore.reverse()) undo();
  }
}

const STATE: Steps = {
  order: 683,
  whenNamed: true,
  screen: '960x540@1',
  async open(lab) {
    frames.length = problems.length = 0;
    await openHeroes(lab);
    const slots = hallSlots(), index = slots.findIndex(slot => slot.id === 'ranger');
    const { hero, profile } = slots[index];
    if (!hero) throw new Error('No Ranger in the hall');
    focusHall(index, true);
    hero.due = Infinity;
    const { player } = hero;
    const gear = { ...profile.equipped };
    delete gear.hands;
    delete gear.offhand;
    gear.weapon = makeItem({ cls: player.cls, slot: 'weapon', base: 'Hunting Bow' });
    player.recomputeStats(gear);
    await lab.step(60);
    await heroFinest(lab, player.model);
    const hands = player.model.hands;
    if (hero.cast || hands?.R.holds || !hands?.L.holds) throw new Error('Expected free right hand and bow in left');
    await orbit(lab, player.model.root, 'R');
    await orbit(lab, player.model.root, 'L');
  },
  close: closeHeroes,
  check: () => ({ lines: [frames.length + ' Ranger hand frames'], problems }),
  pictures: async () => frames,
  canary: caught(missing),
};
export default STATE;
