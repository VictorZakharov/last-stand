// The village's watchtowers, one inside the palisade by each way out and two between them: where each stands, its
// measures, and who keeps watch on it. The hero climbs its ladder (game/watchtowers.ts), and its archer is talked to
// (`WATCH` in data/watchTalk.ts). Built in world/places/watchtowers.ts. From Kenneth: "maybe archers on towers around
// the perimeter / able to climb ladder and talk to them".
import type { Spot, VillageObject } from './village';

declare module './village' {
  interface VillageUses { ladder: true }
}

export type TowerId = 'eastWatch' | 'northWatch' | 'southWatch' | 'westWatch';
/** A tower: its middle (x, z), the way its ladder faces (rad about y: into the village), and its archer's name. */
export interface Tower { id: TowerId; x: number; z: number; turn: number; archer: string }

/** a tower's measures (m): its platform's half side and floor, its rail, its eaves and the roof's rise over them; how
 *  far out before the platform's edge the ladder stands at its foot and at its top, and its half width (a man's shoulders
 *  pass between its poles), and how far apart its rungs are */
export const TOWER = {
  half: 1.5, top: 4.9, rail: 1.02, eaves: 7.35, rise: 1.35,
  ladder: { foot: 0.8, head: 0.06, half: 0.33, rung: 0.3 },
} as const;
/** how far out from the tower's middle the ladder is `y` up it (m): it leans on the platform's edge */
export const ladderAt = (y: number): number =>
  TOWER.half + TOWER.ladder.foot + (TOWER.ladder.head - TOWER.ladder.foot) * (y / TOWER.top);
/** where its lantern hangs under the roof (x, how high, z): what lights the platform by night while the hero's up there */
export const WATCH_LAMP = { x: 0.95, y: 6.75, z: -0.75, color: 0xffb060, strength: 7.2, reach: 7.5 } as const;
/** where on the platform its archer stands, looking out over the palisade, by a side rail (away from the ladder's head,
 *  whose label he hid; further back, the near rail hides him to his hat from the ground), and where the hero steps off the ladder */
export const POST: Spot = [-1.0, -0.2], ARRIVES: Spot = [0.1, 0.42];

/** (`turn` from the way in off the palisade there) */
export const TOWERS: readonly Tower[] = [
  { id: 'eastWatch', x: 32.9, z: -8.2, turn: Math.atan2(-0.93, 0.36), archer: 'Oswin Hale' },
  { id: 'northWatch', x: 12.6, z: -28.2, turn: Math.atan2(-0.12, 0.99), archer: 'Joss Reeve' },
  { id: 'southWatch', x: -0.8, z: 36.8, turn: Math.atan2(0.13, -0.99), archer: 'Old Perrin' },
  { id: 'westWatch', x: -45, z: 2.8, turn: Math.atan2(0.57, -0.82), archer: 'Wick Tansley' },
];

/** A point of `tower`'s own frame (x across its ladder's face, z out toward the village) in the village's. */
export function fromTower({ x, z, turn }: Tower, [ox, oz]: readonly [number, number]): Spot {
  const c = Math.cos(turn), s = Math.sin(turn);
  return [x + ox * c + oz * s, z - ox * s + oz * c];
}
/** (x, z) of the village in `tower`'s own frame. */
export function inTower(tower: Tower, x: number, z: number): Spot {
  const c = Math.cos(tower.turn), s = Math.sin(tower.turn), dx = x - tower.x, dz = z - tower.z;
  return [dx * c - dz * s, dx * s + dz * c];
}

/** the tower the hero is up now, or none (game/watchtowers.ts sets it) */
export const aboard: { tower: TowerId | null } = { tower: null };
/** the tower whose archer stands there himself now, to be talked to: a boot builds them behind the lobby, and a talk was
 *  offered at a tower with nobody on it yet (Victor's review of #1693) */
export const manned: { tower: TowerId | null } = { tower: null };

/** the towers whose ladder has a partner on it at its foot, and at its head: nobody takes hold under his boots or over
 *  his hands (game/watchtowers.ts sets them) */
export const taken: { foot: ReadonlySet<TowerId>; head: ReadonlySet<TowerId> } = { foot: new Set(), head: new Set() };

/** the ladder of a tower, from below and from its platform */
export const ladderId = (tower: TowerId, down = false): string => `${tower}${down ? 'Down' : 'Up'}`;

/** What's used at a tower: its ladder from the ground, and up on it its archer and the ladder down. */
export function towerObjects(tower: Tower): VillageObject[] {
  const { half } = TOWER, up = (): boolean => aboard.tower === tower.id;
  return [
    { id: ladderId(tower.id), use: 'ladder', at: fromTower(tower, [0, half + 0.6]), reach: 1.9,
      stand: fromTower(tower, [0, half + 1.5]), label: 1.75, tall: 2.6, name: 'Watchtower', verb: 'Climb up',
      away: () => aboard.tower !== null || taken.foot.has(tower.id) },
    { id: tower.id, use: 'talk', at: fromTower(tower, POST), reach: 2.4, stand: fromTower(tower, [0.2, -0.1]),
      label: 2.05, tall: 1.75, wide: 0.42, aimed: true, name: tower.archer, verb: 'Talk',
      away: () => manned.tower !== tower.id || !up(), unmapped: true },
    // (E anywhere up there climbs down, but on the archer himself: from Kenneth, "should be easier to go down")
    { id: ladderId(tower.id, true), use: 'ladder', at: fromTower(tower, [0.1, half - 0.25]), reach: 3.2, wide: 0.75,
      stand: fromTower(tower, [0.1, 0.6]), label: 0.95, tall: 1.2, name: 'Ladder', verb: 'Climb down',
      away: () => !up() || taken.head.has(tower.id), unmapped: true },
  ];
}
