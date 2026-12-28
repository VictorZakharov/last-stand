// One trolley comes through the larder wall. After issue the same trolley
// goes back loaded to the kitchen lift. Replay the carry from the other end,
// but turn the unladen crew into the direction of their walk each time.
import { clamp, smooth } from '../../util';
import { callAt, GOODS, ISSUE, manifest, RECEIPT, TRANSFER, type Goods } from './dayBook';
import { carryHeight, porterMark, type Portage, type PorterMark } from './porter';

export const RAIL = { from: -15.48, x: -13.8, z: -3.10, stop: -2.32, high: 0.69 };
export const BINS = {
  chest: { x: RAIL.x, z: 1.29 }, sack: { x: -12.03, z: -0.69 },
  barrel: { x: -11.29, z: -0.69 }, basket: { x: -10.55, z: -0.69 },
};
const north = Math.PI, east = Math.PI / 2;
const unit = (at: number, a: number, b: number) => clamp((at - a) / (b - a), 0, 1);
export const eased = (at: number, a: number, b: number) => smooth(unit(at, a, b));
const mix = (a: number, b: number, f: number) => a + (b - a) * f;
const angle = (from: number, to: number, f: number) =>
  from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * f;

/** The tray and the bearers both ease on and off with a steady pace between. */
export function walk(t: number, from: number, to: number): number {
  const u = unit(t, from, to), ramp = Math.min(0.45 / (to - from), 0.4);
  const near = Math.min(u, 1 - u), a = Math.min(1, near / ramp);
  const s = near < ramp ? ramp * a ** 3 * (1 - a * 0.5) : near - ramp / 2;
  return u < 0.5 ? s / (1 - ramp) : 1 - s / (1 - ramp);
}

/** The pallet slides broadside off the iron bed at the right-angle bend.
 * Its skids stay square while the direction of travel changes. */
export function palletAt(u: number) {
  const t = u < 1 ? u : 2.04 - u;
  const along = walk(t, -3.49, -1.46), across = walk(t, -1.42, 0);
  const shutter = eased(t, -4, -3.5) * eased(t, -1.32, -1.85);
  return { x: mix(RAIL.from, RAIL.x, along), z: mix(RAIL.z, RAIL.stop, across), along, across, shutter };
}

export const HOME = [-1, 1].map(s => ({
  x: RAIL.x + s * 0.92, z: 0.34, yaw: -s * east, floor: 0,
}));

function leg(t: number, a: PorterMark, b: PorterMark, reverse: boolean, start: number, end: number, pivot = 0.34): PorterMark {
  const f = walk(t, start + pivot, end - pivot);
  const head = Math.atan2(b.x - a.x, b.z - a.z) + (reverse ? north : 0);
  const yaw = angle(angle(a.yaw, head, eased(t, start, start + 0.76)), b.yaw, eased(t, end - 0.76, end));
  return { x: mix(a.x, b.x, f), z: mix(a.z, b.z, f), floor: 0, yaw };
}

function porter(load: Goods, u: number, x: number, z: number, yaw: number, i: number, out: boolean) {
  const home = HOME[i];
  if (load !== 'chest' && i) return home;
  if (u < 0) {
    const start = { ...porterMark(load, RAIL.x, RAIL.stop, yaw, i), floor: 0 };
    return leg(u, home, start, out, -4, 0);
  }
  const at = { ...porterMark(load, x, z, yaw, i), floor: 0 };
  if (u <= 8.8) return at;
  if (load === 'chest') return leg(u, at, home, out, 8.8, 11.3);
  const bend = { x: RAIL.x - 0.1, z: -1.55, floor: 0, yaw: out ? east : -east };
  // Turn into the first step with empty hands. Keep the same amount of
  // walking time between the rack and bend, then slow the last two metres.
  const turn = 12.7;
  return u < turn ? leg(u, at, bend, out, 8.8, turn, 0.19) : leg(u, bend, home, out, turn, 15.85);
}

export interface Run {
  load: Goods;
  u: number;
  out: boolean;
}

/** A rejected consignment never reaches the larder. The adjoining west
 * store instead sends its own reserve out just before the kitchen call. */
export function putAway(index: number, load: Goods) {
  const { kit, rejected } = manifest(index, load);
  // Bring the kitchen's share from reserve once the goods lift is free.
  return kit ? ISSUE - 72 : rejected ? ISSUE - 40 : RECEIPT[load].store;
}

/** Four possible entries and four calls for stores per half hour. */
export function runAt(index: number, time: number): Run | undefined {
  for (const load of GOODS) {
    const received = time - putAway(index, load);
    if (received >= -4 && received <= 15.85) {
      return { load, u: received, out: false };
    }
    const sent = callAt(load) + TRANSFER.trolley - time;
    if (sent >= -4 && sent <= 15.85) return { load, u: sent, out: true };
  }
}

/** In both directions, release follows physical support. Keep each end of
 * the chest square on its own pair of skids, and one man behind the sack. */
export function carryInside({ load, u, out }: Run): Portage {
  const bin = BINS[load], chest = load === 'chest';
  const reach = eased(u, 0, 1) * eased(u, 8.8, 7.8);
  const lift = eased(u, 1.06, 2.04) * eased(u, TRANSFER.rack, 6.72);
  const tray = palletAt(u);
  // Walk the bearer's own line and swing the load around him. Pivoting
  // around the sack added a metre per second to his outside foot on turns.
  const yaw = chest ? 0 : north - east * (eased(u, 2.17, 4.4) + eased(u, 4.78, 6.62));
  const start = porterMark(load, RAIL.x, RAIL.stop, north, 0);
  const end = porterMark(load, bin.x, bin.z, 0, 0);
  const offset = porterMark(load, 0, 0, yaw, 0);
  const px = mix(start.x, end.x, walk(u, 2.27, 6.46));
  const pz = mix(start.z, -1.57, eased(u, 2.13, 3.24)) + (end.z + 1.57) * eased(u, 4.91, 6.57);
  const x = u < 0 ? tray.x : chest ? RAIL.x : px - offset.x;
  const z = u < 0 ? tray.z : chest ? mix(RAIL.stop, bin.z, walk(u, 2.1, 6.66)) : pz - offset.z;
  const y = mix(RAIL.high, carryHeight[load], lift);
  return { load, x, y, z, yaw, grip: reach, lift, walk: 0, blocked: false, floor: 0,
    crew: [porter(load, u, x, z, yaw, 0, out), porter(load, u, x, z, yaw, 1, out)] };
}
