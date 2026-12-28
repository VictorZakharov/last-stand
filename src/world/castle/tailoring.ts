// What the castle's people wear on their trunks: the tunic or gown, its pleats, its trimmings, an apron, a cloak, and what
// hangs from the belt. (looks.ts says who wears what; dress.ts makes one mesh of it.)
import type { CastleSpeaker, Livery } from '../../data/castle';
import { floats, Geometry, Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { oval, rowsSurface } from '../../entities/models/rowSurface';
import type { Joints } from '../../entities/models/rig';
import { clamp, lerp, TAU } from '../../util';
import { FOLD_SHADE, type Dress, type Weights } from './dress';
import { DARK, inPlate, LINEN } from './looks';
import type { Outfit } from './outfit';
import { LIVERY } from './livery';

export const V = (x: number, y: number, z: number): Vec3 => new Vec3(x, y, z);
export const smooth = (from: number, to: number, x: number): number => {
  const k = clamp((x - from) / (to - from), 0, 1);
  return k * k * (3 - 2 * k);
};

/** Rows of a garment, from its foot up: [height, half width, half depth, how far forward its front stands]. */
type Rows = readonly (readonly [number, number, number, number])[];
/** How a garment's cloth falls: its pleats' depth at its foot (a share of its breadth), and the heights they deepen from
 *  and to (m). What's laid over a pleated skirt is given the skirt's own, or the two would cross. */
export interface Drape { deep: number; top: number; foot: number }

/** how many pleats go round a body, and how many corners lie round a pleated and a plain garment */
const PLEATS = 15, AROUND = { pleated: 120, plain: 36 };
/** how dark a pleat's crease is */
const CREASE = 0.5;
/** how far the cloth stands out as its pleats deepen (in their depths): a crease goes barely in, or the thighs came through */
const STANDS = 0.8;

/** How far out the cloth stands at an angle: 1 on the round back of a pleat, -1 in the crease between two, none quite as
 *  wide as the next. */
const pleat = (angle: number): number => 2 * Math.abs(Math.sin((angle * PLEATS) / 2 + 0.6 * Math.sin(angle * 3 + 0.7))) ** 0.7 - 1;
/** how much of its pleats' depth a garment has at a height */
const fallen = ({ top, foot }: Drape, y: number): number => clamp((top - y) / (top - foot), 0, 1) ** 0.8;

/** A garment's point at an angle and a height, its half width and depth there given: [x, z], on its pleats if it has any. */
function clothAt(angle: number, y: number, w: number, d: number, drape?: Drape): [number, number] {
  const [x, z] = oval(angle, w, d, 2.3);
  const fold = drape ? 1 + drape.deep * fallen(drape, y) * (STANDS + pleat(angle)) : 1;
  return [x * fold, z * fold];
}

/** The angles a garment's corners stand at from one to another: always among the same few, so what lies over a pleated
 *  garment folds where it does. */
function anglesOf(from: number, to: number, pleated: boolean): number[] {
  const step = TAU / (pleated ? AROUND.pleated : AROUND.plain);
  const angles = [from];
  for (let k = Math.floor(from / step) + 1; k * step < to - step * 0.2; k++) if (k * step > from + step * 0.2) angles.push(k * step);
  return [...angles, to];
}

/** how far round from ahead a cloak's edges lie (rad) */
const CLOAK = { open: 1.75 };

/** A closed surface through a garment's rows, or as much of it round as from one angle to another (rad, 0 ahead). */
function trunk(rows: Rows, drape?: Drape, from = 0, to = TAU, cover?: { wide: number; hem: number }): Geometry {
  const angles = anglesOf(from, to, !!drape);
  const made = rowsSurface(rows.map(([y, w, d, front]) => angles.map((angle) => {
    const [x, z] = clothAt(angle, y, w, d, drape);
    // Sweep the ankle-length hems up over the instep. Cut the binding and its braid on the
    // same curve, fading the extra clearance out below the apron.
    const toe = Math.max(0, Math.cos(angle));
    const lift = drape && drape.foot < 0.1
      ? (0.072 + 0.093 * toe ** 4) * smooth(0.35, drape.foot + 0.045, y) : 0;
    return V(x, y + lift, z + front * toe ** 2);
  })));
  if (to - from >= TAU - 0.001) closeSeam(made, angles.length);
  if (cover) {
    // Leave the skirt under the seams but omit its hidden centre. At a
    // distance the two surfaces lose different pleats and cross one another.
    const hidden = (vertex: number) => {
      const angle = angles[vertex % angles.length], y = rows[Math.floor(vertex / angles.length)][0];
      return y >= cover.hem + 0.02 && y <= 0.95 && Math.min(angle, TAU - angle) < cover.wide - 0.1;
    };
    const faces = made.index!.array, visible: number[] = [];
    for (let i = 0; i < faces.length; i += 3) {
      if (hidden(faces[i]) && hidden(faces[i + 1]) && hidden(faces[i + 2])) continue;
      visible.push(faces[i], faces[i + 1], faces[i + 2]);
    }
    made.setIndex(visible);
  }
  if (drape) {
    const shade = rows.flatMap(([y]) => angles.map((angle) => 1 - CREASE * fallen(drape, y) * (0.5 - 0.5 * pleat(angle)) ** 1.4));
    made.setAttribute(FOLD_SHADE, floats(new Float32Array(shade), 1));
  }
  return made;
}

/** Sew the diamonds into the first fold above the hem. Each has its centre
 * on a panel vertex and its four corners along the actual sloping edges.
 * A flat row of boxes hung in mid-air when a long hem rose over the toe. */
function lozenges(panel: Geometry, across: number): Geometry[] {
  const { position, normal } = panel.attributes;
  const points = Array.from({ length: position.count }, (_, i) => new Vec3().fromBufferAttribute(position, i));
  const shade = Array.from(panel.attributes[FOLD_SHADE].array);
  const faces = Array.from(panel.index!.array);
  // Split both triangles on the edge. A corner with no matching vertex on
  // the cloth can lift off it as the weight transfers from one leg to the other.
  function stitch(a: number, b: number) {
    const t = 0.015 / points[a].distanceTo(points[b]);
    if (t >= 0.96) return points[b];
    const cut = points.length;
    points.push(points[a].clone().lerp(points[b], t));
    shade.push(lerp(shade[a], shade[b], t));
    for (let i = 0; i < faces.length; i += 3) {
      for (let k = 0; k < 3; k++) {
        const from = faces[i + k], to = faces[i + (k + 1) % 3];
        if (!(from === a && to === b || from === b && to === a)) continue;
        faces.push(cut, to, faces[i + (k + 2) % 3]);
        faces[i + (k + 1) % 3] = cut;
        break;
      }
    }
    return points[cut];
  }
  const studs = [-2, -1, 0, 1, 2].map(i => {
    const centre = across + Math.round((1 + i / 3) * (across - 1) / 2);
    const pin = points[centre];
    const top = new Vec3().fromBufferAttribute(normal, centre).multiplyScalar(0.004).add(pin);
    const corners = [1, across, -1, -across].map(offset => stitch(centre, centre + offset));
    const stone = new Geometry().setFromPoints([pin, top, ...corners]);
    stone.setIndex([1, 2, 3, 1, 3, 4, 1, 4, 5, 1, 5, 2, 0, 3, 2, 0, 4, 3, 0, 5, 4, 0, 2, 5]);
    stone.computeVertexNormals();
    return stone;
  });
  panel.deleteAttribute('position').deleteAttribute('normal').deleteAttribute('uv');
  panel.setFromPoints(points).setIndex(faces);
  panel.setAttribute(FOLD_SHADE, floats(shade, 1));
  panel.computeVertexNormals();
  return studs;
}

/** The two edges of a garment closed round are lit as one: each took its own faces' light, a line down its front. */
function closeSeam(made: Geometry, across: number): void {
  const { normal } = made.attributes;
  const one = V(0, 0, 0), other = V(0, 0, 0);
  for (let first = 0; first < normal.count; first += across) {
    const last = first + across - 1;
    one.fromBufferAttribute(normal, first).add(other.fromBufferAttribute(normal, last)).normalize();
    for (const k of [first, last]) normal.setXYZ(k, one.x, one.y, one.z);
  }
}

/** The trunk's clothes: the skirt from its hem to the belt, following the legs as they swing, and the tunic up to the
 *  neck, bending with the back. */
export function dressTrunk(dress: Dress, j: Joints, look: Outfit, id: CastleSpeaker | Livery): void {
  const { broad: b, hem, flare, woman } = look;
  const carrier = id === 'carrier' || look.porter;
  const hips = 0.95, waist = 1.07;
  const bust = woman ? 0.034 : 0.006, narrow = woman ? 0.88 : 1;
  const gown = hem < 0.35;
  const skirtLift = hem < 0.1 ? dress.skirt(j) : undefined;
  /** A gown rides the rising knee, then falls from it. Share the swing across a wider fold below
   * the knee and give a quarter of the weight back to the hips at the hem. Never bind a point to more
   * than four bones, including the apron, braid and cloak that move with the same folds. */
  const follow: Weights = (at, by) => {
    if (carrier && at.y < hips) {
      // The front rides over a bent knee. The side fold follows the nearer thigh and
      // fades to nothing at the centre seam. Let the back trail from the hips.
      const front = smooth(-0.08, 0.12, at.z);
      const low = smooth(hips, 0.68, at.y);
      // Loaded porters sidestep together. Carry the side pleats with the
      // spreading thigh even by the hip, but ease off at the front seam.
      const out = smooth(0.01, 0.12, Math.abs(at.x));
      const knee = low * front * 0.32 * (1 - out);
      const side = out * (lerp(0.68, 0.82, low) - 0.16 * low * smooth(0.1, 0.19, at.z));
      const left = smooth(-0.16, 0.16, at.x);
      by(j.hips, 1 - knee - side);
      by(j.kneeL, knee * left);
      by(j.kneeR, knee * (1 - left));
      by(at.x > 0 ? j.thighL : j.thighR, side);
      return;
    }
    if (gown && at.y < 0.55) {
      const shin = smooth(0.55, 0.4, at.y);
      const drop = smooth(0.4, 0.075, at.y) * 0.25;
      const span = 0.09 + 0.055 * shin + 0.085 * drop;
      const left = smooth(-span, span, at.x);
      by(j.thighL, (1 - shin) * left);
      by(j.thighR, (1 - shin) * (1 - left));
      by(skirtLift?.leftFold ?? j.kneeL, (shin - drop) * left);
      by(skirtLift?.rightFold ?? j.kneeR, (shin - drop) * (1 - left));
      if (skirtLift && drop > 0) {
        const share = clamp(0.5 + at.z / 0.72, 0, 1);
        by(skirtLift.front, drop * share);
        by(skirtLift.train, drop * (1 - share));
      } else by(j.hips, drop);
      return;
    }
    const chest = smooth(1.1, 1.3, at.y), spine = smooth(0.94, 1.08, at.y) * (1 - chest);
    // Start carrying the side folds high enough to clear a raised thigh.
    // The edge of a short tunic trails the leg as the foot comes down.
    const low = smooth(0.985, 0.715, at.y) * (gown ? 1 : 0.84);
    const left = smooth(-0.09, 0.09, at.x);
    by(j.chest, chest);
    by(j.spine, spine);
    if (chest === 0) {
      by(j.thighL, low * left);
      by(j.thighR, low * (1 - left));
    }
    by(j.hips, 1 - chest - spine - (chest === 0 ? low : 0));
  };
  const hang = (y: number): number => (hips - y) / (hips - hem);
  const sections = gown ? [0, 0.1, 0.21, 0.31, 0.4, 0.5, 0.6, 0.72, 0.84, 1] : [0, 0.2, 0.42, 0.64, 0.84, 1];
  const skirt: [number, number, number, number][] = sections.map((k) => {
    const y = lerp(hem, hips, k);
    const out = flare * hang(y) ** 0.8;
    // (never less than the thighs in it, however slight they are)
    return [y, Math.max(0.196 * b, 0.203) + out, 0.148 * b + out * 1.12, 0];
  });
  const body: [number, number, number, number][] = [
    ...skirt, [1.0, Math.max(0.188 * b * narrow, 0.187), 0.142 * b, 0], [waist, 0.176 * b * narrow, 0.134 * b, 0],
    [1.14, 0.18 * b * narrow, 0.136 * b, bust * 0.2], [1.24, 0.194 * b, 0.142 * b, bust], [1.31, 0.206 * b, 0.143 * b, bust],
    [1.38, 0.214 * b, 0.13 * b, bust * 0.35], [1.43, 0.198 * b, 0.112 * b, 0], [1.462, 0.15 * b, 0.096, 0],
    [1.485, 0.094, 0.083, 0], [1.505, 0.077, 0.076, 0],
  ];
  const at = j.root;
  const drape: Drape = { deep: hem < 0.35 ? 0.062 : 0.05, top: hips + 0.03, foot: hem };
  const armed = inPlate(look);
  const wide = armed ? 0.57 : gown ? 0.87 : 0.47;
  const panelled = !look.over && !carrier;
  const cover = panelled ? { wide, hem } : gown ? look.over : undefined;
  dress.add(trunk(body, drape, 0, TAU, cover), look.tunic, at, 'cloth', follow);
  // (the belt, its buckle, a pouch at the hip)
  const girth = 0.176 * b * narrow + 0.008, deep = 0.134 * b + 0.008;
  dress.add(trunk([[waist - 0.028, girth + 0.004, deep + 0.004, 0], [waist - 0.026, girth + 0.01, deep + 0.01, 0],
    [waist + 0.024, girth + 0.01, deep + 0.01, 0], [waist + 0.028, girth + 0.002, deep + 0.002, 0]]), look.belt, at, 'cloth', follow);
  dress.add(shapes.torus(0.024, 0.006, 6, 14).translate(0, waist, deep + 0.014), 0xb08d45, at, 'metal', follow);
  const pouchSide = id === 'gateSergeant' ? 1 : -1;
  dress.add(shapes.roundedBox(0.09, 0.1, 0.05, 2, 0.02).translate(pouchSide * girth * 0.86, waist - 0.075, deep * 0.62), look.belt, at,
    'cloth', follow);
  const thread = look.helm || look.tunic === LIVERY || look.cloak ? 0xd4aa58 : 0xb4926c;
  // Bind the collar and waist to the same bones as the cloth under them.
  const trim = (y: number, w: number, d: number, depth: number, colour: number) => {
    dress.add(trunk([[y, w, d, 0], [y + depth, w, d, 0]]), colour, at, 'cloth', follow);
  };
  trim(1.479, 0.114, 0.094, 0.014, thread);
  for (const side of [-1, 1]) {
    for (const a of [0.28, 0.61, 1.03]) {
      dress.add(shapes.sphere(0.007, 6, 4).translate(side * (girth + 0.018) * Math.sin(a),
        waist, (deep + 0.014) * Math.cos(a)), 0xbc9655, at, 'metal', follow);
    }
  }
  if (look.helm || look.tunic === LIVERY || look.cloak) {
    // Highwarden's watch-fire, a gold flame over a bowl.
    const y = look.helm ? 1.258 : 1.315;
    const z = id === 'recruit' ? 0.171 : 0.144 * b + bust + 0.008;
    for (const side of [-1, 1]) {
      const flame = shapes.sphere(1, 9, 6).scale(0.013, 0.036, 0.006).rotateZ(side * 0.41);
      dress.add(flame.translate(side * 0.017, y, z), thread, at, 'cloth', follow);
    }
    dress.add(shapes.sphere(1, 9, 6).scale(0.012, 0.047, 0.008).translate(0, y + 0.016, z), 0xf6d783, at, 'cloth', follow);
    dress.add(shapes.sphere(1, 10, 6).scale(0.049, 0.012, 0.009).translate(0, y - 0.041, z), thread, at, 'cloth', follow);
  } else if (!look.over?.bib) {
    for (let k = 0; k < 5; k++) {
      dress.add(shapes.sphere(0.008, 6, 4).translate(0, 1.21 + k * 0.039, (k === 4 ? 0.132 : 0.144) * b),
        thread, at, 'metal', follow);
    }
  }
  // (the hem's band and the collar's)
  const [hy, hw, hd] = skirt[0];
  // End the braid inside the apron seams. A complete band showed up as
  // black triangles through the cook's apron when he bent his knee.
  const inset = look.over && look.over.hem < hy ? look.over.wide - 0.04 : 0;
  dress.add(trunk([[hy - 0.004, hw + 0.003, hd + 0.003, 0], [hy + 0.03, hw + 0.004, hd + 0.004, 0]],
    drape, inset, TAU - inset), look.belt, at, 'cloth', follow);
  dress.add(shapes.torus(0.079, 0.011, 8, 26).rotateX(Math.PI / 2).translate(0, 1.503, 0), look.belt, at, 'cloth', follow);
  dress.add(trunk([[hy + 0.038, hw + 0.003, hd + 0.003, 0], [hy + 0.048, hw, hd, 0]],
    drape, inset, TAU - inset), thread, at, 'cloth', follow);
  // Tailored panels follow the tunic's actual cross sections. Stitch the collar down to the
  // belt, edge the overskirt and set a fold of cloth into the side of the walking slit.
  const binding = (points: Vec3[], colour: number, width = 0.005, weights = follow) => {
    dress.add(shapes.tube(new shapes.CatmullRom3(points), points.length * 2, width, 5), colour, at, 'cloth', weights);
  };
  const piping = look.helm || look.cloak || look.tunic === LIVERY ? 0xb89450 : look.belt;
  if (id === 'recruit') {
    // Studded leather over the two colours of practice tunic.
    for (const [h, w, d] of [[1.13, 0.193, 0.147], [1.19, 0.20, 0.156], [1.25, 0.212, 0.164]]) {
      trim(h, w, d, 0.047, 0x55382b);
      trim(h + 0.041, w + 0.002, d + 0.002, 0.006, 0x9b6a40);
      for (const a of [-1.44, -0.71, 0.71, 1.44, 2.4, -2.4]) {
        const [x, z] = oval(a, w + 0.004, d + 0.004, 2.3);
        dress.add(shapes.sphere(0.007, 6, 4).translate(x, h + 0.022, z), thread, at, 'metal', follow);
      }
    }
  }
  if (look.light) {
    // (his jack is quilted: a seam every hand's breadth, down from the collar to the belt)
    const quilted = body.filter(([y]) => y > waist && y < 1.44);
    for (let k = 0; k < 18; k++) {
      const a = (k * TAU) / 18 + 0.09;
      binding(quilted.map(([y, w, d, rise]) => {
        const [x, z] = oval(a, w + 0.001, d + 0.001, 2.3);
        return V(x, y, z + rise * Math.max(0, Math.cos(a)) ** 2);
      }), 0x1d3149, 0.0042);
    }
  }
  const lined = id === 'castellan' || id === 'chronicler' || id === 'page';
  // The shoulder mantle flares over the seam. Raised cords and fitted plates use the
  // same blended chest weights as the doublet, including at the bottom of a stroke.
  const facing = armed ? 0x334459 : look.light ? 0x6b4a2e : id === 'cook' ? look.hat!.colour : id === 'gardener' ? 0x345142
    : id === 'smith' ? 0x883a25 : id === 'stablehand' ? 0x45573b : id === 'chronicler' ? 0x663841
    : id === 'castellan' ? 0x762a3c : id === 'page' ? 0x894132 : id === 'housekeeper' ? 0x33485b
    : id === 'falconer' ? 0x35402d : id === 'quartermaster' && !look.porter ? 0x743920 : 0x474d3b;
  const field = armed ? 'metal' : 'cloth';
  const edging = armed || lined ? 0xe5b65c : look.over ? 0xb68a52 : 0xd2b990;
  const mantle = [
    [1.387, 0.22 * b, 0.143 * b, bust * 0.45], [1.43, 0.226 * b, 0.13 * b, 0.007],
    [1.467, 0.173 * b, 0.113, 0.004], [1.495, 0.115, 0.099, 0.004],
    [1.525, 0.088, 0.083, 0], [1.529, 0.06, 0.055, 0],
  ] as const;
  // (under a cloak only its front and its collar: its back lay in the cloak's own cloth, and its edging came through it)
  const cloaked = look.cloak !== undefined, [from, to] = cloaked ? [-CLOAK.open - 0.2, CLOAK.open + 0.2] : [0, TAU];
  dress.add(trunk(cloaked ? mantle.slice(0, 5) : mantle, undefined, from, to), facing, at, field, follow);
  if (cloaked) dress.add(trunk(mantle.slice(3)), facing, at, field, follow);
  for (const [y, w, d] of [[1.39, 0.224 * b, 0.149 * b + bust * 0.45], [1.496, 0.116, 0.105], [1.518, 0.097, 0.093]]) {
    const whole = !cloaked || y > 1.51;
    dress.add(trunk([[y, w, d, 0], [y + 0.009, w - 0.004, d - 0.003, 0]], undefined, whole ? 0 : from, whole ? TAU : to), edging, at, field, follow);
  }
  for (const sign of [-1, 1]) {
    for (const a of [0.22, 0.42, 0.62, 0.82, 1.02, 1.22]) {
      const [x, z] = oval(a, 0.227 * b, 0.142 * b + bust * 0.4, 2.3);
      dress.add(shapes.box(0.016, 0.016, 0.007).rotateZ(Math.PI / 4).rotateY(a * sign)
        .translate(sign * x, 1.411, z + 0.002), edging, at, field, follow);
    }
    if (armed) {
      // A pair of chased breastplates parted at the watch-fire. Roll their open edges.
      const plate = [[1.105, 0.20, 0.15], [1.19, 0.216, 0.164], [1.285, 0.225, 0.177],
        [1.352, 0.229, 0.17], [1.391, 0.216, 0.15]];
      const rows = plate.map(([y, w, d]) => [y, w * b, d * b, 0] as const);
      dress.add(trunk(rows, undefined, sign < 0 ? -2.97 : 0.35, sign < 0 ? -0.35 : 2.97), 0x657484, at, 'metal', follow);
      for (const angle of [0.36, 0.49, 0.86, 1.13]) {
        binding(rows.map(([h, w, d]) => {
          const [x, z] = oval(angle + (angle > 0.5 ? (h - 1.24) * 1.24 : 0), w + 0.003, d + 0.003, 2.3);
          return V(sign * x, h, z);
        }), angle < 0.4 ? edging : 0xb8c2cc, angle < 0.4 ? 0.008 : 0.004);
      }
    } else {
      // Laced lapels sit over the front opening of the jerkin.
      const lapel = body.filter(([y]) => y > 1.08 && y < 1.4)
        .map(([y, w, d, rise]) => [y, w + 0.011, d + 0.011, rise] as const);
      const inset = look.over?.bib ? 0.69 : 0.46;
      dress.add(trunk(lapel, undefined, sign < 0 ? -1.44 : inset, sign < 0 ? -inset : 1.44), facing, at, 'cloth', follow);
      for (const a of [inset, inset + 0.07]) binding(lapel.map(([h, w, d, rise]) => {
        const [x, z] = oval(a, w + 0.003, d + 0.003, 2.3);
        return V(sign * x, h, z + rise * Math.cos(a) ** 2);
      }), edging, 0.0035);
    }
  }
  if (!armed) {
    for (let k = 0; k < 3; k++) {
      const y = 1.445 + k * 0.024, z = 0.136 - k * 0.011;
      binding([V(-0.05, y, z - 0.014), V(0, y - 0.012, z + 0.008), V(0.05, y, z - 0.014)], edging);
      dress.add(shapes.sphere(0.009, 7, 5).translate(0, y - 0.012, z + 0.009), thread, at, 'metal', follow);
    }
  }
  const panel = body.filter(([y]) => y <= hips);
  if (panelled) {
    const outer = panel.map(([y, w, d]) => [y, w + 0.009, d + 0.012, 0] as const);
    const front = trunk(outer, drape, -wide, wide);
    const { position } = front.attributes;
    const across = position.count / outer.length;
    const studs = lozenges(front, across);
    dress.add(front, lined ? 0x344f71 : look.tunic, at, 'cloth', follow);
    for (const offset of [0, across - 1]) {
      binding(outer.map((_, row) => new Vec3().fromBufferAttribute(position, row * across + offset)), thread);
    }
    for (const stud of studs) dress.add(stud, thread, at, 'cloth', follow);
  }
  for (const sign of [-1, 1]) {
    const seam = body.filter(([y]) => y >= 1.14 && y < 1.49).map(([y, w, d, rise]) => {
      const a = (1.49 - y) * 1.7 + 0.14;
      const [x, z] = oval(a, w, d, 2.3);
      return V(x * sign, y, z + rise * Math.cos(a) ** 2 + 0.005);
    });
    binding(seam, piping, lined ? 0.009 : 0.004);
    if (lined) binding(seam.map(p => V(p.x * 0.85, p.y, p.z + 0.003)), 0xd5bb82, 0.003);
  }
  // Satchel with a shaped flap and a button. The roll and the keeper's keys sit on opposite hips.
  const bagX = pouchSide * girth * 0.89, bagZ = deep * 0.68;
  dress.add(shapes.roundedBox(0.112, 0.086, 0.052, 1, 0.015).translate(bagX, 0.991, bagZ), look.belt, at, 'cloth', follow);
  dress.add(shapes.sphere(1, 10, 6).scale(0.056, 0.031, 0.014).translate(bagX, 1.011, bagZ + 0.025),
    0x82502e, at, 'cloth', follow);
  dress.add(shapes.sphere(0.009, 7, 4).translate(bagX, 1.004, bagZ + 0.038), thread, at, 'metal', follow);
  if (id === 'chronicler' || id === 'gardener' || id === 'falconer' || carrier || id === 'stablehand') {
    const sling = body.filter(([y]) => y >= 1 && y < 1.47).map(([y, w, d, rise]) => {
      const a = (y - 1.254) * 4.4;
      const [x, z] = oval(a, w + 0.01, d + 0.011, 2.3);
      return V(x, y, z + rise * Math.cos(a) ** 2);
    });
    binding(sling, look.belt, 0.017);
    binding(sling.map(p => V(p.x, p.y, p.z + 0.016)), 0xb68a54, 0.0024);
    const clasp = sling[4];
    dress.add(shapes.torus(0.022, 0.005, 5, 12).translate(clasp.x, clasp.y, clasp.z + 0.017), thread, at, 'metal', follow);
  }
  // The second hip carries the tools of the trade. Keep them on the belt through turns and bows.
  const px = girth * 0.86, pz = deep * 0.69;
  const fitting = (piece: Geometry, colour: number, metal = false) =>
    dress.add(piece.translate(px, 1.034, pz), colour, at, metal ? 'metal' : 'cloth', follow);
  // Key wearers have a rigid hook on the same hip as the moving ring (acts.ts).
  const carriesKeys = id === 'housekeeper' || id === 'gateSergeant' || id === 'castellan';
  if (!carriesKeys) {
    fitting(shapes.box(0.04, 0.075, 0.038), look.belt);
    fitting(shapes.torus(0.021, 0.005, 5, 12).translate(0, -0.023, 0.024), 0xce9c53, true);
  }
  if (id === 'chronicler' || id === 'page' || id === 'gardener') {
    // Waxed leather slip with feather pens or freshly cut sprigs.
    fitting(shapes.cylinder(0.048, 0.039, 0.146, 10).translate(0, -0.084, 0.03), 0x6e4029);
    for (const y of [-0.024, -0.143]) fitting(shapes.cylinder(0.049, 0.049, 0.011, 10).translate(0, y, 0.03), 0xbe9659, true);
    for (let i = -1; i <= 1; i++) {
      const a = -i * 0.25;
      fitting(shapes.cylinder(0.003, 0.004, 0.13, 5).translate(0, 0.046, 0).rotateZ(a).translate(i * 0.016, 0, 0.034), LINEN);
      fitting(shapes.sphere(1, 6, 5).scale(0.015, 0.062, 0.005).translate(0, 0.103, 0).rotateZ(a)
        .translate(i * 0.016, 0, 0.035), id === 'gardener' ? 0x849046 : i ? 0xbd915d : 0xebe0bf);
    }
  } else if (id === 'smith' || (id === 'quartermaster' && !look.porter) || id === 'cook') {
    // A welted sheath and a carved handle.
    fitting(shapes.roundedBox(0.066, 0.202, 0.044, 1, 0.015).translate(0, -0.105, 0.026), DARK);
    fitting(shapes.box(0.082, 0.013, 0.044).translate(0, 0, 0.027), 0xba935b, true);
    fitting(shapes.cylinder(0.016, 0.018, 0.109, 8).translate(0, 0.06, 0.026), 0x834d2f);
    for (const y of [-0.184, 0.024, 0.094, 0.117]) fitting(shapes.cylinder(y < 0 ? 0.034 : 0.021,
      y < 0 ? 0.031 : 0.022, 0.009, 8).translate(0, y, 0.026), 0xd4b973, true);
  } else if (look.helm) {
    // Short segmented hip plates ride over the cloth and leave room for the knee.
    for (const side of [-1, 1]) {
      for (let k = 0; k < 3; k++) {
        const low = 0.872 + 0.055 * k, w = 0.231 * b - k * 0.007;
        const a = side * Math.PI / 2;
        dress.add(trunk([[low, w, 0.175, 0], [low + 0.052, w - 0.006, 0.175, 0]], undefined, a - 0.43, a + 0.43),
          k % 2 ? 0x596679 : 0x748191, at, 'metal', follow);
        for (const sign of [-1, 1]) dress.add(shapes.sphere(0.007, 6, 4).translate(side * w * 0.966, low + 0.025,
          sign * 0.054), thread, at, 'metal', follow);
      }
    }
  } else if (!carriesKeys) {
    for (let k = 0; k < 4; k++) {
      fitting(shapes.torus(0.058, 0.007, 5, 16).scale(0.74, 1.2, 1).translate(0, -0.087, 0.02 + 0.01 * k),
        id === 'falconer' ? 0x9e552a : 0xbf995c);
    }
  }
  if (look.over) {
    const { colour, wide, hem: low, bib } = look.over;
    // Start the apron on the skirt at its own height. Moving the widest ankle ring up to
    // the calf left its lower edge hanging in space, particularly on the linen keeper.
    const lifted = body.filter(([y]) => y >= low && y < (bib ? 1.4 : waist)).map(([y, w, d, front]) =>
      [y, w + 0.012, d + 0.014, front] as const);
    if (lifted[0][0] > low) {
      const out = flare * hang(low) ** 0.8;
      lifted.unshift([low, Math.max(0.196 * b, 0.203) + out + 0.012, 0.148 * b + out * 1.12 + 0.014, 0]);
    }
    dress.add(trunk(lifted, drape, -wide, wide), colour, at, 'cloth', follow);
    for (const side of [-1, 1]) {
      binding(lifted.map(([y, w, d, rise]) => {
        const [x, z] = clothAt(side * wide, y, w, d, drape);
        return V(x, y, z + rise * Math.cos(wide) ** 2);
      }), look.belt, 0.007);
    }
    const [bottom, apronW, apronD] = lifted[0];
    for (const offset of [0.028, 0.049]) {
      const y = bottom + offset;
      dress.add(trunk([[y, apronW + 0.003, apronD + 0.005, 0], [y + 0.009, apronW + 0.002, apronD + 0.004, 0]],
        drape, -wide, wide), id === 'housekeeper' ? LIVERY : thread, at, 'cloth', follow);
    }
    const pocket = lifted.filter(([y]) => y >= 0.72 && y < 1.02).map(([y, w, d]) => [y, w + 0.006, d + 0.007, 0] as const);
    if (pocket.length >= 2) {
      dress.add(trunk(pocket, drape, -0.45, 0.45), id === 'housekeeper' ? 0xc2b69f : 0x71472d, at, 'cloth', follow);
      const [y, w, d] = pocket[pocket.length - 1];
      dress.add(trunk([[y, w, d, 0], [y + 0.012, w, d, 0]], drape, -0.45, 0.45), look.belt, at, 'cloth', follow);
    }
    if (bib) {
      for (const side of [-1, 1]) {
        dress.add(shapes.sphere(0.012, 8, 5).translate(side * 0.1, 1.355, 0.14 * b + bust * 0.6 + 0.012),
          0xc09951, at, 'metal', follow);
      }
      for (const side of [-1, 1]) {
        const strap = shapes.tube(new shapes.CatmullRom3([V(side * 0.1, 1.36, 0.137 * b), V(side * 0.115, 1.45, 0.1),
          V(side * 0.09, 1.49, 0), V(side * 0.05, 1.42, -0.125 * b)]), 14, 0.01, 6);
        dress.add(strap, colour, at, 'cloth', follow);
      }
    }
  }
  // Rank braid follows the shoulders and the clasp, even when the wearer leans over the ledger.
  if (look.cloak || id === 'chronicler' || id === 'gateSergeant') {
    for (const low of [1.37, 1.391]) {
      const links: Vec3[] = [];
      for (let k = -8; k <= 8; k++) {
        const u = k / 8, x = 0.125 * u;
        const y = low + (1.453 - low) * u * u, z = 0.144 * b + bust + 0.003 - (0.052 + bust) * u * u;
        links.push(V(x, y, z));
        dress.add(shapes.sphere(0.0075, 6, 4).translate(x, y, z), k % 2 ? 0xd5ad57 : 0xf4dc94, at, 'metal', follow);
      }
      binding(links, thread, 0.003);
    }
    dress.add(shapes.torus(0.021, 0.005, 5, 12).translate(0, 1.345, 0.15 * b + bust), thread, at, 'metal', follow);
    dress.add(shapes.sphere(1, 10, 6).scale(0.016, 0.017, 0.01).translate(0, 1.345, 0.15 * b + bust),
      id === 'castellan' ? 0x9c2832 : 0x2c6679, at, 'metal', follow);
  }
  if (look.cloak !== undefined) {
    const falls: Drape = { deep: 0.075, top: 1.42, foot: 0.3 };
    // Carry the mantle from the waist. Only the last folds rest against
    // the legs. Sharing the gown's knee weights flipped the lower edge
    // over the next fold every time the trailing boot rose on the steps.
    const drapeCape: Weights = (p, by) => {
      if (!skirtLift || p.y >= hips) return follow(p, by);
      const down = clamp((hips - p.y) / (hips - falls.foot), 0, 1);
      const lift = down * (1.35 - 0.35 * down) * (0.32 + 0.16 * clamp(-p.z / 0.35, 0, 1));
      const swing = 0.16 * down ** 2;
      const side = smooth(-0.23, 0.23, p.x);
      by(j.hips, 1 - lift - swing);
      by(skirtLift.train, lift);
      by(skirtLift.leftFold, swing * side);
      by(skirtLift.rightFold, swing * (1 - side));
    };
    /** clear of the skirt's own pleats under it, wherever its creases fall */
    const clearOf = (y: number, own: number, under: number): number => (y > hips ? own * b
      : Math.max(own * b, ((under + flare * hang(y) ** 0.8) * (1 + drape.deep * (STANDS + 1)) + 0.026) / (1 - falls.deep * (1 - STANDS))));
    const rows = [[0.3, 0.33, 0.3], [0.45, 0.32, 0.285], [0.6, 0.31, 0.27], [0.78, 0.3, 0.25], [0.95, 0.288, 0.23], [1.2, 0.274, 0.195],
      [1.36, 0.268, 0.16], [1.44, 0.235, 0.135], [1.485, 0.15, 0.112], [1.51, 0.098, 0.096]]
      .map(([y, w, d]) => {
        const sweep = skirtLift ? 0.04 * smooth(hips, falls.foot, y) : 0;
        return [y, clearOf(y, w, 0.196 * b), clearOf(y, d, 0.148 * b) + sweep, 0] as const;
      });
    const [open, shut] = [CLOAK.open, TAU - CLOAK.open];
    dress.add(trunk(rows, falls, open, shut), look.cloak, at, 'cloth', drapeCape);
    // (its edges bound, and a band along its hem)
    for (const angle of [open, shut]) {
      binding(rows.map(([y, w, d]) => {
        const [x, z] = clothAt(angle, y, w, d, falls);
        return V(x, y, z);
      }), thread, 0.0065, drapeCape);
    }
    const [[low, foot, deepest]] = rows;
    for (const [up, high, colour] of [[-0.004, 0.012, thread], [0.03, 0.011, thread], [0.012, 0.018, facing]]) {
      dress.add(trunk([[low + up, foot + 0.004, deepest + 0.004, 0], [low + up + high, foot + 0.003, deepest + 0.003, 0]], falls, open, shut), colour, at,
        'cloth', drapeCape);
    }
    for (const side of [-1, 1]) {
      dress.add(shapes.sphere(0.021, 10, 8).scale(1, 1, 0.5).translate(side * 0.1, 1.455, 0.096), 0xb08d45, at, 'metal', follow);
    }
  }
}
