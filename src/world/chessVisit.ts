// The room retains its board and both chairs. Pause only the opponent's ordinary job.
import { approachBoard } from '../audio/approach';
import { addressing, hush } from '../audio/speech';
import { clamp, damp } from '../util';
import { Box3, Mesh, Quat, Vec3 } from '../engine/api/index.ts';
import type { SatOn } from '../entities/models/person/worn';
import { CHESS_WALK_PACE, PLAYERS, setAway, type Villager } from '../chess/villagers';
import { G } from '../state';
import { WALK, TURN_ON_SPOT } from '../data/tavern';
import { resetPose } from '../entities/models/rig';
import { sitPose } from '../entities/models/sit';
import { boardWorld, chessSpot, chessTable } from './chessTable';
import { chessReach } from './chessReach';
import { walkPath } from './walkPath';
import { beat, chairFacing, chairHands, chairPlace, ROUND_CHAIR, type ChairPlace } from '../entities/chair';
import { seatTaken, type SeatSpot } from './seats';
import { other, type Colour } from '../chess/rules';

/** Bertram onto his stool at the board: how long he takes (s), how far on he's come round it, and how far on he starts
 *  down (shares of the way) */
const ONTO_STOOL = { takes: 1.5, there: 0.6, down: 0.42 };
/**
 * Bertram onto his stool, `u` of the way: he comes round it from behind on his own steps, then goes down. (Down from
 * 0.3 as he stepped, the pose had his legs with one foot still 20 cm behind him, and both glided round with him. He
 * gets up as `chairPlace` has it: back off it this fast, a foot was left half a metre behind him.)
 */
function ontoStool(s: SeatSpot, from: Vec3, u: number): ChairPlace {
  const back = beat(u, 0, ONTO_STOOL.there);
  return { x: from.x + (s.x - from.x) * back, z: from.z + (s.z - from.z) * back, down: beat(u, ONTO_STOOL.down, 1), foot: s.foot };
}

/** The seat at `spot` as drawn, for what hangs on whoever sits there: its top's middle, its turn and its half sizes. */
function seatUnder({ seat, yaw }: SeatSpot): SatOn | undefined {
  const point = new Vec3(), box = new Box3(), turn = new Quat().setFromAxisAngle(new Vec3(0, 1, 0), yaw), back = turn.clone().invert();
  for (const top of seat.meshes) {
    top.updateWorldMatrix(true, true);
    top.traverse((piece) => {
      if (!(piece instanceof Mesh)) return;
      const { position } = piece.geometry.attributes;
      for (let n = 0; n < position.count; n++) box.expandByPoint(point.fromBufferAttribute(position, n).applyMatrix4(piece.matrixWorld).applyQuaternion(back));
    });
  }
  if (box.isEmpty()) return undefined;
  const middle = box.getCenter(new Vec3()).setY(box.max.y).applyQuaternion(turn), size = box.getSize(new Vec3());
  return [middle.x, middle.y, middle.z, yaw, size.x / 2, size.z / 2];
}

/** how much longer than a hero Odo takes over his chair, down and up: at a hero's pace he went round it at 1.9 m/s, his
 *  legs, used to 1.2, trailed behind him, and he came round it crouched */
const ODO_SITS = 1.5;
/** how far ahead of their hips a villager's feet stand once he's sat (m) */
const SAT_FOOT = 0.28;

/** `mine`: he comes to this game's own hero (else to a partner's, who alone hears him). */
function visit(id: Villager, side: Colour, mine: boolean) {
  const venue = PLAYERS[id].home, rooms = G.arena.rooms;
  const scholar = id === 'hollis' ? rooms.library?.folk?.() : undefined;
  const keeper = id === 'bertram' ? rooms.tavern?.keeper?.() : undefined;
  const odo = id === 'odo' ? rooms.merchant?.odo?.() : undefined;
  const player = keeper ?? odo;
  const actor = scholar ?? player;
  const spot = chessSpot(other(side));
  if (!actor || !spot || seatTaken(spot, G.player)) return;
  const root = actor.root;
  if (keeper) {
    const at = rooms.tavern?.tavern?.()?.workPlace();
    if (!at) return;
    root.position.set(at.x, 0, at.z);
    root.rotation.set(0, at.facing, 0);
  }
  const position = root.position.clone(), rotation = root.quaternion.clone();
  const { yaw, hip } = spot;
  const scholarTrip = scholar && rooms.library?.rounds?.()?.takeChair(spot.seat.entry!.slide!, spot.seat.sit);
  if (scholar && !scholarTrip) return;
  spot.seat.reserved = true;
  setAway(id, true);
  const rag = keeper?.ragTucked;
  keeper?.tuckRag(true);
  // A job can be interrupted with a book, mug or tool still attached to a wrist.
  // Preserve its parent and visibility for the first frame of the resumed job.
  const props = (keeper?.handBones ?? (odo ? [odo.hands.L, odo.hands.R] : []))
    .flatMap(hand => hand.vis.parent!.children.filter(child => child !== hand.vis && child.visible));
  for (const prop of props) prop.visible = false;
  // (his own: with one made here, his legs were another solver's as he left the board and walked off, and turned 54
  // degrees at an ankle in that frame, `lab legturns --moves chessBertram`)
  const gait = player?.gait;
  let settled: SatOn | undefined;
  let elapsed = 0, sit = 0, pace = 0, progress = 0, returning = false;
  // (how far ahead of his hips his feet stand: Odo's stay put as he sits back and draws his chair in)
  let foot = odo ? 0 : SAT_FOOT;
  const feet = new Vec3(), feetWere = new Vec3();
  let goal: { x: number; z: number } | null = null;
  // (one way down and another up, which meet sat: turned back on his way down, he goes back up as he came)
  let seatPlace = keeper ? ontoStool : chairPlace;
  // Restoring a quaternion after a visit can leave x and z at half turns.
  // Turning just the middle Euler angle then turns him the other way.
  const facing = new Vec3(0, 0, 1).applyQuaternion(rotation);
  const workYaw = Math.atan2(facing.x, facing.z);
  let heading = workYaw;
  let greeted = false, glance = 0, tilt = 0;
  const listener = new Vec3();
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
    if (progress === 1) seatPlace = chairPlace;
    if (mine) hush('approach');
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
    // Hollis's root is relative to his reading desk. Compare all three to the chair in world space.
    if (mine && !greeted && !returning && elapsed > 0.25 && (!scholar || scholar.act.atChess)) {
      const at = root.getWorldPosition(listener);
      if (Math.hypot(at.x - edge.x, at.z - edge.z) < 2.4) {
        greeted = true;
        approachBoard(id, () => !returning && sit < 1);
      }
    }
    const talking = mine && addressing(id === 'hollis' ? 'scholar' : id);
    const hero = talking ? G.player.pos : null;
    if (hero) listener.copy(hero).setY(hero.y + (G.player.sitting.sat ? 1.15 : 1.55));
    if (scholar && scholarTrip) {
      for (const { joint, rest } of shoulders!) joint.position.copy(rest);
      if (!sit || returning) {
        if (scholarTrip.step(dt, returning, hero)) {
          if (returning) return true;
          sit = 1;
        }
        // His normal chair routine lifts both hands to the pages of an open
        // book. Blend into the rim pose as he releases the seat, and reverse
        // that blend when he gets up. Keep the actual reading desk untouched.
        const act = scholar.act;
        if (act.atChess && act.sit === 1 && act.reachL < 1) {
          const t = Math.min(1, (1 - act.reachL) / 0.7);
          reach.brace(t * t * (3 - 2 * t));
          root.updateMatrixWorld(true);
        }
        scholar.page.visible = false;
        return;
      }
      Object.assign(scholar.act, { handL: hands[0], handR: hands[1], look: null, grip: 0, reachL: 1, reachR: 1 });
      scholar.update(dt, hero, talking);
      scholar.page.visible = false;
    } else if (player && gait) {
      let speed = 0;
      goal = null;
      const rising = returning && progress > 0;
      if (returning && progress > 0) {
        progress = Math.max(0, progress - dt / (odo ? ROUND_CHAIR.takes[1] * ODO_SITS : 1.1));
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
          progress = Math.min(1, progress + dt / (odo ? ROUND_CHAIR.takes[0] * ODO_SITS : ONTO_STOOL.takes));
        }
      }
      if (progress > 0 || rising) {
        heading = chairFacing(spot!, progress);
        const place = seatPlace(spot!, edge, progress);
        sit = place.down;
        feetWere.copy(root.position).addScaledVector(forward, foot);
        if (odo) foot = place.foot;
        root.position.set(place.x, 0, place.z);
        // (his legs walk him round the chair as anywhere, by how the place of his feet moves, which stays put as he
        // sits back)
        if (odo) {
          feet.copy(root.position).addScaledVector(forward, foot).sub(feetWere).divideScalar(dt);
          speed = feet.length();
          if (speed > 0.01) goal = { x: feet.x, z: feet.z };
        }
      }
      // The four-player setup can use Bertram's stool as soon as he is clear of it.
      if (keeper && returning && !progress) spot!.seat.reserved = false;
      root.rotation.set(0, heading, 0);
      // Use the keeper's own arms, stride and foot planting, as on his rounds with a mug.
      if (keeper && !sit) {
        keeper.pose(dt, { speed, goal: { x: speed * Math.sin(heading), z: speed * Math.cos(heading) },
          bend: 0, crouch: 0, look: hero ? listener : null, left: null, right: null });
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
        const weight = sitPose(j, { w: sit, hip, foot, before: 0, after: 0 }, elapsed);
        // (sat too, at no weight: left out there, his legs were still a little the solver's in the last frame before)
        gait.plant(dt, goal, weight);
        // Keep the stride on the route. Share a glance between the neck and head, easing back to the board.
        if (hero) root.worldToLocal(listener);
        const yaw = hero ? Math.atan2(listener.x, listener.z) : 0;
        const pitch = hero ? Math.atan2((odo ? 1.45 : 1.6) - 0.42 * sit - listener.y, Math.hypot(listener.x, listener.z)) : 0;
        glance = damp(glance, clamp(yaw, -1.25, 1.25), 7, dt);
        tilt = damp(tilt, clamp(pitch, -0.35, 0.4), 7, dt);
        j.neck.rotation.y += glance * 0.35;
        j.head.rotation.y += glance * 0.65;
        j.head.rotation.x += tilt;
        if (sit > 0 && (returning || progress < 1)) reach.brace(sit);
        if (odo && progress > 0 && progress < 1) chairHands(spot!, progress, odo.hands.L, odo.hands.R);
      }
    }
    if (!returning && (scholar ? sit === 1 : progress === 1)) reach.update(dt, thinking, worried);
    if (keeper && sit > 0) keeper.root.updateMatrixWorld(true);
    else root.updateMatrixWorld(true);
    actor!.worn.satOn = sit > 0.5 ? (settled ??= seatUnder(spot!)) ?? null : null;
    // (its chair is drawn in with him: measured again till he's settled)
    if (scholar ? sit < 1 : progress < 1) settled = undefined;
    actor!.worn.restsAs = sit < 1 ? 'calm' : worried ? 'worried' : thinking ? 'thoughtful' : 'curious';
    // (his day's work, which steps his head, is stopped: here he stopped blinking, in the head he left it in. Up, Bertram's
    // own pose steps it: stepped here too, he blinked and his apron swung twice as fast on his way)
    if (!keeper || sit) player?.worn.frame(dt);
  }
  function end() {
    if (mine) hush('approach');
    if (shoulders) for (const { joint, rest } of shoulders) joint.position.copy(rest);
    spot!.seat.reserved = false;
    actor!.worn.satOn = null;
    actor!.worn.restsAs = 'calm';
    chairPlace(spot!, edge, 0);
    scholarTrip?.restore();
    root.position.copy(position);
    if (scholar) root.quaternion.copy(rotation);
    else root.rotation.set(0, workYaw, 0);
    for (const prop of props) prop.visible = true;
    keeper?.tuckRag(!!rag);
    keeper?.placed();
    setAway(id, false);
  }
  return { id, venue, side, update, leave, end, reach, get returning() { return returning; },
    get seated() { return !returning && (scholar ? sit === 1 : progress === 1); }, get elapsed() { return elapsed; } };
}

let guest: ReturnType<typeof visit>;
export const visiting = () => guest;
export function invitePlayer(id: Villager, side: Colour): void {
  guest ??= visit(id, side, true);
}
export function endVisit(): void {
  guest?.end();
  guest = undefined;
}

/** A villager's visit to a partner's hero, shown here by his game's word (net/chessVisitors.ts). */
const shown = new Map<Villager, NonNullable<typeof guest>>();
export function showVisit(id: Villager, side: Colour): NonNullable<typeof guest> | undefined {
  const theirs = guest?.id === id ? undefined : visit(id, side, false);
  if (theirs) shown.set(id, theirs);
  return theirs;
}
export function hideVisit(id: Villager): void {
  shown.get(id)?.end();
  shown.delete(id);
}
/** Whether villager `id` is on his way back from a game, a partner's too. */
export const headingHome = (id: Villager): boolean => !!(guest?.id === id ? guest : shown.get(id))?.returning;
/** the hand of a partner's visiting opponent in this room, for the piece he moves */
export const partnersVisitor = () => [...shown.values()].find((one) => one.seated && one.venue === G.arena.room);
