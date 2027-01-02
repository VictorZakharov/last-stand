// Absolute shop time, like a receipt. Visiting another room, tab suspension
// and missed frames must never hold up a paid delivery.
import { courierMark, type CourierMark } from './homeCourierMarks.ts';
import { homeCourierPath as route } from './homeCourierPath.ts';

const ramp = (n: number) => Math.max(0, Math.min(1, n));
const ease = (n: number) => ramp(n) ** 2 * (3 - 2 * ramp(n));
function turn(from: number, to: number, mix: number) {
  return from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * ease(mix);
}

// A trapezoidal speed curve. The two views of the doorstep overlap by
// 2.3m at constant speed, with no easing to a stop in the doorway.
function walk(length: number, speed: number, start = .38, end = .42) {
  const seconds = length / speed + (start + end) / 2;
  return {
    seconds,
    at(time: number) {
      const t = Math.max(0, Math.min(time, seconds)), left = seconds - t;
      if (t < start) return { d: speed * t * t / (2 * start), speed: speed * t / start };
      if (left < end) return { d: length - speed * left * left / (2 * end), speed: speed * left / end };
      return { d: speed * (t - start / 2), speed };
    },
  };
}

const out = walk(route.outbound.length, 1.48, .65, .76);
const back = walk(route.returning.length, 1.54, .71, .6);
const toPin = walk(route.tetherDistance, .76, .21, .23);
const toPack = walk(route.toPack.length - route.tetherDistance, .64, .18, .22);
const across = .72, away = .72;
const toDoor = walk(route.toDoor.length, across, .46, 0);
const inside = walk(route.inside.length, across, 0, .46);
const fromDrop = walk(route.fromDrop.length, away, .52, 0);
const fromDoor = walk(route.fromDoor.length, away, 0, .42);

const halt = out.seconds, approach = halt + .37, pin = approach + toPin.seconds;
const sidestep = pin + 1.18, reach = sidestep + toPack.seconds + .18;
const raise = reach + .77, carry = raise + 1.25;
const through = carry + toDoor.seconds - 2.3 / across;
const lower = through + inside.seconds + .18;
const landed = lower + 1.56;
const leave = landed + 1.21, outside = leave + fromDrop.seconds - 2.3 / away;
const backAtPack = outside + fromDoor.seconds, untie = backAtPack + toPack.seconds;
const lead = untie + 1.18, homeward = lead + toPin.seconds + .32;
const end = homeward + back.seconds;

export const courierTimes = { halt, pin, reach, raise, carry, through, lower, landed, leave, outside, homeward, end };

type Leg = { at(metres: number): CourierMark };
function along(leg: Leg, move: ReturnType<typeof walk>, time: number, base = 0, direction = 1) {
  const { d, speed } = move.at(time);
  return { ...leg.at(base + d * direction), speed };
}
const rest = route.outbound.at(route.outbound.length);
const beside = courierMark(rest, 'lift'), tether = courierMark(rest, 'tether');
const forward = courierMark(rest, 'lead'), setDown = route.inside.at(route.inside.length);

/** Face the pin during the brief steps beside the saddle. */
function saddle(time: number, returning: boolean) {
  const t = returning ? homeward - time - .32 : time - approach;
  const second = t - toPin.seconds - (sidestep - pin);
  const w = second < 0 ? along(route.toPack, toPin, t)
    : along(route.toPack, toPack, second, route.tetherDistance);
  w.yaw = turn(forward.yaw, tether.yaw, (t + .32) / (toPin.seconds * .83 + .32));
  return w;
}

function door(t: number, near: number, far: number) {
  return ease((t - near + .85) / .66) * ease((far + .93 - t) / .72);
}

export function courierFrame(t: number, indoors: boolean, offset = 0) {
  const donkey = t < halt ? along(route.outbound, out, t)
    : t < homeward ? { ...rest, speed: 0 } : along(route.returning, back, t - homeward);
  let worker: CourierMark;
  if (t < halt || t >= homeward) worker = courierMark(donkey, 'lead');
  else if (t < reach) worker = saddle(t, false);
  else if (t < carry) worker = { ...beside, yaw: turn(beside.yaw, route.toDoor.at(0).yaw, (t - raise - .5) / .96) };
  else if (t < leave) {
    if (indoors) {
      worker = along(route.inside, inside, t - through);
      const arrival = lower - .18;
      worker.yaw = turn(worker.yaw, setDown.yaw, (t - arrival + .48) / .48);
    } else {
      worker = along(route.toDoor, toDoor, t - carry);
      worker.yaw = turn(beside.yaw, worker.yaw, (t - raise - .5) / .96);
    }
  } else if (t < backAtPack) {
    worker = indoors ? along(route.fromDrop, fromDrop, t - leave) : along(route.fromDoor, fromDoor, t - outside);
    if (indoors) worker.yaw = turn(turn(setDown.yaw, 0, (t - leave - .04) / .89),
      worker.yaw, (t - leave - .78) / .5);
    else worker.yaw = turn(worker.yaw, tether.yaw, (t - backAtPack + .92) / .92);
  } else worker = saddle(t, true);

  const here = indoors ? t >= through && t <= leave + fromDrop.seconds
    : t <= carry + toDoor.seconds || t >= outside;
  if (offset && indoors) {
    const adjustment = ease((t - through - 3.2) / (lower - through - 3.6)) *
      ease((outside - t) / (outside - leave - .25));
    worker.z += offset * adjustment;
  }
  return {
    worker, donkey, drop: offset ? { ...route.drop, z: route.drop.z + offset } : route.drop, here,
    lead: Math.max(ramp((sidestep - t - .09) / 1.0), ramp((t - untie - .09) / 1.0)),
    grip: Math.min(ramp((t - reach) / .72), ramp((landed + 1.03 - t) / .94)),
    carry: ramp((t - raise) / .85), placed: ramp((t - lower) / (landed - lower)),
    swing: Math.max(door(t, through, carry + toDoor.seconds), door(t, outside, leave + fromDrop.seconds)),
  };
}
