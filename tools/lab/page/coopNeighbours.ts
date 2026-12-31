// Two visitors on opposite sides of Piers. Each page measures its own posed head
// against the hero it shows, including the game's delayed copy of a partner.
import { faceCamera, settleCamera } from '../../../src/core/renderer';
import { useOffered } from '../../../src/game/keyTakers';
import { neighbours } from '../../../src/game/social';
import { weather } from '../../../src/game/weatherState';
import { placeLife } from '../../../src/net/placeLife';
import { G } from '../../../src/state';
import { groundHeight } from '../../../src/world/ground';
import { heroesHere } from '../../../src/world/heroesHere';
import type { Lab } from './lab';
import { Vec3 } from './sceneApi.ts';

function piers() {
  const actor = neighbours.get('village:west');
  if (!actor || !actor.root.visible || actor.room !== 'village') throw new Error('lab: missing Piers by the fountain');
  return actor;
}

/** Approach from the west or east, leaving the lane up to the Hall clear. */
export function coopNeighbourStand(_lab: Lab, { side, gate }: { side: number; gate?: boolean }): void {
  const speaker = gate ? neighbours.get('castle:guard:bridge') : piers();
  if (!speaker) throw Error('lab: bridge watch not ready');
  const at = speaker.root.getWorldPosition(new Vec3());
  const yaw = speaker.root.rotation.y + Math.sign(side) * 0.58;
  const x = at.x + (gate ? Math.sin(yaw) * Math.abs(side) : side) * 1.6;
  const z = at.z + (gate ? Math.cos(yaw) * Math.abs(side) * 1.6 : -0.72);
  const facing = Math.atan2(at.x - x, at.z - z);
  G.player.walkTo = null;
  G.player.sitting.clear();
  G.player.place(new Vec3(x, groundHeight(x, z), z), facing);
  faceCamera(facing);
  settleCamera(G.player.pos);
}

/** The canary turns the listening copy away for this reading only. */
export function coopNeighbourSeen(_lab: Lab,
  { remote, canary, gate }: { remote: boolean; canary: boolean; gate?: boolean }) {
  const actor = gate ? neighbours.get('castle:guard:bridge') : piers();
  if (!actor) throw Error('lab: missing bridge guard ' + [...neighbours.keys()]);
  const { root, head, cue, busy } = actor;
  const locked = actor.locked || !!actor.partner?.prompted;
  const partner = heroesHere()[1]?.player;
  const target = remote ? partner : G.player;
  if (!target || !partner || !placeLife.shared) throw new Error('lab: no partner in the village');
  const yaw = root.rotation.y;
  try {
    if (canary) root.rotation.y += Math.PI;
    const dir = head.getWorldDirection(new Vec3());
    const to = target.obj.position.clone().sub(head.getWorldPosition(new Vec3()));
    const angle = Math.atan2(dir.x * to.z - dir.z * to.x, dir.x * to.x + dir.z * to.z);
    const { x, z } = root.position;
    return {
      x, z, lead: placeLife.leads, busy, locked, asked: !!cue?.prompted, talk: useOffered()?.verb === 'Talk',
      error: Math.abs(angle) * 180 / Math.PI, distance: Math.hypot(to.x, to.z),
      shelter: weather.shelter, rain: weather.rain, sky: weather.time,
    };
  } finally {
    if (canary) root.rotation.y = yaw;
  }
}

/** Advance only the lead's sky. Leave the next ordinary 16 s sky report,
 * its transit and catch-up, and the villagers' reactions to the games. */
export function coopNeighbourStorm(): number {
  if (!placeLife.leads) throw new Error('lab: the visiting game cannot start the storm');
  if (weather.time >= 151) throw new Error('lab: the village missed the dry approach');
  weather.step(164 - weather.time, true);
  return 16 - placeLife.time % 16;
}
