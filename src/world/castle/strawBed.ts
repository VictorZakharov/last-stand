// The stalls' beds of straw: a sheet banked up a stall's three sides, with loose stalks over it and trodden out of it.
import { valueNoise3 } from '../../core/patterns';
import { STALL_WIDE } from '../../data/castle';
import { Vec3, type Node } from '../../engine/api/index.ts';
import { mulberry, TAU } from '../../util';
import { Laid } from './eased';
import { fine } from './joinery';
import { add, pole } from './kit';
import type { CastleMats } from './mats';

const V = (x: number, y: number, z: number): Vec3 => new Vec3(x, y, z);

/** A stall's bed of straw from its middle at x: deep up its three sides, trodden thin in its middle and out toward the gate. (A
 *  heap in the middle of the floor, as it was, had a round edge all round it: a mat, not a bed.) */
export function strawBed(node: Node, mats: CastleMats, x: number, deep: number, seed: number): void {
  const rng = mulberry(seed);
  const [half, back] = [STALL_WIDE / 2 - 0.05, 0.02];
  const [across, along] = [22, 26];
  const laid = new Laid();
  const up = V(0, 1, 0);
  /** how far it reaches to the gate at px, and how high it lies at a spot, `share` of the way there */
  const reach = (px: number): number => deep - 0.42 + 0.34 * (valueNoise3(px * 2.3, 0, 0, seed) - 0.5) + 0.2 * (valueNoise3(px * 7, 3, 0, seed) - 0.5);
  const height = (px: number, pz: number, share: number): number => {
    const [side, wall] = [half - Math.abs(px), pz - back];
    const banked = 0.17 * Math.exp(-((side / 0.24) ** 2)) + 0.2 * Math.exp(-((wall / 0.3) ** 2));
    const thrown = 0.075 * valueNoise3(px * 5, pz * 3.2, 0, seed) + 0.04 * valueNoise3(px * 13, pz * 8, 5, seed);
    return 0.014 + (banked * (0.7 + 0.6 * valueNoise3(px * 3, pz * 3, 9, seed)) + thrown + 0.02) * (1 - share ** 5);
  };
  let before: number[] = [];
  for (let row = 0; row <= along; row++) {
    const share = row / along;
    const line = Array.from({ length: across + 1 }, (_, k) => {
      const px = (k / across - 0.5) * 2 * half, pz = back + share * (reach(px) - back);
      return laid.corner(V(px, row === along ? 0 : height(px, pz, share), pz), up, px * 1.3 + pz * 0.35, pz * 1.3 - px * 0.3);
    });
    if (before.length) for (let k = 1; k <= across; k++) laid.quad(before[k - 1], line[k - 1], line[k], before[k], up);
    before = line;
  }
  const made = laid.geometry();
  made.computeVertexNormals();
  add(node, made, mats.hay, x, 0, 0);
  const stalk = (px: number, y: number, pz: number, way: number, long: number, rise: number): void => {
    const [dx, dz] = [Math.sin(way) * long, Math.cos(way) * long];
    fine(pole(node, V(x + px - dx, y, pz - dz), V(x + px + dx, y + rise, pz + dz), 0.0048, mats.hay, 3));
  };
  for (let k = 0; k < 70; k++) {
    const [px, share] = [(rng() - 0.5) * 2 * (half - 0.1), rng()];
    const pz = back + 0.1 + share * (reach(px) - back - 0.15);
    stalk(px, height(px, pz, share) + 0.004, pz, rng() * TAU, 0.06 + rng() * 0.08, 0.02 + rng() * 0.07);
  }
  // (and what's trodden out of it before the gate, thinner the further)
  for (let k = 0; k < 90; k++) {
    const px = (rng() - 0.5) * 2 * (half - 0.12);
    stalk(px, 0.012 + rng() * 0.016, reach(px) - 0.08 + rng() * rng() * 0.5, rng() * TAU, 0.05 + rng() * 0.09, 0.004);
  }
}
