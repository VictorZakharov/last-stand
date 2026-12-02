// The Gem-set Crown (data/decor.ts): a small gold crown, a band set with rubies and sapphires and eight points with a
// pearl on each, lying on a round velvet cushion with a gold edge.
import { Node, Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { fineMats, part, setStone, turned } from '../decorKit';
import type { Mats } from '../rooms';

/** the cushion's radius and height at its middle, the band's radius and height, how far the band sinks into the cushion */
const CUSHION = { r: 0.085, high: 0.045 };
const BAND = { r: 0.058, high: 0.042, sunk: 0.012 };
const POINTS = 8;

export function model(g: Node, M: Mats): void {
  void M;
  const F = fineMats();
  part(g, turned([[0, 0], [CUSHION.r, 0], [CUSHION.r + 0.004, 0.008], [CUSHION.r, 0.018], [0.075, 0.03], [0.04, 0.042],
    [0, CUSHION.high]], 32), F.velvetRed);
  part(g, shapes.torus(CUSHION.r, 0.004, 6, 36).rotateX(Math.PI / 2), F.gold, [0, 0.008, 0]);
  const foot = CUSHION.high - BAND.sunk - 0.012;
  part(g, shapes.cylinder(BAND.r, BAND.r, BAND.high, 28, 1, true), F.gold, [0, foot + BAND.high / 2, 0]);
  part(g, shapes.torus(BAND.r, 0.0035, 6, 32).rotateX(Math.PI / 2), F.gold, [0, foot + BAND.high, 0]);
  const point = shapes.cone(0.0075, 0.03, 6);
  for (let k = 0; k < POINTS; k++) {
    const a = (k / POINTS) * Math.PI * 2;
    const x = Math.sin(a) * BAND.r, z = Math.cos(a) * BAND.r;
    part(g, point, F.gold, [x, foot + BAND.high + 0.012, z]);
    part(g, shapes.sphere(0.005, 8, 6), F.pearl, [x, foot + BAND.high + 0.031, z]);
    const stone = k % 2 ? F.sapphire : F.ruby;
    setStone(g, 0.0075, new Vec3(x, foot + BAND.high * 0.5, z), new Vec3(Math.sin(a), 0, Math.cos(a)), stone, F.gold);
  }
}
