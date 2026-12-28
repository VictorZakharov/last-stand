// Servants wait clear of both exits from the lift. Two take the chest
// broadside between them. The lighter loads need only the cook's assistant.
import { carryHeight, porterMark, type Portage } from './porter';
import { eased, walk } from './cellarDeliveryPath';
import { GOODS, ISSUE, TRANSFER } from './dayBook';

/** The west cupboard stands between the open sack and the hearth. */
export const LIFT = { x: -15.535, z: 3.59, top: 0.826, bottom: 0.208, reach: -14.42 };
/** The pantry's serving shelf runs back inside the cupboard after letting go. */
export const SERVE = { x: -10.64, reach: -11.75 };

const east = Math.PI / 2, north = Math.PI;
const home = [
  { x: -14.52, z: 4.46, yaw: north + 0.65, floor: 0 },
  { x: -14.69, z: 2.55, yaw: -0.55, floor: 0 },
];

/** Time relative to the fully raised tray. Enough of the previous load
 * has cleared the hatch before the winding gear hoists the next one. */
export function serviceAt(time: number) {
  const u = time - ISSUE - TRANSFER.raised;
  const index = Math.floor((u + 3.2) / TRANSFER.spacing), phase = u - index * TRANSFER.spacing;
  const active = index >= 0 && index < GOODS.length && phase < 15.5;
  const t = active ? phase : -4;
  const load = active ? GOODS[index] : 'chest';
  const shutter = eased(t, -3.1, -2.05) * eased(t, 7.12, 6);
  const lift = eased(t, -2, 0) * eased(t, 9.25, 7.2);
  const offer = eased(t, 0, 1.55) * eased(t, 5.94, 4.38);
  const receive = eased(t, 4, 5.55) * eased(t, 11.55, 10);
  const door = eased(t, 2.84, 3.95) * eased(t, 12.8, 11.61);
  const y = LIFT.bottom + (LIFT.top - LIFT.bottom) * lift;
  const take = LIFT.x + (LIFT.reach - LIFT.x) * offer;
  const leave = SERVE.x + (SERVE.reach - SERVE.x) * receive;
  const grip = eased(t, 1.6, 2.57) * eased(t, 9.62, 8.65);
  const raise = eased(t, 2.62, 3.55) * eased(t, 8.59, 7.61);
  const traverse = walk(t, 3.59, 7.55);
  const x = t < 2 ? take : t > 8 ? leave : LIFT.reach + (SERVE.reach - LIFT.reach) * traverse;
  const yaw = load === 'chest' ? east : north;
  const crew = home.map((base, i) => {
    if (i && load !== 'chest') return base;
    const mark = porterMark(load, LIFT.reach + (SERVE.reach - LIFT.reach) * traverse, LIFT.z, yaw, i);
    const come = eased(t, -0.25, 1.43);
    const go = walk(t, 10.13, 14.31);
    const west = i ? -east : north + east;
    const swivel = eased(t, 9.8, 10.52) * eased(t, 14.74, 13.96);
    const face = base.yaw + (mark.yaw - base.yaw) * come * (1 - go);
    return {
      x: base.x + (mark.x - base.x) * come * (1 - go),
      z: base.z + (mark.z - base.z) * come * (1 - go),
      yaw: face + (west - face) * swivel, floor: 0,
    };
  });
  const job: Portage = {
    x, y: (t < 2 ? y : LIFT.top) + (carryHeight[load] - LIFT.top) * raise,
    z: LIFT.z, load, yaw, crew, grip, lift: raise, floor: 0, walk: 0, blocked: false,
  };
  return { active, t, shutter, door, y, offer, receive, job };
}
