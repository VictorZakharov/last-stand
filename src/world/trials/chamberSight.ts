// What the hero can see in the Stone Chamber from above, the village's fog of war over it (core/sight.ts), except that
// what he can't see is hidden whole, black, never a grey picture of it (from play: "can we use fog of war from
// village? except here we cannot show outside of it... would ruin the surprise"). Its walls are the tunnel's and the
// cavern's foot, as lines on the floor: from the tunnel he sees the chamber through its mouth alone ("should not be
// able to see waterfall and most of the cave from here"), from the island all of it to the cavern's rock.
import type { RoomSight, SightWall } from '../../core/sight';
import { TAU } from '../../util';
import { cavernReach, TUNNEL, UP_STAIR } from './shape';

/** the tunnel's walls' half width as drawn (m: `ARCH.half` in tunnel.ts), its west leg's middle (z), and how far west
 *  its end stands past the stair up's top (x) */
const WALL = 1.6;
const WEST_Z = TUNNEL.stairs[1] + 2;
const WEST_END = UP_STAIR.from - UP_STAIR.steps * UP_STAIR.tread - 2;
/** how many points round the cavern's foot, and how far past its foot the line stands (m): the walls' caves, fissures
 *  and buttresses stand back from their foot, and past the line they'd go black from the island */
const AROUND = 128;
const PAST_FOOT = 6;
/** where the line is left out for the tunnel (x from, x to, z from): it and its rock stand there, and the line's ends
 *  are joined to the mouth's sides past it, round the west leg's foot */
const TUNNEL_SIDE = { west: -16, east: 2.6, south: 12 } as const;

/** The chamber's walls, for its fog: the cavern's foot round it but by the mouth, and the tunnel's walls. */
export function chamberSight(): RoomSight {
  const walls: SightWall[] = [...cavernFoot(), ...tunnelWalls()];
  return { walls };
}

/** The cavern's foot as a ring of lines a little past it, left out by the tunnel, each end of the gap joined to the
 *  mouth's side. */
function cavernFoot(): SightWall[] {
  const points: { x: number; z: number }[] = [];
  for (let i = 0; i <= AROUND; i++) {
    const a = (i / AROUND - 0.5) * TAU;
    const r = cavernReach(a) + PAST_FOOT;
    points.push({ x: Math.sin(a) * r, z: Math.cos(a) * r });
  }
  const byMouth = (p: { x: number; z: number }): boolean =>
    p.z > TUNNEL_SIDE.south && p.x > TUNNEL_SIDE.west && p.x < TUNNEL_SIDE.east;
  const walls: SightWall[] = [];
  for (let i = 0; i < AROUND; i++) {
    const from = points[i], to = points[i + 1];
    if (byMouth(from) && byMouth(to)) continue;
    if (byMouth(to)) walls.push(line(from.x, from.z, -WALL, TUNNEL.mouth));
    else if (byMouth(from)) walls.push(line(WALL, TUNNEL.mouth, to.x, to.z));
    else walls.push(line(from.x, from.z, to.x, to.z));
  }
  return walls;
}

/** The tunnel's walls: its north leg's from the mouth, the bend's corner, its west leg's to past the stair up. */
function tunnelWalls(): SightWall[] {
  const south = WEST_Z - WALL, north = WEST_Z + WALL;
  return [
    line(WALL, TUNNEL.mouth, WALL, north),
    line(-WALL, TUNNEL.mouth, -WALL, south),
    line(-WALL, south, WEST_END, south),
    line(WALL, north, WEST_END, north),
    line(WEST_END, south, WEST_END, north),
  ];
}

/** A wall from (x0, z0) to (x1, z1). */
function line(x0: number, z0: number, x1: number, z1: number): SightWall {
  return { x0, z0, x1, z1 };
}
