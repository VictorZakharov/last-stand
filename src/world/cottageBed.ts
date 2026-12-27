// The same movement gets a resident out of bed at dawn and settles them
// under the quilt at night. Travel is in metres relative to the pillow.
import { HOUSES } from '../data/houses';
import { HOMES, PEOPLE, type Home } from '../data/neighbours';
import { FARM_HOME } from '../data/households';

export const RISE = 5;
export const MATTRESS = 0.6065;
export const bedLength = (young: boolean) => young ? 1.66 : 2.1;
export const quiltEnd = (young: boolean) => bedLength(young) / 2 - 0.125;
export const feetOnBed = (scale: number) => scale * 1.61 - (scale < 0.8 ? 0.51 : 0.73);
export function progress(t: number, a: number, b: number) {
  const u = Math.max(0, Math.min(1, (t - a) / (b - a)));
  return u * u * (3 - 2 * u);
}

export function bedMotion(t: number, side: number, scale: number) {
  const rise = progress(t, 0.55, 2.34), turn = progress(t, 1.46, 2.98);
  const swing = progress(t, 2, 3.08), fold = progress(t, 0.704, 2.15);
  const lean = progress(t, 3.14, 3.95) * (1 - progress(t, 3.95, 4.91));
  const up = progress(t, 3.69, 4.92);
  // Children scoot forward off a mattress that is high for them.
  const young = scale < 0.8;
  const edge = young ? 0.422 : 0.388;
  const stand = edge + 0.432 * scale;
  const seat = rise * (1 - up);
  const slide = edge * turn + 0.432 * scale * up + (young ? 0.148 : 0.115) * lean * (1 - up);
  const hip = 0.95;
  const lift = 0.715 * (1 - rise) + (MATTRESS + 0.109 * scale) * seat;
  return {
    t, side, rise, turn, seat, swing, fold, lean, up, lift,
    yaw: side * turn * Math.PI / 2, ahead: stand - slide,
    across: side * slide, along: (0.06 - hip) * scale * turn,
  };
}
export type BedMotion = ReturnType<typeof bedMotion>;

export function bedAt(home: Home, member: number, t = 0) {
  return bedPlace(home, member, PEOPLE[HOMES[home][member]].scale, t);
}

export function bedPlace(home: Home | typeof FARM_HOME, member: number, scale: number, t: number) {
  const [hx, hz] = HOUSES[home].half;
  const side = member ? 1 : -1;
  const honey = home === 'apiary', orchard = home === 'orchard';
  const face = honey ? Math.PI : -side * Math.PI / 2;
  const bed = bedMotion(t, honey || orchard ? side : -side, scale);
  const x = side * (hx - (honey ? 1.86 : 1.43));
  const z = orchard ? 0.83 - hz : hz - (honey ? 1.28 : 0.83);
  const along = feetOnBed(scale) + bed.along;
  return {
    x: x + along * Math.sin(face) + bed.across * Math.cos(face),
    z: z + along * Math.cos(face) - bed.across * Math.sin(face),
    facing: face + bed.yaw, lift: bed.lift, bed,
  };
}
