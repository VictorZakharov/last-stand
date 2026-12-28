// A foe's pose as a program (docs: Bulwark's docs/crowd.md, its first stage): its kind's pose script compiled once
// (`script.ts`) and bound to one body's nodes, run in script (`run.ts`) where the engine's crowd doesn't pose it. The
// engine is handed the same program and runs it on the body's joints itself.
import type { Node } from '../../../engine/api/index.ts';
import type { AnimState } from '../../../types';
import { tunable } from '../../../core/tuning';
import type { LegIK } from '../ik';
import type { Joints } from '../rig';
import { lookAt } from './humanoid';
import { POSE_INPUTS, actionConstants, writePoseInputs } from './inputs';
import { ScriptPose } from './run';
import { compilePose, type CompiledPose } from './script';

/** One body's pose program: the kind's compiled script, the body's nodes in its order, its legs, and its outputs. */
export interface FoePose {
  readonly compiled: CompiledPose;
  readonly nodes: readonly Node[];
  readonly legs: LegIK | null;
  readonly script: ScriptPose;
  /** the outputs as last written, in `compiled.outputs`' order */
  readonly outputs: Float64Array;
}

/** Whether a foe's glows follow its pose's outputs (`--tune foeGlows.on=0`: they stand as they were made, to read
 *  what their pulsing costs the bridge). */
export const FOE_GLOWS = tunable('foeGlows', { on: 1 });

/** What glows by a pose's output: its light scaled from what it was made with (`Material.glowScale`). */
interface Glowing {
  emissiveIntensity: number;
  glowScale: number;
}

/**
 * A foe's look after its pose (`Model.look`): each of its pose's outputs set as the light of the material it names
 * (`glows`, by the output's name: a body's glows pulse by its pose), then `more` (its particles), each frame it's
 * posed. The output is the strength its `animate` gave `emissiveIntensity`; it's set as a scale of the strength the
 * material was made with, which the engine draws per thing (its records' glow), the material left as it is, shared by
 * its kind: set on the material, every foe's pulse described its materials again and drew it apart (at ten times
 * wave 36's foes, the render 11.3 ms with them still and 20.7 pulsing).
 */
export function glowLook(pose: FoePose, glows: Readonly<Record<string, Glowing | null>>,
  more?: (st: AnimState) => void): (st: AnimState, outputs: Float64Array, standalone?: boolean) => void {
  const byOutput = pose.compiled.outputs.map((name) => glows[name] ?? null);
  const madeWith = byOutput.map((glow) => glow?.emissiveIntensity ?? 0);
  return (st, outputs, standalone = false) => {
    for (let i = 0; i < byOutput.length; i++) {
      const glow = byOutput[i];
      if (!glow) continue;
      // A standalone pose sets the base light, including the rest pose read by the
      // swarm palette and pooled rigs. Crowd updates scale it on the draw record.
      if (standalone) glow.emissiveIntensity = outputs[i];
      else if (FOE_GLOWS.on && madeWith[i] > 0) glow.glowScale = outputs[i] / madeWith[i];
    }
    more?.(st);
  };
}

/** Standalone rigs use the same program. Enemy applies its own target look afterwards.
 *  Baking runs a private player without these live effects. */
export function animatePose(pose: FoePose, look: ReturnType<typeof glowLook>): (st: AnimState) => void {
  const inputs = new Float64Array(POSE_INPUTS.length);
  return (st) => {
    writePoseInputs(st, inputs);
    pose.script.run(inputs, pose.outputs);
    look(st, pose.outputs, true);
  };
}

/** A rig's joints by their names, for a pose script (its proportions left out). */
export function jointsByName(j: Joints): Record<string, Node> {
  const named: Record<string, Node> = {};
  for (const [name, value] of Object.entries(j)) if (name !== 'P' && value) named[name] = value as Node;
  return named;
}

/** `text` compiled (its actions named `actions`) and bound to a body's nodes by name, and its legs: the head's look
 *  at its target after it, as `Enemy.animate` looks after the model's pose. */
export function foePose(text: string, named: Readonly<Record<string, Node>>, legs: LegIK | null,
  actions: readonly string[]): FoePose {
  const names = { inputs: POSE_INPUTS, constants: actionConstants(actions) };
  const compiled = compilePose(`${text}\n${lookAt()}`, names);
  const nodes = compiled.nodes.map((name) => {
    const node = named[name];
    if (!node) throw new Error(`pose script: the body has no node '${name}'`);
    return node;
  });
  if (compiled.walks && !legs) throw new Error('pose script: it asks for legs the body hasn\'t');
  const script = new ScriptPose(compiled, nodes, legs);
  return { compiled, nodes, legs, script, outputs: new Float64Array(compiled.outputs.length) };
}
