// The guardians' slate: how every plate of theirs is meshed (hewn a little into facets, its edges knocked pale, its
// hollows dark), the swirls carved in it and the bands along its rims, each laid on the plate as it was hewn.
import { Euler, Quat, Vec3, type Geometry, type Node, type Vec3Tuple } from '../../../../../engine/api/index.ts';
import { band, plateNet, type Metal, type Rim } from '../../../form/armour';
import { BodyForm, type Brush, type Tone } from '../../../form/bodyForm';
import { litAt } from '../../../form/eyes';
import type { Piece } from '../../../form/pieces';
import { facetsOf } from '../../../form/plates';
import type { Shape } from '../../../sdf';
import type { Field } from '../../../surfaceNets';
import type { Tones } from './tones';

const broad = facetsOf(0.13, 41);
const fine = facetsOf(0.05, 43);
/** how deep it's hewn, of the facets' own depth: its broad facets and the chips in them */
const [HEWN, CHIPPED] = [0.3, 0.12];

export interface Block {
  low: Vec3Tuple;
  high: Vec3Tuple;
  cell: number;
  triangles: number;
  twin?: Node;
  /** how much of the hewing it takes: a thin plate, or one with metal laid flat on it, less of it */
  rough?: number;
}

/** A plate (or plates that move as one) of slate on `on`, and its surface, for what is laid on it. */
export interface Stone { piece: Piece; field: Field }

export function stone(on: Node, tones: Tones, block: Block, lay: (brush: Brush) => void): Stone {
  let form: BodyForm | null = null;
  let field: Field | null = null;
  const laid = (): BodyForm => {
    if (form) return form;
    form = new BodyForm(on, [on]);
    const { rough = 1 } = block;
    form.lumps = (x, y, z) => rough * HEWN * (0.02 - broad(x, y, z)) + rough * CHIPPED * (0.007 - fine(x + 0.3, y, z));
    form.mottle = (x, y, z, out) => {
      out.setScalar(0.86 + 5 * broad(x + 1, y, z));
    };
    form.worn = { to: tones.worn, reach: block.cell, share: 0.72 };
    form.mapped = () => [0, litAt(0)];
    form.darkest = 0.68;
    form.size = 0.8;
    lay(form.on(on, tones.slate));
    return form;
  };
  const { low, high, cell, triangles, twin } = block;
  const piece = plateNet('stone', on, laid, { low, high, twin, net: { cell, triangles: Math.round(triangles * tones.detail), error: 0.0022 }, crease: 0.3 });
  return { piece, field: (x, y, z) => (field ??= laid().field())(x, y, z) };
}

/** `rims` (or anything of a plate's) carried to where its brush was placed. */
export function moved(rims: Rim[], at: Vec3Tuple, turn: Vec3Tuple = [0, 0, 0]): Rim[] {
  const turning = new Quat().setFromEuler(new Euler(...turn));
  return rims.map((rim) => ({
    at: rim.at.clone().applyQuaternion(turning).add(new Vec3(...at)), out: rim.out.clone().applyQuaternion(turning),
  }));
}

/** `rims` laid onto `field`'s surface, each along its own way out: from `from` out of it to as deep in. */
export function onto(field: Field, rims: Rim[], from = 0.05): Rim[] {
  return rims.map((rim) => landed(field, rim, from) ?? rim);
}

/** the way out of `field`'s surface at a place on it */
function outOf(field: Field, { x, y, z }: Vec3): Vec3 {
  const [d, h] = [field(x, y, z), 0.014];
  return new Vec3(field(x + h, y, z) - d, field(x, y + h, z) - d, field(x, y, z + h) - d).normalize();
}

/** `rims` laid onto `field`'s surface as far as they meet it, each turned to face the way the surface does there. */
export function along(field: Field, rims: Rim[], from = 0.08): Rim[] {
  const laid = rims.map((rim) => landed(field, rim, from));
  const met = laid.indexOf(null);
  return (met < 0 ? laid : laid.slice(0, met)).map((rim) => ({ at: rim!.at, out: outOf(field, rim!.at) }));
}

/** `rim` brought in along its own way out until it lies on `field`'s surface; null where it meets none. */
function landed(field: Field, { at, out }: Rim, from: number): Rim | null {
  const p = at.clone().addScaledVector(out, from);
  let gone = 0;
  while (gone < from * 2) {
    const off = field(p.x, p.y, p.z);
    if (off < 0.0006) break;
    const step = Math.max(0.0008, off * 0.7);
    p.addScaledVector(out, -step);
    gone += step;
  }
  return gone < from * 2 ? { at: p, out } : null;
}

/** A swirl: its eye, the way out of the plate there, its reach, how far round it's turned to begin with, its way round
 *  (1 or -1), its turns, and its tail's length against its reach. */
export interface Swirl {
  at: Vec3Tuple;
  out: Vec3Tuple;
  reach: number;
  begin?: number;
  spin?: 1 | -1;
  turns?: number;
  tail?: number;
  wide?: number;
}

/** A swirl carved in relief on `field`: unwinding from its eye, widening, then sweeping off the other way to a point. */
export function swirl(field: Field, spec: Swirl, tone: Metal): Geometry {
  const { at, reach, begin = 0, spin = 1, turns = 1.45, tail = 1, wide = reach * 0.3 } = spec;
  const out = new Vec3(...spec.out).normalize();
  const side = new Vec3(0, 1, 0).cross(out).normalize();
  const up = out.clone().cross(side);
  const spots: [number, number, number][] = [];
  const coil = Math.round(22 * turns);
  let [x, y, heading] = [0, 0, 0];
  for (let i = 0; i <= coil; i++) {
    const share = i / coil;
    const turn = begin + spin * share * turns * Math.PI * 2;
    const r = reach * (0.05 + 0.95 * share ** 0.85);
    [x, y, heading] = [Math.cos(turn) * r, Math.sin(turn) * r, turn + spin * Math.PI / 2];
    spots.push([x, y, 0.25 + 0.75 * Math.min(1, share * 1.5)]);
  }
  const steps = Math.round(12 * tail);
  for (let i = 1; i <= steps; i++) {
    heading -= spin * 0.1 * (1 + i / steps);
    x += Math.cos(heading) * reach * 0.1;
    y += Math.sin(heading) * reach * 0.1;
    spots.push([x, y, Math.max(0.05, 1 - (i / steps) ** 1.6)]);
  }
  const rims = along(field, spots.map(([across, high]) => ({
    at: new Vec3(...at).addScaledVector(side, across).addScaledVector(up, high), out: out.clone(),
  })), 0.075);
  // (cut short by the plate's edge, it still comes to a point)
  const width = (i: number): number => wide * Math.min(spots[i][2], 0.06 + 0.22 * (rims.length - 1 - i));
  return band(rims, width, 0.0055, tone, { closed: false, sunk: 0.007, glow: litAt(0.75) });
}

/** A block with its corners cut: its middle, its half sizes and how much is cut. */
export function hewn(middle: Vec3Tuple, half: Vec3Tuple, cut: number): Shape {
  return {
    distance: (x, y, z) => {
      const [a, b, c] = [Math.abs(x - middle[0]) - half[0], Math.abs(y - middle[1]) - half[1], Math.abs(z - middle[2]) - half[2]];
      const edge = Math.max(a + b, b + c, a + c) + cut;
      return Math.max(a, b, c, edge * Math.SQRT1_2);
    },
    centre: middle, radius: Math.hypot(...half),
  };
}

/** a tone darker or paler */
export const shaded = (tone: Tone, by: number): Tone => tone.map((share) => share * by) as Tone;
