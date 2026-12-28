// The recruits' sand: its kerb of logs staked down, two pells dressed as men to strike at, the archery butt, and the
// racks along the west wall under their pentice.
import { PLACES, SAND_R } from '../../data/castle';
import { Node, Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { mulberry, TAU } from '../../util';
import { piece } from '../solids';
import { butt, openHelm, spearRack } from './armouryPieces';
import { log } from './coals';
import { board, fine, framed, stud, turned } from './joinery';
import { add, at, nook, pole, stand, type Yard } from './kit';
import type { CastleMats } from './mats';
import { slates, SMALL_SLATE } from './roofing';
import { bucket, coopered } from './stores';
import { shield, vessel } from './wares';

const V = (x: number, y: number, z: number): Vec3 => new Vec3(x, y, z);

/** A pell: a man of straw bound in rope on a braced post, helmed, a shield on one arm and a waster in the other. */
function pell(node: Node, mats: CastleMats, seed: number): void {
  const rng = mulberry(seed);
  for (const turn of [0, Math.PI / 2]) board(framed(node, 0, turn ? 0.001 : 0, 0, turn), 1.06, 0.1, 0.12, 0, 0, 0, mats.timber, { ease: 0.016 });
  for (let k = 0; k < 4; k++) {
    const angle = (TAU * k) / 4;
    pole(node, V(Math.cos(angle) * 0.44, 0.09, Math.sin(angle) * 0.44), V(Math.cos(angle) * 0.08, 0.6, Math.sin(angle) * 0.08), 0.036, mats.timber, 6);
  }
  add(node, shapes.cylinder(0.085, 0.1, 1.75, 8), mats.planks, 0, 0.965, 0);
  // (his body: straw bound round and round)
  const bound: [number, number][] = [[0.1, 0.74]];
  for (let k = 0; k <= 8; k++) {
    const swell = 0.185 + 0.035 * Math.sin((k / 8) * Math.PI * 0.9 + 0.3);
    bound.push([swell - 0.014, 0.76 + k * 0.094], [swell + 0.008, 0.8 + k * 0.094]);
  }
  bound.push([0.1, 1.6], [0.07, 1.66]);
  vessel(node, bound, 0, 0, 0, mats.hay, 14);
  for (let k = 0; k < 8; k++) fine(add(node, shapes.torus(0.182 + 0.034 * Math.sin((k / 8) * Math.PI * 0.9 + 0.4), 0.009, 5, 16).rotateX(Math.PI / 2),
    mats.sack, 0, 0.86 + k * 0.094, 0));
  for (const y of [0.98, 1.36]) {
    fine(vessel(node, [[0.2, -0.026], [0.229, -0.024], [0.229, 0.024], [0.2, 0.026]], 0, y, 0, mats.leather, 16));
    fine(board(node, 0.06, 0.07, 0.012, 0.03, y - 0.035, 0.226, mats.gold, { ease: 0.004 }));
  }
  // (straw out at his neck, his hem and where he's been cut)
  for (let k = 0; k < 26; k++) {
    const angle = rng() * TAU, high = k % 3;
    const y = [0.77, 1.6, 0.9 + rng() * 0.6][high], r = [0.17, 0.09, 0.2][high];
    const from = V(Math.sin(angle) * r, y, Math.cos(angle) * r);
    fine(pole(node, from, from.clone().add(V(Math.sin(angle) * 0.09, (high === 1 ? 0.05 : -0.07) * (0.5 + rng()), Math.cos(angle) * 0.09)), 0.005, mats.hay, 3));
  }
  // --- his arms, his shield and his waster ---
  pole(node, V(-0.6, 1.42, 0), V(0.6, 1.42, 0), 0.042, mats.timber, 8);
  for (const side of [-1, 1]) {
    const sleeve = vessel(node, [[0.045, 0], [0.075, 0.03], [0.082, 0.17], [0.07, 0.33], [0.045, 0.36]], side * 0.2, 1.42, 0, mats.sack, 10);
    sleeve.rotation.z = -side * (Math.PI / 2);
    fine(add(node, shapes.torus(0.066, 0.009, 5, 12).rotateY(Math.PI / 2), mats.leather, side * 0.53, 1.42, 0));
  }
  shield(framed(node, 0.45, 1.26, 0.11, 0.18), mats, 0, 0, 0, 0.29, seed % 2 ? 'star' : 'bars');
  const waster = framed(node, -0.56, 1.42, 0.04);
  waster.rotation.set(0.25, 0, 0.12);
  board(waster, 0.05, 0.78, 0.022, 0, 0.09, 0, mats.planks, { ease: 0.006 });
  board(waster, 0.2, 0.035, 0.04, 0, 0.06, 0, mats.timber, { ease: 0.008 });
  turned(waster, 'short', 0.02, 0.2, 0, -0.14, 0, mats.leather, 8);
  // --- his head ---
  fine(vessel(node, [[0.05, 0], [0.09, 0.03], [0.112, 0.1], [0.1, 0.19], [0.04, 0.24], [0, 0.245]], 0, 1.68, 0, mats.sack, 12));
  openHelm(node, mats, 0, 1.74, 0);
}

/** Blunted swords of ash stood in a tub, and the bench the recruits rest on. */
function wasters(node: Node, mats: CastleMats): void {
  coopered(node, mats, [[0.2, 0], [0.225, 0.2], [0.24, 0.46]], 0, 0, 0, { hoops: [0.07, 0.38], wood: mats.planks, iron: mats.iron, staves: 14 });
  for (let k = 0; k < 6; k++) {
    const angle = k * 2.4;
    const one = framed(node, Math.cos(angle) * 0.1, 0.06, Math.sin(angle) * 0.1, angle);
    one.rotation.order = 'YXZ';
    one.rotation.set(0.1, Math.PI / 2 - angle, 0.05);
    board(one, 0.045, 0.72, 0.02, 0, 0, 0, mats.planks, { ease: 0.006 });
    board(one, 0.19, 0.034, 0.038, 0, 0.72, 0, mats.timber, { ease: 0.008 });
    turned(one, 'short', 0.018, 0.17, 0, 0.75, 0, mats.leather, 7);
    fine(add(one, shapes.sphere(0.026, 8, 6), mats.timber, 0, 0.94, 0));
  }
}

/** A plank bench on two splayed trestles, `wide` across. */
function bench(node: Node, mats: CastleMats, wide: number): void {
  for (const z of [-0.088, 0.088]) board(node, wide, 0.05, 0.17, 0, 0.41, z, mats.planks, { ease: 0.012 });
  for (const side of [-1, 1]) {
    const x = side * (wide / 2 - 0.2);
    board(node, 0.06, 0.06, 0.32, x, 0.35, 0, mats.timber);
    for (const end of [-1, 1]) pole(node, V(x + side * 0.05, 0, end * 0.17), V(x, 0.36, end * 0.1), 0.026, mats.timber, 7);
  }
  board(node, wide - 0.42, 0.055, 0.035, 0, 0.16, 0, mats.timber);
}

/** The spears' rack under a slated pentice, shields leant at its foot (its frame: the wall behind it). */
function rack(node: Node, mats: CastleMats): void {
  spearRack(node, mats, 2.3, 7);
  for (const side of [-1, 1]) {
    board(node, 0.11, 2.75, 0.11, side * 1.5, 0, 0.1, mats.timber);
    board(node, 0.09, 0.09, 1.0, side * 1.5, 2.6, 0.5, mats.timber);
    pole(node, V(side * 1.5, 2.05, 0.14), V(side * 1.5, 2.62, 0.84), 0.036, mats.timber, 7);
  }
  board(node, 3.3, 0.09, 0.09, 0, 2.62, 0.96, mats.timber);
  board(node, 3.3, 0.09, 0.09, 0, 2.94, 0.06, mats.timber);
  const roof = framed(node, 0, 3.05, -0.06);
  roof.rotation.x = 0.32;
  board(roof, 3.5, 0.028, 1.34, 0, -0.03, 0.66, mats.boards, { ease: 0 });
  slates(roof, mats, 3.54, 1.4, 21, SMALL_SLATE);
  board(roof, 3.5, 0.09, 0.03, 0, -0.1, 1.33, mats.timber);
  for (const [x, turn, face] of [[-0.62, 0.1, 'star'], [0.5, -0.14, 'quarters']] as const) {
    const leant = framed(node, x, 0.36, 0.52, turn);
    leant.rotation.order = 'YXZ';
    leant.rotation.x = -0.24;
    shield(leant, mats, 0, 0, 0, 0.35, face);
  }
}

/** The training ground: a low kerb of logs round the sand, pells to strike at, an archery butt and the arms. */
export function training(yard: Yard): void {
  const { mats, group } = yard;
  const { x, z } = PLACES.sand;
  const here = nook(yard, PLACES.sand);
  const kerb = piece(group, 'sand kerb');
  kerb.position.set(x, 0, z);
  const logs = 18, r = SAND_R + 0.35;
  /** whether the kerb's open here: towards the ward's middle */
  const open = (angle: number): boolean => Math.abs(Math.atan2(Math.sin(angle - 2.0), Math.cos(angle - 2.0))) < 0.55;
  const on = (angle: number, y: number, out = r): Vec3 => V(Math.sin(angle) * out, y, Math.cos(angle) * out);
  const half = TAU / logs / 2;
  for (let k = 0; k < logs; k++) {
    const angle = (TAU * k) / logs;
    if (open(angle)) continue;
    log(kerb, mats, on(angle - half * 0.97, 0.085), on(angle + half * 0.97, 0.085), 0.1 + ((k * 7) % 4) * 0.006, mats.timber);
    for (const out of [r - 0.13, r + 0.13]) {
      const stake = on(angle + half, 0, out);
      fine(add(kerb, shapes.cylinder(0.022, 0.028, 0.3, 6), mats.timber, stake.x, 0.13, stake.z));
    }
    fine(pole(kerb, on(angle + half, 0.2, r - 0.14), on(angle + half, 0.2, r + 0.14), 0.011, mats.sack, 5));
  }
  for (const [px, pz, turn] of [[-3.1, -2.3, 0.7], [-3.7, 0.9, 1.4]]) {
    const dummy = at(yard, 'pell', x + px, z + pz, turn);
    pell(dummy, mats, px < -3.5 ? 4 : 7);
    stand(yard, dummy, { h: 1.9, one: true });
  }
  // (the archers shoot behind the keep, where nobody crosses)
  const range = nook(yard, PLACES.range);
  for (const left of [-1.1, 1.1]) {
    const target = range.at('archery butt', left, 0, left * 0.03);
    const large = framed(target, 0, 0, 0);
    large.scale.setScalar(1.28);
    butt(large, mats);
    stand(yard, target);
  }
  const arms = nook(yard, PLACES.arms);
  const spears = arms.at('arms rack', 0, 0.42);
  rack(spears, mats);
  stand(yard, spears);
  const tub = arms.at('wasters', -1.5, 1.7);
  wasters(tub, mats);
  stand(yard, tub);
  // Turn the recruits' seat with the kerb. Its north end and the bucket
  // both stay out of the drover's lane when he comes through the shutter.
  const rest = here.at('recruits bench', 5.72, 1.82, -Math.PI / 2 - 0.27);
  bench(rest, mats, 1.7);
  bucket(rest, mats, 1.1, 0, 0.05);
  stud(rest, 0, 0.46, 0.176, 0.008, mats.iron);
  stand(yard, rest);
}
