// What the hero can see in the Stone Chamber from above, the village's fog of war over it (core/sight.ts), except that
// what he can't see is hidden whole, black, never a grey picture of it (from play: "can we use fog of war from
// village? except here we cannot show outside of it... would ruin the surprise"). Its walls are the tunnel's and the
// cavern's foot, as lines on the floor: from the tunnel he sees the chamber through its mouth alone ("should not be
// able to see waterfall and most of the cave from here"), from the island all of it to the cavern's rock.
import type { AreaSight } from '../../core/areaSight';
import type { SightWall } from '../../core/sight';
import { TAU } from '../../util';
import { cavernReach, floorDrawn, TUNNEL, UP_STAIR } from './shape';

/** how far out the tunnel's walls stand for its fog (m: the arch's half width, `ARCH.half` in tunnel.ts, 1.6, and its
 *  rock pushed out by up to 0.75 m: at the half width the wall's own face beside the steps lay past the line, black
 *  from above, from play: "not sure why this hides half the wall in front of him"), its west leg's middle (z), and
 *  how far west its end stands past the stair up's top (x) */
const WALL = 2.4;
/** the mouth's opening either side of its middle (m): the arch's half width, so the wider walls in the passage open
 *  no wider a view out of it (at 2.4 the steps' head saw the chamber's floor 8.5 m east, the towers' crystals past) */
const OPENING = 1.6;
/** how much wider the lines stand at the mouth, easing back to `WALL` over how far in (m): the arch flares into the
 *  mouth's hole by 1.05 over its first 1.8 m (`archAt` in tunnel.ts), and at 2.4 its rock 2.7 m out at the mouth's
 *  foot was drawn black from above, looking back at it from the steps */
const FLARE = { wider: 0.9, over: 1.8 } as const;
const WEST_Z = TUNNEL.stairs[1] + 2;
/** the bend's inner corner as its rock stands (`TUNNEL_BOUNDS.inner`, a post round (-2, 20)): its face toward the
 *  passage, where a line through the post from the wider walls' corner ends, so no line of sight cuts the corner
 *  (with the walls at 2.4 alone their corner stood 0.8 m into the post, and from the west leg he saw past it, down
 *  the north leg and out of the mouth to the chamber's far side: `lab trialtunnel --fog`'s glow in the glide) */
const INNER_FACE = { x: -OPENING, z: WEST_Z - OPENING } as const;
const WEST_END = UP_STAIR.from - UP_STAIR.steps * UP_STAIR.tread - 2;
/** how many points round the cavern's foot, and how far past its foot the line stands (m): the walls' caves, fissures
 *  and buttresses stand back from their foot, and past the line they'd go black from the island */
const AROUND = 128;
const PAST_FOOT = 6;
/** where the line is left out for the tunnel (x from, x to, z from): it and its rock stand there, and the line's ends
 *  are joined to the mouth's sides past it, round the west leg's foot */
const TUNNEL_SIDE = { west: -16, east: 2.6, south: 12 } as const;

/** The chamber's walls, for its fog: the cavern's foot round it but by the mouth, and the tunnel's walls, `wall`
 *  either side of its middle (a harness's canary asks for the old 1.6). */
export function chamberSight(wall = WALL): AreaSight {
  const walls: SightWall[] = [...cavernFoot(wall), ...tunnelWalls(wall)];
  return { walls, floorAt: floorDrawn, fog: 'black' };
}

/** The cavern's foot as a ring of lines a little past it, left out by the tunnel, each end of the gap joined to the
 *  mouth's side. */
function cavernFoot(wall: number): SightWall[] {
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
    if (byMouth(to)) walls.push(line(from.x, from.z, -mouthSide(wall), TUNNEL.mouth));
    else if (byMouth(from)) walls.push(line(mouthSide(wall), TUNNEL.mouth, to.x, to.z));
    else walls.push(line(from.x, from.z, to.x, to.z));
  }
  return walls;
}

/** How far out the lines stand at the mouth itself: flared as the arch is, where they stand wider than it (the
 *  canary's old lines at its half width stand straight). */
function mouthSide(wall: number): number {
  return wall > OPENING ? wall + FLARE.wider : wall;
}

/** The tunnel's walls: across the mouth to its opening, flared in its first metres as the arch is, its north leg's
 *  from the mouth, the bend's corners (the inner one through its rock to its face), its west leg's to past the stair
 *  up. */
function tunnelWalls(wall: number): SightWall[] {
  const south = WEST_Z - wall, north = WEST_Z + wall;
  const side = mouthSide(wall);
  const flared = TUNNEL.mouth + FLARE.over;
  const flare = side > wall
    ? [
      line(-side, TUNNEL.mouth, -OPENING, TUNNEL.mouth),
      line(OPENING, TUNNEL.mouth, side, TUNNEL.mouth),
      line(side, TUNNEL.mouth, wall, flared),
      line(-side, TUNNEL.mouth, -wall, flared),
    ]
    : [];
  const from = side > wall ? flared : TUNNEL.mouth;
  const corner = wall > OPENING ? [line(-wall, south, INNER_FACE.x, INNER_FACE.z)] : [];
  return [
    ...flare,
    ...corner,
    line(wall, from, wall, north),
    line(-wall, from, -wall, south),
    line(-wall, south, WEST_END, south),
    line(wall, north, WEST_END, north),
    line(WEST_END, south, WEST_END, north),
  ];
}

/** A wall from (x0, z0) to (x1, z1). */
function line(x0: number, z0: number, x1: number, z1: number): SightWall {
  return { x0, z0, x1, z1 };
}
