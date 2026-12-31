// One of the village's folk whole, from the front and from three-quarters, for judging his head against his body; and
// his head's height against his shoulders' breadth, which a person's is known for (`lab folkheads`).
import { Mesh, Vec3 } from './sceneApi.ts';
import type { Node } from './sceneApi.ts';
import type { Lab, Pictured } from './lab';
import { G } from '../../../src/state';
import { drawNow } from './light';
import { canvasOf, readOpaque } from './pixels';

/** the ways he's looked at: how far round from straight ahead (degrees), and how far over that the eye stands (m): from
 *  above and behind as well, as a hero walking up to him has him, his hat seen whole */
const VIEWS = { front: [0, 0], 'three-quarter': [40, 0], above: [205, 1.7] } as const;
/** how far off the camera stands, how high on him it looks and how much of
 * him it holds (m), how large it's shown (css px) */
const STANDS = { away: 2.2, under: 0.25, held: 1.3, shown: 720 };

/** Who's looked at: his root and his head's joint; `walled`: a wall is behind him, so not from there. */
export interface Stood { root: Node; joint: Node; walled?: boolean }

/** Whose head is read against his body: his shoulders' joints too, and his grown head's skin and eyes. */
export interface Whole extends Stood { shoulders: [Node, Node]; skin: Mesh; eyes: Mesh[] }

function look({ root, joint }: Stood, degrees: number, over: number): void {
  root.updateWorldMatrix(true, true);
  const turn = (degrees * Math.PI) / 180,
    ahead = new Vec3(Math.sin(turn), 0, Math.cos(turn)).transformDirection(root.matrixWorld);
  const at = joint.getWorldPosition(new Vec3()).add(new Vec3(0, -STANDS.under, 0));
  const { camera } = G;
  camera.fov = (2 * Math.atan(STANDS.held / 2 / STANDS.away) * 180) / Math.PI;
  camera.updateProjectionMatrix();
  camera.position.copy(at).addScaledVector(ahead.setY(0).normalize(), STANDS.away);
  camera.position.y += over;
  camera.lookAt(at);
  camera.updateMatrixWorld();
}

/** Him from each side as he is now, each picture named `named`. */
export function takeWhole(lab: Lab, him: Stood, named: string, rows: Pictured[]): void {
  const { fov } = G.camera;
  for (const [view, [degrees, over]] of Object.entries(VIEWS)) {
    if (over && him.walled) continue;
    look(him, degrees, over);
    drawNow(lab);
    const box = { left: (innerWidth - innerHeight) / 2, top: 0, width: innerHeight, height: innerHeight };
    const large = document.createElement('canvas');
    large.width = STANDS.shown;
    large.height = STANDS.shown;
    large.getContext('2d')!.drawImage(canvasOf(readOpaque(box)), 0, 0, STANDS.shown, STANDS.shown);
    const label = `whole-${view}`;
    let row = rows.find((each) => each.label === label);
    if (!row) rows.push(row = { label, tiles: [], notes: [] });
    row.tiles.push({ view: named, png: large.toDataURL(), width: STANDS.shown, height: STANDS.shown });
  }
  G.camera.fov = fov;
  G.camera.updateProjectionMatrix();
}

/** How high the points of `mesh` are on `neck`, the least and the most (m, along it: he may be bowed over his work). */
function heights(mesh: Mesh, neck: Node): [number, number] {
  const { position } = mesh.geometry.attributes, point = new Vec3();
  const into = neck.matrixWorld.clone().invert().multiply(mesh.matrixWorld);
  let low = Infinity, high = -Infinity;
  for (let at = 0; at < position.count; at++) {
    const { y } = mesh.getVertexPosition(at, point).applyMatrix4(into);
    low = Math.min(low, y);
    high = Math.max(high, y);
  }
  return [low, high];
}

/** His shoulders' breadth, joint to joint, in his head's own heights, as he holds it straight. His head's height is
 *  twice what's over his eyes, which are half way up a head: his jaw can't be told from his neck in one skin. */
export function headsAcross({ joint, shoulders, skin, eyes }: Whole): { heads: number; head: number; across: number } {
  joint.updateWorldMatrix(true, true);
  const [left, right] = shoulders.map(shoulder => shoulder.getWorldPosition(new Vec3()));
  const neck = joint.parent!,
    [, top] = heights(skin, neck);
  const level = eyes
    .map(eye => heights(eye, neck))
    .reduce((sum, [low, high]) => sum + (low + high) / 2 / eyes.length, 0);
  const across = left.distanceTo(right),
    head = 2 * (top - level) * neck.getWorldScale(new Vec3()).y;
  return { heads: across / head, head, across };
}
