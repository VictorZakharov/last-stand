// What the Ossuary Cantor wears on its head and carries round it (m): an iron circlet of points with seven candles lit
// in it, the tallest ahead, their wax run down over the band; and its halo, two iron rings with nine little skulls.
import { Mat4, Vec3, type Geometry } from '../../../../../engine/api/index.ts';
import * as shapes from '../../../../../engine/api/shapes/index.ts';
import { litAt } from '../../../form/eyes';
import { rivet, together } from '../../../form/forged';
import { tinted } from '../../../form/pieces';
import { littleEyes, littleSkull, LITTLE_EYE } from '../../../form/skulls';
import { mulberry } from '../../../../../util';
import { lathe, taperTube } from '../../../shapes';
import { FACE_AT, FACE_SIZE } from './skull';
import { BONES, DARK, IRON, IRON_WORN, WAX } from './tones';

const TURN = Math.PI * 2;
/** the circlet (a man's sizes): how wide and deep it is, how high its band, how far it's tipped back (rad) */
const BAND = { wide: 0.0785, deep: 0.0895, high: 0.021, thick: 0.0048, tipped: -0.13 };
const CANDLES = 7;
const SPIKES = 14;

/** A place on the circlet's ring at `turn` round it (0 ahead), `inwards` of it. */
const onRing = (turn: number, y: number, inwards = 0): Vec3 => (
  new Vec3(Math.sin(turn) * (BAND.wide - inwards), y, Math.cos(turn) * (BAND.deep - inwards))
);
/** From the circlet's own space onto the skull's joint. */
const worn = (geometry: Geometry): Geometry => (
  geometry.rotateX(BAND.tipped).translate(0, 0.136, -0.012).scale(FACE_SIZE, FACE_SIZE, FACE_SIZE).translate(...FACE_AT)
);

/** The iron band, its rivets and its points. */
export function circlet(): Geometry {
  const { wide, deep, high, thick } = BAND;
  const band = lathe([
    [wide - thick, high], [wide - thick, 0], [wide, 0], [wide + thick * 0.45, high * 0.1],
      [wide + thick * 0.2, high * 0.24],
    [wide + thick * 0.2, high * 0.76], [wide + thick * 0.45, high * 0.9], [wide, high], [wide - thick, high],
  ], 40).scale(1, 1, deep / wide);
  const rivets = Array.from({ length: SPIKES }, (_, k) => {
    const turn = ((k + 0.5) / SPIKES) * TURN;
    return rivet(0.0036, onRing(turn, high * 0.5, -thick * 0.2).toArray(), [Math.sin(turn), 0, Math.cos(turn)],
      IRON_WORN);
  });
  const points = Array.from({ length: SPIKES }, (_, k) => {
    const turn = ((k + 0.5) / SPIKES) * TURN;
    const long = 0.034 + 0.008 * (k % 2);
    const at = (up: number, out: number): Vec3 => onRing(turn, high * 0.6 + up, thick * 0.6 - out);
    return tinted(taperTube([at(0, 0), at(long * 0.5, 0.001), at(long, 0.0045)], (t) => 0.0046 * (1 - t * 0.92), 4, 5),
      IRON);
  });
  return worn(together([tinted(band, IRON), ...rivets, ...points]));
}

/** `geometry` glowing as strongly as `glow` says at each height. */
function glowing(geometry: Geometry, glow: (y: number) => number): Geometry {
  const { position, uv } = geometry.attributes;
  for (let i = 0; i < position.count; i++) uv.setXY(i, 0, litAt(glow(position.getY(i))));
  return geometry;
}

/** The seven candles and their flames, round the front of the band: the tallest over its brow, each pair aside lower.
 *  */
export function candles(): Geometry {
  const random = mulberry(17);
  const parts = Array.from({ length: CANDLES }, (_, k) => {
    const turn = (k - 3) * 0.57;
    const behind = Math.abs(k - 3) / 3;
    const high = 0.088 - 0.046 * behind ** 0.8 + random() * 0.004;
    const r = 0.0136 - 0.0022 * behind;
    const stick = lathe([
      [r * 1.05, 0], [r * 1.02, high * 0.3], [r * 0.95, high * 0.7], [r * 0.98, high * 0.93], [r * 1.06, high * 0.985],
        [r * 0.72, high * 1.01], [r * 0.3, high * 0.965], [0.0001, high * 0.96],
    ], 9);
    const wax = [stick, ...[0, 1, 2].map((i) => {
      const [way, long] = [i * 2.2 + random() * 1.2 + turn, high * (0.25 + 0.45 * random())];
      const at = (down: number, out: number): Vec3 =>
        new Vec3(Math.sin(way) * r * out, high - down, Math.cos(way) * r * out);
      return taperTube([at(0, 0.86), at(long * 0.4, 0.98), at(long, 1.02)], (t) => 0.0019 + 0.0014 * t, 4, 4);
    })];
    // (some with a run of wax down over the band's face)
    if (k % 2) {
      const long = high + 0.012 + random() * 0.012;
      const out = (y: number): number => (y < BAND.high - 0.012 ? r + 0.0056 : r * 1.0);
      const run = [0.45, 0.8, 0.93, 1].map((share) => new Vec3(0, high - long * share, 0)).map((point) =>
        point.set(0.003, point.y, out(point.y)));
      wax.push(taperTube(run, (t) => 0.0021 + 0.0011 * t, 6, 4).rotateY(turn));
    }
    const lit = (y: number): number => 0.006 + 0.11 * Math.max(0, (y - high * 0.5) / (high * 0.5)) ** 2;
    const tall = 0.034 - 0.006 * behind;
    const flame = lathe([
      [0.0004, 0], [0.0042, tall * 0.14], [0.0056, tall * 0.3], [0.0044, tall * 0.55], [0.0019, tall * 0.8],
        [0.0001, tall],
    ], 7);
    const { position } = flame.attributes;
    const colours = new Float32Array(position.count * 3);
    for (let i = 0; i < position.count; i++) colours.set(
      [1, 0.86 - 0.4 * (position.getY(i) / tall), 0.5 - 0.42 * (position.getY(i) / tall)], i * 3);
    glowing(tinted(flame, 1), (y) => 1 - 0.6 * (y / tall)).attributes.color.array.set(colours);
    flame.translate(0, high * 0.985, 0);
    const seat = onRing(turn, 0.002, r + 0.004);
    return together([...wax.map((piece) => glowing(tinted(piece, WAX), lit)), flame]).translate(seat.x, seat.y, seat.z);
  });
  return worn(together(parts));
}

/** the halo's rings (m), its skulls, and how far behind its joint it hangs: clear of the mantle all round. (Its foot
 *  was sunk in the mantle's back: from behind a broken ring, a skull at one end and the other bare.) */
const HALO = { outer: 1.06, inner: 0.91, skulls: 9, skullSize: 1.75, behind: 0.56 };
/** Each little skull's place on the halo, its crown out from the ring, looking ahead. (Looking out round it, those at
 *  its sides showed only a profile, grey eggs from the front.) */
const seats = (): Mat4[] => Array.from({ length: HALO.skulls }, (_, k) => {
  const turn = (k / HALO.skulls) * TURN;
  const up = new Vec3(Math.sin(turn), Math.cos(turn), 0);
  const ahead = new Vec3(0, 0, 1);
  return new Mat4().makeBasis(up.clone().cross(ahead), up, ahead)
    .setPosition(up.x * HALO.outer, up.y * HALO.outer, 0.02 - HALO.behind)
    .multiply(new Mat4().makeScale(HALO.skullSize, HALO.skullSize, HALO.skullSize))
      .multiply(new Mat4().makeTranslation(0, -0.085, 0));
});

/** The halo's nine skulls, on its joint. */
export function haloSkulls(): Geometry {
  const one = littleSkull(BONES, DARK, 220);
  return together(seats().map((seat) => one.clone().applyMatrix4(seat)));
}
/** The small lights in their sockets. */
export function haloLights(): Geometry {
  return together(seats().flatMap((seat) => littleEyes().map((at) => (
    tinted(shapes.sphere(LITTLE_EYE.r, 5, 4).translate(...at.toArray()), [0.8, 0.5, 0.2]).applyMatrix4(seat)
  ))).map((light) => {
    light.attributes.uv.array.fill(litAt(0.7));
    return light;
  }));
}
/** Its two rings and the pins between them. */
export function haloRings(): Geometry {
  const pins = Array.from({ length: HALO.skulls }, (_, k) => {
    const turn = ((k + 0.5) / HALO.skulls) * TURN;
    const at = (r: number): Vec3 => new Vec3(Math.sin(turn) * r, Math.cos(turn) * r, 0);
    return tinted(taperTube([at(HALO.inner), at((HALO.inner + HALO.outer) / 2), at(HALO.outer)], () => 0.018, 2, 4),
      IRON);
  });
  return together([
    tinted(shapes.torus(HALO.outer, 0.043, 6, 45), IRON), tinted(shapes.torus(HALO.inner, 0.028, 5, 40), IRON), ...pins,
  ]).translate(0, 0, -HALO.behind);
}
