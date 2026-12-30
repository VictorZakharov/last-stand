// A foe's body as the engine's crowd (and the lab's pose tape) takes it: every node its pose may move, depth first
// from its root with each one's parent, its named joints by their place there, and its pose program with its joints
// numbered in that order rather than its own.
import { Mesh, type Node } from '../../../engine/api/index.ts';
import type { Model } from '../../../types';
import { mapPose } from '../../../engine/pkg/bulwark.js';

/** the rig's joints by name, in the order the engine's `Named` takes them */
export const NAMED = [
  'root', 'body', 'hips', 'spine', 'chest', 'neck', 'head', 'thighL', 'thighR', 'kneeL', 'kneeR', 'ankleL', 'ankleR',
  'shoulderL', 'shoulderR', 'elbowL', 'elbowR', 'handL', 'handR',
] as const;

/** A body's part's nodes, one or a list. */
function nodesOfPart(part: Node | readonly Node[]): readonly Node[] {
  return Array.isArray(part) ? part : [part as Node];
}

/** Every node a pose may move: the model's own under its root, its meshes left out but those its parts or its
 *  program name; each with its parent's index (-1 the root's). */
export function poseNodes(model: Model): { nodes: Node[]; parents: number[] } {
  const named = new Set<Node>(model.pose?.nodes ?? []);
  for (const part of Object.values(model.poseParts ?? {})) for (const node of nodesOfPart(part)) named.add(node);
  const nodes: Node[] = [];
  const parents: number[] = [];
  const walk = (node: Node, parent: number): void => {
    const index = nodes.length;
    nodes.push(node);
    parents.push(parent);
    for (const kid of node.children) {
      const child = kid as Node;
      if (child instanceof Mesh && !named.has(child)) continue;
      walk(child, index);
    }
  };
  walk(model.root, -1);
  return { nodes, parents };
}

/** The named joints' places among `nodes` (`NAMED`'s order; -1 for one the body hasn't). */
export function namedAmong(model: Model, nodes: readonly Node[]): number[] {
  const joints = model.joints as unknown as Record<string, Node | undefined> | undefined;
  return NAMED.map((name) => {
    const node = joints?.[name];
    return node ? nodes.indexOf(node) : -1;
  });
}

/** A body's pose program with its joints numbered by `nodes`' order (the program's own are its pose's). */
export function programOn(model: Model, nodes: readonly Node[]): Float64Array | null {
  const pose = model.pose;
  if (!pose) return null;
  return mapPose(pose.compiled.numbers, pose.nodes, nodes);
}
