// The keep's leaded windows: each its stone case, its emblem's glass (glass.ts) and the iron the leads are tied to.
import { UPPER } from '../../data/castleKeep';
import { LitMaterial, Node } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { glaze, lancetMap } from './glass';
import { fine } from './joinery';
import { add } from './kit';
import type { CastleMats } from './mats';
import { windowCase } from './stonework';
import { opening } from './wallwork';

/** where the saddle bars cross a light, shares of its height, clear of the emblem in its middle */
const BARS = [0.215, 0.707];

/** The leaded windows' material: its picture is its colour and its glow both, so the leads stand dark against the day. */
export function leadedGlass(): LitMaterial {
  const map = lancetMap();
  return new LitMaterial({ map, emissiveMap: map, color: 0x85796f, roughness: 0.32 });
}

/** A window in a wall's face (z = 0, the room to +z), its emblem its room's (`of`: the wall that says which, or the emblem's own number, glass.ts). */
export function leadedWindow(wall: Node, mats: CastleMats, x: number, y: number, half: number, high: number, glass: LitMaterial,
  of: string | number = wall.name): void {
  windowCase(wall, mats, x, y, half, high);
  fine(add(wall, glaze(opening(half, high), of, x, half, high, y > UPPER.top), glass, x, y, 0.024));
  for (const share of BARS) fine(add(wall, shapes.box(half * 2, 0.018, 0.018), mats.iron, x, y + share * (high + half), 0.038));
}
