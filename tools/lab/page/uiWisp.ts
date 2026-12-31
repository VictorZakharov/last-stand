import { stageCamera } from '../../../src/core/renderer';
import { Mesh, Vec3, type Node } from '../../../src/engine/api/index.ts';
import { G } from '../../../src/state';
import type { Lab, Pictured } from './lab';

/** Find the Wisp’s hand in the scene. */
export const wispHand = () => G.scene.children.find(n => n.name === 'ghost hand');

// A closed surface has no single-use edges. A pulled knuckle can be
// technically closed but stretch one triangle across the whole web.
export function checkWisp(lifted: Node, lines: string[], problems: string[]) {
  const mesh = lifted.children[0].children[0];
  if (!(mesh instanceof Mesh)) throw new Error('Missing Wisp mesh');
  const { index, attributes: { position: p } } = mesh.geometry;
  if (!index) throw new Error('Missing Wisp hand indices');
  const edges = new Set<number>();
  let longest = 0;
  for (let i = 0; i < index.count; i++) {
    const a = index.getX(i), b = index.getX(i % 3 === 2 ? i - 2 : i + 1);
    const key = Math.min(a,b) * p.count + Math.max(a,b);
    if (!edges.delete(key)) edges.add(key);
    longest = Math.max(longest, Math.hypot(p.getX(a)-p.getX(b), p.getY(a)-p.getY(b), p.getZ(a)-p.getZ(b)));
  }
  const report = 'Wisp grip · ' + edges.size + ' open edges, longest edge ' + (1000*longest).toFixed(1) + ' mm';
  lines.push(report);
  if (edges.size || longest > .01) problems.push(report);
}

/** Frame the grip on the lifted piece for inspection. */
export async function gripView(lab: Lab, lifted: Node, room: string, shots: Pictured[]) {
  const camera = G.camera;
  const previous = {
    pos: camera.position.clone(),
    look: camera.getWorldDirection(new Vec3()).add(camera.position),
    fov: camera.fov,
  };
  const turned = camera.quaternion.clone();
  const pos = lifted.localToWorld(new Vec3(.16, .035, .102));
  const look = lifted.localToWorld(new Vec3(.019, -.045, .046));
  stageCamera({ pos, look, fov: 38, near: .015 }, true);
  try {
    await lab.step(1);
    if (innerWidth > innerHeight) shots.push(await lab.screenNow(room + '-grip', [],
      { x: Math.round(innerWidth * .2), y: 0, width: Math.round(innerWidth * .54), height: innerHeight }));
  } finally {
    stageCamera(previous, true);
    // (at once: the stage takes the camera back in the next frame, after what watches it each frame has read it)
    camera.position.copy(previous.pos);
    camera.quaternion.copy(turned);
    camera.fov = previous.fov;
    camera.updateProjectionMatrix();
  }
}
