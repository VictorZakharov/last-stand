// `lab villagelife --only sheet`: every prop the houses' yards, the greens and the garden stand, each filling a picture
// of its own from its front, and the houses' fronts as a player sees them walking up; for a contact sheet to judge
// them by. The hour's the command's.
import { boundsOf, Mesh, Vec3, type Node } from './sceneApi.ts';
import type { Lab, Pictured } from './lab';
import { COTTAGES } from '../../../src/data/village';
import { HOUSES } from '../../../src/data/houses';
import { G } from '../../../src/state';
import { tileOf } from './hallGlow';
import { countedFrame } from './villageHallCull';

/** what stands in a yard, on a green or in the garden, by its node's name */
const PROPS = new RegExp('^(shop|library|tavern|homestead|book barrow|armillary|'
  + 'henhouse|kennel|hay|trough|woodpile|washing|'
  + 'archery butt|barrow|crates|flower cask|strawman|garden|compost|shed|water butt)');
/** the props wider than a man's reach */
const BIG = /henhouse|kennel|hay|woodpile|washing|butt|barrow|crates|trough|fence|bed|shed|counter/;
/** a house's fronts: where they're seen from in its cottage's frame (x, how high, z) and what's looked at */
type Look = [name: string, from: [number, number, number], at: [number, number, number]];
const LOOKS: Partial<Record<string, Look[]>> = {
  library: [['front', [0.4, 1.7, 9], [0, 2, 1]], ['door and windows', [1.2, 1.6, 5.4], [1.3, 1.9, 1]], ['tower eave',
    [-5.2, 1.6, 7], [-2.8, 4.9, 2]]],
  merchant: [['front', [0.4, 1.7, 8.4], [0, 1.6, 1]], ['left counter', [-1.4, 1.75, 5.1], [-1.9, 0.95, 2.6]],
    ['right counter', [1.6, 1.75, 5.1], [1.9, 0.95, 2.6]]],
  tavern: [['front', [0.4, 1.7, 9.5], [0, 2.4, 1]]],
  records: [['front', [1.2, 1.7, 8.5], [0, 1.9, 1]], ['side', [8.4, 1.9, 5.5], [0, 2.2, -1.6]], ['back', [-7.5, 2,
    -10], [0, 2.4, -3]], ['far', [6, 1.7, 15], [0, 2.6, -1]]],
};

/** Every mesh with a point that is no number: merged with others it hides them all, as a cask's hoop did every prop. */
function brokenMeshes(): string[] {
  const broken: string[] = [];
  G.scene.traverse((node) => {
    const mesh = node as Mesh;
    const at = mesh.isMesh ? mesh.geometry.attributes.position : null;
    if (at && at.array.some((value) => !Number.isFinite(value))) {
      broken.push(`villagelife: a point of ${mesh.name || 'a merged mesh'} is no number, so none of it is drawn`);
    }
  });
  return broken;
}

/** Arrange the selected village props for a scale and detail check. */
export async function propSheet(lab: Lab, only: string[], problems: string[]): Promise<Pictured[]> {
  problems.push(...brokenMeshes());
  const moments: Pictured[] = [];
  const wanted = (name: string): boolean => !only.length || only.some((part) => name.includes(part));
  const shot = (label: string, eye: Vec3, at: Vec3): void => {
    G.camera.position.copy(eye);
    G.camera.lookAt(at);
    G.camera.updateMatrixWorld(true);
    moments.push({ label, tiles: [tileOf(label, countedFrame(lab).canvas)], notes: [] });
  };
  const beside = async (x: number, z: number): Promise<void> => {
    G.player.place(new Vec3(x, 0, z), 0);
    await lab.step(12);
    G.player.obj.visible = false;
  };
  for (const [id, looks] of Object.entries(LOOKS)) {
    const house = HOUSES[id as keyof typeof HOUSES];
    const c = COTTAGES[house.cottage!];
    const place = ([x, y, z]: [number, number, number]): Vec3 => {
      const [cos, sin] = [Math.cos(c.facing), Math.sin(c.facing)];
      return new Vec3(c.x + (x * cos + z * sin) * c.size, y * c.size, c.z + (z * cos - x * sin) * c.size);
    };
    for (const [name, from, at] of looks!) {
      const label = `${id} ${name}`;
      if (!wanted(label)) continue;
      const eye = place(from);
      await beside(eye.x, eye.z);
      shot(label, eye, place(at));
    }
  }
  const found: Node[] = [];
  G.scene.traverse((node) => {
    if (PROPS.test(node.name) && !(node as Mesh).isMesh) found.push(node);
  });
  const done = new Map<string, number>();
  for (const node of found) {
    const count = done.get(node.name) ?? 0;
    if (count > 1 || !wanted(node.name)) continue;
    done.set(node.name, count + 1);
    const box = boundsOf(node);
    // (merged with the village's still parts, its node is left empty where it stood)
    const bare = box.isEmpty();
    const wide = BIG.test(node.name) ? 2.4 : 1.1;
    const size = bare ? new Vec3(wide, wide * 0.7, wide) : box.getSize(new Vec3());
    const middle = bare ? node.getWorldPosition(new Vec3()).setY(wide * 0.36) : box.getCenter(new Vec3());
    const ahead = new Vec3(0, 0, 1).transformDirection(node.matrixWorld);
    const way = Math.atan2(ahead.x, ahead.z) + 0.45;
    const off = Math.max(size.x, size.z, size.y * 1.3) * 0.95 + 0.55;
    await beside(middle.x + Math.sin(way) * (off + 3), middle.z + Math.cos(way) * (off + 3));
    shot(`prop ${node.name} ${count}`, new Vec3(middle.x + Math.sin(way) * off, middle.y + off * 0.42, middle.z
      + Math.cos(way) * off), middle);
  }
  G.player.obj.visible = true;
  return moments;
}
