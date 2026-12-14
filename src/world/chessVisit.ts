// The room retains its board and both chairs. Pause only the opponent's ordinary job.
import { Vec3 } from '../engine/api/index.ts';
import { CHESS_WALK_PACE, PLAYERS, setAway, type Villager } from '../chess/villagers';
import { G } from '../state';
import { WALK, TURN_ON_SPOT } from '../data/tavern';
import { resetPose } from '../entities/models/rig';
import { FolkGait } from '../entities/models/folkGait';
import { sitPose } from '../entities/models/sit';
import { boardWorld, chessSpot, chessTable } from './chessTable';
import { chessReach } from './chessReach';
import { walkPath } from './walkPath';
import { chairFacing, chairHands, chairPose } from '../entities/chair';
import { seatTaken } from './seats';
import { other, type Colour } from '../chess/rules';

function visit(id: Villager, side: Colour) {
  const venue = PLAYERS[id].home, rooms = G.arena.rooms;
  const scholar = id === 'hollis' ? rooms.library.folk?.() : undefined;
  const keeper = id === 'bertram' ? rooms.tavern.keeper?.() : undefined;
  const odo = id === 'odo' ? rooms.merchant.odo?.() : undefined;
  const player = keeper ?? odo;
  const actor = scholar ?? player;
  const spot = chessSpot(other(side));
  if (!actor || !spot || seatTaken(spot, G.player)) return;
  const root = actor.root, position = root.position.clone(), rotation = root.quaternion.clone();
  const { yaw, hip } = spot;
  const scholarTrip = scholar && rooms.library.rounds?.()?.takeChair(spot.seat.entry!.slide!, spot.seat.sit);
  if (scholar && !scholarTrip) return;
  spot.seat.reserved = true;
  setAway(id);
  const rag = keeper?.ragTucked;
  keeper?.tuckRag(true);
  // A job can be interrupted with a book, mug or tool still attached to a wrist.
  // Preserve its parent and visibility for the first frame of the resumed job.
  const props = (keeper?.handBones ?? (odo ? [odo.hands.L, odo.hands.R] : []))
    .flatMap(hand => hand.vis.parent!.children.filter(child => child !== hand.vis && child.visible));
  for (const prop of props) prop.visible = false;
  const gait = player && new FolkGait(player.joints);
  let elapsed = 0, sit = 0, pace = 0, progress = 0, returning = false;
  // Restoring a quaternion after a visit can leave x and z at half turns.
  // Turning just the middle Euler angle then turns him the other way.
  const facing = new Vec3(0, 0, 1).applyQuaternion(rotation);
  const workYaw = Math.atan2(facing.x, facing.z);
  let heading = workYaw;
  const forward = new Vec3(Math.sin(yaw), 0, Math.cos(yaw));
  const left = new Vec3(forward.z, 0, -forward.x);
  const hands = [1, -1].map(side => ({
    at: new Vec3(spot.x, chessTable()!.top + 0.055, spot.z).addScaledVector(forward, 0.33).addScaledVector(left, side * 0.21),
    fingers: forward.clone().multiplyScalar(0.43).addScaledVector(left, -side).normalize(), palm: new Vec3(0, -1, 0),
  }));
  const reach = chessReach(spot, scholar?.hands ?? keeper?.handBones ?? [odo!.hands.L, odo!.hands.R], boardWorld(), true);
  // Unlike resetPose, the scholar's seated reading loop resets only rotations. A
  // reach's shoulder extension must never become the next frame's starting point.
  const shoulders = scholar?.hands.map(h => {
    const joint = h.vis.parent!.parent!.parent!;
    return { joint, rest: joint.position.clone() };
  });
  // Approach a backed chair from its open side. Step across the seat only during the sit.
  const edge = new Vec3(spot.fx, 0, spot.fz);
  const route = scholar ? [] : walkPath(position.x, position.z, edge.x, edge.z, 0.24);
  function leave() {
    if (returning) return;
    returning = true;
    if (!scholar) {
      const at = progress > 0 ? edge : root.position;
      route.length = 0;
      route.push(...walkPath(at.x, at.z, position.x, position.z, 0.24));
    }
  }
  function turn(to: number, dt: number) {
    const by = to - heading;
    const angle = Math.atan2(Math.sin(by), Math.cos(by));
    const limit = (pace > 0.1 ? WALK.turn : TURN_ON_SPOT) * dt;
    heading += Math.max(-limit, Math.min(limit, angle));
    return Math.abs(angle);
  }
  function update(dt: number, thinking = false, worried = false) {
    if (dt <= 0) return;
    elapsed += dt;
    if (scholar && scholarTrip) {
      for (const { joint, rest } of shoulders!) joint.position.copy(rest);
      if (!sit || returning) {
        if (scholarTrip.step(dt, returning)) {
          if (returning) return true;
          sit = 1;
        }
        scholar.page.visible = false;
        return;
      }
      Object.assign(scholar.act, { handL: hands[0], handR: hands[1], look: null, grip: 0, reachL: 1, reachR: 1 });
      scholar.update(dt, null, false);
      scholar.page.visible = false;
    } else if (player && gait) {
      let speed = 0;
      const rising = returning && progress > 0;
      if (returning && progress > 0) {
        progress = Math.max(0, progress - dt / (odo ? 2.1 : 1.1));
      } else if (route.length) {
        const [x, z] = route[0], dx = x - root.position.x, dz = z - root.position.z;
        const dist = Math.hypot(dx, dz);
        if (dist < (route.length > 1 ? 0.1 : 0.012)) route.shift();
        else {
          const off = turn(Math.atan2(dx, dz), dt);
          const target = Math.min(WALK.speed * (returning ? 1 : CHESS_WALK_PACE), route.length > 1 ? Infinity : Math.sqrt(2 * WALK.accel * dist))
            * Math.max(0, Math.cos(off));
          pace += Math.max(-1.5 * WALK.accel * dt, Math.min(WALK.accel * dt, target - pace));
          speed = Math.min(pace, dist / dt);
          root.position.x += speed * dt * dx / dist;
          root.position.z += speed * dt * dz / dist;
        }
      } else {
        pace = 0;
        if (progress > 0 || turn(returning ? workYaw : chairFacing(spot!, 0), dt) < 0.08) {
          if (returning) return true;
          progress = Math.min(1, progress + dt / (odo ? 2.35 : 1.25));
        }
      }
      if (progress > 0 || rising) {
        heading = chairFacing(spot!, progress);
        const { down, back, out } = chairPose(spot!, progress);
        sit = down;
        root.position.set(edge.x + (spot!.x - edge.x) * back, 0, edge.z + (spot!.z - edge.z) * back)
          .addScaledVector(forward, -out);
      }
      root.rotation.set(0, heading, 0);
      // Use the keeper's own arms, stride and foot planting, as on his rounds with a mug.
      if (keeper && !sit) {
        keeper.pose(dt, { speed, goal: { x: speed * Math.sin(heading), z: speed * Math.cos(heading) },
          bend: 0, crouch: 0, look: null, left: null, right: null });
      } else {
        const j = player.joints;
        resetPose(j);
        gait.advance(dt, speed);
        j.shoulderL.rotation.z = 0.2;
        j.shoulderR.rotation.z = -0.2;
        j.elbowL.rotation.x = j.elbowR.rotation.x = -0.28 - sit * 0.97;
        j.shoulderL.rotation.x = j.shoulderR.rotation.x = -0.3 * sit;
        j.neck.rotation.x = sit * (0.23 + 0.06 * Math.sin(elapsed * 1.4));
        gait.cycle();
        gait.standOrWalk(gait.stands(speed));
        const weight = sitPose(j, { w: sit, hip, foot: 0.28, before: 0, after: 0 }, elapsed);
        if (weight) gait.plant(dt, null, weight);
        if (sit > 0.45 && (returning || progress < 1)) reach.brace((sit - 0.45) / 0.55);
        if (odo && progress > 0 && progress < 1) chairHands(spot!, progress, odo.hands.L, odo.hands.R);
      }
    }
    if (!returning && (scholar ? sit === 1 : progress === 1)) reach.update(dt, thinking, worried);
    if (keeper && sit > 0) keeper.dressSeated();
    else root.updateMatrixWorld(true);
  }
  function end() {
    if (shoulders) for (const { joint, rest } of shoulders) joint.position.copy(rest);
    spot!.seat.reserved = false;
    chairPose(spot!, 0);
    scholarTrip?.restore();
    root.position.copy(position);
    if (scholar) root.quaternion.copy(rotation);
    else root.rotation.set(0, workYaw, 0);
    for (const prop of props) prop.visible = true;
    keeper?.tuckRag(!!rag);
    keeper?.placed();
    setAway(null);
  }
  return { id, venue, side, update, leave, end, reach, get returning() { return returning; },
    get seated() { return !returning && (scholar ? sit === 1 : progress === 1); }, get elapsed() { return elapsed; } };
}

let guest: ReturnType<typeof visit>;
export const visiting = () => guest;
export function invitePlayer(id: Villager, side: Colour): void {
  if (!guest) guest = visit(id, side);
}
export function endVisit(): void {
  guest?.end();
  guest = undefined;
}
