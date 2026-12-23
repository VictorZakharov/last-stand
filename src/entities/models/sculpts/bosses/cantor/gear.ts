// What the Ossuary Cantor carries (m): a crozier of pale jointed bone bound in iron, a small bronze bell hung on a
// chain from its crook, the larger bell that is its heart, hung in its ribs from the spine, and a little skull at its
// belt.
import { Vec3, type Geometry } from '../../../../../engine/api/index.ts';
import * as shapes from '../../../../../engine/api/shapes/index.ts';
import type { Tone } from '../../../form/bodyForm';
import { litAt } from '../../../form/eyes';
import { chain, together } from '../../../form/forged';
import { tinted } from '../../../form/pieces';
import { littleSkull } from '../../../form/skulls';
import { lathe, noise3, taperTube } from '../../../shapes';
import { CROOK, crookAt } from './rig';
import { KNOT } from './robes';
import { BONE, BONES, BRONZE, BRONZE_DEEP, DARK, IRON, WORN } from './tones';

/** `geometry` with no glow in it, in a material whose glow is read off the ramp */
export function unlit(geometry: Geometry): Geometry {
  geometry.attributes.uv.array.fill(litAt(0));
  return geometry;
}

/** the shaft's foot, and its radius (m) */
const SHAFT = { foot: -2.35, r: 0.054 };
const grain = noise3(19);

/** The crozier's bone: a shaft of long bones end to end, a knuckle under its crook, and the crook curling in and
 *  ahead. */
export function crozierBone(): Geometry {
  const { foot, r } = SHAFT;
  const top = CROOK.from - 0.13;
  const joints = [foot + 1.1, foot + 2.35, foot + 3.5, foot + 4.55];
  const profile: [number, number][] = [[0.0001, foot - 0.03], [r * 0.7, foot - 0.02], [r * 1.18, foot + 0.05]];
  for (let y = foot + 0.16; y < top - 0.06; y += 0.17) {
    const near = Math.min(...joints.map((at) => Math.abs(y - at)));
    profile.push([r * (0.94 + 0.2 * Math.exp(-((near / 0.13) ** 2)) + 0.05 * grain(y * 3, 1, 1)), y]);
  }
  profile.push([r * 1.25, top - 0.03], [r * 1.05, top], [r * 0.8, top + 0.012]);
  const knuckle = shapes.sphere(0.088, 12, 9).scale(1, 0.86, 1).translate(0, CROOK.from - 0.06, 0);
  const crook = taperTube(Array.from({ length: 11 }, (_, k) => crookAt(k / 10)), (t) => (
    0.066 * (1 - 0.18 * t + 0.13 * Math.exp(-(((t - 0.36) / 0.035) ** 2))
      + 0.13 * Math.exp(-(((t - 0.7) / 0.035) ** 2)))
  ), 34, 8);
  const tip = shapes.sphere(0.074, 9, 7).translate(...crookAt(1).toArray());
  return together([tinted(lathe(profile, 9), BONE), tinted(knuckle, WORN), tinted(crook, BONE), tinted(tip, WORN)]);
}

/** The iron bands bound round its shaft. */
export function crozierBands(): Geometry {
  const [r, high] = [SHAFT.r * 1.12, 0.07];
  return together([-1.75, -0.75, 0.42, 1.15, 1.95, 2.62].map((y) => tinted(lathe([
    [r, -high / 2], [r + 0.024, -high / 2], [r + 0.03, -high * 0.3], [r + 0.03, high * 0.3], [r + 0.024, high / 2],
      [r, high / 2],
  ], 10).translate(0, y, 0), IRON)));
}

/** A bell `high` m tall and `wide` across its lip, hung from the origin, lit inside where its light strikes it. */
function bell(high: number, wide: number, segments: number): Geometry {
  const half = wide / 2;
  const outside: [number, number][] = [
    [half * 0.93, -high], [half, -high * 0.985], [half * 0.985, -high * 0.93], [half * 0.84, -high * 0.83],
      [half * 0.7, -high * 0.68], [half * 0.63, -high * 0.5],
    [half * 0.6, -high * 0.32], [half * 0.63, -high * 0.3], [half * 0.585, -high * 0.27], [half * 0.52, -high * 0.2],
      [half * 0.36, -high * 0.14], [half * 0.16, -high * 0.12], [0.0001, -high * 0.12],
  ];
  const shell = lathe(outside, segments);
  const inside = lathe([[0.0001, -high * 0.2], [half * 0.45, -high * 0.27], [half * 0.56, -high * 0.6],
    [half * 0.72, -high * 0.8], [half * 0.93, -high]], segments);
  const ring = shapes.torus(half * 0.17, half * 0.055, 5, 9).translate(0, -high * 0.02, 0);
  const lit = (geometry: Geometry, glow: number, tone: (y: number) => Tone): Geometry => {
    const { position, uv } = geometry.attributes;
    tinted(geometry, 1);
    for (let i = 0; i < position.count; i++) {
      geometry.attributes.color.setXYZ(i, ...tone(position.getY(i) / -high));
      uv.setXY(i, 0, litAt(glow));
    }
    return geometry;
  };
  const metal = (down: number): Tone => {
    const line = Math.abs(down - 0.31) < 0.03 || Math.abs(down - 0.93) < 0.06 ? 1.25 : 0.72
      + 0.3 * grain(down * 9, high * 7, 2);
    return BRONZE.map((share) => share * line) as Tone;
  };
  return together([lit(shell, 0, metal), lit(inside, 0.5, () => BRONZE_DEEP), lit(ring, 0, metal)]);
}
/** A bell's clapper, lit: under its lip. */
const clapper = (high: number, wide: number): Geometry => (
  together([shapes.sphere(wide * 0.13, 9, 7).translate(0, -high * 0.97, 0),
    taperTube([new Vec3(0, -high * 0.3, 0), new Vec3(0, -high * 0.9, 0)], () => wide * 0.03, 2, 4)])
);

/** the bell-heart: how far under its joint it hangs from the spine, its height and its width (m) */
const HEART = { down: 0.3, high: 0.47, wide: 0.43 };
export const heartBell = (): Geometry => bell(HEART.high, HEART.wide, 18).translate(0, -HEART.down, 0);
export const heartClapper = (): Geometry => clapper(HEART.high, HEART.wide).translate(0, -HEART.down, 0);
/** Its chain, up and back to the spine. */
export const heartChain = (): Geometry => chain([new Vec3(0, 0.06, -0.24), new Vec3(0, -HEART.down + 0.01, 0)], 0.13,
  0.017, BRONZE_DEEP);

/** the bell under the crook, on its own joint */
const LAMP = { down: 0.27, high: 0.38, wide: 0.36 };
export const lampBell = (): Geometry => together([
  bell(LAMP.high, LAMP.wide, 16).translate(0, -LAMP.down, 0),
    unlit(chain([new Vec3(0, -0.03, 0), new Vec3(0, -LAMP.down + 0.01, 0)], 0.13, 0.015, BRONZE_DEEP)),
]);
export const lampClapper = (): Geometry => clapper(LAMP.high, LAMP.wide).translate(0, -LAMP.down, 0);

/** The little skull hung at its belt. */
export const beltSkull = (): Geometry => littleSkull(BONES, DARK, 460).scale(1.7, 1.7, 1.7)
  .translate(KNOT.x, KNOT.y - 0.52, KNOT.z + 0.1);
