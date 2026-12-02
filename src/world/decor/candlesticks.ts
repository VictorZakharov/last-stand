// The Brass Candlesticks (data/decor.ts): a pair turned in brass, a domed foot, a knopped stem, a drip pan and a
// socket, each holding a new taper, unlit (no flame, no light: a room's lights are its own, rooms.ts).
import { LitMaterial, Node } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { fineMats, part, turned } from '../decorKit';
import type { Mats } from '../rooms';

/** how far either side of the middle each stands, the socket's floor, the taper's radius and length (m) */
const APART = 0.062;
const SOCKET = 0.155;
const TAPER = { r: 0.0095, long: 0.17 };

export function model(g: Node, M: Mats): void {
  void M;
  const F = fineMats();
  const stick = turned([[0, 0], [0.038, 0], [0.04, 0.006], [0.03, 0.012], [0.012, 0.025], [0.009, 0.04], [0.016, 0.05],
    [0.009, 0.06], [0.008, 0.13], [0.014, 0.14], [0.024, 0.148], [0.024, 0.152], [0.012, 0.152], [0.012, 0.17],
    [0.0105, 0.17], [0.0105, SOCKET], [0, SOCKET]], 24);
  const taper = shapes.cylinder(TAPER.r * 0.96, TAPER.r, TAPER.long, 14);
  const wick = shapes.cylinder(0.0008, 0.0008, 0.008, 4);
  const black = new LitMaterial({ color: 0x1a1612, roughness: 0.9 });
  for (const sx of [-1, 1]) {
    part(g, stick, F.brass, [sx * APART, 0, 0]);
    // (the taper stood on the socket's floor, its top trimmed flat, its wick standing out of it)
    part(g, taper, F.wax, [sx * APART, SOCKET + TAPER.long / 2, 0]);
    part(g, wick, black, [sx * APART, SOCKET + TAPER.long + 0.003, 0]);
  }
}
