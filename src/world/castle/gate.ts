// The gatehouse in the south wall: its flanking towers, the ribbed passage under her arms, the portcullis down in its
// grooves, and the hillside come down against it from outside.
import { TOWERS, WARD } from '../../data/castle';
import { Node, Vec3, type Geometry } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { mulberry, TAU } from '../../util';
import { boulderGeo } from '../props';
import { arms } from './arms';
import { Laid } from './eased';
import { cage } from './fittings';
import { board, fine, framed, frieze, SECTIONS, trim, turned } from './joinery';
import type { CastleMats } from './mats';
import { archLine, moulded, MOULDED } from './stonework';
import { tower } from './towers';
import { battlement, block, corbelTable, put, surround, TEXEL, vaulted } from './wallwork';
import { bent, chain, shield } from './wares';

const V = (x: number, y: number, z: number): Vec3 => new Vec3(x, y, z);

/** the gate passage: its half width and its height to the arch's spring (m) */
export const PASSAGE = { half: 1.9, spring: 2.5 };

/** The gatehouse's foot, `wide` and `deep` about z = 0, the round-topped passage through it. */
function passage(wide: number, deep: number): Geometry {
  const { half, spring } = PASSAGE;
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
  const { uv } = geometry.attributes;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * TEXEL, uv.getY(i) * TEXEL);
  return vaulted(geometry, 0, half, spring);
}

/** The portcullis let down in its grooves: oak bars shod in iron, spiked at their feet, an iron strap across each row with a
 *  stud where it crosses a bar. */
function portcullis(parent: Node, mats: CastleMats): void {
  const { half, spring } = PASSAGE;
  const node = framed(parent, 0, 0, -0.42);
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

/** The gatehouse (its frame: x across, its inner face at z = 0, outside to -z). */
export function gatehouse(parent: Node, mats: CastleMats): void {
  const { gateR, gateHigh, gateApart } = TOWERS;
  for (const side of [-1, 1]) tower(framed(parent, side * gateApart, 0, -WARD.thick / 2), gateR, gateHigh, mats, false);
  const over = WARD.high + 1.5;
  const wide = (gateApart - gateR) * 2 + 0.9;
  const { half, spring } = PASSAGE;
  const top = spring + half;
  // (its outside stands proud of the curtain's, whose ends run in behind it)
  block(parent, wide, over - top, 1.96, 0, top, -0.78, mats.wall);
  corbelTable(parent, mats, wide - 1.0, over + 0.02, 0.2, 0.28);
  block(parent, wide, 0.12, 0.6, 0, over, 0.2, mats.trim);
  battlement(parent, -wide / 2, wide / 2, over + 0.12, 0.26, mats, mats.wall);
  // --- the passage through it, open to the slide outside: a rib at either end and one behind the bars ---
  put(parent, passage(wide, 1.96), mats.wall, 0, 0, -0.78);
  surround(parent, half, spring, 0.1, mats);
  put(parent, moulded(archLine(half + 0.41, spring), [[0, 0], [0, 0.12], [0.05, 0.17], [0.1, 0.12], [0.12, 0]], 22), mats.trim, 0, 0, 0.19);
  for (const z of [-0.95, -1.62]) {
    const rib = framed(parent, 0, 0, z);
    put(rib, moulded(archLine(half - 0.17, spring), MOULDED.arcade, 18), mats.trim, 0, 0, 0);
    for (const side of [-1, 1]) board(rib, 0.19, spring, 0.12, side * (half - 0.08), 0, 0.0, mats.trim, { ease: 0.02, texel: TEXEL });
  }
  portcullis(parent, mats);
  // (a lantern hung in it on the ward's side)
  chain(parent, mats, new Vec3(0, top - 0.02, 0.05), new Vec3(0, top - 0.62, 0.05), 0.07);
  cage(parent, mats, 0, top - 1.02, 0.05);
  // --- her arms over the arch, two of her riders' shields, a frieze between the towers ---
  const face = framed(parent, 0, 0, 0.2);
  board(face, 1.12, 1.16, 0.1, 0, top + 0.62, -0.02, mats.trim, { ease: 0.02, texel: TEXEL });
  arms(face, mats, 0, top + 1.16, 0.03, 0.33);
  trim(face, SECTIONS.cornice, 1.12, 0.1, 0.08, 0.12, 0, top + 1.78, -0.02, mats.trim);
  for (const side of [-1, 1]) {
    board(face, 0.13, 1.16, 0.08, side * 0.62, top + 0.62, 0, mats.trim, { ease: 0.02, texel: TEXEL });
    shield(face, mats, side * 1.16, top + 1.2, 0.02, 0.3, side < 0 ? 'quarters' : 'bars');
    turned(face, 'finial', 0.06, 0.22, side * 0.62, top + 1.78, 0.02, mats.trim, 8);
  }
  frieze(face, mats, 'braid', wide - 1.1, 0.16, 0, top + 0.5, -0.19, { material: mats.carvedStone });
}

/** A wedge of the hillside come down against the gate from outside, seen through the portcullis and over it. */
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
