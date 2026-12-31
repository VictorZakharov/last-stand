// Actor adapters call this during their normal animation pass. No subscriptions
// into a room that may already have been unloaded, no work on invisible rigs.
import type { Node } from '../engine/api/index';

export interface SocialActor {
  id: string;
  role: string;
  name?: string;
  female?: boolean;
  root: Node;
  head: Node;
  named: boolean;
  room: string;
}
export interface SocialCue {
  peer?: string;
  active: boolean;
  prompted: boolean;
  speaking: boolean;
  elapsed: number;
  open: number;
  round: number;
  brow?: number;
  smile?: number;
  look?: { x: number; y: number; z: number };
}
export interface Neighbour extends SocialActor {
  locked: boolean;
  last: number;
  busy: boolean;
  cue: SocialCue | null;
  partner?: SocialCue;
}
export const neighbours = new Map<string, Neighbour>();
let clock = 0;

/** Give a speaker time to meet a visitor's eyes. They can start speaking
 * during the last part of the turn. Use the shortest turn across north. */
export function greetingDelay(facing: number, dx: number, dz: number) {
  const angle = Math.atan2(dx, dz) - facing;
  const turn = Math.abs(Math.atan2(Math.sin(angle), Math.cos(angle)));
  return 0.12 + Math.max(0, turn - 0.92) / 3.25;
}

export function advanceSocial(dt: number) {
  clock += dt;
  for (const [id, actor] of neighbours) {
    if (clock - actor.last < 0.32) continue;
    actor.cue = null;
    actor.partner = undefined;
    neighbours.delete(id);
  }
}

export function socialActor(spec: SocialActor) {
  const actor: Neighbour = { ...spec, last: 0, busy: false, locked: false, cue: null };
  return {
    step(_dt: number, available: boolean, busy: boolean, locked = false): SocialCue | null {
      if (!available) {
        if (neighbours.get(spec.id) === actor) neighbours.delete(spec.id);
        actor.cue = null;
        actor.partner = undefined;
        return null;
      }
      actor.last = clock;
      actor.busy = busy;
      actor.locked = locked;
      if (locked) {
        actor.cue = null;
        actor.partner = undefined;
      }
      if (neighbours.get(spec.id) !== actor) neighbours.set(spec.id, actor);
      return actor.partner ?? actor.cue;
    },
  };
}
