// There is time to talk after the clerk records one lot and before the
// next reaches the scale. The yard clock never waits for a conversation.
import { Vec3, type Node } from '../../engine/api/index';
import { socialActor, type SocialCue } from '../../game/social';
import { G } from '../../state';
import { clamp } from '../../util';
import { greeting } from '../neighbourFace';
import { RECEIPT } from './dayBook';
import type { Body, Doing } from './folk';
import { hitchAt } from './freightHitch';
import type { Merchant } from './freightOrigins';
import { handover, SESSIONS } from './inspection';
import { castleTalk } from './talking';

const breaks = [RECEIPT.sack, RECEIPT.barrel, RECEIPT.basket].map(({ weigh }, i) =>
  ({ start: SESSIONS[i + 1].end + 1, end: weigh - 6 }));
const near = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle));

function timeLeft(t: number) {
  for (const { start, end } of breaks) if (t >= start && t < end) return end - t;
  return 0;
}

function waiting(root: Node, t: number) {
  if (G.arena?.room !== 'castle' || castleTalk.with) return false;
  for (let n: Node | null = root; n; n = n.parent) if (!n.visible) return false;
  return hitchAt(t).release === 1 && handover(t).rest === 1;
}

/** Share the outfit and skeleton, but never a portrait or a visitor's
 * recollections between merchants. Only the yard has this adapter. */
export function freightTalk(body: Body) {
  const { root } = body, eye = new Vec3();
  function seat(merchant: Merchant) {
    const { name, role } = merchant;
    const actor = socialActor({ id: 'castle:rowan:' + name.toLowerCase(), name, named: false,
      role: 'rowan', room: 'castle', root, head: body.j.head });
    return { merchant, actor, face: greeting(body, role, name === 'Rowan') };
  }
  let visitor: ReturnType<typeof seat> | undefined;
  let cue: SocialCue | null = null;
  let pivot = 0, speaking = 0;

  function clear(release = false) {
    visitor?.actor.step(0, false, false);
    visitor?.face(null);
    visitor = undefined;
    cue = null;
    speaking = 0;
    if (!release) pivot = 0;
  }

  function step(dt: number, t: number, who: Merchant, escorted: boolean, fresh: boolean) {
    if (fresh || escorted || visitor && who !== visitor.merchant) clear();
    const left = timeLeft(t);
    // Let a last sentence finish, without inviting another question
    // while the porters are bringing the next parcel onto the pan.
    if (escorted || !left || (left < 8 && !cue?.speaking) || !waiting(root, t)) {
      if (visitor) clear(true);
      return;
    }
    visitor ??= seat(who);
    const next = visitor.actor.step(dt, true, false);
    cue = next?.active ? next : null;
    visitor.face(cue);
    speaking = cue?.speaking ? speaking + dt : 0;
  }

  function pose(dt: number, doing: Doing) {
    if (!cue && !pivot) return;
    // The open paving is behind the driver. Turn on planted feet,
    // leaving the last part to the neck. Unwrap about the current
    // stance when the visitor crosses directly behind the wagon.
    let target = 0;
    if (cue?.look) {
      const at = cue.look;
      const angle = Math.atan2(at.x - root.position.x, at.z - root.position.z) - root.rotation.y;
      target = 0.76 * (pivot + near(angle - pivot));
      doing.look = eye.set(at.x, at.y, at.z);
      doing.glance = 0;
      const age = speaking || cue.elapsed;
      doing.nod = (speaking ? -0.06 : 0.09) * Math.sin(Math.PI * clamp((age - 0.18) / 0.58, 0, 1)) ** 2;
    }
    pivot += clamp((target - pivot) * (1 - Math.exp(-7 * dt)), -3.3 * dt, 3.3 * dt);
    if (!cue && Math.abs(pivot) < 0.001) pivot = 0;
    root.rotation.y += pivot;
  }

  return { step, pose, clear };
}
