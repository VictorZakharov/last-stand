// The build measures each kind with the game's compiler. A room needs only its
// programs, and the exact order in which action names received their numbers.
import { inflateSync } from 'fflate/browser';
import { actionConstants } from '../../src/entities/models/pose/inputs.ts';
import type { CompiledPose } from '../../src/entities/models/pose/script.ts';
import type { Model } from '../../src/types.ts';

declare const __ROOM_POSES__: string;
const programs: Record<string, CompiledPose> = Object.create(null);
let kind = '';

// The measuring runner itself has no table and still calls the real compiler.
if (typeof __ROOM_POSES__ !== 'undefined') {
  const bytes = Uint8Array.from(atob(__ROOM_POSES__), c => c.charCodeAt(0));
  const { actions, poses } = JSON.parse(new TextDecoder().decode(inflateSync(bytes)));
  actionConstants(actions);
  for (const id of Object.keys(poses)) {
    const pose = poses[id];
    pose.numbers = new Float64Array(pose.numbers);
    programs[id] = pose;
  }
}

export function buildPosed(id: string, builder: () => Model): Model {
  const previous = kind;
  kind = id;
  try { return builder(); }
  finally { kind = previous; }
}

export function compilePose(): CompiledPose {
  const program = programs[kind];
  if (!program) throw Error('Missing precompiled pose for ' + kind);
  return program;
}
