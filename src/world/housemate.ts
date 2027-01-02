import type { Errand, Stop } from './neighbourDay';

/** Only share a gesture when both residents have stopped for the same exchange. */
export function listening(a: Errand, b: Errand | null): b is Errand {
  if (!b || a.id === b.id || a.partner !== b.id || b.partner !== a.id || !a.focus || !b.focus
    || a.bed || b.bed || a.door || b.door || a.speed || b.speed) return false;
  const x = b.x - a.x, z = b.z - a.z, distance = Math.hypot(x, z);
  if (distance < 0.72 || distance > 2.4) return false;
  // A glance can make up the last thirty degrees. Someone turning away is busy.
  if (x * Math.sin(a.facing) + z * Math.cos(a.facing) < 0.866 * distance ||
      x * Math.sin(b.facing) + z * Math.cos(b.facing) > -0.866 * distance) return false;
  const speaker = a.task === 'listen' || a.task === 'point' ? a : b;
  const reply = speaker === a ? b : a;
  if (reply.task !== 'wave' && reply.task !== 'nod') return false;
  if (speaker.task === 'listen') return true;
  return speaker.task === 'point' && !!speaker.indicated && reply.task === 'nod';
}

/** Work in the person's frame even when the pair straddles the -π / π seam. */
export function lookToward(person: Stop, target: Stop) {
  const yaw = Math.atan2(target.x - person.x, target.z - person.z) - person.facing;
  return Math.atan2(Math.sin(yaw), Math.cos(yaw));
}
