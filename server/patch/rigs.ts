// Every instance owns its nodes and script state. The skeleton and the precompiled
// program are measured together, so even an unnamed articulated part keeps its slot.
import { createKit } from '../../src/core/materials';
import { Node } from '../../src/engine/api/index.ts';
import { LegIK } from '../../src/entities/models/ik';
import { animatePose } from '../../src/entities/models/pose';
import { ScriptPose } from '../../src/entities/models/pose/run';
import type { Joints } from '../../src/entities/models/rig';
import { inOneStep } from '../../src/entities/models/steps';
import type { Model } from '../../src/types';
import type { Skeleton } from '../fight/measure.ts';
import { compilePose } from '../fight/prepared.ts';

declare const __ROOM_RIGS__: Record<string, Skeleton>;
// aiSpecs imports the registry to roll gear without building any foes.
const rigs: Record<string, Skeleton> = typeof __ROOM_RIGS__ === 'undefined' ? {} : __ROOM_RIGS__;

const noGlow = () => undefined;

function build(id: string): Model {
  const { bones, names, proportions, parts, height, tip, legs: walks } = rigs[id];
  const all: Node[] = [];
  for (const [parent, x, y, z, a, b, c, order, sx, sy, sz] of bones) {
    const node = new Node();
    node.position.set(x, y, z);
    node.rotation.set(a, b, c, order);
    node.scale.set(sx, sy, sz);
    if (parent >= 0) all[parent].add(node);
    all.push(node);
  }
  const joints = { P: { ...proportions } } as Joints;
  for (const [key, i] of Object.entries(names)) Object.assign(joints, { [key]: all[i] });
  const compiled = compilePose(), nodes = parts.map(i => all[i]), legs = walks ? new LegIK(joints) : null;
  const script = new ScriptPose(compiled, nodes, legs);
  const pose = { compiled, nodes, legs, script, outputs: new Float64Array(compiled.outputs.length) };
  const kit = createKit();
  return {
    root: joints.root, kit, joints, pose, tip: all[tip], height,
    animate: animatePose(pose, noGlow), dispose() { kit.dispose(); },
  };
}

export const buildBrute = (id = 'brute') => build(id);
export const buildTreant = (id = 'barkhulk') => build(id);
export const bruteSteps = (id = 'brute') => inOneStep(() => build(id));
export const treantSteps = (id = 'barkhulk') => inOneStep(() => build(id));
export const huskSteps = () => inOneStep(() => build('husk'));
export const impSteps = () => inOneStep(() => build('imp'));
export const mossbackSteps = () => inOneStep(() => build('mossback'));
export const sporecallerSteps = () => inOneStep(() => build('sporecaller'));
export const thornlingSteps = () => inOneStep(() => build('thornling'));
export const witchSteps = () => inOneStep(() => build('witch'));
