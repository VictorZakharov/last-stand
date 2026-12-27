// The gatehouse at the ring's south corner, a deep block with a drum either side outside: the ribbed passage under her arms,
// the portcullis down in its grooves at its far end, a roof that's stood on, and the hillside come down against it. And the
// tower over the barred way to the Marshal's garden, the walk going over both.
import { COURT, GATE, GATE_AT, POSTERN, POSTERN_AT, RING, WALLS, type Frame } from '../../data/castlePlan';
import { Node, Vec3, type Geometry } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { mulberry, TAU } from '../../util';
import { boulderGeo } from '../rockGeo';
import { arms } from './arms';
import { Laid } from './eased';
import { cage } from './fittings';
import { board, fine, framed, frieze, SECTIONS, trim, turned } from './joinery';
import type { CastleMats } from './mats';
import { boxed, cuttable, kept, meetBox, meetDrum, slabbed, STUMP, type Raising } from './raising';
import { archLine, moulded, MOULDED } from './stonework';
import { crown, drumTo } from './towers';
import { battlement, block, corbelTable, drumStones, loop, MERLON, put, surround, TEXEL, vaulted } from './wallwork';
import { bent, chain, shield } from './wares';

const V = (x: number, y: number, z: number): Vec3 => new Vec3(x, y, z);

/** the gate passage: its half width and its height to the arch's spring (m) */
export const PASSAGE = { half: 1.9, spring: 2.5 };

/** A block `wide` and `deep` about z = 0 up to its passage's crown, the round-topped way through it. */
function passage(wide: number, deep: number, { half, spring } = PASSAGE): Geometry {
  const outline = new shapes.Outline();
  outline.moveTo(-wide / 2, 0);
  outline.lineTo(-half, 0);
  outline.lineTo(-half, spring);
  outline.absarc(0, spring, half, Math.PI, 0, true);
  outline.lineTo(half, 0);
  outline.lineTo(wide / 2, 0);
  outline.lineTo(wide / 2, spring + half);
  outline.lineTo(-wide / 2, spring + half);
  const geometry = shapes.extrude(outline, { depth: deep, bevelEnabled: false, curveSegments: 16 }).translate(0, 0, -deep / 2);
  // (its courses level on every side: as cut, they stood on end round its flanks)
  const { uv, position, normal } = geometry.attributes;
  for (let i = 0; i < uv.count; i++) {
    const flank = Math.abs(normal.getX(i)) > 0.5;
    uv.setXY(i, (flank ? position.getZ(i) : position.getX(i)) * TEXEL, position.getY(i) * TEXEL);
  }
  return vaulted(geometry, 0, half, spring);
}

/** The portcullis let down in its grooves: oak bars shod in iron, spiked at their feet, an iron strap across each row with a
 *  stud where it crosses a bar. */
function portcullis(parent: Node, mats: CastleMats, z: number): void {
  const { half, spring } = PASSAGE;
  const node = framed(parent, 0, 0, z);
  const headAt = (x: number): number => spring + Math.sqrt(Math.max(0.05, half ** 2 - x * x));
  const pitch = 0.43;
  // (the sill its points come down into, a socket for each)
  board(node, half * 2 - 0.1, 0.03, 0.3, 0, 0, 0, mats.trim, { ease: 0.008 });
  for (let k = -4; k <= 4; k++) fine(board(node, 0.13, 0.004, 0.13, k * pitch, 0.029, 0, mats.dark, { ease: 0 }));
  for (let k = -4; k <= 4; k++) {
    const x = k * pitch;
    // (up through its slot in the vault)
    board(node, 0.105, headAt(x) - 0.14, 0.1, x, 0.24, 0, mats.timber, { ease: 0.012 });
    fine(board(node, 0.04, headAt(x) - 0.2, 0.012, x, 0.28, 0.054, mats.iron, { ease: 0.003 }));
    board(node, 0.118, 0.13, 0.113, x, 0.2, 0, mats.iron, { ease: 0.01 });
    put(node, shapes.cone(0.062, 0.22, 4).rotateX(Math.PI).rotateY(Math.PI / 4), mats.iron, x, 0.1, 0);
  }
  for (let y = 0.62; y < spring + half - 0.3; y += 0.46) {
    const reach = y < spring ? half : Math.sqrt(half ** 2 - (y - spring) ** 2);
    for (const face of [-1, 1]) board(node, reach * 2 - 0.02, 0.085, 0.022, 0, y, face * 0.066, mats.iron, { ease: 0.004 });
    for (let k = -4; k <= 4; k++) {
      if (Math.abs(k * pitch) > reach - 0.06) continue;
      fine(put(node, shapes.cone(0.036, 0.035, 4).rotateX(Math.PI / 2).rotateZ(Math.PI / 4), mats.iron, k * pitch, y + 0.043, 0.094));
    }
  }
  // (the slot it's drawn up into, dark between two ribs, and the chains it hangs by)
  put(node, moulded(archLine(half - 0.004, spring), [[0, -0.12], [0, 0.12]], 24), mats.dark, 0, 0, 0).castShadow = false;
  for (const z of [-0.18, 0.18]) put(node, moulded(archLine(half - 0.085, spring), [[0.09, -0.065], [0.015, -0.065], [0, -0.05], [0, 0.05], [0.015, 0.065],
    [0.09, 0.065]], 24), mats.trim, 0, 0, z);
  for (const side of [-1, 1]) {
    const x = side * pitch * 1.5;
    fine(put(node, shapes.torus(0.05, 0.014, 6, 14), mats.iron, x, 3.95, 0.085));
    chain(node, mats, V(x, 3.99, 0.085), V(x, headAt(x) + 0.04, 0.085), 0.07);
  }
  // (the grooves it runs in)
  for (const side of [-1, 1]) for (const z of [-0.17, 0.17]) board(node, 0.1, spring, 0.12, side * (half - 0.03), 0, z, mats.trim, { ease: 0.014, texel: TEXEL });
}

/** the gatehouse's frame: its inner face's middle, +z to the ward, and where in it the bars and the drums stand */
const HOUSE: Frame = { x: GATE.x, z: GATE.z - GATE.deep, turn: Math.PI };
const LONG = GATE.deep * 2;
const BARS = -LONG + 1.15;
const DRUM_Z = HOUSE.z - GATE.drum.z;
/** how far down the gatehouse's sides the walk comes in, by the way along x each is (its frame's own z), and how far either side
 *  of that it's open: the walk comes in aslant */
const comesIn = (side: number): { way: number; open: number } => {
  // (its frame's +x is the ward's west, where the wall before the gate comes from)
  const nth = side > 0 ? GATE_AT - 1 : GATE_AT;
  const [[fromX, fromZ], [toX, toZ]] = [RING[nth], RING[(nth + 1) % RING.length]];
  const x = GATE.x - side * GATE.half;
  const slope = (toZ - fromZ) / (toX - fromX);
  return { way: HOUSE.z - (fromZ + slope * (x - fromX)), open: (WALLS.thick / 2) * Math.hypot(1, slope) + 0.2 };
};

/** The gatehouse. */
export function gatehouse(raising: Raising): Node {
  const { mats } = raising;
  const { half: side, drum } = GATE;
  const { top: floor } = WALLS;
  const { half, spring } = PASSAGE;
  const top = spring + half, wide = side * 2;
  const name = 'castle gatehouse';
  const parent = cuttable(raising, name, HOUSE, [[-side - 0.3, 0.4], [side + 0.3, 0.4], [drum.apart + drum.r, DRUM_Z - drum.r], [-drum.apart - drum.r, DRUM_Z - drum.r]],
    floor + 1.3);
  const stump = kept(raising, `${name} stump`, HOUSE);
  for (const s of [-1, 1]) {
    block(stump, side - half - 0.012, STUMP, LONG - 0.02, s * (side + half) / 2, 0, -LONG / 2, mats.wall);
    put(stump, drumStones(drum.r + 0.35, drum.r + 0.35, STUMP - 0.01), mats.wall, s * drum.apart, STUMP / 2, DRUM_Z);
  }
  // --- its block, and the passage through it: a rib at either end and two between, the bars at its far one ---
  put(parent, passage(wide, LONG), mats.wall, 0, 0, -LONG / 2);
  block(parent, wide, floor - 0.5 - top, LONG, 0, top, -LONG / 2, mats.wall);
  surround(parent, half, spring, 0.02, mats);
  put(parent, moulded(archLine(half + 0.41, spring), [[0, 0], [0, 0.12], [0.05, 0.17], [0.1, 0.12], [0.12, 0]], 22), mats.trim, 0, 0, 0.11);
  for (const z of [-1.5, -3.4, -5.3]) {
    const rib = framed(parent, 0, 0, z);
    put(rib, moulded(archLine(half - 0.17, spring), MOULDED.arcade, 18), mats.trim, 0, 0, 0);
    for (const s of [-1, 1]) board(rib, 0.19, spring, 0.24, s * (half - 0.08), 0, 0, mats.trim, { ease: 0.02, texel: TEXEL });
  }
  portcullis(parent, mats, BARS);
  for (const z of [-0.9, -4.4]) {
    chain(parent, mats, V(0, top - 0.02, z), V(0, top - 0.62, z), 0.07);
    cage(parent, mats, 0, top - 1.02, z);
  }
  // --- her arms over the arch, two of her riders' shields, a frieze under the crown ---
  const face = framed(parent, 0, 0, 0.06);
  board(face, 1.12, 1.16, 0.1, 0, top + 0.62, -0.02, mats.trim, { ease: 0.02, texel: TEXEL });
  arms(face, mats, 0, top + 1.16, 0.03, 0.33);
  trim(face, SECTIONS.cornice, 1.12, 0.1, 0.08, 0.12, 0, top + 1.78, -0.02, mats.trim);
  for (const s of [-1, 1]) {
    board(face, 0.13, 1.16, 0.08, s * 0.62, top + 0.62, 0, mats.trim, { ease: 0.02, texel: TEXEL });
    shield(face, mats, s * 1.3, top + 1.2, 0.02, 0.34, s < 0 ? 'quarters' : 'bars');
    turned(face, 'finial', 0.06, 0.22, s * 0.62, top + 1.78, 0.02, mats.trim, 8);
    // (a buttress either side of the arch, and a loop from the guardroom past it)
    board(face, 0.7, 4.6, 0.36, s * (half + 1.05), 0, 0.12, mats.trim, { ease: 0.05, texel: TEXEL });
    board(face, 0.78, 0.16, 0.44, s * (half + 1.05), 4.6, 0.12, mats.trim, { ease: 0.05, texel: TEXEL });
    for (const high of [1.5, 5.0]) loop(framed(face, s * (half + 2.1), 0, -0.06), mats, 0, high, 0);
  }
  frieze(face, mats, 'braid', wide - 0.01, 0.16, 0, top + 0.5, -0.04, { material: mats.carvedStone });
  // --- its roof: the crown on its corbels, open where the walk comes in, the drums' floors one with it ---
  corbelTable(parent, mats, wide - 0.1, floor - 0.1, 0, 0.3);
  block(parent, wide + 0.02, 0.5, LONG + 0.66, 0, floor - 0.503, -LONG / 2, mats.wall);
  slabbed(parent, mats, shapes.plane(wide, LONG + 0.5), 0, floor + 0.006, -LONG / 2);
  const edge = (from: number, to: number, x: number, z: number, turn: number, long = to - from): void => {
    battlement(framed(parent, x, 0, z, turn), from, to, floor, 0, mats, mats.wall);
    const { x: atX, z: atZ } = { x: HOUSE.x - x, z: HOUSE.z - z };
    meetBox(raising, { x: atX, z: atZ, turn: HOUSE.turn + turn }, `${name} parapet`, { x: [from, from + long], y: [0, floor + 1.2], z: [-0.24, 0.24] }, { aloft: true, line: true });
  };
  edge(-side - 0.2, side + 0.2, 0, 0.12, 0);
  edge(-drum.apart + drum.r - 0.2, drum.apart - drum.r + 0.2, 0, -LONG - 0.12, 0);
  for (const s of [-1, 1]) {
    const { way, open } = comesIn(s);
    const x = s * (side + 0.0);
    // (from the front's corner to the walk, and from the walk to the drum)
    for (const [from, to] of [[way + open, 0], [DRUM_Z + drum.r - 0.3, way - open]]) {
      if (to - from > 0.35) edge(-(to - from) / 2, (to - from) / 2, x, (from + to) / 2, Math.PI / 2);
    }
    const post = framed(parent, s * drum.apart, 0, DRUM_Z);
    drumTo(post, mats, drum.r, floor, [Math.PI, Math.PI - s * 1.1]);
    crown(post, mats, drum.r + 0.13, floor, (x1, z1) => Math.abs(x1 + s * drum.apart) < side + 0.1 && z1 + DRUM_Z > -LONG - 0.15, (x1, z1, turn, long) => {
      meetBox(raising, { x: HOUSE.x - s * drum.apart - x1, z: HOUSE.z - DRUM_Z - z1, turn: HOUSE.turn + turn }, `${name} parapet`,
        { x: [-long / 2, long / 2], y: [0, floor + 1.2], z: [-0.24, 0.24] }, { aloft: true, line: true });
    });
    meetDrum(raising, `${name} drum`, HOUSE.x - s * drum.apart, GATE.drum.z, drum.r + 0.05, floor, false);
    meetBox(raising, HOUSE, name, { x: s > 0 ? [half, side] : [-side, -half], y: [0, floor], z: [-LONG, 0] }, { aloft: false });
  }
  meetBox(raising, HOUSE, name, { x: [-half, half], y: [top - 0.3, floor], z: [-LONG, 0] }, { aloft: false });
  meetBox(raising, HOUSE, 'portcullis', { x: [-half, half], y: [0, top], z: [BARS - 0.12, BARS + 0.12] }, { aloft: false });
  return parent;
}

/** The tower over the way to the garden: its dressed arch on either face, its iron gate stood open past it. */
export function posternTower(raising: Raising): Node {
  const { mats } = raising;
  const { half: side, deep, top: floor, way: half, spring } = POSTERN;
  const name = 'castle postern';
  const node = cuttable(raising, name, POSTERN_AT, boxed(-side - 0.3, side + 0.3, -deep - 0.4, deep + 0.4), floor + 1.3);
  const on = framed(node, 0, COURT, 0);
  const crownAt = spring + half;
  const stump = kept(raising, `${name} stump`, POSTERN_AT);
  for (const s of [-1, 1]) block(stump, side - half - 0.012, COURT + STUMP, deep * 2 - 0.02, s * (side + half) / 2, 0, 0, mats.wall);
  put(on, passage(side * 2, deep * 2, { half, spring }), mats.wall, 0, 0, 0);
  block(on, side * 2, floor - 0.5 - COURT - crownAt, deep * 2, 0, crownAt, 0, mats.wall);
  for (const turn of [0, Math.PI]) {
    const face = framed(on, 0, 0, 0, turn);
    surround(framed(face, 0, 0, deep + 0.02), half, spring, 0.02, mats);
    trim(face, SECTIONS.cornice, side * 2, 0.08, 0.1, 0.18, 0, crownAt + 0.72, deep, mats.trim);
    corbelTable(face, mats, side * 2 - 0.1, floor - COURT - 0.1, deep, 0.26);
    // (on the keystone: hung on the wall behind it, only its rim showed over it)
    shield(framed(face, 0, 0, deep), mats, 0, crownAt + 0.25, 0.255, 0.17, 'star');
    battlement(framed(node, 0, 0, 0, turn), -side - 0.1, side + 0.1, floor, deep + 0.1, mats, mats.wall);
    meetBox(raising, { ...POSTERN_AT, turn: POSTERN_AT.turn + turn }, `${name} parapet`, { x: [-side - 0.1, side + 0.1], y: [0, floor + 1.2], z: [deep - 0.14, deep + 0.34] }, { aloft: true, line: true });
  }
  block(node, side * 2 + 0.02, 0.5, deep * 2 + 0.54, 0, floor - 0.503, 0, mats.wall);
  slabbed(node, mats, shapes.plane(side * 2, deep * 2 + 0.4), 0, floor, 0);
  // (its sides, either side of the walk's own way over it)
  const clear = WALLS.thick / 2 + 0.05;
  for (const s of [-1, 1]) {
    for (const t of [-1, 1]) {
      const long = deep - clear;
      const [x, z] = [s * side, t * (clear + long / 2)];
      block(node, MERLON.thick, MERLON.foot + 0.35, long, x, floor + 0.003, z, mats.wall);
      board(node, MERLON.thick + 0.12, 0.1, long + 0.04, x, floor + MERLON.foot + 0.35, z, mats.trim, { ease: 0.03, texel: TEXEL });
      meetBox(raising, POSTERN_AT, `${name} parapet`, { x: [x - 0.24, x + 0.24], y: [0, floor + 1.2], z: [z - long / 2, z + long / 2] }, { aloft: true, line: true });
    }
    // --- the leaf stood open into the garden ---
    const leaf = framed(on, s * (half + 0.03), 0, -deep - 0.24, Math.PI / 2 - s * 0.35);
    for (let k = 0; k <= 6; k++) block(leaf, 0.026, spring + 0.1 + 0.55 * Math.sqrt(1 - (k / 6.5) ** 2), 0.026, 0.05 + k * 0.17, 0.06, 0, mats.iron);
    for (const y of [0.2, 1.0, spring]) block(leaf, 1.1, 0.045, 0.034, 0.55, y, 0, mats.iron);
    put(leaf, shapes.torus(0.17, 0.014, 6, 20), mats.gold, 0.55, 1.42, 0.02).castShadow = false;
    meetBox(raising, POSTERN_AT, name, { x: s > 0 ? [half, side] : [-side, -half], y: [0, floor], z: [-deep, deep] }, { aloft: false });
  }
  meetBox(raising, POSTERN_AT, name, { x: [-half, half], y: [COURT + crownAt - 0.25, floor], z: [-deep, deep] }, { aloft: false });
  return node;
}

/** A wedge of the hillside come down against the gate from outside, seen through the portcullis and over it (its frame: the
 *  gatehouse's outer face at z = -1.7, outside to -z). */
export function slide(parent: Node, mats: CastleMats): void {
  const rng = mulberry(19);
  // (the hillside itself, furrowed where it ran, which the boulders lie on)
  const [cx, cz] = [0.6, -9.5], [rx, ry, rz] = [9.5, 6.1, 7.3];
  // (as loose stuff comes to rest, at one slope from its crown to its foot)
  const heightAt = (x: number, z: number): number => {
    const out = Math.hypot((x - cx) / rx, (z - cz) / rz);
    return out < 1 ? (ry * (1.044 - Math.sqrt(out * out + 0.09))) / 0.744 : 0;
  };
  const [across, down] = [30, 18];
  const spot = (i: number, j: number): Vec3 => {
    const angle = ((i / across) * 1.24 - 0.12) * Math.PI, out = j / down;
    const [px, pz] = [cx + Math.cos(angle) * rx * out, cz + Math.sin(angle) * rz * out];
    const furrow = Math.sin(px * 2.3 + Math.sin(pz * 0.9) * 1.4) * 0.16 + Math.sin(px * 5.1 + pz * 1.7) * 0.07 + Math.sin(pz * 3.3 - px) * 0.08;
    return V(px, Math.max(-0.05, heightAt(px, pz)) + furrow * Math.min(1, (1 - out) * 6), pz);
  };
  const corner = (into: Laid, i: number, j: number): number => {
    const at = spot(i, j);
    // (by how far down it, not across the ground: on its steep face a map laid flat was drawn out in streaks)
    return into.corner(at, V(0, 1, 0), at.x * 0.42, (at.z - at.y * 1.3) * 0.42);
  };
  for (const [bare, material] of [[true, mats.earth], [false, mats.lawn]] as const) {
    const side = new Laid();
    for (let i = 1; i <= across; i++) {
      for (let j = 1; j <= down; j++) {
        const round = [[i - 1, j - 1], [i, j - 1], [i, j], [i - 1, j]] as const;
        const middle = spot(i - 0.5, j - 0.5);
        const scar = middle.z > cz + 0.6 && Math.abs(middle.x - cx) < 2.6 + (middle.z - cz) * 0.36 + Math.sin(middle.z * 4) * 0.4
          // (and all along its foot, where it ran out over the turf)
          || (middle.z > cz + 2 && middle.y < 1.1 + Math.sin(middle.x * 1.7) * 0.3);
        if (scar !== bare) continue;
        const [a, b, c, d] = round.map(([p, q]) => corner(side, p, q));
        side.quad(a, b, c, d, V(0, 1, 0.3));
      }
    }
    const bank = side.geometry();
    bank.computeVertexNormals();
    put(parent, bank, material, 0, 0, 0);
  }
  // (each rock split and worn, sunk by a third in the earth: the great ones high on it, the small run out to the gate)
  for (let k = 0; k < 170; k++) {
    const back = rng(), size = 0.14 + back * back * 0.9 + rng() * 0.34;
    const [rockX, rockZ] = [(rng() - 0.5) * (4.6 + back * 10), -2.7 - back * 5.6];
    const rock = put(parent, boulderGeo(700 + k, size, size > 0.6 ? 2 : 1), mats.rubble, rockX, Math.max(0, heightAt(rockX, rockZ)) + size * 0.16,
      rockZ + size * 0.2, rng() * TAU);
    rock.scale.set(1, 0.7 + rng() * 0.4, 0.85 + rng() * 0.3);
  }
  // (a pine it brought down, its roots in the air, and broken boughs)
  const pine = framed(parent, -1.5, 1.75, -4.0, 0.5);
  pine.rotation.z = 0.34;
  put(pine, shapes.cylinder(0.13, 0.24, 5.2, 9).rotateZ(Math.PI / 2), mats.bark, 1.2, 0, 0);
  for (let k = 0; k < 9; k++) {
    const angle = (TAU * k) / 9;
    fine(bent(pine, [new Vec3(3.6, 0, 0), new Vec3(3.95, Math.sin(angle) * 0.3, Math.cos(angle) * 0.3), new Vec3(3.9, Math.sin(angle + 0.3) * 0.75,
      Math.cos(angle + 0.3) * 0.75)], 0.05, mats.bark, 7, 5));
  }
  for (let k = 0; k < 8; k++) {
    const angle = k * 2.4;
    fine(bent(pine, [new Vec3(-0.9 + k * 0.42, 0, 0), new Vec3(-1.15 + k * 0.42, Math.sin(angle) * 0.4, Math.cos(angle) * 0.4),
      new Vec3(-1.55 + k * 0.42, Math.sin(angle) * 0.75, Math.cos(angle) * 0.75)], 0.03, mats.bark, 5, 5));
  }
}
