// How a blade meets what it cuts: how far its edge is turned off the way its striking part moves, as drawn. At 0 the
// edge goes in square; at 90 he slaps with the flat.
import type { Player } from '../../../src/entities/player';
import { Vec3 } from '../../../src/engine/api/index.ts';

/** a head slower than this has no way of its own to be led along (m a frame) */
const MOVING = 0.02;
/** where along the weapon it's read, from the fist (0) to its tip (1): an axe's head, a sword's cutting part */
const STRIKES_AT = 0.8;
/** an edge this far off its way slaps (degrees) */
export const SLAPS = 40;

/** Whether the blade goes edge first through each cut. */
export class EdgeLed {
  private last?: Vec3;

  constructor(private readonly hero: Player) {}

  /** The edge's turn off its way since the last frame read (degrees), none while it hardly moves. */
  read(): number | undefined {
    const blade = this.hero.model.swung?.[0];
    if (!blade) return undefined;
    const from = blade.from.getWorldPosition(new Vec3()), to = blade.to.getWorldPosition(new Vec3());
    const head = from.lerp(to, STRIKES_AT), last = this.last;
    this.last = head;
    const mesh = blade.to.parent?.children.find((child) => child.visible && child.name === this.hero.gear.weapon);
    if (!last || !mesh) return undefined;
    const along = new Vec3(0, 1, 0).transformDirection(mesh.matrixWorld);
    const edge = new Vec3(1, 0, 0).transformDirection(mesh.matrixWorld);
    const way = head.clone().sub(last);
    way.addScaledVector(along, -way.dot(along));
    if (way.length() < MOVING) return undefined;
    return Math.acos(Math.min(1, Math.abs(way.normalize().dot(edge)))) * 180 / Math.PI;
  }
}
