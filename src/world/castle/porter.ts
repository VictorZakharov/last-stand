// The provisioners' load is the common frame for both bodies. It never
// changes parent as the fingers close, the pair lift and the bars settle.
import { type Node, Vec3 } from '../../engine/api/index.ts';
import { clamp, smooth } from '../../util';
import { keepApart } from '../rooms';
import { folkSteps, type Body, type Doing } from './folk';
import type { CastleMats } from './mats';
import { PORTER_POST } from './outfit';
import { freight, GrainSpill, type Freight, type Load } from './porterCargo';
import { porterContact } from './porterContact';
import { porterFooting } from './porterFooting';
import { porterGrip, type Contact } from './porterGrip';
import { porterMill } from './porterMill';
import { visitorAngle } from './sentry';
import { Treads } from './treads';
import { wardTalk } from './wardTalk';

export { CASK_RADIUS, type Load } from './porterCargo';

/** Height of the bottom of the load above the bearers' floor on a level walk. */
export const carryHeight: Record<Load, number> = { chest: 0.935, basket: 0.895, barrel: 0.895, sack: 0.875 };

/** Where a porter stands in the room, independent of what he is carrying. */
export interface PorterMark {
  x: number;
  z: number;
  yaw: number;
  floor: number;
  walk?: number;
  absent?: boolean;
  stairs?: boolean;
  /** A bearer can take his end early and check his partner is ready. */
  grip?: number;
  ready?: number;
  /** Free to follow the other servant while waiting against the wall. */
  watching?: boolean;
  mill?: { grip: number; angle: number };
}

/** The base of a load in room coordinates, and the progress of the handover.
 * Grip goes 0 to 1 before lift. Let the load settle before releasing it. */
export interface Portage {
  load: Load;
  x: number;
  y: number;
  z: number;
  yaw: number;
  lift: number;
  grip: number;
  walk: number;
  blocked: boolean;
  floor?: number;
  crew?: readonly PorterMark[];
  /** Seconds after the bell on the stores hatch. */
  call?: { x: number; y: number; z: number; age: number };
  /** The second bearer steers the catch pan on the scale. */
  catcher?: { handle: Node; grip: number };
  /** Lift hands before extending over the tyres at the cart. */
  overWheel?: boolean;
  /** Slope of the loading rails, about the local transverse axis (radians). */
  pitch?: number;
  /** A little difference in the height of the two men's hands. */
  bank?: number;
  /** Turn the body of the cask about the horizontal pin in its bail (radians). */
  roll?: number;
  brokenSeal?: boolean;
  /** A tear leaves a slack fold even after the loose grain runs out. */
  split?: boolean;
  damage?: number;
  spillAge?: number;
  /** Surface of the catch bowl in the room. */
  spillY?: number;
}

/** The same physical props stay on the deck, the scale or a shelf between tasks. */
export interface Porters {
  cargo: Record<Load, Node>;
  crew: Node[];
  /** Adjust a boot to the passage's treads before placing the contact shadows. */
  pose(dt: number, t: number, job: Portage | null, after?: (i: number, body: Body) => void): void;
  contacts(): Contact[];
}

/** Stand outside the hubs at each end of the chest. One man takes a smaller
 * parcel from behind. His free approach can use this same spot as a destination. */
export function porterMark(load: Load, x: number, z: number, yaw: number, index: number) {
  const side = load === 'chest' ? (index ? 1 : -1) : 0;
  const c = Math.cos(yaw), s = Math.sin(yaw);
  const back = side ? 0 : 0.545;
  return { x: x + side * c * 0.92 - back * s, z: z - side * s * 0.92 - back * c, yaw: yaw - side * Math.PI / 2 };
}

function bearer(body: Body, index: number, chat: ReturnType<typeof wardTalk>, mill?: ReturnType<typeof porterMill>) {
  const { root } = body;
  const hands = porterGrip(body);
  const footing = porterFooting(body);
  const eyes = new Vec3();
  const goal = { x: 0, z: 0 };
  const doing: Doing = { left: null, right: null, speed: 0, goal, lean: 0, turn: 0, look: null };
  let stairs: Treads | undefined;
  let placed = false;
  let lastPose = -Infinity;
  let waiting = 0;
  function pose(dt: number, t: number, job: Portage | null, goods: Freight | null): void {
    const mark = job?.crew?.[index];
    const work = mark?.mill;
    if (mill) mill.wheel.rotation.y = work?.angle ?? 0;
    const pan = index === 1 ? job?.catcher : undefined;
    const grips = work ? mill?.handles : pan ? { L: pan.handle } : goods?.handles[index];
    if (!job || mark?.absent || (!mark && !grips)) {
      root.visible = false;
      chat.step(dt, false);
      placed = false;
      return;
    }
    const { x, z, yaw } = mark ?? porterMark(job.load, job.x, job.z, job.yaw, index);
    const floor = mark?.floor ?? job.floor ?? 0;
    const grip = grips ? clamp(work?.grip ?? pan?.grip ?? mark?.grip ?? job.grip, 0, 1) : 0;
    const lift = work || pan ? 0 : clamp(job.lift, 0, 1);
    const bending = smooth(clamp(grip / 0.68, 0, 1)) * (1 - lift);
    const burden = lift * grip;
    // The outer carrier travels farther round a turn. Feed the velocity of
    // his own boots to the same planted gait that walks Odo and Bertram.
    const dx = x - root.position.x, dz = z - root.position.z;
    // A camera cut can ask the room to redraw this same instant. Replanting
    // here erased the village gait after every step in recorded walks.
    if (dt === 0 && placed && t === lastPose && !dx && !dz && yaw === root.rotation.y && floor === root.position.y)
      return;
    lastPose = t;
    const reset = !placed || dt <= 0 || Math.hypot(dx, dz) > dt * 3;
    const travel = job.blocked ? 0 : mark?.walk ?? (grips ? job.walk : 0);
    if (reset) {
      body.gait.place();
      goal.x = travel * Math.sin(yaw);
      goal.z = travel * Math.cos(yaw);
    } else {
      goal.x = dx / dt;
      goal.z = dz / dt;
    }
    doing.speed = Math.hypot(goal.x, goal.z);
    root.visible = true;
    root.position.set(x, floor, z);
    root.rotation.y = yaw;
    placed = true;
    const sideways = clamp((goal.x * Math.cos(yaw) - goal.z * Math.sin(yaw)) * 1.6, -1, 1);
    doing.lean = (pan ? 0.24 : 0.29) * bending + 0.038 * burden;
    doing.turn = sideways * 0.067 * burden;
    doing.glance = sideways * 0.72 * burden;
    doing.roll = 0.009 * Math.sin(t * 2.1 + index) * burden;
    doing.nod = -0.035 * burden + 0.015 * grip * Math.sin(t * 2.4 + index);
    // A short look to one side during long waits. Let the ordinary gaze
    // damping bring the head back as soon as the next job starts.
    waiting = reset || grip || doing.speed > 0.025 ? 0 : waiting + dt;
    const other = mark?.watching ? job.crew?.[1 - index] : undefined;
    const follow = other && !other.absent && !grip
      ? visitorAngle(other.x - x, other.z - z, other.floor - floor, yaw) : null;
    if (waiting > 2 && follow === null && !job.call) {
      const watch = (waiting - 2) / (index ? 13.3 : 15.7);
      const glance = (watch % 1) * 12 - (index ? 4 : 1);
      const attention = smooth(clamp(glance * 1.4, 0, 1)) * smooth(clamp(2.16 - glance, 0, 1));
      doing.glance += (Math.floor(watch + index) % 2 ? -0.31 : 0.26) * attention;
      doing.nod += 0.058 * attention;
    }
    if (job.call && !grip) {
      const { age, x, y, z } = job.call;
      const delay = age - (index ? 0.16 : 0.38);
      const partner = job.crew![1 - index];
      if (delay <= 0) doing.look = null;
      else if (delay < 1.34) doing.look = eyes.set(x, y, z);
      else {
        doing.look = eyes.set(partner.x, partner.floor + 1.56, partner.z);
        doing.nod = 0.11 * Math.sin(Math.PI * clamp((delay - 1.51) / 0.59, 0, 1));
      }
    }
    else if (work && grip) {
      doing.lean = (0.221 - 0.063 * Math.cos(work.angle)) * bending;
      doing.turn = -0.074 * Math.sin(work.angle) * grip;
      doing.look = eyes.set(x + 0.2, floor + 1, z - 0.49);
    }
    else if (mark?.ready) {
      doing.look = eyes.set(job.x, job.y + 0.32 + 0.65 * mark.ready, job.z);
      doing.nod += 0.11 * mark.ready;
    }
    else if (grip && pan) doing.look = eyes.set(job.x, job.y + 0.105, job.z - 0.14);
    else if (grip && !lift) doing.look = eyes.set(job.x, job.y + 0.32, job.z);
    else if (grip && job.blocked) doing.look = eyes.set(job.x, floor + 1.48, job.z);
    else if (follow !== null) {
      // Watch his partner's face. Leave the feet planted and let the
      // normal eye and neck damping release the glance as he passes.
      doing.look = eyes.set(x + 5 * Math.sin(follow), floor + 1.56, z + 5 * Math.cos(follow));
    }
    else doing.look = null;
    if (!mark?.stairs) stairs = undefined;
    doing.stair = mark?.stairs ? (stairs ??= new Treads(body.gait.legs.measureFeet())) : undefined;
    root.userData.householdStair = !!mark?.stairs;
    // Only when waiting with both hands free. The crew call, the next
    // approach and either end of a lift take precedence over conversation.
    chat.step(dt, waiting > 0.65 && !job.call && !mark?.stairs && !mark?.ready && !work && !pan && !mark?.watching);
    chat.pose(dt, t, doing);
    if (!doing.stair) footing(dt, reset);
    hands.pose(grip ? grips : undefined, grip, lift, !work && !!job.overWheel, !!work);
  }
  return { body, root, ankles: [body.j.ankleL, body.j.ankleR], pose, read: hands.read };
}

/** Build the four consignments and both bearers in the room's opening slices. */
export function* porters(parent: Node, mats: CastleMats, station: keyof typeof PORTER_POST = 'ward'):
  Generator<void | PromiseLike<unknown>, Porters, undefined> {
  const chest = freight(parent, mats, 'chest');
  yield;
  const sack = freight(parent, mats, 'sack');
  const spill = new GrainSpill(sack.root, mats);
  yield;
  const basket = freight(parent, mats, 'basket');
  yield;
  const barrel = freight(parent, mats, 'barrel');
  yield;
  const goods = { chest, sack, basket, barrel };
  const carriers: ReturnType<typeof bearer>[] = [];
  for (const id of ['carrier', 'quartermaster'] as const) {
    const body = yield* folkSteps(id, undefined, PORTER_POST[station]);
    if (station === 'cellar') body.head?.setHair(id === 'carrier' ? [0.57, 0.33, 0.17] : [0.23, 0.17, 0.13]);
    if (station === 'kitchen') body.head?.setHair(id === 'carrier' ? [0.49, 0.43, 0.37] : [0.39, 0.24, 0.15]);
    body.root.name = 'provision porter ' + carriers.length;
    body.root.visible = false;
    keepApart(body.root);
    parent.add(body.root);
    const mill = station === 'ward' ? porterMill(parent, mats, carriers.length) : undefined;
    const room = station === 'ward' ? 'castle' : station === 'cellar' ? 'castleCellars' : 'castleKeep';
    const chat = wardTalk(body, id, { room, role: 'porter', post: carriers.length });
    carriers.push(bearer(body, carriers.length, chat, mill));
    yield;
  }
  const contacts = porterContact(parent, carriers, station === 'ward');
  return {
    cargo: { chest: chest.root, sack: sack.root, basket: basket.root, barrel: barrel.root },
    crew: carriers.map(person => person.root),
    pose(dt, t, job, after) {
      const active = job ? goods[job.load] : null;
      if (active && job) {
        active.root.position.set(job.x, job.y, job.z);
        active.root.rotation.set(job.pitch ?? 0, job.yaw, job.bank ?? 0, 'YXZ');
        if (active.roll) active.roll.rotation.x = job.roll ?? 0;
      }
      basket.seal!(!!job?.brokenSeal);
      const damage = job?.load === 'sack' ? clamp(job.damage ?? 0, 0, 1) : 0;
      const opening = Math.max(damage, job?.split ? 0.38 : 0);
      sack.seam!.visible = opening > 0;
      sack.seam!.scale.x = opening;
      spill.show(job?.spillAge ?? 0, damage, job?.spillY == null ? 0 : job.spillY - job.y);
      for (let i = 0; i < carriers.length; i++) {
        const person = carriers[i];
        person.pose(dt, t, job, active);
        if (after && person.root.visible) after(i, person.body);
      }
      contacts();
    },
    contacts() {
      const results: Contact[] = [];
      for (const person of carriers) if (person.root.visible) person.read(results);
      return results;
    },
  };
}
