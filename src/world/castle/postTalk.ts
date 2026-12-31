// Three fixed watchmen must keep their boots by the crank or at the
// inspection mark. Their working hands and feet belong to the station.
import { G } from '../../state';
import { clamp } from '../../util';
import type { Body, Doing } from './folk';
import { wardTalk } from './wardTalk';

/** Take a visitor at the front or the shoulder. Leave the full pivot
 * to guards with room for a turning step in the regular patrol solver. */
export function postTalk(body: Body, post: 'bridge' | 'hall' | 'receiving') {
  const { root } = body;
  const room = post === 'hall' ? 'castleKeep' : 'castle';
  const chat = wardTalk(body, 'guard', { room, role: 'guard', post });
  let turn = 0;

  function bearing(dx: number, dz: number) {
    const yaw = Math.atan2(dx, dz) - root.rotation.y;
    return Math.atan2(Math.sin(yaw), Math.cos(yaw));
  }

  function step(dt: number, ready: boolean) {
    turn = 0;
    const visitor = G.player?.obj?.position;
    if (ready && visitor && !chat.listener) {
      const dx = visitor.x - root.position.x, dz = visitor.z - root.position.z;
      // Outside direct greeting range, leave the post free for a colleague.
      if (Math.hypot(dx, dz) < 2.9 && Math.abs(bearing(dx, dz)) > 1.36) ready = false;
    }
    if (!chat.step(dt, ready)) return;
    const at = chat.listener;
    if (!at) return;
    const yaw = bearing(at.x - root.position.x, at.z - root.position.z);
    // Allow a little movement past the greeting angle before releasing.
    // Check the actual listener too, including another passing soldier.
    if (Math.abs(yaw) > 1.46) {
      chat.step(0, false);
      return;
    }
    turn = clamp(0.34 * yaw, -0.44, 0.44);
  }

  function pose(dt: number, t: number, doing: Doing, walks = true) {
    // Reuse the damped spine and neck in folk.pose. The door operators
    // reuse Doing on the very next frame, including the reach for the pin.
    const taskTurn = doing.turn;
    doing.turn += turn;
    chat.pose(dt, t, doing, walks);
    doing.turn = taskTurn;
  }

  return { step, pose };
}
