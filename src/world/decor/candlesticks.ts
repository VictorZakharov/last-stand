// The Brass Candlesticks (data/decor.ts): a pair of candlesticks on one oval brass tray, each a turned baluster of brass
// (a domed foot, knops and a vase-shaped stem, a drip pan and a socket) with a taper new in it: wax, a black wick and a little
// ember of flame, one candle a finger shorter than the other.
import { Node } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { fineMats, part, ring, turned } from '../decorKit';
import type { Mats } from '../rooms';

/** one stick's profile (radius, height over the tray): a domed foot, a knop, a vase's stem, a drip pan, a socket */
const STICK: readonly (readonly [number, number])[] = [
  [0, 0.004], [0.04, 0.004], [0.042, 0.01], [0.036, 0.018], [0.02, 0.03], [0.012, 0.042], [0.018, 0.05], [0.012, 0.058],
  [0.01, 0.075], [0.016, 0.092], [0.01, 0.108], [0.011, 0.126], [0.026, 0.13], [0.03, 0.134], [0.02, 0.138], [0.014, 0.142],
  [0.013, 0.16], [0.016, 0.166], [0.013, 0.172], [0, 0.172],
];

export function model(g: Node, M: Mats): void {
  void M;
  const F = fineMats();
  // (the tray: a shallow oval of brass with a rolled rim)
  part(g, shapes.cylinder(1, 1, 0.01, 40).scale(0.145, 1, 0.07), F.brass, [0, 0.005, 0]);
  part(g, shapes.cylinder(1, 1, 0.004, 40).scale(0.138, 1, 0.064), F.gold, [0, 0.012, 0]);
  for (const [x, tall] of [[-0.075, 0.13], [0.075, 0.105]] as const) {
    const stick = new Node();
    stick.position.set(x, 0.01, 0);
    g.add(stick);
    part(stick, turned(STICK, 28), F.brass);
    ring(stick, 0.0165, 0.0022, F.gold, [0, 0.092, 0]);
    ring(stick, 0.04, 0.0022, F.gold, [0, 0.01, 0]);
    // (the taper in its socket: wax, a few runs down it, a black wick, the ember of a flame)
    part(stick, shapes.cylinder(0.0105, 0.0115, tall, 14), F.wax, [0, 0.17 + tall / 2 - 0.006, 0]);
    part(stick, shapes.sphere(0.0125, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.6, 1), F.wax, [0, 0.17 + tall - 0.006, 0]);
    for (const a of [0.8, 3.0, 4.6]) {
      part(stick, shapes.capsule(0.0028, 0.016 + (a % 1) * 0.012, 3, 6), F.wax,
        [Math.sin(a) * 0.0112, 0.17 + tall - 0.024, Math.cos(a) * 0.0112]);
    }
    part(stick, shapes.cylinder(0.0009, 0.0009, 0.012, 4), F.ebony, [0, 0.17 + tall + 0.003, 0]);
    part(stick, shapes.cone(0.0038, 0.02, 8), F.amber, [0, 0.17 + tall + 0.018, 0]);
  }
}
