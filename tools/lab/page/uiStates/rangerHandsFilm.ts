// Turn the camera around the dressed hand itself. Keep the weapon on the
// gripping side and omit the body so it cannot obscure the palm.
import { Box3, Geometry, LitMaterial, Mesh, Node, SkinnedMesh, Vec3 } from '../sceneApi.ts';
import { gripOf, riserOf } from '../../../../src/entities/models/bowFrame';
import { BOW_STYLES } from '../../../../src/entities/models/bowStyles';
import { focusHall, hallSlots } from '../../../../src/game/hall';
import { makeItem } from '../../../../src/loot/items';
import { piece } from '../handBudget';
import { heroFinest } from '../heroHeads';
import type { Lab, Pictured } from '../lab';
import { cameraOn, studio, studioPicture } from '../studio';
import { closeHeroes, openHeroes } from '../uiHeroes';
import { asked, caught, type Steps } from '../uiKit';

const lines: string[] = [];
const frames: Pictured[] = [], problems: string[] = [];
const missing = { name: 'missing dressed hand', what: 'the free hand was omitted' };
const count = 192;

async function orbit(lab: Lab, root: Node, side: 'L' | 'R') {
  const scene = studio(true), box = new Box3(), point = new Vec3();
  const restore: (() => void)[] = [];
  const bow = root.getObjectByName('bowGrip');
  if (!bow) throw new Error('Missing bow grip');
  const handle = new Node();
  const parent = root.parent!;
  try {
    scene.attach(root);
    restore.push(() => parent.attach(root));
    root.updateWorldMatrix(true, true);
    root.traverseVisible(node => {
      if (!(node instanceof Mesh)) return;
      if (node instanceof SkinnedMesh && / dressed [29]$/.test(node.name)) {
        const { original, hand } = piece(node, side, !(asked.canary && side === 'R'));
        if (hand.length) {
          const only = new Geometry();
          Object.assign(only.attributes, original.attributes);
          if (node.name.endsWith(' dressed 9')) {
            const palm = piece(node, side).hand;
            if (palm.length && hand.length <= palm.length) problems.push(missing.name);
            for (const i of new Set(palm)) {
              box.expandByPoint(node.getVertexPosition(i, point).applyMatrix4(node.matrixWorld));
            }
          }
          only.setIndex(Uint32Array.from(hand));
          node.geometry = only;
          node.redraw();
          restore.push(() => {
            node.geometry = original;
            node.redraw();
            only.dispose();
          });
          return;
        }
      }
      node.visible = false;
      restore.push(() => { node.visible = true; });
    });
    if (box.isEmpty()) {
      problems.push(missing.name);
      return;
    }
    // The grip is batched with the hidden outfit. Draw the same two game
    // geometries at the bow's transform, then lift them out for the second turn.
    if (side === 'L') {
      const style = BOW_STYLES['Hunting Bow'];
      bow.parent!.matrixWorld.decompose(handle.position, handle.quaternion, handle.scale);
      for (const [geometry, color] of [[gripOf(), 0x5b3a26], [riserOf(style.riser), 0x8a6238]] as const) {
        const material = new LitMaterial({ color, roughness: 0.76 });
        handle.add(new Mesh(geometry, material));
        restore.push(() => {
          geometry.dispose();
          material.dispose();
        });
      }
      scene.add(handle);
    }
    const centre = box.getCenter(new Vec3());
    if (side === 'L' && !box.containsPoint(bow.getWorldPosition(point))) problems.push('bow outside hand');
    const camera = cameraOn(box, [0, 0, 1], [0, 1, 0], 16, 1);
    const radius = box.getSize(new Vec3()).length() * 4.1;
    const canvas = document.createElement('canvas'), context = canvas.getContext('2d')!;
    for (let i = 0; i < count; i++) {
      // One level revolution followed by a high and low sweep.
      const t = i * 4 * Math.PI / count;
      handle.visible = i < count / 2;
      const tilt = t < 2 * Math.PI ? 0 : 0.72 * Math.sin(t) ** 3;
      camera.position.set(Math.sin(t) * Math.cos(tilt), Math.sin(tilt), Math.cos(t) * Math.cos(tilt))
        .multiplyScalar(radius).add(centre);
      camera.lookAt(centre);
      camera.updateMatrixWorld();
      const image = await studioPicture(lab, scene, camera, 1);
      const { width, height } = image;
      if (i % 24 === 0) {
        let visible = 0;
        for (let p = 0; p < image.data.length; p += 16) {
          if (image.data[p] > image.data[p + 2]) visible++;
        }
        lines.push(side + ' ' + i + ' warm samples ' + visible);
        if (visible < width * height * 0.004) problems.push(missing.name + ' at ' + side + i);
      }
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
  order: 71,
  whenNamed: true,
  screen: '960x540@1',
  async open(lab) {
    lines.length = frames.length = problems.length = 0;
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
    await lab.step(2);
    const hands = player.model.hands;
    if (hero.cast || hands?.R.holds || !hands?.L.holds) throw new Error('Expected free right hand and bow in left');
    await orbit(lab, player.model.root, 'L');
    await orbit(lab, player.model.root, 'R');
  },
  close: closeHeroes,
  check: () => ({ lines: [...lines, frames.length + ' Ranger hand frames'], problems }),
  pictures: async () => frames,
  canary: caught(missing),
};
export default STATE;
