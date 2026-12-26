// The garden's cut stone (garden.ts stands it): the rotunda with its fluted columns and leaved capitals under a slated
// dome, the marble benches on their scrolls, the urns, the statues' plinths and the lanterns on their posts.
import { byFountain, ROTUNDA } from '../../data/castleGarden';
import { Attribute, Node, Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { TAU } from '../../util';
import { standing, walkedPast } from '../solids';
import { starOf } from './arms';
import { Laid, newOutline, sawnOut } from './eased';
import { cage } from './fittings';
import { board, boss, fine, framed, relief, roundFrieze, SECTIONS, trim, turned } from './joinery';
import { add, at, pole, type Yard } from './kit';
import type { CastleMats } from './mats';
import { registerRest, rest } from './rest';
import { domeSlates } from './roofing';
import { bent, vessel } from './wares';

const V = (x: number, y: number, z: number): Vec3 => new Vec3(x, y, z);

/** how light a flute's hollow is against its edges: in the shade no light has a direction, and the shaft read as plain */
const HOLLOW = 0.55;

/** A fluted shaft `r` at its foot and `high`, a little less at its head, standing on y0. */
export function fluted(node: Node, mats: CastleMats, r: number, high: number, y0: number, flutes = 14): void {
  const laid = new Laid();
  const shades: number[] = [];
  // (its swelling, then its taper: how wide it is at each height)
  const rows = [[0, 1], [0.35, 0.985], [0.7, 0.93], [1, 0.84]];
  for (let k = 0; k < flutes; k++) {
    // (each flute an arris, its hollow and the next arris)
    for (const half of [0, 1]) {
      const [from, to] = [(TAU * (k + half / 2)) / flutes, (TAU * (k + (half + 1) / 2)) / flutes];
      const [a, b] = half ? [0.86, 1] : [1, 0.86];
      const lean = (half ? -1 : 1) * 0.75;
      const way = (angle: number): Vec3 => V(Math.sin(angle + lean), 0, Math.cos(angle + lean));
      let below: [number, number] | null = null;
      for (const [share, wide] of rows) {
        const on = (angle: number, out: number): Vec3 => V(Math.sin(angle) * r * wide * out, y0 + share * high, Math.cos(angle) * r * wide * out);
        const pair: [number, number] = [laid.corner(on(from, a), way(from), from * r, share * high), laid.corner(on(to, b), way(to), to * r, share * high)];
        for (const out of [a, b]) shades.push(...Array<number>(3).fill(out < 1 ? HOLLOW : 1));
        if (below) laid.quad(below[0], below[1], pair[1], pair[0], V(Math.sin((from + to) / 2), 0, Math.cos((from + to) / 2)));
        below = pair;
      }
    }
  }
  const shaft = laid.geometry();
  shaft.setAttribute('color', new Attribute(new Float32Array(shades), 3));
  add(node, shaft, mats.fluted);
}

/** A leaf of stone curling out from a capital's bell: from its foot at (0, 0, 0) up `high` and out to +z. */
function stoneLeaf(node: Node, mats: CastleMats, high: number, wide: number): void {
  const laid = new Laid();
  const spine = [[0, 0, 0.72], [0.45, 0.02, 1], [0.8, 0.1, 0.8], [1, 0.3, 0.42], [0.88, 0.42, 0.1]];
  let below: number[] | null = null;
  for (const [up, out, broad] of spine) {
    const y = up * high, z = out * high, half = (broad * wide) / 2;
    const row = [laid.corner(V(-half, y, z - half * 0.3), V(-0.5, 0.2, 0.85), 0, y), laid.corner(V(0, y, z), V(0, 0.2, 1), wide / 2, y),
      laid.corner(V(half, y, z - half * 0.3), V(0.5, 0.2, 0.85), wide, y)];
    if (below) for (const k of [0, 1]) laid.quad(below[k], below[k + 1], row[k + 1], row[k], V(k ? 0.4 : -0.4, up > 0.9 ? 0.9 : 0.1, 1));
    below = row;
  }
  fine(add(node, laid.geometry(), mats.marble));
}

/** A column of the rotunda, `high` to its beam. */
function column(node: Node, mats: CastleMats, high: number): void {
  board(node, 0.44, 0.09, 0.44, 0, 0, 0, mats.marble, { ease: 0.012 });
  vessel(node, [[0.2, 0], [0.215, 0.025], [0.2, 0.055], [0.165, 0.065], [0.155, 0.09], [0.175, 0.1], [0.182, 0.12], [0.168, 0.14], [0.145, 0.145]], 0, 0.09,
    0, mats.marble, 18);
  const [foot, head] = [0.235, high - 0.34];
  fluted(node, mats, 0.142, head - foot, foot);
  // --- its capital: a ring, two rounds of leaves, a scroll at each corner under a hollowed slab ---
  vessel(node, [[0.12, -0.02], [0.142, -0.005], [0.12, 0.012], [0.115, 0.03], [0.13, 0.2], [0.165, 0.26], [0, 0.262]], 0, head, 0, mats.marble, 14);
  for (let k = 0; k < 8; k++) stoneLeaf(framed(node, Math.sin((TAU * k) / 8) * 0.134, head + 0.02, Math.cos((TAU * k) / 8) * 0.134, (TAU * k) / 8), mats, 0.12, 0.085);
  for (let k = 0; k < 8; k++) stoneLeaf(framed(node, Math.sin((TAU * (k + 0.5)) / 8) * 0.14, head + 0.09, Math.cos((TAU * (k + 0.5)) / 8) * 0.14,
    (TAU * (k + 0.5)) / 8), mats, 0.13, 0.08);
  for (let k = 0; k < 4; k++) {
    const corner = framed(node, 0, head + 0.225, 0, Math.PI / 4 + (Math.PI / 2) * k);
    // (borne up by a stem from the bell: under the slab's corner alone, it hung there by nothing)
    fine(pole(corner, V(0, -0.075, 0.12), V(0, -0.02, 0.178), 0.017, mats.marble, 6));
    fine(add(corner, shapes.torus(0.034, 0.014, 6, 12).rotateY(Math.PI / 2), mats.marble, 0, 0, 0.2));
    fine(add(corner, shapes.sphere(0.016, 7, 5), mats.marble, 0, 0, 0.2));
  }
  board(node, 0.42, 0.05, 0.42, 0, head + 0.262, 0, mats.marble, { ease: 0.012 });
  board(node, 0.36, 0.03, 0.36, 0, head + 0.31, 0, mats.marble, { ease: 0.008 });
}

/** The rotunda's floor: a star of blue stone in a ring, set in the marble. */
function floorStar(node: Node, mats: CastleMats, r: number): void {
  const flat = (geometry: ReturnType<typeof starOf>, y: number, material: CastleMats['blue']): void => {
    const mesh = add(node, geometry.rotateX(-Math.PI / 2), material, 0, y, 0);
    mesh.castShadow = false;
  };
  add(node, shapes.cylinder(r + 0.36, r + 0.4, 0.03, 48), mats.marble, 0, 0.02, 0).castShadow = false;
  flat(shapes.ring(r - 0.42, r - 0.34, 64), 0.038, mats.bluestone);
  flat(shapes.ring(r * 0.52, r * 0.52 + 0.05, 48), 0.0365, mats.bluestone);
  const star = (long: number, inner: number, points: number, turn: number): ReturnType<typeof shapes.flat> => {
    const outline = newOutline();
    for (let k = 0; k <= points * 2; k++) {
      const angle = (TAU * k) / (points * 2) + turn, out = k % 2 ? long * inner : long;
      if (k) outline.lineTo(Math.sin(angle) * out, Math.cos(angle) * out);
      else outline.moveTo(Math.sin(angle) * out, Math.cos(angle) * out);
    }
    return shapes.flat(outline, 1);
  };
  flat(star(r - 0.46, 0.34, 8, Math.PI / 8), 0.038, mats.trim);
  flat(star(r - 0.46, 0.38, 8, 0), 0.041, mats.bluestone);
  flat(shapes.circle(r * 0.24, 28), 0.044, mats.marble);
}

/** The rotunda: a round of columns under a blue dome with a gilt ball, a bench in it looking down the long walk. */
export function rotunda(yard: Yard): void {
  const { mats, group, obstacles } = yard;
  const [x, z] = byFountain(ROTUNDA.east, 0);
  const node = at(yard, 'rotunda', x, z);
  const { r, high, columns } = ROTUNDA;
  floorStar(node, mats, r);
  walkedPast(node);
  for (let k = 0; k < columns; k++) {
    // (open towards the walk)
    const angle = (TAU * (k + 0.5)) / columns + Math.PI / 2;
    const stood = at(yard, 'rotunda column', x + Math.sin(angle) * r, z + Math.cos(angle) * r, angle);
    column(framed(stood, 0, 0.034, 0), mats, high);
    standing(stood, group, obstacles, { one: true });
  }
  // --- its beam: two steps, a carved frieze, a row of teeth and a cornice ---
  const top = high + 0.034;
  vessel(node, [[r - 0.2, 0], [r + 0.2, 0], [r + 0.2, 0.09], [r + 0.225, 0.095], [r + 0.225, 0.17], [r + 0.26, 0.19], [r + 0.26, 0.21], [r + 0.215, 0.22],
    [r + 0.215, 0.42], [r + 0.25, 0.44], [r + 0.25, 0.53], [r + 0.37, 0.55], [r + 0.39, 0.6], [r + 0.44, 0.66], [r + 0.44, 0.7], [r + 0.1,
      0.74]], 0, top, 0, mats.marble, 96);
  roundFrieze(node, mats, 'vine', r + 0.225, 0.17, top + 0.235, 96, mats.carvedStone);
  const teeth = 88;
  for (let k = 0; k < teeth; k++) {
    const angle = (TAU * k) / teeth;
    fine(board(framed(node, Math.sin(angle) * (r + 0.285), top + 0.455, Math.cos(angle) * (r + 0.285), angle), 0.1, 0.095, 0.085, 0, 0, 0, mats.marble, { ease: 0 }));
  }
  for (let k = 0; k < columns; k++) {
    const angle = (TAU * k) / columns + Math.PI / 2;
    boss(framed(node, Math.sin(angle) * (r + 0.225), top + 0.32, Math.cos(angle) * (r + 0.225), angle), mats, 'rosette', 0.1, 0, 0, 0.01,
      { material: mats.carvedStone });
  }
  // --- its dome: slates between ribs of lead, a drum of stone and a gilt ball over them ---
  const dome = framed(node, 0, top + 0.72, 0);
  const [out, rise] = [r + 0.2, (r + 0.2) * 0.74];
  domeSlates(dome, mats, out, rise, 9);
  for (let k = 0; k < columns * 2; k++) {
    const angle = (TAU * k) / (columns * 2);
    const line = Array.from({ length: 9 }, (_, n) => {
      const up = (n / 8) * (Math.PI / 2) * 0.93;
      return V(0, Math.sin(up) * (rise + 0.055), Math.cos(up) * (out + 0.055));
    });
    fine(bent(framed(dome, 0, 0, 0, angle), line, 0.035, mats.trim, 12, 6));
  }
  vessel(dome, [[0.34, -0.06], [0.34, 0.03], [0.27, 0.06], [0.22, 0.2], [0.26, 0.24], [0.26, 0.3], [0, 0.32]], 0, rise, 0, mats.marble, 18);
  turned(dome, 'finial', 0.14, 0.42, 0, rise + 0.3, 0, mats.gold, 14);
  add(dome, shapes.cone(0.03, 0.42, 8), mats.gold, 0, rise + 0.86, 0);
  // (and its ceiling: limewashed between ribs that meet at a gilt star)
  add(node, shapes.sphere(r - 0.06, 30, 10, 0, TAU, 0, Math.PI / 2).scale(-1, 0.7, 1), mats.lime, 0, top + 0.02, 0).castShadow = false;
  for (let k = 0; k < columns * 2; k++) {
    const line = Array.from({ length: 7 }, (_, n) => {
      const up = (n / 6) * (Math.PI / 2) * 0.96;
      return V(0, 0.02 + Math.sin(up) * (r - 0.06) * 0.69, Math.cos(up) * (r - 0.09));
    });
    fine(bent(framed(node, 0, top, 0, (TAU * k) / (columns * 2)), line, 0.028, mats.marble, 9, 5));
  }
  fine(add(node, starOf(0.24, 8, 0.45, 0.03).rotateX(Math.PI / 2), mats.gold, 0, top + (r - 0.06) * 0.69 - 0.03, 0));
  bench(yard, x + 0.85, z, -Math.PI / 2);
}

/** A bench's end seen from its side: a scroll up from a foot, over to another. */
function benchEnd(): ReturnType<typeof sawnOut> {
  const outline = newOutline();
  outline.moveTo(-0.2, 0);
  outline.lineTo(0.2, 0);
  outline.lineTo(0.2, 0.07);
  outline.quadraticCurveTo(0.08, 0.09, 0.09, 0.19);
  outline.quadraticCurveTo(0.1, 0.28, 0.19, 0.31);
  outline.lineTo(0.19, 0.375);
  outline.lineTo(-0.19, 0.375);
  outline.lineTo(-0.19, 0.31);
  outline.quadraticCurveTo(-0.1, 0.28, -0.09, 0.19);
  outline.quadraticCurveTo(-0.08, 0.09, -0.2, 0.07);
  outline.lineTo(-0.2, 0);
  return sawnOut(outline, 0.13, 6, 0.012);
}

/** A marble bench at (x, z), looking `turn`: a moulded seat on two scrolled ends, a back of turned balusters. */
export function bench(yard: Yard, x: number, z: number, turn: number): void {
  const { mats, group, obstacles } = yard;
  const node = at(yard, 'garden bench', x, z, turn);
  for (const s of [-1, 1]) {
    add(node, benchEnd().rotateY(Math.PI / 2), mats.marble, s * 0.58, 0.03, 0);
    for (const face of [-1, 1]) boss(node, mats, 'rosette', 0.05, s * 0.58 + face * 0.068, 0.23, 0, { turn: (face * Math.PI) / 2, material: mats.carvedStone });
  }
  board(node, 1.62, 0.07, 0.47, 0, 0.405, 0, mats.marble, { ease: 0.018 });
  trim(node, SECTIONS.rail, 1.56, 0.41, 0.028, 0.05, 0, 0.358, -0.205, mats.marble, false);
  // (its back)
  board(node, 1.5, 0.045, 0.08, 0, 0.475, -0.18, mats.marble, { ease: 0.01 });
  for (let k = 0; k < 11; k++) turned(node, 'post', 0.032, 0.27, (k - 5) * 0.118, 0.518, -0.18, mats.marble, 8);
  for (const s of [-1, 1]) {
    board(node, 0.09, 0.42, 0.095, s * 0.735, 0.475, -0.18, mats.marble, { ease: 0.012 });
    turned(node, 'finial', 0.045, 0.13, s * 0.735, 0.893, -0.18, mats.marble, 10);
  }
  board(node, 1.46, 0.075, 0.1, 0, 0.785, -0.18, mats.marble, { ease: 0.018 });
  // (a crest cut in the middle of its rail)
  const crest = newOutline();
  crest.moveTo(-0.34, 0);
  crest.quadraticCurveTo(-0.16, 0.02, -0.12, 0.09);
  crest.quadraticCurveTo(0, 0.17, 0.12, 0.09);
  crest.quadraticCurveTo(0.16, 0.02, 0.34, 0);
  crest.lineTo(-0.34, 0);
  add(node, sawnOut(crest, 0.07, 6, 0.012), mats.marble, 0, 0.852, -0.18);
  boss(node, mats, 'rosette', 0.045, 0, 0.91, -0.143, { material: mats.carvedStone });
  rest(node, { kind: 'bench', span: 0.5, height: 0.48 });
  registerRest(yard, node, standing(node, group, obstacles));
}

/** An urn on its pedestal at (x, z), its mouth's soil at 0.86 m: a gadrooned bowl with a pair of scrolled handles. */
export function urn(yard: Yard, x: number, z: number, turn = 0): void {
  const { mats, group, obstacles } = yard;
  const node = at(yard, 'garden urn', x, z, turn);
  board(node, 0.54, 0.07, 0.54, 0, 0, 0, mats.trim, { ease: 0.015 });
  board(node, 0.42, 0.23, 0.42, 0, 0.07, 0, mats.trim, { ease: 0.01 });
  for (let k = 0; k < 4; k++) relief(framed(node, 0, 0, 0, (Math.PI / 2) * k), mats, 'lozenge', 0.3, 0.17, 0, 0.185, 0.211, { material: mats.carvedStone });
  board(node, 0.5, 0.05, 0.5, 0, 0.3, 0, mats.trim, { ease: 0.015 });
  vessel(node, [[0.15, 0], [0.155, 0.02], [0.13, 0.035], [0.07, 0.07], [0.055, 0.11], [0.075, 0.13], [0.06, 0.15], [0.12, 0.18], [0.235, 0.27], [0.27, 0.36],
    [0.255, 0.4],
    [0.25, 0.44], [0.32, 0.5], [0.335, 0.52], [0.32, 0.535], [0.27, 0.51], [0, 0.5]], 0, 0.35, 0, mats.marble, 22);
  // (the swelling lobes round its foot, a cord under its lip)
  for (let k = 0; k < 16; k++) {
    const lobe = framed(node, 0, 0.35, 0, (TAU * k) / 16);
    fine(add(lobe, shapes.sphere(1, 7, 5).scale(0.034, 0.075, 0.024), mats.marble, 0, 0.245, 0.2)).rotation.x = 0.82;
  }
  fine(add(node, shapes.torus(0.262, 0.012, 5, 28).rotateX(Math.PI / 2), mats.marble, 0, 0.765, 0));
  for (const s of [-1, 1]) {
    fine(bent(node, [V(s * 0.25, 0.7, 0), V(s * 0.36, 0.68, 0), V(s * 0.4, 0.78, 0), V(s * 0.345, 0.845, 0), V(s * 0.305, 0.81, 0)], 0.017, mats.marble, 12, 6));
  }
  fine(add(node, shapes.circle(0.27, 20).rotateX(-Math.PI / 2), mats.earth, 0, 0.862, 0));
  standing(node, group, obstacles, { one: true });
}

/** A statue's plinth, its top at 0.85: a moulded base and cornice, a carved panel on each side. */
export function plinth(node: Node, mats: CastleMats): void {
  board(node, 0.98, 0.1, 0.98, 0, 0, 0, mats.trim, { ease: 0.02 });
  trim(node, SECTIONS.foot, 0.72, 0.72, 0.1, 0.11, 0, 0.1, -0.36, mats.trim, false);
  board(node, 0.72, 0.64, 0.72, 0, 0.1, 0, mats.trim, { ease: 0.012 });
  for (let k = 0; k < 4; k++) {
    const face = framed(node, 0, 0, 0, (Math.PI / 2) * k);
    relief(face, mats, k ? 'tracery' : 'device', k ? 0.36 : 0.4, 0.42, 0, 0.47, 0.361, { material: mats.carvedStone });
    for (const s of [-1, 1]) board(face, 0.05, 0.46, 0.02, s * 0.27, 0.24, 0.365, mats.trim, { ease: 0.006 });
    for (const y of [0.22, 0.69]) board(face, 0.59, 0.035, 0.022, 0, y, 0.365, mats.trim, { ease: 0.006 });
  }
  trim(node, SECTIONS.cornice, 0.72, 0.72, 0.07, 0.09, 0, 0.71, -0.36, mats.trim, false);
  board(node, 0.84, 0.05, 0.84, 0, 0.8, 0, mats.trim, { ease: 0.014 });
}

/** A lantern on an iron post, its light at 1.995. */
export function gardenLantern(node: Node, mats: CastleMats): void {
  vessel(node, [[0, 0], [0.2, 0], [0.205, 0.045], [0.165, 0.08], [0.15, 0.2], [0.17, 0.225], [0.165, 0.255], [0.1, 0.275], [0, 0.275]], 0, 0, 0, mats.trim, 8);
  turned(node, 'pillar', 0.075, 0.42, 0, 0.27, 0, mats.iron, 10);
  vessel(node, [[0.034, 0], [0.03, 0.5], [0.044, 0.52], [0.044, 0.55], [0.028, 0.57], [0.025, 1.24], [0.045, 1.27], [0.03, 1.3]], 0, 0.66, 0, mats.iron, 9);
  for (let k = 0; k < 4; k++) {
    fine(bent(framed(node, 0, 1.68, 0, (Math.PI / 2) * k + Math.PI / 4), [V(0, 0, 0.026), V(0, 0.05, 0.1), V(0, 0.15, 0.13), V(0, 0.21, 0.1),
      V(0, 0.17, 0.075)], 0.009, mats.iron, 10, 5));
  }
  fine(vessel(node, [[0, 0], [0.11, 0], [0.13, 0.02], [0.12, 0.032], [0, 0.032]], 0, 1.955, 0, mats.iron, 12));
  cage(node, mats, 0, 1.995, 0);
}
